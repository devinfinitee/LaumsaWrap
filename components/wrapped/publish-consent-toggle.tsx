"use client";

import { useId, useState, useTransition } from "react";
import { setWrappedPublishConsent } from "@/lib/actions/wrapped-consent";
import { cn } from "@/lib/utils/text";

export function PublishConsentToggle({
  token,
  initialConsented,
  initialPublished,
}: {
  token: string;
  initialConsented: boolean;
  initialPublished: boolean;
}) {
  const [consented, setConsented] = useState(initialConsented);
  const [published, setPublished] = useState(initialPublished);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const labelId = useId();
  const descriptionId = useId();
  const statusId = useId();

  function toggle() {
    const next = !consented;
    setError(null);
    startTransition(async () => {
      const result = await setWrappedPublishConsent({
        token,
        consented: next,
      });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setConsented(result.data.consented);
      setPublished(result.data.published);
    });
  }

  const status = consented
    ? published
      ? "Live in the public gallery."
      : "Consent saved. The team can publish it."
    : "Private. Only people with this link can open it.";

  return (
    <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p
            id={labelId}
            className="text-[13.5px] font-medium text-on-surface"
          >
            Publish my Wrapped
          </p>
          <p
            id={descriptionId}
            className="mt-1 text-[11.5px] leading-relaxed text-on-surface-variant"
          >
            Off by default. When on, your cards can appear in the public
            gallery. Your matric number, email, and private messages stay
            hidden. You can turn this off at any time.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={consented}
          aria-labelledby={labelId}
          aria-describedby={descriptionId}
          disabled={pending}
          onClick={toggle}
          className={cn(
            "mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-container-lowest",
            consented
              ? "border-primary bg-primary"
              : "border-outline-variant bg-surface-container-high",
            pending ? "cursor-progress opacity-60" : "cursor-pointer",
          )}
        >
          <span
            aria-hidden
            className={cn(
              "block size-4 rounded-full bg-surface-container-lowest shadow-sm transition-transform motion-reduce:transition-none",
              consented ? "translate-x-6" : "translate-x-1",
            )}
          />
        </button>
      </div>

      <p
        id={statusId}
        aria-live="polite"
        className={cn(
          "mt-3 text-[11.5px] leading-relaxed",
          consented ? "text-primary" : "text-on-surface-variant",
        )}
      >
        {pending ? "Saving…" : status}
      </p>

      {error ? (
        <p
          role="alert"
          className="mt-1.5 text-[11.5px] font-medium leading-relaxed text-on-error-container"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
