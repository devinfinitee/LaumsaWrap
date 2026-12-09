import type { Metadata } from "next";
import {
  AdminPageHeader,
  DataTable,
  Panel,
  tdClass,
} from "@/components/admin/ui";
import { SettingsForm } from "@/components/admin/settings-form";
import { AdminUsersPanel } from "@/components/admin/admin-users-panel";
import { Notice } from "@/components/ui/notice";
import { requireAdminPage } from "@/lib/auth";
import { listAdminUsers, listAuditLogs, listCategoriesAdmin } from "@/lib/data/admin";
import { getCampaignSettings } from "@/lib/data/campaign";
import { isMongoConfigured } from "@/lib/env";
import { formatCampaignDate } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const admin = await requireAdminPage(["owner"]);

  const [settings, admins, audit, categories] = await Promise.all([
    getCampaignSettings(),
    listAdminUsers(),
    listAuditLogs(60),
    listCategoriesAdmin(),
  ]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Owner only"
        title="Campaign settings"
        description="Everything the campaign reads at request time lives here. No dates or thresholds are hardcoded in the app."
      />

      {!isMongoConfigured ? (
        <Notice tone="warning" title="No database connection">
          Settings are showing defaults. Nothing saved here reaches a database
          until MongoDB is connected.
        </Notice>
      ) : null}

      <Panel
        title="Campaign configuration"
        description="Dates and times are Lagos time. Storage is UTC."
      >
        <SettingsForm settings={settings} categories={categories} />
      </Panel>

      <Panel
        title="Administrators"
        description="Only owners can change this list. An inactive row blocks sign in even if the password is correct. Passwords are stored as bcrypt hashes."
      >
        <AdminUsersPanel admins={admins} currentAdminId={admin.id} />
      </Panel>

      <Panel
        title="Audit log"
        description="Append-only. The last 60 actions."
        padded={false}
      >
        <DataTable
          head={["When", "Actor", "Action", "Entity"]}
          empty={audit.length === 0}
        >
          {audit.map((entry) => (
            <tr key={entry.id}>
              <td className={tdClass}>
                <span className="whitespace-nowrap text-[11px] text-on-surface-variant">
                  {formatCampaignDate(entry.created_at)}
                </span>
              </td>
              <td className={tdClass}>{entry.actor_email ?? "system"}</td>
              <td className={tdClass}>
                <span className="font-mono text-[11.5px]">{entry.action}</span>
              </td>
              <td className={tdClass}>
                <span className="text-[11.5px] text-on-surface-variant">
                  {entry.entity_type}
                </span>
                {Object.keys(entry.metadata ?? {}).length > 0 ? (
                  <p className="line-clamp-2 text-[10.5px] text-on-surface-variant">
                    {JSON.stringify(entry.metadata)}
                  </p>
                ) : null}
              </td>
            </tr>
          ))}
        </DataTable>
      </Panel>

      <Panel title="Data retention">
        <p className="text-[13px] leading-relaxed text-on-surface-variant">
          Retention is currently {settings.retention_days_after_campaign} days
          after the campaign closes. Deletion is not automated by this app: run
          the cleanup SQL in <code className="text-[12px]">docs/security-notes.md</code>{" "}
          after the retention window, and record it in the audit log with the
          reason.
        </p>
      </Panel>
    </div>
  );
}
