import { ChevronDown } from "lucide-react";
import type { CampaignSettings } from "@/types";
import { Container } from "@/components/ui/layout";

export function Faq({ settings }: { settings: CampaignSettings }) {
  const questions = [
    {
      q: "Are my questionnaire answers public?",
      a: "No. Personal appreciation nominations stay private to your own Wrapped deck. Public Friendship Award nominations are a separate, explicit step.",
    },
    {
      q: "Can I nominate myself?",
      a: "No. The form checks it and the database rejects it, so a nomination of yourself cannot be saved even if someone bypasses the page.",
    },
    {
      q: "Do I have to fill every category?",
      a: "No. Nominate in as many or as few categories as you like. You need at least one nomination to submit, because the point is to say something about someone.",
    },
    {
      q: "Can I send an anonymous appreciation note?",
      a: `Yes. You choose whether to include your name or send anonymously, and whether the note stays private or is reviewed for the public Appreciation Wall.${
        settings.anonymous_appreciations_enabled ? "" : " Anonymous notes are paused for this campaign."
      }`,
    },
    {
      q: "Who can take part?",
      a: `Any student in the levels taking part this year: ${settings.scope_levels
        .map((level) => `${level} level`)
        .join(", ")}. You will need your matric number.`,
    },
    {
      q: "How are public messages moderated?",
      a: "Every message marked for public display is reviewed by the Social Director's team before appearing on the Appreciation Wall.",
    },
  ];

  return (
    <section
      id="faq"
      className="border-t border-outline-variant bg-surface-container-low py-12 sm:py-16"
    >
      <Container className="flex flex-col gap-6">
        <div className="max-w-2xl">
          <p className="eyebrow text-primary">Questions &amp; privacy</p>
          <h2 className="mt-3 font-display text-[clamp(1.75rem,4vw,2.5rem)] font-semibold leading-[1.08] tracking-[-0.02em] text-on-surface">
            What people usually ask
          </h2>
          <p className="mt-3 text-[14px] leading-relaxed text-on-surface-variant">
            Private by default. Your personal nominations never become public
            without your explicit choice.
          </p>
        </div>

        <div className="divide-y divide-outline-variant overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest">
          {questions.map((item, index) => (
            <details key={item.q} className="group p-4 sm:p-5" open={index === 0}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-on-surface">
                <span className="text-[14px] font-semibold leading-snug">
                  {item.q}
                </span>
                <ChevronDown
                  className="size-4 shrink-0 text-on-surface-variant transition-transform duration-150 group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <p className="mt-3 pr-8 text-[13px] leading-relaxed text-on-surface-variant">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}
