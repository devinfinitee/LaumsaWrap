-- ---------------------------------------------------------------------------
-- Public display views
--
-- These are the only database objects a public visitor can read beyond the
-- reference tables. Each view exposes an explicit column list and filters to
-- approved or published rows. Views run with the owner's rights (Supabase's
-- default for views), which is why direct anon grants on the base tables are
-- revoked in the RLS migration.
-- ---------------------------------------------------------------------------

create or replace view public.public_appreciations
with (security_invoker = false) as
select
  m.id,
  m.body,
  m.is_anonymous,
  m.recipient_name,
  case
    when m.is_anonymous then null
    else coalesce(p.full_name, m.sender_display_name)
  end as sender_name,
  m.created_at
from public.appreciation_messages m
left join public.profiles p on p.id = m.sender_profile_id
where m.visibility = 'public'
  and m.moderation_status = 'approved';

create or replace view public.public_nominees
with (security_invoker = false) as
select
  n.id,
  c.slug as category_slug,
  c.name as category_name,
  n.display_name,
  l.label as level_label,
  n.shortlisted_at
from public.award_nominees n
join public.award_categories c on c.id = n.category_id
left join public.academic_levels l on l.id = n.academic_level_id
where n.status = 'shortlisted'
  and c.is_active;

create or replace view public.public_award_results
with (security_invoker = false) as
select
  c.slug,
  c.name,
  c.sort_order,
  n.id as nominee_id,
  n.display_name,
  l.label as level_label,
  count(v.id)::integer as vote_count
from public.award_categories c
join public.award_nominees n
  on n.category_id = c.id
 and n.status = 'shortlisted'
left join public.votes v on v.nominee_id = n.id
left join public.academic_levels l on l.id = n.academic_level_id
where c.is_active
  and c.results_visible
  and (c.results_revealed_at is null or c.results_revealed_at <= now())
  -- The global reveal switch is a second gate. Without it, a category flag set
  -- too early would leak counts through this view even while the site hides
  -- results. Settings are jsonb, so read the scalar as text first.
  and coalesce(
    (select (s.value #>> '{}')::boolean
       from public.campaign_settings s
      where s.key = 'results_visible'),
    false
  )
  and coalesce(
    (select (s.value #>> '{}')::timestamptz
       from public.campaign_settings s
      where s.key = 'results_revealed_at'),
    now()
  ) <= now()
group by c.slug, c.name, c.sort_order, n.id, n.display_name, l.label;

revoke all on public.public_appreciations from public;
revoke all on public.public_nominees from public;
revoke all on public.public_award_results from public;

grant select on public.public_appreciations to anon, authenticated;
grant select on public.public_nominees to anon, authenticated;
grant select on public.public_award_results to anon, authenticated;
