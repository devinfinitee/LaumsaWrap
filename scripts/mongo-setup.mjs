#!/usr/bin/env node
/**
 * One-time MongoDB setup for Friendship Wrapped.
 *
 *   npm run db:setup
 *
 * Creates the collections' indexes, seeds the reference data (levels, awards,
 * campaign defaults) and creates the first owner account.
 *
 * Safe to re-run: seeding uses $setOnInsert, so administrator edits are never
 * overwritten, and indexes are created only if missing.
 *
 * The first owner is read from OWNER_EMAIL, OWNER_PASSWORD and optionally
 * OWNER_NAME. If those are missing and no owner exists yet, the script sets
 * everything else up and prints what to do next instead of failing.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { MongoClient } from "mongodb";
import bcrypt from "bcryptjs";

const ROOT = resolve(import.meta.dirname, "..");

function loadEnvFile(name) {
  const path = resolve(ROOT, name);
  if (!existsSync(path)) return;
  for (const rawLine of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnvFile(".env.local");
loadEnvFile(".env");

const uri = process.env.MONGODB_URI?.trim();
const dbName = process.env.MONGODB_DB?.trim() || "friendship_wrapped";

if (!uri) {
  console.error(
    "MONGODB_URI is missing.\n" +
      "Copy .env.local.example to .env.local and paste your Atlas connection string.",
  );
  process.exit(1);
}

const LEVELS = [
  ["100", "100 Level", 1],
  ["200", "200 Level", 2],
  ["300", "300 Level", 3],
  ["400", "400 Level", 4],
  ["500", "500 Level", 5],
  ["600", "600 Level", 6],
];

const CATEGORIES = [
  ["friend-of-the-year", "Friend of the Year", "A person who made a meaningful difference to your year.", "friend_of_the_year"],
  ["day-one-award", "Day-One Award", "A consistently dependable friend, from the very beginning.", null],
  ["unexpected-connection", "Unexpected Connection", "A friendship you did not see coming.", "unexpected_connection"],
  ["human-safe-space", "Human Safe Space", "Someone with whom you feel genuinely supported.", null],
  ["academic-lifeline", "Academic Lifeline", "A person who regularly helps you academically.", "academic_lifeline"],
  ["posting-companion", "Posting Companion", "Someone who makes clinical postings more enjoyable.", null],
  ["examination-prayer-warrior", "Examination Prayer Warrior", "Someone who encourages others through exam season.", null],
  ["human-meme", "Human Meme", "The person who reliably makes everyone laugh.", "human_meme"],
  ["ceo-of-late-replies", "CEO of Late Replies", "A playful award for the friend who replies three days later.", null],
  ["walking-google", "Walking Google", "Someone known for useful knowledge, offered freely.", null],
  ["unsung-hero", "Unsung Hero", "Someone who helps without seeking recognition.", null],
  ["silent-supporter", "Silent Supporter", "Someone who quietly supports others, without a spotlight.", null],
];

const SETTINGS = [
  ["campaign_year", 2026, "Displayed throughout the campaign."],
  ["association_name", "LAUMSA", "Short association name used in the wordmark."],
  ["association_full_name", "", "Full association name. Empty shows the short name only."],
  ["social_director", "Office of the Social Director", "Attribution shown in the footer and Wrapped cards."],
  ["contact_email", "", "Public contact address. Empty hides the contact block."],
  ["questionnaire_status", "open", "open, scheduled or closed."],
  ["questionnaire_opens_at", null, "ISO timestamp. Empty means no scheduled opening."],
  ["questionnaire_closes_at", null, "ISO timestamp. Empty means no published closing date yet."],
  ["appreciation_public_enabled", true, "Allow senders to choose public display."],
  ["anonymous_appreciations_enabled", true, "Allow anonymous appreciation messages."],
  ["voting_enabled", false, "Master switch for public award voting."],
  ["voting_opens_at", null, "ISO timestamp for voting opening."],
  ["voting_closes_at", null, "ISO timestamp for voting closing."],
  ["results_visible", false, "Reveal award results publicly."],
  ["results_revealed_at", null, "Optional reveal time. Results stay hidden before it."],
  ["wrapped_enabled", true, "Generate and serve personal Wrapped cards."],
  [
    "wrapped_slides",
    ["cover", "friend_of_the_year", "unexpected_connection", "human_meme", "academic_lifeline", "photos", "appreciation", "closing"],
    "Support slides included in generated cards. Award slides come from nominations.",
  ],
  [
    "hidden_award_categories",
    [],
    "Award category slugs hidden from every Wrapped card.",
  ],
  ["comedy_slide_label", "Human Meme", "Label for the comedy slide."],
  ["card_requires_full_questionnaire", false, "If true, only completed questionnaires receive a card."],
  ["scope_levels", ["100", "200", "300", "400", "500", "600"], "Academic levels included in the campaign."],
  ["duplicate_policy", "student_id", "Duplicate submission control."],
  ["consent_version", "2026-1", "Version of the public-display consent text."],
  ["retention_days_after_campaign", 90, "Data retention window after the campaign closes."],
  ["directory_search_enabled", true, "Let participants search others when nominating."],
  ["nominations_minimum", 1, "Minimum nominations required to submit."],
  ["max_photos_per_wrapped", 3, "Maximum photos a participant can add to their Wrapped."],
];

async function main() {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });

  try {
    await client.connect();
  } catch (error) {
    console.error(
      "Could not connect to MongoDB.\n" +
        `${error.message}\n\n` +
        "In Atlas: check the connection string, and allow this machine's IP under\n" +
        "Network Access (or 0.0.0.0/0 for a quick test).",
    );
    process.exit(1);
  }

  const db = client.db(dbName);
  const now = new Date();
  console.log(`Connected. Setting up database "${dbName}".`);

  // Indexes -----------------------------------------------------------------
  await Promise.all([
    db.collection("admins").createIndex({ email: 1 }, { unique: true }),
    db.collection("levels").createIndex({ code: 1 }, { unique: true }),
    db.collection("categories").createIndex({ slug: 1 }, { unique: true }),
    db.collection("profiles").createIndex(
      { normalized_student_id: 1 },
      { unique: true },
    ),
    db.collection("profiles").createIndex({
      is_directory_listed: 1,
      normalized_name: 1,
    }),
    db.collection("submissions").createIndex({ profile_id: 1 }, { unique: true }),
    db.collection("submissions").createIndex({ status: 1, submitted_at: -1 }),
    db.collection("submissions").createIndex({ submitted_at: -1 }),
    db.collection("nominations").createIndex(
      { submission_id: 1, category_id: 1 },
      { unique: true },
    ),
    db.collection("nominations").createIndex({ category_id: 1 }),
    // Nominations carry a photo per row, so the admin list must not sort the
    // whole collection in memory (Mongo caps an unindexed sort at 32 MB).
    db.collection("nominations").createIndex({ created_at: -1 }),
    db.collection("nominees").createIndex({ category_id: 1, status: 1 }),
    db.collection("appreciations").createIndex({ moderation_status: 1, created_at: -1 }),
    db.collection("appreciations").createIndex({ visibility: 1, moderation_status: 1 }),
    db.collection("appreciations").createIndex({
      recipient_profile_id: 1,
      moderation_status: 1,
      created_at: -1,
    }),
    db.collection("votes").createIndex(
      { voter_profile_id: 1, category_id: 1 },
      { unique: true },
    ),
    db.collection("votes").createIndex({ nominee_id: 1 }),
    db.collection("votes").createIndex({ category_id: 1 }),
    db.collection("wrapped").createIndex({ profile_id: 1 }, { unique: true }),
    db.collection("wrapped").createIndex({ submission_id: 1 }, { unique: true }),
    db.collection("wrapped").createIndex({ token_hash: 1 }, { unique: true }),
    // Wrapped cards hold slides and inline photos. Each document is large, so
    // sorting them without an index blows the 32 MB sort memory limit.
    db.collection("wrapped").createIndex({ created_at: -1 }),
    db.collection("wrapped").createIndex({ updated_at: -1 }),
    db.collection("wrapped").createIndex({ listing_status: 1, published_at: -1 }),
    db.collection("announcements").createIndex({ is_published: 1, published_at: -1 }),
    db.collection("audit_logs").createIndex({ created_at: -1 }),
    db.collection("audit_logs").createIndex({ entity_type: 1, entity_id: 1 }),
    db.collection("request_throttle").createIndex({
      bucket: 1,
      key_hash: 1,
      created_at: 1,
    }),
  ]);
  console.log("Indexes ready.");

  // Reference data ----------------------------------------------------------
  await db.collection("levels").bulkWrite(
    LEVELS.map(([code, label, sort]) => ({
      updateOne: {
        filter: { code },
        update: {
          $setOnInsert: {
            code,
            label,
            sort_order: sort,
            is_active: true,
            created_at: now,
          },
        },
        upsert: true,
      },
    })),
  );

  await db.collection("categories").bulkWrite(
    CATEGORIES.map(([slug, name, meaning, slide], index) => ({
      updateOne: {
        filter: { slug },
        update: {
          $setOnInsert: {
            slug,
            name,
            meaning,
            sort_order: index + 1,
            is_active: true,
            is_optional: true,
            selection_mode: "admin",
            voting_enabled: false,
            voting_opens_at: null,
            voting_closes_at: null,
            results_visible: false,
            results_revealed_at: null,
            wrapped_slide_key: slide,
            created_at: now,
            updated_at: now,
          },
        },
        upsert: true,
      },
    })),
  );

  await db.collection("settings").bulkWrite(
    SETTINGS.map(([key, value, description]) => ({
      updateOne: {
        filter: { _id: key },
        update: {
          $setOnInsert: {
            value,
            description,
            updated_by: null,
            updated_at: now,
          },
        },
        upsert: true,
      },
    })),
  );
  console.log(`Seeded ${LEVELS.length} levels, ${CATEGORIES.length} awards, ${SETTINGS.length} settings.`);

  // Existing installs already have a wrapped_slides row, so $setOnInsert will
  // not add the new photos slide. Insert it once, before the appreciation slide.
  const wrappedSlideSetting = await db
    .collection("settings")
    .findOne({ _id: "wrapped_slides" });
  if (
    wrappedSlideSetting &&
    Array.isArray(wrappedSlideSetting.value) &&
    !wrappedSlideSetting.value.includes("photos")
  ) {
    const nextSlides = [...wrappedSlideSetting.value];
    const appreciationAt = nextSlides.indexOf("appreciation");
    if (appreciationAt >= 0) nextSlides.splice(appreciationAt, 0, "photos");
    else nextSlides.push("photos");
    await db.collection("settings").updateOne(
      { _id: "wrapped_slides" },
      { $set: { value: nextSlides, updated_at: now } },
    );
    console.log("Added the photos slide to the existing wrapped_slides setting.");
  }

  // First owner -------------------------------------------------------------
  const email = (process.env.OWNER_EMAIL ?? "").trim().toLowerCase();
  const password = process.env.OWNER_PASSWORD ?? "";
  const displayName = (process.env.OWNER_NAME ?? "").trim() || null;

  const ownerCount = await db
    .collection("admins")
    .countDocuments({ role: "owner", is_active: true });

  if (ownerCount === 0) {
    if (!email || !password) {
      console.log(
        "\nNo owner account exists yet.\n" +
          "Create one by re-running with credentials:\n\n" +
          '  OWNER_EMAIL="you@example.com" OWNER_PASSWORD="a-long-password" npm run db:setup\n',
      );
    } else if (password.length < 10) {
      console.error("OWNER_PASSWORD must be at least 10 characters. Nothing was created.");
      process.exitCode = 1;
    } else {
      const password_hash = await bcrypt.hash(password, 12);
      await db.collection("admins").insertOne({
        email,
        password_hash,
        display_name: displayName,
        role: "owner",
        is_active: true,
        created_at: now,
        updated_at: now,
      });
      console.log(`Owner created: ${email}`);
    }
  } else {
    console.log("An active owner already exists. Nothing changed.");
  }

  await client.close();
  console.log("\nDone. Start the app with npm run dev, then sign in at /admin/login.");
}

main().catch(async (error) => {
  console.error(error);
  process.exit(1);
});
