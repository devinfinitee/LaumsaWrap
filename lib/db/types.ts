import { ObjectId } from "mongodb";
import type { AdminRole, WrappedSlideKey } from "@/types";

/**
 * MongoDB document shapes. These never leave the server: the data layer maps
 * them to the public application types, turning ObjectIds and Dates into
 * strings.
 */

export type AdminDoc = {
  _id?: ObjectId;
  email: string;
  password_hash: string;
  display_name: string | null;
  role: AdminRole;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
};

export type LevelDoc = {
  _id?: ObjectId;
  code: string;
  label: string;
  sort_order: number;
  is_active: boolean;
  created_at: Date;
};

export type CategoryDoc = {
  _id?: ObjectId;
  slug: string;
  name: string;
  meaning: string;
  sort_order: number;
  is_active: boolean;
  is_optional: boolean;
  selection_mode: "admin" | "public_vote" | "both";
  voting_enabled: boolean;
  voting_opens_at: Date | null;
  voting_closes_at: Date | null;
  results_visible: boolean;
  results_revealed_at: Date | null;
  wrapped_slide_key: WrappedSlideKey | null;
  created_at: Date;
  updated_at: Date;
};

export type ProfileDoc = {
  _id?: ObjectId;
  full_name: string;
  normalized_name: string;
  academic_level_id: ObjectId;
  student_id: string;
  normalized_student_id: string;
  email: string;
  normalized_email: string;
  is_directory_listed: boolean;
  created_at: Date;
  updated_at: Date;
};

export type SubmissionDoc = {
  _id?: ObjectId;
  profile_id: ObjectId;
  status: "draft" | "submitted" | "flagged" | "withdrawn";
  form_version: string;
  submitted_at: Date;
  ip_hash: string | null;
  user_agent: string | null;
  review_note: string | null;
  created_at: Date;
  updated_at: Date;
};

export type NominationDoc = {
  _id?: ObjectId;
  submission_id: ObjectId;
  category_id: ObjectId;
  recipient_profile_id: ObjectId | null;
  recipient_name: string;
  recipient_level_id: ObjectId | null;
  note: string | null;
  share_note_on_wrapped?: boolean;
  note_flagged?: boolean;
  /** A compressed, metadata-stripped photo of the nominee for this award. */
  photo_data_url?: string | null;
  photo_mime?: "image/webp" | "image/jpeg" | "image/png" | null;
  photo_consent_at?: Date | null;
  photo_consent_version?: string | null;
  status: "pending" | "valid" | "invalid";
  created_at: Date;
};

export type NomineeDoc = {
  _id?: ObjectId;
  category_id: ObjectId;
  profile_id: ObjectId | null;
  display_name: string;
  academic_level_id: ObjectId | null;
  status: "nominated" | "shortlisted" | "disqualified";
  disqualification_reason: string | null;
  shortlisted_at: Date | null;
  created_at: Date;
  updated_at: Date;
};

export type AppreciationDoc = {
  _id?: ObjectId;
  sender_profile_id: ObjectId | null;
  sender_display_name: string | null;
  recipient_profile_id: ObjectId | null;
  recipient_name: string;
  body: string;
  is_anonymous: boolean;
  visibility: "private" | "public";
  moderation_status: "pending" | "approved" | "rejected" | "removed";
  consent_given_at: Date | null;
  consent_version: string | null;
  moderated_by: ObjectId | null;
  moderated_at: Date | null;
  moderation_note: string | null;
  created_at: Date;
  updated_at: Date;
};

export type VoteDoc = {
  _id?: ObjectId;
  voter_profile_id: ObjectId;
  category_id: ObjectId;
  nominee_id: ObjectId;
  created_at: Date;
};

export type WrappedDoc = {
  _id?: ObjectId;
  profile_id: ObjectId;
  submission_id: ObjectId;
  token_hash: string;
  slides: unknown[];
  photos?: Array<{ src: string; caption: string | null }>;
  photo_consent_version?: string | null;
  photo_consent_at?: Date | null;
  publish_consent_at?: Date | null;
  publish_consent_version?: string | null;
  publish_alias?: string | null;
  listing_status?: "private" | "published" | "hidden";
  published_at?: Date | null;
  published_by?: ObjectId | null;
  unpublished_at?: Date | null;
  flag_reason?: string | null;
  is_published: boolean;
  view_count: number;
  first_viewed_at: Date | null;
  created_at: Date;
  updated_at: Date;
};

export type AnnouncementDoc = {
  _id?: ObjectId;
  title: string;
  body: string;
  kind:
    | "launch"
    | "deadline"
    | "nominees"
    | "winners"
    | "appreciation"
    | "general";
  is_published: boolean;
  published_at: Date | null;
  pinned: boolean;
  created_by: ObjectId | null;
  created_at: Date;
  updated_at: Date;
};

export type SettingsDoc = {
  _id: string;
  value: unknown;
  description?: string;
  updated_by: ObjectId | null;
  updated_at: Date;
};

export type AuditDoc = {
  _id?: ObjectId;
  actor_id: ObjectId | null;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: Date;
};

export type ThrottleDoc = {
  _id?: ObjectId;
  bucket: string;
  key_hash: string;
  created_at: Date;
};

export const COLLECTIONS = {
  admins: "admins",
  levels: "levels",
  categories: "categories",
  profiles: "profiles",
  submissions: "submissions",
  nominations: "nominations",
  nominees: "nominees",
  appreciations: "appreciations",
  votes: "votes",
  wrapped: "wrapped",
  announcements: "announcements",
  settings: "settings",
  audit: "audit_logs",
  throttle: "request_throttle",
} as const;

export function objectId(value: string | null | undefined): ObjectId | null {
  if (!value || !ObjectId.isValid(value)) return null;
  return new ObjectId(value);
}

export function iso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function hex(value: ObjectId | string | null | undefined): string {
  if (!value) return "";
  return typeof value === "string" ? value : value.toHexString();
}
