import type { Metadata } from "next";
import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/ui";
import { ModerationCard } from "@/components/admin/moderation-card";
import { Notice } from "@/components/ui/notice";
import { requireAdminPage } from "@/lib/auth";
import { listModerationMessages } from "@/lib/data/admin";
import { cn } from "@/lib/utils/text";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Appreciations" };

const FILTERS = ["pending", "approved", "rejected", "removed", "all"] as const;

export default async function AppreciationsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireAdminPage();
  const params = await searchParams;
  const filter = FILTERS.includes((params.status ?? "pending") as (typeof FILTERS)[number])
    ? (params.status ?? "pending")
    : "pending";

  const messages = await listModerationMessages();
  const filtered =
    filter === "all"
      ? messages
      : messages.filter((message) => message.moderation_status === filter);

  const counts = {
    pending: messages.filter((m) => m.moderation_status === "pending").length,
    approved: messages.filter((m) => m.moderation_status === "approved").length,
    rejected: messages.filter((m) => m.moderation_status === "rejected").length,
    removed: messages.filter((m) => m.moderation_status === "removed").length,
    all: messages.length,
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Appreciations"
        description="Everything sent through the appreciation form, public and private. Only public messages with recorded consent can be approved."
      />

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <Link
            key={item}
            href={
              item === "pending"
                ? "/admin/appreciations"
                : `/admin/appreciations?status=${item}`
            }
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-[12px] capitalize",
              filter === item
                ? "border-outline bg-primary text-on-primary"
                : "border-outline-variant text-on-surface-variant hover:bg-surface-container-low",
            )}
          >
            {item} ({counts[item]})
          </Link>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Notice tone="info">
          {filter === "pending"
            ? "Nothing is waiting for moderation. Good."
            : "No messages match this filter."}
        </Notice>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {filtered.map((message) => (
            <ModerationCard key={message.id} message={message} />
          ))}
        </div>
      )}

      <p className="text-[11px] leading-relaxed text-on-surface-variant">
        Removing a message keeps the row for the audit trail but takes it off the
        wall and out of Wrapped cards. Approving a public message revalidates the
        wall immediately.
      </p>
    </div>
  );
}
