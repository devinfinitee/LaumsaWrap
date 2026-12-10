"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils/text";

/**
 * Copies a full URL built from the current origin. Used on the wraps desk so an
 * administrator can take a card link straight to a chat or social post.
 */
export function CopyLinkButton({
  path,
  label = "Copy link",
  className,
  disabled = false,
  disabledReason,
}: {
  path: string;
  label?: string;
  className?: string;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function copy() {
    setError(null);
    try {
      const url = new URL(path, window.location.origin).toString();
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Could not copy. Select the link and copy it manually.");
    }
  }

  return (
    <span className={cn("inline-flex flex-col", className)}>
      <button
        type="button"
        onClick={() => void copy()}
        disabled={disabled}
        title={disabled ? disabledReason : "Copy the full link"}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-md border border-outline-variant px-2.5 text-[12px] font-medium",
          disabled
            ? "cursor-not-allowed text-on-surface-variant/50"
            : "text-on-surface hover:border-primary hover:text-primary",
        )}
      >
        {copied ? (
          <Check className="size-3.5" aria-hidden />
        ) : (
          <Copy className="size-3.5" aria-hidden />
        )}
        {copied ? "Copied" : label}
      </button>
      {error ? (
        <span role="alert" className="mt-1 text-[10.5px] text-on-error-container">
          {error}
        </span>
      ) : null}
    </span>
  );
}
