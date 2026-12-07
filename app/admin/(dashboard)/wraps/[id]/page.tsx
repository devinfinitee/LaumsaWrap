import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminPageHeader, Panel } from "@/components/admin/ui";
import { WrapDetailControls } from "@/components/admin/wrap-detail-controls";
import { Badge } from "@/components/ui/badge";
import { WrappedDeck } from "@/components/wrapped/wrapped-deck";
import { requireAdminPage } from "@/lib/auth";
import { getWrapAdminView } from "@/lib/data/wraps";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Wrapped card",
  robots: { index: false, follow: false },
};

const STATUS_LABEL = {
  private: "Private",
  published: "Published",
  hidden: "Hidden",
} as const;

const STATUS_TONE = {
  private: "neutral",
  published: "success",
  hidden: "warning",
} as const;

export default async function AdminWrapDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPage(["owner", "admin", "wrap_publisher"]);

  const { id } = await params;
  const view = await getWrapAdminView(id);
  if (!view) notFound();

  const hasConsent = Boolean(view.publish_consent_at);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Wrapped card"
        title={view.display_name}
        description={`Submitted by ${view.participant_name}. ${
          view.alias ? `Public alias: ${view.alias}.` : "No alias set."
        }`}
        actions={
          <WrapDetailControls
            wrapId={view.id}
            status={view.listing_status}
            hasConsent={hasConsent}
          />
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <Panel
          title="Preview"
          description="Swipe through the cards. Download uses the same 1080 × 1920 story export as the participant."
        >
          <WrappedDeck
            slides={view.slides}
            participantName={view.participant_name}
            year={view.year}
            association={view.association}
            socialDirector={view.socialDirector}
            published={view.listing_status === "published"}
          />
        </Panel>

        <Panel title="Status and consent">
          <dl className="space-y-3 text-[12.5px]">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-on-surface-variant">Listing</dt>
              <dd>
                <Badge tone={STATUS_TONE[view.listing_status]}>
                  {STATUS_LABEL[view.listing_status]}
                </Badge>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-on-surface-variant">Publication consent</dt>
              <dd className="text-right font-medium">
                {hasConsent ? "Given" : "Not given"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-on-surface-variant">Consent time</dt>
              <dd className="text-right">
                {view.publish_consent_at
                  ? new Date(view.publish_consent_at).toLocaleString("en-GB")
                  : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-on-surface-variant">Consent version</dt>
              <dd className="text-right">
                {view.publish_consent_version ?? "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-on-surface-variant">Alias</dt>
              <dd className="text-right">{view.alias ?? "—"}</dd>
            </div>
            {view.flag_reason ? (
              <div className="rounded-md bg-gold/15 p-3 text-[12px] leading-relaxed text-[#6b531f]">
                <span className="font-medium">Hidden reason:</span>{" "}
                {view.flag_reason}
              </div>
            ) : null}
          </dl>
        </Panel>
      </div>
    </div>
  );
}
