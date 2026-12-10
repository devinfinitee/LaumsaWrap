"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  useFieldArray,
  useForm,
  type FieldErrors,
  type FieldPath,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  LockKeyhole,
  Pencil,
  ShieldCheck,
  X,
} from "lucide-react";
import type {
  AcademicLevel,
  AwardCategory,
  CampaignSettings,
  DirectoryStudent,
} from "@/types";
import {
  questionnaireSchema,
  type QuestionnaireInput,
} from "@/lib/validations/schemas";
import { submitQuestionnaire } from "@/lib/actions/questionnaire";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CheckboxField,
  SelectField,
  TextField,
} from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { StudentCombobox } from "./student-combobox";
import { TurnstileWidget } from "./turnstile";
import { PhotoUploader, type DraftPhoto } from "./photo-uploader";
import {
  NominationPhotoInput,
  type NominationPhotoValue,
} from "./nomination-photo-input";
import { cn } from "@/lib/utils/text";

const STEP_LABELS = ["About you", "Nominations", "Photos", "Review"] as const;

export function QuestionnaireForm({
  categories,
  levels,
  settings,
  siteKey,
  submissionsEnabled,
}: {
  categories: AwardCategory[];
  levels: AcademicLevel[];
  settings: CampaignSettings;
  siteKey: string;
  submissionsEnabled: boolean;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [startedAt] = useState(() => Date.now());

  const form = useForm<QuestionnaireInput>({
    resolver: zodResolver(questionnaireSchema),
    mode: "onTouched",
    defaultValues: {
      fullName: "",
      levelCode: "",
      studentId: "",
      email: "",
      directoryOptIn: true,
      consent: false,
      nominations: [],
      publishConsent: false,
      publishAlias: "",
      company: "",
      startedAt,
    },
  });

  const { fields, append, remove, update } = useFieldArray({
    control: form.control,
    name: "nominations",
  });

  const values = form.watch();
  const errors = form.formState.errors;

  const inScopeLevels =
    settings.scope_levels.length > 0
      ? levels.filter((level) => settings.scope_levels.includes(level.code))
      : levels;

  useEffect(() => {
    form.setValue("startedAt", startedAt);
  }, [form, startedAt]);

  function scrollToTop() {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  }

  function goTo(next: number) {
    setServerError(null);
    setPhotoError(null);
    setStep(next);
    setOpenSlug(null);
    scrollToTop();
  }

  async function nextStep() {
    setServerError(null);
    if (step === 0) {
      const valid = await form.trigger([
        "fullName",
        "levelCode",
        "studentId",
        "email",
        "consent",
      ]);
      if (!valid) return;
      goTo(1);
      return;
    }

    if (step === 1) {
      if (fields.length < settings.nominations_minimum) {
        form.setError("nominations", {
          type: "manual",
          message: `Nominate at least ${settings.nominations_minimum} ${
            settings.nominations_minimum === 1 ? "person" : "people"
          } before continuing.`,
        });
        return;
      }
      const valid = await form.trigger("nominations");
      if (!valid) return;
      goTo(2);
      return;
    }

    if (step === 2) {
      if (photos.some((photo) => !photo.consent)) {
        setPhotoError(
          "Tick the consent box under each photo before continuing.",
        );
        return;
      }
      goTo(3);
    }
  }

  function selectedIndexFor(slug: string) {
    return fields.findIndex((field) => field.categorySlug === slug);
  }

  function handleSelect(
    category: AwardCategory,
    student: DirectoryStudent | null,
    freeText?: string,
  ) {
    const name = student?.full_name ?? freeText?.trim() ?? "";
    if (name.length < 2) return;

    const levelCode = student
      ? (inScopeLevels.find((level) => level.label === student.level_label)?.code ?? null)
      : null;

    const index = selectedIndexFor(category.slug);
    const note = index >= 0 ? (values.nominations[index]?.note ?? "") : "";

    const value = {
      categorySlug: category.slug,
      recipientName: name,
      recipientProfileId: student?.id ?? null,
      recipientLevelCode: levelCode,
      note,
      shareNote: false,
      photo: null,
    };

    if (index >= 0) update(index, value);
    else append(value);

    form.clearErrors("nominations");
    setOpenSlug(category.slug);
    void form.trigger("nominations");
  }

  function removeNomination(categorySlug: string) {
    const index = selectedIndexFor(categorySlug);
    if (index >= 0) remove(index);
    form.clearErrors("nominations");
    setOpenSlug(categorySlug);
  }

  const onSubmit = form.handleSubmit(
    async (formValues) => {
      if (submitting) return;
      setSubmitting(true);
      setServerError(null);

      const result = await submitQuestionnaire({
        ...formValues,
        photos: photos.map((photo) => ({
          dataUrl: photo.src,
          caption: photo.caption,
          consent: photo.consent,
        })),
        turnstileToken,
      });

      setSubmitting(false);

      if (!result.ok) {
        setServerError(result.error.message);
        const fieldErrors = result.error.fieldErrors;
        if (fieldErrors) {
          let goesToNominations = false;
          let goesToPhotos = false;
          for (const [path, message] of Object.entries(fieldErrors)) {
            form.setError(path as FieldPath<QuestionnaireInput>, {
              type: "server",
              message,
            });
            if (path.startsWith("nominations")) goesToNominations = true;
            if (path.startsWith("photos")) goesToPhotos = true;
          }
          if (goesToNominations) setStep(1);
          else if (goesToPhotos) setStep(2);
          else if (Object.keys(fieldErrors).length > 0) setStep(0);
        }
        scrollToTop();
        return;
      }

      router.push(
        `/participate/success?token=${encodeURIComponent(result.data.token)}`,
      );
    },
    (invalid: FieldErrors<QuestionnaireInput>) => {
      if (invalid.nominations) setStep(1);
      else if (invalid.photos) setStep(2);
      else setStep(0);
      scrollToTop();
    },
  );

  return (
    <form
      onSubmit={onSubmit}
      onKeyDown={(event) => {
        if (
          event.key === "Enter" &&
          step < 2 &&
          (event.target as HTMLElement).tagName === "INPUT"
        ) {
          event.preventDefault();
          void nextStep();
        }
      }}
      className="space-y-6"
      noValidate
    >
      <input
        type="text"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute left-[-9999px] h-px w-px opacity-0"
        {...form.register("company")}
      />

      <StepIndicator step={step} />

      {!submissionsEnabled ? (
        <Notice tone="warning" title="Preview mode">
          The database is not connected, so this form cannot submit yet. All
          fields and validation still work for review.
        </Notice>
      ) : null}

      {serverError ? (
        <Notice tone="error" role="alert">
          {serverError}
        </Notice>
      ) : null}

      <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-5 sm:p-7">
        {step === 0 ? (
          <div className="space-y-6">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-secondary-container px-3 py-1 text-on-secondary-container">
                <span aria-hidden className="size-1.5 rounded-full bg-primary" />
                <span className="font-mono text-[11px] uppercase tracking-[0.08em]">
                  Private by default · ~3 mins
                </span>
              </span>
              <h2 className="mt-4 font-display text-[clamp(1.5rem,3.5vw,2rem)] font-semibold leading-tight text-deep-espresso">
                First, tell us who is reflecting.
              </h2>
              <p className="mt-2 text-[13.5px] leading-relaxed text-on-surface-variant">
                We collect the minimum needed to keep one entry per student and
                to build your cards.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                label="Full name"
                placeholder="As it appears on your student record"
                autoComplete="name"
                error={errors.fullName?.message}
                containerClassName="sm:col-span-2"
                {...form.register("fullName")}
              />

              <SelectField
                label="Academic level"
                error={errors.levelCode?.message}
                defaultValue=""
                {...form.register("levelCode")}
              >
                <option value="" disabled>
                  Choose your level
                </option>
                {inScopeLevels.map((level) => (
                  <option key={level.id} value={level.code}>
                    {level.label}
                  </option>
                ))}
              </SelectField>

              <TextField
                label="Matric number"
                placeholder="e.g. 20/1234"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                error={errors.studentId?.message}
                hint="Used only to block duplicate entries."
                {...form.register("studentId")}
              />

              <TextField
                label="Email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@example.com"
                error={errors.email?.message}
                hint="Only used if the campaign needs to identify your entry."
                containerClassName="sm:col-span-2"
                {...form.register("email")}
              />
            </div>

            <div className="space-y-4 border-t border-outline-variant pt-5">
              <CheckboxField
                label="Let other participants find me when they nominate."
                description="Only your name and level appear in the search. You can ask the Social Director to remove you from the directory."
                error={errors.directoryOptIn?.message}
                {...form.register("directoryOptIn")}
              />

              <div>
                <CheckboxField
                  label="I understand this is my only entry, and that my questionnaire answers are private."
                  error={errors.consent?.message}
                  {...form.register("consent")}
                />
                <p className="mt-1.5 pl-7 text-[11.5px] text-on-surface-variant">
                  Read{" "}
                  <a
                    href="/privacy"
                    className="underline underline-offset-2 hover:text-primary"
                  >
                    how your data is handled
                  </a>
                  .
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-lg bg-warm-cream p-4">
              <LockKeyhole
                className="mt-0.5 size-4 shrink-0 text-primary"
                aria-hidden
              />
              <p className="text-[12.5px] leading-relaxed text-on-surface-variant">
                Names you enter here stay private to your own Wrapped cards and
                never become public award nominees automatically.
              </p>
            </div>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-[clamp(1.5rem,3.5vw,2rem)] font-semibold leading-tight text-deep-espresso">
                  Nominate your people.
                </h2>
                <p className="mt-2 text-[13.5px] leading-relaxed text-on-surface-variant">
                  Pick a category, search for the person, add one line if you
                  like. Skip any category you do not have someone for.
                </p>
              </div>
              <Badge tone="outline">
                {fields.length} of {categories.length} chosen
              </Badge>
            </div>

            {errors.nominations?.message ? (
              <Notice tone="error" role="alert">
                {errors.nominations.message}
              </Notice>
            ) : null}

            <div className="space-y-2.5">
              {categories.map((category, index) => {
                const selectedIndex = selectedIndexFor(category.slug);
                const selected = selectedIndex >= 0 ? fields[selectedIndex] : null;
                const open = openSlug === category.slug;
                const rowErrors =
                  selectedIndex >= 0 ? errors.nominations?.[selectedIndex] : null;
                const noteValue =
                  selectedIndex >= 0
                    ? (values.nominations[selectedIndex]?.note ?? "")
                    : "";

                return (
                  <div
                    key={category.id}
                    className={cn(
                      "overflow-visible rounded-lg border transition-colors",
                      open
                        ? "border-primary/40 bg-surface-container-lowest"
                        : "border-outline-variant bg-surface-container-low",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenSlug(open ? null : category.slug)}
                      aria-expanded={open}
                      aria-controls={`nomination-panel-${category.slug}`}
                      className="flex w-full items-start gap-3 p-4 text-left"
                    >
                      <span
                        className={cn(
                          "mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border font-mono text-[10px] tabular-nums",
                          selected
                            ? "border-primary bg-primary text-on-primary"
                            : "border-outline-variant text-on-surface-variant",
                        )}
                      >
                        {selected ? (
                          <Check className="size-3.5" aria-hidden />
                        ) : (
                          String(index + 1).padStart(2, "0")
                        )}
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-display text-[16px] font-semibold leading-tight text-on-surface">
                            {category.name}
                          </span>
                          {selected ? (
                            <span className="max-w-[45%] truncate rounded-full bg-gold/25 px-2.5 py-1 text-[11px] font-medium text-[#5f4a1c]">
                              {selected.recipientName}
                            </span>
                          ) : (
                            <span className="text-[11px] text-on-surface-variant">
                              Optional
                            </span>
                          )}
                        </span>
                        <span className="mt-1 block text-[12.5px] leading-relaxed text-on-surface-variant">
                          {category.meaning}
                        </span>
                      </span>

                      <span className="mt-1 text-on-surface-variant" aria-hidden>
                        {open ? (
                          <X className="size-4" />
                        ) : (
                          <Pencil className="size-3.5" />
                        )}
                      </span>
                    </button>

                    {open ? (
                      <div
                        id={`nomination-panel-${category.slug}`}
                        className="border-t border-outline-variant p-4"
                      >
                        {!selected ? (
                          <StudentCombobox
                            onSelect={(student, freeText) =>
                              handleSelect(category, student, freeText)
                            }
                          />
                        ) : (
                          <div className="flex items-center justify-between gap-3 rounded-md bg-surface-container px-3.5 py-2.5">
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-medium">
                                {selected.recipientName}
                              </p>
                              <p className="text-[11px] text-on-surface-variant">
                                {selected.recipientProfileId
                                  ? "From the student directory"
                                  : "Nominated by name"}
                              </p>
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => removeNomination(category.slug)}
                            >
                              Change
                            </Button>
                          </div>
                        )}

                        {rowErrors?.recipientName?.message ? (
                          <p
                            role="alert"
                            className="mt-2 text-[11.5px] font-medium text-on-error-container"
                          >
                            {rowErrors.recipientName.message}
                          </p>
                        ) : null}

                        {selected ? (
                          <div className="mt-3 space-y-3">
                            <div>
                              <TextField
                                label="What have they done? (optional)"
                                placeholder="She checked on me every week of the posting."
                                maxLength={280}
                                hint={`${noteValue.length}/280 · Keep it kind and specific.`}
                                error={rowErrors?.note?.message}
                                {...form.register(
                                  `nominations.${selectedIndex}.note`,
                                )}
                              />
                              <div className="mt-2">
                                <CheckboxField
                                  label="Show this line in this award's section on my Wrapped."
                                  description="Off by default. If you later choose the public gallery, opted-in lines can appear on your published card. The line is never shown to your nominee on its own, and never in the public nominations list."
                                  checked={Boolean(
                                    values.nominations[selectedIndex]?.shareNote,
                                  )}
                                  onChange={(event) =>
                                    form.setValue(
                                      `nominations.${selectedIndex}.shareNote`,
                                      event.target.checked,
                                      { shouldDirty: true },
                                    )
                                  }
                                />
                              </div>
                            </div>

                            <NominationPhotoInput
                              value={
                                (values.nominations[selectedIndex]?.photo ??
                                  null) as NominationPhotoValue | null
                              }
                              onChange={(photo) =>
                                form.setValue(
                                  `nominations.${selectedIndex}.photo`,
                                  photo,
                                  { shouldDirty: true, shouldValidate: true },
                                )
                              }
                              error={
                                rowErrors?.photo?.consent?.message ??
                                rowErrors?.photo?.dataUrl?.message
                              }
                            />
                          </div>
                        ) : (
                          <p className="mt-2 text-[11px] leading-relaxed text-on-surface-variant">
                            Can&apos;t find them? Type their full name and choose
                            &ldquo;Use this name&rdquo;.
                          </p>
                        )}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-[clamp(1.5rem,3.5vw,2rem)] font-semibold leading-tight text-deep-espresso">
                Add photos to your Wrapped.
              </h2>
              <p className="mt-2 text-[13.5px] leading-relaxed text-on-surface-variant">
                These appear as circles on your cards. You choose the captions,
                and you stay in control of what is shown.
              </p>
            </div>

            {settings.max_photos_per_wrapped > 0 ? (
              <PhotoUploader
                max={settings.max_photos_per_wrapped}
                photos={photos}
                onChange={(next) => {
                  setPhotos(next);
                  setPhotoError(null);
                }}
                error={photoError}
              />
            ) : (
              <p className="rounded-lg border border-outline-variant bg-surface-container-low p-4 text-[12.5px] text-on-surface-variant">
                Photos are turned off for this campaign. You can continue
                without them.
              </p>
            )}
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-7">
            <div>
              <h2 className="font-display text-[clamp(1.5rem,3.5vw,2rem)] font-semibold leading-tight text-deep-espresso">
                Review before you lock it in.
              </h2>
              <p className="mt-2 text-[13.5px] leading-relaxed text-on-surface-variant">
                Check the names. Once you submit, you cannot edit your entry.
              </p>
            </div>

            <section>
              <div className="flex items-center justify-between">
                <h3 className="eyebrow text-on-surface-variant">About you</h3>
                <button
                  type="button"
                  onClick={() => goTo(0)}
                  className="font-mono text-[11px] uppercase tracking-[0.08em] text-primary hover:underline"
                >
                  Edit
                </button>
              </div>
              <dl className="mt-3 grid gap-3 rounded-lg bg-warm-cream p-4 text-[13px] sm:grid-cols-2">
                {[
                  ["Name", values.fullName],
                  [
                    "Level",
                    inScopeLevels.find((level) => level.code === values.levelCode)
                      ?.label ?? values.levelCode,
                  ],
                  ["Matric number", values.studentId],
                  ["Email", values.email],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-on-surface-variant">
                      {label}
                    </dt>
                    <dd className="mt-1 break-words font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section>
              <div className="flex items-center justify-between">
                <h3 className="eyebrow text-on-surface-variant">
                  Nominations ({fields.length})
                </h3>
                <button
                  type="button"
                  onClick={() => goTo(1)}
                  className="font-mono text-[11px] uppercase tracking-[0.08em] text-primary hover:underline"
                >
                  Edit
                </button>
              </div>
              <ul className="mt-3 divide-y divide-outline-variant rounded-lg border border-outline-variant bg-surface-container-lowest px-4">
                {fields.length === 0 ? (
                  <li className="py-4 text-[13px] text-on-surface-variant">
                    No nominations added yet.
                  </li>
                ) : null}
                {fields.map((field) => {
                  const category = categories.find(
                    (item) => item.slug === field.categorySlug,
                  );
                  return (
                    <li key={field.id} className="flex gap-3 py-3.5">
                      {field.photo?.dataUrl ? (
                        <div className="size-12 shrink-0 overflow-hidden rounded-full ring-1 ring-gold/70">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={field.photo.dataUrl}
                            alt=""
                            className="size-full object-cover"
                          />
                        </div>
                      ) : null}
                      <div className="min-w-0">
                        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-on-surface-variant">
                          {category?.name ?? "Award"}
                        </p>
                        <p className="mt-1 font-display text-[16px] font-semibold">
                          {field.recipientName}
                        </p>
                        {field.note ? (
                          <p className="mt-1 text-[12.5px] leading-relaxed text-on-surface-variant">
                            &ldquo;{field.note}&rdquo;
                            {field.shareNote ? (
                              <span className="ml-1.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-primary">
                                on my Wrapped
                              </span>
                            ) : (
                              <span className="ml-1.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-on-surface-variant/70">
                                private
                              </span>
                            )}
                          </p>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>

            {photos.length > 0 ? (
              <section>
                <div className="flex items-center justify-between">
                  <h3 className="eyebrow text-on-surface-variant">
                    Photos ({photos.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => goTo(2)}
                    className="font-mono text-[11px] uppercase tracking-[0.08em] text-primary hover:underline"
                  >
                    Edit
                  </button>
                </div>
                <ul className="mt-3 grid grid-cols-3 gap-3">
                  {photos.map((photo) => (
                    <li key={photo.id} className="space-y-1.5">
                      <div className="aspect-square overflow-hidden rounded-full ring-1 ring-gold/60">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photo.src}
                          alt=""
                          className="size-full object-cover"
                        />
                      </div>
                      {photo.caption ? (
                        <p className="text-center text-[11px] leading-snug text-on-surface-variant">
                          {photo.caption}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section>
              <h3 className="eyebrow text-on-surface-variant">
                Public gallery
              </h3>
              <div className="mt-3 rounded-lg border border-outline-variant bg-surface-container-lowest p-4">
                <CheckboxField
                  label="You may consider my Wrapped for the public gallery."
                  description="Off by default. Published wraps show your name or an alias, never your matric number, email, private notes, or nominations received."
                  error={errors.publishConsent?.message}
                  {...form.register("publishConsent")}
                />
                {values.publishConsent ? (
                  <TextField
                    containerClassName="mt-3"
                    label="Show me as (optional)"
                    placeholder="Leave blank to use your first name"
                    maxLength={40}
                    hint={`${(values.publishAlias ?? "").length}/40`}
                    error={errors.publishAlias?.message}
                    {...form.register("publishAlias")}
                  />
                ) : null}
              </div>
            </section>

            <div className="flex gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
              <ShieldCheck
                className="mt-0.5 size-4 shrink-0 text-primary"
                aria-hidden
              />
              <p className="text-[12.5px] leading-relaxed text-on-surface-variant">
                These nominations stay private. Public award nominees are a
                separate list, shortlisted by the Social Director. If you send a
                public appreciation later, that needs its own consent.
              </p>
            </div>

            <TurnstileWidget siteKey={siteKey} onToken={setTurnstileToken} />
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-3">
        {step > 0 ? (
          <Button variant="ghost" onClick={() => goTo(step - 1)}>
            <ArrowLeft className="size-4" aria-hidden />
            Back
          </Button>
        ) : (
          <span />
        )}

        {step < 3 ? (
          <Button onClick={() => void nextStep()} size="lg">
            {step === 0
              ? "Continue to nominations"
              : step === 1
                ? "Add photos"
                : "Review my Wrapped"}
            <ArrowRight className="size-4" aria-hidden />
          </Button>
        ) : (
          <Button
            type="submit"
            size="lg"
            disabled={
              submitting ||
              !submissionsEnabled ||
              (Boolean(siteKey) && !turnstileToken)
            }
            aria-busy={submitting}
          >
            {submitting ? "Submitting…" : "Submit my nominations"}
            {!submitting ? <Check className="size-4" aria-hidden /> : null}
          </Button>
        )}
      </div>

      {step === 3 && siteKey && !turnstileToken ? (
        <p className="text-right text-[11px] text-on-surface-variant">
          Complete the human check above to submit.
        </p>
      ) : null}
    </form>
  );
}

function StepIndicator({ step }: { step: number }) {
  const percent = ((step + 1) / STEP_LABELS.length) * 100;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-on-surface-variant">
          <span className="tabular-nums">Step {step + 1} of {STEP_LABELS.length}</span>
          <span aria-hidden className="mx-1.5 text-on-surface-variant/50">
            ·
          </span>
          <span className="text-primary">{STEP_LABELS[step]}</span>
        </p>
        <p
          className="font-mono text-[11px] tabular-nums text-on-surface-variant"
          aria-live="polite"
        >
          {Math.round(percent)}%
        </p>
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-surface-container-highest"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={STEP_LABELS.length}
        aria-valuenow={step + 1}
        aria-label={`Step ${step + 1} of ${STEP_LABELS.length}`}
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out motion-reduce:transition-none"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
