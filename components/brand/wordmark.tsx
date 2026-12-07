import Link from "next/link";
import { SITE_CONFIG } from "@/lib/site-config";
import { cn } from "@/lib/utils/text";

export function Wordmark({
  associationName,
  year,
  tone = "dark",
  className,
}: {
  associationName: string;
  year: number;
  tone?: "dark" | "light";
  className?: string;
}) {
  return (
    <Link
      href="/"
      aria-label={`Friendship Wrapped ${year} home`}
      className={cn("group inline-flex items-center gap-2.5", className)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={SITE_CONFIG.brand.logo}
        alt=""
        aria-hidden
        width={36}
        height={36}
        className="size-9 shrink-0 rounded-full object-cover ring-1 ring-black/5 transition-transform duration-300 group-hover:-rotate-6"
      />
      <span className="min-w-0 leading-[1.05]">
        <span
          className={cn(
            "block whitespace-nowrap font-display text-[15px] font-semibold leading-none tracking-tight max-[359px]:text-[13px]",
            tone === "light" ? "text-warm-cream" : "text-deep-espresso",
          )}
        >
          Friendship Wrapped
        </span>
        <span
          className={cn(
            "mt-1 block whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.16em]",
            tone === "light"
              ? "text-warm-cream/60"
              : "text-on-surface-variant",
          )}
        >
          {associationName} · {year}
        </span>
      </span>
    </Link>
  );
}
