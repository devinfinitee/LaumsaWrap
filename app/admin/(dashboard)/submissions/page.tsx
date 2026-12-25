import type { Metadata } from "next";
import Link from "next/link";
import { Download, Search } from "lucide-react";
import {
  AdminPageHeader,
  DataTable,
  Panel,
  tdClass,
} from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/badge";
import { Notice } from "@/components/ui/notice";
import { DeleteParticipantButton } from "@/components/admin/delete-participant-button";
import { requireAdminPage } from "@/lib/auth";
import { listSubmissions, getLevels, ADMIN_PAGE_SIZE } from "@/lib/data/admin";
import { formatCampaignDay } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Submissions" };

const STATUSES = ["all", "submitted", "flagged", "draft", "withdrawn"];

const inputClass =
  "h-9 w-full rounded-md border border-outline-variant bg-surface-container-lowest px-3 text-[13px] text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15";

const selectClass =
  "h-9 rounded-md border border-outline-variant bg-surface-container-lowest px-2.5 text-[13px] text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15";

export default async function SubmissionsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    level?: string;
    status?: string;
    page?: string;
  }>;
}) {
  const admin = await requireAdminPage();
  const isOwner = admin.role === "owner";

  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const q = params.q?.trim() ?? "";
  const level = params.level ?? "all";
  const status = params.status ?? "all";

  const [{ rows, total, configured }, levels] = await Promise.all([
    listSubmissions({ q, level, status, page }),
    getLevels(),
  ]);

  const pages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
  const exportQuery = new URLSearchParams();
  if (q) exportQuery.set("q", q);
  if (level !== "all") exportQuery.set("level", level);
  if (status !== "all") exportQuery.set("status", status);

  const pageHref = (target: number) => {
    const next = new URLSearchParams();
    if (q) next.set("q", q);
    if (level !== "all") next.set("level", level);
    if (status !== "all") next.set("status", status);
    if (target > 1) next.set("page", String(target));
    const suffix = next.toString();
    return suffix ? `/admin/submissions?${suffix}` : "/admin/submissions";
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Submissions"
        description="Private questionnaire entries. This is the only place nomination contents are readable."
        actions={
          <a
            href={`/api/admin/submissions/export${
              exportQuery.toString() ? `?${exportQuery.toString()}` : ""
            }`}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-outline-variant bg-warm-cream px-4 text-[13px] font-medium text-deep-espresso transition-colors hover:bg-surface-container-high"
          >
            <Download className="size-3.5" aria-hidden />
            Export CSV
          </a>
        }
      />

      {!configured ? (
        <Notice tone="warning" title="No database connection">
          Submissions will appear here once MongoDB is connected.
        </Notice>
      ) : null}

      <Panel padded={false}>
        <form
          method="get"
          className="flex flex-col gap-3 border-b border-outline-variant p-4 sm:flex-row sm:items-end"
        >
          <div className="flex-1">
            <label
              htmlFor="q"
              className="mb-1 block font-mono text-[10px] uppercase tracking-[0.1em] text-on-surface-variant"
            >
              Search
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-on-surface-variant"
                aria-hidden
              />
              <input
                id="q"
                name="q"
                defaultValue={q}
                placeholder="Name, matric number or email"
                className={`${inputClass} pl-9`}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="level"
              className="mb-1 block font-mono text-[10px] uppercase tracking-[0.1em] text-on-surface-variant"
            >
              Level
            </label>
            <select id="level" name="level" defaultValue={level} className={selectClass}>
              <option value="all">All levels</option>
              {levels.map((item) => (
                <option key={item.id} value={item.code}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="status"
              className="mb-1 block font-mono text-[10px] uppercase tracking-[0.1em] text-on-surface-variant"
            >
              Status
            </label>
            <select
              id="status"
              name="status"
              defaultValue={status}
              className={`${selectClass} capitalize`}
            >
              {STATUSES.map((item) => (
                <option key={item} value={item} className="capitalize">
                  {item === "all" ? "All statuses" : item}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="h-9 rounded-full bg-primary px-5 text-[13px] font-medium text-on-primary transition-colors hover:bg-[#024e82]"
          >
            Apply
          </button>
        </form>

        <DataTable
          head={
            isOwner
              ? ["Student", "Level", "Submitted", "Nominations", "Status", "Actions"]
              : ["Student", "Level", "Submitted", "Nominations", "Status"]
          }
          empty={rows.length === 0}
        >
          {rows.map((row) => (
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
                <p className="text-[11px] text-on-surface-variant">{row.email}</p>
              </td>
              <td className={tdClass}>
                {row.level_code || "—"}
                <p className="text-[11px] text-on-surface-variant">
                  {row.level_label}
                </p>
              </td>
              <td className={tdClass}>
                <span className="font-mono text-[11.5px]">
                  {formatCampaignDay(row.submitted_at)}
                </span>
              </td>
              <td className={tdClass}>
                <span className="font-mono tabular-nums">{row.nomination_count}</span>
              </td>
              <td className={tdClass}>
                <StatusBadge status={row.status} />
              </td>
              {isOwner ? (
                <td className={tdClass}>
                  <DeleteParticipantButton
                    submissionId={row.id}
                    studentId={row.student_id}
                    participantName={row.full_name}
                    compact
                  />
                </td>
              ) : null}
            </tr>
          ))}
        </DataTable>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant px-4 py-3 text-[12px] text-on-surface-variant">
          <p className="font-mono text-[11px] uppercase tracking-[0.08em]">
            {total} {total === 1 ? "submission" : "submissions"} · page {page} of{" "}
            {pages}
          </p>
          <div className="flex gap-2">
            {page > 1 ? (
              <Link
                href={pageHref(page - 1)}
                className="rounded-full border border-outline-variant px-3 py-1.5 text-on-surface transition-colors hover:bg-surface-container-low"
              >
                Previous
              </Link>
            ) : null}
            {page < pages ? (
              <Link
                href={pageHref(page + 1)}
                className="rounded-full border border-outline-variant px-3 py-1.5 text-on-surface transition-colors hover:bg-surface-container-low"
              >
                Next
              </Link>
            ) : null}
          </div>
        </div>
      </Panel>

      <p className="text-[11px] leading-relaxed text-on-surface-variant/80">
        Exports include every row matching the current filters, not just this
        page. Spreadsheet formulas in names are neutralised. Exporting is written
        to the audit log.
      </p>
    </div>
  );
}
