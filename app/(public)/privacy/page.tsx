import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/ui/layout";
import { getCampaignSettings } from "@/lib/data/campaign";

export const metadata: Metadata = {
  title: "Privacy and your data",
  description:
    "What Friendship Wrapped collects, who can see it, how long it is kept, and how to ask for deletion.",
};

export default async function PrivacyPage() {
  const settings = await getCampaignSettings();
  const retention = settings.retention_days_after_campaign;

  const sections = [
    {
      title: "What we collect",
      body: [
        "When you take part: your full name, academic level, matric number, email address, and your answers to the questionnaire, including the names and optional notes you write about other students.",
        "When you send an appreciation: the message, the name you address it to, whether you chose to be anonymous, who should see it, and, if you published it, the time and version of the consent you gave.",
        "Technical records: a hashed version of your IP address and your browser's user agent, used only to stop duplicate submissions, spam and abuse. The raw IP address is not stored.",
      ],
    },
    {
      title: "Why we collect it",
      body: [
        "To run the campaign: one entry per student, private nominations, a personal Wrapped, and a moderated appreciation wall.",
        "To prevent abuse: rate limits, duplicate checks and vote integrity checks. These are in the campaign's legitimate interest and in the interest of everyone taking part.",
        "We do not sell data, run advertising, or use your answers to train anything.",
      ],
    },
    {
      title: "Who can see it",
      body: [
        "Your questionnaire answers and private nominations are visible only to campaign administrators. They are never rendered on a public page.",
        "Public appreciation messages are visible to everyone once a moderator approves them. Messages marked private are never published.",
        "Public award nominees are a separate list. A private nomination does not become public automatically; the Social Director must add a nominee deliberately, and that action is logged.",
        "Administrator actions are written to an audit log with the administrator's identity and a timestamp.",
      ],
    },
    {
      title: "Your personal link",
      body: [
        "Your Wrapped link contains a long random code. Only a hash of that code is stored, so the campaign team cannot read your link or recover it for you.",
        "Anyone with the link can open your cards. Treat it like a password and share the downloaded image instead of the address.",
        "The same link is used to cast votes, which is why it should stay private.",
      ],
    },
    {
      title: "Consent",
      body: [
        `Public messages require an explicit tick of consent, recorded with a timestamp and the consent text version (currently ${settings.consent_version}).`,
        "You can withdraw consent for a published message at any time by contacting the Social Director, and it will be removed from the wall.",
        "Taking part in the questionnaire is voluntary. You can stop before submitting and nothing is saved.",
      ],
    },
    {
      title: "How long we keep it",
      body: [
        `Campaign data is kept for ${retention} days after the campaign closes, then deleted.`,
        "Aggregate counts with no names may be kept longer, for reporting to the association.",
        "You can ask for earlier deletion of your entry, your messages, or both.",
      ],
    },
    {
      title: "Your choices",
      body: [
        "Ask for a copy of what the campaign holds about you.",
        "Ask for a correction, or for your entry to be withdrawn before the campaign closes.",
        "Ask for deletion of your entry or messages at any time.",
        "Ask to be removed from the student directory used by the nomination search.",
      ],
    },
    {
      title: "Cookies and tracking",
      body: [
        "The site uses no advertising or analytics cookies. Session storage may hold your personal link in the tab where you vote, and it clears when you close the tab.",
        "The human check is provided by Cloudflare Turnstile. It may set its own technical cookies to tell people from bots.",
      ],
    },
  ];

  return (
    <div className="pb-16 sm:pb-24">
      <Container className="max-w-2xl pt-8 sm:pt-12">
        <p className="eyebrow text-primary">Privacy</p>
        <h1 className="mt-3 font-display text-[clamp(1.9rem,5vw,2.8rem)] font-semibold leading-[1.04] tracking-[-0.02em] text-deep-espresso">
          What we hold, and what we never show.
        </h1>
        <p className="mt-3 max-w-xl text-[13.5px] leading-relaxed text-on-surface-variant">
          This page explains the data behind Friendship Wrapped{" "}
          {settings.campaign_year}. It is written to be read, not to protect
          anyone from reading it.
        </p>

        <div className="mt-8 divide-y divide-outline-variant border-t border-outline-variant">
          {sections.map((section, index) => (
            <section key={section.title} className="py-6">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-[10px] tabular-nums text-primary">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h2 className="font-display text-[18px] font-semibold">
                  {section.title}
                </h2>
              </div>
              <div className="mt-2.5 space-y-2.5 pl-6">
                {section.body.map((paragraph) => (
                  <p
                    key={paragraph.slice(0, 40)}
                    className="text-[13px] leading-relaxed text-on-surface-variant"
                  >
                    {paragraph}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>

        <section className="grain mt-8 rounded-xl bg-deep-espresso p-6 text-warm-cream">
          <h2 className="font-display text-[21px] font-semibold">
            Asking for something
          </h2>
          <p className="mt-2 text-[13px] leading-relaxed text-dusty-rose">
            Contact {settings.social_director} with your name and matric number, and
            say what you want changed, exported or deleted. Requests are handled
            by a campaign administrator, and the action is recorded in the audit
            log without storing the contents of your request.
          </p>
          {settings.contact_email ? (
            <a
              href={`mailto:${settings.contact_email}?subject=Friendship%20Wrapped%20data%20request`}
              className="mt-4 inline-flex rounded-full bg-gold px-5 py-2.5 text-[12.5px] font-medium text-deep-espresso hover:bg-[#a98c4e]"
            >
              {settings.contact_email}
            </a>
          ) : (
            <p className="mt-4 text-[12.5px] text-cream/55">
              No email has been published yet. Speak to your class representative
              and they will pass the request on.
            </p>
          )}
        </section>

        <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[12px] text-on-surface-variant">
          <Link href="/participate" className="hover:text-on-surface">
            Take part
          </Link>
          <Link href="/appreciation" className="hover:text-on-surface">
            Appreciation wall
          </Link>
          <Link href="/#faq" className="hover:text-on-surface">
            Common questions
          </Link>
        </div>

        <p className="mt-6 text-[11px] leading-relaxed text-on-surface-variant/80">
          Last updated for the {settings.campaign_year} campaign. If the way data
          is handled changes, the consent version is bumped and this page is
          updated before the change takes effect.
        </p>
      </Container>
    </div>
  );
}
