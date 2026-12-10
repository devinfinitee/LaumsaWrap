import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import {
  AdminPageHeader,
  DataTable,
  Panel,
  tdClass,
} from "@/components/admin/ui";
import { CategoryForm } from "@/components/admin/category-form";
import { NomineeStatusControl } from "@/components/admin/nominee-status-control";
import { StatusBadge } from "@/components/ui/badge";
import { Notice } from "@/components/ui/notice";
import { requireAdminPage } from "@/lib/auth";
import { listCategoriesAdmin, listNomineesForAdmin } from "@/lib/data/admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Awards" };

export default async function AdminAwardsPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; new?: string }>;
}) {
  await requireAdminPage(["owner", "admin"]);
  const params = await searchParams;

  const [categories, nominees] = await Promise.all([
    listCategoriesAdmin(),
    listNomineesForAdmin(),
  ]);

  const editing = params.edit
    ? categories.find((category) => category.slug === params.edit)
    : undefined;
  const creating = params.new === "1";
  const showForm = creating || Boolean(editing);

  const nomineesByCategory = new Map<string, typeof nominees>();
  for (const nominee of nominees) {
    const list = nomineesByCategory.get(nominee.category_id) ?? [];
    list.push(nominee);
    nomineesByCategory.set(nominee.category_id, list);
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Awards"
        description="Categories, voting windows, and who appears on each public shortlist."
        actions={
          <>
            {showForm ? (
              <Link
                href="/admin/awards"
                className="inline-flex h-9 items-center rounded-full border border-outline-variant px-4 text-[13px] hover:bg-surface-container-low"
              >
                Close editor
              </Link>
            ) : null}
            <Link
              href="/admin/awards?new=1"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-[13px] font-medium text-on-primary hover:bg-[#024e82]"
            >
              <Plus className="size-3.5" aria-hidden />
              New award
            </Link>
          </>
        }
      />

      {showForm ? (
        <Panel
          title={editing ? `Edit ${editing.name}` : "New award"}
          description="Changes go live as soon as you save. Voting windows are entered in Lagos time."
        >
          <CategoryForm category={editing} />
        </Panel>
      ) : null}

      <Panel padded={false} title={`${categories.length} categories`}>
        <DataTable
          head={["Award", "Mode", "Voting", "Nominees", ""]}
          empty={categories.length === 0}
        >
          {categories.map((category) => {
            const rows = nomineesByCategory.get(category.id) ?? [];
            return (
              <tr key={category.id} className="hover:bg-surface-container-low/60">
                <td className={tdClass}>
                  <p className="font-medium text-on-surface">{category.name}</p>
                  <p className="font-mono text-[10.5px] text-on-surface-variant">
                    /{category.slug}
                  </p>
                </td>
                <td className={tdClass}>
                  <StatusBadge
                    status={
                      category.selection_mode === "admin"
                        ? "private"
                        : category.selection_mode === "both"
                          ? "public"
                          : "valid"
                    }
                  />
                  <p className="mt-1 text-[11px] text-on-surface-variant">
                    {category.selection_mode.replace("_", " ")}
                  </p>
                </td>
                <td className={tdClass}>
                  {category.voting_enabled ? (
                    <span className="text-[12px] text-on-surface-variant">
                      {category.voting_opens_at
                        ? new Date(category.voting_opens_at).toLocaleDateString("en-NG", {
                            timeZone: "Africa/Lagos",
                          })
                        : "No open date"}
                      {" → "}
                      {category.voting_closes_at
                        ? new Date(category.voting_closes_at).toLocaleDateString("en-NG", {
                            timeZone: "Africa/Lagos",
                          })
                        : "No close date"}
                    </span>
                  ) : (
                    <span className="text-[12px] text-on-surface-variant">Off</span>
                  )}
                </td>
                <td className={tdClass}>{rows.length}</td>
                <td className={tdClass}>
                  <Link
                    href={`/admin/awards?edit=${category.slug}`}
                    className="text-[12px] font-medium text-primary hover:underline"
                  >
                    Edit
                  </Link>
                </td>
              </tr>
            );
          })}
        </DataTable>
      </Panel>

      <Panel
        title="Public nominees"
        description="Only people on this list appear on the site and on ballots. Shortlisting is what makes a nomination public."
      >
        {nominees.length === 0 ? (
          <Notice tone="info">
            No public nominees yet. Promote a nomination or add one manually from
            the nominations page.
          </Notice>
        ) : (
          <div className="space-y-5">
            {categories.map((category) => {
              const rows = nomineesByCategory.get(category.id) ?? [];
              if (rows.length === 0) return null;
              return (
                <div key={category.id}>
                  <h3 className="text-[11px] uppercase tracking-[0.14em] text-on-surface-variant">
                    {category.name}
                  </h3>
                  <ul className="mt-2 divide-y divide-outline-variant">
                    {rows.map((nominee) => (
                      <li
                        key={nominee.id}
                        className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="text-[13.5px] font-medium">
                            {nominee.display_name}
                            {nominee.level_label ? (
                              <span className="ml-2 text-[11px] font-normal text-on-surface-variant">
                                {nominee.level_label}
                              </span>
                            ) : null}
                          </p>
                          <div className="mt-1 flex items-center gap-2">
                            <StatusBadge status={nominee.status} />
                            {nominee.disqualification_reason ? (
                              <span className="text-[11px] text-on-surface-variant">
                                {nominee.disqualification_reason}
                              </span>
                            ) : null}
                          </div>
                        </div>
                        <NomineeStatusControl
                          nomineeId={nominee.id}
                          status={nominee.status}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}
