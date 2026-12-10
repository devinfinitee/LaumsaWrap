import "server-only";
import type { Filter, ObjectId } from "mongodb";
import type {
  AcademicLevel,
  AdminUser,
  Announcement,
  AwardCategory,
  AwardResult,
  ModerationMessage,
  PublicNominee,
} from "@/types";
import { getDb } from "@/lib/db/mongo";
import {
  COLLECTIONS,
  hex,
  iso,
  objectId,
  type AdminDoc,
  type AnnouncementDoc,
  type AppreciationDoc,
  type AuditDoc,
  type CategoryDoc,
  type LevelDoc,
  type NominationDoc,
  type NomineeDoc,
  type ProfileDoc,
  type SubmissionDoc,
  type VoteDoc,
  type WrappedDoc,
} from "@/lib/db/types";
import {
  mapAdminDoc,
  mapAnnouncementDoc,
  mapCategoryDoc,
  mapLevelDoc,
} from "@/lib/db/map";

export const ADMIN_PAGE_SIZE = 25;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function levelById(db: Awaited<ReturnType<typeof getDb>>) {
  if (!db) return new Map<string, LevelDoc>();
  const levels = await db.collection<LevelDoc>(COLLECTIONS.levels).find({}).toArray();
  return new Map(levels.map((level) => [hex(level._id), level]));
}

export type SubmissionListItem = {
  id: string;
  status: "draft" | "submitted" | "flagged" | "withdrawn";
  submitted_at: string;
  full_name: string;
  student_id: string;
  email: string;
  level_label: string;
  level_code: string;
  nomination_count: number;
};

export type SubmissionFilters = {
  q?: string;
  level?: string;
  status?: string;
  page?: number;
  pageSize?: number;
};

export async function listSubmissions(
  filters: SubmissionFilters = {},
): Promise<{ rows: SubmissionListItem[]; total: number; configured: boolean }> {
  const db = await getDb();
  if (!db) return { rows: [], total: 0, configured: false };

  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(5000, Math.max(1, filters.pageSize ?? ADMIN_PAGE_SIZE));
  const from = (page - 1) * pageSize;

  const profileFilter: Filter<ProfileDoc> = {};
  if (filters.level && filters.level !== "all") {
    const level = await db
      .collection<LevelDoc>(COLLECTIONS.levels)
      .findOne({ code: filters.level });
    if (!level?._id) return { rows: [], total: 0, configured: true };
    profileFilter.academic_level_id = level._id;
  }

  const search = filters.q?.trim();
  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    profileFilter.$or = [
      { full_name: pattern },
      { student_id: pattern },
      { email: pattern },
    ];
  }

  let profileIds: ObjectId[] | null = null;
  if (Object.keys(profileFilter).length > 0) {
    const matches = await db
      .collection<ProfileDoc>(COLLECTIONS.profiles)
      .find(profileFilter, { projection: { _id: 1 } })
      .limit(5000)
      .toArray();
    profileIds = matches
      .map((profile) => profile._id)
      .filter((id): id is ObjectId => Boolean(id));
    if (profileIds.length === 0) return { rows: [], total: 0, configured: true };
  }

  const submissionFilter: Filter<SubmissionDoc> = {};
  if (profileIds) submissionFilter.profile_id = { $in: profileIds };
  if (filters.status && filters.status !== "all") {
    submissionFilter.status = filters.status as SubmissionDoc["status"];
  }

  const [total, docs] = await Promise.all([
    db.collection<SubmissionDoc>(COLLECTIONS.submissions).countDocuments(submissionFilter),
    db
      .collection<SubmissionDoc>(COLLECTIONS.submissions)
      .find(submissionFilter)
      .sort({ submitted_at: -1 })
      .skip(from)
      .limit(pageSize)
      .toArray(),
  ]);

  const submissionIds = docs
    .map((doc) => doc._id)
    .filter((id): id is ObjectId => Boolean(id));

  const [profiles, levels, counts] = await Promise.all([
    db
      .collection<ProfileDoc>(COLLECTIONS.profiles)
      .find({ _id: { $in: docs.map((doc) => doc.profile_id) } })
      .toArray(),
    levelById(db),
    submissionIds.length
      ? db
          .collection<NominationDoc>(COLLECTIONS.nominations)
          .aggregate<{ _id: ObjectId; count: number }>([
            { $match: { submission_id: { $in: submissionIds } } },
            { $group: { _id: "$submission_id", count: { $sum: 1 } } },
          ])
          .toArray()
      : Promise.resolve([]),
  ]);

  const profileMap = new Map(profiles.map((profile) => [hex(profile._id), profile]));
  const countMap = new Map(counts.map((row) => [hex(row._id), row.count]));

  return {
    rows: docs.map((doc) => {
      const profile = profileMap.get(hex(doc.profile_id));
      const level = profile ? levels.get(hex(profile.academic_level_id)) : null;
      return {
        id: hex(doc._id),
        status: doc.status,
        submitted_at: iso(doc.submitted_at) ?? new Date().toISOString(),
        full_name: profile?.full_name ?? "Unknown",
        student_id: profile?.student_id ?? "",
        email: profile?.email ?? "",
        level_label: level?.label ?? "",
        level_code: level?.code ?? "",
        nomination_count: countMap.get(hex(doc._id)) ?? 0,
      };
    }),
    total,
    configured: true,
  };
}

export type SubmissionDetail = {
  id: string;
  status: SubmissionListItem["status"];
  submitted_at: string;
  review_note: string | null;
  ip_hash: string | null;
  user_agent: string | null;
  wrapped_id: string | null;
  profile: {
    id: string;
    full_name: string;
    student_id: string;
    email: string;
    is_directory_listed: boolean;
    level_label: string;
  } | null;
  nominations: Array<{
    id: string;
    recipient_name: string;
    recipient_level: string | null;
    note: string | null;
    note_flagged: boolean;
    share_note: boolean;
    photo_data_url: string | null;
    status: string;
    category_name: string;
    category_slug: string;
  }>;
};

export async function getSubmissionDetail(
  id: string,
): Promise<SubmissionDetail | null> {
  const db = await getDb();
  if (!db) return null;

  const submissionId = objectId(id);
  if (!submissionId) return null;

  const submission = await db
    .collection<SubmissionDoc>(COLLECTIONS.submissions)
    .findOne({ _id: submissionId });
  if (!submission) return null;

  const [profile, nominations, categories, levels, wrapped] = await Promise.all([
    db
      .collection<ProfileDoc>(COLLECTIONS.profiles)
      .findOne({ _id: submission.profile_id }),
    db
      .collection<NominationDoc>(COLLECTIONS.nominations)
      .find({ submission_id: submission._id! })
      .sort({ created_at: 1 })
      .toArray(),
    db.collection<CategoryDoc>(COLLECTIONS.categories).find({}).toArray(),
    db.collection<LevelDoc>(COLLECTIONS.levels).find({}).toArray(),
    db
      .collection<WrappedDoc>(COLLECTIONS.wrapped)
      .findOne({ submission_id: submission._id! }, { projection: { _id: 1 } }),
  ]);

  const categoryMap = new Map(categories.map((doc) => [hex(doc._id), doc]));
  const levelMap = new Map(levels.map((doc) => [hex(doc._id), doc.label]));

  return {
    id: hex(submission._id),
    status: submission.status,
    submitted_at: iso(submission.submitted_at) ?? new Date().toISOString(),
    review_note: submission.review_note,
    ip_hash: submission.ip_hash,
    user_agent: submission.user_agent,
    wrapped_id: wrapped ? hex(wrapped._id) : null,
    profile: profile
      ? {
          id: hex(profile._id),
          full_name: profile.full_name,
          student_id: profile.student_id,
          email: profile.email,
          is_directory_listed: profile.is_directory_listed,
          level_label: levelMap.get(hex(profile.academic_level_id)) ?? "",
        }
      : null,
    nominations: nominations.map((nomination) => {
      const category = categoryMap.get(hex(nomination.category_id));
      return {
        id: hex(nomination._id),
        recipient_name: nomination.recipient_name,
        recipient_level: nomination.recipient_level_id
          ? (levelMap.get(hex(nomination.recipient_level_id)) ?? null)
          : null,
        note: nomination.note,
        note_flagged: Boolean(nomination.note_flagged),
        share_note: Boolean(nomination.share_note_on_wrapped),
        photo_data_url:
          typeof nomination.photo_data_url === "string"
            ? nomination.photo_data_url
            : null,
        status: nomination.status,
        category_name: category?.name ?? "Award",
        category_slug: category?.slug ?? "",
      };
    }),
  };
}

export type NominationListItem = {
  id: string;
  recipient_name: string;
  note: string | null;
  status: string;
  created_at: string;
  category_id: string;
  category_name: string;
  category_slug: string;
  participant_name: string;
  participant_level: string;
};

export async function listNominations(): Promise<NominationListItem[]> {
  const db = await getDb();
  if (!db) return [];

  const [nominations, categories] = await Promise.all([
    db
      .collection<NominationDoc>(COLLECTIONS.nominations)
      .find({})
      .sort({ created_at: -1 })
      .limit(2000)
      .toArray(),
    db.collection<CategoryDoc>(COLLECTIONS.categories).find({}).toArray(),
  ]);

  const submissionIds = nominations.map((nomination) => nomination.submission_id);
  const submissionDocs = submissionIds.length
    ? await db
        .collection<SubmissionDoc>(COLLECTIONS.submissions)
        .find({ _id: { $in: submissionIds } })
        .toArray()
    : [];

  const profileIds = submissionDocs.map((doc) => doc.profile_id);
  const [profiles, levels] = await Promise.all([
    profileIds.length
      ? db
          .collection<ProfileDoc>(COLLECTIONS.profiles)
          .find({ _id: { $in: profileIds } })
          .toArray()
      : Promise.resolve([] as ProfileDoc[]),
    db.collection<LevelDoc>(COLLECTIONS.levels).find({}).toArray(),
  ]);

  const categoryMap = new Map(categories.map((doc) => [hex(doc._id), doc]));
  const submissionMap = new Map(submissionDocs.map((doc) => [hex(doc._id), doc]));
  const profileMap = new Map(profiles.map((doc) => [hex(doc._id), doc]));
  const levelMap = new Map(levels.map((doc) => [hex(doc._id), doc.label]));

  return nominations.map((nomination) => {
    const category = categoryMap.get(hex(nomination.category_id));
    const submission = submissionMap.get(hex(nomination.submission_id));
    const profile = submission ? profileMap.get(hex(submission.profile_id)) : null;
    return {
      id: hex(nomination._id),
      recipient_name: nomination.recipient_name,
      note: nomination.note,
      status: nomination.status,
      created_at: iso(nomination.created_at) ?? new Date().toISOString(),
      category_id: hex(nomination.category_id),
      category_name: category?.name ?? "Award",
      category_slug: category?.slug ?? "",
      participant_name: profile?.full_name ?? "Unknown",
      participant_level: profile
        ? (levelMap.get(hex(profile.academic_level_id)) ?? "")
        : "",
    };
  });
}

export async function listModerationMessages(): Promise<ModerationMessage[]> {
  const db = await getDb();
  if (!db) return [];

  const messages = await db
    .collection<AppreciationDoc>(COLLECTIONS.appreciations)
    .find({})
    .sort({ created_at: -1 })
    .limit(500)
    .toArray();

  return messages.map((message) => ({
    id: hex(message._id),
    recipient_name: message.recipient_name,
    body: message.body,
    is_anonymous: message.is_anonymous,
    visibility: message.visibility,
    moderation_status: message.moderation_status,
    consent_given_at: iso(message.consent_given_at),
    consent_version: message.consent_version,
    moderation_note: message.moderation_note,
    created_at: iso(message.created_at) ?? new Date().toISOString(),
    sender_name: message.is_anonymous
      ? null
      : (message.sender_display_name ?? "Unlinked sender"),
  }));
}

export async function listCategoriesAdmin(): Promise<AwardCategory[]> {
  const db = await getDb();
  if (!db) return [];
  const docs = await db
    .collection<CategoryDoc>(COLLECTIONS.categories)
    .find({})
    .sort({ sort_order: 1 })
    .toArray();
  return docs.map(mapCategoryDoc);
}

export async function listAnnouncementsAdmin(): Promise<Announcement[]> {
  const db = await getDb();
  if (!db) return [];
  const docs = await db
    .collection<AnnouncementDoc>(COLLECTIONS.announcements)
    .find({})
    .sort({ created_at: -1 })
    .toArray();
  return docs.map(mapAnnouncementDoc);
}

export async function listAdminUsers(): Promise<AdminUser[]> {
  const db = await getDb();
  if (!db) return [];
  const docs = await db
    .collection<AdminDoc>(COLLECTIONS.admins)
    .find({})
    .sort({ created_at: 1 })
    .toArray();
  return docs.map(mapAdminDoc);
}

export type AuditEntry = {
  id: string;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
};

export async function listAuditLogs(limit = 100): Promise<AuditEntry[]> {
  const db = await getDb();
  if (!db) return [];
  const docs = await db
    .collection<AuditDoc>(COLLECTIONS.audit)
    .find({})
    .sort({ created_at: -1 })
    .limit(limit)
    .toArray();

  return docs.map((doc) => ({
    id: hex(doc._id),
    actor_email: doc.actor_email,
    action: doc.action,
    entity_type: doc.entity_type,
    entity_id: doc.entity_id,
    metadata: doc.metadata ?? {},
    created_at: iso(doc.created_at) ?? new Date().toISOString(),
  }));
}

export type OverviewData = {
  configured: boolean;
  participants: number;
  submissions: number;
  flagged: number;
  nominations: number;
  pendingAppreciations: number;
  approvedPublicMessages: number;
  votes: number;
  wraps: number;
  publishedWraps: number;
  byLevel: Array<{ level: string; participants: number }>;
  recent: SubmissionListItem[];
};

export async function getOverviewData(): Promise<OverviewData> {
  const db = await getDb();
  if (!db) {
    return {
      configured: false,
      participants: 0,
      submissions: 0,
      flagged: 0,
      nominations: 0,
      pendingAppreciations: 0,
      approvedPublicMessages: 0,
      votes: 0,
      wraps: 0,
      publishedWraps: 0,
      byLevel: [],
      recent: [],
    };
  }

  const [
    participants,
    submissions,
    flagged,
    nominations,
    pending,
    approved,
    votes,
    wraps,
    publishedWraps,
  ] = await Promise.all([
    db.collection<ProfileDoc>(COLLECTIONS.profiles).countDocuments({}),
    db.collection<SubmissionDoc>(COLLECTIONS.submissions).countDocuments({}),
    db
      .collection<SubmissionDoc>(COLLECTIONS.submissions)
      .countDocuments({ status: "flagged" }),
    db.collection<NominationDoc>(COLLECTIONS.nominations).countDocuments({}),
    db
      .collection<AppreciationDoc>(COLLECTIONS.appreciations)
      .countDocuments({ moderation_status: "pending" }),
    db.collection<AppreciationDoc>(COLLECTIONS.appreciations).countDocuments({
      moderation_status: "approved",
      visibility: "public",
    }),
    db.collection<VoteDoc>(COLLECTIONS.votes).countDocuments({}),
    db.collection<WrappedDoc>(COLLECTIONS.wrapped).countDocuments({}),
    db
      .collection<WrappedDoc>(COLLECTIONS.wrapped)
      .countDocuments({ listing_status: "published" }),
  ]);

  const [levelRows, levels] = await Promise.all([
    db
      .collection<ProfileDoc>(COLLECTIONS.profiles)
      .aggregate<{ _id: ObjectId | null; count: number }>([
        { $group: { _id: "$academic_level_id", count: { $sum: 1 } } },
      ])
      .toArray(),
    db.collection<LevelDoc>(COLLECTIONS.levels).find({}).toArray(),
  ]);

  const levelMap = new Map(levels.map((level) => [hex(level._id), level]));
  const byLevel = levelRows
    .map((row) => ({
      level: row._id ? (levelMap.get(hex(row._id))?.label ?? "Unassigned") : "Unassigned",
      participants: row.count,
      sort: row._id ? (levelMap.get(hex(row._id))?.sort_order ?? 99) : 99,
    }))
    .sort((a, b) => a.sort - b.sort)
    .map(({ level, participants: count }) => ({ level, participants: count }));

  const recentResult = await listSubmissions({ page: 1, pageSize: 6 });

  return {
    configured: true,
    participants,
    submissions,
    flagged,
    nominations,
    pendingAppreciations: pending,
    approvedPublicMessages: approved,
    votes,
    wraps,
    publishedWraps,
    byLevel,
    recent: recentResult.rows,
  };
}

export type VotingOverview = {
  configured: boolean;
  categories: Array<
    AwardCategory & {
      nominees: Array<{
        id: string;
        display_name: string;
        level_label: string | null;
        status: string;
        vote_count: number;
      }>;
    }
  >;
  totalVotes: number;
};

export async function getVotingOverview(): Promise<VotingOverview> {
  const db = await getDb();
  if (!db) return { configured: false, categories: [], totalVotes: 0 };

  const [categories, nominees, voteRows, levels] = await Promise.all([
    db
      .collection<CategoryDoc>(COLLECTIONS.categories)
      .find({})
      .sort({ sort_order: 1 })
      .toArray(),
    db
      .collection<NomineeDoc>(COLLECTIONS.nominees)
      .find({})
      .sort({ display_name: 1 })
      .toArray(),
    db
      .collection<VoteDoc>(COLLECTIONS.votes)
      .aggregate<{ _id: ObjectId; count: number }>([
        { $group: { _id: "$nominee_id", count: { $sum: 1 } } },
      ])
      .toArray(),
    db.collection<LevelDoc>(COLLECTIONS.levels).find({}).toArray(),
  ]);

  const voteCount = new Map(voteRows.map((row) => [hex(row._id), row.count]));
  const levelMap = new Map(levels.map((level) => [hex(level._id), level.label]));

  return {
    configured: true,
    categories: categories.map((category) => ({
      ...mapCategoryDoc(category),
      nominees: nominees
        .filter((nominee) => hex(nominee.category_id) === hex(category._id))
        .map((nominee) => ({
          id: hex(nominee._id),
          display_name: nominee.display_name,
          level_label: nominee.academic_level_id
            ? (levelMap.get(hex(nominee.academic_level_id)) ?? null)
            : null,
          status: nominee.status,
          vote_count: voteCount.get(hex(nominee._id)) ?? 0,
        }))
        .sort((a, b) => b.vote_count - a.vote_count),
    })),
    totalVotes: Array.from(voteCount.values()).reduce((sum, count) => sum + count, 0),
  };
}

export type AnalyticsData = {
  configured: boolean;
  byLevel: Array<{ level: string; participants: number }>;
  byCategory: Array<{ category: string; nominations: number }>;
  votesByCategory: Array<{ category: string; votes: number }>;
  submissionsByDay: Array<{ day: string; submissions: number }>;
  messageStatus: Array<{ status: string; count: number }>;
  totals: {
    participants: number;
    submissions: number;
    nominations: number;
    votes: number;
    publicMessages: number;
  };
};

export async function getAnalyticsData(): Promise<AnalyticsData> {
  const db = await getDb();
  if (!db) {
    return {
      configured: false,
      byLevel: [],
      byCategory: [],
      votesByCategory: [],
      submissionsByDay: [],
      messageStatus: [],
      totals: {
        participants: 0,
        submissions: 0,
        nominations: 0,
        votes: 0,
        publicMessages: 0,
      },
    };
  }

  const [
    levelRows,
    levels,
    categories,
    nominationRows,
    voteRows,
    statusRows,
    dayRows,
    participants,
    submissions,
    nominations,
    votes,
  ] = await Promise.all([
    db
      .collection<ProfileDoc>(COLLECTIONS.profiles)
      .aggregate<{ _id: ObjectId | null; count: number }>([
        { $group: { _id: "$academic_level_id", count: { $sum: 1 } } },
      ])
      .toArray(),
    db.collection<LevelDoc>(COLLECTIONS.levels).find({}).toArray(),
    db
      .collection<CategoryDoc>(COLLECTIONS.categories)
      .find({})
      .sort({ sort_order: 1 })
      .toArray(),
    db
      .collection<NominationDoc>(COLLECTIONS.nominations)
      .aggregate<{ _id: ObjectId; count: number }>([
        { $group: { _id: "$category_id", count: { $sum: 1 } } },
      ])
      .toArray(),
    db
      .collection<VoteDoc>(COLLECTIONS.votes)
      .aggregate<{ _id: ObjectId; count: number }>([
        { $group: { _id: "$category_id", count: { $sum: 1 } } },
      ])
      .toArray(),
    db
      .collection<AppreciationDoc>(COLLECTIONS.appreciations)
      .aggregate<{ _id: string; count: number }>([
        { $group: { _id: "$moderation_status", count: { $sum: 1 } } },
      ])
      .toArray(),
    db
      .collection<SubmissionDoc>(COLLECTIONS.submissions)
      .aggregate<{ _id: string; count: number }>([
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$submitted_at" } },
            count: { $sum: 1 },
          },
        },
      ])
      .toArray(),
    db.collection<ProfileDoc>(COLLECTIONS.profiles).countDocuments({}),
    db.collection<SubmissionDoc>(COLLECTIONS.submissions).countDocuments({}),
    db.collection<NominationDoc>(COLLECTIONS.nominations).countDocuments({}),
    db.collection<VoteDoc>(COLLECTIONS.votes).countDocuments({}),
  ]);

  const levelMap = new Map(levels.map((level) => [hex(level._id), level]));
  const nominationMap = new Map(nominationRows.map((row) => [hex(row._id), row.count]));
  const voteMap = new Map(voteRows.map((row) => [hex(row._id), row.count]));
  const statusMap = new Map(statusRows.map((row) => [row._id, row.count]));

  return {
    configured: true,
    byLevel: levelRows
      .map((row) => ({
        level: row._id
          ? (levelMap.get(hex(row._id))?.label ?? "Unassigned")
          : "Unassigned",
        participants: row.count,
        sort: row._id ? (levelMap.get(hex(row._id))?.sort_order ?? 99) : 99,
      }))
      .sort((a, b) => a.sort - b.sort)
      .map(({ level, participants: count }) => ({ level, participants: count })),
    byCategory: categories
      .map((category) => ({
        category: category.name,
        nominations: nominationMap.get(hex(category._id)) ?? 0,
      }))
      .sort((a, b) => b.nominations - a.nominations),
    votesByCategory: categories
      .map((category) => ({
        category: category.name,
        votes: voteMap.get(hex(category._id)) ?? 0,
      }))
      .sort((a, b) => b.votes - a.votes),
    submissionsByDay: dayRows
      .map((row) => ({ day: row._id, submissions: row.count }))
      .sort((a, b) => a.day.localeCompare(b.day)),
    messageStatus: statusRows.map((row) => ({
      status: row._id,
      count: row.count,
    })),
    totals: {
      participants,
      submissions,
      nominations,
      votes,
      publicMessages: statusMap.get("approved") ?? 0,
    },
  };
}

export async function listNomineesForAdmin(): Promise<
  Array<{
    id: string;
    category_id: string;
    display_name: string;
    status: string;
    disqualification_reason: string | null;
    level_label: string | null;
  }>
> {
  const db = await getDb();
  if (!db) return [];

  const [nominees, levels] = await Promise.all([
    db
      .collection<NomineeDoc>(COLLECTIONS.nominees)
      .find({})
      .sort({ display_name: 1 })
      .toArray(),
    db.collection<LevelDoc>(COLLECTIONS.levels).find({}).toArray(),
  ]);

  const levelMap = new Map(levels.map((level) => [hex(level._id), level.label]));

  return nominees.map((nominee) => ({
    id: hex(nominee._id),
    category_id: hex(nominee.category_id),
    display_name: nominee.display_name,
    status: nominee.status,
    disqualification_reason: nominee.disqualification_reason,
    level_label: nominee.academic_level_id
      ? (levelMap.get(hex(nominee.academic_level_id)) ?? null)
      : null,
  }));
}

export async function listResultsAdmin(): Promise<AwardResult[]> {
  const db = await getDb();
  if (!db) return [];

  const [nominees, voteRows, categories] = await Promise.all([
    db
      .collection<NomineeDoc>(COLLECTIONS.nominees)
      .find({ status: "shortlisted" })
      .toArray(),
    db
      .collection<VoteDoc>(COLLECTIONS.votes)
      .aggregate<{ _id: ObjectId; count: number }>([
        { $group: { _id: "$nominee_id", count: { $sum: 1 } } },
      ])
      .toArray(),
    db.collection<CategoryDoc>(COLLECTIONS.categories).find({}).toArray(),
  ]);

  const voteMap = new Map(voteRows.map((row) => [hex(row._id), row.count]));
  const categoryMap = new Map(categories.map((category) => [hex(category._id), category]));

  return nominees
    .map((nominee) => {
      const category = categoryMap.get(hex(nominee.category_id));
      return {
        slug: category?.slug ?? "",
        name: category?.name ?? "Award",
        sort_order: category?.sort_order ?? 0,
        nominee_id: hex(nominee._id),
        display_name: nominee.display_name,
        level_label: null,
        vote_count: voteMap.get(hex(nominee._id)) ?? 0,
      };
    })
    .sort((a, b) => a.sort_order - b.sort_order || b.vote_count - a.vote_count);
}

export async function getLevels(): Promise<AcademicLevel[]> {
  const db = await getDb();
  if (!db) return [];
  const docs = await db
    .collection<LevelDoc>(COLLECTIONS.levels)
    .find({ is_active: true })
    .sort({ sort_order: 1 })
    .toArray();
  return docs.map(mapLevelDoc);
}

export type { PublicNominee };
