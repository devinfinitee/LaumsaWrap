"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { ObjectId } from "mongodb";
import type { ActionResult, CampaignSettings } from "@/types";
import { getDb } from "@/lib/db/mongo";
import {
  COLLECTIONS,
  type CategoryDoc,
  type LevelDoc,
  type NominationDoc,
  type ProfileDoc,
  type SubmissionDoc,
  type WrappedDoc,
} from "@/lib/db/types";
import { mapCategoryDoc, mapLevelDoc } from "@/lib/db/map";
import { getCampaignSettings } from "@/lib/data/campaign";
import { buildWrappedSlides } from "@/lib/wrapped/build-slides";
import { questionnaireSchema, zodFieldErrors } from "@/lib/validations/schemas";
import { generateWrappedToken, hashWrappedToken } from "@/lib/utils/token";
import { normalizeName, normalizeStudentId } from "@/lib/utils/text";
import { cleanNote } from "@/lib/utils/moderation";
import { getClientIp, getUserAgent, hashIp } from "@/lib/utils/request";
import {
  checkRateLimit,
  recordRateLimit,
} from "@/lib/utils/throttle";
import { verifyTurnstile } from "@/lib/utils/turnstile";

type SubmitResult = { token: string };

const GENERIC_ERROR =
  "Something went wrong while saving your entry. Please try again.";

const DUPLICATE_STUDENT =
  "An entry with this matric number has already been submitted. Open the personal link from your confirmation, or contact the Social Director.";

const MAX_PHOTO_BYTES = 1_048_576;
const RATE_WINDOW_SECONDS = 3_600;
const QUESTIONNAIRE_IP_LIMIT = 30;
const QUESTIONNAIRE_STUDENT_LIMIT = 3;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Photos arrive as data URLs that the browser already resized and re-encoded
 * (which also strips EXIF). The server still checks the declared type against
 * the real magic bytes and enforces the 1 MB limit after decoding.
 */
function decodePhotoDataUrl(
  dataUrl: string,
): { buffer: Buffer; mime: string } | null {
  const match = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl,
  );
  if (!match) return null;

  const mime = match[1];
  let buffer: Buffer;
  try {
    buffer = Buffer.from(match[2], "base64");
  } catch {
    return null;
  }

  if (buffer.byteLength === 0 || buffer.byteLength > MAX_PHOTO_BYTES) return null;

  const ok =
    mime === "image/webp"
      ? buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
      : mime === "image/jpeg"
        ? buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
        : mime === "image/png"
          ? buffer.subarray(0, 8).equals(PNG_SIGNATURE)
          : false;

  if (!ok) return null;
  return { buffer, mime };
}

export async function submitQuestionnaire(
  raw: unknown,
): Promise<ActionResult<SubmitResult>> {
  const parsed = questionnaireSchema.safeParse(raw);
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

  // Honeypot: a real participant never sees this field.
  if (input.company && input.company.trim().length > 0) {
    return { ok: false, error: { message: GENERIC_ERROR } };
  }

  if (input.startedAt && Date.now() - input.startedAt < 2_500) {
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
          "Submissions are not connected yet. The campaign team is finishing setup.",
      },
    };
  }

  const requestHeaders = await headers();
  const ip = getClientIp(requestHeaders);
  const ipHash = hashIp(ip);
  const userAgent = getUserAgent(requestHeaders);

  // Only completed submissions are counted against these limits (see the
  // record calls after the inserts). Retrying after a form mistake, duplicate
  // check or failed human check must not lock out the connection.
  const ipAllowed = await checkRateLimit(
    "questionnaire:ip",
    ipHash,
    QUESTIONNAIRE_IP_LIMIT,
    RATE_WINDOW_SECONDS,
  );
  if (!ipAllowed) {
    return {
      ok: false,
      error: {
        message:
          "Too many submissions from this connection. Please try again in a little while.",
      },
    };
  }

  const studentKey = hashIp(`student:${normalizeStudentId(input.studentId)}`);
  const studentAllowed = await checkRateLimit(
    "questionnaire:student",
    studentKey,
    QUESTIONNAIRE_STUDENT_LIMIT,
    RATE_WINDOW_SECONDS,
  );
  if (!studentAllowed) {
    return {
      ok: false,
      error: {
        message: "Too many submissions for this matric number. Try again later.",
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

  const [settings, levelDocs, categoryDocs] = await Promise.all([
    getCampaignSettings(),
    db.collection<LevelDoc>(COLLECTIONS.levels).find({ is_active: true }).toArray(),
    db
      .collection<CategoryDoc>(COLLECTIONS.categories)
      .find({ is_active: true })
      .toArray(),
  ]);

  const levels = levelDocs.map(mapLevelDoc);
  const categories = categoryDocs.map(mapCategoryDoc);

  if (levels.length === 0 || categories.length === 0) {
    return {
      ok: false,
      error: {
        message: "The campaign is still being set up. Please try again shortly.",
      },
    };
  }

  const windowError = checkQuestionnaireWindow(settings);
  if (windowError) return { ok: false, error: { message: windowError } };

  const photoInputs = input.photos ?? [];
  if (photoInputs.length > settings.max_photos_per_wrapped) {
    return {
      ok: false,
      error: {
        message: `You can add up to ${settings.max_photos_per_wrapped} photo${
          settings.max_photos_per_wrapped === 1 ? "" : "s"
        }.`,
      },
    };
  }

  const photos: Array<{ src: string; caption: string | null }> = [];
  let totalPhotoBytes = 0;
  for (const [index, photo] of photoInputs.entries()) {
    const decoded = decodePhotoDataUrl(photo.dataUrl);
    if (!decoded) {
      return {
        ok: false,
        error: {
          message: "One of your photos could not be read. Please choose another image.",
          fieldErrors: {
            [`photos.${index}.dataUrl`]: "Unsupported image or over 1 MB",
          },
        },
      };
    }
    totalPhotoBytes += decoded.buffer.byteLength;
    photos.push({
      src: photo.dataUrl,
      caption: photo.caption.trim() || null,
    });
  }

  if (totalPhotoBytes > 3 * MAX_PHOTO_BYTES) {
    return {
      ok: false,
      error: { message: "Your photos are too large together. Try fewer or smaller images." },
    };
  }

  // One photo per award nomination. The same magic-byte and size rules apply.
  const nominationPhotos = new Map<
    number,
    { dataUrl: string; mime: "image/webp" | "image/jpeg" | "image/png" }
  >();
  let nominationPhotoBytes = 0;
  for (const [index, nomination] of input.nominations.entries()) {
    if (!nomination.photo?.dataUrl) continue;
    const decoded = decodePhotoDataUrl(nomination.photo.dataUrl);
    if (!decoded) {
      return {
        ok: false,
        error: {
          message:
            "One of the nominee photos could not be read. Please choose another image.",
          fieldErrors: {
            [`nominations.${index}.photo.dataUrl`]:
              "Unsupported image or over 1 MB after compression",
          },
        },
      };
    }
    nominationPhotoBytes += decoded.buffer.byteLength;
    nominationPhotos.set(index, {
      dataUrl: nomination.photo.dataUrl,
      mime: decoded.mime as "image/webp" | "image/jpeg" | "image/png",
    });
  }

  if (nominationPhotoBytes > 8 * MAX_PHOTO_BYTES) {
    return {
      ok: false,
      error: {
        message:
          "The nominee photos are too large together. Try fewer photos or smaller images.",
      },
    };
  }

  const levelDoc = levelDocs.find((item) => item.code === input.levelCode);
  if (!levelDoc?._id) {
    return {
      ok: false,
      error: {
        message: "Choose your academic level.",
        fieldErrors: { levelCode: "Choose a valid level" },
      },
    };
  }

  if (!settings.scope_levels.includes(input.levelCode)) {
    return {
      ok: false,
      error: {
        message: "This level is not part of the campaign this year.",
        fieldErrors: { levelCode: "This level is not participating" },
      },
    };
  }

  const categoryBySlug = new Map(categories.map((item) => [item.slug, item]));
  const levelIdByCode = new Map(
    levelDocs.map((doc) => [doc.code, doc._id as ObjectId]),
  );

  if (input.nominations.length < settings.nominations_minimum) {
    return {
      ok: false,
      error: {
        message: `Nominate at least ${settings.nominations_minimum} ${
          settings.nominations_minimum === 1 ? "person" : "people"
        }.`,
        fieldErrors: { nominations: "Add at least one nomination" },
      },
    };
  }

  const selfName = normalizeName(input.fullName);
  for (const [index, nomination] of input.nominations.entries()) {
    if (!categoryBySlug.has(nomination.categorySlug)) {
      return {
        ok: false,
        error: {
          message: "One of the categories is no longer available.",
          fieldErrors: {
            [`nominations.${index}.categorySlug`]: "Category unavailable",
          },
        },
      };
    }
    if (normalizeName(nomination.recipientName) === selfName) {
      return {
        ok: false,
        error: {
          message: "You cannot nominate yourself.",
          fieldErrors: {
            [`nominations.${index}.recipientName`]: "You cannot nominate yourself",
          },
        },
      };
    }
    if (
      nomination.recipientLevelCode &&
      !levelIdByCode.has(nomination.recipientLevelCode)
    ) {
      return {
        ok: false,
        error: {
          message: "One of the nominee levels is invalid.",
          fieldErrors: {
            [`nominations.${index}.recipientLevelCode`]: "Choose a valid level",
          },
        },
      };
    }
  }

  const normalizedStudentId = normalizeStudentId(input.studentId);

  const existingProfile = await db
    .collection<ProfileDoc>(COLLECTIONS.profiles)
    .findOne(
      { normalized_student_id: normalizedStudentId },
      { projection: { _id: 1 } },
    );

  if (existingProfile) {
    return { ok: false, error: { message: DUPLICATE_STUDENT } };
  }

  const now = new Date();

  let profileId: ObjectId;
  try {
    const profile = await db.collection<ProfileDoc>(COLLECTIONS.profiles).insertOne({
      full_name: input.fullName.trim(),
      normalized_name: normalizeName(input.fullName),
      academic_level_id: levelDoc._id,
      student_id: input.studentId.trim(),
      normalized_student_id: normalizedStudentId,
      email: input.email.trim(),
      normalized_email: input.email.trim().toLowerCase(),
      is_directory_listed: input.directoryOptIn,
      created_at: now,
      updated_at: now,
    });
    profileId = profile.insertedId;
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      return { ok: false, error: { message: DUPLICATE_STUDENT } };
    }
    console.error("[questionnaire] profile insert failed:", (error as Error).message);
    return { ok: false, error: { message: GENERIC_ERROR } };
  }

  // Compensating cleanup: a failed submission must not leave a half-created
  // profile behind. MongoDB has no cross-collection transaction on the free
  // tier, so each step is undone explicitly in reverse order.
  const rollback = async (submissionId?: ObjectId) => {
    if (submissionId) {
      await db.collection(COLLECTIONS.wrapped).deleteMany({ submission_id: submissionId });
      await db
        .collection(COLLECTIONS.nominations)
        .deleteMany({ submission_id: submissionId });
      await db.collection(COLLECTIONS.submissions).deleteOne({ _id: submissionId });
    }
    await db.collection(COLLECTIONS.profiles).deleteOne({ _id: profileId });
  };

  let submissionId: ObjectId;
  try {
    const submission = await db.collection<SubmissionDoc>(COLLECTIONS.submissions).insertOne({
      profile_id: profileId,
      status: "submitted",
      form_version: settings.consent_version,
      submitted_at: now,
      ip_hash: ipHash,
      user_agent: userAgent,
      review_note: null,
      created_at: now,
      updated_at: now,
    });
    submissionId = submission.insertedId;
  } catch (error) {
    await rollback();
    console.error(
      "[questionnaire] submission insert failed:",
      (error as Error).message,
    );
    return { ok: false, error: { message: GENERIC_ERROR } };
  }

  const recipientIds = input.nominations
    .map((nomination) => nomination.recipientProfileId)
    .filter((value): value is string => Boolean(value));

  const recipientLevels = new Map<string, ObjectId | null>();
  if (recipientIds.length > 0) {
    const recipients = await db
      .collection<ProfileDoc>(COLLECTIONS.profiles)
      .find({ _id: { $in: recipientIds.map((id) => new ObjectId(id)) } })
      .toArray();
    for (const recipient of recipients) {
      recipientLevels.set(
        recipient._id!.toHexString(),
        recipient.academic_level_id as ObjectId,
      );
    }
  }

  const nominationRows: NominationDoc[] = input.nominations.map((nomination, index) => {
    const category = categoryBySlug.get(nomination.categorySlug)!;
    const recipientLevelId =
      (nomination.recipientLevelCode
        ? levelIdByCode.get(nomination.recipientLevelCode)
        : null) ??
      (nomination.recipientProfileId
        ? recipientLevels.get(nomination.recipientProfileId)
        : null) ??
      null;

    const cleaned = nomination.note.trim()
      ? cleanNote(nomination.note)
      : { text: "", flagged: false };

    return {
      submission_id: submissionId,
      category_id: new ObjectId(category.id),
      recipient_profile_id: nomination.recipientProfileId
        ? new ObjectId(nomination.recipientProfileId)
        : null,
      recipient_name: nomination.recipientName.trim(),
      recipient_level_id: recipientLevelId ?? null,
      note: cleaned.text || null,
      share_note_on_wrapped: true,
      note_flagged: cleaned.flagged,
      photo_data_url: nominationPhotos.get(index)?.dataUrl ?? null,
      photo_mime: nominationPhotos.get(index)?.mime ?? null,
      photo_consent_at: nominationPhotos.has(index) ? now : null,
      photo_consent_version: nominationPhotos.has(index)
        ? settings.consent_version
        : null,
      status: "pending",
      created_at: now,
    };
  });

  try {
    await db
      .collection<NominationDoc>(COLLECTIONS.nominations)
      .insertMany(nominationRows);
  } catch (error) {
    await rollback(submissionId);
    console.error(
      "[questionnaire] nominations insert failed:",
      (error as Error).message,
    );
    return { ok: false, error: { message: GENERIC_ERROR } };
  }

  const token = generateWrappedToken();

  const slides = buildWrappedSlides({
    participantName: input.fullName,
    settings,
    nominations: nominationRows.map((row) => {
      const category = categories.find(
        (item) => item.id === row.category_id.toHexString(),
      )!;
      return {
        recipient_name: row.recipient_name,
        note: row.note,
        photo_src: row.photo_data_url ?? null,
        category: {
          slug: category.slug,
          name: category.name,
          sort_order: category.sort_order,
          wrapped_slide_key: category.wrapped_slide_key,
        },
      };
    }),
    appreciation: null,
    photos,
  });

  try {
    await db.collection<WrappedDoc>(COLLECTIONS.wrapped).insertOne({
      profile_id: profileId,
      submission_id: submissionId,
      token_hash: hashWrappedToken(token),
      slides,
      photos: photos.length > 0 ? photos : undefined,
      photo_consent_version: photos.length > 0 ? settings.consent_version : null,
      photo_consent_at: photos.length > 0 ? now : null,
      publish_consent_at: null,
      publish_consent_version: null,
      publish_alias: null,
      listing_status: "private",
      published_at: null,
      published_by: null,
      flag_reason: null,
      is_published: true,
      view_count: 0,
      first_viewed_at: null,
      created_at: now,
      updated_at: now,
    });
  } catch (error) {
    await rollback(submissionId);
    console.error("[questionnaire] wrapped insert failed:", (error as Error).message);
    return { ok: false, error: { message: GENERIC_ERROR } };
  }

  await Promise.all([
    recordRateLimit("questionnaire:ip", ipHash),
    recordRateLimit("questionnaire:student", studentKey),
  ]);

  revalidatePath("/");
  revalidatePath("/awards");
  revalidatePath("/admin");
  revalidatePath("/admin/submissions");

  return { ok: true, data: { token } };
}

function checkQuestionnaireWindow(settings: CampaignSettings): string | null {
  const now = Date.now();
  if (settings.questionnaire_status === "closed") {
    return "Nominations are closed for this campaign.";
  }
  if (settings.questionnaire_status === "scheduled") {
    return "Nominations have not opened yet. Check the announcements for the date.";
  }
  if (
    settings.questionnaire_opens_at &&
    now < new Date(settings.questionnaire_opens_at).getTime()
  ) {
    return "Nominations have not opened yet. Check the announcements for the date.";
  }
  if (
    settings.questionnaire_closes_at &&
    now > new Date(settings.questionnaire_closes_at).getTime()
  ) {
    return `Nominations closed on ${settings.questionnaire_closes_at}.`;
  }
  return null;
}
