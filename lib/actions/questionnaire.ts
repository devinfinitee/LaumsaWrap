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
import { getCampaignSettings, buildWrappedSlides } from "@/lib/data/campaign";
import { questionnaireSchema, zodFieldErrors } from "@/lib/validations/schemas";
import { generateWrappedToken, hashWrappedToken } from "@/lib/utils/token";
import { normalizeName, normalizeStudentId } from "@/lib/utils/text";
import { getClientIp, getUserAgent, hashIp } from "@/lib/utils/request";
import { consumeRateLimit } from "@/lib/utils/throttle";
import { verifyTurnstile } from "@/lib/utils/turnstile";

type SubmitResult = { token: string };

const GENERIC_ERROR =
  "Something went wrong while saving your entry. Please try again.";

const DUPLICATE_STUDENT =
  "An entry with this student ID has already been submitted. Open the personal link from your confirmation, or contact the Social Director.";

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

  const ipAllowed = await consumeRateLimit("questionnaire:ip", ipHash, 5, 3_600);
  if (!ipAllowed) {
    return {
      ok: false,
      error: {
        message:
          "Too many attempts from this connection. Please try again in a little while.",
      },
    };
  }

  const studentKey = hashIp(`student:${normalizeStudentId(input.studentId)}`);
  const studentAllowed = await consumeRateLimit(
    "questionnaire:student",
    studentKey,
    3,
    3_600,
  );
  if (!studentAllowed) {
    return {
      ok: false,
      error: { message: "Too many attempts for this student ID. Try again later." },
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

  const nominationRows: NominationDoc[] = input.nominations.map((nomination) => {
    const category = categoryBySlug.get(nomination.categorySlug)!;
    const recipientLevelId =
      (nomination.recipientLevelCode
        ? levelIdByCode.get(nomination.recipientLevelCode)
        : null) ??
      (nomination.recipientProfileId
        ? recipientLevels.get(nomination.recipientProfileId)
        : null) ??
      null;

    return {
      submission_id: submissionId,
      category_id: new ObjectId(category.id),
      recipient_profile_id: nomination.recipientProfileId
        ? new ObjectId(nomination.recipientProfileId)
        : null,
      recipient_name: nomination.recipientName.trim(),
      recipient_level_id: recipientLevelId ?? null,
      note: nomination.note.trim() || null,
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
        category: {
          name: category.name,
          wrapped_slide_key: category.wrapped_slide_key,
        },
      };
    }),
    appreciation: null,
  });

  try {
    await db.collection<WrappedDoc>(COLLECTIONS.wrapped).insertOne({
      profile_id: profileId,
      submission_id: submissionId,
      token_hash: hashWrappedToken(token),
      slides,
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
