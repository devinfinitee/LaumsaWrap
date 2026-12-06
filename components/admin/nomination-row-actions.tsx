"use client";

import { useState, useTransition } from "react";
import { ArrowUpRight, Check, Loader2, X } from "lucide-react";
import {
  promoteNominationAction,
  setNominationStatusAction,
} from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

export function NominationRowActions({
  nominationId,
  status,
  canPromote,
}: {
  nominationId: string;
  status: string;
  canPromote: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [promoted, setPromoted] = useState(false);

  function setStatus(decision: "valid" | "invalid" | "pending") {
    setError(null);
    startTransition(async () => {
      const result = await setNominationStatusAction({ nominationId, decision });
      if (!result.ok) setError(result.error.message);
    });
  }

  function promote() {
    setError(null);
    startTransition(async () => {
      const result = await promoteNominationAction({ nominationId });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setPromoted(true);
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        <Button
          size="sm"
          variant={status === "valid" ? "primary" : "secondary"}
          disabled={pending}
          onClick={() => setStatus("valid")}
        >
          <Check className="size-3.5" aria-hidden />
          Valid
        </Button>
        <Button
          size="sm"
          variant={status === "invalid" ? "danger" : "secondary"}
          disabled={pending}
          onClick={() => setStatus("invalid")}
        >
          <X className="size-3.5" aria-hidden />
          Invalid
        </Button>
        {canPromote ? (
          <Button
            size="sm"
            variant="gold"
            disabled={pending || promoted}
            onClick={promote}
          >
            {pending ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
            ) : (
              <ArrowUpRight className="size-3.5" aria-hidden />
            )}
            {promoted ? "Promoted" : "Add to shortlist"}
          </Button>
        ) : null}
      </div>
      {error ? (
        <Notice tone="error" role="alert">
          {error}
        </Notice>
      ) : null}
    </div>
  );
}
