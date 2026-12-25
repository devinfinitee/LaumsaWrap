import { createHash } from "node:crypto";
import type { AdminRole } from "@/types";

/**
 * Pure orchestration for permanent participant deletion. MongoDB has no
 * cross-collection transaction on every deployment, so the server store
 * snapshots every document first and restores the snapshot if any delete step
 * (including media cleanup) fails. The same functions are used by the server
 * action and the unit tests.
 */

export type DeleteParticipantTarget = {
  profile: {
    id: string;
    studentId: string;
    fullName: string;
    email: string;
  };
  submissionIds: string[];
  ownNominationIds: string[];
  nominationAboutIds: string[];
  appreciationIds: string[];
  wrappedIds: string[];
  voteIds: string[];
  nomineeIds: string[];
  votesOnNomineeIds: string[];
  photoRefs: string[];
};

export type ParticipantDeletePlan = {
  profileId: string;
  collectionIds: {
    profiles: string[];
    submissions: string[];
    nominations: string[];
    appreciations: string[];
    wrapped: string[];
    votes: string[];
    nominees: string[];
  };
  photoRefs: string[];
  counts: {
    profiles: number;
    submissions: number;
    nominations: number;
    nominations_about: number;
    appreciations: number;
    wrapped: number;
    wrap_publication_records: number;
    votes: number;
    votes_on_nominees: number;
    nominees: number;
    photos: number;
  };
};

export type ParticipantDeleteSnapshot = {
  profiles: unknown[];
  submissions: unknown[];
  nominations: unknown[];
  appreciations: unknown[];
  wrapped: unknown[];
  votes: unknown[];
  nominees: unknown[];
};

export type ParticipantDeleteAudit = {
  actorId: string;
  action: "participant.deleted";
  entityType: "participant";
  entityId: string;
  metadata: {
    participant_ref: string;
  };
  createdAt: string;
};

export type ParticipantDeleteStore = {
  findTarget(submissionId: string): Promise<DeleteParticipantTarget | null>;
  snapshot(plan: ParticipantDeletePlan): Promise<ParticipantDeleteSnapshot>;
  deleteRecords(plan: ParticipantDeletePlan): Promise<void>;
  deletePhotos(plan: ParticipantDeletePlan): Promise<void>;
  restore(snapshot: ParticipantDeleteSnapshot): Promise<void>;
  writeAudit(entry: ParticipantDeleteAudit): Promise<void>;
};

export type DeleteParticipantErrorCode =
  | "forbidden"
  | "invalid"
  | "mismatch"
  | "not_found"
  | "failed";

export type DeleteParticipantResult =
  | {
      ok: true;
      data: {
        message: string;
        participantRef: string;
        counts: ParticipantDeletePlan["counts"];
      };
    }
  | {
      ok: false;
      code: DeleteParticipantErrorCode;
      message: string;
    };

function unique(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean)));
}

/** Only the owner role is the Social Director for deletion purposes. */
export function canDeleteParticipant(role: AdminRole | null | undefined): boolean {
  return role === "owner";
}

export function normalizeMatric(value: string): string {
  return value.trim().toUpperCase();
}

/** The typed confirmation must match the participant's matric number. */
export function confirmationMatches(
  confirmation: string,
  studentId: string,
): boolean {
  if (!confirmation.trim() || !studentId.trim()) return false;
  return normalizeMatric(confirmation) === normalizeMatric(studentId);
}

/**
 * Non-reversible reference for the audit log. It never contains the raw
 * profile id, name, matric number or email address.
 */
export function anonymiseParticipantId(
  profileId: string,
  salt: string = process.env.PARTICIPANT_ANON_SALT ?? "friendship-wrapped",
): string {
  const digest = createHash("sha256")
    .update(`${salt}:${profileId}`)
    .digest("hex")
    .slice(0, 24);
  return `p_${digest}`;
}

export function buildDeletePlan(
  target: DeleteParticipantTarget,
): ParticipantDeletePlan {
  const submissions = unique(target.submissionIds);
  const ownNominations = unique(target.ownNominationIds);
  const nominationsAbout = unique(target.nominationAboutIds);
  const nominations = unique([...ownNominations, ...nominationsAbout]);
  const appreciations = unique(target.appreciationIds);
  const wrapped = unique(target.wrappedIds);
  const votes = unique([...target.voteIds, ...target.votesOnNomineeIds]);
  const nominees = unique(target.nomineeIds);
  const photoRefs = unique(target.photoRefs);

  return {
    profileId: target.profile.id,
    collectionIds: {
      profiles: [target.profile.id],
      submissions,
      nominations,
      appreciations,
      wrapped,
      votes,
      nominees,
    },
    photoRefs,
    counts: {
      profiles: 1,
      submissions: submissions.length,
      nominations: ownNominations.length,
      nominations_about: nominationsAbout.length,
      appreciations: appreciations.length,
      wrapped: wrapped.length,
      // Publication state lives on each wrapped document in this schema, so
      // removing the wrapped record removes its publication records too.
      wrap_publication_records: wrapped.length,
      votes: unique(target.voteIds).length,
      votes_on_nominees: unique(target.votesOnNomineeIds).length,
      nominees: nominees.length,
      photos: photoRefs.length,
    },
  };
}

export async function deleteParticipantData({
  actor,
  submissionId,
  confirmation,
  store,
}: {
  actor: { id: string; role: AdminRole } | null;
  submissionId: string;
  confirmation: string;
  store: ParticipantDeleteStore;
}): Promise<DeleteParticipantResult> {
  if (!actor || !canDeleteParticipant(actor.role)) {
    return {
      ok: false,
      code: "forbidden",
      message: "Only the Social Director can delete participant data.",
    };
  }

  if (!submissionId.trim()) {
    return {
      ok: false,
      code: "invalid",
      message: "That submission was not valid.",
    };
  }

  const target = await store.findTarget(submissionId);
  if (!target?.profile) {
    return {
      ok: false,
      code: "not_found",
      message: "That participant could not be found. They may already be deleted.",
    };
  }

  if (!confirmationMatches(confirmation, target.profile.studentId)) {
    return {
      ok: false,
      code: "mismatch",
      message: "Type the participant's matric number exactly to confirm deletion.",
    };
  }

  const plan = buildDeletePlan(target);

  let snapshot: ParticipantDeleteSnapshot;
  try {
    snapshot = await store.snapshot(plan);
  } catch (error) {
    console.error(
      "[participant-delete] snapshot failed:",
      (error as Error).message,
    );
    return {
      ok: false,
      code: "failed",
      message: "Deletion could not start. Nothing was changed. Please try again.",
    };
  }

  try {
    await store.deleteRecords(plan);
    await store.deletePhotos(plan);
  } catch (error) {
    console.error("[participant-delete] delete failed:", (error as Error).message);
    try {
      await store.restore(snapshot);
    } catch (restoreError) {
      console.error(
        "[participant-delete] rollback failed:",
        (restoreError as Error).message,
      );
    }
    return {
      ok: false,
      code: "failed",
      message:
        "Deletion could not be completed. Changes were rolled back, so nothing is lost. Please try again.",
    };
  }

  const participantRef = anonymiseParticipantId(plan.profileId);
  const auditEntry: ParticipantDeleteAudit = {
    actorId: actor.id,
    action: "participant.deleted",
    entityType: "participant",
    entityId: participantRef,
    metadata: {
      participant_ref: participantRef,
    },
    createdAt: new Date().toISOString(),
  };

  try {
    await store.writeAudit(auditEntry);
  } catch (error) {
    console.error(
      "[participant-delete] audit write failed:",
      (error as Error).message,
    );
    try {
      await store.restore(snapshot);
    } catch (restoreError) {
      console.error(
        "[participant-delete] rollback after audit failure failed:",
        (restoreError as Error).message,
      );
    }
    return {
      ok: false,
      code: "failed",
      message:
        "Deletion could not be recorded, so changes were rolled back. Please try again.",
    };
  }

  return {
    ok: true,
    data: {
      message: "Participant data deleted permanently.",
      participantRef,
      counts: plan.counts,
    },
  };
}
