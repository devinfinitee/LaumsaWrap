"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import type { AcademicLevel, AwardCategory } from "@/types";
import { createNomineeAction } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

export function CreateNomineeForm({
  categories,
  levels,
}: {
  categories: AwardCategory[];
  levels: AcademicLevel[];
}) {
  const [categoryId, setCategoryId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [levelCode, setLevelCode] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await createNomineeAction({
        categoryId,
        displayName,
        levelCode: levelCode || undefined,
      });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setMessage(`${displayName} added to the shortlist.`);
      setDisplayName("");
    });
  }

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-3">
        <SelectField
          label="Award"
          value={categoryId}
          onChange={(event) => setCategoryId(event.target.value)}
          required
        >
          <option value="">Choose an award</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </SelectField>

        <TextField
          label="Nominee name"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          placeholder="Full name"
          required
        />

        <SelectField
          label="Level (optional)"
          value={levelCode}
          onChange={(event) => setLevelCode(event.target.value)}
        >
          <option value="">Not specified</option>
          {levels.map((level) => (
            <option key={level.id} value={level.code}>
              {level.label}
            </option>
          ))}
        </SelectField>
      </div>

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

      <Button
        type="submit"
        size="sm"
        disabled={pending || !categoryId || displayName.trim().length < 2}
      >
        <Plus className="size-3.5" aria-hidden />
        {pending ? "Adding…" : "Add nominee"}
      </Button>
    </form>
  );
}
