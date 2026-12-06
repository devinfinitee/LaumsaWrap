import type { ReactNode } from "react";
import { cn } from "@/lib/utils/text";

type Tone = "info" | "warning" | "error" | "success";

const tones: Record<Tone, string> = {
  info: "border-outline-variant bg-surface-container-low text-on-surface-variant",
  warning: "border-gold/50 bg-warm-cream text-[#5f4a1c]",
  error: "border-error/20 bg-error-container text-on-error-container",
  success: "border-[#4f6b52]/25 bg-[#4f6b52]/10 text-[#3c5340]",
};

export function Notice({
  tone = "info",
  title,
  children,
  className,
  role,
}: {
  tone?: Tone;
  title?: string;
  children: ReactNode;
  className?: string;
  role?: "alert" | "status";
}) {
  return (
    <div
      role={role ?? (tone === "error" ? "alert" : undefined)}
      className={cn(
        "rounded-lg border px-4 py-3 text-[13px] leading-relaxed",
        tones[tone],
        className,
      )}
    >
      {title ? <p className="mb-1 font-semibold">{title}</p> : null}
      {children}
    </div>
  );
}
