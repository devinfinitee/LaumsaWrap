import type { Metadata } from "next";
import { AnnouncementCards } from "@/components/announcements/announcement-cards";
import { Container } from "@/components/ui/layout";
import { getPublishedAnnouncements } from "@/lib/data/campaign";

export const metadata: Metadata = {
  title: "Announcements",
  description:
    "Launch news, deadlines, shortlists and results from the Friendship Wrapped campaign desk.",
};

export default async function AnnouncementsPage() {
  const announcements = await getPublishedAnnouncements();

  return (
    <div className="pb-16 sm:pb-24">
      <Container className="max-w-2xl pt-8 sm:pt-12">
        <p className="eyebrow text-primary">Campaign desk</p>
        <h1 className="mt-3 font-display text-[clamp(1.9rem,5vw,2.8rem)] font-semibold leading-[1.04] tracking-[-0.02em] text-deep-espresso">
          Everything the campaign needs you to know.
        </h1>
        <p className="mt-3 max-w-xl text-[13.5px] leading-relaxed text-on-surface-variant">
          Deadlines, shortlists, the reveal, and the occasional reminder to send
          the message you have been drafting in your head.
        </p>

        <div className="mt-8">
          <AnnouncementCards announcements={announcements} />
        </div>
      </Container>
    </div>
  );
}
