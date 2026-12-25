/**
 * Browser-only questionnaire drafts. Drafts never leave the participant's
 * browser until they submit; this module is deliberately free of server or
 * DOM-only APIs so the save/restore rules can be unit tested with a fake
 * Storage object.
 */

export const QUESTIONNAIRE_DRAFT_KEY =
  "friendship-wrapped:questionnaire-draft:v1";
export const QUESTIONNAIRE_DRAFT_VERSION = 1 as const;

export const DRAFT_STEP_LABELS = [
  "About you",
  "Nominations",
  "Photos",
  "Review",
] as const;

export type QuestionnaireDraftNomination = {
  categorySlug: string;
  recipientName: string;
  recipientProfileId: string | null;
  recipientLevelCode: string | null;
  note: string;
  photo: { dataUrl: string; consent: boolean } | null;
};

export type QuestionnaireDraftValues = {
  fullName: string;
  levelCode: string;
  studentId: string;
  email: string;
  directoryOptIn: boolean;
  consent: boolean;
  nominations: QuestionnaireDraftNomination[];
};

export type QuestionnaireDraftPhoto = {
  id: string;
  src: string;
  caption: string;
  consent: boolean;
  originalBytes: number;
  bytes: number;
};

export type QuestionnaireDraft = {
  version: typeof QUESTIONNAIRE_DRAFT_VERSION;
  step: number;
  saved_at: string;
  values: QuestionnaireDraftValues;
  photos: QuestionnaireDraftPhoto[];
  open_slug: string | null;
};

export type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type SaveDraftResult =
  | { ok: true }
  | { ok: false; error: string };

export function createQuestionnaireDraft(input: {
  step: number;
  values: QuestionnaireDraftValues;
  photos?: QuestionnaireDraftPhoto[];
  openSlug?: string | null;
  savedAt?: Date;
}): QuestionnaireDraft {
  return {
    version: QUESTIONNAIRE_DRAFT_VERSION,
    step: clampStep(input.step),
    saved_at: (input.savedAt ?? new Date()).toISOString(),
    values: {
      fullName: input.values.fullName ?? "",
      levelCode: input.values.levelCode ?? "",
      studentId: input.values.studentId ?? "",
      email: input.values.email ?? "",
      directoryOptIn: Boolean(input.values.directoryOptIn),
      consent: Boolean(input.values.consent),
      nominations: (input.values.nominations ?? []).map((nomination) => ({
        categorySlug: nomination.categorySlug ?? "",
        recipientName: nomination.recipientName ?? "",
        recipientProfileId: nomination.recipientProfileId ?? null,
        recipientLevelCode: nomination.recipientLevelCode ?? null,
        note: nomination.note ?? "",
        photo: nomination.photo?.dataUrl
          ? {
              dataUrl: nomination.photo.dataUrl,
              consent: Boolean(nomination.photo.consent),
            }
          : null,
      })),
    },
    photos: (input.photos ?? []).map((photo) => ({
      id: photo.id,
      src: photo.src,
      caption: photo.caption ?? "",
      consent: Boolean(photo.consent),
      originalBytes: Number(photo.originalBytes) || 0,
      bytes: Number(photo.bytes) || 0,
    })),
    open_slug: input.openSlug ?? null,
  };
}

function clampStep(step: number): number {
  if (!Number.isFinite(step)) return 0;
  return Math.min(
    DRAFT_STEP_LABELS.length - 1,
    Math.max(0, Math.round(step)),
  );
}

export function parseQuestionnaireDraft(
  raw: string | null,
): QuestionnaireDraft | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const candidate = parsed as Record<string, unknown>;
  if (candidate.version !== QUESTIONNAIRE_DRAFT_VERSION) return null;
  if (typeof candidate.saved_at !== "string") return null;
  if (!candidate.values || typeof candidate.values !== "object") return null;

  const values = candidate.values as Record<string, unknown>;
  const nominations = Array.isArray(values.nominations)
    ? values.nominations.flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const row = item as Record<string, unknown>;
        const photo =
          row.photo && typeof row.photo === "object"
            ? (row.photo as Record<string, unknown>)
            : null;
        return [
          {
            categorySlug:
              typeof row.categorySlug === "string" ? row.categorySlug : "",
            recipientName:
              typeof row.recipientName === "string" ? row.recipientName : "",
            recipientProfileId:
              typeof row.recipientProfileId === "string"
                ? row.recipientProfileId
                : null,
            recipientLevelCode:
              typeof row.recipientLevelCode === "string"
                ? row.recipientLevelCode
                : null,
            note: typeof row.note === "string" ? row.note : "",
            photo:
              photo && typeof photo.dataUrl === "string"
                ? {
                    dataUrl: photo.dataUrl,
                    consent: Boolean(photo.consent),
                  }
                : null,
          },
        ];
      })
    : [];

  const photos = Array.isArray(candidate.photos)
    ? candidate.photos.flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const row = item as Record<string, unknown>;
        if (typeof row.src !== "string") return [];
        return [
          {
            id: typeof row.id === "string" ? row.id : "",
            src: row.src,
            caption: typeof row.caption === "string" ? row.caption : "",
            consent: Boolean(row.consent),
            originalBytes: Number(row.originalBytes) || 0,
            bytes: Number(row.bytes) || 0,
          },
        ];
      })
    : [];

  return {
    version: QUESTIONNAIRE_DRAFT_VERSION,
    step: clampStep(Number(candidate.step)),
    saved_at: candidate.saved_at,
    values: {
      fullName: typeof values.fullName === "string" ? values.fullName : "",
      levelCode: typeof values.levelCode === "string" ? values.levelCode : "",
      studentId: typeof values.studentId === "string" ? values.studentId : "",
      email: typeof values.email === "string" ? values.email : "",
      directoryOptIn:
        typeof values.directoryOptIn === "boolean"
          ? values.directoryOptIn
          : true,
      consent: typeof values.consent === "boolean" ? values.consent : false,
      nominations,
    },
    photos,
    open_slug: typeof candidate.open_slug === "string" ? candidate.open_slug : null,
  };
}

export function hasMeaningfulDraft(draft: QuestionnaireDraft): boolean {
  if (draft.step > 0) return true;
  if (draft.photos.length > 0) return true;
  if (draft.values.nominations.length > 0) return true;
  return Boolean(
    draft.values.fullName.trim() ||
      draft.values.studentId.trim() ||
      draft.values.email.trim() ||
      draft.values.levelCode.trim() ||
      draft.values.consent,
  );
}

export function loadQuestionnaireDraft(
  storage: DraftStorage,
): QuestionnaireDraft | null {
  try {
    return parseQuestionnaireDraft(storage.getItem(QUESTIONNAIRE_DRAFT_KEY));
  } catch {
    return null;
  }
}

export function saveQuestionnaireDraft(
  storage: DraftStorage,
  draft: QuestionnaireDraft,
): SaveDraftResult {
  try {
    storage.setItem(QUESTIONNAIRE_DRAFT_KEY, JSON.stringify(draft));
    return { ok: true };
  } catch (error) {
    const name = (error as { name?: string } | null)?.name;
    return {
      ok: false,
      error:
        name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED"
          ? "Browser storage is full, so this draft could not be saved. Remove a photo or submit when you can."
          : "This browser could not save the draft. Keep this tab open until you submit.",
    };
  }
}

export function clearQuestionnaireDraft(storage: DraftStorage): void {
  try {
    storage.removeItem(QUESTIONNAIRE_DRAFT_KEY);
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}

export function summarizeDraft(
  draft: QuestionnaireDraft,
  categories: Array<{ slug: string; name: string }>,
): {
  stepIndex: number;
  stepLabel: string;
  savedAwards: Array<{
    categorySlug: string;
    categoryName: string;
    recipientName: string;
  }>;
  photoCount: number;
  savedAt: string;
} {
  const names = new Map(categories.map((category) => [category.slug, category.name]));
  return {
    stepIndex: draft.step,
    stepLabel: DRAFT_STEP_LABELS[draft.step] ?? DRAFT_STEP_LABELS[0],
    savedAwards: draft.values.nominations
      .filter((nomination) => nomination.recipientName.trim().length > 0)
      .map((nomination) => ({
        categorySlug: nomination.categorySlug,
        categoryName:
          names.get(nomination.categorySlug) ?? nomination.categorySlug,
        recipientName: nomination.recipientName,
      })),
    photoCount: draft.photos.length,
    savedAt: draft.saved_at,
  };
}
