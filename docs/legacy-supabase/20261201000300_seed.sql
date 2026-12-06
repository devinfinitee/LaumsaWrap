-- ---------------------------------------------------------------------------
-- Reference data and campaign defaults
-- Safe to re-run: inserts do not overwrite administrator edits.
-- ---------------------------------------------------------------------------

insert into public.academic_levels (code, label, sort_order)
values
  ('100', '100 Level', 1),
  ('200', '200 Level', 2),
  ('300', '300 Level', 3),
  ('400', '400 Level', 4),
  ('500', '500 Level', 5),
  ('600', '600 Level', 6)
on conflict (code) do nothing;

insert into public.award_categories
  (slug, name, meaning, sort_order, is_optional, selection_mode, wrapped_slide_key)
values
  ('friend-of-the-year', 'Friend of the Year',
   'A person who made a meaningful difference to your year.', 1, true, 'admin', 'friend_of_the_year'),
  ('day-one-award', 'Day-One Award',
   'A consistently dependable friend, from the very beginning.', 2, true, 'admin', null),
  ('unexpected-connection', 'Unexpected Connection',
   'A friendship you did not see coming.', 3, true, 'admin', 'unexpected_connection'),
  ('human-safe-space', 'Human Safe Space',
   'Someone with whom you feel genuinely supported.', 4, true, 'admin', null),
  ('academic-lifeline', 'Academic Lifeline',
   'A person who regularly helps you academically.', 5, true, 'admin', 'academic_lifeline'),
  ('posting-companion', 'Posting Companion',
   'Someone who makes clinical postings more enjoyable.', 6, true, 'admin', null),
  ('examination-prayer-warrior', 'Examination Prayer Warrior',
   'Someone who encourages others through exam season.', 7, true, 'admin', null),
  ('human-meme', 'Human Meme',
   'The person who reliably makes everyone laugh.', 8, true, 'admin', 'human_meme'),
  ('ceo-of-late-replies', 'CEO of Late Replies',
   'A playful award for the friend who replies three days later.', 9, true, 'admin', null),
  ('walking-google', 'Walking Google',
   'Someone known for useful knowledge, offered freely.', 10, true, 'admin', null),
  ('unsung-hero', 'Unsung Hero',
   'Someone who helps without seeking recognition.', 11, true, 'admin', null),
  ('silent-supporter', 'Silent Supporter',
   'Someone who quietly supports others, without a spotlight.', 12, true, 'admin', null)
on conflict (slug) do nothing;

insert into public.campaign_settings (key, value, description)
values
  ('campaign_year', '2026'::jsonb, 'Displayed throughout the campaign.'),
  ('association_name', '"LAUMSA"'::jsonb, 'Short association name used in the wordmark.'),
  ('association_full_name', '""'::jsonb, 'Full association name. Leave empty to show the short name only.'),
  ('social_director', '"Office of the Social Director"'::jsonb, 'Attribution shown in the footer and Wrapped cards.'),
  ('contact_email', '""'::jsonb, 'Public contact address. Leave empty to hide the contact block.'),
  ('questionnaire_status', '"open"'::jsonb, 'open, scheduled or closed.'),
  ('questionnaire_opens_at', 'null'::jsonb, 'ISO timestamp. Empty means no scheduled opening.'),
  ('questionnaire_closes_at', 'null'::jsonb, 'ISO timestamp. Empty means no published closing date yet.'),
  ('appreciation_public_enabled', 'true'::jsonb, 'Allow senders to choose public display.'),
  ('anonymous_appreciations_enabled', 'true'::jsonb, 'Allow anonymous appreciation messages.'),
  ('voting_enabled', 'false'::jsonb, 'Master switch for public award voting.'),
  ('voting_opens_at', 'null'::jsonb, 'ISO timestamp for voting opening.'),
  ('voting_closes_at', 'null'::jsonb, 'ISO timestamp for voting closing.'),
  ('results_visible', 'false'::jsonb, 'Reveal award results publicly.'),
  ('results_revealed_at', 'null'::jsonb, 'Optional reveal timestamp. Results stay hidden before it.'),
  ('wrapped_enabled', 'true'::jsonb, 'Generate and serve personal Wrapped cards.'),
  ('wrapped_slides', '["cover","friend_of_the_year","unexpected_connection","human_meme","academic_lifeline","appreciation","closing"]'::jsonb, 'Slides administrators allow in generated cards.'),
  ('comedy_slide_label', '"Human Meme"'::jsonb, 'Label for the comedy slide. Confirm with the Social Director.'),
  ('card_requires_full_questionnaire', 'false'::jsonb, 'If true, only completed questionnaires receive a card.'),
  ('scope_levels', '["100","200","300","400","500","600"]'::jsonb, 'Academic levels included in the campaign.'),
  ('duplicate_policy', '"student_id"'::jsonb, 'Duplicate submission control. Phase 1 uses student ID.'),
  ('consent_version', '"2026-1"'::jsonb, 'Version of the public-display consent text.'),
  ('retention_days_after_campaign', '90'::jsonb, 'Data retention window after the campaign closes.'),
  ('directory_search_enabled', 'true'::jsonb, 'Let participants search other participants when nominating.'),
  ('nominations_minimum', '1'::jsonb, 'Minimum nominations required to submit.')
on conflict (key) do nothing;
