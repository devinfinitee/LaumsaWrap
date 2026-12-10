"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { CampaignSettings, WrappedSlideKey } from "@/types";
import { saveSettingsAction } from "@/lib/actions/admin";
import { WRAPPED_SLIDE_LABELS } from "@/lib/settings";
import { isoToLagosInput } from "@/lib/utils/datetime";
import { Button } from "@/components/ui/button";
import {
  CheckboxField,
  SelectField,
  TextField,
} from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";

const AWARD_SLIDE_KEYS = [
  "friend_of_the_year",
  "unexpected_connection",
  "human_meme",
  "academic_lifeline",
] as const satisfies readonly WrappedSlideKey[];

const SUPPORT_SLIDE_KEYS = [
  "cover",
  "photos",
  "appreciation",
  "closing",
] as const satisfies readonly WrappedSlideKey[];

export function SettingsForm({ settings }: { settings: CampaignSettings }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  const [values, setValues] = useState({
    association_name: settings.association_name,
    association_full_name: settings.association_full_name,
    social_director: settings.social_director,
    contact_email: settings.contact_email,
    questionnaire_status: settings.questionnaire_status,
    questionnaire_closes_at: isoToLagosInput(settings.questionnaire_closes_at),
    voting_enabled: settings.voting_enabled,
    voting_opens_at: isoToLagosInput(settings.voting_opens_at),
    voting_closes_at: isoToLagosInput(settings.voting_closes_at),
    results_visible: settings.results_visible,
    results_revealed_at: isoToLagosInput(settings.results_revealed_at),
    wrapped_enabled: settings.wrapped_enabled,
    wrapped_slides: settings.wrapped_slides,
    comedy_slide_label: settings.comedy_slide_label,
    card_requires_full_questionnaire: settings.card_requires_full_questionnaire,
    directory_search_enabled: settings.directory_search_enabled,
    nominations_minimum: String(settings.nominations_minimum),
    appreciation_public_enabled: settings.appreciation_public_enabled,
    anonymous_appreciations_enabled: settings.anonymous_appreciations_enabled,
  });

  function set<K extends keyof typeof values>(key: K, value: (typeof values)[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function toggleSlide(key: WrappedSlideKey) {
    setValues((current) => {
      const list = current.wrapped_slides.includes(key)
        ? current.wrapped_slides.filter((item) => item !== key)
        : [...current.wrapped_slides, key];
      return { ...current, wrapped_slides: list };
    });
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setFieldErrors({});

    startTransition(async () => {
      const result = await saveSettingsAction(values);
      if (!result.ok) {
        setError(result.error.message);
        setFieldErrors(result.error.fieldErrors ?? {});
        return;
      }
      setMessage("Campaign settings saved.");
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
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

      <fieldset className="space-y-3">
        <legend className="text-[11px] uppercase tracking-[0.16em] text-on-surface-variant">
          Identity
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Short name"
            value={values.association_name}
            onChange={(event) => set("association_name", event.target.value)}
            error={fieldErrors.association_name}
            maxLength={60}
          />
          <TextField
            label="Full name"
            value={values.association_full_name}
            onChange={(event) => set("association_full_name", event.target.value)}
            error={fieldErrors.association_full_name}
            maxLength={120}
            placeholder="Lagos University Medical Students' Association"
          />
          <TextField
            label="Social Director"
            value={values.social_director}
            onChange={(event) => set("social_director", event.target.value)}
            error={fieldErrors.social_director}
            maxLength={80}
          />
          <TextField
            label="Contact email"
            type="email"
            value={values.contact_email}
            onChange={(event) => set("contact_email", event.target.value)}
            error={fieldErrors.contact_email}
            placeholder="Optional but recommended"
          />
        </div>
      </fieldset>

      <fieldset className="space-y-3 border-t border-outline-variant pt-5">
        <legend className="text-[11px] uppercase tracking-[0.16em] text-on-surface-variant">
          Nomination window
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField
            label="Status"
            value={values.questionnaire_status}
            onChange={(event) =>
              set(
                "questionnaire_status",
                event.target.value as CampaignSettings["questionnaire_status"],
              )
            }
            error={fieldErrors.questionnaire_status}
          >
            <option value="open">Open</option>
            <option value="scheduled">Scheduled</option>
            <option value="closed">Closed</option>
          </SelectField>
          <TextField
            label="Closes (Lagos)"
            type="datetime-local"
            value={values.questionnaire_closes_at}
            onChange={(event) => set("questionnaire_closes_at", event.target.value)}
            error={fieldErrors.questionnaire_closes_at}
            hint="Leave empty to keep it open until you close it manually."
          />
        </div>
      </fieldset>

      <fieldset className="space-y-3 border-t border-outline-variant pt-5">
        <legend className="text-[11px] uppercase tracking-[0.16em] text-on-surface-variant">
          Voting and results
        </legend>
        <CheckboxField
          label="Voting enabled"
          description="Master switch. Each award can still narrow its own window."
          checked={values.voting_enabled}
          onChange={(event) => set("voting_enabled", event.target.checked)}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Voting opens (Lagos)"
            type="datetime-local"
            value={values.voting_opens_at}
            onChange={(event) => set("voting_opens_at", event.target.value)}
            error={fieldErrors.voting_opens_at}
          />
          <TextField
            label="Voting closes (Lagos)"
            type="datetime-local"
            value={values.voting_closes_at}
            onChange={(event) => set("voting_closes_at", event.target.value)}
            error={fieldErrors.voting_closes_at}
          />
        </div>
        <CheckboxField
          label="Results visible"
          description="Show winners and vote counts on award pages."
          checked={values.results_visible}
          onChange={(event) => set("results_visible", event.target.checked)}
        />
        <TextField
          label="Reveal at (Lagos)"
          type="datetime-local"
          value={values.results_revealed_at}
          onChange={(event) => set("results_revealed_at", event.target.value)}
          error={fieldErrors.results_revealed_at}
          hint="Optional. Results stay hidden until this time even if visibility is on."
        />
      </fieldset>

      <fieldset className="space-y-3 border-t border-outline-variant pt-5">
        <legend className="text-[11px] uppercase tracking-[0.16em] text-on-surface-variant">
          Wrapped cards
        </legend>
        <CheckboxField
          label="Wrapped links are published"
          description="Turning this off makes every existing personal link return not-found."
          checked={values.wrapped_enabled}
          onChange={(event) => set("wrapped_enabled", event.target.checked)}
        />
        <div className="space-y-3">
          <p className="text-[11.5px] leading-relaxed text-on-surface-variant">
            Each award section stays together on one card: the award name, the
            nominee&apos;s name, their photo and the participant&apos;s line.
            Turning one off removes that whole section from every card.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {AWARD_SLIDE_KEYS.map((key) => (
              <CheckboxField
                key={key}
                label={`${WRAPPED_SLIDE_LABELS[key]} section`}
                checked={values.wrapped_slides.includes(key)}
                onChange={() => toggleSlide(key)}
              />
            ))}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {SUPPORT_SLIDE_KEYS.map((key) => (
              <CheckboxField
                key={key}
                label={WRAPPED_SLIDE_LABELS[key]}
                checked={values.wrapped_slides.includes(key)}
                onChange={() => toggleSlide(key)}
              />
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Comedy slide label"
            value={values.comedy_slide_label}
            onChange={(event) => set("comedy_slide_label", event.target.value)}
            error={fieldErrors.comedy_slide_label}
            maxLength={40}
            hint="What the Human Meme slide is called on cards."
          />
          <TextField
            label="Minimum nominations"
            type="number"
            min={1}
            max={12}
            value={values.nominations_minimum}
            onChange={(event) => set("nominations_minimum", event.target.value)}
            error={fieldErrors.nominations_minimum}
          />
        </div>
        <CheckboxField
          label="Require a full questionnaire for a card"
          description="Off means a card is generated even if slides are sparse."
          checked={values.card_requires_full_questionnaire}
          onChange={(event) =>
            set("card_requires_full_questionnaire", event.target.checked)
          }
        />
      </fieldset>

      <fieldset className="space-y-3 border-t border-outline-variant pt-5">
        <legend className="text-[11px] uppercase tracking-[0.16em] text-on-surface-variant">
          Privacy controls
        </legend>
        <CheckboxField
          label="Directory search enabled"
          description="Allows participants to find each other by name when nominating."
          checked={values.directory_search_enabled}
          onChange={(event) => set("directory_search_enabled", event.target.checked)}
        />
        <CheckboxField
          label="Public appreciation wall enabled"
          description="Off pauses new public messages. Existing approved messages stay up until removed."
          checked={values.appreciation_public_enabled}
          onChange={(event) =>
            set("appreciation_public_enabled", event.target.checked)
          }
        />
        <CheckboxField
          label="Anonymous appreciation messages enabled"
          checked={values.anonymous_appreciations_enabled}
          onChange={(event) =>
            set("anonymous_appreciations_enabled", event.target.checked)
          }
        />
      </fieldset>

      <div className="flex items-center gap-3 border-t border-outline-variant pt-5">
        <Button type="submit" disabled={pending} size="lg">
          {pending ? "Saving…" : "Save settings"}
        </Button>
        <p className="text-[11px] text-on-surface-variant">
          Saved to campaign_settings. Every key is read at request time.
        </p>
      </div>
    </form>
  );
}
