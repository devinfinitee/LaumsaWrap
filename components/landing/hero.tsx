import Image from "next/image";
import { ArrowRight, Sparkles } from "lucide-react";
import type { CampaignSettings } from "@/types";
import { formatCampaignDate, resolveQuestionnaire } from "@/lib/settings";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/layout";
import { SITE_CONFIG } from "@/lib/site-config";

export function Hero({ settings }: { settings: CampaignSettings }) {
  const phase = resolveQuestionnaire(settings);
  const open = phase.state === "open";
  const closes = settings.questionnaire_closes_at
    ? formatCampaignDate(settings.questionnaire_closes_at)
    : null;

  const status = open
    ? closes
      ? `Nominations open · closes ${closes}`
      : "Nominations open now"
    : phase.label;

  return (
    <section className="border-b border-outline-variant bg-warm-cream">
      <Container className="flex flex-col gap-8 py-10 sm:py-14">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span
            role="status"
            className="inline-flex items-center gap-2 rounded-full bg-secondary-container px-3 py-1 text-on-secondary-container"
          >
            <span
              aria-hidden
              className="size-1.5 rounded-full bg-primary"
            />
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.08em]">
              {status}
            </span>
          </span>
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-on-surface-variant">
            {settings.social_director}
          </span>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <div className="mb-5 flex items-center gap-3">
              <Image
                src={SITE_CONFIG.brand.logo}
                alt={SITE_CONFIG.brand.logoAlt}
                width={52}
                height={52}
                priority
                className="size-13 rounded-full object-cover ring-1 ring-black/5"
              />
              <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-on-surface-variant">
                {SITE_CONFIG.association} · Student life
              </span>
            </div>
            <h1 className="font-display text-[clamp(2.25rem,6vw,3.6rem)] font-bold leading-[1.02] tracking-[-0.02em] text-deep-espresso">
              Celebrate the people who carried you through{" "}
              {settings.campaign_year}.
            </h1>
            <p className="mt-4 max-w-prose text-[15px] leading-[1.65] text-on-surface-variant">
              Lectures, exams, and clinical postings go by fast. Take three
              minutes to thank the classmates who made this year worth
              remembering, and unlock your personal Wrapped cards.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <ButtonLink
                href={open ? "/participate" : "/wrapped"}
                size="lg"
                className="w-full sm:w-auto"
              >
                <Sparkles className="size-4" aria-hidden />
                {open ? "Create my Friendship Wrapped" : "Open my Wrapped"}
              </ButtonLink>
              <ButtonLink
                href="/awards"
                variant="secondary"
                size="lg"
                className="w-full sm:w-auto"
              >
                Explore the awards
                <ArrowRight className="size-4" aria-hidden />
              </ButtonLink>
            </div>
          </div>

          <figure className="overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest">
            <div className="relative aspect-[4/3]">
              <Image
                src="/images/hero-campus-friends.jpg"
                alt="Medical students sitting together on a sunlit campus bench in autumn"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="object-cover"
              />
            </div>
          </figure>
        </div>
      </Container>
    </section>
  );
}
