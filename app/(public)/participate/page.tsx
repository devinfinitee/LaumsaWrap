import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Clock,
  IdCard,
  LockKeyhole,
  Users,
} from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/layout";
import { Notice } from "@/components/ui/notice";
import { getCampaignData } from "@/lib/data/campaign";
import { resolveQuestionnaire } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Take part",
  description:
    "The Friendship Wrapped questionnaire takes three to five minutes and stays private.",
};

export default async function ParticipatePage() {
  const { settings } = await getCampaignData();
  const phase = resolveQuestionnaire(settings);
  const open = phase.state === "open";

  return (
    <div className="pb-16 sm:pb-24">
      <Container className="max-w-2xl pt-8 sm:pt-12">
        <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-start lg:gap-12">
          <div>
            <p className="eyebrow text-primary">Take part</p>
            <h1 className="mt-3 font-display text-[clamp(2rem,5vw,2.9rem)] font-semibold leading-[1.03] tracking-[-0.02em] text-deep-espresso">
              Three minutes about the people who made your year.
            </h1>
            <p className="mt-4 max-w-xl text-[13.5px] leading-relaxed text-on-surface-variant">
              You do not need to be funny, poetic, or online. You need names,
              and one honest sentence if you have one. The rest is handled.
            </p>

            <div className="mt-6">
              {phase.state === "open" ? (
                <ButtonLink href="/participate/form" size="lg">
                  Start the questionnaire
                  <ArrowRight className="size-4" aria-hidden />
                </ButtonLink>
              ) : phase.state === "scheduled" ? (
                <div className="space-y-3">
                  <ButtonLink href="/participate/form" size="lg" aria-disabled>
                    Opens {settings.questionnaire_opens_at ? "soon" : "later"}
                  </ButtonLink>
                  <p className="text-[12px] text-on-surface-variant">
                    {phase.detail}
                  </p>
                </div>
              ) : (
                <Notice tone="warning" title="Nominations are closed">
                  {phase.detail} You can still explore the awards and the
                  appreciation wall.
                </Notice>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11.5px] text-on-surface-variant">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-3.5" aria-hidden />
                3–5 minutes
              </span>
              <span className="inline-flex items-center gap-1.5">
                <LockKeyhole className="size-3.5" aria-hidden />
                Private by default
              </span>
              <Link
                href="/wrapped"
                className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
              >
                I already submitted
                <ArrowUpRight className="size-3.5" aria-hidden />
              </Link>
            </div>
          </div>

          <aside className="rounded-lg border border-outline-variant bg-surface-container-lowest p-5 sm:p-6">
            <h2 className="font-display text-[19px] font-semibold">
              What to have ready
            </h2>
            <ul className="mt-4 space-y-4">
              {[
                {
                  icon: IdCard,
                  title: "Your matric number",
                  body: "Used once, to make sure each student submits one entry.",
                },
                {
                  icon: Users,
                  title: "Names of the people who mattered",
                  body: "Up to twelve. You can leave any category blank, including all but one.",
                },
                {
                  icon: LockKeyhole,
                  title: "A minute to read the privacy note",
                  body: "Your answers stay private. Nothing is published without separate consent.",
                },
              ].map((item) => (
                <li key={item.title} className="flex gap-3">
                  <item.icon
                    className="mt-0.5 size-4 shrink-0 text-primary"
                    aria-hidden
                  />
                  <div>
                    <p className="text-[13px] font-medium">{item.title}</p>
                    <p className="mt-0.5 text-[12px] leading-relaxed text-on-surface-variant">
                      {item.body}
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-5 border-t border-outline-variant pt-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-on-surface-variant">
                What this is not
              </p>
              <p className="mt-2 text-[12.5px] leading-relaxed text-on-surface-variant">
                Not a public profile. Not a chat. Not a score. Just a record of
                who showed up for you this year.
              </p>
            </div>
          </aside>
        </div>

        {open ? (
          <div className="mt-10 rounded-lg border border-outline-variant bg-warm-cream p-5 sm:flex sm:items-center sm:justify-between sm:gap-6">
            <p className="text-[12.5px] leading-relaxed text-on-surface-variant">
              <span className="font-medium text-on-surface">{phase.label}.</span>{" "}
              {phase.detail}. You can stop halfway and come back on this device:
              progress is saved in this browser only, not on the server.
            </p>
            <ButtonLink
              href="/participate/form"
              variant="secondary"
              size="sm"
              className="mt-4 shrink-0 sm:mt-0"
            >
              Continue to the form
            </ButtonLink>
          </div>
        ) : null}
      </Container>
    </div>
  );
}
