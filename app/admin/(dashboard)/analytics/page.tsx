import type { Metadata } from "next";
import {
  AdminPageHeader,
  Panel,
  StatCard,
} from "@/components/admin/ui";
import {
  NominationsChart,
  SubmissionsChart,
  VotesChart,
} from "@/components/admin/analytics-charts";
import { Notice } from "@/components/ui/notice";
import { requireAdminPage } from "@/lib/auth";
import { getAnalyticsData } from "@/lib/data/admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Analytics" };

export default async function AnalyticsPage() {
  await requireAdminPage(["owner", "admin"]);
  const data = await getAnalyticsData();

  const maxLevel = Math.max(1, ...data.byLevel.map((row) => row.participants));
  const totalMessages = data.messageStatus.reduce((sum, row) => sum + row.count, 0);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Analytics"
        description="Counts from the database as they are right now. Nothing on this page is modelled or estimated."
      />

      {!data.configured ? (
        <Notice tone="warning" title="No database connection">
          Charts will populate once MongoDB is connected.
        </Notice>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <StatCard label="Participants" value={data.totals.participants} />
        <StatCard label="Submissions" value={data.totals.submissions} />
        <StatCard label="Nominations" value={data.totals.nominations} />
        <StatCard label="Votes" value={data.totals.votes} />
        <StatCard label="Public messages" value={data.totals.publicMessages} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Submissions over time" description="Daily total, UTC day boundaries.">
          <SubmissionsChart data={data.submissionsByDay} />
        </Panel>

        <Panel title="Participants by level">
          {data.byLevel.length === 0 ? (
            <p className="text-[13px] text-on-surface-variant">No participants yet.</p>
          ) : (
            <ul className="space-y-3">
              {data.byLevel.map((row) => (
                <li key={row.level}>
                  <div className="flex items-baseline justify-between text-[12px]">
                    <span className="text-on-surface-variant">{row.level}</span>
                    <span className="tabular-nums text-on-surface-variant">
                      {row.participants}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-container-highest">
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

        <Panel title="Nominations per award">
          <NominationsChart data={data.byCategory} />
        </Panel>

        <Panel title="Votes per award">
          <VotesChart data={data.votesByCategory} />
        </Panel>
      </div>

      <Panel title="Moderation status" description={`${totalMessages} messages in total.`}>
        {data.messageStatus.length === 0 ? (
          <p className="text-[13px] text-on-surface-variant">No messages yet.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {data.messageStatus.map((row) => (
              <li
                key={row.status}
                className="flex items-center justify-between rounded-lg border border-outline-variant px-3.5 py-2.5 text-[13px]"
              >
                <span className="capitalize text-on-surface-variant">{row.status}</span>
                <span className="font-medium tabular-nums">{row.count}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <p className="text-[11px] leading-relaxed text-on-surface-variant">
        Export participant-level data from Submissions. Charts intentionally avoid
        per-person detail.
      </p>
    </div>
  );
}
