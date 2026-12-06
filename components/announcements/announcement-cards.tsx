import { Megaphone } from "lucide-react";
import type { Announcement } from "@/types";
import { formatCampaignDay } from "@/lib/settings";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils/text";

const KIND_LABEL: Record<Announcement["kind"], string> = {
  launch: "Launch",
  deadline: "Deadline",
  nominees: "Nominees",
  winners: "Winners",
  appreciation: "Appreciation",
  general: "Update",
};

export function AnnouncementCards({
  announcements,
  clamp = false,
  className,
}: {
  announcements: Announcement[];
  clamp?: boolean;
  className?: string;
}) {
  if (announcements.length === 0) {
    return (
      <EmptyState
        icon={<Megaphone className="size-7" />}
        title="No announcements yet"
        description="Launch details, deadlines and results will appear here once the Social Director publishes them."
      />
    );
  }

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {announcements.map((announcement) => (
        <article
          key={announcement.id}
          className="flex flex-col rounded-lg border border-outline-variant bg-surface-container-lowest p-5"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="gold">{KIND_LABEL[announcement.kind]}</Badge>
            {announcement.pinned ? <Badge tone="burgundy">Pinned</Badge> : null}
            <time
              dateTime={announcement.published_at ?? undefined}
              className="ml-auto font-mono text-[10px] uppercase tracking-[0.1em] text-on-surface-variant"
            >
              {formatCampaignDay(
                announcement.published_at ?? announcement.created_at,
              )}
            </time>
          </div>
          <h3 className="mt-3 font-display text-[18px] font-semibold leading-snug">
            {announcement.title}
          </h3>
          <p
            className={cn(
              "mt-2 whitespace-pre-line text-[13px] leading-relaxed text-on-surface-variant",
              clamp && "line-clamp-4",
            )}
          >
            {announcement.body}
          </p>
        </article>
      ))}
    </div>
  );
}
