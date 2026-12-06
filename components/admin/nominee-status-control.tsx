"use client";

import { useState, useTransition } from "react";
import { Check, Loader2, ShieldX, Undo2 } from "lucide-react";
import { setNomineeStatusAction } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

export function NomineeStatusControl({
  nomineeId,
  status,
}: {
  nomineeId: string;
  status: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [disqualifying, setDisqualifying] = useState(false);
  const [reason, setReason] = useState("");

  function apply(next: "nominated" | "shortlisted" | "disqualified") {
    setError(null);
    startTransition(async () => {
      const result = await setNomineeStatusAction({
        nomineeId,
        status: next,
        reason: next === "disqualified" ? reason : undefined,
      });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setDisqualifying(false);
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {status !== "shortlisted" ? (
          <Button
            size="sm"
            variant="secondary"
            disabled={pending}
            onClick={() => apply("shortlisted")}
          >
            <Check className="size-3.5" aria-hidden />
            Shortlist
          </Button>
        ) : (
          <Button
            size="sm"
            variant="secondary"
            disabled={pending}
            onClick={() => apply("nominated")}
          >
            <Undo2 className="size-3.5" aria-hidden />
            Un-shortlist
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() => setDisqualifying((value) => !value)}
        >
          <ShieldX className="size-3.5" aria-hidden />
          Disqualify
        </Button>
      </div>

      {disqualifying ? (
        <div className="rounded-lg border border-primary/30 bg-primary p-3">
          <TextField
            label="Reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Why this nominee is disqualified"
            maxLength={280}
          />
          <div className="mt-2 flex gap-2">
            <Button
              size="sm"
              variant="danger"
              disabled={pending || reason.trim().length < 5}
              onClick={() => apply("disqualified")}
            >
              {pending ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
              ) : null}
              Confirm disqualification
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setDisqualifying(false)}
            >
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
    </div>
  );
}
