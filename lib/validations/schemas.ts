import { z } from "zod";
import { normalizeName } from "@/lib/utils/text";
import { WRAPPED_SLIDE_KEYS } from "@/lib/settings";

/**
 * Shared validation. The same schema runs in the browser (through React Hook
 * Form) and on the server before anything touches the database.
 */

const name = z
  .string()
  .trim()
  .min(2, "Enter a full name")
  .max(120, "That name is too long");

const optionalNote = z
  .string()
  .trim()
  .max(280, "Keep this under 280 characters");

/** A MongoDB ObjectId, passed around as a 24-character hex string. */
const objectId = z
  .string()
  .trim()
  .regex(/^[a-f0-9]{24}$/i, "That reference is not valid");

export const identitySchema = z.object({
  fullName: name,
  levelCode: z.string().min(1, "Choose your academic level"),
  studentId: z
    .string()
    .trim()
    .min(3, "Enter your student ID")
    .max(40, "That student ID is too long")
    .regex(
      /^[A-Za-z0-9][A-Za-z0-9/._-]*$/,
      "Use letters, numbers, /, . or - only",
    ),
  email: z
    .string()
    .trim()
    .min(5, "Enter your email")
    .max(254)
    .email("Enter a valid email address"),
  directoryOptIn: z.boolean(),
  consent: z.boolean().refine((value) => value === true, {
    message: "Please confirm before continuing",
  }),
});

export const nominationInputSchema = z.object({
  categorySlug: z.string().min(1),
  recipientName: name,
  recipientProfileId: objectId.nullish(),
  recipientLevelCode: z.string().nullish(),
  note: optionalNote,
});

export const questionnaireSchema = z
  .object({
    fullName: name,
    levelCode: z.string().min(1, "Choose your academic level"),
    studentId: z
      .string()
      .trim()
      .min(3, "Enter your student ID")
      .max(40)
      .regex(/^[A-Za-z0-9][A-Za-z0-9/._-]*$/, "Use letters, numbers, /, . or - only"),
    email: z.string().trim().min(5).max(254).email("Enter a valid email address"),
    directoryOptIn: z.boolean(),
    consent: z.boolean().refine((value) => value === true, {
      message: "Please confirm before continuing",
    }),
    nominations: z
      .array(nominationInputSchema)
      .max(12, "That is more nominations than there are categories"),
    company: z.string().optional(),
    startedAt: z.number().optional(),
    turnstileToken: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.nominations.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["nominations"],
        message: "Nominate at least one person",
      });
    }

    const seen = new Set<string>();
    value.nominations.forEach((nomination, index) => {
      if (seen.has(nomination.categorySlug)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["nominations", index, "categorySlug"],
          message: "One nomination per category",
        });
      }
      seen.add(nomination.categorySlug);

      if (
        normalizeName(nomination.recipientName) === normalizeName(value.fullName)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["nominations", index, "recipientName"],
          message: "You cannot nominate yourself",
        });
      }
    });
  });

export const appreciationSchema = z
  .object({
    recipientName: name,
    recipientProfileId: objectId.nullish(),
    senderName: z.string().trim().max(120),
    senderStudentId: z.string().trim().max(40),
    body: z
      .string()
      .trim()
      .min(20, "Write at least 20 characters")
      .max(600, "Keep it under 600 characters"),
    isAnonymous: z.boolean(),
    visibility: z.enum(["private", "public"]),
    consent: z.boolean(),
    company: z.string().optional(),
    startedAt: z.number().optional(),
    turnstileToken: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    if (!value.isAnonymous && value.senderName.trim().length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["senderName"],
        message: "Add your name, or send it anonymously",
      });
    }
    if (value.visibility === "public" && !value.consent) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["consent"],
        message: "Public messages need your consent",
      });
    }
  });

export const adminLoginSchema = z.object({
  email: z.string().trim().email("Enter your admin email"),
  password: z.string().min(8, "Enter your password"),
});

/**
 * Self-service account creation. The page is deliberately unlinked, but a
 * person who knows the URL only needs an email and a password.
 */
export const adminSignupSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(254),
  password: z
    .string()
    .min(10, "Use at least 10 characters")
    .max(72, "bcrypt accepts up to 72 characters"),
});

const datetimeInput = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || !Number.isNaN(new Date(value).getTime()),
    "Enter a valid date and time",
  );

export const categoryFormSchema = z
  .object({
    id: objectId.optional(),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(60)
      .regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers and hyphens only"),
    name: z.string().trim().min(2).max(80),
    meaning: z.string().trim().min(5).max(240),
    sortOrder: z.coerce.number().int().min(0).max(999),
    isActive: z.boolean(),
    isOptional: z.boolean(),
    selectionMode: z.enum(["admin", "public_vote", "both"]),
    votingEnabled: z.boolean(),
    votingOpensAt: datetimeInput,
    votingClosesAt: datetimeInput,
    resultsVisible: z.boolean(),
    wrappedSlideKey: z
      .union([z.enum(WRAPPED_SLIDE_KEYS), z.literal("")])
      .transform((value) => (value === "" ? null : value)),
  })
  .refine(
    (value) =>
      !value.votingOpensAt ||
      !value.votingClosesAt ||
      new Date(value.votingClosesAt) > new Date(value.votingOpensAt),
    { path: ["votingClosesAt"], message: "Closing must be after opening" },
  );

export const announcementFormSchema = z.object({
  id: objectId.optional(),
  title: z.string().trim().min(3).max(140),
  body: z.string().trim().min(3).max(4000),
  kind: z.enum([
    "launch",
    "deadline",
    "nominees",
    "winners",
    "appreciation",
    "general",
  ]),
  isPublished: z.boolean(),
  pinned: z.boolean(),
});

export const settingsFormSchema = z.object({
  association_name: z.string().trim().min(2).max(60),
  association_full_name: z.string().trim().max(120),
  social_director: z.string().trim().min(2).max(80),
  contact_email: z
    .union([z.literal(""), z.string().trim().email("Enter a valid email")])
    .transform((value) => (value === "" ? "" : value)),
  questionnaire_status: z.enum(["open", "scheduled", "closed"]),
  questionnaire_closes_at: datetimeInput,
  voting_enabled: z.boolean(),
  voting_opens_at: datetimeInput,
  voting_closes_at: datetimeInput,
  results_visible: z.boolean(),
  results_revealed_at: datetimeInput,
  wrapped_enabled: z.boolean(),
  wrapped_slides: z.array(z.enum(WRAPPED_SLIDE_KEYS)),
  comedy_slide_label: z.string().trim().min(2).max(40),
  card_requires_full_questionnaire: z.boolean(),
  directory_search_enabled: z.boolean(),
  nominations_minimum: z.coerce.number().int().min(1).max(12),
  appreciation_public_enabled: z.boolean(),
  anonymous_appreciations_enabled: z.boolean(),
});

export const moderationSchema = z.object({
  messageId: objectId,
  decision: z.enum(["approved", "rejected", "removed"]),
  note: z.string().trim().max(280).optional(),
});

export const nominationDecisionSchema = z.object({
  nominationId: objectId,
  decision: z.enum(["pending", "valid", "invalid"]),
});

export const nomineeSchema = z.object({
  categoryId: objectId,
  displayName: z.string().trim().min(2).max(120),
  levelCode: z.string().optional(),
  nominationId: objectId.optional(),
});

export const nomineeStatusSchema = z.object({
  nomineeId: objectId,
  status: z.enum(["nominated", "shortlisted", "disqualified"]),
  reason: z.string().trim().max(280).optional(),
});

export const adminRoleSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter the admin's email")
    .max(254),
  password: z
    .string()
    .min(10, "Use at least 10 characters")
    .max(72, "bcrypt accepts up to 72 characters"),
  displayName: z.string().trim().max(80).optional(),
  role: z.enum(["owner", "admin", "moderator"]),
});

export const adminUpdateSchema = z.object({
  adminId: objectId,
  role: z.enum(["owner", "admin", "moderator"]),
  isActive: z.boolean(),
});

export const voteSchema = z.object({
  token: z.string().trim().min(20, "Paste your personal link"),
  categorySlug: z.string().min(1),
  nomineeId: objectId,
});

export const flagSubmissionSchema = z.object({
  submissionId: objectId,
  flagged: z.boolean(),
  note: z.string().trim().max(280).optional(),
});

export function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

export type QuestionnaireInput = z.infer<typeof questionnaireSchema>;
export type AppreciationInput = z.infer<typeof appreciationSchema>;
export type CategoryFormInput = z.infer<typeof categoryFormSchema>;
export type AnnouncementFormInput = z.infer<typeof announcementFormSchema>;
export type SettingsFormInput = z.infer<typeof settingsFormSchema>;
