import test from "node:test";
import assert from "node:assert/strict";
import {
  QUESTIONNAIRE_DRAFT_KEY,
  clearQuestionnaireDraft,
  createQuestionnaireDraft,
  hasMeaningfulDraft,
  loadQuestionnaireDraft,
  parseQuestionnaireDraft,
  saveQuestionnaireDraft,
  summarizeDraft,
  type DraftStorage,
  type QuestionnaireDraft,
} from "../lib/questionnaire/draft";

class MemoryStorage implements DraftStorage {
  data = new Map<string, string>();
  failNextSet: Error | null = null;

  getItem(key: string): string | null {
    return this.data.has(key) ? this.data.get(key)! : null;
  }

  setItem(key: string, value: string): void {
    if (this.failNextSet) {
      const error = this.failNextSet;
      this.failNextSet = null;
      throw error;
    }
    this.data.set(key, value);
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }
}

const FILLED_VALUES = {
  fullName: "Ada Obi",
  levelCode: "mbbs",
  studentId: "MED/2026/001",
  email: "ada@example.com",
  directoryOptIn: true,
  consent: true,
  nominations: [
    {
      categorySlug: "friend-of-the-year",
      recipientName: "Tunde Bello",
      recipientProfileId: "507f1f77bcf86cd799439011",
      recipientLevelCode: "mbbs",
      note: "Always answered at 2am.",
      photo: { dataUrl: "data:image/jpeg;base64,AAAA", consent: true },
    },
    {
      categorySlug: "human-meme",
      recipientName: "Chidi Eze",
      recipientProfileId: null,
      recipientLevelCode: null,
      note: "",
      photo: null,
    },
  ],
};

const FILLED_PHOTOS = [
  {
    id: "photo-1",
    src: "data:image/webp;base64,BBBB",
    caption: "Night before the exam",
    consent: true,
    originalBytes: 400000,
    bytes: 52000,
  },
];

function makeDraft(overrides: Partial<Parameters<typeof createQuestionnaireDraft>[0]> = {}) {
  return createQuestionnaireDraft({
    step: 2,
    values: FILLED_VALUES,
    photos: FILLED_PHOTOS,
    openSlug: "human-meme",
    savedAt: new Date("2026-12-25T10:30:00.000Z"),
    ...overrides,
  });
}

test("save and load restores every field for all four steps", () => {
  for (const step of [0, 1, 2, 3]) {
    const storage = new MemoryStorage();
    const draft = makeDraft({ step });
    const saved = saveQuestionnaireDraft(storage, draft);
    assert.equal(saved.ok, true);
    assert.equal(storage.data.has(QUESTIONNAIRE_DRAFT_KEY), true);

    const loaded = loadQuestionnaireDraft(storage);
    assert.ok(loaded);
    assert.equal(loaded.step, step);
    assert.equal(loaded.saved_at, "2026-12-25T10:30:00.000Z");
    assert.equal(loaded.values.fullName, "Ada Obi");
    assert.equal(loaded.values.levelCode, "mbbs");
    assert.equal(loaded.values.studentId, "MED/2026/001");
    assert.equal(loaded.values.email, "ada@example.com");
    assert.equal(loaded.values.directoryOptIn, true);
    assert.equal(loaded.values.consent, true);
    assert.deepEqual(loaded.values.nominations, FILLED_VALUES.nominations);
    assert.deepEqual(loaded.photos, FILLED_PHOTOS);
    assert.equal(loaded.open_slug, "human-meme");
  }
});

test("a saved draft survives a fresh storage read (page reload)", () => {
  const storage = new MemoryStorage();
  saveQuestionnaireDraft(storage, makeDraft({ step: 1 }));
  const raw = storage.getItem(QUESTIONNAIRE_DRAFT_KEY);
  assert.ok(raw);
  const reloadedStorage = new MemoryStorage();
  reloadedStorage.data.set(QUESTIONNAIRE_DRAFT_KEY, raw!);
  const loaded = loadQuestionnaireDraft(reloadedStorage);
  assert.equal(loaded?.step, 1);
  assert.equal(loaded?.values.nominations.length, 2);
});

test("steps are clamped to the valid range", () => {
  assert.equal(makeDraft({ step: 99 }).step, 3);
  assert.equal(makeDraft({ step: -4 }).step, 0);
  assert.equal(makeDraft({ step: Number.NaN }).step, 0);
  const parsed = parseQuestionnaireDraft(JSON.stringify({ ...makeDraft(), step: 42 }));
  assert.equal(parsed?.step, 3);
});

test("start over deletes the saved draft completely", () => {
  const storage = new MemoryStorage();
  saveQuestionnaireDraft(storage, makeDraft({ step: 2 }));
  assert.ok(loadQuestionnaireDraft(storage));
  clearQuestionnaireDraft(storage);
  assert.equal(loadQuestionnaireDraft(storage), null);
  assert.equal(storage.data.size, 0);
});

test("editing after a restore can be saved again and replaces the old draft", () => {
  const storage = new MemoryStorage();
  saveQuestionnaireDraft(storage, makeDraft({ step: 0 }));
  const first = loadQuestionnaireDraft(storage)!;
  const edited = createQuestionnaireDraft({
    step: 3,
    values: {
      ...first.values,
      fullName: "Ada N. Obi",
      nominations: first.values.nominations.slice(0, 1),
    },
    photos: first.photos,
    openSlug: null,
    savedAt: new Date("2026-12-26T08:00:00.000Z"),
  });
  saveQuestionnaireDraft(storage, edited);
  const loaded = loadQuestionnaireDraft(storage)!;
  assert.equal(loaded.step, 3);
  assert.equal(loaded.values.fullName, "Ada N. Obi");
  assert.equal(loaded.values.nominations.length, 1);
  assert.equal(loaded.photos.length, 1);
  assert.equal(loaded.saved_at, "2026-12-26T08:00:00.000Z");
});

test("hasMeaningfulDraft ignores an empty untouched form", () => {
  const empty = createQuestionnaireDraft({
    step: 0,
    values: {
      fullName: "",
      levelCode: "",
      studentId: "",
      email: "",
      directoryOptIn: true,
      consent: false,
      nominations: [],
    },
    photos: [],
  });
  assert.equal(hasMeaningfulDraft(empty), false);
  assert.equal(hasMeaningfulDraft(makeDraft({ step: 1, values: empty.values, photos: [] })), true);
  assert.equal(
    hasMeaningfulDraft(
      createQuestionnaireDraft({
        step: 0,
        values: { ...empty.values, fullName: "Ada" },
      }),
    ),
    true,
  );
  assert.equal(
    hasMeaningfulDraft(
      createQuestionnaireDraft({
        step: 0,
        values: {
          ...empty.values,
          nominations: [
            {
              categorySlug: "friend-of-the-year",
              recipientName: "Tunde",
              recipientProfileId: null,
              recipientLevelCode: null,
              note: "",
              photo: null,
            },
          ],
        },
      }),
    ),
    true,
  );
  assert.equal(
    hasMeaningfulDraft(
      createQuestionnaireDraft({
        step: 0,
        values: empty.values,
        photos: FILLED_PHOTOS,
      }),
    ),
    true,
  );
});

test("malformed or old drafts are ignored, not crashed on", () => {
  const storage = new MemoryStorage();
  for (const raw of [
    "not json",
    "",
    JSON.stringify({ version: 0, step: 2 }),
    JSON.stringify({ version: 1, saved_at: "2026-12-25", values: "nope" }),
  ]) {
    storage.data.set(QUESTIONNAIRE_DRAFT_KEY, raw);
    assert.equal(loadQuestionnaireDraft(storage), null);
  }
  assert.equal(parseQuestionnaireDraft(null), null);
  assert.equal(parseQuestionnaireDraft("null"), null);
});

test("parser drops broken nominations/photos but keeps valid fields", () => {
  const draft = makeDraft();
  const raw = JSON.parse(JSON.stringify(draft)) as Record<string, unknown>;
  raw.nominations = undefined;
  raw.step = 1;
  const values = raw.values as Record<string, unknown>;
  values.nominations = [
    null,
    { categorySlug: "friend-of-the-year", recipientName: "Tunde" },
  ];
  raw.photos = [{ id: "broken" }, { id: "p2", src: "data:image/jpeg;base64,CCCC" }];
  const parsed = parseQuestionnaireDraft(JSON.stringify(raw));
  assert.ok(parsed);
  assert.equal(parsed.values.nominations.length, 1);
  assert.equal(parsed.values.nominations[0]!.recipientName, "Tunde");
  assert.equal(parsed.values.nominations[0]!.recipientProfileId, null);
  assert.equal(parsed.values.nominations[0]!.note, "");
  assert.equal(parsed.photos.length, 1);
  assert.equal(parsed.photos[0]!.id, "p2");
  assert.equal(parsed.photos[0]!.caption, "");
});

test("summarizeDraft lists the saved step, awards and photo count", () => {
  const draft = makeDraft({ step: 2 });
  const summary = summarizeDraft(draft, [
    { slug: "friend-of-the-year", name: "Friend of the Year" },
    { slug: "human-meme", name: "Human Meme" },
  ]);
  assert.equal(summary.stepIndex, 2);
  assert.equal(summary.stepLabel, "Photos");
  assert.equal(summary.savedAt, "2026-12-25T10:30:00.000Z");
  assert.equal(summary.photoCount, 1);
  assert.deepEqual(summary.savedAwards, [
    {
      categorySlug: "friend-of-the-year",
      categoryName: "Friend of the Year",
      recipientName: "Tunde Bello",
    },
    {
      categorySlug: "human-meme",
      categoryName: "Human Meme",
      recipientName: "Chidi Eze",
    },
  ]);
});

test("storage quota errors return a clear message instead of throwing", () => {
  const storage = new MemoryStorage();
  const quota = new Error("quota");
  quota.name = "QuotaExceededError";
  storage.failNextSet = quota;
  const quotaResult = saveQuestionnaireDraft(storage, makeDraft());
  assert.equal(quotaResult.ok, false);
  if (!quotaResult.ok) assert.match(quotaResult.error, /storage is full/i);

  storage.failNextSet = new Error("blocked");
  const genericResult = saveQuestionnaireDraft(storage, makeDraft());
  assert.equal(genericResult.ok, false);
  if (!genericResult.ok) assert.match(genericResult.error, /could not save/i);
});
