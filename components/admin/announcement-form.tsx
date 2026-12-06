"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Announcement } from "@/types";
import { saveAnnouncementAction } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

const KINDS: Array<Announcement["kind"]> = [
  "launch",
  "deadline",
  "nominees",
  "winners",
  "appreciation",
  "general",
];

export function AnnouncementForm({
  announcement,
}: {
  announcement?: Announcement;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [values, setValues] = useState({
    title: announcement?.title ?? "",
    body: announcement?.body ?? "",
    kind: announcement?.kind ?? ("general" as Announcement["kind"]),
    isPublished: announcement?.is_published ?? false,
    pinned: announcement?.pinned ?? false,
  });

  function set<K extends keyof typeof values>(key: K, value: (typeof values)[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);

    startTransition(async () => {
      const result = await saveAnnouncementAction({
        id: announcement?.id,
        ...values,
      });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setMessage(values.isPublished ? "Published to the site." : "Saved as draft.");
      router.refresh();
      if (!announcement) {
        setValues({
          title: "",
          body: "",
          kind: "general",
          isPublished: false,
          pinned: false,
        });
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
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

      <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
        <TextField
          label="Title"
          value={values.title}
          maxLength={140}
          onChange={(event) => set("title", event.target.value)}
          required
        />
        <SelectField
          label="Type"
          value={values.kind}
          onChange={(event) =>
            set("kind", event.target.value as Announcement["kind"])
          }
          className="capitalize"
        >
          {KINDS.map((kind) => (
            <option key={kind} value={kind} className="capitalize">
              {kind}
            </option>
          ))}
        </SelectField>
      </div>

      <TextAreaField
        label="Body"
        value={values.body}
        maxLength={4000}
        onChange={(event) => set("body", event.target.value)}
        className="min-h-28"
        required
      />

      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <CheckboxField
          label="Published"
          description="Visible on the site."
          checked={values.isPublished}
          onChange={(event) => set("isPublished", event.target.checked)}
        />
        <CheckboxField
          label="Pinned"
          description="Shown first."
          checked={values.pinned}
          onChange={(event) => set("pinned", event.target.checked)}
        />
      </div>

      <Button type="submit" disabled={pending}>
        {pending
          ? "Saving…"
          : announcement
            ? "Save announcement"
            : "Create announcement"}
      </Button>
    </form>
  );
}
