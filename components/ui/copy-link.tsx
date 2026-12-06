"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CopyLink({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      const input = document.getElementById("wrapped-link") as HTMLInputElement | null;
      if (input) {
        input.select();
        document.execCommand("copy");
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      }
    }
  }

  return (
    <div className="flex items-center gap-2 rounded-md border border-outline-variant bg-surface-container-low p-1.5 pl-3">
      <input
        id="wrapped-link"
        readOnly
        value={value}
        onFocus={(event) => event.currentTarget.select()}
        aria-label="Your personal Wrapped link"
        className="min-w-0 flex-1 bg-transparent font-mono text-[11px] text-on-surface-variant focus:outline-none"
      />
      <Button
        size="sm"
        variant={copied ? "gold" : "secondary"}
        onClick={() => void copy()}
        aria-live="polite"
      >
        {copied ? (
          <>
            <Check className="size-3.5" aria-hidden />
            Copied
          </>
        ) : (
          <>
            <Copy className="size-3.5" aria-hidden />
            Copy
          </>
        )}
      </Button>
    </div>
  );
}
