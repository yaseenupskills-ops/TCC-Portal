-- Fix for review finding #1: race condition on the daily star cap.
-- Run this AFTER docs/schema.sql.
--
-- Risk: award_stars() counts today's starred uploads and then decides stars,
-- with no locking. Two concurrent uploads by the same member can both pass the
-- daily_cap check and both earn 10 stars, breaking the cap.
--
-- Fix: take a transaction-level advisory lock keyed by member + Kolkata date
-- before counting today's starred uploads, so concurrent uploads serialize.

create or replace function public.award_stars()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  stars_per_upload constant integer := 10;   -- <- change here
  daily_cap        constant integer := 3;    -- <- change here
  todays           integer;
  lock_key         bigint;
begin
  -- Serialize per member per day so concurrent uploads cannot both pass the cap.
  select hashtext(
    new.member_id::text || '|' ||
    to_char((now() at time zone 'Asia/Kolkata'), 'YYYY-MM-DD')
  )::bigint into lock_key;
  perform pg_advisory_xact_lock(lock_key);

  select count(*) into todays
  from public.uploads
  where member_id = new.member_id
    and stars_awarded > 0
    and (created_at at time zone 'Asia/Kolkata')::date
        = (now() at time zone 'Asia/Kolkata')::date;

  if todays < daily_cap then
    new.stars_awarded := stars_per_upload;
  else
    new.stars_awarded := 0;
  end if;
  return new;
end;
$$;
