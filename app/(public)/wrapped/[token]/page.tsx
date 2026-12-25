import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, ShieldAlert } from "lucide-react";
import { WrappedDeck } from "@/components/wrapped/wrapped-deck";
import { PublishConsentToggle } from "@/components/wrapped/publish-consent-toggle";
import { Container } from "@/components/ui/layout";
import { Notice } from "@/components/ui/notice";
import { getWrappedView } from "@/lib/data/campaign";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your Friendship Wrapped",
  description: "Your private Friendship Wrapped cards.",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export default async function WrappedPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const view = await getWrappedView(token);

  if (!view) notFound();

  return (
    <div className="pb-16 sm:pb-24">
      <Container className="max-w-xl pt-8 sm:pt-12">
        <p className="eyebrow text-primary">
          Friendship Wrapped {view.year}
        </p>
        <h1 className="mt-3 font-display text-[clamp(1.9rem,5vw,2.7rem)] font-semibold leading-[1.04] tracking-[-0.02em] text-deep-espresso">
          {view.participantName.split(" ")[0]}&rsquo;s year, in people.
        </h1>
        <p className="mt-3 max-w-lg text-[13.5px] leading-relaxed text-on-surface-variant">
          Built from your own answers. Swipe through the cards, then save the
          ones you want to keep or send.
        </p>

        <div className="mt-7">
          <WrappedDeck
            slides={view.slides}
            participantName={view.participantName}
            year={view.year}
            association={view.association}
            socialDirector={view.socialDirector}
            participantShare={
              view.canManageConsent
                ? {
                    token,
                    path: `/wrapped/${encodeURIComponent(token)}`,
                  }
                : undefined
            }
          />
        </div>

        {view.canManageConsent ? (
          <div className="mt-6">
            <PublishConsentToggle
              token={token}
              initialConsented={view.publishConsent}
              initialPublished={view.published}
            />
          </div>
        ) : view.adminOnly ? (
          <Notice tone="warning" className="mt-6">
            Admin preview. This card is not published or has no publication
            consent, so this link only opens for signed-in admins.
          </Notice>
        ) : null}

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          <Link
            href="/appreciation/submit"
            className="group rounded-lg border border-outline-variant bg-surface-container-lowest p-5 transition-colors hover:bg-surface-container-low"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[17px] font-semibold">
                Pass it on
              </h2>
              <ArrowUpRight
                className="size-4 text-on-surface-variant group-hover:text-primary"
                aria-hidden
              />
            </div>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-on-surface-variant">
              Write an appreciation for someone who made your year easier. You
              can send it privately.
            </p>
          </Link>

          <Link
            href="/awards"
            className="group rounded-lg border border-outline-variant bg-surface-container-lowest p-5 transition-colors hover:bg-surface-container-low"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[17px] font-semibold">
                See the awards
              </h2>
              <ArrowUpRight
                className="size-4 text-on-surface-variant group-hover:text-primary"
                aria-hidden
              />
            </div>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-on-surface-variant">
              Read the categories and, when voting opens, use this same link to
              cast your vote.
            </p>
          </Link>
        </div>

        <div className="mt-5 flex gap-2.5 rounded-lg border border-outline-variant bg-surface-container-low p-4">
          <ShieldAlert
            className="mt-0.5 size-4 shrink-0 text-primary"
            aria-hidden
          />
          <p className="text-[11.5px] leading-relaxed text-on-surface-variant">
            This page is private and will not appear in search results. Anyone
            holding this link can open your cards, so only send it to people you
            choose. The link never shows your matric number or email. Opened{" "}
            {view.viewCount} {view.viewCount === 1 ? "time" : "times"}.
          </p>
        </div>

        <Notice tone="info" className="mt-4">
          Lost this page? You can return through{" "}
          <Link
            href="/wrapped"
            className="font-medium underline underline-offset-2"
          >
            Find my Wrapped
          </Link>{" "}
          as long as you still have the link.
        </Notice>
      </Container>
    </div>
  );
}
