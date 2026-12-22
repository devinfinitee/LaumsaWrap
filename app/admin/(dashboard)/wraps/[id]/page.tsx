import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminPageHeader, Panel } from "@/components/admin/ui";
import { AdminWrapViewer } from "@/components/admin/admin-wrap-viewer";
import { CopyLinkButton } from "@/components/admin/copy-link-button";
import { WrapDetailControls } from "@/components/admin/wrap-detail-controls";
import { Badge } from "@/components/ui/badge";
import { requireAdminPage } from "@/lib/auth";
import { getWrapAdminView } from "@/lib/data/wraps";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Wrapped card",
  robots: { index: false, follow: false },
};

const STATUS_LABEL = {
  draft: "Draft",
  published: "Published",
  unpublished: "Unpublished",
  hidden: "Hidden",
} as const;

const STATUS_TONE = {
  draft: "neutral",
  published: "success",
  unpublished: "gold",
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
  const canShare = view.display_status === "published" && hasConsent;
  const cardPath = `/wrapped/${view.id}`;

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

      <Panel
        title="Card preview"
        description="The full card at a readable size and a phone-size preview. Open the card link, download the 1080 × 1920 PNG, or share the image and link. Every open, download and share is written to the audit log."
      >
        <AdminWrapViewer
          wrapId={view.id}
          slides={view.slides}
          participantName={view.participant_name}
          year={view.year}
          association={view.association}
          socialDirector={view.socialDirector}
          adminOnly={!canShare}
        />
      </Panel>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <Panel
            title="Card link"
            description="Open the card view participants use, or copy its link. Downloads match the shareable version, so private lines are never included."
          >
            <p className="break-all rounded-md bg-surface-container-low px-3 py-2 font-mono text-[11.5px] text-on-surface-variant">
              {cardPath}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {canShare ? (
                <CopyLinkButton path={cardPath} label="Copy card link" />
              ) : (
                <p className="text-[11.5px] leading-relaxed text-on-surface-variant">
                  This card is not public yet. Publish it and confirm the
                  participant&apos;s consent to make the link work for anyone
                  else. Signed-in admins can still open it.
                </p>
              )}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-on-surface-variant">
              The participant&apos;s private link is sent once at submission and
              stored only as a hash, so it cannot be shown again here.
            </p>
          </Panel>

          <Panel title="Status and consent">
          <dl className="space-y-3 text-[12.5px]">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-on-surface-variant">Listing</dt>
              <dd>
                <Badge tone={STATUS_TONE[view.display_status]}>
                  {STATUS_LABEL[view.display_status]}
                </Badge>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-on-surface-variant">Generated</dt>
              <dd className="text-right">
                {view.created_at
                  ? new Date(view.created_at).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })
                  : "—"}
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
