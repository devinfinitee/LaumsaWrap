import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  MessageSquareHeart,
  ShieldAlert,
} from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { CopyLink } from "@/components/ui/copy-link";
import { Container } from "@/components/ui/layout";
import { Notice } from "@/components/ui/notice";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  title: "Entry received",
  robots: { index: false, follow: false },
};

export default async function SuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const params = await searchParams;
  const raw = params.token;
  const token = typeof raw === "string" ? raw : "";
  const validToken = /^[A-Za-z0-9_-]{20,}$/.test(token);
  const link = validToken
    ? `${env.siteUrl.replace(/\/$/, "")}/wrapped/${token}`
    : null;

  return (
    <Container className="max-w-xl py-12 sm:py-16">
      <section className="grain flex flex-col gap-5 rounded-xl bg-deep-espresso p-6 text-warm-cream">
        <header className="flex flex-col gap-2">
          <span className="inline-flex size-11 items-center justify-center rounded-full bg-burgundy text-warm-cream">
            <Check className="size-5" aria-hidden />
          </span>
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-gold">
            Submission confirmed
          </span>
          <h1 className="font-display text-[clamp(1.9rem,5vw,2.7rem)] font-semibold leading-[1.05]">
            You&rsquo;re in.
          </h1>
        </header>
        <p className="text-[13.5px] leading-relaxed text-dusty-rose">
          Your nominations are saved. That is one more person who will hear they
          mattered this year.
        </p>
      </section>

      {link ? (
        <section className="mt-5 rounded-lg border border-outline-variant bg-surface-container-lowest p-5 sm:p-6">
          <h2 className="font-display text-[19px] font-semibold">
            Your personal Wrapped is ready
          </h2>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-on-surface-variant">
            This link is the only way back to your cards. Save it now. We do not
            email it.
          </p>

          <div className="mt-4">
            <CopyLink value={link} />
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href={`/wrapped/${token}`} className="sm:flex-1">
              Open my Wrapped
              <ArrowRight className="size-4" aria-hidden />
            </ButtonLink>
            <ButtonLink
              href="/appreciation/submit"
              variant="secondary"
              className="sm:flex-1"
            >
              Send an appreciation
            </ButtonLink>
          </div>

          <div className="mt-4 flex gap-2.5 rounded-md bg-gold/15 p-3">
            <ShieldAlert
              className="mt-0.5 size-4 shrink-0 text-[#6b531f]"
              aria-hidden
            />
            <p className="text-[11.5px] leading-relaxed text-[#5f4a1c]">
              Treat this link like a password. Anyone with it can open your
              cards. Do not post the link itself in a group chat.
            </p>
          </div>
        </section>
      ) : (
        <Notice tone="info" className="mt-5">
          Your entry has been recorded. The personal link is shown at the end of
          the questionnaire. If you closed the page, use the{" "}
          <Link href="/wrapped" className="font-medium underline">
            link recovery page
          </Link>{" "}
          to paste it again.
        </Notice>
      )}

      <div className="mt-8 grid gap-2 sm:grid-cols-3">
        {[
          {
            href: "/appreciation/submit",
            title: "Say it directly",
            body: "Send a private or public appreciation.",
          },
          {
            href: "/awards",
            title: "See the awards",
            body: "Read the categories and the shortlist.",
          },
          {
            href: "/announcements",
            title: "Watch the desk",
            body: "Deadlines and the reveal are posted here.",
          },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group rounded-lg border border-outline-variant bg-surface-container-lowest p-4 transition-colors hover:bg-surface-container-low"
          >
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-medium">{item.title}</p>
              <ArrowUpRight
                className="size-3.5 text-on-surface-variant group-hover:text-primary"
                aria-hidden
              />
            </div>
            <p className="mt-1 text-[11.5px] leading-relaxed text-on-surface-variant">
              {item.body}
            </p>
          </Link>
        ))}
      </div>

      <p className="mt-8 flex items-center gap-2 text-[11.5px] text-on-surface-variant">
        <MessageSquareHeart className="size-4" aria-hidden />
        Names and messages belong to the people who shared them.
      </p>
    </Container>
  );
}
