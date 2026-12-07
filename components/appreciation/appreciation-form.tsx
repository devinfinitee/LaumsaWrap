"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  Check,
  Loader2,
  LockKeyhole,
  MessageSquareHeart,
} from "lucide-react";
import type {
  CampaignSettings,
  DirectoryStudent,
} from "@/types";
import {
  appreciationSchema,
  type AppreciationInput,
} from "@/lib/validations/schemas";
import { submitAppreciation } from "@/lib/actions/appreciation";
import { Button, ButtonLink } from "@/components/ui/button";
import {
  CheckboxField,
  TextAreaField,
  TextField,
} from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { StudentCombobox } from "@/components/questionnaire/student-combobox";
import { TurnstileWidget } from "@/components/questionnaire/turnstile";
import { cn } from "@/lib/utils/text";

type Sent = { visibility: "private" | "public"; recipientName: string };

export function AppreciationForm({
  settings,
  siteKey,
  enabled,
}: {
  settings: CampaignSettings;
  siteKey: string;
  enabled: boolean;
}) {
  const [recipient, setRecipient] = useState<DirectoryStudent | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [startedAt] = useState(() => Date.now());

  const form = useForm<AppreciationInput>({
    resolver: zodResolver(appreciationSchema),
    mode: "onTouched",
    defaultValues: {
      recipientName: "",
      recipientProfileId: null,
      senderName: "",
      senderStudentId: "",
      body: "",
      isAnonymous: false,
      visibility: settings.appreciation_public_enabled ? "public" : "private",
      consent: false,
      company: "",
      startedAt,
    },
  });

  const { errors } = form.formState;
  const values = form.watch();
  const visibility = values.visibility;
  const isAnonymous = values.isAnonymous;

  useEffect(() => {
    form.setValue("startedAt", startedAt);
  }, [form, startedAt]);

  useEffect(() => {
    form.setValue("recipientProfileId", recipient?.id ?? null);
    if (recipient) form.setValue("recipientName", recipient.full_name);
  }, [form, recipient]);

  useEffect(() => {
    if (isAnonymous) form.setValue("consent", values.consent);
  }, [form, isAnonymous, values.consent]);

  const onSubmit = form.handleSubmit(
    async (formValues) => {
      if (submitting) return;
      setSubmitting(true);
      setServerError(null);

      const result = await submitAppreciation({
        ...formValues,
        recipientProfileId: recipient?.id ?? null,
        recipientName: recipient?.full_name ?? formValues.recipientName,
        turnstileToken,
      });

      setSubmitting(false);

      if (!result.ok) {
        setServerError(result.error.message);
        for (const [path, message] of Object.entries(
          result.error.fieldErrors ?? {},
        )) {
          form.setError(path as keyof AppreciationInput, {
            type: "server",
            message,
          });
        }
        return;
      }

      setSent({
        visibility: result.data.visibility,
        recipientName: recipient?.full_name ?? formValues.recipientName,
      });
      form.reset();
      setRecipient(null);
    },
    () => {
      const first = document.querySelector<HTMLElement>("[aria-invalid='true']");
      first?.focus();
    },
  );

  if (sent) {
    return (
      <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-6 sm:p-8">
        <div className="flex size-12 items-center justify-center rounded-full bg-gold/30">
          <Check className="size-5 text-[#6b531f]" aria-hidden />
        </div>
        <h2 className="mt-5 font-display text-[22px] font-semibold leading-tight">
          {sent.visibility === "public"
            ? "Sent for review."
            : `Sent to ${sent.recipientName.split(" ")[0]}.`}
        </h2>
        <p className="mt-2 max-w-md text-[13.5px] leading-relaxed text-on-surface-variant">
          {sent.visibility === "public"
            ? "A moderator reads every public message before it appears on the wall. That usually takes a day. If it is approved, your words go up as written."
            : "It stays private. If they have taken part, it can appear in their Wrapped. Otherwise only the campaign team can read it."}
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/appreciation">Back to the wall</ButtonLink>
          <Button
            variant="secondary"
            onClick={() => {
              setSent(null);
              setTurnstileToken("");
            }}
          >
            Write another
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <input
        type="text"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute left-[-9999px] h-px w-px opacity-0"
        {...form.register("company")}
      />

      {!enabled ? (
        <Notice tone="warning" title="Not connected yet">
          The database is not configured, so this form cannot submit. Everything
          else works for review.
        </Notice>
      ) : null}

      {serverError ? (
        <Notice tone="error" role="alert">
          {serverError}
        </Notice>
      ) : null}

      <fieldset className="space-y-2">
        <legend className="text-[13px] font-semibold text-on-surface">
          Who is this for?
        </legend>
        {recipient ? (
          <div className="flex items-center justify-between gap-3 rounded-md border border-outline-variant bg-surface-container px-3.5 py-3">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium">
                {recipient.full_name}
              </p>
              <p className="text-[11px] text-on-surface-variant">
                {recipient.level_label || "From the student directory"}
              </p>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setRecipient(null);
                form.setValue("recipientName", "");
                form.setValue("recipientProfileId", null);
              }}
            >
              Change
            </Button>
          </div>
        ) : (
          <>
            <StudentCombobox
              onSelect={(student, freeText) => {
                if (student) {
                  setRecipient(student);
                  form.setValue("recipientName", student.full_name);
                  form.clearErrors("recipientName");
                  return;
                }
                if (freeText) {
                  form.setValue("recipientName", freeText);
                  form.setValue("recipientProfileId", null);
                  void form.trigger("recipientName");
                }
              }}
            />
            <p className="text-[11.5px] leading-relaxed text-on-surface-variant">
              {form.watch("recipientName") && !recipient
                ? `Sending to “${form.watch("recipientName")}”. They are not on the student list, so this stays with the campaign team.`
                : "Search the student directory, or type a full name."}
            </p>
            {errors.recipientName?.message ? (
              <p
                role="alert"
                className="text-[11.5px] font-medium text-on-error-container"
              >
                {errors.recipientName.message}
              </p>
            ) : null}
          </>
        )}
      </fieldset>

      <TextAreaField
        label="Your message"
        placeholder="You noticed when I went quiet and checked on me without making it a thing. I have not forgotten."
        maxLength={600}
        error={errors.body?.message}
        hint={`${values.body.length}/600 · Write it the way you would say it.`}
        {...form.register("body")}
      />

      <fieldset className="space-y-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
        <legend className="px-1 text-[13px] font-semibold text-on-surface">
          Who should see it?
        </legend>

        <label
          className={cn(
            "flex cursor-pointer gap-3 rounded-md border p-3 transition-colors",
            visibility === "public"
              ? "border-primary/40 bg-surface-container-lowest"
              : "border-outline-variant bg-transparent hover:border-outline",
            !settings.appreciation_public_enabled && "opacity-50",
          )}
        >
          <input
            type="radio"
            value="public"
            className="mt-1"
            disabled={!settings.appreciation_public_enabled}
            {...form.register("visibility")}
          />
          <span>
            <span className="block text-[13px] font-medium">Public wall</span>
            <span className="mt-0.5 block text-[12px] leading-relaxed text-on-surface-variant">
              Reviewed by a moderator, then shown on the appreciation wall with
              your name, or anonymously if you prefer.
            </span>
            {!settings.appreciation_public_enabled ? (
              <span className="mt-1 block text-[12px] font-medium text-[#6b531f]">
                Public messages are paused right now.
              </span>
            ) : null}
          </span>
        </label>

        <label
          className={cn(
            "flex cursor-pointer gap-3 rounded-md border p-3 transition-colors",
            visibility === "private"
              ? "border-primary/40 bg-surface-container-lowest"
              : "border-outline-variant bg-transparent hover:border-outline",
          )}
        >
          <input
            type="radio"
            value="private"
            className="mt-1"
            {...form.register("visibility")}
          />
          <span>
            <span className="flex items-center gap-1.5 text-[13px] font-medium">
              Just for them
              <LockKeyhole
                className="size-3.5 text-on-surface-variant"
                aria-hidden
              />
            </span>
            <span className="mt-0.5 block text-[12px] leading-relaxed text-on-surface-variant">
              Never published. If they took part, it can appear in their personal
              Wrapped. Otherwise only the campaign team can read it.
            </span>
          </span>
        </label>
      </fieldset>

      <div className="space-y-4">
        <CheckboxField
          label="Send this anonymously"
          description="Your name is not stored with the message. If you send anonymously, the recipient cannot tell who wrote it."
          error={errors.isAnonymous?.message}
          {...form.register("isAnonymous")}
        />

        {!isAnonymous ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Your name"
              autoComplete="name"
              placeholder="Chidera O."
              error={errors.senderName?.message}
              {...form.register("senderName")}
            />
            <TextField
              label="Matric number (optional)"
              hint="Links this to your profile, so it can show in their Wrapped."
              autoComplete="off"
              spellCheck={false}
              error={errors.senderStudentId?.message}
              {...form.register("senderStudentId")}
            />
          </div>
        ) : null}
      </div>

      {visibility === "public" ? (
        <div className="rounded-lg border border-outline-variant bg-surface-container-low p-4">
          <CheckboxField
            label="I agree for this message to be published on the appreciation wall if approved."
            description={`Consent version ${settings.consent_version}. Recorded with a timestamp. You can ask for it to be removed later.`}
            error={errors.consent?.message}
            {...form.register("consent")}
          />
        </div>
      ) : null}

      <TurnstileWidget siteKey={siteKey} onToken={setTurnstileToken} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-1.5 text-[11px] text-on-surface-variant">
          <MessageSquareHeart className="size-3.5" aria-hidden />
          One message at a time. Be kind, be specific.
        </p>
        <Button
          type="submit"
          size="lg"
          disabled={
            submitting ||
            !enabled ||
            (Boolean(siteKey) && !turnstileToken) ||
            (visibility === "public" && !settings.appreciation_public_enabled)
          }
          aria-busy={submitting}
        >
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Sending…
            </>
          ) : (
            <>
              Send appreciation
              <ArrowRight className="size-4" aria-hidden />
            </>
          )}
        </Button>
      </div>

      {settings.anonymous_appreciations_enabled ? null : (
        <p className="text-right text-[11px] text-on-surface-variant">
          Anonymous messages are paused for this campaign.
        </p>
      )}
    </form>
  );
}
