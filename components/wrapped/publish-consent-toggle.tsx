"use client";

import { useState, useTransition } from "react";
import { setParticipantWrapConsent } from "@/lib/actions/wraps";

export function PublishConsentToggle({
  token,
  initialConsent,
}: {
  token: string;
  initialConsent: boolean;
}) {
  const [enabled, setEnabled] = useState(initialConsent);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !enabled;
    setEnabled(next);
    setError(null);
    startTransition(async () => {
      const result = await setParticipantWrapConsent({ token, consent: next });
      if (!result.ok) {
        setEnabled(!next);
        setError(result.error.message);
      }
    });
  }

  return (
    <section className="mt-7 rounded-lg border border-outline-variant bg-surface-container-lowest p-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-[17px] font-semibold text-deep-espresso">Public gallery</h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-on-surface-variant">
            Allow the campaign team to feature your Wrapped in the public gallery. An admin reviews it before it appears. You can turn this off at any time.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Allow my Wrapped to appear in the public gallery"
          disabled={pending}
          onClick={toggle}
          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60 ${enabled ? "bg-primary" : "bg-outline-variant"}`}
        >
          <span className={`absolute top-1 size-5 rounded-full bg-white shadow transition-transform ${enabled ? "translate-x-6" : "translate-x-1"}`} />
        </button>
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-on-surface-variant">
        {enabled ? "Consent recorded. The campaign may review this Wrapped for the public gallery." : "Off by default. Your Wrapped stays private unless you turn this on."}
      </p>
      {pending ? <p role="status" className="mt-2 text-[11px] text-on-surface-variant">Saving…</p> : null}
      {error ? <p role="alert" className="mt-2 text-[11px] text-on-error-container">{error}</p> : null}
    </section>
  );
}
