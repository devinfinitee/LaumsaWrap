"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eraser } from "lucide-react";
import { removeNominationNoteAction } from "@/lib/actions/admin";

/**
 * Clears a single nomination note. A short inline confirm stops an accidental
 * click, because the note cannot be restored from the UI.
 */
export function RemoveNoteButton({
  nominationId,
  recipientName,
}: {
  nominationId: string;
  recipientName: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await removeNominationNoteAction({ nominationId });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setConfirming(false);
      router.refresh();
    });
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.1em] text-on-surface-variant hover:text-error"
      >
        <Eraser className="size-3" aria-hidden />
        Remove note
      </button>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.1em]">
      <span className="text-on-surface-variant">
        Remove note about {recipientName}?
      </span>
      <button
        type="button"
        onClick={remove}
        disabled={pending}
        className="text-error underline underline-offset-2 disabled:opacity-60"
      >
        {pending ? "Removing…" : "Yes, remove"}
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        disabled={pending}
        className="text-on-surface-variant underline underline-offset-2"
      >
        Cancel
      </button>
      {error ? <span className="text-error">{error}</span> : null}
    </span>
  );
}
