"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { extractWrappedToken } from "@/lib/utils/wrapped-link";

export function WrappedLookupForm() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = extractWrappedToken(value);
    if (token.length < 20) {
      setError("Paste the full link from the end of the questionnaire.");
      return;
    }
    setError(null);
    router.push(`/wrapped/${encodeURIComponent(token)}`);
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <TextField
        label="Your personal link"
        placeholder="https://…/wrapped/…"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        error={error ?? undefined}
        hint="You can paste the whole link or just the long code at the end."
        autoComplete="off"
        spellCheck={false}
      />
      <Button type="submit" className="w-full">
        Open my Wrapped
        <ArrowRight className="size-4" aria-hidden />
      </Button>
    </form>
  );
}
