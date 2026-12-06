"use client";

import { useState, useTransition } from "react";
import { Flag, Loader2, RotateCcw } from "lucide-react";
import { flagSubmissionAction } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { TextAreaField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

export function SubmissionFlagControl({
  submissionId,
  flagged,
  note,
}: {
  submissionId: string;
  flagged: boolean;
  note: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(flaggedNext: boolean) {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await flagSubmissionAction({
        submissionId,
        flagged: flaggedNext,
        note: value,
      });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setMessage(flaggedNext ? "Flagged for review." : "Flag cleared.");
      setOpen(false);
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {flagged ? (
          <Button
            variant="secondary"
            size="sm"
            disabled={pending}
            onClick={() => submit(false)}
          >
            {pending ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
            ) : (
              <RotateCcw className="size-3.5" aria-hidden />
            )}
            Clear flag
          </Button>
        ) : (
          <Button size="sm" variant="secondary" onClick={() => setOpen((v) => !v)}>
            <Flag className="size-3.5" aria-hidden />
            Flag for review
          </Button>
        )}
      </div>

      {open && !flagged ? (
        <div className="space-y-3 rounded-xl border border-outline-variant bg-surface-container-low/60 p-3">
          <TextAreaField
            label="Reason (visible to admins only)"
            value={value}
            maxLength={280}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Duplicate name pattern, suspicious answers, reported by a student…"
            className="min-h-20"
          />
          <div className="flex gap-2">
            <Button size="sm" disabled={pending} onClick={() => submit(true)}>
              {pending ? "Saving…" : "Save flag"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {error ? (
        <Notice tone="error" role="alert">
          {error}
        </Notice>
      ) : null}
      {message ? (
        <Notice tone="success" role="status">
          {message}
        </Notice>
      ) : null}
    </div>
  );
}
