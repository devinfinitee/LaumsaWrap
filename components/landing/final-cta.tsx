import { ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/layout";

export function FinalCta() {
  return (
    <section className="pb-16 sm:pb-24">
      <Container>
        <div className="grain overflow-hidden rounded-[2rem] bg-burgundy px-6 py-14 text-center text-cream sm:px-12 sm:py-16">
          <p className="eyebrow text-gold-soft">One more thing</p>
          <h2 className="mx-auto mt-4 max-w-2xl text-[clamp(2rem,5vw,3.4rem)] font-medium leading-[1.02]">
            Someone made your year easier.
            <br />
            <span className="italic text-gold-soft">Tell them.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-lg text-sm leading-relaxed text-cream/65">
            It takes a few minutes. It might be the nicest thing they read this
            year.
          </p>
          <ButtonLink
            href="/participate"
            size="lg"
            variant="gold"
            className="mt-8"
          >
            Start my Friendship Wrapped
            <ArrowRight className="size-4" aria-hidden />
          </ButtonLink>
          <p className="mt-4 text-[11px] text-cream/45">
            Takes 3–5 minutes · One entry per student · Your link stays private
          </p>
        </div>
      </Container>
    </section>
  );
}
