import { ArrowRight } from "lucide-react";
import type { CampaignSettings } from "@/types";
import {
  formatCampaignDate,
  resolveQuestionnaire,
  resolveResults,
  resolveVoting,
} from "@/lib/settings";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/layout";

export function DeadlineStrip({ settings }: { settings: CampaignSettings }) {
  const questionnaire = resolveQuestionnaire(settings);
  const voting = resolveVoting(settings);
  const results = resolveResults(settings);

  const items = [
    {
      label: "Nominations",
      phase: questionnaire,
      date: settings.questionnaire_closes_at
        ? formatCampaignDate(settings.questionnaire_closes_at)
        : null,
    },
    {
      label: "Public voting",
      phase: voting,
      date: settings.voting_closes_at
        ? formatCampaignDate(settings.voting_closes_at)
        : null,
    },
    {
      label: "Results",
      phase: results,
      date: settings.results_revealed_at
        ? formatCampaignDate(settings.results_revealed_at)
        : null,
    },
  ];

  const range = (() => {
    const open = settings.questionnaire_opens_at
      ? formatCampaignDate(settings.questionnaire_opens_at)
      : null;
    const close = settings.questionnaire_closes_at
      ? formatCampaignDate(settings.questionnaire_closes_at)
      : null;
    if (open && close) return `${open} — ${close}`;
    if (close) return `Closes ${close}`;
    return "Dates to be announced";
  })();

  return (
    <section id="announcements" className="py-12 sm:py-16">
      <Container className="flex flex-col gap-6">
        <h2 className="font-display text-[clamp(1.75rem,4vw,2.5rem)] font-semibold leading-[1.08] tracking-[-0.02em] text-on-surface">
          Campaign timeline &amp; updates
        </h2>

        <article className="grain flex flex-col gap-5 rounded-xl bg-deep-espresso p-6 text-warm-cream sm:p-8">
          <header className="flex flex-col gap-1">
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-gold">
              {range}
            </span>
            <h3 className="font-display text-[22px] font-semibold leading-tight">
              {questionnaire.label}
            </h3>
            <p className="text-[13.5px] leading-relaxed text-dusty-rose">
              {questionnaire.detail}
            </p>
          </header>

          <div className="grid gap-4 border-y border-cream/10 py-5 sm:grid-cols-3">
            {items.map((item) => (
              <div key={item.label}>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-cream/45">
                  {item.label}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <span
                    aria-hidden
                    className={`size-1.5 rounded-full ${
                      item.phase.state === "open"
                        ? "bg-gold"
                        : item.phase.state === "scheduled"
                          ? "bg-rose"
                          : "bg-cream/30"
                    }`}
                  />
                  <p className="text-[13px] font-medium">{item.phase.label}</p>
                </div>
                <p className="mt-1 text-[11.5px] leading-relaxed text-cream/55">
                  {item.date ?? item.phase.detail}
                </p>
              </div>
            ))}
          </div>

          <footer>
            <ButtonLink
              href={questionnaire.state === "open" ? "/participate" : "/wrapped"}
              variant="gold"
            >
              {questionnaire.state === "open"
                ? "Create my Friendship Wrapped"
                : "Open my Wrapped"}
              <ArrowRight className="size-4" aria-hidden />
            </ButtonLink>
          </footer>
        </article>
      </Container>
    </section>
  );
}
