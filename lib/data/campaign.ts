import "server-only";
import { cache } from "react";
import type {
  AcademicLevel,
  Announcement,
  AwardCategory,
  AwardResult,
  CampaignSettings,
  DirectoryStudent,
  PublicAppreciation,
  PublicNominee,
  WrappedSlide,
  WrappedSlideKey,
} from "@/types";
import { DEFAULT_SETTINGS, mergeSettings } from "@/lib/settings";
import { getDb } from "@/lib/db/mongo";
import {
  COLLECTIONS,
  hex,
  iso,
  type AnnouncementDoc,
  type CategoryDoc,
  type LevelDoc,
  type ProfileDoc,
  type SettingsDoc,
} from "@/lib/db/types";
import {
  mapAnnouncementDoc,
  mapCategoryDoc,
  mapLevelDoc,
} from "@/lib/db/map";
import { hashWrappedToken } from "@/lib/utils/token";
import { normalizeName } from "@/lib/utils/text";
import { PREVIEW_CATEGORIES, PREVIEW_LEVELS } from "./reference";

export type CampaignData = {
  configured: boolean;
  settings: CampaignSettings;
  categories: AwardCategory[];
  levels: AcademicLevel[];
  announcements: Announcement[];
};

export function settingsFromDocs(docs: SettingsDoc[]): CampaignSettings {
  return mergeSettings(
    docs.map((doc) => ({ key: doc._id, value: doc.value })),
  );
}

export const getCampaignData = cache(async (): Promise<CampaignData> => {
  const db = await getDb();
  if (!db) {
    return {
      configured: false,
      settings: DEFAULT_SETTINGS,
      categories: PREVIEW_CATEGORIES,
      levels: PREVIEW_LEVELS,
      announcements: [],
    };
  }

  const [settingsDocs, categoryDocs, levelDocs, announcementDocs] =
    await Promise.all([
      db.collection<SettingsDoc>(COLLECTIONS.settings).find({}).toArray(),
      db
        .collection<CategoryDoc>(COLLECTIONS.categories)
        .find({ is_active: true })
        .sort({ sort_order: 1 })
        .toArray(),
      db
        .collection<LevelDoc>(COLLECTIONS.levels)
        .find({ is_active: true })
        .sort({ sort_order: 1 })
        .toArray(),
      db
        .collection<AnnouncementDoc>(COLLECTIONS.announcements)
        .find({ is_published: true, published_at: { $lte: new Date() } })
        .sort({ pinned: -1, published_at: -1 })
        .limit(6)
        .toArray(),
    ]);

  return {
    configured: true,
    settings: settingsFromDocs(settingsDocs),
    categories: categoryDocs.map(mapCategoryDoc),
    levels: levelDocs.map(mapLevelDoc),
    announcements: announcementDocs.map(mapAnnouncementDoc),
  };
});

export const getCampaignSettings = cache(
  async (): Promise<CampaignSettings> => {
    const db = await getDb();
    if (!db) return DEFAULT_SETTINGS;
    const docs = await db
      .collection<SettingsDoc>(COLLECTIONS.settings)
      .find({})
      .toArray();
    return settingsFromDocs(docs);
  },
);

export async function getPublishedAnnouncements(
  limit = 40,
): Promise<Announcement[]> {
  const db = await getDb();
  if (!db) return [];
  const docs = await db
    .collection<AnnouncementDoc>(COLLECTIONS.announcements)
    .find({ is_published: true, published_at: { $lte: new Date() } })
    .sort({ pinned: -1, published_at: -1 })
    .limit(limit)
    .toArray();
  return docs.map(mapAnnouncementDoc);
}

export async function getPublicAppreciations(
  limit = 60,
): Promise<PublicAppreciation[]> {
  const db = await getDb();
  if (!db) return [];

  const docs = await db
    .collection(COLLECTIONS.appreciations)
    .find({ visibility: "public", moderation_status: "approved" })
    .sort({ created_at: -1 })
    .limit(limit)
    .toArray();

  const senderIds = docs
    .map((doc) => doc.sender_profile_id)
    .filter((id): id is NonNullable<typeof id> => Boolean(id));
  const senders = senderIds.length
    ? await db
        .collection<ProfileDoc>(COLLECTIONS.profiles)
        .find({ _id: { $in: senderIds } }, { projection: { full_name: 1 } })
        .toArray()
    : [];
  const senderNames = new Map(senders.map((doc) => [hex(doc._id), doc.full_name]));

  return docs.map((doc) => ({
    id: hex(doc._id),
    body: doc.body as string,
    is_anonymous: Boolean(doc.is_anonymous),
    recipient_name: doc.recipient_name as string,
    sender_name: doc.is_anonymous
      ? null
      : (senderNames.get(hex(doc.sender_profile_id)) ??
        (doc.sender_display_name as string | null)),
    created_at: iso(doc.created_at) ?? new Date().toISOString(),
  }));
}

export async function getPublicNominees(): Promise<PublicNominee[]> {
  const db = await getDb();
  if (!db) return [];

  const [nominees, categories, levels] = await Promise.all([
    db
      .collection(COLLECTIONS.nominees)
      .find({ status: "shortlisted" })
      .toArray(),
    db.collection<CategoryDoc>(COLLECTIONS.categories).find({}).toArray(),
    db.collection<LevelDoc>(COLLECTIONS.levels).find({}).toArray(),
  ]);

  const categoryById = new Map(categories.map((doc) => [hex(doc._id), doc]));
  const levelById = new Map(levels.map((doc) => [hex(doc._id), doc]));

  return nominees
    .filter((nominee) => {
      const category = categoryById.get(hex(nominee.category_id));
      return Boolean(category?.is_active);
    })
    .map((nominee) => {
      const category = categoryById.get(hex(nominee.category_id));
      const level = levelById.get(hex(nominee.academic_level_id));
      return {
        id: hex(nominee._id),
        category_slug: category?.slug ?? "",
        category_name: category?.name ?? "Award",
        display_name: nominee.display_name as string,
        level_label: level?.label ?? null,
        shortlisted_at: iso(nominee.shortlisted_at),
      };
    })
    .sort(
      (a, b) =>
        a.category_name.localeCompare(b.category_name) ||
        a.display_name.localeCompare(b.display_name),
    );
}

export async function getAwardResults(): Promise<AwardResult[]> {
  const db = await getDb();
  if (!db) return [];

  const settings = await getCampaignSettings();
  if (!settings.results_visible) return [];
  if (
    settings.results_revealed_at &&
    Date.now() < new Date(settings.results_revealed_at).getTime()
  ) {
    return [];
  }

  const [categories, nominees, levels] = await Promise.all([
    db
      .collection<CategoryDoc>(COLLECTIONS.categories)
      .find({ is_active: true, results_visible: true })
      .sort({ sort_order: 1 })
      .toArray(),
    db
      .collection(COLLECTIONS.nominees)
      .find({ status: "shortlisted" })
      .toArray(),
    db.collection<LevelDoc>(COLLECTIONS.levels).find({}).toArray(),
  ]);

  const visibleCategories = categories.filter((category) => {
    if (
      category.results_revealed_at &&
      Date.now() < new Date(category.results_revealed_at).getTime()
    ) {
      return false;
    }
    return true;
  });
  const visibleIds = new Set(visibleCategories.map((doc) => hex(doc._id)));

  const voteCounts = await db
    .collection(COLLECTIONS.votes)
    .aggregate<{ _id: unknown; count: number }>([
      { $group: { _id: "$nominee_id", count: { $sum: 1 } } },
    ])
    .toArray();
  const countByNominee = new Map(
    voteCounts.map((row) => [hex(row._id as never), row.count]),
  );

  const categoryById = new Map(visibleCategories.map((doc) => [hex(doc._id), doc]));
  const levelById = new Map(levels.map((doc) => [hex(doc._id), doc]));

  return nominees
    .filter((nominee) => visibleIds.has(hex(nominee.category_id)))
    .map((nominee) => {
      const category = categoryById.get(hex(nominee.category_id));
      const level = levelById.get(hex(nominee.academic_level_id));
      return {
        slug: category?.slug ?? "",
        name: category?.name ?? "Award",
        sort_order: category?.sort_order ?? 0,
        nominee_id: hex(nominee._id),
        display_name: nominee.display_name as string,
        level_label: level?.label ?? null,
        vote_count: countByNominee.get(hex(nominee._id)) ?? 0,
      };
    })
    .sort(
      (a, b) =>
        a.sort_order - b.sort_order || b.vote_count - a.vote_count,
    );
}

export async function searchDirectory(
  rawQuery: string,
  enabled: boolean,
): Promise<DirectoryStudent[]> {
  if (!enabled) return [];
  const query = normalizeName(rawQuery);
  if (query.length < 2) return [];

  const db = await getDb();
  if (!db) return [];

  const safe = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const profiles = await db
    .collection<ProfileDoc>(COLLECTIONS.profiles)
    .find({
      is_directory_listed: true,
      normalized_name: { $regex: safe, $options: "i" },
    })
    .limit(8)
    .toArray();

  const levelIds = profiles.map((profile) => profile.academic_level_id);
  const levels = levelIds.length
    ? await db
        .collection<LevelDoc>(COLLECTIONS.levels)
        .find({ _id: { $in: levelIds } })
        .toArray()
    : [];
  const levelById = new Map(levels.map((doc) => [hex(doc._id), doc.label]));

  return profiles.map((profile) => ({
    id: hex(profile._id),
    full_name: profile.full_name,
    level_label: levelById.get(hex(profile.academic_level_id)) ?? "",
  }));
}

export type WrappedView = {
  slides: WrappedSlide[];
  participantName: string;
  association: string;
  year: number;
  socialDirector: string;
  viewCount: number;
  publishConsentAt: string | null;
  publishConsentVersion: string | null;
};

const TONES: Record<string, "burgundy" | "rose" | "gold" | "espresso"> = {
  friend_of_the_year: "burgundy",
  unexpected_connection: "rose",
  human_meme: "gold",
  academic_lifeline: "espresso",
};

export function buildWrappedSlides(input: {
  participantName: string;
  settings: CampaignSettings;
  nominations: Array<{
    recipient_name: string;
    nominee_photo?: string | null;
    note: string | null;
    category: {
      slug: string;
      name: string;
      sort_order: number;
      wrapped_slide_key: string | null;
    };
  }>;
  appreciation: {
    body: string;
    senderName: string | null;
    isAnonymous: boolean;
  } | null;
  photos?: Array<{ src: string; caption: string | null }> | null;
}): WrappedSlide[] {
  const { participantName, settings, nominations, appreciation } = input;
  const photos = (input.photos ?? []).filter((photo) => Boolean(photo.src));
  const quotes = nominations
    .map((nomination) => (nomination.note ?? "").trim())
    .filter((note) => note.length > 0)
    .slice(0, 2);
  const enabled = settings.wrapped_slides;
  const awardSlideKeys: WrappedSlideKey[] = ["friend_of_the_year", "unexpected_connection", "human_meme", "academic_lifeline"];
  const orderedEnabled = enabled.some((key) => awardSlideKeys.includes(key))
    ? enabled
    : enabled.includes("closing")
      ? [...enabled.slice(0, enabled.indexOf("closing")), "friend_of_the_year" as const, ...enabled.slice(enabled.indexOf("closing"))]
      : [...enabled, "friend_of_the_year" as const];
  const slides: WrappedSlide[] = [];

  let awardSectionsAdded = false;
  for (const key of orderedEnabled) {
    if (key === "cover") {
      slides.push({
        kind: "cover",
        name: participantName,
        year: settings.campaign_year,
        association: settings.association_name,
        socialDirector: settings.social_director,
      });
      continue;
    }

    if (key === "closing") {
      slides.push({
        kind: "closing",
        year: settings.campaign_year,
        association: settings.association_name,
        socialDirector: settings.social_director,
      });
      continue;
    }

    if (key === "photos") {
      if (photos.length > 0) {
        slides.push({ kind: "photos", photos, quotes });
      }
      continue;
    }

    if (key === "appreciation") {
      if (appreciation) {
        slides.push({
          kind: "appreciation",
          body: appreciation.body,
          from: appreciation.isAnonymous ? null : appreciation.senderName,
          isAnonymous: appreciation.isAnonymous,
        });
      }
      continue;
    }

    if (!awardSectionsAdded) {
      awardSectionsAdded = true;
      for (const nomination of [...nominations].sort((a, b) => a.category.sort_order - b.category.sort_order)) {
        if (!settings.wrapped_awards.includes(nomination.category.slug)) continue;
        const key = (nomination.category.wrapped_slide_key ?? "friend_of_the_year") as WrappedSlideKey;
        slides.push({
          kind: "award",
          slideKey: key,
          label: key === "human_meme" ? settings.comedy_slide_label : nomination.category.name,
          categoryName: nomination.category.name,
          recipientName: nomination.recipient_name,
          nomineePhoto: nomination.nominee_photo ?? null,
          note: nomination.note,
          tone: TONES[key] ?? "burgundy",
        });
      }
    }
  }

  if (slides.length === 0) {
    slides.push({
      kind: "cover",
      name: participantName,
      year: settings.campaign_year,
      association: settings.association_name,
      socialDirector: settings.social_director,
    });
  }

  return slides;
}

export async function getWrappedView(
  rawToken: string,
): Promise<WrappedView | null> {
  if (!rawToken || rawToken.length < 20) return null;
  const db = await getDb();
  if (!db) return null;

  const wrapped = await db
    .collection(COLLECTIONS.wrapped)
    .findOne({ token_hash: hashWrappedToken(rawToken), is_published: true });
  if (!wrapped) return null;

  const [profile, settingsDocs] = await Promise.all([
    db
      .collection<ProfileDoc>(COLLECTIONS.profiles)
      .findOne({ _id: wrapped.profile_id as never }),
    db.collection<SettingsDoc>(COLLECTIONS.settings).find({}).toArray(),
  ]);
  if (!profile) return null;

  const settings = settingsFromDocs(settingsDocs);
  if (!settings.wrapped_enabled) return null;

  const nominations = await db
    .collection(COLLECTIONS.nominations)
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
        recipient_name: row.recipient_name as string,
        nominee_photo: (row.nominee_photo as string | null) ?? null,
        note: typeof row.note === "string" ? row.note : null,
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
    photos: Array.isArray(wrapped.photos)
      ? (wrapped.photos as Array<{ src: string; caption: string | null }>)
      : [],
  });

  const viewCount = ((wrapped.view_count as number) ?? 0) + 1;
  await db.collection(COLLECTIONS.wrapped).updateOne(
    { _id: wrapped._id },
    {
      $inc: { view_count: 1 },
      ...(wrapped.first_viewed_at
        ? {}
        : { $set: { first_viewed_at: new Date() } }),
    },
  );

  return {
    slides,
    participantName: profile.full_name,
    association: settings.association_name,
    year: settings.campaign_year,
    socialDirector: settings.social_director,
    viewCount,
    publishConsentAt: iso(wrapped.publish_consent_at as Date | null),
    publishConsentVersion: (wrapped.publish_consent_version as string | null) ?? null,
  };
}

export function slideLabel(key: WrappedSlideKey): string {
  return key.replaceAll("_", " ");
}
