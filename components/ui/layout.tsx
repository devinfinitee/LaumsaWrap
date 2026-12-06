import type { ReactNode } from "react";
import { cn } from "@/lib/utils/text";

export function Container({
  children,
  className,
  narrow = false,
}: {
  children: ReactNode;
  className?: string;
  narrow?: boolean;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full px-5 sm:px-8",
        narrow ? "max-w-2xl" : "max-w-5xl",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Eyebrow({
  children,
  className,
  tone = "burgundy",
}: {
  children: ReactNode;
  className?: string;
  tone?: "burgundy" | "cream" | "gold";
}) {
  const tones = {
    burgundy: "text-primary",
    cream: "text-warm-cream/70",
    gold: "text-gold",
  };
  return <p className={cn("eyebrow", tones[tone], className)}>{children}</p>;
}

export function SectionTitle({
  children,
  className,
  as: Tag = "h2",
}: {
  children: ReactNode;
  className?: string;
  as?: "h1" | "h2" | "h3";
}) {
  return (
    <Tag
      className={cn(
        "text-[clamp(1.75rem,4vw,2.8rem)] font-semibold leading-[1.06] tracking-[-0.02em] text-deep-espresso",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export function Hairline({ className }: { className?: string }) {
  return (
    <div
      role="presentation"
      className={cn("h-px w-full bg-outline-variant", className)}
    />
  );
}
