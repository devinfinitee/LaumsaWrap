import type { AwardCategory, CampaignSettings } from "@/types";
import { resolveWindow, type PhaseState } from "@/lib/settings";

/**
 * A category can only be voted on when the campaign vote is on, the category
 * itself has voting enabled, and it is not an admin-only award.
 */
export function categoryVotingState(
  settings: CampaignSettings,
  category: AwardCategory,
  now: Date = new Date(),
): PhaseState {
  if (!settings.voting_enabled) {
    return {
      state: "closed",
      label: "Voting not open",
      detail: "Public voting has not opened for this campaign.",
    };
  }

  if (!category.voting_enabled || category.selection_mode === "admin") {
    return {
      state: "closed",
      label: "Chosen by the Social Director",
      detail: "This award is not decided by public vote.",
    };
  }

  const state = resolveWindow(
    category.voting_opens_at,
    category.voting_closes_at,
    now,
  );

  if (state.state === "unset") {
    return {
      state: "scheduled",
      label: "Dates to be announced",
      detail: "Voting dates for this award will be posted here.",
    };
  }

  return state;
}

export function isVotingLive(
  settings: CampaignSettings,
  category: AwardCategory,
  now: Date = new Date(),
): boolean {
  return categoryVotingState(settings, category, now).state === "open";
}
