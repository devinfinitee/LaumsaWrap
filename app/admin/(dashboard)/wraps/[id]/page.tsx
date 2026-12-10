import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { AdminPageHeader, Panel } from "@/components/admin/ui";
import { CopyLinkButton } from "@/components/admin/copy-link-button";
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
  const publicPath = `/wraps/${view.id}`;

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
          description="Swipe through the cards the way they will be shared. Private lines are left out; read those on the submission detail. Download uses the same 1080 × 1920 export."
        >
          <WrappedDeck
            slides={view.slides}
            participantName={view.participant_name}
            year={view.year}
            association={view.association}
            socialDirector={view.socialDirector}
            published={view.listing_status === "published"}
            share={{
              wrapId: view.id,
              publicPath: `/wraps/${view.id}`,
              canCopyLink:
                view.display_status === "published" && hasConsent,
              blockedReason: !hasConsent
                ? "No publication consent. Download is allowed, but the public link cannot be shared."
                : view.display_status !== "published"
                  ? "Publish this card before copying its public link."
                  : undefined,
            }}
          />
        </Panel>

        <div className="space-y-5">
          <Panel
            title="Card link"
            description="Open the public card or copy its link. Downloads match the shareable version, so private lines are never included."
          >
            <p className="break-all rounded-md bg-surface-container-low px-3 py-2 font-mono text-[11.5px] text-on-surface-variant">
              {publicPath}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {canShare ? (
                <>
                  <CopyLinkButton path={publicPath} label="Copy public link" />
                  <Link
                    href={publicPath}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-outline-variant px-2.5 text-[12px] font-medium text-on-surface hover:border-primary hover:text-primary"
                  >
                    Open card
                    <ExternalLink className="size-3.5" aria-hidden />
                  </Link>
                </>
              ) : (
                <p className="text-[11.5px] leading-relaxed text-on-surface-variant">
                  This card is not public yet. Publish it and confirm the
                  participant&apos;s consent to make the link work. You can still
                  preview and download it above.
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
    </div>
  );
}
