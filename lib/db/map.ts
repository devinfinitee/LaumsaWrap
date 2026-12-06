import type {
  AdminUser,
  Announcement,
  AwardCategory,
  AcademicLevel,
} from "@/types";
import {
  hex,
  iso,
  type AdminDoc,
  type AnnouncementDoc,
  type CategoryDoc,
  type LevelDoc,
} from "@/lib/db/types";

/**
 * Document-to-application mapping. Mongo stores ObjectIds and Dates; the rest
 * of the app only sees 24-character id strings and ISO timestamps. Keeping the
 * mapping in one place means a renamed field is a type error, not a silent
 * undefined on the page.
 */

export function mapAdminDoc(doc: AdminDoc): AdminUser {
  return {
    id: hex(doc._id),
    email: doc.email,
    display_name: doc.display_name,
    role: doc.role,
    is_active: doc.is_active,
    created_at: iso(doc.created_at) ?? new Date().toISOString(),
  };
}

export function mapCategoryDoc(doc: CategoryDoc): AwardCategory {
  return {
    id: hex(doc._id),
    slug: doc.slug,
    name: doc.name,
    meaning: doc.meaning,
    sort_order: doc.sort_order,
    is_active: doc.is_active,
    is_optional: doc.is_optional,
    selection_mode: doc.selection_mode,
    voting_enabled: doc.voting_enabled,
    voting_opens_at: iso(doc.voting_opens_at),
    voting_closes_at: iso(doc.voting_closes_at),
    results_visible: doc.results_visible,
    results_revealed_at: iso(doc.results_revealed_at),
    wrapped_slide_key: doc.wrapped_slide_key,
  };
}

export function mapLevelDoc(doc: LevelDoc): AcademicLevel {
  return {
    id: hex(doc._id),
    code: doc.code,
    label: doc.label,
    sort_order: doc.sort_order,
    is_active: doc.is_active,
  };
}

export function mapAnnouncementDoc(doc: AnnouncementDoc): Announcement {
  return {
    id: hex(doc._id),
    title: doc.title,
    body: doc.body,
    kind: doc.kind,
    is_published: doc.is_published,
    published_at: iso(doc.published_at),
    pinned: doc.pinned,
    created_at: iso(doc.created_at) ?? new Date().toISOString(),
  };
}
