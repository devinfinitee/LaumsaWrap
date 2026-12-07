"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ShareButton({
  path,
  title,
  label = "Share",
}: {
  path: string;
  title: string;
  label?: string;
}) {
  const [done, setDone] = useState(false);

  async function share() {
    const url =
      typeof window === "undefined"
        ? path
        : new URL(path, window.location.origin).toString();

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // Fall through to copying the link.
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setDone(true);
      window.setTimeout(() => setDone(false), 2000);
    } catch {
      // Nothing else we can do without clipboard access.
    }
  }

  return (
    <Button variant="secondary" size="sm" onClick={() => void share()}>
      {done ? (
        <Check className="size-3.5" aria-hidden />
      ) : (
        <Share2 className="size-3.5" aria-hidden />
      )}
      {done ? "Link copied" : label}
    </Button>
  );
}
