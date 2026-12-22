import test from "node:test";
import assert from "node:assert/strict";
import { buildWrappedSlides } from "../lib/wrapped/build-slides";
import { DEFAULT_SETTINGS } from "../lib/settings";
import type { CampaignSettings, WrappedSlide } from "../types";

// Mirrors the 12 seeded categories in scripts/mongo-setup.mjs.
const CATEGORIES = [
  ["friend-of-the-year", "Friend of the Year", "friend_of_the_year"],
  ["day-one-award", "Day-One Award", null],
  ["unexpected-connection", "Unexpected Connection", "unexpected_connection"],
  ["human-safe-space", "Human Safe Space", null],
  ["academic-lifeline", "Academic Lifeline", "academic_lifeline"],
  ["posting-companion", "Posting Companion", null],
  ["examination-prayer-warrior", "Examination Prayer Warrior", null],
  ["human-meme", "Human Meme", "human_meme"],
  ["ceo-of-late-replies", "CEO of Late Replies", null],
  ["walking-google", "Walking Google", null],
  ["unsung-hero", "Unsung Hero", null],
  ["silent-supporter", "Silent Supporter", null],
] as const;

function settings(overrides: Partial<CampaignSettings> = {}): CampaignSettings {
  return {
    ...DEFAULT_SETTINGS,
    wrapped_slides: ["cover", "photos", "appreciation", "closing"],
    hidden_award_categories: [],
    ...overrides,
  };
}

function allFilledNominations() {
  return CATEGORIES.map(([slug, name, key], index) => ({
    recipient_name: `Nominee ${index + 1}`,
    note: `Why ${name} mattered this year.`,
    photo_src: null,
    category: {
      slug,
      name,
      sort_order: index + 1,
      wrapped_slide_key: key,
    },
  }));
}

function awardSlides(slides: WrappedSlide[]) {
  return slides.filter(
    (slide): slide is Extract<WrappedSlide, { kind: "award" }> =>
      slide.kind === "award",
  );
}

test("renders all 12 filled award categories on the card", () => {
  const slides = buildWrappedSlides({
    participantName: "Ada Test",
    settings: settings(),
    nominations: allFilledNominations(),
    appreciation: null,
    photos: [],
  });

  const awards = awardSlides(slides);
  assert.equal(awards.length, 12);

  for (const [slug, name] of CATEGORIES) {
    const slide = awards.find((item) => item.categorySlug === slug);
    assert.ok(slide, `missing slide for ${name}`);
    assert.equal(slide.label, name);
    assert.equal(slide.categoryName, name);
  }

  assert.deepEqual(
    awards.map((slide) => slide.categorySlug),
    CATEGORIES.map(([slug]) => slug),
  );
  assert.equal(slides[0]?.kind, "cover");
  assert.equal(slides[slides.length - 1]?.kind, "closing");
});

test("awards render even when wrapped_slides lists only support slides", () => {
  const slides = buildWrappedSlides({
    participantName: "Ada Test",
    settings: settings({ wrapped_slides: ["cover", "closing"] }),
    nominations: allFilledNominations(),
    appreciation: null,
    photos: [],
  });

  assert.equal(awardSlides(slides).length, 12);
});

test("skipped or empty categories are left out", () => {
  const filled = allFilledNominations().filter((_, index) =>
    [0, 4, 7].includes(index),
  );
  const slides = buildWrappedSlides({
    participantName: "Ada Test",
    settings: settings(),
    nominations: [
      ...filled,
      {
        recipient_name: "   ",
        note: null,
        photo_src: null,
        category: {
          slug: "silent-supporter",
          name: "Silent Supporter",
          sort_order: 12,
          wrapped_slide_key: null,
        },
      },
    ],
    appreciation: null,
    photos: [],
  });

  const awards = awardSlides(slides);
  assert.deepEqual(
    awards.map((slide) => slide.categorySlug),
    ["friend-of-the-year", "academic-lifeline", "human-meme"],
  );
});

test("hidden admin categories are the only filled categories omitted", () => {
  const slides = buildWrappedSlides({
    participantName: "Ada Test",
    settings: settings({ hidden_award_categories: ["human-meme", "unsung-hero"] }),
    nominations: allFilledNominations(),
    appreciation: null,
    photos: [],
  });

  const awards = awardSlides(slides);
  assert.equal(awards.length, 10);
  assert.ok(!awards.some((slide) => slide.categorySlug === "human-meme"));
  assert.ok(!awards.some((slide) => slide.categorySlug === "unsung-hero"));
});

test("support slides keep their order around the award slides", () => {
  const slides = buildWrappedSlides({
    participantName: "Ada Test",
    settings: settings(),
    nominations: allFilledNominations().slice(0, 2),
    appreciation: { body: "Thank you", senderName: "A friend", isAnonymous: false },
    photos: [{ src: "data:image/png;base64,abc", caption: "Us" }],
  });

  assert.deepEqual(
    slides.map((slide) => slide.kind),
    ["cover", "award", "award", "photos", "appreciation", "closing"],
  );
});
