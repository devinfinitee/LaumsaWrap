import type { ReactNode } from "react";
import { ClipboardPenLine, MailCheck, Layers } from "lucide-react";
import { Container } from "@/components/ui/layout";

const STEPS: { title: string; body: string; icon: ReactNode }[] = [
  {
    title: "Complete your reflection",
    body: "Pick your academic level and nominate the friends who defined your year across fun and heartfelt prompts. Skip any optional prompt.",
    icon: <ClipboardPenLine className="size-5" aria-hidden />,
  },
  {
    title: "Send an appreciation note",
    body: "Write a note to someone who helped you this year. Keep it private, or opt in to share on the moderated Appreciation Wall.",
    icon: <MailCheck className="size-5" aria-hidden />,
  },
  {
    title: "Share your Wrapped cards",
    body: "Unlock mobile story cards built from your own answers, ready to save or share on WhatsApp and Instagram.",
    icon: <Layers className="size-5" aria-hidden />,
  },
];

const NUMBER = ["01", "02", "03"];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="py-12 sm:py-16">
      <Container className="flex flex-col gap-7">
        <div className="max-w-2xl">
          <p className="eyebrow text-primary">How it works</p>
          <h2 className="mt-3 font-display text-[clamp(1.75rem,4vw,2.5rem)] font-semibold leading-[1.08] tracking-[-0.02em] text-deep-espresso">
            How Friendship Wrapped works
          </h2>
          <p className="mt-3 text-[14px] leading-relaxed text-on-surface-variant">
            Built for busy clinical schedules. Complete it on your phone in under
            five minutes.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <article
              key={step.title}
              className="flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface-container-lowest p-5"
            >
              <header className="flex items-center justify-between gap-3">
                <span className="font-mono text-[11px] tabular-nums tracking-[0.12em] text-primary">
                  {NUMBER[index]}
                </span>
                <span className="grid size-9 place-items-center rounded-full bg-surface-container text-primary">
                  {step.icon}
                </span>
              </header>
              <h3 className="text-[16px] font-semibold leading-snug text-on-surface">
                {step.title}
              </h3>
              <p className="text-[13.5px] leading-relaxed text-on-surface-variant">
                {step.body}
              </p>
            </article>
          ))}
        </div>
      </Container>
    </section>
  );
}
