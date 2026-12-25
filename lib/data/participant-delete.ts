import "server-only";
import type { Db, Document, ObjectId } from "mongodb";
import {
  COLLECTIONS,
  objectId,
  type AppreciationDoc,
  type AuditDoc,
  type NominationDoc,
  type NomineeDoc,
  type ProfileDoc,
  type SubmissionDoc,
  type VoteDoc,
  type WrappedDoc,
} from "@/lib/db/types";
import type {
  DeleteParticipantTarget,
  ParticipantDeleteAudit,
  ParticipantDeletePlan,
  ParticipantDeleteSnapshot,
  ParticipantDeleteStore,
} from "@/lib/participants/delete-core";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function ids(values: string[]): ObjectId[] {
  return values
    .map((value) => objectId(value))
    .filter((value): value is ObjectId => Boolean(value));
}

async function findByIds<T extends Document>(
  db: Db,
  collection: string,
  values: string[],
): Promise<unknown[]> {
  const objectIds = ids(values);
  if (objectIds.length === 0) return [];
  return db
    .collection<T>(collection)
    .find({ _id: { $in: objectIds } } as never)
    .toArray();
}

async function findSnapshot(
  db: Db,
  plan: ParticipantDeletePlan,
): Promise<ParticipantDeleteSnapshot> {
  const [profiles, submissions, nominations, appreciations, wrapped, votes, nominees] =
    await Promise.all([
      findByIds<ProfileDoc>(db, COLLECTIONS.profiles, plan.collectionIds.profiles),
      findByIds<SubmissionDoc>(db, COLLECTIONS.submissions, plan.collectionIds.submissions),
      findByIds<NominationDoc>(db, COLLECTIONS.nominations, plan.collectionIds.nominations),
      findByIds<AppreciationDoc>(db, COLLECTIONS.appreciations, plan.collectionIds.appreciations),
      findByIds<WrappedDoc>(db, COLLECTIONS.wrapped, plan.collectionIds.wrapped),
      findByIds<VoteDoc>(db, COLLECTIONS.votes, plan.collectionIds.votes),
      findByIds<NomineeDoc>(db, COLLECTIONS.nominees, plan.collectionIds.nominees),
    ]);

  return {
    profiles,
    submissions,
    nominations,
    appreciations,
    wrapped,
    votes,
    nominees,
  };
}

/**
 * MongoDB-backed store. "Photos" are embedded data URLs in nomination and
 * wrapped documents in this app, so deleting those documents removes the
 * images. deletePhotos verifies they are gone and still provides a failure
 * point that triggers the rollback path, which matches the storage-object
 * contract the deletion flow expects.
 */
export function createMongoParticipantDeleteStore(db: Db): ParticipantDeleteStore {
  return {
    async findTarget(submissionId: string): Promise<DeleteParticipantTarget | null> {
      const submissionObjectId = objectId(submissionId);
      if (!submissionObjectId) return null;

      const submission = await db
        .collection<SubmissionDoc>(COLLECTIONS.submissions)
        .findOne({ _id: submissionObjectId });
      if (!submission) return null;

      const profile = await db
        .collection<ProfileDoc>(COLLECTIONS.profiles)
        .findOne({ _id: submission.profile_id });
      if (!profile?._id) return null;

      const submissions = await db
        .collection<SubmissionDoc>(COLLECTIONS.submissions)
        .find({ profile_id: profile._id }, { projection: { _id: 1 } })
        .toArray();
      const submissionIds = Array.from(
        new Set(submissions.map((row) => row._id!.toHexString())),
      );

      const namePattern = new RegExp(
        `^${escapeRegex(profile.full_name.trim())}$`,
        "i",
      );
      const submissionObjectIds = ids(submissionIds);

      const [ownNominations, aboutNominations, appreciations, wrapped, ownVotes, nominees] =
        await Promise.all([
          db
            .collection<NominationDoc>(COLLECTIONS.nominations)
            .find(
              { submission_id: { $in: submissionObjectIds } },
              { projection: { _id: 1, photo_data_url: 1 } },
            )
            .toArray(),
          db
            .collection<NominationDoc>(COLLECTIONS.nominations)
            .find(
              {
                $or: [
                  { recipient_profile_id: profile._id },
                  { recipient_name: namePattern },
                ],
              },
              { projection: { _id: 1, photo_data_url: 1 } },
            )
            .toArray(),
          db
            .collection<AppreciationDoc>(COLLECTIONS.appreciations)
            .find(
              {
                $or: [
                  { sender_profile_id: profile._id },
                  { recipient_profile_id: profile._id },
                  { recipient_name: namePattern },
                ],
              },
              { projection: { _id: 1 } },
            )
            .toArray(),
          db
            .collection<WrappedDoc>(COLLECTIONS.wrapped)
            .find(
              {
                $or: [
                  { profile_id: profile._id },
                  { submission_id: { $in: submissionObjectIds } },
                ],
              },
              { projection: { _id: 1, photos: 1 } },
            )
            .toArray(),
          db
            .collection<VoteDoc>(COLLECTIONS.votes)
            .find(
              { voter_profile_id: profile._id },
              { projection: { _id: 1 } },
            )
            .toArray(),
          db
            .collection<NomineeDoc>(COLLECTIONS.nominees)
            .find(
              {
                $or: [
                  { profile_id: profile._id },
                  { display_name: namePattern },
                ],
              },
              { projection: { _id: 1 } },
            )
            .toArray(),
        ]);

      const nomineeObjectIds = nominees
        .map((row) => row._id)
        .filter((id): id is ObjectId => Boolean(id));

      const votesOnNominees = nomineeObjectIds.length
        ? await db
            .collection<VoteDoc>(COLLECTIONS.votes)
            .find(
              { nominee_id: { $in: nomineeObjectIds } },
              { projection: { _id: 1 } },
            )
            .toArray()
        : [];

      const photoRefs: string[] = [];
      for (const nomination of [...ownNominations, ...aboutNominations]) {
        if (typeof nomination.photo_data_url === "string" && nomination._id) {
          photoRefs.push(`nomination:${nomination._id.toHexString()}`);
        }
      }
      for (const wrap of wrapped) {
        if (Array.isArray(wrap.photos) && wrap.photos.length > 0 && wrap._id) {
          photoRefs.push(`wrapped:${wrap._id.toHexString()}`);
        }
      }

      return {
        profile: {
          id: profile._id.toHexString(),
          studentId: profile.student_id,
          fullName: profile.full_name,
          email: profile.email,
        },
        submissionIds,
        ownNominationIds: ownNominations.map((row) => row._id!.toHexString()),
        nominationAboutIds: aboutNominations.map((row) => row._id!.toHexString()),
        appreciationIds: appreciations.map((row) => row._id!.toHexString()),
        wrappedIds: wrapped.map((row) => row._id!.toHexString()),
        voteIds: ownVotes.map((row) => row._id!.toHexString()),
        nomineeIds: nominees.map((row) => row._id!.toHexString()),
        votesOnNomineeIds: votesOnNominees.map((row) => row._id!.toHexString()),
        photoRefs,
      };
    },

    async snapshot(plan: ParticipantDeletePlan): Promise<ParticipantDeleteSnapshot> {
      return findSnapshot(db, plan);
    },

    async deleteRecords(plan: ParticipantDeletePlan): Promise<void> {
      const order: Array<[string, string[]]> = [
        [COLLECTIONS.votes, plan.collectionIds.votes],
        [COLLECTIONS.nominees, plan.collectionIds.nominees],
        [COLLECTIONS.wrapped, plan.collectionIds.wrapped],
        [COLLECTIONS.appreciations, plan.collectionIds.appreciations],
        [COLLECTIONS.nominations, plan.collectionIds.nominations],
        [COLLECTIONS.submissions, plan.collectionIds.submissions],
        [COLLECTIONS.profiles, plan.collectionIds.profiles],
      ];

      for (const [collection, value] of order) {
        const objectIds = ids(value);
        if (objectIds.length === 0) continue;
        await db.collection(collection).deleteMany({ _id: { $in: objectIds } } as never);
      }
    },

    async deletePhotos(plan: ParticipantDeletePlan): Promise<void> {
      // Embedded photos live inside the documents removed above. Confirm none
      // of the marked documents remain before reporting the operation done.
      for (const ref of plan.photoRefs) {
        const separator = ref.indexOf(":");
        if (separator === -1) continue;
        const kind = ref.slice(0, separator);
        const id = ref.slice(separator + 1);
        const objectIdValue = objectId(id);
        if (!objectIdValue) continue;
        const collection =
          kind === "nomination" ? COLLECTIONS.nominations : COLLECTIONS.wrapped;
        const remaining = await db
          .collection(collection)
          .countDocuments({ _id: objectIdValue });
        if (remaining > 0) {
          throw new Error(`Embedded photo document still exists: ${kind}`);
        }
      }
    },

    async restore(snapshot: ParticipantDeleteSnapshot): Promise<void> {
      const buckets: Array<[string, unknown[]]> = [
        [COLLECTIONS.profiles, snapshot.profiles],
        [COLLECTIONS.submissions, snapshot.submissions],
        [COLLECTIONS.nominations, snapshot.nominations],
        [COLLECTIONS.appreciations, snapshot.appreciations],
        [COLLECTIONS.wrapped, snapshot.wrapped],
        [COLLECTIONS.votes, snapshot.votes],
        [COLLECTIONS.nominees, snapshot.nominees],
      ];

      for (const [collection, docs] of buckets) {
        if (docs.length === 0) continue;
        await db.collection(collection).bulkWrite(
          docs.map((doc) => ({
            replaceOne: {
              filter: { _id: (doc as { _id: ObjectId })._id },
              replacement: doc as Document,
              upsert: true,
            },
          })) as never,
        );
      }
    },

    async writeAudit(entry: ParticipantDeleteAudit): Promise<void> {
      const doc: AuditDoc = {
        actor_id: objectId(entry.actorId),
        actor_email: null,
        action: entry.action,
        entity_type: entry.entityType,
        entity_id: entry.entityId,
        metadata: entry.metadata,
        created_at: new Date(entry.createdAt),
      };
      await db.collection<AuditDoc>(COLLECTIONS.audit).insertOne(doc);
    },
  };
}
