import { AwardsPreview } from "@/components/landing/awards-preview";
import { DeadlineStrip } from "@/components/landing/deadline-strip";
import { Faq } from "@/components/landing/faq";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { WrappedBand } from "@/components/landing/wrapped-band";
import { getCampaignData } from "@/lib/data/campaign";

export default async function LandingPage() {
  const { settings, categories } = await getCampaignData();

  return (
    <>
      <Hero settings={settings} />
      <HowItWorks />
      <WrappedBand settings={settings} categoryCount={categories.length} />
      <AwardsPreview categories={categories} />
      <DeadlineStrip settings={settings} />
      <Faq settings={settings} />
    </>
  );
}
