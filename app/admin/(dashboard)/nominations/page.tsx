import type { Metadata } from "next";
import Link from "next/link";
import { AdminPageHeader, Panel } from "@/components/admin/ui";
import { CreateNomineeForm } from "@/components/admin/create-nominee-form";
import { NominationRowActions } from "@/components/admin/nomination-row-actions";
import { StatusBadge } from "@/components/ui/badge";
import { Notice } from "@/components/ui/notice";
import { requireAdminPage } from "@/lib/auth";
import { listNominations, listCategoriesAdmin, getLevels } from "@/lib/data/admin";
import { formatCampaignDay } from "@/lib/settings";
import { cn } from "@/lib/utils/text";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Nominations" };

const FILTERS = ["all", "pending", "valid", "invalid"];

export default async function NominationsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const admin = await requireAdminPage();
  const params = await searchParams;
  const filter = FILTERS.includes(params.status ?? "") ? params.status! : "all";

  const [nominations, categories, levels] = await Promise.all([
    listNominations(),
    listCategoriesAdmin(),
    getLevels(),
  ]);

  const filtered =
    filter === "all"
      ? nominations
      : nominations.filter((row) => row.status === filter);

  const counts = {
    all: nominations.length,
    pending: nominations.filter((row) => row.status === "pending").length,
    valid: nominations.filter((row) => row.status === "valid").length,
    invalid: nominations.filter((row) => row.status === "invalid").length,
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Nominations"
        description="Private questionnaire answers. Promoting one is the only way a name reaches the public shortlist, and every promotion is logged."
      />

      <Notice tone="info" title="Private by design">
        A nomination here never becomes public on its own. Check the category,
        confirm the person is happy to be named, then promote. Public nominees
        live in a separate table.
      </Notice>

      <Panel title="Add a nominee manually" description="For people who were nominated outside the form, or added after review.">
        <CreateNomineeForm categories={categories} levels={levels} />
      </Panel>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <Link
            key={item}
            href={item === "all" ? "/admin/nominations" : `/admin/nominations?status=${item}`}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-[12px] capitalize",
              filter === item
                ? "border-outline bg-primary text-on-primary"
                : "border-outline-variant text-on-surface-variant hover:bg-surface-container-low",
            )}
          >
            {item} ({counts[item as keyof typeof counts]})
          </Link>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Notice tone="info">No nominations match this filter yet.</Notice>
      ) : (
        <ul className="space-y-3">
          {filtered.map((nomination) => (
            <li
              key={nomination.id}
              className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 sm:p-5"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-on-surface-variant">
                      {nomination.category_name}
                    </p>
                    <StatusBadge status={nomination.status} />
                  </div>
                  <p className="mt-1.5 font-display text-xl font-medium">
                    {nomination.recipient_name}
                  </p>
                  {nomination.note ? (
                    <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-on-surface-variant">
                      “{nomination.note}”
                    </p>
                  ) : (
                    <p className="mt-1.5 text-[12px] italic text-on-surface-variant">
                      No note left.
                    </p>
                  )}
                  <p className="mt-2 text-[11px] text-on-surface-variant">
                    Nominated by {nomination.participant_name}
                    {nomination.participant_level
                      ? ` · ${nomination.participant_level}`
                      : ""}{" "}
                    · {formatCampaignDay(nomination.created_at)}
                  </p>
                </div>

                <div className="shrink-0">
                  <NominationRowActions
                    nominationId={nomination.id}
                    status={nomination.status}
                    canPromote={admin.role !== "moderator"}
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
