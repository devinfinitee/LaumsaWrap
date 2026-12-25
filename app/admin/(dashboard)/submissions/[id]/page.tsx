import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { AdminPageHeader, Panel } from "@/components/admin/ui";
import { RemoveNoteButton } from "@/components/admin/remove-note-button";
import { SubmissionFlagControl } from "@/components/admin/submission-flag-control";
import { DeleteParticipantButton } from "@/components/admin/delete-participant-button";
import { StatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { requireAdminPage } from "@/lib/auth";
import { getSubmissionDetail } from "@/lib/data/admin";
import { formatCampaignDate } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Submission detail" };

export default async function SubmissionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdminPage();
  const { id } = await params;
  const submission = await getSubmissionDetail(id);

  if (!submission) notFound();

  const canOpenWrap =
    Boolean(submission.wrapped_id) &&
    ["owner", "admin", "wrap_publisher"].includes(admin.role);

  return (
    <div className="space-y-6">
      <Link
        href="/admin/submissions"
        className="inline-flex items-center gap-1.5 text-xs text-on-surface-variant hover:text-on-surface"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        All submissions
      </Link>

      <AdminPageHeader
        title={submission.profile?.full_name ?? "Unknown participant"}
        description={`Submitted ${formatCampaignDate(submission.submitted_at)} · ${submission.profile?.level_label ?? "Level unknown"}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={submission.status} />
            {canOpenWrap && submission.wrapped_id ? (
              <ButtonLink
                href={`/admin/wraps/${submission.wrapped_id}`}
                size="sm"
                variant="secondary"
              >
                Wrapped card
                <ArrowUpRight className="size-3.5" aria-hidden />
              </ButtonLink>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Panel
          title={`Nominations (${submission.nominations.length})`}
          description="Private. These do not appear publicly unless an admin promotes one deliberately."
        >
          {submission.nominations.length === 0 ? (
            <p className="text-[13px] text-on-surface-variant">
              This submission has no nominations.
            </p>
          ) : (
            <ul className="divide-y divide-outline-variant">
              {submission.nominations.map((nomination) => (
                <li key={nomination.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-on-surface-variant">
                      {nomination.category_name}
                    </p>
                    <StatusBadge status={nomination.status} />
                  </div>
                  <div className="mt-1 flex items-center gap-3">
                    {nomination.photo_data_url ? (
                      <div className="size-11 shrink-0 overflow-hidden rounded-full ring-1 ring-gold/70">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={nomination.photo_data_url}
                          alt=""
                          className="size-full object-cover"
                        />
                      </div>
                    ) : null}
                    <p className="font-display text-lg font-medium">
                      {nomination.recipient_name}
                      {nomination.recipient_level ? (
                        <span className="ml-2 text-[12px] font-normal text-on-surface-variant">
                          {nomination.recipient_level}
                        </span>
                      ) : null}
                    </p>
                  </div>
                  {nomination.note ? (
                    <>
                      <p className="mt-1 text-[13px] leading-relaxed text-on-surface-variant">
                        “{nomination.note}”
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-3">
                        <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-on-surface-variant">
                          {nomination.share_note
                            ? "Shown on the participant's Wrapped"
                            : "Private · hidden from Wrapped"}
                        </span>
                        {nomination.note_flagged ? (
                          <span className="inline-flex items-center rounded-full bg-gold/25 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#6b531f]">
                            Filtered
                          </span>
                        ) : null}
                        <RemoveNoteButton
                          nominationId={nomination.id}
                          recipientName={nomination.recipient_name}
                        />
                      </div>
                    </>
                  ) : (
                    <p className="mt-1 text-[12px] italic text-on-surface-variant">
                      No note left.
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-4">
          <Panel title="Participant">
            <dl className="space-y-2.5 text-[13px]">
              <div className="flex justify-between gap-3">
                <dt className="text-on-surface-variant">Name</dt>
                <dd className="text-right font-medium">
                  {submission.profile?.full_name ?? "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-on-surface-variant">Matric number</dt>
                <dd className="text-right">{submission.profile?.student_id ?? "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-on-surface-variant">Email</dt>
                <dd className="break-all text-right">
                  {submission.profile?.email ?? "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-on-surface-variant">Level</dt>
                <dd className="text-right">
                  {submission.profile?.level_label ?? "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-on-surface-variant">Directory</dt>
                <dd className="text-right">
                  {submission.profile?.is_directory_listed ? "Listed" : "Hidden"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-on-surface-variant">Submission ID</dt>
                <dd className="break-all text-right font-mono text-[11px]">
                  {submission.id}
                </dd>
              </div>
            </dl>
          </Panel>

          <Panel title="Review">
            <p className="mb-3 text-[12px] leading-relaxed text-on-surface-variant">
              Flagging keeps the entry valid but marks it for a second look. It
              does not delete anything.
            </p>
            <SubmissionFlagControl
              submissionId={submission.id}
              flagged={submission.status === "flagged"}
              note={submission.review_note}
            />
          </Panel>

          {admin.role === "owner" && submission.profile ? (
            <Panel
              title="Delete participant"
              description="Social Director only. Permanent and irreversible."
            >
              <p className="mb-3 text-[12px] leading-relaxed text-on-surface-variant">
                Removes the participant&apos;s profile, submission, nominations,
                appreciation text, photos, Wrapped card, publication records and
                votes. Nominations and award entries about them are removed too.
              </p>
              <DeleteParticipantButton
                submissionId={submission.id}
                studentId={submission.profile.student_id}
                participantName={submission.profile.full_name}
              />
            </Panel>
          ) : null}

          <Panel title="Technical">
            <dl className="space-y-2 text-[12px]">
              <div>
                <dt className="text-on-surface-variant">IP hash</dt>
                <dd className="break-all font-mono text-[10.5px] text-on-surface-variant">
                  {submission.ip_hash ?? "not recorded"}
                </dd>
              </div>
              <div>
                <dt className="text-on-surface-variant">User agent</dt>
                <dd className="break-words text-on-surface-variant">
                  {submission.user_agent ?? "not recorded"}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-[11px] leading-relaxed text-on-surface-variant">
              Used only for abuse checks. Raw IP addresses are never stored.
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
