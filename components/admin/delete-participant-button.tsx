"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Trash2, X } from "lucide-react";
import { deleteParticipantAction } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { TextField } from "@/components/ui/field";
import { cn } from "@/lib/utils/text";

/**
 * Owner-only permanent delete. The confirm button stays disabled until the
 * admin types the participant's matric number, and the server checks the same
 * value again. There is no soft-delete and no undo.
 */
export function DeleteParticipantButton({
  submissionId,
  studentId,
  participantName,
  compact = false,
}: {
  submissionId: string;
  studentId: string;
  participantName: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const inputId = useId();
  const dialogTitleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !pending) setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, pending]);

  const matches =
    confirmation.trim().length > 0 && studentId.trim().length > 0 &&
    confirmation.trim().toUpperCase() === studentId.trim().toUpperCase();

  function close() {
    if (pending) return;
    setOpen(false);
    setConfirmation("");
    setError(null);
  }

  function confirmDelete() {
    if (!matches || pending) return;
    setError(null);
    startTransition(async () => {
      const result = await deleteParticipantAction({
        submissionId,
        confirmation,
      });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setSuccess(result.data.message);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setSuccess(null);
          setError(null);
          setConfirmation("");
        }}
        className={cn(
          compact
            ? "inline-flex items-center gap-1 rounded-full border border-error/30 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-error transition-colors hover:bg-error-container"
            : "inline-flex h-9 items-center gap-1.5 rounded-full border border-error/30 px-4 text-[13px] font-medium text-error transition-colors hover:bg-error-container",
        )}
      >
        <Trash2 className={compact ? "size-3" : "size-3.5"} aria-hidden />
        Delete
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-deep-espresso/55 p-4"
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={dialogTitleId}
            className="w-full max-w-md rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-lg"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id={dialogTitleId}
                  className="font-display text-[19px] font-semibold text-deep-espresso"
                >
                  Delete participant data
                </h2>
                <p className="mt-1 text-[12.5px] leading-relaxed text-on-surface-variant">
                  This permanently removes {participantName}&apos;s profile,
                  submission, nominations, appreciation text, photos, Wrapped
                  card, publication records and votes. This cannot be undone.
                </p>
              </div>
              <button
                type="button"
                onClick={close}
                disabled={pending}
                aria-label="Close delete dialog"
                className="rounded-full p-1 text-on-surface-variant hover:bg-surface-container disabled:opacity-50"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            {success ? (
              <div className="mt-4 space-y-4">
                <Notice tone="success" role="status" title="Deletion complete">
                  <span className="inline-flex items-start gap-2">
                    <Check className="mt-0.5 size-4 shrink-0" aria-hidden />
                    {success}
                  </span>
                </Notice>
                <Button
                  onClick={() => router.push("/admin/submissions")}
                  className="w-full"
                >
                  Back to submissions
                </Button>
              </div>
            ) : (
              <>
                <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-error/25 bg-error-container/60 p-3 text-[12px] leading-relaxed text-on-error-container">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <p>
                    There is no undo. Nominations and award entries about this
                    person are removed as well.
                  </p>
                </div>

                <div className="mt-4">
                  <TextField
                    id={inputId}
                    label="Type the participant's matric number to confirm"
                    placeholder={studentId}
                    value={confirmation}
                    onChange={(event) => setConfirmation(event.target.value)}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    disabled={pending}
                  />
                </div>

                {error ? (
                  <Notice tone="error" role="alert" className="mt-3">
                    {error}
                  </Notice>
                ) : null}

                <div className="mt-4 flex flex-wrap justify-end gap-2">
                  <Button
                    variant="ghost"
                    onClick={close}
                    disabled={pending}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    onClick={confirmDelete}
                    disabled={!matches || pending}
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                    {pending ? "Deleting…" : "Delete permanently"}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
