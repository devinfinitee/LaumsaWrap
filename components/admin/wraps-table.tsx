"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Eye, EyeOff, Flag } from "lucide-react";
import type { WrapListRow } from "@/lib/data/wraps";
import {
  bulkSetWrapListingAction,
  setWrapListingAction,
} from "@/lib/actions/wraps";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CopyLinkButton } from "@/components/admin/copy-link-button";
import { DataTable, tdClass } from "@/components/admin/ui";
import { cn } from "@/lib/utils/text";

function statusTone(status: WrapListRow["status"]) {
  if (status === "published") return "success" as const;
  if (status === "hidden") return "warning" as const;
  if (status === "unpublished") return "gold" as const;
  return "neutral" as const;
}

function statusLabel(status: WrapListRow["status"]) {
  if (status === "published") return "Published";
  if (status === "hidden") return "Hidden";
  if (status === "unpublished") return "Unpublished";
  return "Draft";
}

function formatDay(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function WrapsTable({ rows }: { rows: WrapListRow[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected((current) =>
      current.size === rows.length
        ? new Set()
        : new Set(rows.map((row) => row.id)),
    );
  }

  function run(action: "publish" | "unpublish" | "hide", row: WrapListRow, reason = "") {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await setWrapListingAction({
        wrapId: row.id,
        action,
        reason,
      });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setMessage(`${row.display_name}: ${action} saved.`);
      router.refresh();
    });
  }

  function hide(row: WrapListRow) {
    const reason = window.prompt(
      `Why is ${row.display_name}'s wrap being hidden? This is shown to admins.`,
      "Hidden by an administrator",
    );
    if (reason === null) return;
    run("hide", row, reason.trim());
  }

  function runBulk(action: "publish" | "unpublish") {
    if (selected.size === 0) return;
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await bulkSetWrapListingAction({
        wrapIds: Array.from(selected),
        action,
      });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setSelected(new Set());
      setMessage(
        `${result.data.updated} updated${
          result.data.skipped > 0
            ? `, ${result.data.skipped} skipped (no consent)`
            : ""
        }.`,
      );
      router.refresh();
    });
  }

  if (rows.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-outline-variant bg-surface-container-low p-6 text-[12.5px] text-on-surface-variant">
        No wraps match these filters yet.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-outline-variant bg-surface-container-low px-3 py-2">
        <span className="text-[11.5px] text-on-surface-variant">
          {selected.size} selected
        </span>
        <Button
          size="sm"
          onClick={() => runBulk("publish")}
          disabled={pending || selected.size === 0}
        >
          <Eye className="size-3.5" aria-hidden />
          Publish selected
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => runBulk("unpublish")}
          disabled={pending || selected.size === 0}
        >
          <EyeOff className="size-3.5" aria-hidden />
          Unpublish selected
        </Button>
      </div>

      {error ? (
        <p role="alert" className="text-[12px] font-medium text-on-error-container">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-[12px] font-medium text-primary">{message}</p>
      ) : null}

      <DataTable
        head={[
          "",
          "Participant",
          "Level",
          "Consent",
          "Status",
          "Generated",
          "Actions",
        ]}
      >
        {rows.map((row) => (
          <tr key={row.id} className={cn(row.flagged && "bg-gold/10")}>
            <td className={tdClass}>
              <input
                type="checkbox"
                aria-label={`Select ${row.display_name}`}
                checked={selected.has(row.id)}
                onChange={() => toggle(row.id)}
                className="size-4 rounded border-outline text-primary"
              />
            </td>
            <td className={tdClass}>
              <Link
                href={`/admin/wraps/${row.id}`}
                className="font-medium text-on-surface hover:text-primary"
              >
                {row.display_name}
              </Link>
              <p className="text-[11px] text-on-surface-variant">
                {row.participant_name}
                {row.alias ? ` · alias “${row.alias}”` : ""}
              </p>
              {row.flagged ? (
                <p className="mt-1 inline-flex items-center gap-1 text-[10.5px] text-[#7a5a12]">
                  <Flag className="size-3" aria-hidden />
                  {row.flag_reason}
                </p>
              ) : null}
            </td>
            <td className={tdClass}>{row.level_label ?? "—"}</td>
            <td className={tdClass}>
              {row.has_consent ? (
                <span className="inline-flex items-center gap-1 text-[11.5px] text-primary">
                  <Check className="size-3.5" aria-hidden />
                  Given
                </span>
              ) : (
                <span className="text-[11.5px]">Not given</span>
              )}
            </td>
            <td className={tdClass}>
              <Badge tone={statusTone(row.status)}>
                {statusLabel(row.status)}
              </Badge>
              {row.has_photos ? (
                <p className="mt-1 text-[10.5px] text-on-surface-variant">
                  With photos
                </p>
              ) : null}
            </td>
            <td className={tdClass}>
              <span className="tabular-nums">{formatDay(row.created_at)}</span>
            </td>
            <td className={tdClass}>
              <div className="flex flex-wrap gap-1.5">
                <Link
                  href={`/admin/wraps/${row.id}`}
                  className="inline-flex h-8 items-center rounded-md border border-outline-variant px-2.5 text-[12px] font-medium text-on-surface hover:border-primary hover:text-primary"
                >
                  Open wrap
                </Link>
                {row.status === "published" && row.has_consent ? (
                  <CopyLinkButton path={`/wrapped/${row.id}`} label="Copy link" />
                ) : null}
                {row.listing_status !== "published" ? (
                  <Button
                    size="sm"
                    onClick={() => run("publish", row)}
                    disabled={pending || !row.has_consent}
                    title={
                      row.has_consent
                        ? undefined
                        : "Participant consent is required before publishing"
                    }
                  >
                    Publish
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => run("unpublish", row)}
                    disabled={pending}
                  >
                    Unpublish
                  </Button>
                )}
                {row.listing_status !== "hidden" ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => hide(row)}
                    disabled={pending}
                  >
                    Hide
                  </Button>
                ) : null}
              </div>
            </td>
          </tr>
        ))}
      </DataTable>

      <button
        type="button"
        onClick={toggleAll}
        className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-on-surface-variant hover:text-primary"
      >
        {selected.size === rows.length ? "Clear selection" : "Select all"}
      </button>
    </div>
  );
}
