-- ---------------------------------------------------------------------------
-- Friendship Wrapped 2026 — core schema
-- Every table has a UUID primary key. Timestamps on anything that changes.
-- Public display data is separated from private responses at the table/view
-- level: private questionnaire nominations never share a table with public
-- award nominees, and there is no trigger or view that promotes one to the
-- other. Promotion is an explicit administrator action.
-- ---------------------------------------------------------------------------

create extension if not exists pgcrypto;

-- Shared updated_at trigger ---------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Reference data --------------------------------------------------------------
create table public.academic_levels (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  label       text not null,
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- Administration --------------------------------------------------------------
-- An admin row is only useful when it points at a real Supabase auth user.
-- Roles: owner (Social Director), admin, moderator.
create table public.admin_users (
  id            uuid primary key default gen_random_uuid(),
  auth_user_id  uuid not null unique references auth.users (id) on delete cascade on update cascade,
  email         text not null,
  display_name  text,
  role          text not null default 'moderator'
                check (role in ('owner', 'admin', 'moderator')),
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create trigger admin_users_updated_at
  before update on public.admin_users
  for each row execute function public.set_updated_at();

-- Participants ----------------------------------------------------------------
-- One profile per participant. normalized_student_id is the duplicate-submission
-- control and is enforced by the database, not by the UI.
create table public.profiles (
  id                    uuid primary key default gen_random_uuid(),
  auth_user_id          uuid unique references auth.users (id) on delete set null on update cascade,
  full_name             text not null check (char_length(btrim(full_name)) between 2 and 120),
  normalized_name       text not null,
  academic_level_id     uuid not null references public.academic_levels (id)
                        on delete restrict on update cascade,
  student_id            text not null check (char_length(btrim(student_id)) between 3 and 40),
  normalized_student_id text not null unique,
  email                 text not null check (char_length(email) <= 254),
  normalized_email      text not null,
  is_directory_listed   boolean not null default true,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index profiles_directory_idx
  on public.profiles (normalized_name text_pattern_ops)
  where is_directory_listed;

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create table public.questionnaire_submissions (
  id            uuid primary key default gen_random_uuid(),
  profile_id    uuid not null unique references public.profiles (id)
                on delete cascade on update cascade,
  status        text not null default 'submitted'
                check (status in ('draft', 'submitted', 'flagged', 'withdrawn')),
  form_version  text not null default '2026.1',
  submitted_at  timestamptz not null default now(),
  ip_hash       text,
  user_agent    text,
  review_note   text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index questionnaire_submissions_status_idx
  on public.questionnaire_submissions (status, submitted_at desc);

create trigger questionnaire_submissions_updated_at
  before update on public.questionnaire_submissions
  for each row execute function public.set_updated_at();

-- Award configuration ---------------------------------------------------------
create table public.award_categories (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name               text not null,
  meaning            text not null,
  sort_order         integer not null default 0,
  is_active          boolean not null default true,
  is_optional        boolean not null default true,
  selection_mode     text not null default 'admin'
                     check (selection_mode in ('admin', 'public_vote', 'both')),
  voting_enabled     boolean not null default false,
  voting_opens_at    timestamptz,
  voting_closes_at   timestamptz,
  results_visible    boolean not null default false,
  results_revealed_at timestamptz,
  wrapped_slide_key  text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint voting_window_valid
    check (voting_closes_at is null or voting_opens_at is null or voting_closes_at > voting_opens_at)
);

create trigger award_categories_updated_at
  before update on public.award_categories
  for each row execute function public.set_updated_at();

-- Private questionnaire nominations. Never exposed publicly. ------------------
create table public.nominations (
  id                   uuid primary key default gen_random_uuid(),
  submission_id        uuid not null references public.questionnaire_submissions (id)
                       on delete cascade on update cascade,
  category_id          uuid not null references public.award_categories (id)
                       on delete restrict on update cascade,
  recipient_profile_id uuid references public.profiles (id)
                       on delete set null on update cascade,
  recipient_name       text not null check (char_length(btrim(recipient_name)) between 2 and 120),
  recipient_level_id   uuid references public.academic_levels (id)
                       on delete set null on update cascade,
  note                 text check (note is null or char_length(note) <= 280),
  status               text not null default 'pending'
                       check (status in ('pending', 'valid', 'invalid')),
  created_at           timestamptz not null default now(),
  unique (submission_id, category_id)
);

create index nominations_category_idx on public.nominations (category_id);
create index nominations_submission_idx on public.nominations (submission_id);

-- Public award nominees. Populated only by explicit administrator action. -----
create table public.award_nominees (
  id                       uuid primary key default gen_random_uuid(),
  category_id              uuid not null references public.award_categories (id)
                           on delete cascade on update cascade,
  profile_id               uuid references public.profiles (id)
                           on delete set null on update cascade,
  display_name             text not null check (char_length(btrim(display_name)) between 2 and 120),
  academic_level_id        uuid references public.academic_levels (id)
                           on delete set null on update cascade,
  status                   text not null default 'nominated'
                           check (status in ('nominated', 'shortlisted', 'disqualified')),
  disqualification_reason  text,
  shortlisted_at           timestamptz,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  constraint disqualification_needs_reason
    check (status <> 'disqualified' or char_length(coalesce(disqualification_reason, '')) >= 5)
);

create index award_nominees_category_idx on public.award_nominees (category_id, status);

create trigger award_nominees_updated_at
  before update on public.award_nominees
  for each row execute function public.set_updated_at();

-- Appreciations ---------------------------------------------------------------
-- consent_version records which consent text the sender agreed to, so a later
-- copy change does not retroactively change what someone consented to.
create table public.appreciation_messages (
  id                    uuid primary key default gen_random_uuid(),
  sender_profile_id     uuid references public.profiles (id) on delete set null on update cascade,
  sender_display_name   text,
  recipient_profile_id  uuid references public.profiles (id) on delete set null on update cascade,
  recipient_name        text not null check (char_length(btrim(recipient_name)) between 2 and 120),
  body                  text not null check (char_length(body) between 20 and 600),
  is_anonymous          boolean not null default false,
  visibility            text not null default 'private'
                        check (visibility in ('private', 'public')),
  moderation_status     text not null default 'pending'
                        check (moderation_status in ('pending', 'approved', 'rejected', 'removed')),
  consent_given_at      timestamptz,
  consent_version       text,
  moderated_by          uuid references public.admin_users (id) on delete set null on update cascade,
  moderated_at          timestamptz,
  moderation_note       text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  -- Public display requires recorded consent. Private messages are never approved
  -- into the public wall.
  constraint public_requires_consent
    check (visibility = 'private' or consent_given_at is not null),
  constraint approved_is_public
    check (moderation_status <> 'approved' or visibility = 'public')
);

create index appreciation_moderation_idx
  on public.appreciation_messages (moderation_status, created_at desc);
create index appreciation_public_idx
  on public.appreciation_messages (created_at desc)
  where visibility = 'public' and moderation_status = 'approved';

create trigger appreciation_messages_updated_at
  before update on public.appreciation_messages
  for each row execute function public.set_updated_at();

-- Votes -----------------------------------------------------------------------
create table public.votes (
  id               uuid primary key default gen_random_uuid(),
  voter_profile_id uuid not null references public.profiles (id) on delete cascade on update cascade,
  category_id      uuid not null references public.award_categories (id) on delete cascade on update cascade,
  nominee_id       uuid not null references public.award_nominees (id) on delete cascade on update cascade,
  created_at       timestamptz not null default now(),
  -- One eligible vote per voter per category, enforced by the database.
  unique (voter_profile_id, category_id)
);

create index votes_nominee_idx on public.votes (nominee_id);
create index votes_category_idx on public.votes (category_id);

-- Reject self-votes, mismatched nominees, and votes outside the configured
-- window even if a bug in the app lets the request through.
create or replace function public.validate_vote()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nominee_profile uuid;
  v_nominee_category uuid;
  v_voting_enabled boolean;
  v_opens_at timestamptz;
  v_closes_at timestamptz;
begin
  select n.profile_id, n.category_id
    into v_nominee_profile, v_nominee_category
    from public.award_nominees n
   where n.id = new.nominee_id;

  if v_nominee_category is null then
    raise exception 'nominee_not_found' using errcode = 'check_violation';
  end if;

  if v_nominee_category <> new.category_id then
    raise exception 'nominee_category_mismatch' using errcode = 'check_violation';
  end if;

  if v_nominee_profile is not null and v_nominee_profile = new.voter_profile_id then
    raise exception 'self_vote_not_allowed' using errcode = 'check_violation';
  end if;

  select c.voting_enabled, c.voting_opens_at, c.voting_closes_at
    into v_voting_enabled, v_opens_at, v_closes_at
    from public.award_categories c
   where c.id = new.category_id;

  if not coalesce(v_voting_enabled, false) then
    raise exception 'voting_closed' using errcode = 'check_violation';
  end if;

  if v_opens_at is not null and now() < v_opens_at then
    raise exception 'voting_not_open' using errcode = 'check_violation';
  end if;

  if v_closes_at is not null and now() > v_closes_at then
    raise exception 'voting_closed' using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger votes_validate
  before insert on public.votes
  for each row execute function public.validate_vote();

-- Reject self-nomination at the database level, using the submitting profile's
-- name and id. This is a backstop; the server also checks it.
create or replace function public.validate_nomination()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile_id uuid;
  v_profile_name text;
begin
  select s.profile_id, p.normalized_name
    into v_profile_id, v_profile_name
    from public.questionnaire_submissions s
    join public.profiles p on p.id = s.profile_id
   where s.id = new.submission_id;

  if new.recipient_profile_id is not null and new.recipient_profile_id = v_profile_id then
    raise exception 'self_nomination_not_allowed' using errcode = 'check_violation';
  end if;

  if v_profile_name is not null
     and regexp_replace(lower(btrim(new.recipient_name)), '\s+', ' ', 'g') = v_profile_name then
    raise exception 'self_nomination_not_allowed' using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger nominations_validate
  before insert or update on public.nominations
  for each row execute function public.validate_nomination();

-- Wrapped results -------------------------------------------------------------
-- Only the SHA-256 hash of the access token is stored. The raw token exists only
-- in the link given to the participant.
create table public.wrapped_results (
  id              uuid primary key default gen_random_uuid(),
  profile_id      uuid not null unique references public.profiles (id)
                  on delete cascade on update cascade,
  submission_id   uuid not null unique references public.questionnaire_submissions (id)
                  on delete cascade on update cascade,
  token_hash      text not null unique,
  slides          jsonb not null default '[]'::jsonb,
  is_published    boolean not null default true,
  view_count      integer not null default 0,
  first_viewed_at timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create trigger wrapped_results_updated_at
  before update on public.wrapped_results
  for each row execute function public.set_updated_at();

-- Announcements ---------------------------------------------------------------
create table public.announcements (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(title) between 3 and 140),
  body         text not null check (char_length(body) between 3 and 4000),
  kind         text not null default 'general'
               check (kind in ('launch', 'deadline', 'nominees', 'winners', 'appreciation', 'general')),
  is_published boolean not null default false,
  published_at timestamptz,
  pinned       boolean not null default false,
  created_by   uuid references public.admin_users (id) on delete set null on update cascade,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint published_has_date
    check (not is_published or published_at is not null)
);

create index announcements_public_idx
  on public.announcements (published_at desc)
  where is_published;

create trigger announcements_updated_at
  before update on public.announcements
  for each row execute function public.set_updated_at();

-- Audit trail -----------------------------------------------------------------
-- Append-only. There is no update or delete policy for any role.
create table public.audit_logs (
  id          uuid primary key default gen_random_uuid(),
  actor_id    uuid references public.admin_users (id) on delete set null on update cascade,
  actor_email text,
  action      text not null,
  entity_type text not null,
  entity_id   uuid,
  metadata    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);

-- Campaign configuration ------------------------------------------------------
-- One row per setting so a single change is auditable and partial updates are
-- simple. The Social Director changes these from /admin/settings.
create table public.campaign_settings (
  key         text primary key,
  value       jsonb not null,
  description text,
  updated_by  uuid references public.admin_users (id) on delete set null on update cascade,
  updated_at  timestamptz not null default now()
);

-- Infrastructure: database-backed rate limiting ------------------------------
-- Serverless instances cannot share memory, so throttling has to live in the
-- database. Rows older than a day are pruned opportunistically.
create table public.request_throttle (
  id         bigserial primary key,
  bucket     text not null,
  key_hash   text not null,
  created_at timestamptz not null default now()
);

create index request_throttle_lookup_idx
  on public.request_throttle (bucket, key_hash, created_at desc);

create or replace function public.consume_rate_limit(
  p_bucket text,
  p_key_hash text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  delete from public.request_throttle
   where created_at < now() - interval '1 day';

  select count(*) into v_count
    from public.request_throttle
   where bucket = p_bucket
     and key_hash = p_key_hash
     and created_at > now() - make_interval(secs => p_window_seconds);

  if v_count >= p_limit then
    return false;
  end if;

  insert into public.request_throttle (bucket, key_hash) values (p_bucket, p_key_hash);
  return true;
end;
$$;
