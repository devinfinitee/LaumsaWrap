import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Eye, LockKeyhole, ShieldCheck } from "lucide-react";
import { AppreciationForm } from "@/components/appreciation/appreciation-form";
import { Container } from "@/components/ui/layout";
import { getCampaignData } from "@/lib/data/campaign";
import { env, isMongoConfigured } from "@/lib/env";

export const metadata: Metadata = {
  title: "Write an appreciation",
  description:
    "Send a private or public message to someone who made your year easier.",
  robots: { index: false, follow: false },
};

export default async function AppreciationSubmitPage() {
  const { settings } = await getCampaignData();

  return (
    <div className="pb-20">
      <Container className="max-w-xl pt-8 sm:pt-12">
        <Link
          href="/appreciation"
          className="inline-flex items-center gap-1.5 text-[12px] text-on-surface-variant hover:text-on-surface"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          Back to the wall
        </Link>

        <p className="eyebrow mt-5 text-primary">Appreciation</p>
        <h1 className="mt-3 font-display text-[clamp(1.9rem,5vw,2.7rem)] font-semibold leading-[1.04] tracking-[-0.02em] text-deep-espresso">
          Say the thing.
        </h1>
        <p className="mt-3 max-w-lg text-[13.5px] leading-relaxed text-on-surface-variant">
          One message, to one person, about something specific. You can send it
          quietly, or let it sit on the wall for everyone.
        </p>

        <div className="mt-6 grid gap-2 sm:grid-cols-3">
          {[
            {
              icon: LockKeyhole,
              text: "Private stays private",
            },
            {
              icon: Eye,
              text: "Public is moderated first",
            },
            {
              icon: ShieldCheck,
              text: "Consent is recorded",
            },
          ].map((item) => (
            <p
              key={item.text}
              className="flex items-center gap-2 rounded-md bg-warm-cream px-3 py-2 text-[11.5px] text-on-surface-variant"
            >
              <item.icon
                className="size-3.5 shrink-0 text-primary"
                aria-hidden
              />
              {item.text}
            </p>
          ))}
        </div>

        <div className="mt-8">
          <AppreciationForm
            settings={settings}
            siteKey={env.turnstileSiteKey}
            enabled={isMongoConfigured}
          />
        </div>

        <p className="mt-8 text-[11.5px] leading-relaxed text-on-surface-variant">
          Messages that name someone negatively, contain private information, or
          are not about the campaign will not be published. Read the{" "}
          <Link href="/privacy" className="underline underline-offset-2">
            privacy note
          </Link>{" "}
          for how messages are stored and removed.
        </p>
      </Container>
    </div>
  );
}
