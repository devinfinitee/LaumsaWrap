import type { Metadata } from "next";
import { AdminPageHeader, Panel, StatCard } from "@/components/admin/ui";
import { NomineeStatusControl } from "@/components/admin/nominee-status-control";
import { StatusBadge } from "@/components/ui/badge";
import { Notice } from "@/components/ui/notice";
import { requireAdminPage } from "@/lib/auth";
import { getVotingOverview } from "@/lib/data/admin";
import { getCampaignSettings } from "@/lib/data/campaign";
import { formatCampaignDate, resolveVoting } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Voting" };

export default async function VotingPage() {
  await requireAdminPage(["owner", "admin"]);

  const [overview, settings] = await Promise.all([
    getVotingOverview(),
    getCampaignSettings(),
  ]);
  const phase = resolveVoting(settings);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Voting"
        description="Live ballot contents and counts. Counts are read directly from the votes table, never estimated."
        actions={<StatusBadge status={phase.state === "open" ? "approved" : "pending"} />}
      />

      {!settings.voting_enabled ? (
        <Notice tone="warning" title="Voting is switched off">
          Turn voting on in Settings, then set per-award windows. Ballots stay
          hidden until voting opens.
        </Notice>
      ) : (
        <Notice tone="info">
          Campaign voting window:{" "}
          {settings.voting_opens_at ? formatCampaignDate(settings.voting_opens_at) : "no open date"}{" "}
          to{" "}
          {settings.voting_closes_at ? formatCampaignDate(settings.voting_closes_at) : "no close date"}
          . Each award can narrow this further.
        </Notice>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard label="Total votes" value={overview.totalVotes} />
        <StatCard
          label="Categories with votes on"
          value={overview.categories.filter((category) => category.voting_enabled).length}
        />
        <StatCard
          label="Shortlisted nominees"
          value={overview.categories.reduce(
            (sum, category) =>
              sum +
              category.nominees.filter((nominee) => nominee.status === "shortlisted")
                .length,
            0,
          )}
        />
      </div>

      {overview.categories.length === 0 ? (
        <Notice tone="info">No awards yet. Create one from the Awards page.</Notice>
      ) : (
        <div className="space-y-4">
          {overview.categories.map((category) => {
            const total = category.nominees.reduce(
              (sum, nominee) => sum + nominee.vote_count,
              0,
            );
            return (
              <Panel
                key={category.id}
                title={category.name}
                description={`${category.nominees.length} nominees · ${total} votes · ${
                  category.voting_enabled ? "voting on" : "voting off"
                }`}
                padded={false}
              >
                {category.nominees.length === 0 ? (
                  <p className="px-5 py-4 text-[13px] text-on-surface-variant">
                    No nominees yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-outline-variant">
                    {category.nominees.map((nominee) => {
                      const share = total > 0 ? nominee.vote_count / total : 0;
                      return (
                        <li
                          key={nominee.id}
                          className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-[13.5px] font-medium">
                                {nominee.display_name}
                              </p>
                              <StatusBadge status={nominee.status} />
                              {nominee.level_label ? (
                                <span className="text-[11px] text-on-surface-variant">
                                  {nominee.level_label}
                                </span>
                              ) : null}
                            </div>
                            <div className="mt-2 h-1.5 max-w-md overflow-hidden rounded-full bg-surface-container-highest">
                              <div
                                className="h-full rounded-full bg-primary"
                                style={{ width: `${Math.round(share * 100)}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex items-center gap-4">
                            <div className="text-right">
                              <p className="text-[15px] font-medium tabular-nums">
                                {nominee.vote_count}
                              </p>
                              <p className="text-[10px] uppercase tracking-[0.12em] text-on-surface-variant">
                                {total > 0 ? `${Math.round(share * 100)}%` : "0%"}
                              </p>
                            </div>
                            <NomineeStatusControl
                              nomineeId={nominee.id}
                              status={nominee.status}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Panel>
            );
          })}
        </div>
      )}

      <p className="text-[11px] leading-relaxed text-on-surface-variant">
        Votes are tied to a participant profile and one per category by a unique
        database constraint. Removing a nominee does not delete its votes, so
        disqualify rather than delete when possible.
      </p>
    </div>
  );
}
