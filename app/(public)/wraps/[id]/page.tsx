import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Container } from "@/components/ui/layout";
import { ShareButton } from "@/components/wraps/share-button";
import { WrappedDeck } from "@/components/wrapped/wrapped-deck";
import { getPublishedWrap } from "@/lib/data/wraps";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const wrap = await getPublishedWrap(id);
  if (!wrap) return { title: "Wrapped card" };
  return {
    title: `${wrap.display_name}'s Friendship Wrapped`,
    description: `A Friendship Wrapped card from ${wrap.association} ${wrap.year}.`,
  };
}

export default async function PublicWrapPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const wrap = await getPublishedWrap(id);
  if (!wrap) notFound();

  return (
    <Container className="max-w-3xl py-8 sm:py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/wraps"
          className="inline-flex items-center gap-1.5 text-[12.5px] text-on-surface-variant hover:text-primary"
        >
          <ArrowLeft className="size-4" aria-hidden />
          All Wrapped cards
        </Link>
        <ShareButton
          path={`/wraps/${wrap.id}`}
          title={`${wrap.display_name}'s Friendship Wrapped`}
          label="Share this Wrapped"
        />
      </div>

      <header className="mt-6">
        <p className="eyebrow text-primary">{wrap.association} · {wrap.year}</p>
        <h1 className="mt-2 font-display text-[clamp(1.8rem,4.5vw,2.6rem)] font-semibold leading-tight tracking-[-0.02em]">
          {wrap.display_name}
        </h1>
      </header>

      <div className="mt-6">
        <WrappedDeck
          slides={wrap.slides}
          participantName={wrap.display_name}
          year={wrap.year}
          association={wrap.association}
          socialDirector={wrap.socialDirector}
          published
        />
      </div>
    </Container>
  );
}
