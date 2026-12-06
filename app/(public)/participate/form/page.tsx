import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { QuestionnaireForm } from "@/components/questionnaire/questionnaire-form";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/layout";
import { Notice } from "@/components/ui/notice";
import { getCampaignData } from "@/lib/data/campaign";
import { isMongoConfigured, env } from "@/lib/env";
import { resolveQuestionnaire } from "@/lib/settings";

export const metadata: Metadata = {
  title: "The questionnaire",
  description:
    "Nominate the friends who made your year across twelve awards.",
  robots: { index: false, follow: false },
};

export default async function QuestionnairePage() {
  const { settings, categories, levels } = await getCampaignData();
  const phase = resolveQuestionnaire(settings);
  const submissionsEnabled = isMongoConfigured;

  if (phase.state !== "open") {
    return (
      <Container className="max-w-2xl py-16 sm:py-24">
        <p className="eyebrow text-primary">The questionnaire</p>
        <h1 className="mt-4 font-display text-[clamp(2rem,5vw,2.8rem)] font-semibold leading-tight text-deep-espresso">
          {phase.state === "scheduled"
            ? "Not open just yet."
            : "Nominations are closed."}
        </h1>
        <p className="mt-4 text-[14px] leading-relaxed text-on-surface-variant">
          {phase.detail}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/awards">Explore the awards</ButtonLink>
          <ButtonLink href="/appreciation" variant="secondary">
            Read the wall
          </ButtonLink>
        </div>
        <Link
          href="/participate"
          className="mt-8 inline-flex items-center gap-1.5 text-[13px] text-on-surface-variant hover:text-on-surface"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Back to the intro
        </Link>
      </Container>
    );
  }

  if (categories.length === 0 || levels.length === 0) {
    return (
      <Container className="max-w-2xl py-16 sm:py-24">
        <Notice tone="warning" title="The campaign is being set up">
          Awards and academic levels have not been published yet. Please check
          back shortly, or speak to the Social Director.
        </Notice>
      </Container>
    );
  }

  return (
    <div className="pb-20">
      <Container className="max-w-xl pt-8 sm:pt-12">
        <Link
          href="/participate"
          className="inline-flex items-center gap-1.5 text-[12px] text-on-surface-variant hover:text-on-surface"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          Back
        </Link>

        <div className="mt-5">
          <p className="eyebrow text-primary">
            {settings.association_name} Â· {settings.campaign_year}
          </p>
          <h1 className="mt-3 font-display text-[clamp(2rem,5vw,2.7rem)] font-semibold leading-[1.05] tracking-[-0.02em] text-deep-espresso">
            Who made your year?
          </h1>
          <p className="mt-3 max-w-lg text-[13.5px] leading-relaxed text-on-surface-variant">
            Your answers are private, and you can leave any category blank.
          </p>
        </div>

        <div className="mt-8">
          <QuestionnaireForm
            categories={categories}
            levels={levels}
            settings={settings}
            siteKey={env.turnstileSiteKey}
            submissionsEnabled={submissionsEnabled}
          />
        </div>
      </Container>
    </div>
  );
}
