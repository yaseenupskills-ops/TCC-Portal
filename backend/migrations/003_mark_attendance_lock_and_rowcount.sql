-- Fix for review finding #3: mark_attendance TOCTOU + ambiguous marked/already_marked.
-- Run this AFTER docs/schema.sql.
--
-- Risks:
--  1. The session is_open check and the attendance insert are not atomic;
--     the session could be closed in between.
--  2. IF FOUND after INSERT ... ON CONFLICT DO NOTHING is easy to misread;
--     GET DIAGNOSTICS row_count unambiguously tells whether a row was inserted.
--
-- Fix: lock the session row (FOR UPDATE) before checking is_open, and use
-- row_count to decide 'marked' vs 'already_marked'.

create or replace function public.mark_attendance(p_session_id uuid, p_member_code text)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_member uuid;
  v_open   boolean;
  v_rows   integer;
begin
  if not public.is_lead() then
    raise exception 'Only leads can mark attendance';
  end if;

  -- Lock the session row so it cannot be closed mid-transaction.
  select is_open into v_open
  from public.sessions
  where id = p_session_id
  for update;
  if v_open is null then return 'session_not_found'; end if;
  if not v_open then return 'session_closed'; end if;

  select id into v_member from public.profiles
  where member_code = upper(trim(p_member_code));
  if v_member is null then return 'member_not_found'; end if;

  insert into public.attendance (session_id, member_id, scanned_by)
  values (p_session_id, v_member, auth.uid())
  on conflict (session_id, member_id) do nothing;

  get diagnostics v_rows = row_count;
  if v_rows > 0 then return 'marked'; else return 'already_marked'; end if;
end;
$$;
