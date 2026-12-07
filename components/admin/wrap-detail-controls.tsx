"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Flag } from "lucide-react";
import type { WrapStatus } from "@/lib/data/wraps";
import { setWrapListingAction } from "@/lib/actions/wraps";
import { Button } from "@/components/ui/button";

export function WrapDetailControls({
  wrapId,
  status,
  hasConsent,
}: {
  wrapId: string;
  status: WrapStatus;
  hasConsent: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function run(action: "publish" | "unpublish" | "hide", reason = "") {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await setWrapListingAction({ wrapId, action, reason });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setMessage(`${action} saved.`);
      router.refresh();
    });
  }

  function hide() {
    const reason = window.prompt(
      "Why is this wrap being hidden? This is shown to admins.",
      "Hidden by an administrator",
    );
    if (reason === null) return;
    run("hide", reason.trim());
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {status !== "published" ? (
          <Button
            onClick={() => run("publish")}
            disabled={pending || !hasConsent}
            title={
              hasConsent
                ? undefined
                : "The participant has not consented to publication"
            }
          >
            <Eye className="size-4" aria-hidden />
            Publish
          </Button>
        ) : (
          <Button
            variant="secondary"
            onClick={() => run("unpublish")}
            disabled={pending}
          >
            <EyeOff className="size-4" aria-hidden />
            Unpublish
          </Button>
        )}
        {status !== "hidden" ? (
          <Button variant="ghost" onClick={hide} disabled={pending}>
            <Flag className="size-4" aria-hidden />
            Hide
          </Button>
        ) : null}
      </div>
      {!hasConsent ? (
        <p className="text-[11.5px] text-on-surface-variant">
          Publishing is blocked: no recorded publication consent.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-[12px] font-medium text-on-error-container">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-[12px] font-medium text-primary">{message}</p>
      ) : null}
    </div>
  );
}
