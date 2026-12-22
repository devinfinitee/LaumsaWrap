/**
 * Application types.
 *
 * Database-shaped models keep the snake_case column names they are read with.
 * Form inputs use camelCase. Mapping happens once, in the data layer, so a
 * renamed column shows up as a type error rather than a silent undefined.
 */

export type AdminRole = "owner" | "admin" | "wrap_publisher" | "moderator";

export type AcademicLevel = {
  id: string;
  code: string;
  label: string;
  sort_order: number;
  is_active: boolean;
};

export type AwardCategory = {
  id: string;
  slug: string;
  name: string;
  meaning: string;
  sort_order: number;
  is_active: boolean;
  is_optional: boolean;
  selection_mode: "admin" | "public_vote" | "both";
  voting_enabled: boolean;
  voting_opens_at: string | null;
  voting_closes_at: string | null;
  results_visible: boolean;
  results_revealed_at: string | null;
  wrapped_slide_key: string | null;
};

export type PublicNominee = {
  id: string;
  category_slug: string;
  category_name: string;
  display_name: string;
  level_label: string | null;
  shortlisted_at: string | null;
};

export type PublicAppreciation = {
  id: string;
  body: string;
  is_anonymous: boolean;
  recipient_name: string;
  sender_name: string | null;
  created_at: string;
};

export type AwardResult = {
  slug: string;
  name: string;
  sort_order: number;
  nominee_id: string;
  display_name: string;
  level_label: string | null;
  vote_count: number;
};

export type Announcement = {
  id: string;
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
  published_at: string | null;
  pinned: boolean;
  created_at: string;
};

export type AdminUser = {
  id: string;
  email: string;
  display_name: string | null;
  role: AdminRole;
  is_active: boolean;
  created_at: string;
};

export type Profile = {
  id: string;
  full_name: string;
  academic_level_id: string;
  student_id: string;
  email: string;
  is_directory_listed: boolean;
  created_at: string;
};

export type QuestionnaireSubmission = {
  id: string;
  profile_id: string;
  status: "draft" | "submitted" | "flagged" | "withdrawn";
  submitted_at: string;
  review_note: string | null;
  ip_hash: string | null;
};

export type Nomination = {
  id: string;
  submission_id: string;
  category_id: string;
  recipient_profile_id: string | null;
  recipient_name: string;
  recipient_level_id: string | null;
  note: string | null;
  status: "pending" | "valid" | "invalid";
  created_at: string;
};

export type AdminNominee = {
  id: string;
  category_id: string;
  profile_id: string | null;
  display_name: string;
  academic_level_id: string | null;
  status: "nominated" | "shortlisted" | "disqualified";
  disqualification_reason: string | null;
  created_at: string;
};

export type ModerationMessage = {
  id: string;
  recipient_name: string;
  body: string;
  is_anonymous: boolean;
  visibility: "private" | "public";
  moderation_status: "pending" | "approved" | "rejected" | "removed";
  consent_given_at: string | null;
  consent_version: string | null;
  moderation_note: string | null;
  created_at: string;
  sender_name: string | null;
};

export type DirectoryStudent = {
  id: string;
  full_name: string;
  level_label: string;
};

export type WrappedSlideKey =
  | "cover"
  | "friend_of_the_year"
  | "unexpected_connection"
  | "human_meme"
  | "academic_lifeline"
  | "photos"
  | "appreciation"
  | "closing";

export type WrappedPhoto = {
  src: string;
  caption: string | null;
};

export type WrappedSlide =
  | {
      kind: "cover";
      name: string;
      year: number;
      association: string;
      socialDirector: string;
    }
  | {
      kind: "award";
      /** Legacy key for the four original categories; null for newer ones. */
      slideKey: WrappedSlideKey | null;
      categorySlug: string;
      label: string;
      categoryName: string;
      recipientName: string;
      note: string | null;
      /** The nominee's photo, if the participant added one for this award. */
      photoSrc: string | null;
      tone: "burgundy" | "rose" | "gold" | "espresso";
    }
  | {
      kind: "photos";
      photos: WrappedPhoto[];
    }
  | {
      kind: "appreciation";
      body: string;
      from: string | null;
      isAnonymous: boolean;
    }
  | {
      kind: "closing";
      year: number;
      association: string;
      socialDirector: string;
    };

export type WrappedResult = {
  id: string;
  profile_id: string;
  submission_id: string;
  is_published: boolean;
  view_count: number;
  created_at: string;
};

export type CampaignSettings = {
  campaign_year: number;
  association_name: string;
  association_full_name: string;
  social_director: string;
  contact_email: string;
  questionnaire_status: "open" | "scheduled" | "closed";
  questionnaire_opens_at: string | null;
  questionnaire_closes_at: string | null;
  appreciation_public_enabled: boolean;
  anonymous_appreciations_enabled: boolean;
  voting_enabled: boolean;
  voting_opens_at: string | null;
  voting_closes_at: string | null;
  results_visible: boolean;
  results_revealed_at: string | null;
  wrapped_enabled: boolean;
  wrapped_slides: WrappedSlideKey[];
  /** Award category slugs hidden from every Wrapped card by an admin. */
  hidden_award_categories: string[];
  comedy_slide_label: string;
  card_requires_full_questionnaire: boolean;
  scope_levels: string[];
  duplicate_policy: string;
  consent_version: string;
  retention_days_after_campaign: number;
  directory_search_enabled: boolean;
  nominations_minimum: number;
  max_photos_per_wrapped: number;
};

export type ActionError = {
  message: string;
  fieldErrors?: Record<string, string>;
};

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: ActionError };

export type CampaignPhase = "open" | "scheduled" | "closed";
