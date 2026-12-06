import { Heart } from "lucide-react";
import type { PublicAppreciation } from "@/types";
import { formatCampaignDay } from "@/lib/settings";
import { EmptyState } from "@/components/ui/empty-state";

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

export function AppreciationWall({
  messages,
}: {
  messages: PublicAppreciation[];
}) {
  if (messages.length === 0) {
    return (
      <EmptyState
        icon={<Heart className="size-7" />}
        title="The wall is still empty"
        description="Approved messages will appear here. Yours could be the first one."
      />
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {messages.map((message) => (
        <article
          key={message.id}
          className="flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface-container-lowest p-5"
        >
          <header className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-primary">
                To {message.recipient_name}
              </span>
              <span className="text-[11px] text-on-surface-variant">
                {message.is_anonymous || !message.sender_name
                  ? "From someone who meant it"
                  : `From ${message.sender_name}`}{" "}
                · {formatCampaignDay(message.created_at)}
              </span>
            </div>
            <Heart
              className="size-4 shrink-0 text-primary"
              fill="currentColor"
              strokeWidth={0}
              aria-hidden
            />
          </header>
          <blockquote className="text-[14px] leading-[1.65] text-on-surface">
            &ldquo;{message.body}&rdquo;
          </blockquote>
          <footer className="border-t border-outline-variant pt-3 font-mono text-[10px] uppercase tracking-[0.12em] text-on-surface-variant">
            For {firstName(message.recipient_name)}
          </footer>
        </article>
      ))}
    </div>
  );
}
