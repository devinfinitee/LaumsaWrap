import type { CampaignSettings, WrappedSlideKey } from "@/types";

export const DEFAULT_SETTINGS: CampaignSettings = {
  campaign_year: 2026,
  association_name: "LAUMSA",
  association_full_name: "",
  social_director: "Office of the Social Director",
  contact_email: "",
  questionnaire_status: "open",
  questionnaire_opens_at: null,
  questionnaire_closes_at: null,
  appreciation_public_enabled: true,
  anonymous_appreciations_enabled: true,
  voting_enabled: false,
  voting_opens_at: null,
  voting_closes_at: null,
  results_visible: false,
  results_revealed_at: null,
  wrapped_enabled: true,
  wrapped_slides: [
    "cover",
    "friend_of_the_year",
    "unexpected_connection",
    "human_meme",
    "academic_lifeline",
    "photos",
    "appreciation",
    "closing",
  ],
  hidden_award_categories: [],
  comedy_slide_label: "Human Meme",
  card_requires_full_questionnaire: false,
  scope_levels: ["100", "200", "300", "400", "500", "600"],
  duplicate_policy: "student_id",
  consent_version: "2026-1",
  retention_days_after_campaign: 90,
  directory_search_enabled: true,
  nominations_minimum: 1,
  max_photos_per_wrapped: 3,
};

export const WRAPPED_SLIDE_LABELS: Record<WrappedSlideKey, string> = {
  cover: "Cover",
  friend_of_the_year: "Friend of the Year",
  unexpected_connection: "Unexpected Connection",
  human_meme: "Comedy slide",
  academic_lifeline: "Academic Lifeline",
  photos: "Photos",
  appreciation: "Appreciation message",
  closing: "Closing message",
};

export const WRAPPED_SLIDE_KEYS = [
  "cover",
  "friend_of_the_year",
  "unexpected_connection",
  "human_meme",
  "academic_lifeline",
  "photos",
  "appreciation",
  "closing",
] as const satisfies readonly WrappedSlideKey[];

/** Merge stored key/value rows over the defaults, ignoring unknown keys. */
export function mergeSettings(
  rows: Array<{ key: string; value: unknown }>,
): CampaignSettings {
  const merged: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (row.key in DEFAULT_SETTINGS) merged[row.key] = row.value;
  }
  return normaliseSettings(merged as CampaignSettings);
}

function normaliseSettings(settings: CampaignSettings): CampaignSettings {
  const allowed = settings.wrapped_slides.filter((key): key is WrappedSlideKey =>
    WRAPPED_SLIDE_KEYS.includes(key as WrappedSlideKey),
  );

  return {
    ...settings,
    campaign_year: Number(settings.campaign_year) || 2026,
    questionnaire_status: ["open", "scheduled", "closed"].includes(
      settings.questionnaire_status,
    )
      ? settings.questionnaire_status
      : "closed",
    wrapped_slides: allowed.length > 0 ? allowed : ["cover", "closing"],
    hidden_award_categories: Array.isArray(settings.hidden_award_categories)
      ? settings.hidden_award_categories.filter(
          (slug): slug is string =>
            typeof slug === "string" && slug.trim().length > 0,
        )
      : [],
    nominations_minimum: Math.max(1, Number(settings.nominations_minimum) || 1),
    max_photos_per_wrapped: Math.min(
      3,
      Math.max(0, Number(settings.max_photos_per_wrapped ?? 3) || 0),
    ),
    retention_days_after_campaign: Math.max(
      0,
      Number(settings.retention_days_after_campaign) || 0,
    ),
  };
}

export type PhaseState = {
  state: "open" | "scheduled" | "closed" | "unset";
  label: string;
  detail: string;
};

/**
 * Resolve a window into a display state. Times are interpreted in West Africa
 * Time for display, because the campaign audience is in Nigeria.
 */
export function resolveWindow(
  opensAt: string | null,
  closesAt: string | null,
  now: Date = new Date(),
): PhaseState {
  const opens = opensAt ? new Date(opensAt) : null;
  const closes = closesAt ? new Date(closesAt) : null;

  if (!opens && !closes) {
    return {
      state: "unset",
      label: "Dates to be announced",
      detail: "The Social Director will publish the dates here.",
    };
  }
  if (opens && now < opens) {
    return {
      state: "scheduled",
      label: "Opens soon",
      detail: `Opens ${formatCampaignDate(opens)}`,
    };
  }
  if (closes && now > closes) {
    return {
      state: "closed",
      label: "Closed",
      detail: `Closed ${formatCampaignDate(closes)}`,
    };
  }
  return {
    state: "open",
    label: "Open now",
    detail: closes ? `Closes ${formatCampaignDate(closes)}` : "Closing date to be announced",
  };
}

export function formatCampaignDate(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "To be announced";
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
    timeZoneName: "short",
  }).format(date);
}

export function resolveQuestionnaire(
  settings: CampaignSettings,
  now: Date = new Date(),
): PhaseState {
  if (settings.questionnaire_status === "closed") {
    return {
      state: "closed",
      label: "Nominations closed",
      detail: settings.questionnaire_closes_at
        ? `Closed ${formatCampaignDate(settings.questionnaire_closes_at)}`
        : "The Social Director has closed nominations.",
    };
  }

  if (settings.questionnaire_status === "scheduled") {
    return {
      state: "scheduled",
      label: "Opens soon",
      detail: settings.questionnaire_opens_at
        ? `Opens ${formatCampaignDate(settings.questionnaire_opens_at)}`
        : "Opening date to be announced.",
    };
  }

  const opens = settings.questionnaire_opens_at
    ? new Date(settings.questionnaire_opens_at)
    : null;
  const closes = settings.questionnaire_closes_at
    ? new Date(settings.questionnaire_closes_at)
    : null;

  if (opens && now < opens) {
    return {
      state: "scheduled",
      label: "Opens soon",
      detail: `Opens ${formatCampaignDate(opens)}`,
    };
  }
  if (closes && now > closes) {
    return {
      state: "closed",
      label: "Nominations closed",
      detail: `Closed ${formatCampaignDate(closes)}`,
    };
  }
  return {
    state: "open",
    label: "Nominations open",
    detail: closes
      ? `Closes ${formatCampaignDate(closes)}`
      : "Closing date to be announced",
  };
}

export function resolveVoting(
  settings: CampaignSettings,
  now: Date = new Date(),
): PhaseState {
  if (!settings.voting_enabled) {
    return {
      state: "closed",
      label: "Voting not open",
      detail: "Public voting is closed for this campaign.",
    };
  }
  return resolveWindow(settings.voting_opens_at, settings.voting_closes_at, now);
}

export function resolveResults(
  settings: CampaignSettings,
  now: Date = new Date(),
): PhaseState {
  if (!settings.results_visible) {
    return {
      state: "closed",
      label: "Results hidden",
      detail: "Winners stay hidden until the official reveal.",
    };
  }
  if (
    settings.results_revealed_at &&
    now < new Date(settings.results_revealed_at)
  ) {
    return {
      state: "scheduled",
      label: "Reveal scheduled",
      detail: `Revealed ${formatCampaignDate(settings.results_revealed_at)}`,
    };
  }
  return {
    state: "open",
    label: "Results published",
    detail: "The winners are on the awards page.",
  };
}

export function formatCampaignDay(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "To be announced";
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lagos",
  }).format(date);
}
