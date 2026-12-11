"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/types";
import { getDb } from "@/lib/db/mongo";
import { COLLECTIONS, type WrappedDoc } from "@/lib/db/types";
import { getCampaignSettings } from "@/lib/data/campaign";
import { hashWrappedToken } from "@/lib/utils/token";
import { writeAudit } from "@/lib/utils/audit";

/**
 * Publishing consent now lives on the participant's private Wrapped page.
 * Turning it on records consent but never publishes the card on its own; an
 * admin still decides what goes into the public gallery. Turning it off
 * withdraws consent and takes a live card back down.
 */

const consentSchema = z.object({
  token: z.string().trim().min(20).max(200),
  consented: z.boolean(),
});

type ConsentResult = { consented: boolean; published: boolean };

function generic<T = null>(): ActionResult<T> {
  return {
    ok: false,
    error: { message: "That change could not be saved. Please try again." },
  };
}

export async function setWrappedPublishConsent(
  raw: unknown,
): Promise<ActionResult<ConsentResult>> {
  const parsed = consentSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: { message: "That change was not valid." } };
  }

  const db = await getDb();
  if (!db) return generic();

  const wrapped = await db
    .collection<WrappedDoc>(COLLECTIONS.wrapped)
    .findOne({
      token_hash: hashWrappedToken(parsed.data.token),
      is_published: true,
    });
  if (!wrapped) {
    return { ok: false, error: { message: "This link is no longer valid." } };
  }

  const settings = await getCampaignSettings();
  const now = new Date();
  const id = wrapped._id.toHexString();

  if (parsed.data.consented) {
    await db.collection<WrappedDoc>(COLLECTIONS.wrapped).updateOne(
      { _id: wrapped._id },
      {
        $set: {
          publish_consent_at: now,
          publish_consent_version: settings.consent_version,
          updated_at: now,
        },
      },
    );
  } else {
    const wasPublished = wrapped.listing_status === "published";
    await db.collection<WrappedDoc>(COLLECTIONS.wrapped).updateOne(
      { _id: wrapped._id },
      {
        $set: {
          publish_consent_at: null,
          publish_consent_version: null,
          updated_at: now,
          ...(wasPublished
            ? {
                listing_status: "private" as const,
                published_at: null,
                published_by: null,
                unpublished_at: now,
              }
            : {}),
        },
      },
    );
  }

  await writeAudit({
    actor: null,
    action: parsed.data.consented ? "wrap.consent_on" : "wrap.consent_off",
    entityType: "wrapped",
    entityId: id,
    metadata: { consentVersion: settings.consent_version },
  });

  revalidatePath("/wraps");
  revalidatePath(`/wraps/${id}`);
  revalidatePath("/admin/wraps");
  revalidatePath(`/admin/wraps/${id}`);
  revalidatePath(`/wrapped/${parsed.data.token}`);

  return {
    ok: true,
    data: {
      consented: parsed.data.consented,
      published: wrapped.listing_status === "published" && parsed.data.consented,
    },
  };
}
