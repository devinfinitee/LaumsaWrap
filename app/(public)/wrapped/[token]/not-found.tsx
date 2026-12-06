import Link from "next/link";
import { KeyRound } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/layout";

export default function WrappedNotFound() {
  return (
    <Container className="max-w-2xl py-16 sm:py-24">
      <div className="flex size-12 items-center justify-center rounded-full bg-burgundy/10">
        <KeyRound className="size-5 text-burgundy" aria-hidden />
      </div>

      <p className="eyebrow mt-6 text-burgundy">Link not recognised</p>
      <h1 className="mt-3 text-[clamp(2rem,4.6vw,3rem)] font-medium leading-[1.04]">
        We could not open those cards.
      </h1>
      <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-espresso/60">
        The link may be incomplete, or cards may not be published yet. Check
        that you copied the whole address, including the long code at the end.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href="/wrapped">Try another link</ButtonLink>
        <ButtonLink href="/participate" variant="secondary">
          Take part
        </ButtonLink>
      </div>

      <p className="mt-8 text-[12.5px] leading-relaxed text-espresso/45">
        Still stuck? Ask the Social Director. They cannot see your link, but
        they can confirm whether your entry was received.{" "}
        <Link href="/privacy" className="underline underline-offset-2">
          Privacy note
        </Link>
        .
      </p>
    </Container>
  );
}
