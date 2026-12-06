import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Crown, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Container } from "@/components/ui/layout";
import { Notice } from "@/components/ui/notice";
import { VotePanel } from "@/components/awards/vote-panel";
import { categoryVotingState } from "@/lib/awards";
import {
  getAwardResults,
  getCampaignData,
  getPublicNominees,
} from "@/lib/data/campaign";
import { resolveResults } from "@/lib/settings";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { categories } = await getCampaignData();
  const category = categories.find((item) => item.slug === slug);
  if (!category) return { title: "Award not found" };
  return {
    title: category.name,
    description: category.meaning,
  };
}

export async function generateStaticParams() {
  const { categories } = await getCampaignData();
  return categories.map((category) => ({ slug: category.slug }));
}

const MODE_COPY = {
  admin: "Chosen by the Social Director after reading every nomination.",
  public_vote: "Decided by student vote. Your personal link is your ballot.",
  both: "Shortlisted by the Social Director, then decided by student vote.",
} as const;

export default async function AwardPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [{ settings, categories }, nominees, results] = await Promise.all([
    getCampaignData(),
    getPublicNominees(),
    getAwardResults(),
  ]);

  const category = categories.find((item) => item.slug === slug);
  if (!category) notFound();

  const shortlist = nominees.filter((nominee) => nominee.category_slug === slug);
  const phase = categoryVotingState(settings, category);
  const resultsPhase = resolveResults(settings);
  const showResults = resultsPhase.state === "open" && category.results_visible;

  const categoryResults = results
    .filter((row) => row.slug === slug)
    .sort((a, b) => b.vote_count - a.vote_count);
  const winner = categoryResults[0] ?? null;
  const totalVotes = categoryResults.reduce(
    (sum, row) => sum + row.vote_count,
    0,
  );

  return (
    <div className="pb-16 sm:pb-24">
      <Container className="max-w-2xl pt-8 sm:pt-12">
        <Link
          href="/awards"
          className="inline-flex items-center gap-1.5 text-[12px] text-on-surface-variant hover:text-on-surface"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          All awards
        </Link>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-on-surface-variant">
            Award {String(category.sort_order).padStart(2, "0")}
          </span>
          <Badge tone="outline">
            {category.selection_mode === "admin"
              ? "Social Director"
              : category.selection_mode === "public_vote"
                ? "Student vote"
                : "Shortlist + vote"}
          </Badge>
        </div>

        <h1 className="mt-3 font-display text-[clamp(2rem,5vw,2.9rem)] font-semibold leading-[1.02] tracking-[-0.02em] text-deep-espresso">
          {category.name}
        </h1>
        <p className="mt-3 max-w-xl text-[14px] leading-relaxed text-on-surface-variant">
          {category.meaning}
        </p>

        <div className="mt-6 rounded-lg bg-warm-cream p-4">
          <p className="eyebrow text-on-surface-variant">How it is decided</p>
          <p className="mt-2 text-[12.5px] leading-relaxed text-on-surface-variant">
            {MODE_COPY[category.selection_mode]}
          </p>
          <p
            className={
              phase.state === "open"
                ? "mt-2 text-[12.5px] font-medium text-primary"
                : "mt-2 text-[12.5px] text-on-surface-variant"
            }
          >
            {phase.detail}
          </p>
        </div>

        <section className="mt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-[20px] font-semibold">
              {showResults ? "Results" : "The shortlist"}
            </h2>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-on-surface-variant">
              {shortlist.length === 0
                ? "Not published yet"
                : shortlist.length === 1
                  ? "1 nominee"
                  : `${shortlist.length} nominees`}
            </p>
          </div>

          {shortlist.length === 0 ? (
            <Notice tone="info" className="mt-4">
              The shortlist for this award has not been published. The Social
              Director reviews nominations first, then adds nominees here.
            </Notice>
          ) : (
            <ul className="mt-4 space-y-2">
              {shortlist.map((nominee) => {
                const result = categoryResults.find(
                  (row) => row.nominee_id === nominee.id,
                );
                const isWinner = showResults && winner?.nominee_id === nominee.id;
                return (
                  <li
                    key={nominee.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-lowest px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 truncate text-[13.5px] font-medium">
                        {isWinner ? (
                          <Crown
                            className="size-4 shrink-0 text-gold-deep"
                            aria-hidden
                          />
                        ) : null}
                        {nominee.display_name}
                      </p>
                      {nominee.level_label ? (
                        <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-on-surface-variant">
                          {nominee.level_label}
                        </p>
                      ) : null}
                    </div>
                    {showResults && result ? (
                      <div className="shrink-0 text-right">
                        <p className="text-[13px] font-semibold tabular-nums">
                          {result.vote_count}
                        </p>
                        <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-on-surface-variant">
                          votes
                        </p>
                      </div>
                    ) : (
                      <span
                        aria-hidden
                        className="size-1.5 shrink-0 rounded-full bg-outline-variant"
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {showResults ? (
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-on-surface-variant">
              <span className="inline-flex items-center gap-1.5">
                <Trophy className="size-3.5" aria-hidden />
                {totalVotes} {totalVotes === 1 ? "vote" : "votes"} in total
              </span>
              <span aria-hidden>·</span>
              <span>{resultsPhase.detail}</span>
            </div>
          ) : null}
        </section>

        <div className="mt-8">
          {phase.state === "open" && shortlist.length > 0 ? (
            <VotePanel
              categorySlug={category.slug}
              categoryName={category.name}
              nominees={shortlist}
            />
          ) : (
            <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-5">
              <h2 className="font-display text-[18px] font-semibold">
                {phase.state === "scheduled"
                  ? "Voting opens soon"
                  : category.selection_mode === "admin"
                    ? "Decided by the Social Director"
                    : "Voting is closed"}
              </h2>
              <p className="mt-2 text-[13px] leading-relaxed text-on-surface-variant">
                {phase.detail}
              </p>

              {showResults && winner ? (
                <div className="mt-4 rounded-md bg-gold/15 p-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b531f]">
                    Winner
                  </p>
                  <p className="mt-1 font-display text-[18px] font-semibold">
                    {winner.display_name}
                  </p>
                </div>
              ) : null}

              <p className="mt-4 border-t border-outline-variant pt-4 text-[11.5px] leading-relaxed text-on-surface-variant">
                Your personal Wrapped link is the ballot. Keep it somewhere safe
                and you will not need to sign in.
              </p>
              <Link
                href="/wrapped"
                className="mt-2 inline-flex text-[12px] font-medium text-primary hover:underline"
              >
                Find my link
              </Link>
            </div>
          )}

          <p className="mt-3 px-1 text-[11px] leading-relaxed text-on-surface-variant">
            Votes are tied to one participant per award by a database
            constraint, not just a page rule.
          </p>
        </div>
      </Container>
    </div>
  );
}
