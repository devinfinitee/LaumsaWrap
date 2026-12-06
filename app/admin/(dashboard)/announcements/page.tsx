import type { Metadata } from "next";
import Link from "next/link";
import { AdminPageHeader, DataTable, Panel, tdClass } from "@/components/admin/ui";
import { AnnouncementForm } from "@/components/admin/announcement-form";
import { Badge } from "@/components/ui/badge";
import { requireAdminPage } from "@/lib/auth";
import { listAnnouncementsAdmin } from "@/lib/data/admin";
import { formatCampaignDay } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Announcements" };

export default async function AdminAnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  await requireAdminPage(["owner", "admin"]);
  const params = await searchParams;
  const announcements = await listAnnouncementsAdmin();
  const editing = params.edit
    ? announcements.find((announcement) => announcement.id === params.edit)
    : undefined;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Announcements"
        description="Short campaign updates. Published announcements appear on the home page and the announcements page."
        actions={
          editing ? (
            <Link
              href="/admin/announcements"
              className="inline-flex h-9 items-center rounded-full border border-outline-variant px-4 text-[13px] hover:bg-surface-container-low"
            >
              New announcement
            </Link>
          ) : null
        }
      />

      <Panel
        title={editing ? "Edit announcement" : "New announcement"}
        description="Publishing notifies nothing automatically. Share the link yourself."
      >
        <AnnouncementForm announcement={editing} />
      </Panel>

      <Panel padded={false} title={`${announcements.length} announcements`}>
        <DataTable
          head={["Title", "Type", "Status", "Created", ""]}
          empty={announcements.length === 0}
        >
          {announcements.map((announcement) => (
            <tr key={announcement.id} className="hover:bg-surface-container-low/60">
              <td className={tdClass}>
                <p className="font-medium text-on-surface">{announcement.title}</p>
                <p className="line-clamp-1 text-[11px] text-on-surface-variant">
                  {announcement.body}
                </p>
              </td>
              <td className={tdClass}>
                <span className="capitalize">{announcement.kind}</span>
              </td>
              <td className={tdClass}>
                <Badge tone={announcement.is_published ? "success" : "neutral"}>
                  {announcement.is_published ? "Published" : "Draft"}
                </Badge>
                {announcement.pinned ? (
                  <Badge tone="gold" className="ml-1">
                    Pinned
                  </Badge>
                ) : null}
              </td>
              <td className={tdClass}>{formatCampaignDay(announcement.created_at)}</td>
              <td className={tdClass}>
                <Link
                  href={`/admin/announcements?edit=${announcement.id}`}
                  className="text-[12px] font-medium text-primary hover:underline"
                >
                  Edit
                </Link>
              </td>
            </tr>
          ))}
        </DataTable>
      </Panel>
    </div>
  );
}
