"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult, AdminRole } from "@/types";
import { requireAdminAction } from "@/lib/auth";
import { getDb } from "@/lib/db/mongo";
import { COLLECTIONS, objectId, type WrappedDoc } from "@/lib/db/types";
import { hashWrappedToken } from "@/lib/utils/token";
import { writeAudit } from "@/lib/utils/audit";

/**
 * Wrap publishing. Publishing is the only path that puts a Wrapped in the
 * public gallery, and it is blocked unless the participant recorded consent.
 * Every publish, unpublish and hide writes an audit entry naming the admin,
 * the wrap and the time.
 */

const WRAP_ROLES: AdminRole[] = ["owner", "admin", "wrap_publisher"];

function unauthorised<T = null>(): ActionResult<T> {
  return {
    ok: false,
    error: { message: "You do not have permission to do that." },
  };
}

function generic<T = null>(): ActionResult<T> {
  return {
    ok: false,
    error: { message: "That change could not be saved. Please try again." },
  };
}

const listingSchema = z.object({
  wrapId: z.string().trim().regex(/^[a-f0-9]{24}$/i, "Unknown wrap"),
  action: z.enum(["publish", "unpublish", "hide"]),
  reason: z.string().trim().max(280).optional().default(""),
});

export async function setWrapListingAction(raw: unknown): Promise<ActionResult> {
  const actor = await requireAdminAction(WRAP_ROLES);
  if (!actor) return unauthorised();

  const parsed = listingSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: { message: "That action was not valid." } };
  }

  const db = await getDb();
  if (!db) return generic();

  const wrapId = objectId(parsed.data.wrapId);
  if (!wrapId) return generic();

  const wrapped = await db
    .collection<WrappedDoc>(COLLECTIONS.wrapped)
    .findOne({ _id: wrapId });
  if (!wrapped) return generic();

  const now = new Date();
  const { action, reason } = parsed.data;

  if (action === "publish") {
    if (!wrapped.publish_consent_at) {
      return {
        ok: false,
        error: {
          message:
            "This participant has not consented to being in the public gallery. Publishing is blocked.",
        },
      };
    }

    await db.collection<WrappedDoc>(COLLECTIONS.wrapped).updateOne(
      { _id: wrapId },
      {
        $set: {
          listing_status: "published",
          published_at: now,
          published_by: objectId(actor.id),
          unpublished_at: null,
          flag_reason: null,
          updated_at: now,
        },
      },
    );
  } else if (action === "unpublish") {
    await db.collection<WrappedDoc>(COLLECTIONS.wrapped).updateOne(
      { _id: wrapId },
      {
        $set: {
          listing_status: "private",
          published_at: null,
          published_by: null,
          unpublished_at: now,
          flag_reason: null,
          updated_at: now,
        },
      },
    );
  } else {
    const cleanedReason = reason || "Hidden by an administrator";
    await db.collection<WrappedDoc>(COLLECTIONS.wrapped).updateOne(
      { _id: wrapId },
      {
        $set: {
          listing_status: "hidden",
          flag_reason: cleanedReason,
          updated_at: now,
        },
      },
    );
  }

  await writeAudit({
    actor,
    action: `wrap.${action}`,
    entityType: "wrapped",
    entityId: parsed.data.wrapId,
    metadata: reason ? { reason } : {},
  });

  revalidatePath("/admin/wraps");
  revalidatePath(`/admin/wraps/${parsed.data.wrapId}`);
  revalidatePath("/wraps");
  revalidatePath(`/wraps/${parsed.data.wrapId}`);

  return { ok: true, data: null };
}

const bulkSchema = z.object({
  wrapIds: z
    .array(z.string().trim().regex(/^[a-f0-9]{24}$/i))
    .min(1, "Select at least one wrap")
    .max(100),
  action: z.enum(["publish", "unpublish"]),
});

export async function bulkSetWrapListingAction(
  raw: unknown,
): Promise<ActionResult<{ updated: number; skipped: number }>> {
  const actor = await requireAdminAction(WRAP_ROLES);
  if (!actor) return unauthorised();

  const parsed = bulkSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: { message: "Select at least one wrap and an action." },
    };
  }

  const db = await getDb();
  if (!db) return generic();

  const now = new Date();
  let updated = 0;
  let skipped = 0;

  for (const rawId of parsed.data.wrapIds) {
    const wrapId = objectId(rawId);
    if (!wrapId) {
      skipped += 1;
      continue;
    }

    const wrapped = await db
      .collection<WrappedDoc>(COLLECTIONS.wrapped)
      .findOne({ _id: wrapId });
    if (!wrapped) {
      skipped += 1;
      continue;
    }

    if (parsed.data.action === "publish" && !wrapped.publish_consent_at) {
      skipped += 1;
      continue;
    }

    const set =
      parsed.data.action === "publish"
        ? {
            listing_status: "published" as const,
            published_at: now,
            published_by: objectId(actor.id),
            unpublished_at: null,
            flag_reason: null,
            updated_at: now,
          }
        : {
            listing_status: "private" as const,
            published_at: null,
            published_by: null,
            unpublished_at: now,
            flag_reason: null,
            updated_at: now,
          };

    await db
      .collection<WrappedDoc>(COLLECTIONS.wrapped)
      .updateOne({ _id: wrapId }, { $set: set });

    await writeAudit({
      actor,
      action: `wrap.${parsed.data.action}`,
      entityType: "wrapped",
      entityId: rawId,
      metadata: { bulk: true },
    });

    updated += 1;
  }

  revalidatePath("/admin/wraps");
  revalidatePath("/wraps");

  return { ok: true, data: { updated, skipped } };
}

const shareSchema = z.object({
  wrapId: z.string().trim().regex(/^[a-f0-9]{24}$/i, "Unknown wrap"),
  channel: z.enum(["copy", "download"]),
});

/**
 * Records a share from the admin desk. Copying the public link is only allowed
 * once the participant has consented and the card is published, using the same
 * rule as publishing. A download is always allowed for internal tracking, and
 * both actions are written to the audit log.
 */
export async function recordWrapShareAction(
  raw: unknown,
): Promise<ActionResult<{ path: string }>> {
  const actor = await requireAdminAction(WRAP_ROLES);
  if (!actor) return unauthorised();

  const parsed = shareSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: { message: "That share action was not valid." } };
  }

  const db = await getDb();
  if (!db) return generic();

  const wrapId = objectId(parsed.data.wrapId);
  if (!wrapId) return generic();

  const wrapped = await db
    .collection<WrappedDoc>(COLLECTIONS.wrapped)
    .findOne({ _id: wrapId });
  if (!wrapped) return generic();

  if (parsed.data.channel === "copy") {
    if (!wrapped.publish_consent_at) {
      return {
        ok: false,
        error: {
          message:
            "This participant has not consented to being shared. Only an internal download is allowed.",
        },
      };
    }
    if (wrapped.listing_status !== "published") {
      return {
        ok: false,
        error: {
          message: "Publish this card before copying its public link.",
        },
      };
    }
  }

  await writeAudit({
    actor,
    action: `wrap.share_${parsed.data.channel}`,
    entityType: "wrapped",
    entityId: parsed.data.wrapId,
  });

  return { ok: true, data: { path: `/wraps/${parsed.data.wrapId}` } };
}

const participantShareSchema = z.object({
  token: z.string().trim().min(20).max(200),
  channel: z.enum(["web_share", "whatsapp", "copy_link"]),
  slide: z.coerce.number().int().min(0).max(200).optional(),
});

/**
 * Records a share from the participant's private Wrapped page. The recipient
 * is never stored; the audit entry holds only the wrap id, channel and
 * optional slide number. No name, matric number or email is written.
 */
export async function recordParticipantShareAction(
  raw: unknown,
): Promise<ActionResult> {
  const parsed = participantShareSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: { message: "That share action was not valid." },
    };
  }

  const db = await getDb();
  if (!db) return generic();

  const wrapped = await db
    .collection<WrappedDoc>(COLLECTIONS.wrapped)
    .findOne(
      { token_hash: hashWrappedToken(parsed.data.token), is_published: true },
      { projection: { _id: 1 } },
    );
  if (!wrapped?._id) return generic();

  await writeAudit({
    actor: null,
    action: "wrap.participant_share",
    entityType: "wrapped",
    entityId: wrapped._id.toHexString(),
    metadata: {
      channel: parsed.data.channel,
      ...(parsed.data.slide !== undefined ? { slide: parsed.data.slide } : {}),
    },
  });

  return { ok: true, data: null };
}

const adminActionSchema = z.object({
  wrapId: z.string().trim().regex(/^[a-f0-9]{24}$/i, "Unknown wrap"),
  action: z.enum(["open", "download", "share"]),
  channel: z.enum(["web_share", "copy_link", "whatsapp"]).optional(),
  slide: z.coerce.number().int().min(0).max(200).optional(),
});

/**
 * Audit trail for the admin wrap page. Every open, download and share writes
 * an entry with the admin, the wrap id and the time.
 */
export async function recordWrapAdminAction(
  raw: unknown,
): Promise<ActionResult> {
  const actor = await requireAdminAction(WRAP_ROLES);
  if (!actor) return unauthorised();

  const parsed = adminActionSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: { message: "That action was not valid." } };
  }

  const db = await getDb();
  if (!db) return generic();

  const wrapId = objectId(parsed.data.wrapId);
  if (!wrapId) return generic();

  const wrapped = await db
    .collection<WrappedDoc>(COLLECTIONS.wrapped)
    .findOne({ _id: wrapId }, { projection: { _id: 1 } });
  if (!wrapped) return generic();

  await writeAudit({
    actor,
    action: `wrap.admin_${parsed.data.action}`,
    entityType: "wrapped",
    entityId: parsed.data.wrapId,
    metadata: {
      wrap_id: parsed.data.wrapId,
      ...(parsed.data.channel ? { channel: parsed.data.channel } : {}),
      ...(parsed.data.slide !== undefined
        ? { slide: parsed.data.slide }
        : {}),
    },
  });

  return { ok: true, data: null };
}
