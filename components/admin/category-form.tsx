"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { AwardCategory } from "@/types";
import { saveCategoryAction } from "@/lib/actions/admin";
import { WRAPPED_SLIDE_LABELS } from "@/lib/settings";
import { isoToLagosInput } from "@/lib/utils/datetime";
import { Button } from "@/components/ui/button";
import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

export function CategoryForm({ category }: { category?: AwardCategory }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  const [values, setValues] = useState({
    slug: category?.slug ?? "",
    name: category?.name ?? "",
    meaning: category?.meaning ?? "",
    sortOrder: String(category?.sort_order ?? 99),
    isActive: category?.is_active ?? true,
    isOptional: category?.is_optional ?? true,
    selectionMode: category?.selection_mode ?? ("admin" as const),
    votingEnabled: category?.voting_enabled ?? false,
    votingOpensAt: isoToLagosInput(category?.voting_opens_at ?? null),
    votingClosesAt: isoToLagosInput(category?.voting_closes_at ?? null),
    resultsVisible: category?.results_visible ?? false,
    wrappedSlideKey: category?.wrapped_slide_key ?? "",
  });

  function set<K extends keyof typeof values>(key: K, value: (typeof values)[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setFieldErrors({});

    startTransition(async () => {
      const result = await saveCategoryAction({
        id: category?.id,
        ...values,
      });

      if (!result.ok) {
        setError(result.error.message);
        setFieldErrors(result.error.fieldErrors ?? {});
        return;
      }

      setMessage(category ? "Award saved." : "Award created.");
      router.refresh();
      if (!category) router.push(`/admin/awards?edit=${values.slug}`);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {error ? (
        <Notice tone="error" role="alert">
          {error}
        </Notice>
      ) : null}
      {message ? (
        <Notice tone="success" role="status">
          {message}
        </Notice>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label="Name"
          value={values.name}
          onChange={(event) => set("name", event.target.value)}
          error={fieldErrors.name}
          required
        />
        <TextField
          label="Slug"
          value={values.slug}
          onChange={(event) => set("slug", event.target.value.toLowerCase())}
          error={fieldErrors.slug}
          hint="Used in the page address. Lowercase, hyphens."
          required
        />
      </div>

      <TextAreaField
        label="What it means"
        value={values.meaning}
        onChange={(event) => set("meaning", event.target.value)}
        error={fieldErrors.meaning}
        maxLength={240}
        className="min-h-20"
        required
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <TextField
          label="Order"
          type="number"
          min={0}
          max={999}
          value={values.sortOrder}
          onChange={(event) => set("sortOrder", event.target.value)}
          error={fieldErrors.sortOrder}
        />
        <SelectField
          label="How it is decided"
          value={values.selectionMode}
          onChange={(event) =>
            set("selectionMode", event.target.value as typeof values.selectionMode)
          }
        >
          <option value="admin">Social Director</option>
          <option value="public_vote">Student vote</option>
          <option value="both">Shortlist + student vote</option>
        </SelectField>
        <SelectField
          label="Legacy card style key"
          hint="Optional. Every filled category appears on the card; this only keeps the original style and the Human Meme label."
          value={values.wrappedSlideKey}
          onChange={(event) => set("wrappedSlideKey", event.target.value)}
          error={fieldErrors.wrappedSlideKey}
        >
          <option value="">Default style</option>
          {(
            [
              "friend_of_the_year",
              "unexpected_connection",
              "human_meme",
              "academic_lifeline",
            ] as const
          ).map((key) => (
            <option key={key} value={key}>
              {WRAPPED_SLIDE_LABELS[key]}
            </option>
          ))}
        </SelectField>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label="Voting opens (Lagos)"
          type="datetime-local"
          value={values.votingOpensAt}
          onChange={(event) => set("votingOpensAt", event.target.value)}
          error={fieldErrors.votingOpensAt}
        />
        <TextField
          label="Voting closes (Lagos)"
          type="datetime-local"
          value={values.votingClosesAt}
          onChange={(event) => set("votingClosesAt", event.target.value)}
          error={fieldErrors.votingClosesAt}
        />
      </div>

      <div className="grid gap-2 rounded-xl border border-outline-variant bg-surface-container-low/60 p-3 sm:grid-cols-2">
        <CheckboxField
          label="Active"
          description="Show this award on the site."
          checked={values.isActive}
          onChange={(event) => set("isActive", event.target.checked)}
        />
        <CheckboxField
          label="Optional"
          description="Participants may skip it."
          checked={values.isOptional}
          onChange={(event) => set("isOptional", event.target.checked)}
        />
        <CheckboxField
          label="Voting enabled"
          description="Allow votes for this award."
          checked={values.votingEnabled}
          onChange={(event) => set("votingEnabled", event.target.checked)}
        />
        <CheckboxField
          label="Results visible"
          description="Show counts once results are revealed."
          checked={values.resultsVisible}
          onChange={(event) => set("resultsVisible", event.target.checked)}
        />
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : category ? "Save award" : "Create award"}
      </Button>
    </form>
  );
}
