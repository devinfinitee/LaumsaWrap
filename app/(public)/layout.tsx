import type { ReactNode } from "react";
import { isMongoConfigured } from "@/lib/env";
import { getCampaignSettings } from "@/lib/data/campaign";
import { PreviewBanner } from "@/components/layout/preview-banner";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

export const revalidate = 30;

export default async function PublicLayout({
  children,
}: {
  children: ReactNode;
}) {
  const settings = await getCampaignSettings();

  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-[60] focus:rounded-full focus:bg-espresso focus:px-4 focus:py-2 focus:text-sm focus:text-cream"
      >
        Skip to content
      </a>
      {!isMongoConfigured ? <PreviewBanner /> : null}
      <SiteHeader
        associationName={settings.association_name}
        year={settings.campaign_year}
      />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter settings={settings} />
    </div>
  );
}
