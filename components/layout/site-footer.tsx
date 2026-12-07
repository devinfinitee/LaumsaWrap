import Link from "next/link";
import type { CampaignSettings } from "@/types";
import { Wordmark } from "@/components/brand/wordmark";
import { Container } from "@/components/ui/layout";
import { SITE_CONFIG } from "@/lib/site-config";

export function SiteFooter({ settings }: { settings: CampaignSettings }) {
  return (
    <footer className="border-t border-outline-variant bg-warm-cream">
      <Container className="py-10 sm:py-12">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr]">
          <div>
            <Wordmark
              associationName={settings.association_name}
              year={settings.campaign_year}
            />
            <p className="mt-4 max-w-sm text-[13px] leading-relaxed text-on-surface-variant">
              A community campaign about the friendships that make medical
              school lighter. Built for {settings.association_name}, by the
              people who show up.
            </p>
          </div>

          <div>
            <h2 className="eyebrow text-on-surface-variant/70">Explore</h2>
            <ul className="mt-4 space-y-2.5 text-[13px]">
              {[
                { href: "/awards", label: "Friendship awards" },
                { href: "/appreciation", label: "Appreciation wall" },
                { href: "/wraps", label: "The Wrapped gallery" },
                { href: "/announcements", label: "Announcements" },
                { href: "/wrapped", label: "Find my Wrapped" },
              ].map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-on-surface-variant transition-colors hover:text-primary"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="eyebrow text-on-surface-variant/70">Campaign</h2>
            <ul className="mt-4 space-y-2.5 text-[13px]">
              {[
                { href: "/participate", label: "Take part" },
                { href: "/privacy", label: "Privacy and your data" },
                { href: "/#faq", label: "Questions" },
                { href: "/admin/login", label: "Administrator sign in" },
              ].map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-on-surface-variant transition-colors hover:text-primary"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>

            <p className="mt-5 text-[11.5px] leading-relaxed text-on-surface-variant">
              Run by {settings.social_director}.
              {settings.contact_email ? (
                <>
                  {" "}
                  <a
                    href={`mailto:${settings.contact_email}`}
                    className="font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {settings.contact_email}
                  </a>
                </>
              ) : (
                " Questions? Speak to your class representative."
              )}
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-outline-variant pt-5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-on-surface-variant sm:flex-row sm:items-center sm:justify-between">
          <p>
            Friendship Wrapped {settings.campaign_year} ·{" "}
            {settings.association_full_name || settings.association_name}
          </p>
          <div className="flex flex-col gap-1 sm:items-end">
            <p>Names and messages belong to the people who shared them.</p>
            <p className="text-primary">
              Built by {SITE_CONFIG.credit.name} · {SITE_CONFIG.credit.label}
            </p>
          </div>
        </div>
      </Container>
    </footer>
  );
}
