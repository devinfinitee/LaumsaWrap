"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult, AdminRole } from "@/types";
import { requireAdminAction } from "@/lib/auth";
import { getDb } from "@/lib/db/mongo";
import { COLLECTIONS, objectId, type WrappedDoc } from "@/lib/db/types";
import { writeAudit } from "@/lib/utils/audit";
import { hashWrappedToken } from "@/lib/utils/token";
import { getCampaignSettings } from "@/lib/data/campaign";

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

const participantConsentSchema = z.object({
  token: z.string().trim().min(20).max(256),
  consent: z.boolean(),
});

export async function setParticipantWrapConsent(raw: unknown): Promise<ActionResult<{ consentAt: string | null; version: string | null }>> {
  const parsed = participantConsentSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: { message: "That consent choice was not valid." } };
  const db = await getDb();
  if (!db) return generic();
  const tokenHash = hashWrappedToken(parsed.data.token);
  const wrapped = await db.collection<WrappedDoc>(COLLECTIONS.wrapped).findOne({ token_hash: tokenHash });
  if (!wrapped) return generic();
  const now = new Date();
  const settings = await getCampaignSettings();
  await db.collection<WrappedDoc>(COLLECTIONS.wrapped).updateOne(
    { _id: wrapped._id, token_hash: tokenHash },
    { $set: parsed.data.consent
      ? { publish_consent_at: now, publish_consent_version: settings.consent_version, updated_at: now }
      : { publish_consent_at: null, publish_consent_version: null, listing_status: "private", published_at: null, published_by: null, unpublished_at: now, updated_at: now } },
  );
  revalidatePath(`/wrapped/${encodeURIComponent(parsed.data.token)}`);
  revalidatePath("/admin/wraps");
  revalidatePath("/wraps");
  return { ok: true, data: { consentAt: parsed.data.consent ? now.toISOString() : null, version: parsed.data.consent ? settings.consent_version : null } };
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
