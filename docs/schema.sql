-- =====================================================================
-- TCC Portal: database schema (Supabase / PostgreSQL)
-- Run once in: Supabase Dashboard -> SQL Editor -> New query -> Run
--
-- Rules you can change (search for them below):
--   stars_per_upload = 10      (function award_stars)
--   daily_cap        = 3       (starred uploads per member per day)
--   time zone        = Asia/Kolkata
-- =====================================================================

-- ---------- 1. MEMBERS (profiles) ------------------------------------

create sequence if not exists public.member_seq start 1;

create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  member_code text unique not null default (
    'TCC-' || to_char(now() at time zone 'Asia/Kolkata', 'YYYY') || '-' ||
    lpad(nextval('public.member_seq')::text, 3, '0')
  ),
  full_name   text not null,
  email       text,
  domain      text,                                   -- e.g. web, ai, cyber
  role        text not null default 'member'
              check (role in ('member', 'lead', 'admin')),
  stars       integer not null default 0 check (stars >= 0),
  created_at  timestamptz not null default now()
);

-- Helper: is the current user a lead or admin?
create or replace function public.is_lead()
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('lead', 'admin')
  );
$$;

-- Auto-create a profile (and member ID) when someone signs up.
-- The signup form can send full_name and domain as user metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, domain)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.email,
    new.raw_user_meta_data->>'domain'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- 2. UPLOADS AND STARS -------------------------------------

create table public.uploads (
  id             uuid primary key default gen_random_uuid(),
  member_id      uuid not null references public.profiles(id) on delete cascade,
  kind           text not null check (kind in ('certificate', 'work')),
  title          text not null,
  description    text,
  domain         text,
  file_path      text,            -- path inside the 'uploads' storage bucket
  link_url       text,            -- e.g. GitHub link for a work item
  file_hash      text,            -- SHA-256 computed by the frontend (duplicate check)
  stars_awarded  integer not null default 0,
  created_at     timestamptz not null default now(),
  check (file_path is not null or link_url is not null)
);

-- Same file cannot be uploaded twice by the same member.
create unique index uploads_no_duplicate_file
  on public.uploads (member_id, file_hash) where file_hash is not null;

-- Decide stars BEFORE the row is saved (ignores anything the client sends).
create or replace function public.award_stars()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  stars_per_upload constant integer := 10;   -- <- change here
  daily_cap        constant integer := 3;    -- <- change here
  todays           integer;
begin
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

create trigger uploads_award_stars
  before insert on public.uploads
  for each row execute function public.award_stars();

-- Add stars to the member after an upload.
create or replace function public.add_stars_after_upload()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set stars = stars + new.stars_awarded
  where id = new.member_id;
  return new;
end;
$$;

create trigger uploads_add_stars
  after insert on public.uploads
  for each row execute function public.add_stars_after_upload();

-- Take the stars back automatically when an upload is deleted.
create or replace function public.remove_stars_after_delete()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set stars = greatest(stars - old.stars_awarded, 0)
  where id = old.member_id;
  return old;
end;
$$;

create trigger uploads_remove_stars
  after delete on public.uploads
  for each row execute function public.remove_stars_after_delete();

-- Leads can adjust stars manually (positive or negative).
create or replace function public.adjust_stars(p_member_id uuid, p_delta integer)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_lead() then
    raise exception 'Only leads can adjust stars';
  end if;
  update public.profiles set stars = greatest(stars + p_delta, 0)
  where id = p_member_id;
end;
$$;

-- Leaderboard
create view public.leaderboard with (security_invoker = true) as
  select id, member_code, full_name, domain, stars
  from public.profiles
  order by stars desc, full_name asc;

-- ---------- 3. QR ATTENDANCE -----------------------------------------
-- Each member's QR code contains their member_code (e.g. TCC-2026-014).
-- A lead opens a session, scans member QR codes, and the app calls
-- mark_attendance(). Double scans are ignored.

create table public.sessions (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  starts_at   timestamptz not null default now(),
  is_open     boolean not null default true,
  created_by  uuid references public.profiles(id)
);

create table public.attendance (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references public.sessions(id) on delete cascade,
  member_id   uuid not null references public.profiles(id) on delete cascade,
  scanned_at  timestamptz not null default now(),
  scanned_by  uuid references public.profiles(id),
  unique (session_id, member_id)
);

-- Returns: 'marked', 'already_marked', 'session_closed',
--          'session_not_found' or 'member_not_found'
create or replace function public.mark_attendance(p_session_id uuid, p_member_code text)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_member uuid;
  v_open   boolean;
begin
  if not public.is_lead() then
    raise exception 'Only leads can mark attendance';
  end if;

  select is_open into v_open from public.sessions where id = p_session_id;
  if v_open is null then return 'session_not_found'; end if;
  if not v_open then return 'session_closed'; end if;

  select id into v_member from public.profiles
  where member_code = upper(trim(p_member_code));
  if v_member is null then return 'member_not_found'; end if;

  insert into public.attendance (session_id, member_id, scanned_by)
  values (p_session_id, v_member, auth.uid())
  on conflict (session_id, member_id) do nothing;

  if found then return 'marked'; else return 'already_marked'; end if;
end;
$$;

-- ---------- 4. WEEKLY TASKS ------------------------------------------

create table public.tasks (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  description  text,
  domain       text,
  deadline     timestamptz,
  week_start   date not null default date_trunc('week', now())::date,
  created_by   uuid references public.profiles(id),
  created_at   timestamptz not null default now()
);

create table public.task_assignments (
  id              uuid primary key default gen_random_uuid(),
  task_id         uuid not null references public.tasks(id) on delete cascade,
  member_id       uuid not null references public.profiles(id) on delete cascade,
  status          text not null default 'pending'
                  check (status in ('pending', 'submitted', 'done')),
  submission_url  text,
  submission_note text,
  submitted_at    timestamptz,
  unique (task_id, member_id)
);

-- Members may only move their own task between pending and submitted.
-- Only leads can mark a task as done or change who it belongs to.
create or replace function public.restrict_assignment_update()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_lead() then
    if new.task_id <> old.task_id or new.member_id <> old.member_id then
      raise exception 'You cannot change the assignment itself';
    end if;
    if new.status not in ('pending', 'submitted') then
      raise exception 'Only leads can mark a task as done';
    end if;
    if new.status = 'submitted' and old.status <> 'submitted' then
      new.submitted_at := now();
    end if;
  end if;
  return new;
end;
$$;

create trigger task_assignments_restrict
  before update on public.task_assignments
  for each row execute function public.restrict_assignment_update();

-- ---------- 5. ACCESS RULES (Row Level Security) ---------------------
-- With these rules the publishable key is safe in the browser.

alter table public.profiles         enable row level security;
alter table public.uploads          enable row level security;
alter table public.sessions         enable row level security;
alter table public.attendance       enable row level security;
alter table public.tasks            enable row level security;
alter table public.task_assignments enable row level security;

-- profiles: everyone logged in can read (leaderboard); members edit only
-- their own name and domain. Stars, role and member_code are protected.
create policy "profiles_read"   on public.profiles for select to authenticated using (true);
create policy "profiles_update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated;
grant  update (full_name, domain) on public.profiles to authenticated;

-- uploads: members see and add their own; leads see and can delete all.
create policy "uploads_read" on public.uploads for select to authenticated
  using (member_id = auth.uid() or public.is_lead());
create policy "uploads_insert" on public.uploads for insert to authenticated
  with check (member_id = auth.uid());
create policy "uploads_delete" on public.uploads for delete to authenticated
  using (member_id = auth.uid() or public.is_lead());

-- sessions: everyone can read; only leads create or change.
create policy "sessions_read"  on public.sessions for select to authenticated using (true);
create policy "sessions_write" on public.sessions for all to authenticated
  using (public.is_lead()) with check (public.is_lead());

-- attendance: members see their own; leads see all. Writes only through
-- mark_attendance() above.
create policy "attendance_read" on public.attendance for select to authenticated
  using (member_id = auth.uid() or public.is_lead());

-- tasks: everyone can read; only leads create or change.
create policy "tasks_read"  on public.tasks for select to authenticated using (true);
create policy "tasks_write" on public.tasks for all to authenticated
  using (public.is_lead()) with check (public.is_lead());

-- task assignments: members see and submit their own; leads manage all.
create policy "assignments_read" on public.task_assignments for select to authenticated
  using (member_id = auth.uid() or public.is_lead());
create policy "assignments_lead_write" on public.task_assignments for insert to authenticated
  with check (public.is_lead());
create policy "assignments_update" on public.task_assignments for update to authenticated
  using (member_id = auth.uid() or public.is_lead())
  with check (member_id = auth.uid() or public.is_lead());
create policy "assignments_lead_delete" on public.task_assignments for delete to authenticated
  using (public.is_lead());

-- ---------- 6. FILE STORAGE ------------------------------------------
-- Private bucket, 5 MB limit, PDF/JPG/PNG only.
-- Files must be saved under a folder named after the member's user id:
--   <user-id>/<filename>

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('uploads', 'uploads', false, 5242880,
        array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "storage_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "storage_read_own_or_lead" on storage.objects for select to authenticated
  using (bucket_id = 'uploads'
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_lead()));
create policy "storage_delete_own_or_lead" on storage.objects for delete to authenticated
  using (bucket_id = 'uploads'
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_lead()));

-- ---------- 7. AFTER YOU RUN THIS ------------------------------------
-- 1. Sign up once through your app (or Dashboard -> Authentication -> Users).
-- 2. Make yourself admin (replace the email), then run this line:
--
--    update public.profiles set role = 'admin' where email = 'your-email@example.com';
--
-- 3. Promote leads the same way, using role = 'lead'.
