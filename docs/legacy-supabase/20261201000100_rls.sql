-- ---------------------------------------------------------------------------
-- Row Level Security
--
-- The app performs all privileged reads and writes with the service-role key on
-- the server, so RLS here is defence in depth: if the anon key is ever used
-- carelessly, or a public page is refactored, private rows stay private.
--
-- Public visitors get no direct table access to participant data. Approved
-- public content is exposed through the views in the next migration.
-- ---------------------------------------------------------------------------

alter table public.academic_levels          enable row level security;
alter table public.admin_users              enable row level security;
alter table public.profiles                 enable row level security;
alter table public.questionnaire_submissions enable row level security;
alter table public.award_categories         enable row level security;
alter table public.nominations              enable row level security;
alter table public.award_nominees           enable row level security;
alter table public.appreciation_messages    enable row level security;
alter table public.votes                    enable row level security;
alter table public.wrapped_results          enable row level security;
alter table public.announcements            enable row level security;
alter table public.audit_logs               enable row level security;
alter table public.campaign_settings        enable row level security;
alter table public.request_throttle         enable row level security;

-- Role helpers ---------------------------------------------------------------
-- Security definer functions are owned by the migration role, which bypasses
-- RLS. That prevents recursive policy evaluation on admin_users.
create or replace function public.current_admin_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role
    from public.admin_users
   where auth_user_id = auth.uid()
     and is_active
   limit 1;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_admin_role() in ('owner', 'admin', 'moderator'), false);
$$;

create or replace function public.is_campaign_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_admin_role() in ('owner', 'admin'), false);
$$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_admin_role() = 'owner';
$$;

revoke all on function public.current_admin_role() from public;
revoke all on function public.is_admin() from public;
revoke all on function public.is_campaign_admin() from public;
revoke all on function public.is_owner() from public;
grant execute on function public.current_admin_role() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_campaign_admin() to authenticated;
grant execute on function public.is_owner() to authenticated;

-- Public reference data ------------------------------------------------------
create policy "active levels are public"
  on public.academic_levels for select
  to anon, authenticated
  using (is_active);

create policy "active categories are public"
  on public.award_categories for select
  to anon, authenticated
  using (is_active);

create policy "published announcements are public"
  on public.announcements for select
  to anon, authenticated
  using (is_published and published_at <= now());

-- Participant data: administrators only --------------------------------------
create policy "admins read profiles"
  on public.profiles for select
  to authenticated
  using (public.is_admin());

create policy "admins read submissions"
  on public.questionnaire_submissions for select
  to authenticated
  using (public.is_admin());

create policy "admins read nominations"
  on public.nominations for select
  to authenticated
  using (public.is_admin());

create policy "admins read appreciations"
  on public.appreciation_messages for select
  to authenticated
  using (public.is_admin());

create policy "admins moderate appreciations"
  on public.appreciation_messages for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "admins read votes"
  on public.votes for select
  to authenticated
  using (public.is_admin());

create policy "admins read wrapped results"
  on public.wrapped_results for select
  to authenticated
  using (public.is_admin());

create policy "admins read settings"
  on public.campaign_settings for select
  to authenticated
  using (public.is_admin());

-- Award nominees: shortlisted names are public, everything else is admin-only.
create policy "shortlisted nominees are public"
  on public.award_nominees for select
  to anon, authenticated
  using (
    status = 'shortlisted'
    and exists (
      select 1 from public.award_categories c
       where c.id = award_nominees.category_id
         and c.is_active
    )
  );

create policy "admins manage nominees"
  on public.award_nominees for all
  to authenticated
  using (public.is_campaign_admin())
  with check (public.is_campaign_admin());

-- Administration -------------------------------------------------------------
create policy "admins read their own admin row"
  on public.admin_users for select
  to authenticated
  using (auth_user_id = auth.uid() or public.is_owner());

create policy "owner manages admins"
  on public.admin_users for all
  to authenticated
  using (public.is_owner())
  with check (public.is_owner());

create policy "owner reads audit logs"
  on public.audit_logs for select
  to authenticated
  using (public.is_owner());

-- Private tables get no anon grants at all, on top of RLS. -------------------
revoke all on public.profiles                 from anon;
revoke all on public.questionnaire_submissions from anon;
revoke all on public.nominations              from anon;
revoke all on public.appreciation_messages    from anon;
revoke all on public.votes                    from anon;
revoke all on public.wrapped_results          from anon;
revoke all on public.admin_users              from anon;
revoke all on public.audit_logs               from anon;
revoke all on public.campaign_settings        from anon;
revoke all on public.request_throttle         from anon;
revoke all on public.request_throttle         from authenticated;
