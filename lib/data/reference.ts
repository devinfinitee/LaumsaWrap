import type { AcademicLevel, AwardCategory } from "@/types";

/**
 * Mirrors the seed data in scripts/mongo-setup.mjs. Used only to render the
 * campaign structure when no database is connected, so the UI can be reviewed
 * without inventing participants, messages, or results.
 */
export const PREVIEW_LEVELS: AcademicLevel[] = [
  { id: "10000000-0000-4000-8000-000000000100", code: "100", label: "100 Level", sort_order: 1, is_active: true },
  { id: "10000000-0000-4000-8000-000000000200", code: "200", label: "200 Level", sort_order: 2, is_active: true },
  { id: "10000000-0000-4000-8000-000000000300", code: "300", label: "300 Level", sort_order: 3, is_active: true },
  { id: "10000000-0000-4000-8000-000000000400", code: "400", label: "400 Level", sort_order: 4, is_active: true },
  { id: "10000000-0000-4000-8000-000000000500", code: "500", label: "500 Level", sort_order: 5, is_active: true },
  { id: "10000000-0000-4000-8000-000000000600", code: "600", label: "600 Level", sort_order: 6, is_active: true },
];

type SeedCategory = {
  slug: string;
  name: string;
  meaning: string;
  slide: string | null;
};

const SEED_CATEGORIES: SeedCategory[] = [
  { slug: "friend-of-the-year", name: "Friend of the Year", meaning: "A person who made a meaningful difference to your year.", slide: "friend_of_the_year" },
  { slug: "day-one-award", name: "Day-One Award", meaning: "A consistently dependable friend, from the very beginning.", slide: null },
  { slug: "unexpected-connection", name: "Unexpected Connection", meaning: "A friendship you did not see coming.", slide: "unexpected_connection" },
  { slug: "human-safe-space", name: "Human Safe Space", meaning: "Someone with whom you feel genuinely supported.", slide: null },
  { slug: "academic-lifeline", name: "Academic Lifeline", meaning: "A person who regularly helps you academically.", slide: "academic_lifeline" },
  { slug: "posting-companion", name: "Posting Companion", meaning: "Someone who makes clinical postings more enjoyable.", slide: null },
  { slug: "examination-prayer-warrior", name: "Examination Prayer Warrior", meaning: "Someone who encourages others through exam season.", slide: null },
  { slug: "human-meme", name: "Human Meme", meaning: "The person who reliably makes everyone laugh.", slide: "human_meme" },
  { slug: "ceo-of-late-replies", name: "CEO of Late Replies", meaning: "A playful award for the friend who replies three days later.", slide: null },
  { slug: "walking-google", name: "Walking Google", meaning: "Someone known for useful knowledge, offered freely.", slide: null },
  { slug: "unsung-hero", name: "Unsung Hero", meaning: "Someone who helps without seeking recognition.", slide: null },
  { slug: "silent-supporter", name: "Silent Supporter", meaning: "Someone who quietly supports others, without a spotlight.", slide: null },
];

export const PREVIEW_CATEGORIES: AwardCategory[] = SEED_CATEGORIES.map(
  (category, index) => ({
    id: `20000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
    slug: category.slug,
    name: category.name,
    meaning: category.meaning,
    sort_order: index + 1,
    is_active: true,
    is_optional: true,
    selection_mode: "admin",
    voting_enabled: false,
    voting_opens_at: null,
    voting_closes_at: null,
    results_visible: false,
    results_revealed_at: null,
    wrapped_slide_key: category.slide,
  }),
);
