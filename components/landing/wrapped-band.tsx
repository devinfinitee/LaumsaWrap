import Image from "next/image";
import { Container } from "@/components/ui/layout";
import type { CampaignSettings } from "@/types";

const SUPPORT_SLIDE_KEYS = ["cover", "photos", "appreciation", "closing"];

export function WrappedBand({
  settings,
  categoryCount,
}: {
  settings: CampaignSettings;
  categoryCount: number;
}) {
  const slides =
    settings.wrapped_slides.filter((key) =>
      SUPPORT_SLIDE_KEYS.includes(key),
    ).length + categoryCount;

  return (
    <section className="grain overflow-hidden bg-deep-espresso py-12 text-warm-cream sm:py-16">
      <Container className="relative z-10 flex flex-col gap-6">
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-gold">
            Your story deck
          </span>
          <span className="font-mono text-[11px] tabular-nums uppercase tracking-[0.14em] text-dusty-rose">
            Up to {slides} {slides === 1 ? "slide" : "slides"}
          </span>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_0.9fr] lg:items-center">
          <div>
            <h2 className="font-display text-[clamp(1.75rem,4vw,2.6rem)] font-semibold leading-[1.08] tracking-[-0.02em]">
              Keepsake cards made from your year.
            </h2>
            <p className="mt-4 max-w-prose text-[14px] leading-relaxed text-dusty-rose">
              Every participant receives a private, token-protected set of story
              cards built from every award category they filled in, plus their
              photos and an appreciation message.
            </p>
          </div>

          <figure className="overflow-hidden rounded-xl border border-cream/20">
            <div className="relative aspect-[16/9]">
              <Image
                src="/images/wrapped-story-cards-preview.jpg"
                alt="Printed Friendship Wrapped keepsake story cards laid out on a wooden desk"
                fill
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
