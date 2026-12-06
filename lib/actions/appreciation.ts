"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { ObjectId } from "mongodb";
import type { ActionResult } from "@/types";
import { getDb } from "@/lib/db/mongo";
import {
  COLLECTIONS,
  type AppreciationDoc,
  type ProfileDoc,
} from "@/lib/db/types";
import { getCampaignSettings } from "@/lib/data/campaign";
import { appreciationSchema, zodFieldErrors } from "@/lib/validations/schemas";
import { normalizeStudentId } from "@/lib/utils/text";
import { getClientIp, hashIp } from "@/lib/utils/request";
import { consumeRateLimit } from "@/lib/utils/throttle";
import { verifyTurnstile } from "@/lib/utils/turnstile";

const GENERIC_ERROR =
  "Your message could not be saved right now. Please try again.";

export async function submitAppreciation(
  raw: unknown,
): Promise<ActionResult<{ id: string; visibility: "private" | "public" }>> {
  const parsed = appreciationSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        message: "Please check the highlighted fields.",
        fieldErrors: zodFieldErrors(parsed.error),
      },
    };
  }

  const input = parsed.data;

  if (input.company && input.company.trim().length > 0) {
    return { ok: false, error: { message: GENERIC_ERROR } };
  }

  if (input.startedAt && Date.now() - input.startedAt < 2_000) {
    return {
      ok: false,
      error: { message: "That was a little too quick. Take a moment and try again." },
    };
  }

  const db = await getDb();
  if (!db) {
    return {
      ok: false,
      error: {
        message:
          "Messages are not connected yet. The campaign team is finishing setup.",
      },
    };
  }

  const requestHeaders = await headers();
  const ip = getClientIp(requestHeaders);

  const allowed = await consumeRateLimit("appreciation:ip", hashIp(ip), 6, 3_600);
  if (!allowed) {
    return {
      ok: false,
      error: {
        message: "Too many messages from this connection. Try again later.",
      },
    };
  }

  const human = await verifyTurnstile(input.turnstileToken, ip);
  if (!human) {
    return {
      ok: false,
      error: { message: "Please complete the human check and try again." },
    };
  }

  const settings = await getCampaignSettings();

  if (input.visibility === "public" && !settings.appreciation_public_enabled) {
    return {
      ok: false,
      error: {
        message:
          "Public messages are paused right now. You can still send this privately.",
        fieldErrors: { visibility: "Public messages are paused" },
      },
    };
  }

  if (input.isAnonymous && !settings.anonymous_appreciations_enabled) {
    return {
      ok: false,
      error: {
        message: "Anonymous messages are paused right now. Add your name to send it.",
        fieldErrors: { isAnonymous: "Anonymous messages are paused" },
      },
    };
  }

  let senderProfileId: ObjectId | null = null;
  if (input.senderStudentId) {
    const sender = await db
      .collection<ProfileDoc>(COLLECTIONS.profiles)
      .findOne(
        { normalized_student_id: normalizeStudentId(input.senderStudentId) },
        { projection: { _id: 1 } },
      );
    senderProfileId = sender?._id ?? null;
  }

  let recipientProfileId: ObjectId | null = null;
  let recipientName = input.recipientName;

  if (input.recipientProfileId) {
    const recipient = await db
      .collection<ProfileDoc>(COLLECTIONS.profiles)
      .findOne(
        { _id: new ObjectId(input.recipientProfileId) },
        { projection: { full_name: 1 } },
      );
    if (recipient) {
      recipientProfileId = recipient._id ?? null;
      recipientName = recipient.full_name;
    }
  }

  const now = new Date();

  const doc: AppreciationDoc = {
    sender_profile_id: senderProfileId,
    sender_display_name: input.isAnonymous ? null : input.senderName.trim(),
    recipient_profile_id: recipientProfileId,
    recipient_name: recipientName,
    body: input.body,
    is_anonymous: input.isAnonymous,
    visibility: input.visibility,
    moderation_status: "pending",
    consent_given_at: input.visibility === "public" ? now : null,
    consent_version: input.visibility === "public" ? settings.consent_version : null,
    moderated_by: null,
    moderated_at: null,
    moderation_note: null,
    created_at: now,
    updated_at: now,
  };

  try {
    const result = await db
      .collection<AppreciationDoc>(COLLECTIONS.appreciations)
      .insertOne(doc);

    revalidatePath("/appreciation");
    revalidatePath("/admin/appreciations");

    return {
      ok: true,
      data: {
        id: result.insertedId.toHexString(),
        visibility: input.visibility,
      },
    };
  } catch (error) {
    console.error("[appreciation] insert failed:", (error as Error).message);
    return { ok: false, error: { message: GENERIC_ERROR } };
  }
}
