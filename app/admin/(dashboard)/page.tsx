import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Clock,
  FileText,
  Flag,
  MailOpen,
  MessageSquare,
  Users,
  Vote,
} from "lucide-react";
import {
  AdminPageHeader,
  DataTable,
  Panel,
  StatCard,
  tdClass,
} from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { requireAdminPage } from "@/lib/auth";
import { getOverviewData } from "@/lib/data/admin";
import { getCampaignSettings } from "@/lib/data/campaign";
import {
  formatCampaignDay,
  resolveQuestionnaire,
  resolveVoting,
} from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Overview" };

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  const [admin, data, settings, params] = await Promise.all([
    requireAdminPage(),
    getOverviewData(),
    getCampaignSettings(),
    searchParams,
  ]);

  const questionnaire = resolveQuestionnaire(settings);
  const voting = resolveVoting(settings);
  const maxLevel = Math.max(1, ...data.byLevel.map((row) => row.participants));
  const canSeeWraps = ["owner", "admin", "wrap_publisher"].includes(admin.role);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow={`Signed in as ${admin.role}`}
        title={`Good to see you, ${(admin.display_name ?? admin.email).split(" ")[0]}.`}
        description={`${settings.association_name} · Friendship Wrapped ${settings.campaign_year}. Nominations: ${questionnaire.label.toLowerCase()}. Voting: ${voting.label.toLowerCase()}.`}
        actions={
          <ButtonLink href="/admin/submissions" size="sm" variant="secondary">
            Review submissions
            <ArrowRight className="size-3.5" aria-hidden />
          </ButtonLink>
        }
      />

      {params.denied ? (
        <Notice tone="warning" title="That page needs a higher role">
          Your account does not have access to that section. Ask the owner if you
          should.
        </Notice>
      ) : null}

      {!data.configured ? (
        <Notice tone="warning" title="No database connection">
          The dashboard is running in preview. Add the MongoDB connection string
          to see real numbers. Nothing here is invented.
        </Notice>
      ) : null}

      <section
        className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6"
        aria-label="Campaign metrics"
      >
        <StatCard
          label="Participants"
          value={data.participants}
          icon={<Users className="size-4" />}
        />
        <StatCard
          label="Submissions"
          value={data.submissions}
          icon={<FileText className="size-4" />}
        />
        <StatCard
          label="Flagged"
          value={data.flagged}
          hint={data.flagged > 0 ? "review" : undefined}
          tone={data.flagged > 0 ? "attention" : "plain"}
          icon={<Flag className="size-4" />}
        />
        <StatCard
          label="Nominations"
          value={data.nominations}
          icon={<Award className="size-4" />}
        />
        <StatCard
          label="Pending messages"
          value={data.pendingAppreciations}
          hint={data.pendingAppreciations > 0 ? "moderate" : undefined}
          tone={data.pendingAppreciations > 0 ? "attention" : "plain"}
          icon={<MailOpen className="size-4" />}
        />
        <StatCard
          label="Votes"
          value={data.votes}
          icon={<Vote className="size-4" />}
        />
      </section>

      <div className="grid gap-4 xl:grid-cols-12 xl:items-start">
        <Panel
          title="Recent submissions"
          description="Newest first. Open one to read the nominations and flag it if needed."
          padded={false}
          className="xl:col-span-7"
          actions={
            <Link
              href="/admin/submissions"
              className="text-[12px] font-medium text-primary hover:underline"
            >
              All submissions
            </Link>
          }
        >
          <DataTable
            head={["Student", "Level", "Nominations", "Status", "Submitted"]}
            empty={data.recent.length === 0}
          >
            {data.recent.map((row) => (
              <tr key={row.id} className="hover:bg-surface-container-low/60">
                <td className={tdClass}>
                  <Link
                    href={`/admin/submissions/${row.id}`}
                    className="font-medium text-on-surface hover:text-primary"
                  >
                    {row.full_name}
                  </Link>
                  <p className="font-mono text-[10.5px] text-on-surface-variant">
                    {row.student_id}
                  </p>
                </td>
                <td className={tdClass}>{row.level_code || "—"}</td>
                <td className={cnNum}>{row.nomination_count}</td>
                <td className={tdClass}>
                  <StatusBadge status={row.status} />
                </td>
                <td className={tdClass}>
                  <span className="font-mono text-[11px] text-on-surface-variant">
                    {formatCampaignDay(row.submitted_at)}
                  </span>
                </td>
              </tr>
            ))}
          </DataTable>
        </Panel>

        <div className="space-y-4 xl:col-span-5">
          <Panel
            title="Participation by level"
            description="Participants with a saved profile."
            actions={
              <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-on-surface-variant">
                {data.byLevel.reduce((sum, row) => sum + row.participants, 0)}{" "}
                total
              </span>
            }
          >
            {data.byLevel.length === 0 ? (
              <p className="text-[13px] text-on-surface-variant">
                No participants yet.
              </p>
            ) : (
              <ul className="space-y-3.5">
                {data.byLevel.map((row) => (
                  <li key={row.level}>
                    <div className="flex items-baseline justify-between text-[12px]">
                      <span className="text-on-surface">{row.level}</span>
                      <span className="font-mono tabular-nums text-primary">
                        {row.participants}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-container-highest">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{
                          width: `${Math.round((row.participants / maxLevel) * 100)}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Needs attention">
            <ul className="space-y-2">
              <li>
                <Link
                  href="/admin/appreciations"
                  className="flex items-center gap-3 rounded-md border border-outline-variant px-3.5 py-3 text-[13px] transition-colors hover:border-primary/40 hover:bg-surface-container-low/60"
                >
                  <MessageSquare className="size-4 text-primary" aria-hidden />
                  <span className="flex-1">
                    {data.pendingAppreciations} messages awaiting moderation
                  </span>
                  <ArrowRight
                    className="size-3.5 text-on-surface-variant"
                    aria-hidden
                  />
                </Link>
              </li>
              <li>
                <Link
                  href="/admin/submissions?status=flagged"
                  className="flex items-center gap-3 rounded-md border border-outline-variant px-3.5 py-3 text-[13px] transition-colors hover:border-primary/40 hover:bg-surface-container-low/60"
                >
                  <Flag className="size-4 text-primary" aria-hidden />
                  <span className="flex-1">
                    {data.flagged} flagged submissions
                  </span>
                  <ArrowRight
                    className="size-3.5 text-on-surface-variant"
                    aria-hidden
                  />
                </Link>
              </li>
              <li className="flex items-center gap-3 rounded-md border border-outline-variant px-3.5 py-3 text-[13px]">
                <Clock
                  className="size-4 text-on-surface-variant"
                  aria-hidden
                />
                <span className="flex-1 text-on-surface-variant">
                  {settings.questionnaire_closes_at
                    ? `Nominations close ${formatCampaignDay(settings.questionnaire_closes_at)}`
                    : "Nomination closing date not set"}
                </span>
              </li>
            </ul>
          </Panel>

          {canSeeWraps ? (
            <Panel title="Wrapped cards">
              <p className="text-[12.5px] leading-relaxed text-on-surface-variant">
                {data.wraps === 0
                  ? "No cards have been generated yet. Each finished questionnaire creates one."
                  : `${data.wraps} card${
                      data.wraps === 1 ? "" : "s"
                    } generated, ${data.publishedWraps} published. Open a card to copy its link, or download the PNGs to repost.`}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <ButtonLink href="/admin/wraps" size="sm" variant="secondary">
                  Open the wraps desk
                </ButtonLink>
                <ButtonLink href="/wraps" size="sm" variant="ghost">
                  Public gallery
                  <ArrowUpRight className="size-3.5" aria-hidden />
                </ButtonLink>
              </div>
            </Panel>
          ) : null}

          <Panel title="Public wall">
            <p className="text-[12.5px] leading-relaxed text-on-surface-variant">
              {data.approvedPublicMessages} approved public messages are live.
              Private messages never appear on the wall, and cannot be approved
              for it.
            </p>
            <Link
              href="/appreciation"
              className="mt-3 inline-flex items-center gap-1 text-[12px] font-medium text-primary hover:underline"
            >
              Open the public wall
              <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          </Panel>
        </div>
      </div>
    </div>
  );
}

const cnNum = "px-4 py-3 align-top font-mono tabular-nums text-[12.5px] text-on-surface-variant";
