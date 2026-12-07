"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, Sparkles, X } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/layout";
import { Wordmark } from "@/components/brand/wordmark";
import { cn } from "@/lib/utils/text";

const NAV = [
  { href: "/awards", label: "Awards" },
  { href: "/appreciation", label: "Appreciation wall" },
  { href: "/wraps", label: "Gallery" },
  { href: "/announcements", label: "Announcements" },
  { href: "/wrapped", label: "My Wrapped" },
];

export function SiteHeader({
  associationName,
  year,
}: {
  associationName: string;
  year: number;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-50 border-b border-outline-variant bg-surface/95 backdrop-blur-md">
      <Container className="flex h-16 items-center justify-between gap-4">
        <Wordmark associationName={associationName} year={year} />

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full px-3.5 py-2 text-[13px] transition-colors duration-[120ms]",
                  active
                    ? "bg-surface-container-high font-medium text-on-surface"
                    : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden sm:block">
            <ButtonLink href="/participate" size="sm">
              <Sparkles className="size-3.5" aria-hidden />
              Create mine
            </ButtonLink>
          </div>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            className="grid size-10 place-items-center rounded-full border border-outline-variant bg-surface text-on-surface transition-colors hover:bg-surface-container md:hidden"
          >
            {open ? (
              <X className="size-5" aria-hidden />
            ) : (
              <Menu className="size-5" aria-hidden />
            )}
          </button>
        </div>
      </Container>

      {open ? (
        <div
          id="mobile-nav"
          className="border-t border-outline-variant bg-surface md:hidden"
        >
          <Container className="flex flex-col gap-1 py-4">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-md px-3 py-2.5 text-[14px] text-on-surface hover:bg-surface-container"
              >
                {item.label}
              </Link>
            ))}
            <ButtonLink
              href="/participate"
              className="mt-3 w-full"
              size="md"
            >
              <Sparkles className="size-4" aria-hidden />
              Create my Friendship Wrapped
            </ButtonLink>
          </Container>
        </div>
      ) : null}
    </header>
  );
}
