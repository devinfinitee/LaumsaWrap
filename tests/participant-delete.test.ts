import test from "node:test";
import assert from "node:assert/strict";
import {
  anonymiseParticipantId,
  buildDeletePlan,
  canDeleteParticipant,
  confirmationMatches,
  deleteParticipantData,
  type DeleteParticipantTarget,
  type ParticipantDeleteAudit,
  type ParticipantDeletePlan,
  type ParticipantDeleteSnapshot,
  type ParticipantDeleteStore,
} from "../lib/participants/delete-core";
import type { AdminRole } from "../types";

const TARGET: DeleteParticipantTarget = {
  profile: {
    id: "profile-1",
    studentId: "MED/2026/001",
    fullName: "Ada Obi",
    email: "ada@example.com",
  },
  submissionIds: ["sub-1", "sub-2"],
  ownNominationIds: ["nom-1", "nom-shared"],
  // nom-shared appears on both sides to check de-duplication.
  nominationAboutIds: ["nom-about-1", "nom-shared"],
  appreciationIds: ["app-1"],
  wrappedIds: ["wrap-1"],
  voteIds: ["vote-1", "vote-shared"],
  nomineeIds: ["nominee-1"],
  votesOnNomineeIds: ["vote-on-nominee", "vote-shared"],
  photoRefs: ["nomination:nom-1", "wrapped:wrap-1"],
};

const OWNER = { id: "admin-owner", role: "owner" as AdminRole };

function createFakeStore(options: {
  target?: DeleteParticipantTarget | null;
  failPhotoDelete?: boolean;
  failSnapshot?: boolean;
  failAudit?: boolean;
} = {}) {
  const plan = buildDeletePlan(options.target === undefined ? TARGET : options.target ?? TARGET);
  const rows = new Map<string, Record<string, unknown>>();
  for (const [collection, values] of Object.entries(plan.collectionIds)) {
    for (const id of values) {
      rows.set(`${collection}:${id}`, { _id: id, collection });
    }
  }
  const photos = new Set<string>(plan.photoRefs);
  const audit: ParticipantDeleteAudit[] = [];
  const calls = {
    findTarget: 0,
    snapshot: 0,
    deleteRecords: 0,
    deletePhotos: 0,
    restore: 0,
  };

  function listRows(
    collection: string,
    values: string[],
  ): Array<Record<string, unknown>> {
    return values.flatMap((id) => {
      const row = rows.get(`${collection}:${id}`);
      return row ? [{ ...row }] : [];
    });
  }

  const store: ParticipantDeleteStore = {
    async findTarget() {
      calls.findTarget += 1;
      if (options.target === null) return null;
      return options.target ?? TARGET;
    },
    async snapshot(): Promise<ParticipantDeleteSnapshot> {
      calls.snapshot += 1;
      if (options.failSnapshot) throw new Error("snapshot failed");
      return {
        profiles: listRows("profiles", plan.collectionIds.profiles),
        submissions: listRows("submissions", plan.collectionIds.submissions),
        nominations: listRows("nominations", plan.collectionIds.nominations),
        appreciations: listRows("appreciations", plan.collectionIds.appreciations),
        wrapped: listRows("wrapped", plan.collectionIds.wrapped),
        votes: listRows("votes", plan.collectionIds.votes),
        nominees: listRows("nominees", plan.collectionIds.nominees),
      };
    },
    async deleteRecords(): Promise<void> {
      calls.deleteRecords += 1;
      for (const [collection, values] of Object.entries(plan.collectionIds)) {
        for (const id of values) rows.delete(`${collection}:${id}`);
      }
    },
    async deletePhotos(): Promise<void> {
      calls.deletePhotos += 1;
      if (options.failPhotoDelete) {
        throw new Error("storage delete failed");
      }
      for (const ref of plan.photoRefs) {
        const separator = ref.indexOf(":");
        const kind = ref.slice(0, separator);
        const id = ref.slice(separator + 1);
        const collection = kind === "nomination" ? "nominations" : "wrapped";
        if (rows.has(`${collection}:${id}`)) {
          throw new Error("photo document still exists");
        }
        photos.delete(ref);
      }
    },
    async restore(snapshot: ParticipantDeleteSnapshot): Promise<void> {
      calls.restore += 1;
      const buckets: Array<[string, unknown[]]> = [
        ["profiles", snapshot.profiles],
        ["submissions", snapshot.submissions],
        ["nominations", snapshot.nominations],
        ["appreciations", snapshot.appreciations],
        ["wrapped", snapshot.wrapped],
        ["votes", snapshot.votes],
        ["nominees", snapshot.nominees],
      ];
      for (const [collection, docs] of buckets) {
        for (const doc of docs) {
          const row = doc as Record<string, unknown>;
          rows.set(`${collection}:${String(row._id)}`, row);
        }
      }
      for (const ref of plan.photoRefs) photos.add(ref);
    },
    async writeAudit(entry: ParticipantDeleteAudit): Promise<void> {
      if (options.failAudit) throw new Error("audit write failed");
      audit.push(entry);
    },
  };

  return { store, rows, photos, audit, calls, plan };
}

test("buildDeletePlan de-duplicates shared rows and counts them once", () => {
  const plan = buildDeletePlan(TARGET);
  assert.deepEqual(plan.collectionIds.nominations, [
    "nom-1",
    "nom-shared",
    "nom-about-1",
  ]);
  assert.deepEqual(plan.collectionIds.votes, [
    "vote-1",
    "vote-shared",
    "vote-on-nominee",
  ]);
  assert.deepEqual(plan.counts, {
    profiles: 1,
    submissions: 2,
    nominations: 2,
    nominations_about: 2,
    appreciations: 1,
    wrapped: 1,
    wrap_publication_records: 1,
    votes: 2,
    votes_on_nominees: 2,
    nominees: 1,
    photos: 2,
  });
});

test("confirmationMatches trims and ignores case but rejects wrong or blank values", () => {
  assert.equal(confirmationMatches("MED/2026/001", "MED/2026/001"), true);
  assert.equal(confirmationMatches("  med/2026/001  ", "MED/2026/001"), true);
  assert.equal(confirmationMatches("MED/2026/002", "MED/2026/001"), false);
  assert.equal(confirmationMatches("", "MED/2026/001"), false);
  assert.equal(confirmationMatches("   ", "MED/2026/001"), false);
});

test("anonymiseParticipantId is deterministic, opaque and salt-dependent", () => {
  const first = anonymiseParticipantId("profile-1", "salt-a");
  const second = anonymiseParticipantId("profile-1", "salt-a");
  const otherSalt = anonymiseParticipantId("profile-1", "salt-b");
  assert.equal(first, second);
  assert.match(first, /^p_[a-f0-9]{24}$/);
  assert.ok(!first.includes("profile-1"));
  assert.notEqual(first, otherSalt);
});

test("only the owner role can delete participant data", async () => {
  assert.equal(canDeleteParticipant("owner"), true);
  const blockedRoles: Array<AdminRole | null> = [
    "admin",
    "wrap_publisher",
    "moderator",
    null,
  ];
  for (const role of blockedRoles) {
    assert.equal(canDeleteParticipant(role), false);
    const fake = createFakeStore();
    const result = await deleteParticipantData({
      actor: role ? { id: "admin-x", role } : null,
      submissionId: "sub-1",
      confirmation: TARGET.profile.studentId,
      store: fake.store,
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.code, "forbidden");
    assert.equal(fake.calls.findTarget, 0);
    assert.equal(fake.calls.deleteRecords, 0);
    assert.equal(fake.audit.length, 0);
  }
});

test("a wrong matric number stops deletion before anything changes", async () => {
  const fake = createFakeStore();
  const before = new Map(fake.rows);
  const result = await deleteParticipantData({
    actor: OWNER,
    submissionId: "sub-1",
    confirmation: "WRONG/ID",
    store: fake.store,
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "mismatch");
  assert.equal(fake.calls.deleteRecords, 0);
  assert.equal(fake.calls.deletePhotos, 0);
  assert.equal(fake.calls.restore, 0);
  assert.equal(fake.audit.length, 0);
  assert.deepEqual(fake.rows, before);
  assert.equal(fake.photos.size, 2);
});

test("missing participant returns not_found without touching the store", async () => {
  const fake = createFakeStore({ target: null });
  const result = await deleteParticipantData({
    actor: OWNER,
    submissionId: "sub-missing",
    confirmation: TARGET.profile.studentId,
    store: fake.store,
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "not_found");
  assert.equal(fake.calls.snapshot, 0);
  assert.equal(fake.calls.deleteRecords, 0);
  assert.equal(fake.audit.length, 0);
});

test("owner deletion removes every related row and photo and writes one anonymised audit entry", async () => {
  const fake = createFakeStore();
  const result = await deleteParticipantData({
    actor: OWNER,
    submissionId: "sub-1",
    confirmation: "  med/2026/001  ",
    store: fake.store,
  });

  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(fake.rows.size, 0, "all related rows must be removed");
  assert.equal(fake.photos.size, 0, "all embedded photo refs must be removed");
  assert.equal(fake.calls.snapshot, 1);
  assert.equal(fake.calls.deleteRecords, 1);
  assert.equal(fake.calls.deletePhotos, 1);
  assert.equal(fake.calls.restore, 0);
  assert.equal(fake.audit.length, 1);

  const entry = fake.audit[0]!;
  assert.equal(entry.actorId, OWNER.id);
  assert.equal(entry.action, "participant.deleted");
  assert.equal(entry.entityType, "participant");
  assert.match(entry.entityId, /^p_[a-f0-9]{24}$/);
  assert.equal(entry.metadata.participant_ref, entry.entityId);
  assert.deepEqual(Object.keys(entry.metadata), ["participant_ref"]);
  assert.ok(!Number.isNaN(Date.parse(entry.createdAt)));

  const serialized = JSON.stringify(fake.audit);
  for (const secret of [
    "Ada",
    "Obi",
    "MED/2026/001",
    "ada@example.com",
    "profile-1",
  ]) {
    assert.ok(
      !serialized.includes(secret),
      `audit entry must not contain ${secret}`,
    );
  }
  assert.equal(result.data.message, "Participant data deleted permanently.");
});

test("a photo cleanup failure rolls back every deleted row and writes no audit entry", async () => {
  const fake = createFakeStore({ failPhotoDelete: true });
  const before = new Map(fake.rows);
  const result = await deleteParticipantData({
    actor: OWNER,
    submissionId: "sub-1",
    confirmation: TARGET.profile.studentId,
    store: fake.store,
  });

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.code, "failed");
    assert.match(result.message, /rolled back/i);
    assert.match(result.message, /try again/i);
  }
  assert.equal(fake.calls.deleteRecords, 1);
  assert.equal(fake.calls.deletePhotos, 1);
  assert.equal(fake.calls.restore, 1);
  assert.equal(fake.rows.size, before.size);
  assert.deepEqual(fake.rows, before);
  assert.equal(fake.audit.length, 0);
});

test("a snapshot failure stops the delete before any record is touched", async () => {
  const fake = createFakeStore({ failSnapshot: true });
  const result = await deleteParticipantData({
    actor: OWNER,
    submissionId: "sub-1",
    confirmation: TARGET.profile.studentId,
    store: fake.store,
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "failed");
  assert.equal(fake.calls.deleteRecords, 0);
  assert.equal(fake.calls.restore, 0);
  assert.equal(fake.audit.length, 0);
});

test("an audit write failure restores the snapshot and reports a retry message", async () => {
  const fake = createFakeStore({ failAudit: true });
  const before = new Map(fake.rows);
  const result = await deleteParticipantData({
    actor: OWNER,
    submissionId: "sub-1",
    confirmation: TARGET.profile.studentId,
    store: fake.store,
  });

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.code, "failed");
    assert.match(result.message, /rolled back/i);
    assert.match(result.message, /try again/i);
  }
  assert.equal(fake.calls.deleteRecords, 1);
  assert.equal(fake.calls.deletePhotos, 1);
  assert.equal(fake.calls.restore, 1);
  assert.deepEqual(fake.rows, before);
  assert.equal(fake.photos.size, 2);
  assert.equal(fake.audit.length, 0);
});
