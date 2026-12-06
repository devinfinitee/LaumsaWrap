import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Crown, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/layout";
import { Notice } from "@/components/ui/notice";
import { categoryVotingState } from "@/lib/awards";
import {
  getAwardResults,
  getCampaignData,
  getPublicNominees,
} from "@/lib/data/campaign";
import { formatCampaignDate, resolveResults } from "@/lib/settings";

export const metadata: Metadata = {
  title: "The awards",
  description:
    "Twelve Friendship Wrapped awards, from Friend of the Year to CEO of Late Replies.",
};

export default async function AwardsPage() {
  const [{ settings, categories }, nominees, results] = await Promise.all([
    getCampaignData(),
    getPublicNominees(),
    getAwardResults(),
  ]);

  const resultsPhase = resolveResults(settings);
  const showResults = resultsPhase.state === "open";

  const nomineeCount = new Map<string, number>();
  for (const nominee of nominees) {
    nomineeCount.set(
      nominee.category_slug,
      (nomineeCount.get(nominee.category_slug) ?? 0) + 1,
    );
  }

  const winners = new Map<string, (typeof results)[number]>();
  for (const row of results) {
    if (!winners.has(row.slug)) winners.set(row.slug, row);
  }

  const votingCloses = settings.voting_closes_at
    ? formatCampaignDate(settings.voting_closes_at)
    : null;

  return (
    <div className="pb-16 sm:pb-24">
      <Container className="max-w-2xl pt-6 sm:pt-10">
        <section className="grain flex flex-col gap-3 rounded-xl bg-deep-espresso p-5 text-warm-cream sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-gold">
              {settings.voting_enabled
                ? votingCloses
                  ? `Closes ${votingCloses}`
                  : "Voting open"
                : "Voting not open"}
            </span>
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-dusty-rose">
              1 vote / category
            </span>
          </div>
          <h1 className="font-display text-[clamp(1.9rem,5vw,2.8rem)] font-semibold leading-[1.05] tracking-[-0.02em]">
            The Friendship Awards.
          </h1>
          <p className="max-w-xl text-[13.5px] leading-relaxed text-dusty-rose">
            Each award has its own page with the shortlist and the rules for how
            it is decided. Some are chosen by the Social Director, some by
            student vote, some by both.
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 font-mono text-[10.5px] uppercase tracking-[0.1em] text-cream/50">
            <span>{categories.length} awards</span>
            <span aria-hidden>·</span>
            <span>{nominees.length} published nominees</span>
            <span aria-hidden>·</span>
            <span>
              {settings.voting_enabled ? "Voting is open" : "Voting has not opened"}
            </span>
          </div>
        </section>

        {!settings.voting_enabled ? (
          <Notice tone="info" className="mt-6">
            Voting has not opened yet. You can still read every category and see
            which awards are decided by vote. Your personal Wrapped link will be
            your ballot.
          </Notice>
        ) : null}

        {showResults ? (
          <section className="mt-6 rounded-lg border border-gold/40 bg-gold/10 p-5">
            <div className="flex items-center gap-2">
              <Trophy className="size-4 text-[#6b531f]" aria-hidden />
              <h2 className="eyebrow text-[#6b531f]">The winners</h2>
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-on-surface-variant">
              {resultsPhase.detail}
            </p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {Array.from(winners.values()).map((winner) => (
                <li
                  key={`${winner.slug}-${winner.nominee_id}`}
                  className="rounded-md bg-surface-container-lowest px-4 py-3"
                >
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-on-surface-variant">
                    {winner.name}
                  </p>
                  <p className="mt-1 font-display text-[17px] font-semibold">
                    {winner.display_name}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {categories.length === 0 ? (
          <Notice tone="warning" title="Awards are being set up" className="mt-6">
            The Social Director has not published the categories yet. Check back
            soon.
          </Notice>
        ) : (
          <div className="mt-6 flex flex-col gap-3">
            {categories.map((category) => {
              const phase = categoryVotingState(settings, category);
              const count = nomineeCount.get(category.slug) ?? 0;
              const winner = showResults ? winners.get(category.slug) : null;

              return (
                <Link
                  key={category.id}
                  href={`/awards/${category.slug}`}
                  className="group flex flex-col gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest p-4 transition-colors hover:bg-surface-container-low"
                >
                  <header className="flex items-center justify-between gap-3">
                    <h2 className="font-display text-[18px] font-semibold leading-tight text-on-surface">
                      {category.name}
                    </h2>
                    <span className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] tabular-nums text-on-surface-variant">
                        {String(category.sort_order).padStart(2, "0")}
                      </span>
                      <ArrowUpRight
                        className="size-4 text-on-surface-variant transition-colors group-hover:text-primary"
                        aria-hidden
                      />
                    </span>
                  </header>
                  <p className="text-[12.5px] leading-relaxed text-on-surface-variant">
                    {category.meaning}
                  </p>

                  <div className="mt-1 flex flex-wrap items-center gap-2 border-t border-outline-variant pt-3">
                    {winner ? (
                      <Badge tone="gold">
                        <Crown className="size-3" aria-hidden />
                        {winner.display_name}
                      </Badge>
                    ) : (
                      <>
                        {phase.state === "open" ? (
                          <Badge tone="burgundy">Voting open</Badge>
                        ) : phase.state === "scheduled" ? (
                          <Badge tone="rose">Voting soon</Badge>
                        ) : category.selection_mode === "admin" ? (
                          <Badge tone="outline">Social Director</Badge>
                        ) : (
                          <Badge tone="neutral">Voting closed</Badge>
                        )}
                        <span className="text-[11px] text-on-surface-variant">
                          {count === 0
                            ? "Shortlist not published"
                            : count === 1
                              ? "1 nominee"
                              : `${count} nominees`}
                        </span>
                      </>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        <div className="mt-8 rounded-lg bg-warm-cream p-5 sm:flex sm:items-center sm:justify-between sm:gap-8 sm:p-6">
          <div>
            <h2 className="font-display text-[20px] font-semibold leading-tight">
              Not sure which award fits?
            </h2>
            <p className="mt-1.5 max-w-lg text-[12.5px] leading-relaxed text-on-surface-variant">
              Start with the description. The categories are specific on purpose,
              so the right one is usually obvious.
            </p>
          </div>
          <ButtonLink href="/participate" className="mt-4 shrink-0 sm:mt-0">
            Nominate someone
          </ButtonLink>
        </div>
      </Container>
    </div>
  );
}
