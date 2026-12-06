"use server";

import { revalidatePath } from "next/cache";
import { ObjectId } from "mongodb";
import type { ActionResult } from "@/types";
import { getDb } from "@/lib/db/mongo";
import {
  COLLECTIONS,
  objectId,
  type CategoryDoc,
  type NomineeDoc,
  type VoteDoc,
  type WrappedDoc,
} from "@/lib/db/types";
import { getCampaignSettings } from "@/lib/data/campaign";
import { voteSchema, zodFieldErrors } from "@/lib/validations/schemas";
import { extractWrappedToken, hashWrappedToken } from "@/lib/utils/token";

/**
 * Voting is authenticated by possession of the participant's personal Wrapped
 * link, which contains 256 bits of entropy. That is stronger than asking for a
 * student ID, and it means one verified participant can hold one ballot per
 * category. A unique index on (voter_profile_id, category_id) enforces it in
 * the database as well.
 */
export async function castVote(
  raw: unknown,
): Promise<ActionResult<{ voted: true }>> {
  const parsed = voteSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        message: "Check the ballot and try again.",
        fieldErrors: zodFieldErrors(parsed.error),
      },
    };
  }

  const db = await getDb();
  if (!db) {
    return { ok: false, error: { message: "Voting is not connected yet." } };
  }

  const settings = await getCampaignSettings();
  if (!settings.voting_enabled) {
    return { ok: false, error: { message: "Voting is not open." } };
  }

  const now = Date.now();
  if (settings.voting_opens_at && now < new Date(settings.voting_opens_at).getTime()) {
    return { ok: false, error: { message: "Voting has not opened yet." } };
  }
  if (settings.voting_closes_at && now > new Date(settings.voting_closes_at).getTime()) {
    return { ok: false, error: { message: "Voting has closed." } };
  }

  const token = extractWrappedToken(parsed.data.token);
  if (token.length < 20) {
    return {
      ok: false,
      error: {
        message: "That does not look like a personal link.",
        fieldErrors: { token: "Paste the link from your Wrapped" },
      },
    };
  }

  const wrapped = await db
    .collection<WrappedDoc>(COLLECTIONS.wrapped)
    .findOne({
      token_hash: hashWrappedToken(token),
      is_published: true,
    });

  if (!wrapped) {
    return {
      ok: false,
      error: {
        message:
          "We could not match that link. Use the personal link from your confirmation.",
        fieldErrors: { token: "Link not recognised" },
      },
    };
  }

  const category = await db
    .collection<CategoryDoc>(COLLECTIONS.categories)
    .findOne({ slug: parsed.data.categorySlug, is_active: true });

  if (!category) {
    return { ok: false, error: { message: "That award is not available." } };
  }

  if (!category.voting_enabled || category.selection_mode === "admin") {
    return {
      ok: false,
      error: { message: "This award is decided by the Social Director, not by vote." },
    };
  }

  if (category.voting_opens_at && now < category.voting_opens_at.getTime()) {
    return {
      ok: false,
      error: { message: "Voting for this award has not opened yet." },
    };
  }

  if (category.voting_closes_at && now > category.voting_closes_at.getTime()) {
    return {
      ok: false,
      error: { message: "Voting for this award has closed." },
    };
  }

  const nomineeId = objectId(parsed.data.nomineeId);
  if (!nomineeId) {
    return { ok: false, error: { message: "That nominee is not on this ballot." } };
  }

  const nominee = await db
    .collection<NomineeDoc>(COLLECTIONS.nominees)
    .findOne({ _id: nomineeId });

  if (
    !nominee ||
    nominee.category_id.toHexString() !== category._id!.toHexString() ||
    nominee.status !== "shortlisted"
  ) {
    return {
      ok: false,
      error: { message: "That nominee is not on this ballot." },
    };
  }

  if (nominee.profile_id?.toHexString() === wrapped.profile_id.toHexString()) {
    return { ok: false, error: { message: "You cannot vote for yourself." } };
  }

  const vote: VoteDoc = {
    voter_profile_id: wrapped.profile_id as ObjectId,
    category_id: category._id as ObjectId,
    nominee_id: nomineeId,
    created_at: new Date(),
  };

  try {
    await db.collection<VoteDoc>(COLLECTIONS.votes).insertOne(vote);
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      return {
        ok: false,
        error: { message: "You have already voted in this category." },
      };
    }
    console.error("[vote] insert failed:", (error as Error).message);
    return {
      ok: false,
      error: { message: "Your vote could not be recorded. Please try again." },
    };
  }

  revalidatePath(`/awards/${parsed.data.categorySlug}`);
  revalidatePath("/admin/voting");
  revalidatePath("/admin/analytics");

  return { ok: true, data: { voted: true } };
}
