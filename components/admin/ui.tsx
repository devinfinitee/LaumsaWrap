import type { ReactNode } from "react";
import { cn } from "@/lib/utils/text";

export function AdminPageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-outline-variant pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? <p className="eyebrow text-primary">{eyebrow}</p> : null}
        <h1 className="mt-1 font-display text-[clamp(1.6rem,3.4vw,2.2rem)] font-semibold leading-tight tracking-[-0.02em]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-[12.5px] leading-relaxed text-on-surface-variant">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}

export function Panel({
  title,
  description,
  children,
  actions,
  className,
  padded = true,
}: {
  title?: string;
  description?: string;
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest",
        className,
      )}
    >
      {title || actions ? (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-outline-variant px-5 py-3.5">
          <div>
            {title ? (
              <h2 className="font-display text-[17px] font-semibold">
                {title}
              </h2>
            ) : null}
            {description ? (
              <p className="mt-0.5 text-[11.5px] leading-relaxed text-on-surface-variant">
                {description}
              </p>
            ) : null}
          </div>
          {actions ? <div className="flex gap-2">{actions}</div> : null}
        </div>
      ) : null}
      <div className={padded ? "p-5" : undefined}>{children}</div>
    </section>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone = "plain",
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "plain" | "attention" | "good";
  icon?: ReactNode;
}) {
  const tones = {
    plain: "bg-surface-container-lowest border-outline-variant",
    attention: "bg-gold/15 border-gold/40",
    good: "bg-[#4f6b52]/8 border-[#4f6b52]/25",
  };
  return (
    <div
      className={cn(
        "flex h-full flex-col justify-between gap-3 rounded-lg border p-4",
        tones[tone],
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-on-surface-variant">
          {label}
        </p>
        {icon ? (
          <span className="text-primary" aria-hidden>
            {icon}
          </span>
        ) : null}
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-display text-[28px] font-semibold leading-none tabular-nums">
          {value}
        </p>
        {hint ? (
          <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-on-surface-variant">
            {hint}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export const thClass =
  "px-4 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-on-surface-variant";

export const tdClass =
  "px-4 py-3 align-top text-[12.5px] text-on-surface-variant";

export function DataTable({
  head,
  children,
  empty,
}: {
  head: string[];
  children: ReactNode;
  empty?: boolean;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse">
        <thead className="border-b border-outline-variant bg-surface-container-low">
          <tr>
            {head.map((cell) => (
              <th key={cell} scope="col" className={thClass}>
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant">
          {empty ? (
            <tr>
              <td
                colSpan={head.length}
                className="px-4 py-10 text-center text-[12.5px] text-on-surface-variant"
              >
                Nothing here yet.
              </td>
            </tr>
          ) : (
            children
          )}
        </tbody>
      </table>
    </div>
  );
}
