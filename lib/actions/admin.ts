"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { hash } from "bcryptjs";
import type { ActionResult } from "@/types";
import { requireAdminAction } from "@/lib/auth";
import { getDb } from "@/lib/db/mongo";
import {
  COLLECTIONS,
  hex,
  objectId,
  type AnnouncementDoc,
  type AppreciationDoc,
  type CategoryDoc,
  type LevelDoc,
  type NominationDoc,
  type NomineeDoc,
  type SettingsDoc,
  type SubmissionDoc,
} from "@/lib/db/types";
import {
  adminRoleSchema,
  adminUpdateSchema,
  announcementFormSchema,
  categoryFormSchema,
  flagSubmissionSchema,
  moderationSchema,
  nominationDecisionSchema,
  nomineeSchema,
  nomineeStatusSchema,
  settingsFormSchema,
  zodFieldErrors,
} from "@/lib/validations/schemas";
import { lagosInputToIso } from "@/lib/utils/datetime";
import { writeAudit } from "@/lib/utils/audit";
import { deleteParticipantData } from "@/lib/participants/delete-core";
import { createMongoParticipantDeleteStore } from "@/lib/data/participant-delete";

const BCRYPT_ROUNDS = 12;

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

function invalid<T = null>(error: z.ZodError): ActionResult<T> {
  return {
    ok: false,
    error: {
      message: "Please check the highlighted fields.",
      fieldErrors: zodFieldErrors(error),
    },
  };
}

function isDuplicateKey(error: unknown): boolean {
  return (error as { code?: number } | null)?.code === 11000;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/* -------------------------------------------------------------------------- */
/* Appreciation moderation                                                     */
/* -------------------------------------------------------------------------- */

export async function moderateAppreciationAction(
  raw: unknown,
): Promise<ActionResult> {
  const actor = await requireAdminAction(["owner", "admin", "moderator"]);
  if (!actor) return unauthorised();

  const parsed = moderationSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);

  const db = await getDb();
  if (!db) return generic();

  const messageId = objectId(parsed.data.messageId);
  if (!messageId) return generic();

  const message = await db
    .collection<AppreciationDoc>(COLLECTIONS.appreciations)
    .findOne({ _id: messageId }, { projection: { visibility: 1 } });

  if (!message) {
    return { ok: false, error: { message: "That message no longer exists." } };
  }

  if (parsed.data.decision === "approved" && message.visibility !== "public") {
    return {
      ok: false,
      error: {
        message:
          "Private messages cannot be published. Ask the sender for consent first.",
      },
    };
  }

  await db.collection<AppreciationDoc>(COLLECTIONS.appreciations).updateOne(
    { _id: messageId },
    {
      $set: {
        moderation_status: parsed.data.decision,
        moderated_by: objectId(actor.id),
        moderated_at: new Date(),
        moderation_note: parsed.data.note?.trim() || null,
        updated_at: new Date(),
      },
    },
  );

  await writeAudit({
    actor,
    action: `appreciation.${parsed.data.decision}`,
    entityType: "appreciation",
    entityId: parsed.data.messageId,
    metadata: { note: parsed.data.note ?? null },
  });

  revalidatePath("/admin/appreciations");
  revalidatePath("/appreciation");
  revalidatePath("/");

  return { ok: true, data: null };
}

/* -------------------------------------------------------------------------- */
/* Nominations and public nominees                                             */
/* -------------------------------------------------------------------------- */

export async function setNominationStatusAction(
  raw: unknown,
): Promise<ActionResult> {
  const actor = await requireAdminAction(["owner", "admin", "moderator"]);
  if (!actor) return unauthorised();

  const parsed = nominationDecisionSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);

  const db = await getDb();
  if (!db) return generic();

  const nominationId = objectId(parsed.data.nominationId);
  if (!nominationId) return generic();

  await db.collection<NominationDoc>(COLLECTIONS.nominations).updateOne(
    { _id: nominationId },
    { $set: { status: parsed.data.decision } },
  );

  await writeAudit({
    actor,
    action: `nomination.${parsed.data.decision}`,
    entityType: "nomination",
    entityId: parsed.data.nominationId,
  });

  revalidatePath("/admin/nominations");
  return { ok: true, data: null };
}

const removeNoteSchema = z.object({
  nominationId: z.string().trim().regex(/^[a-f0-9]{24}$/i, "Unknown nomination"),
});

/**
 * Removes the free-text note from a nomination. The note is private data about
 * a third party, so an admin can clear it without touching the nomination
 * itself. The original text is recorded in the audit metadata for the record.
 */
export async function removeNominationNoteAction(
  raw: unknown,
): Promise<ActionResult> {
  const actor = await requireAdminAction(["owner", "admin", "moderator"]);
  if (!actor) return unauthorised();

  const parsed = removeNoteSchema.safeParse(raw);
  if (!parsed.success) return generic();

  const db = await getDb();
  if (!db) return generic();

  const nominationId = objectId(parsed.data.nominationId);
  if (!nominationId) return generic();

  const nomination = await db
    .collection<NominationDoc>(COLLECTIONS.nominations)
    .findOne({ _id: nominationId });
  if (!nomination) return generic();

  const previousNote = nomination.note;

  await db.collection<NominationDoc>(COLLECTIONS.nominations).updateOne(
    { _id: nominationId },
    {
      $set: {
        note: null,
        share_note_on_wrapped: false,
        note_flagged: false,
      },
    },
  );

  await writeAudit({
    actor,
    action: "nomination.note_removed",
    entityType: "nomination",
    entityId: parsed.data.nominationId,
    metadata: { previous_note: previousNote },
  });

  revalidatePath("/admin/nominations");
  revalidatePath("/admin/submissions");
  revalidatePath(`/admin/submissions/${hex(nomination.submission_id)}`);
  return { ok: true, data: null };
}

export async function promoteNominationAction(
  raw: unknown,
): Promise<ActionResult<{ nomineeId: string }>> {
  const actor = await requireAdminAction(["owner", "admin"]);
  if (!actor) return unauthorised();

  const parsed = z
    .object({ nominationId: z.string().trim().regex(/^[a-f0-9]{24}$/i) })
    .safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);

  const db = await getDb();
  if (!db) return generic();

  const nominationId = objectId(parsed.data.nominationId);
  if (!nominationId) return generic();

  const nomination = await db
    .collection<NominationDoc>(COLLECTIONS.nominations)
    .findOne({ _id: nominationId });
  if (!nomination) {
    return { ok: false, error: { message: "That nomination no longer exists." } };
  }

  const existing = await db.collection<NomineeDoc>(COLLECTIONS.nominees).findOne({
    category_id: nomination.category_id,
    display_name: {
      $regex: `^${escapeRegex(nomination.recipient_name)}$`,
      $options: "i",
    },
  });

  if (existing) {
    return {
      ok: false,
      error: { message: "That person is already a nominee in this category." },
    };
  }

  const now = new Date();
  const insert = await db.collection<NomineeDoc>(COLLECTIONS.nominees).insertOne({
    category_id: nomination.category_id,
    profile_id: nomination.recipient_profile_id,
    display_name: nomination.recipient_name,
    academic_level_id: nomination.recipient_level_id,
    status: "nominated",
    disqualification_reason: null,
    shortlisted_at: null,
    created_at: now,
    updated_at: now,
  });

  await db.collection<NominationDoc>(COLLECTIONS.nominations).updateOne(
    { _id: nominationId },
    { $set: { status: "valid" } },
  );

  const nomineeId = insert.insertedId.toHexString();

  await writeAudit({
    actor,
    action: "nominee.created",
    entityType: "nominee",
    entityId: nomineeId,
    metadata: {
      nomination_id: parsed.data.nominationId,
      display_name: nomination.recipient_name,
    },
  });

  revalidatePath("/admin/nominations");
  revalidatePath("/admin/awards");
  return { ok: true, data: { nomineeId } };
}

export async function setNomineeStatusAction(
  raw: unknown,
): Promise<ActionResult> {
  const actor = await requireAdminAction(["owner", "admin"]);
  if (!actor) return unauthorised();

  const parsed = nomineeStatusSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);

  if (
    parsed.data.status === "disqualified" &&
    (parsed.data.reason?.trim().length ?? 0) < 5
  ) {
    return {
      ok: false,
      error: {
        message: "A disqualification needs a reason.",
        fieldErrors: { reason: "Explain why this nominee is disqualified" },
      },
    };
  }

  const db = await getDb();
  if (!db) return generic();

  const nomineeId = objectId(parsed.data.nomineeId);
  if (!nomineeId) return generic();

  await db.collection<NomineeDoc>(COLLECTIONS.nominees).updateOne(
    { _id: nomineeId },
    {
      $set: {
        status: parsed.data.status,
        disqualification_reason:
          parsed.data.status === "disqualified"
            ? (parsed.data.reason?.trim() ?? null)
            : null,
        shortlisted_at:
          parsed.data.status === "shortlisted" ? new Date() : null,
        updated_at: new Date(),
      },
    },
  );

  await writeAudit({
    actor,
    action: `nominee.${parsed.data.status}`,
    entityType: "nominee",
    entityId: parsed.data.nomineeId,
    metadata: { reason: parsed.data.reason ?? null },
  });

  revalidatePath("/admin/nominations");
  revalidatePath("/admin/awards");
  revalidatePath("/awards");
  return { ok: true, data: null };
}

export async function createNomineeAction(
  raw: unknown,
): Promise<ActionResult<{ nomineeId: string }>> {
  const actor = await requireAdminAction(["owner", "admin"]);
  if (!actor) return unauthorised();

  const parsed = nomineeSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);

  const db = await getDb();
  if (!db) return generic();

  const categoryId = objectId(parsed.data.categoryId);
  if (!categoryId) return generic();

  let levelId = null;
  if (parsed.data.levelCode) {
    const level = await db
      .collection<LevelDoc>(COLLECTIONS.levels)
      .findOne({ code: parsed.data.levelCode });
    levelId = level?._id ?? null;
  }

  const now = new Date();
  const insert = await db.collection<NomineeDoc>(COLLECTIONS.nominees).insertOne({
    category_id: categoryId,
    profile_id: null,
    display_name: parsed.data.displayName,
    academic_level_id: levelId,
    status: "nominated",
    disqualification_reason: null,
    shortlisted_at: null,
    created_at: now,
    updated_at: now,
  });

  const nomineeId = insert.insertedId.toHexString();

  await writeAudit({
    actor,
    action: "nominee.created_manually",
    entityType: "nominee",
    entityId: nomineeId,
    metadata: { display_name: parsed.data.displayName },
  });

  revalidatePath("/admin/nominations");
  return { ok: true, data: { nomineeId } };
}

/* -------------------------------------------------------------------------- */
/* Awards                                                                      */
/* -------------------------------------------------------------------------- */

export async function saveCategoryAction(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  const actor = await requireAdminAction(["owner", "admin"]);
  if (!actor) return unauthorised();

  const parsed = categoryFormSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);

  const db = await getDb();
  if (!db) return generic();

  const input = parsed.data;
  const now = new Date();
  const fields = {
    slug: input.slug,
    name: input.name,
    meaning: input.meaning,
    sort_order: input.sortOrder,
    is_active: input.isActive,
    is_optional: input.isOptional,
    selection_mode: input.selectionMode,
    voting_enabled: input.votingEnabled,
    voting_opens_at: toDate(lagosInputToIso(input.votingOpensAt)),
    voting_closes_at: toDate(lagosInputToIso(input.votingClosesAt)),
    results_visible: input.resultsVisible,
    wrapped_slide_key: input.wrappedSlideKey,
    updated_at: now,
  };

  const categories = db.collection<CategoryDoc>(COLLECTIONS.categories);

  try {
    if (input.id) {
      const id = objectId(input.id);
      if (!id) return generic();
      const result = await categories.updateOne({ _id: id }, { $set: fields });
      if (result.matchedCount === 0) {
        return { ok: false, error: { message: "That award no longer exists." } };
      }
      await writeAudit({
        actor,
        action: "award.updated",
        entityType: "category",
        entityId: input.id,
        metadata: { slug: input.slug, voting_enabled: input.votingEnabled },
      });
      revalidatePath("/admin/awards");
      revalidatePath("/awards");
      revalidatePath(`/awards/${input.slug}`);
      revalidatePath("/");
      return { ok: true, data: { id: input.id } };
    }

    const insert = await categories.insertOne({
      ...fields,
      results_revealed_at: null,
      created_at: now,
    });
    const id = insert.insertedId.toHexString();
    await writeAudit({
      actor,
      action: "award.created",
      entityType: "category",
      entityId: id,
      metadata: { slug: input.slug, voting_enabled: input.votingEnabled },
    });
    revalidatePath("/admin/awards");
    revalidatePath("/awards");
    revalidatePath(`/awards/${input.slug}`);
    revalidatePath("/");
    return { ok: true, data: { id } };
  } catch (error) {
    if (isDuplicateKey(error)) {
      return {
        ok: false,
        error: {
          message: "That slug is already used by another award.",
          fieldErrors: { slug: "Slug already in use" },
        },
      };
    }
    console.error("[awards] save failed:", (error as Error).message);
    return generic();
  }
}

/* -------------------------------------------------------------------------- */
/* Announcements                                                               */
/* -------------------------------------------------------------------------- */

export async function saveAnnouncementAction(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  const actor = await requireAdminAction(["owner", "admin"]);
  if (!actor) return unauthorised();

  const parsed = announcementFormSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);

  const db = await getDb();
  if (!db) return generic();

  const input = parsed.data;
  const now = new Date();
  const fields = {
    title: input.title,
    body: input.body,
    kind: input.kind,
    is_published: input.isPublished,
    published_at: input.isPublished ? now : null,
    pinned: input.pinned,
    updated_at: now,
  };

  const announcements = db.collection<AnnouncementDoc>(COLLECTIONS.announcements);

  try {
    if (input.id) {
      const id = objectId(input.id);
      if (!id) return generic();
      const result = await announcements.updateOne({ _id: id }, { $set: fields });
      if (result.matchedCount === 0) {
        return {
          ok: false,
          error: { message: "That announcement no longer exists." },
        };
      }
      await writeAudit({
        actor,
        action: input.isPublished ? "announcement.published" : "announcement.saved",
        entityType: "announcement",
        entityId: input.id,
        metadata: { title: input.title },
      });
      revalidatePath("/announcements");
      revalidatePath("/admin/announcements");
      revalidatePath("/");
      return { ok: true, data: { id: input.id } };
    }

    const insert = await announcements.insertOne({
      ...fields,
      created_by: objectId(actor.id),
      created_at: now,
    });
    const id = insert.insertedId.toHexString();
    await writeAudit({
      actor,
      action: input.isPublished ? "announcement.published" : "announcement.saved",
      entityType: "announcement",
      entityId: id,
      metadata: { title: input.title },
    });
    revalidatePath("/announcements");
    revalidatePath("/admin/announcements");
    revalidatePath("/");
    return { ok: true, data: { id } };
  } catch (error) {
    console.error("[announcements] save failed:", (error as Error).message);
    return generic();
  }
}

/* -------------------------------------------------------------------------- */
/* Campaign settings                                                           */
/* -------------------------------------------------------------------------- */

export async function saveSettingsAction(raw: unknown): Promise<ActionResult> {
  const actor = await requireAdminAction(["owner"]);
  if (!actor) return unauthorised();

  const parsed = settingsFormSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);

  const db = await getDb();
  if (!db) return generic();

  const value = parsed.data;
  const now = new Date();
  const rows = Object.entries({
    association_name: value.association_name,
    association_full_name: value.association_full_name,
    social_director: value.social_director,
    contact_email: value.contact_email,
    questionnaire_status: value.questionnaire_status,
    questionnaire_closes_at: lagosInputToIso(value.questionnaire_closes_at),
    voting_enabled: value.voting_enabled,
    voting_opens_at: lagosInputToIso(value.voting_opens_at),
    voting_closes_at: lagosInputToIso(value.voting_closes_at),
    results_visible: value.results_visible,
    results_revealed_at: lagosInputToIso(value.results_revealed_at),
    wrapped_enabled: value.wrapped_enabled,
    wrapped_slides: value.wrapped_slides,
    hidden_award_categories: value.hidden_award_categories,
    comedy_slide_label: value.comedy_slide_label,
    card_requires_full_questionnaire: value.card_requires_full_questionnaire,
    directory_search_enabled: value.directory_search_enabled,
    nominations_minimum: value.nominations_minimum,
    appreciation_public_enabled: value.appreciation_public_enabled,
    anonymous_appreciations_enabled: value.anonymous_appreciations_enabled,
  });

  try {
    await db.collection<SettingsDoc>(COLLECTIONS.settings).bulkWrite(
      rows.map(([key, settingValue]) => ({
        updateOne: {
          filter: { _id: key },
          update: {
            $set: {
              value: settingValue,
              updated_by: objectId(actor.id),
              updated_at: now,
            },
          },
          upsert: true,
        },
      })),
    );
  } catch (error) {
    console.error("[settings] save failed:", (error as Error).message);
    return generic();
  }

  await writeAudit({
    actor,
    action: "settings.updated",
    entityType: "settings",
    metadata: { keys: rows.map(([key]) => key) },
  });

  revalidatePath("/admin/settings");
  revalidatePath("/");
  revalidatePath("/participate");
  revalidatePath("/announcements");
  return { ok: true, data: null };
}

/* -------------------------------------------------------------------------- */
/* Submissions                                                                 */
/* -------------------------------------------------------------------------- */

export async function flagSubmissionAction(raw: unknown): Promise<ActionResult> {
  const actor = await requireAdminAction(["owner", "admin", "moderator"]);
  if (!actor) return unauthorised();

  const parsed = flagSubmissionSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);

  const db = await getDb();
  if (!db) return generic();

  const submissionId = objectId(parsed.data.submissionId);
  if (!submissionId) return generic();

  await db.collection<SubmissionDoc>(COLLECTIONS.submissions).updateOne(
    { _id: submissionId },
    {
      $set: {
        status: parsed.data.flagged ? "flagged" : "submitted",
        review_note: parsed.data.note?.trim() || null,
        updated_at: new Date(),
      },
    },
  );

  await writeAudit({
    actor,
    action: parsed.data.flagged ? "submission.flagged" : "submission.unflagged",
    entityType: "submission",
    entityId: parsed.data.submissionId,
    metadata: { note: parsed.data.note ?? null },
  });

  revalidatePath("/admin/submissions");
  revalidatePath(`/admin/submissions/${parsed.data.submissionId}`);
  return { ok: true, data: null };
}

const deleteParticipantSchema = z.object({
  submissionId: z.string().trim().regex(/^[a-f0-9]{24}$/i, "Unknown submission"),
  confirmation: z.string().trim().min(1).max(80),
});

/**
 * Permanent participant deletion. Only the Social Director (owner role) can
 * run this. The typed matric confirmation is checked on the server as well as
 * in the dialog, every related record is removed, and one anonymised audit
 * entry is written after the deletion succeeds.
 */
export async function deleteParticipantAction(
  raw: unknown,
): Promise<ActionResult<{ message: string }>> {
  const actor = await requireAdminAction(["owner"]);
  if (!actor) return unauthorised();

  const parsed = deleteParticipantSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);

  const db = await getDb();
  if (!db) return generic();

  const store = createMongoParticipantDeleteStore(db);
  const result = await deleteParticipantData({
    actor: { id: actor.id, role: actor.role },
    submissionId: parsed.data.submissionId,
    confirmation: parsed.data.confirmation,
    store,
  });

  if (!result.ok) {
    return { ok: false, error: { message: result.message } };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/submissions");
  revalidatePath(`/admin/submissions/${parsed.data.submissionId}`);
  revalidatePath("/admin/wraps");
  revalidatePath("/admin/awards");
  revalidatePath("/wraps");
  revalidatePath("/awards");
  revalidatePath("/");
  revalidatePath("/participate");

  return { ok: true, data: { message: result.data.message } };
}

/* -------------------------------------------------------------------------- */
/* Administrators                                                              */
/* -------------------------------------------------------------------------- */

export async function addAdminAction(raw: unknown): Promise<ActionResult> {
  const actor = await requireAdminAction(["owner"]);
  if (!actor) return unauthorised();

  const parsed = adminRoleSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);

  const db = await getDb();
  if (!db) return generic();

  const email = parsed.data.email;
  const password_hash = await hash(parsed.data.password, BCRYPT_ROUNDS);
  const now = new Date();

  try {
    await db.collection(COLLECTIONS.admins).insertOne({
      email,
      password_hash,
      display_name: parsed.data.displayName?.trim() || null,
      role: parsed.data.role,
      is_active: true,
      created_at: now,
      updated_at: now,
    });
  } catch (error) {
    if (isDuplicateKey(error)) {
      return {
        ok: false,
        error: { message: "That person is already an administrator." },
      };
    }
    console.error("[admins] add failed:", (error as Error).message);
    return generic();
  }

  await writeAudit({
    actor,
    action: "admin.added",
    entityType: "admin",
    metadata: { email, role: parsed.data.role },
  });

  revalidatePath("/admin/settings");
  return { ok: true, data: null };
}

export async function updateAdminAction(raw: unknown): Promise<ActionResult> {
  const actor = await requireAdminAction(["owner"]);
  if (!actor) return unauthorised();

  const parsed = adminUpdateSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);

  const db = await getDb();
  if (!db) return generic();

  const adminId = objectId(parsed.data.adminId);
  if (!adminId) return generic();

  const target = await db
    .collection(COLLECTIONS.admins)
    .findOne(
      { _id: adminId },
      { projection: { role: 1, is_active: 1 } },
    );

  if (!target) {
    return { ok: false, error: { message: "That administrator no longer exists." } };
  }

  const losingOwner =
    target.role === "owner" &&
    (!parsed.data.isActive || parsed.data.role !== "owner");

  if (losingOwner) {
    const ownerCount = await db
      .collection(COLLECTIONS.admins)
      .countDocuments({ role: "owner", is_active: true });

    if (ownerCount <= 1) {
      return {
        ok: false,
        error: { message: "At least one active owner must remain." },
      };
    }
  }

  await db.collection(COLLECTIONS.admins).updateOne(
    { _id: adminId },
    {
      $set: {
        role: parsed.data.role,
        is_active: parsed.data.isActive,
        updated_at: new Date(),
      },
    },
  );

  await writeAudit({
    actor,
    action: "admin.updated",
    entityType: "admin",
    entityId: parsed.data.adminId,
    metadata: { role: parsed.data.role, is_active: parsed.data.isActive },
  });

  revalidatePath("/admin/settings");
  return { ok: true, data: null };
}

function toDate(value: string | null): Date | null {
  return value ? new Date(value) : null;
}
