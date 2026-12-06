import type { ReactNode } from "react";
import { cn } from "@/lib/utils/text";

type Tone =
  | "neutral"
  | "burgundy"
  | "gold"
  | "rose"
  | "outline"
  | "success"
  | "warning"
  | "danger";

const tones: Record<Tone, string> = {
  neutral: "bg-surface-container text-on-surface-variant",
  burgundy: "bg-primary text-on-primary",
  gold: "bg-gold/25 text-[#6b531f]",
  rose: "bg-secondary-container text-on-secondary-container",
  outline: "border border-outline-variant text-on-surface-variant",
  success: "bg-[#4f6b52]/12 text-[#3c5340]",
  warning: "bg-gold/25 text-[#6b531f]",
  danger: "bg-error-container text-on-error-container",
};

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium leading-none tracking-wide",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { tone: Tone; label: string }> = {
    submitted: { tone: "success", label: "Submitted" },
    draft: { tone: "neutral", label: "Draft" },
    flagged: { tone: "warning", label: "Flagged" },
    withdrawn: { tone: "danger", label: "Withdrawn" },
    pending: { tone: "warning", label: "Pending" },
    approved: { tone: "success", label: "Approved" },
    rejected: { tone: "danger", label: "Rejected" },
    removed: { tone: "danger", label: "Removed" },
    valid: { tone: "success", label: "Valid" },
    invalid: { tone: "danger", label: "Invalid" },
    nominated: { tone: "neutral", label: "Nominated" },
    shortlisted: { tone: "success", label: "Shortlisted" },
    disqualified: { tone: "danger", label: "Disqualified" },
    private: { tone: "neutral", label: "Private" },
    public: { tone: "gold", label: "Public" },
  };
  const entry = map[status] ?? { tone: "neutral" as Tone, label: status };
  return <Badge tone={entry.tone}>{entry.label}</Badge>;
}
