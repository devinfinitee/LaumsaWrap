import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Images } from "lucide-react";
import { Container } from "@/components/ui/layout";
import { Notice } from "@/components/ui/notice";
import { ShareButton } from "@/components/wraps/share-button";
import { getCampaignSettings } from "@/lib/data/campaign";
import { getPublishedWraps } from "@/lib/data/wraps";

export const metadata: Metadata = {
  title: "The Wrapped gallery",
  description:
    "Friendship Wrapped cards the community chose to share. Browse the people and the year that made them.",
};

export const revalidate = 60;

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default async function WrapsGalleryPage() {
  const [settings, { wraps, configured }] = await Promise.all([
    getCampaignSettings(),
    getPublishedWraps(),
  ]);

  return (
    <Container className="py-10 sm:py-14">
      <p className="eyebrow text-primary">The gallery</p>
      <h1 className="mt-2 font-display text-[clamp(1.9rem,5vw,2.9rem)] font-semibold leading-[1.05] tracking-[-0.02em]">
        Friendship Wrapped, shared.
      </h1>
      <p className="mt-3 max-w-lg text-[13.5px] leading-relaxed text-on-surface-variant">
        Only cards whose owners opted in appear here. Names and aliases are
        shown as the owner chose, never their matric number or email.
      </p>

      {!configured ? (
        <div className="mt-6">
          <Notice tone="warning" title="Not connected yet">
            The gallery is unavailable while the database is offline.
          </Notice>
        </div>
      ) : null}

      {!settings.wrapped_enabled ? (
        <div className="mt-6">
          <Notice tone="info" title="The gallery is paused">
            Wrapped cards are paused for this campaign.
          </Notice>
        </div>
      ) : null}

      {configured && settings.wrapped_enabled && wraps.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-10 text-center">
          <span className="mx-auto grid size-11 place-items-center rounded-full bg-secondary-container text-primary">
            <Images className="size-5" aria-hidden />
          </span>
          <p className="mt-3 font-display text-[18px] font-semibold">
            Nothing published yet.
          </p>
          <p className="mx-auto mt-1 max-w-sm text-[12.5px] leading-relaxed text-on-surface-variant">
            When someone opts in and an administrator publishes their card, it
            will appear here.
          </p>
        </div>
      ) : null}

      {wraps.length > 0 ? (
        <ul className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {wraps.map((wrap) => (
            <li key={wrap.id} className="group relative">
              <Link
                href={`/wraps/${wrap.id}`}
                className="block overflow-hidden rounded-xl border border-outline-variant bg-deep-espresso text-warm-cream"
              >
                <div className="flex aspect-[9/16] flex-col justify-between p-4">
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-warm-cream/55">
                    {wrap.association || "LAUMSA"} · {wrap.year}
                  </span>

                  <div className="grid place-items-center">
                    <span className="grid size-16 place-items-center rounded-full bg-warm-cream font-display text-[20px] font-semibold text-deep-espresso">
                      {initials(wrap.display_name)}
                    </span>
                  </div>

                  <div>
                    <p className="font-display text-[19px] font-semibold leading-tight">
                      {wrap.display_name}
                    </p>
                    <p className="mt-1 flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted-gold">
                      Open Wrapped
                      <ArrowUpRight className="size-3" aria-hidden />
                    </p>
                  </div>
                </div>
              </Link>
              <div className="absolute bottom-3 right-3">
                <ShareButton
                  path={`/wraps/${wrap.id}`}
                  title={`${wrap.display_name}'s Friendship Wrapped`}
                  label=""
                />
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </Container>
  );
}
