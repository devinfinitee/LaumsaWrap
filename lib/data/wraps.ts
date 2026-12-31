import "server-only";
import type { Db } from "mongodb";
import { getDb } from "@/lib/db/mongo";
import {
  COLLECTIONS,
  hex,
  iso,
  objectId,
  type CategoryDoc,
  type LevelDoc,
  type NominationDoc,
  type ProfileDoc,
  type SettingsDoc,
  type WrappedDoc,
} from "@/lib/db/types";
import { buildWrappedSlides, settingsFromDocs } from "./campaign";
import type { CampaignSettings, WrappedSlide } from "@/types";

/**
 * Admin and public reads for Wrapped documents. Slides are rebuilt from the
 * participant's own nominations each read, exactly like the private Wrapped
 * route, so a stored slide array can never drift from the source data.
 */

export type WrapStatus = "private" | "published" | "hidden";

/** What the dashboard shows. Draft = never published, Unpublished = removed. */
export type WrapDisplayStatus =
  | "draft"
  | "published"
  | "unpublished"
  | "hidden";

export type WrapListRow = {
  id: string;
  participant_name: string;
  display_name: string;
  level_label: string | null;
  alias: string | null;
  listing_status: WrapStatus;
  status: WrapDisplayStatus;
  publish_consent_at: string | null;
  has_consent: boolean;
  has_photos: boolean;
  flagged: boolean;
  flag_reason: string | null;
  created_at: string | null;
};

export type WrapAdminView = {
  id: string;
  participant_name: string;
  display_name: string;
  alias: string | null;
  listing_status: WrapStatus;
  display_status: WrapDisplayStatus;
  publish_consent_at: string | null;
  publish_consent_version: string | null;
  flag_reason: string | null;
  created_at: string | null;
  slides: WrappedSlide[];
  association: string;
  year: number;
  socialDirector: string;
};

export type PublishedWrap = {
  id: string;
  display_name: string;
  slides: WrappedSlide[];
  association: string;
  year: number;
  socialDirector: string;
};

export type WrapFilters = {
  status?: string;
  level?: string;
  consent?: string;
  flagged?: string;
  q?: string;
  page?: number;
};

function statusOf(doc: WrappedDoc): WrapStatus {
  return doc.listing_status ?? "private";
}

function displayStatusOf(doc: WrappedDoc): WrapDisplayStatus {
  const raw = statusOf(doc);
  if (raw === "published") return "published";
  if (raw === "hidden") return "hidden";
  return doc.unpublished_at ? "unpublished" : "draft";
}

function firstNameOf(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

function displayNameOf(profile: ProfileDoc, doc: WrappedDoc): string {
  return doc.publish_alias?.trim() || firstNameOf(profile.full_name);
}

async function loadWrapView(
  db: Db,
  wrapped: WrappedDoc,
  includeNotes: boolean,
): Promise<{
  slides: WrappedSlide[];
  profile: ProfileDoc;
  settings: CampaignSettings;
} | null> {
  const [profile, settingsDocs] = await Promise.all([
    db
      .collection<ProfileDoc>(COLLECTIONS.profiles)
      .findOne({ _id: wrapped.profile_id }),
    db.collection<SettingsDoc>(COLLECTIONS.settings).find({}).toArray(),
  ]);
  if (!profile) return null;

  const settings = settingsFromDocs(settingsDocs);

  const nominations = await db
    .collection<NominationDoc>(COLLECTIONS.nominations)
    .find({ submission_id: wrapped.submission_id })
    .toArray();
  const categoryIds = nominations.map((row) => row.category_id);
  const categories = categoryIds.length
    ? await db
        .collection<CategoryDoc>(COLLECTIONS.categories)
        .find({ _id: { $in: categoryIds } })
        .toArray()
    : [];
  const categoryById = new Map(categories.map((doc) => [hex(doc._id), doc]));

  const mappedNominations = nominations
    .map((row) => {
      const category = categoryById.get(hex(row.category_id));
      if (!category) return null;
      return {
        recipient_name: row.recipient_name,
        nominee_photo: (row.nominee_photo as string | null) ?? null,
        note: includeNotes && typeof row.note === "string" ? row.note : null,
        category: {
          slug: category.slug,
          name: category.name,
          sort_order: category.sort_order,
          wrapped_slide_key: category.wrapped_slide_key,
        },
      };
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row));

  const message = await db
    .collection(COLLECTIONS.appreciations)
    .find({
      recipient_profile_id: profile._id,
      moderation_status: { $in: ["pending", "approved"] },
    })
    .sort({ created_at: -1 })
    .limit(1)
    .next();

  let appreciation: {
    body: string;
    senderName: string | null;
    isAnonymous: boolean;
  } | null = null;
  if (message) {
    let senderName = (message.sender_display_name as string | null) ?? null;
    if (!message.is_anonymous && message.sender_profile_id) {
      const sender = await db
        .collection<ProfileDoc>(COLLECTIONS.profiles)
        .findOne(
          { _id: message.sender_profile_id as never },
          { projection: { full_name: 1 } },
        );
      senderName = sender?.full_name ?? senderName;
    }
    appreciation = {
      body: message.body as string,
      senderName,
      isAnonymous: Boolean(message.is_anonymous),
    };
  }

  const slides = buildWrappedSlides({
    participantName: profile.full_name,
    settings,
    nominations: mappedNominations,
    appreciation,
    photos: Array.isArray(wrapped.photos) ? wrapped.photos : [],
  });

  return { slides, profile, settings };
}

export async function listWraps(
  filters: WrapFilters = {},
): Promise<{ rows: WrapListRow[]; configured: boolean; page: number; pageSize: number; total: number }> {
  const db = await getDb();
  const pageSize = 25;
  const page = Math.max(1, Math.floor(filters.page ?? 1));
  if (!db) return { rows: [], configured: false, page, pageSize, total: 0 };

  const status = filters.status ?? "all";
  const level = filters.level ?? "all";
  const consent = filters.consent ?? "all";
  const flagged = filters.flagged ?? "all";
  const q = (filters.q ?? "").trim();
  const match: Record<string, unknown> = {};
  if (status !== "all") match.display_status = status;
  if (level !== "all") match["level.code"] = level;
  if (consent === "yes") match.has_consent = true;
  if (consent === "no") match.has_consent = false;
  if (flagged === "yes") match.flagged = true;
  if (flagged === "no") match.flagged = false;
  if (q) {
    const safeQuery = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    match.$or = [
      { "profile.full_name": { $regex: safeQuery, $options: "i" } },
      { display_name: { $regex: safeQuery, $options: "i" } },
    ];
  }

  const result = await db.collection<WrappedDoc>(COLLECTIONS.wrapped).aggregate<{
    rows: Array<{
      _id: WrappedDoc["_id"];
      profile: ProfileDoc;
      level: LevelDoc | null;
      display_name: string;
      display_status: WrapDisplayStatus;
      has_consent: boolean;
      flagged: boolean;
      flag_reason: string | null;
      listing_status: WrapStatus;
      publish_consent_at: Date | null;
      photos?: WrappedDoc["photos"];
      created_at: Date;
    }>;
    total: Array<{ count: number }>;
  }>([
    { $sort: { created_at: -1, _id: -1 } },
    { $lookup: { from: COLLECTIONS.profiles, localField: "profile_id", foreignField: "_id", as: "profile" } },
    { $unwind: "$profile" },
    { $lookup: { from: COLLECTIONS.levels, localField: "profile.academic_level_id", foreignField: "_id", as: "level" } },
    { $unwind: { path: "$level", preserveNullAndEmptyArrays: true } },
    { $addFields: {
      listing_status: { $ifNull: ["$listing_status", "private"] },
      has_consent: { $ne: [{ $ifNull: ["$publish_consent_at", null] }, null] },
      flagged: { $and: [{ $ne: [{ $ifNull: ["$flag_reason", null] }, null] }, { $ne: ["$flag_reason", ""] }] },
      display_name: {
        $cond: [
          { $gt: [{ $strLenCP: { $trim: { input: { $ifNull: ["$publish_alias", ""] } } } }, 0] },
          { $trim: { input: { $ifNull: ["$publish_alias", ""] } } },
          { $arrayElemAt: [{ $split: ["$profile.full_name", " "] }, 0] },
        ],
      },
      display_status: {
        $switch: {
          branches: [
            { case: { $eq: ["$listing_status", "published"] }, then: "published" },
            { case: { $eq: ["$listing_status", "hidden"] }, then: "hidden" },
            { case: { $ne: [{ $ifNull: ["$unpublished_at", null] }, null] }, then: "unpublished" },
          ],
          default: "draft",
        },
      },
    } },
    ...(Object.keys(match).length ? [{ $match: match }] : []),
    { $facet: {
      rows: [{ $skip: (page - 1) * pageSize }, { $limit: pageSize }],
      total: [{ $count: "count" }],
    } },
  ], { allowDiskUse: true }).toArray();

  const pageResult = result[0];
  const total = pageResult?.total[0]?.count ?? 0;
  const rows = (pageResult?.rows ?? []).map((wrapped) => ({
    id: hex(wrapped._id),
    participant_name: wrapped.profile.full_name,
    display_name: wrapped.display_name,
    level_label: wrapped.level?.label ?? null,
    alias: wrapped.display_name !== wrapped.profile.full_name.split(/\s+/)[0]
      ? wrapped.display_name
      : null,
    listing_status: wrapped.listing_status,
    status: wrapped.display_status,
    publish_consent_at: iso(wrapped.publish_consent_at),
    has_consent: wrapped.has_consent,
    has_photos: Array.isArray(wrapped.photos) && wrapped.photos.length > 0,
    flagged: wrapped.flagged,
    flag_reason: wrapped.flag_reason,
    created_at: iso(wrapped.created_at),
  }));

  return { rows, configured: true, page, pageSize, total };
}

export async function getWrapAdminView(
  id: string,
): Promise<WrapAdminView | null> {
  const db = await getDb();
  if (!db) return null;
  const _id = objectId(id);
  if (!_id) return null;

  const wrapped = await db
    .collection<WrappedDoc>(COLLECTIONS.wrapped)
    .findOne({ _id });
  if (!wrapped) return null;

  const view = await loadWrapView(db, wrapped, true);
  if (!view) return null;

  return {
    id: hex(wrapped._id),
    participant_name: view.profile.full_name,
    display_name: displayNameOf(view.profile, wrapped),
    alias: wrapped.publish_alias ?? null,
    listing_status: statusOf(wrapped),
    display_status: displayStatusOf(wrapped),
    publish_consent_at: iso(wrapped.publish_consent_at),
    publish_consent_version: wrapped.publish_consent_version ?? null,
    flag_reason: wrapped.flag_reason ?? null,
    created_at: iso(wrapped.created_at),
    slides: view.slides,
    association: view.settings.association_name,
    year: view.settings.campaign_year,
    socialDirector: view.settings.social_director,
  };
}

export async function getPublishedWraps(): Promise<{
  wraps: PublishedWrap[];
  configured: boolean;
}> {
  const db = await getDb();
  if (!db) return { wraps: [], configured: false };

  const docs = await db
    .collection<WrappedDoc>(COLLECTIONS.wrapped)
    .find({ listing_status: "published" })
    .sort({ published_at: -1 })
    .limit(60)
    .toArray();

  const wraps: PublishedWrap[] = [];
  for (const wrapped of docs) {
    const view = await loadWrapView(db, wrapped, false);
    if (!view) continue;
    wraps.push({
      id: hex(wrapped._id),
      display_name: displayNameOf(view.profile, wrapped),
      slides: view.slides,
      association: view.settings.association_name,
      year: view.settings.campaign_year,
      socialDirector: view.settings.social_director,
    });
  }

  return { wraps, configured: true };
}

export async function getPublishedWrap(
  id: string,
): Promise<PublishedWrap | null> {
  const db = await getDb();
  if (!db) return null;
  const _id = objectId(id);
  if (!_id) return null;

  const wrapped = await db
    .collection<WrappedDoc>(COLLECTIONS.wrapped)
    .findOne({ _id, listing_status: "published" });
  if (!wrapped) return null;

  const view = await loadWrapView(db, wrapped, false);
  if (!view) return null;

  return {
    id: hex(wrapped._id),
    display_name: displayNameOf(view.profile, wrapped),
    slides: view.slides,
    association: view.settings.association_name,
    year: view.settings.campaign_year,
    socialDirector: view.settings.social_director,
  };
}
