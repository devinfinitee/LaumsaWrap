import type { CampaignSettings, WrappedSlide, WrappedSlideKey } from "@/types";

/**
 * Builds the slides for a participant's Wrapped card.
 *
 * Award slides come from the participant's own nominations, not from a fixed
 * list of categories or slide keys. Every nomination block with a nominee gets
 * a slide, sorted by the category's sort order. Categories the admin has
 * hidden in campaign settings are the only ones left out, and that setting is
 * visible on the settings page.
 *
 * This module is pure so it can be exercised without a database.
 */

export type WrappedNominationInput = {
  recipient_name: string;
  note: string | null;
  photo_src?: string | null;
  category: {
    slug?: string | null;
    name: string;
    sort_order?: number | null;
    wrapped_slide_key: string | null;
  };
};

type AwardTone = "burgundy" | "rose" | "gold" | "espresso";

const TONES: AwardTone[] = ["burgundy", "rose", "gold", "espresso"];

const LEGACY_TONES: Record<string, AwardTone> = {
  friend_of_the_year: "burgundy",
  unexpected_connection: "rose",
  human_meme: "gold",
  academic_lifeline: "espresso",
};

export function buildWrappedSlides(input: {
  participantName: string;
  settings: CampaignSettings;
  nominations: WrappedNominationInput[];
  appreciation: {
    body: string;
    senderName: string | null;
    isAnonymous: boolean;
  } | null;
  photos?: Array<{ src: string; caption: string | null }> | null;
}): WrappedSlide[] {
  const { participantName, settings, nominations, appreciation } = input;
  const photos = (input.photos ?? []).filter((photo) => Boolean(photo.src));
  const enabled = new Set(settings.wrapped_slides);
  const hidden = new Set(settings.hidden_award_categories ?? []);
  const slides: WrappedSlide[] = [];

  const filled = nominations
    .filter((nomination) => nomination.recipient_name.trim().length > 0)
    .filter(
      (nomination) => !hidden.has(nomination.category.slug?.trim() ?? ""),
    )
    .slice()
    .sort((a, b) => {
      const order =
        (a.category.sort_order ?? 0) - (b.category.sort_order ?? 0);
      if (order !== 0) return order;
      return a.category.name.localeCompare(b.category.name);
    });

  if (enabled.has("cover")) {
    slides.push({
      kind: "cover",
      name: participantName,
      year: settings.campaign_year,
      association: settings.association_name,
      socialDirector: settings.social_director,
    });
  }

  filled.forEach((nomination, index) => {
    const legacyKey = nomination.category.wrapped_slide_key;
    const slideKey =
      legacyKey && legacyKey in LEGACY_TONES
        ? (legacyKey as WrappedSlideKey)
        : null;

    slides.push({
      kind: "award",
      slideKey,
      categorySlug: nomination.category.slug ?? "",
      label:
        legacyKey === "human_meme"
          ? settings.comedy_slide_label
          : nomination.category.name,
      categoryName: nomination.category.name,
      recipientName: nomination.recipient_name.trim(),
      note: nomination.note,
      photoSrc: nomination.photo_src ?? null,
      tone:
        (legacyKey ? LEGACY_TONES[legacyKey] : undefined) ??
        TONES[index % TONES.length],
    });
  });

  if (enabled.has("photos") && photos.length > 0) {
    slides.push({ kind: "photos", photos });
  }

  if (enabled.has("appreciation") && appreciation) {
    slides.push({
      kind: "appreciation",
      body: appreciation.body,
      from: appreciation.isAnonymous ? null : appreciation.senderName,
      isAnonymous: appreciation.isAnonymous,
    });
  }

  if (enabled.has("closing")) {
    slides.push({
      kind: "closing",
      year: settings.campaign_year,
      association: settings.association_name,
      socialDirector: settings.social_director,
    });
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
