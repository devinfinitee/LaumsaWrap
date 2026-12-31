import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/ui";
import { WrapsTable } from "@/components/admin/wraps-table";
import { Notice } from "@/components/ui/notice";
import { requireAdminPage } from "@/lib/auth";
import { getLevels } from "@/lib/data/admin";
import { listWraps } from "@/lib/data/wraps";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Wrapped cards",
  robots: { index: false, follow: false },
};

const inputClass =
  "h-9 w-full rounded-md border border-outline-variant bg-surface-container-lowest px-3 text-[13px] text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15";

const selectClass =
  "h-9 rounded-md border border-outline-variant bg-surface-container-lowest px-2.5 text-[13px] text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15";

function wrapsPageHref(filters: Record<string, string | number>) {
  const query = new URLSearchParams(
    Object.entries(filters).map(([key, value]) => [key, String(value)]),
  );
  return `/admin/wraps?${query.toString()}`;
}

export default async function AdminWrapsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    level?: string;
    status?: string;
    consent?: string;
    flagged?: string;
    page?: string;
  }>;
}) {
  await requireAdminPage(["owner", "admin", "wrap_publisher"]);

  const params = await searchParams;
  const q = params.q?.trim() ?? "";
  const level = params.level ?? "all";
  const status = params.status ?? "all";
  const consent = params.consent ?? "all";
  const flagged = params.flagged ?? "all";
  const requestedPage = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(requestedPage) ? Math.max(1, requestedPage) : 1;

  const [{ rows, configured, page: currentPage, pageSize, total }, levels] = await Promise.all([
    listWraps({ q, level, status, consent, flagged, page }),
    getLevels(),
  ]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Wrap access"
        title="Wrapped cards"
        description="Every generated card, whatever its status. Preview, download the PNG, and share the public link once the participant has consented and the card is published."
      />

      {!configured ? (
        <Notice tone="warning" title="Database not connected">
          Connect MongoDB to manage Wrapped cards.
        </Notice>
      ) : null}

      <form className="flex flex-wrap items-end gap-3 rounded-lg border border-outline-variant bg-surface-container-lowest p-4">
        <div className="min-w-[200px] flex-1">
          <label
            htmlFor="q"
            className="font-mono text-[10px] uppercase tracking-[0.12em] text-on-surface-variant"
          >
            Search
          </label>
          <div className="relative mt-1.5">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-on-surface-variant"
              aria-hidden
            />
            <input
              id="q"
              name="q"
              defaultValue={q}
              placeholder="Name or alias"
              className={`${inputClass} pl-9`}
            />
          </div>
        </div>

        <div>
          <label htmlFor="status" className="font-mono text-[10px] uppercase tracking-[0.12em] text-on-surface-variant">
            Status
          </label>
          <select id="status" name="status" defaultValue={status} className={`${selectClass} mt-1.5 block`}>
            {["all", "draft", "published", "unpublished", "hidden"].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="level" className="font-mono text-[10px] uppercase tracking-[0.12em] text-on-surface-variant">
            Level
          </label>
          <select id="level" name="level" defaultValue={level} className={`${selectClass} mt-1.5 block`}>
            <option value="all">all</option>
            {levels.map((item) => (
              <option key={item.id} value={item.code}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="consent" className="font-mono text-[10px] uppercase tracking-[0.12em] text-on-surface-variant">
            Consent
          </label>
          <select id="consent" name="consent" defaultValue={consent} className={`${selectClass} mt-1.5 block`}>
            <option value="all">all</option>
            <option value="yes">given</option>
            <option value="no">missing</option>
          </select>
        </div>

        <div>
          <label htmlFor="flagged" className="font-mono text-[10px] uppercase tracking-[0.12em] text-on-surface-variant">
            Flagged
          </label>
          <select id="flagged" name="flagged" defaultValue={flagged} className={`${selectClass} mt-1.5 block`}>
            <option value="all">all</option>
            <option value="yes">flagged</option>
            <option value="no">clean</option>
          </select>
        </div>

        <button
          type="submit"
          className="h-9 rounded-md bg-primary px-4 text-[12.5px] font-medium text-on-primary hover:bg-primary/90"
        >
          Apply
        </button>
      </form>

      <WrapsTable rows={rows} />
      {total > 0 ? (
        <nav aria-label="Wrapped cards pages" className="flex items-center justify-between gap-3">
          <p className="text-[12px] text-on-surface-variant">
            Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, total)} of {total}
          </p>
          <div className="flex gap-2">
            {currentPage > 1 ? (
              <Link href={wrapsPageHref({ q, level, status, consent, flagged, page: currentPage - 1 })} className="rounded-md border border-outline-variant px-3 py-2 text-[12px] hover:bg-surface-container-low">Previous</Link>
            ) : null}
            {currentPage * pageSize < total ? (
              <Link href={wrapsPageHref({ q, level, status, consent, flagged, page: currentPage + 1 })} className="rounded-md border border-outline-variant px-3 py-2 text-[12px] hover:bg-surface-container-low">Next</Link>
            ) : null}
          </div>
        </nav>
      ) : null}
    </div>
  );
}
