"use client";

import { useState, useTransition } from "react";
import { Check, Loader2, ShieldOff, Trash2 } from "lucide-react";
import type { ModerationMessage } from "@/types";
import { moderateAppreciationAction } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { TextAreaField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

export function ModerationCard({ message }: { message: ModerationMessage }) {
  const [note, setNote] = useState(message.moderation_note ?? "");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const canApprove = message.visibility === "public";

  function decide(decision: "approved" | "rejected" | "removed") {
    setError(null);
    setDone(null);
    startTransition(async () => {
      const result = await moderateAppreciationAction({
        messageId: message.id,
        decision,
        note,
      });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setDone(
        decision === "approved"
          ? "Approved. It is on the public wall now."
          : decision === "rejected"
            ? "Rejected. It will not be published."
            : "Removed.",
      );
    });
  }

  return (
    <article className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <span className="rounded-full bg-surface-container-highest px-2 py-0.5 capitalize text-on-surface-variant">
          {message.visibility}
        </span>
        <span className="rounded-full bg-surface-container-highest px-2 py-0.5 capitalize text-on-surface-variant">
          {message.moderation_status}
        </span>
        <span className="text-on-surface-variant">
          To {message.recipient_name} ·{" "}
          {message.sender_name ?? (message.is_anonymous ? "Anonymous" : "Unlinked sender")}
        </span>
      </div>

      <blockquote className="mt-3 font-display text-[17px] leading-relaxed text-on-surface-variant">
        “{message.body}”
      </blockquote>

      <p className="mt-2 text-[11px] text-on-surface-variant">
        {message.consent_given_at
          ? `Consent recorded ${new Date(message.consent_given_at).toLocaleDateString("en-NG", {
              timeZone: "Africa/Lagos",
            })} · version ${message.consent_version ?? "unknown"}`
          : "No publication consent on file."}
        {message.moderation_note ? ` · Note: ${message.moderation_note}` : ""}
      </p>

      {!canApprove ? (
        <p className="mt-2 rounded-lg bg-surface-container-low px-3 py-2 text-[11.5px] leading-relaxed text-on-surface-variant">
          This message was sent privately. It cannot be approved for the wall,
          because the sender never consented to publication. Ask them to resend
          it as a public message.
        </p>
      ) : null}

      <div className="mt-4 space-y-3">
        <TextAreaField
          label="Moderator note (optional, internal)"
          value={note}
          maxLength={280}
          onChange={(event) => setNote(event.target.value)}
          className="min-h-16"
          placeholder="Why this was rejected, or what you checked."
        />

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            disabled={pending || !canApprove}
            onClick={() => decide("approved")}
          >
            {pending ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
            ) : (
              <Check className="size-3.5" aria-hidden />
            )}
            Approve
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={pending}
            onClick={() => decide("rejected")}
          >
            <ShieldOff className="size-3.5" aria-hidden />
            Reject
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => decide("removed")}
          >
            <Trash2 className="size-3.5" aria-hidden />
            Remove
          </Button>
        </div>

        {error ? (
          <Notice tone="error" role="alert">
            {error}
          </Notice>
        ) : null}
        {done ? (
          <Notice tone="success" role="status">
            {done}
          </Notice>
        ) : null}
      </div>
    </article>
  );
}
