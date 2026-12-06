import type { Metadata } from "next";
import { ArrowRight, MessageSquareHeart } from "lucide-react";
import { AppreciationWall } from "@/components/appreciation/appreciation-wall";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/layout";
import { Notice } from "@/components/ui/notice";
import {
  getCampaignData,
  getPublicAppreciations,
} from "@/lib/data/campaign";

export const metadata: Metadata = {
  title: "Appreciation wall",
  description:
    "Messages from LAUMSA students about the friends who made the year lighter.",
};

export default async function AppreciationPage() {
  const [{ settings }, messages] = await Promise.all([
    getCampaignData(),
    getPublicAppreciations(),
  ]);

  const paused = !settings.appreciation_public_enabled;

  return (
    <div className="pb-16 sm:pb-24">
      <Container className="max-w-3xl pt-8 sm:pt-12">
        <section className="flex flex-col gap-4 rounded-xl border border-outline-variant bg-warm-cream p-5 sm:p-6">
          <div>
            <p className="eyebrow text-primary">The wall</p>
            <h1 className="mt-3 font-display text-[clamp(1.9rem,5vw,2.8rem)] font-semibold leading-[1.05] tracking-[-0.02em] text-deep-espresso">
              Notes that made someone&rsquo;s year.
            </h1>
            <p className="mt-3 max-w-lg text-[13.5px] leading-relaxed text-on-surface-variant">
              Every message here was written by a student and approved by a
              moderator. Nothing is published without the sender&rsquo;s explicit
              consent.
            </p>
          </div>

          <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center">
            <ButtonLink href="/appreciation/submit" className="w-full sm:w-auto">
              <MessageSquareHeart className="size-4" aria-hidden />
              Write an appreciation
            </ButtonLink>
            <p className="text-[11.5px] text-on-surface-variant">
              Private or public. You choose.
            </p>
          </div>
        </section>

        {paused ? (
          <Notice tone="warning" title="The wall is paused" className="mt-6">
            Public messages are turned off right now. Your message can still be
            sent privately.
          </Notice>
        ) : null}

        <div className="mt-8">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <h2 className="eyebrow text-on-surface-variant">
              {messages.length}{" "}
              {messages.length === 1 ? "message" : "messages"} on the wall
            </h2>
            <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-on-surface-variant">
              Most recent first · names shown with permission
            </p>
          </div>
          <AppreciationWall messages={messages} />
        </div>

        <div className="grain mt-10 rounded-xl bg-deep-espresso p-6 text-warm-cream sm:flex sm:items-center sm:justify-between sm:gap-8 sm:p-8">
          <div>
            <h2 className="font-display text-[22px] font-semibold leading-tight">
              Still have something to say?
            </h2>
            <p className="mt-2 max-w-md text-[13px] leading-relaxed text-dusty-rose">
              It does not need to be long. It needs to be true.
            </p>
          </div>
          <ButtonLink
            href="/appreciation/submit"
            variant="gold"
            className="mt-5 shrink-0 sm:mt-0"
          >
            Write it now
            <ArrowRight className="size-4" aria-hidden />
          </ButtonLink>
        </div>
      </Container>
    </div>
  );
}
