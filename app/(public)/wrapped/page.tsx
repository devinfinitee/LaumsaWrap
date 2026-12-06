import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, KeyRound } from "lucide-react";
import { WrappedLookupForm } from "@/components/wrapped/lookup-form";
import { Container } from "@/components/ui/layout";

export const metadata: Metadata = {
  title: "Find my Wrapped",
  description:
    "Open your personal Friendship Wrapped with the private link from your questionnaire.",
  robots: { index: false, follow: false },
};

export default function WrappedLookupPage() {
  return (
    <Container className="max-w-xl py-12 sm:py-16">
      <div className="grid size-11 place-items-center rounded-full bg-secondary-container text-primary">
        <KeyRound className="size-5" aria-hidden />
      </div>

      <p className="eyebrow mt-5 text-primary">Your cards</p>
      <h1 className="mt-3 font-display text-[clamp(1.9rem,5vw,2.7rem)] font-semibold leading-[1.04] tracking-[-0.02em] text-deep-espresso">
        Find your Wrapped.
      </h1>
      <p className="mt-3 max-w-lg text-[13.5px] leading-relaxed text-on-surface-variant">
        Paste the private link you received at the end of the questionnaire. It
        is long on purpose, because it is the key to your cards.
      </p>

      <div className="mt-7 rounded-lg border border-outline-variant bg-surface-container-lowest p-5 sm:p-6">
        <WrappedLookupForm />
      </div>

      <div className="mt-5 space-y-2 text-[12px] leading-relaxed text-on-surface-variant">
        <p>
          Lost the link? Speak to the Social Director before the campaign
          closes. They cannot see your link, but they can help you recover
          access to your entry.
        </p>
        <p>
          Nothing here is public. Only someone with your link can open your
          cards.
        </p>
      </div>

      <Link
        href="/participate"
        className="mt-7 inline-flex items-center gap-1.5 text-[13px] font-medium text-primary hover:underline"
      >
        Haven&rsquo;t taken part yet?
        <ArrowUpRight className="size-4" aria-hidden />
      </Link>
    </Container>
  );
}
