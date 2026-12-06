"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Loader2, LockKeyhole, Vote } from "lucide-react";
import type { PublicNominee } from "@/types";
import { castVote } from "@/lib/actions/voting";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { extractWrappedToken } from "@/lib/utils/wrapped-link";
import { cn } from "@/lib/utils/text";

const TOKEN_KEY = "fw-vote-token";

export function VotePanel({
  categorySlug,
  categoryName,
  nominees,
}: {
  categorySlug: string;
  categoryName: string;
  nominees: PublicNominee[];
}) {
  const [token, setToken] = useState("");
  const [choice, setChoice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [votedFor, setVotedFor] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(TOKEN_KEY);
      if (saved) setToken(saved);
    } catch {
      // Storage can be blocked. Typing the link still works.
    }
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!choice) {
      setError("Choose one nominee before submitting.");
      return;
    }

    const cleaned = extractWrappedToken(token);
    if (cleaned.length < 20) {
      setFieldErrors({ token: "Paste the full link from your Wrapped" });
      setError(null);
      return;
    }

    setSubmitting(true);
    setError(null);
    setFieldErrors({});

    const result = await castVote({
      token: cleaned,
      categorySlug,
      nomineeId: choice,
    });

    setSubmitting(false);

    if (!result.ok) {
      setError(result.error.message);
      setFieldErrors(result.error.fieldErrors ?? {});
      return;
    }

    try {
      window.sessionStorage.setItem(TOKEN_KEY, cleaned);
    } catch {
      // Ignore storage failures.
    }

    const winner = nominees.find((nominee) => nominee.id === choice);
    setVotedFor(winner?.display_name ?? null);
  }

  if (votedFor) {
    return (
      <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-6">
        <div className="flex size-11 items-center justify-center rounded-full bg-gold/30">
          <Check className="size-5 text-[#6b531f]" aria-hidden />
        </div>
        <h2 className="mt-4 font-display text-[20px] font-semibold">
          Vote recorded.
        </h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-on-surface-variant">
          You voted for <span className="font-medium">{votedFor}</span> in{" "}
          {categoryName}. One vote per award, so this cannot be changed.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href="/awards"
            className="inline-flex h-10 items-center rounded-full bg-primary px-4 text-[13px] font-medium text-on-primary hover:bg-[#4f1c28]"
          >
            Vote in another award
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="rounded-lg border border-outline-variant bg-surface-container-lowest p-5 sm:p-6"
      noValidate
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex size-8 items-center justify-center rounded-full bg-secondary-container text-primary">
          <Vote className="size-4" aria-hidden />
        </div>
        <div>
          <h2 className="font-display text-[19px] font-semibold">
            Cast your vote
          </h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-on-surface-variant">
            Your personal Wrapped link is your ballot. One vote for this award.
          </p>
        </div>
      </div>

      <fieldset className="mt-5 space-y-2">
        <legend className="mb-2 text-[13px] font-semibold">Nominees</legend>
        {nominees.map((nominee) => {
          const active = choice === nominee.id;
          return (
            <label
              key={nominee.id}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-md border px-3.5 py-3 transition-colors",
                active
                  ? "border-primary/40 bg-surface-container-low"
                  : "border-outline-variant hover:border-outline",
              )}
            >
              <input
                type="radio"
                name="nominee"
                value={nominee.id}
                checked={active}
                onChange={() => {
                  setChoice(nominee.id);
                  setError(null);
                }}
                className="size-4 shrink-0"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-medium">
                  {nominee.display_name}
                </span>
                {nominee.level_label ? (
                  <span className="block font-mono text-[10.5px] uppercase tracking-[0.08em] text-on-surface-variant">
                    {nominee.level_label}
                  </span>
                ) : null}
              </span>
              {active ? (
                <Check className="size-4 shrink-0 text-primary" aria-hidden />
              ) : null}
            </label>
          );
        })}
      </fieldset>

      <div className="mt-5 border-t border-outline-variant pt-5">
        <TextField
          label="Your personal link"
          placeholder="https://…/wrapped/…"
          value={token}
          onChange={(event) => setToken(event.target.value)}
          error={fieldErrors.token}
          hint="The long link you saved after the questionnaire. It stays in this tab only."
          autoComplete="off"
          spellCheck={false}
          inputMode="url"
        />
        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-on-surface-variant">
          <LockKeyhole className="size-3" aria-hidden />
          We never post or display your link.
        </p>
      </div>

      {error ? (
        <Notice tone="error" role="alert" className="mt-4">
          {error}
        </Notice>
      ) : null}

      <Button
        type="submit"
        size="lg"
        className="mt-5 w-full"
        disabled={submitting || nominees.length === 0}
        aria-busy={submitting}
      >
        {submitting ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Recording…
          </>
        ) : (
          "Submit my vote"
        )}
      </Button>
    </form>
  );
}
