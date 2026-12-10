import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { CampaignSettings } from "@/types";
import { Container } from "@/components/ui/layout";

export function PrivacyNote({ settings }: { settings: CampaignSettings }) {
  const points = [
    {
      title: "Your answers stay private",
      body: "Questionnaire responses and private nominations are visible only to campaign administrators. They are never shown on a public page.",
    },
    {
      title: "Public needs your explicit say-so",
      body: "An appreciation message is only published if you tick the consent box. Consent is recorded with a timestamp and the version of the text you agreed to.",
    },
    {
      title: "You can ask for deletion",
      body: `Data is kept for ${settings.retention_days_after_campaign} days after the campaign closes, then deleted. You can ask for earlier removal at any time.`,
    },
  ];

  return (
    <section className="bg-burgundy py-16 text-cream sm:py-20">
      <Container>
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <p className="eyebrow text-gold-soft">Privacy</p>
            <h2 className="mt-4 text-[clamp(1.9rem,4vw,3rem)] font-medium leading-[1.05]">
              Private by default.
              <br />
              <span className="italic text-gold-soft">
                Public only with your say-so.
              </span>
            </h2>
            <Link
              href="/privacy"
              className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-cream underline-offset-4 hover:underline"
            >
              Read the full privacy note
              <ArrowUpRight className="size-4" aria-hidden />
            </Link>
          </div>

          <div className="grid gap-7 sm:grid-cols-3">
            {points.map((point, index) => (
              <div key={point.title} className="border-t border-cream/20 pt-4">
                <span className="font-display text-xs text-gold-soft">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-2 font-display text-[17px] font-medium leading-snug">
                  {point.title}
                </h3>
                <p className="mt-2 text-[13px] leading-relaxed text-cream/65">
                  {point.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
