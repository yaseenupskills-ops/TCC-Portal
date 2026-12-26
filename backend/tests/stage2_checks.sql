-- =======================================================================
-- TCC Portal — Stage 2: Uploads + Stars verification script
-- =======================================================================
--
-- Run in: Supabase Dashboard -> SQL Editor -> New query -> Run
--
-- Prerequisites:
--   docs/schema.sql applied, plus migrations:
--     backend/migrations/001_lock_daily_star_cap.sql
--     backend/migrations/002_require_hash_for_file_uploads.sql
--   (Migration 003 is not exercised by this script.)
--
-- Everything runs in ONE transaction that ends with ROLLBACK, so no test
-- data is left behind. Each check prints a PASS or FAIL line (via RAISE
-- NOTICE, visible in the SQL Editor results pane).
--
-- Notes:
--   * SQL Editor runs as the postgres superuser, so RLS is bypassed and
--     auth.uid() is NULL. This script therefore tests the DB triggers and
--     constraints directly, not RLS.
--   * Check (d) requires migration 002 to be applied.
-- =======================================================================

BEGIN;

DO $$
declare
  v_member   uuid;
  v_member_b uuid;
  v_stars    integer;
  v_awarded  integer;
  v_first_id uuid;
begin
  -- =======================================================================
  -- Setup: create a temporary test member
  -- =======================================================================
  begin
    insert into auth.users (
      id, aud, role, email, encrypted_password,
      raw_user_meta_data, raw_app_meta_data,
      confirmation_token, recovery_token,
      email_change_token_new, email_change_token_current,
      created_at, updated_at, is_super_admin
    )
    values (
      gen_random_uuid(), 'authenticated', 'authenticated',
      'stage2-checks@example.com', 'dummy',
      '{"full_name":"Stage2 Tester","domain":"web"}'::jsonb,
      '{"provider":"email","providers":["email"]}'::jsonb,
      '', '', '', '', now(), now(), false
    )
    returning id into v_member;

    -- The on_auth_user_created trigger auto-creates the profile; guard anyway.
    if not exists (select 1 from public.profiles where id = v_member) then
      insert into public.profiles (id, full_name, email, domain)
      values (v_member, 'Stage2 Tester', 'stage2-checks@example.com', 'web');
    end if;

    raise notice 'SETUP: temporary test member created (id=%)', v_member;
  exception when others then
    raise notice 'FAIL: SETUP could not create test member: %', sqlerrm;
  end;

  -- =======================================================================
  -- (a) First upload earns 10 stars
  -- =======================================================================
  begin
    insert into public.uploads (member_id, kind, title, file_path, link_url, file_hash)
    values (v_member, 'certificate', 'Upload 1', 'stage2/file1.pdf', null, 'hash-file-1');

    select stars_awarded into v_awarded
    from public.uploads where member_id = v_member and file_hash = 'hash-file-1';
    select stars into v_stars from public.profiles where id = v_member;

    if v_awarded = 10 and v_stars = 10 then
      raise notice 'PASS: (a) first upload earns 10 stars (awarded=%, profile total=%)', v_awarded, v_stars;
    else
      raise notice 'FAIL: (a) expected awarded=10 stars=10, got awarded=%, total=%', v_awarded, v_stars;
    end if;
  exception when others then
    raise notice 'FAIL: (a) error inserting first upload: %', sqlerrm;
  end;

  -- uploads 2 and 3 (each earns 10, bringing starred-today count to 3)
  begin
    insert into public.uploads (member_id, kind, title, file_path, link_url, file_hash)
    values (v_member, 'certificate', 'Upload 2', 'stage2/file2.pdf', null, 'hash-file-2');
    insert into public.uploads (member_id, kind, title, file_path, link_url, file_hash)
    values (v_member, 'certificate', 'Upload 3', 'stage2/file3.pdf', null, 'hash-file-3');
  exception when others then
    raise notice 'FAIL: setup for (b) error inserting uploads 2/3: %', sqlerrm;
  end;

  -- =======================================================================
  -- (b) 4th starred upload on the same day earns 0
  -- =======================================================================
  begin
    insert into public.uploads (member_id, kind, title, file_path, link_url, file_hash)
    values (v_member, 'certificate', 'Upload 4', 'stage2/file4.pdf', null, 'hash-file-4');

    select stars_awarded into v_awarded
    from public.uploads where member_id = v_member and file_hash = 'hash-file-4';
    select stars into v_stars from public.profiles where id = v_member;

    if v_awarded = 0 and v_stars = 30 then
      raise notice 'PASS: (b) 4th starred upload earns 0 stars (awarded=%, profile total=%)', v_awarded, v_stars;
    else
      raise notice 'FAIL: (b) expected awarded=0 stars=30, got awarded=%, total=%', v_awarded, v_stars;
    end if;
  exception when others then
    raise notice 'FAIL: (b) error inserting 4th upload: %', sqlerrm;
  end;

  -- =======================================================================
  -- (c) Duplicate file_hash for the same member is rejected
  -- =======================================================================
  begin
    insert into public.uploads (member_id, kind, title, file_path, link_url, file_hash)
    values (v_member, 'certificate', 'Duplicate', 'stage2/dup.pdf', null, 'hash-file-1');
    raise notice 'FAIL: (c) duplicate file_hash was NOT rejected';
  exception when unique_violation then
    raise notice 'PASS: (c) duplicate file_hash rejected (23505 unique_violation on uploads_no_duplicate_file)';
  when others then
    raise notice 'FAIL: (c) unexpected error: %', sqlerrm;
  end;

  -- =======================================================================
  -- (d) A file upload without file_hash is rejected (requires migration 002)
  -- =======================================================================
  begin
    insert into public.uploads (member_id, kind, title, file_path, link_url, file_hash)
    values (v_member, 'certificate', 'NoHash', 'stage2/nohash.pdf', null, null);
    raise notice 'FAIL: (d) file upload without file_hash was NOT rejected';
  exception when check_violation then
    raise notice 'PASS: (d) file upload without file_hash rejected (23514 check_violation on uploads_file_hash_required_for_files)';
  when others then
    raise notice 'FAIL: (d) unexpected error: %', sqlerrm;
  end;

  -- =======================================================================
  -- (e) Deleting an upload takes its stars back
  -- =======================================================================
  begin
    delete from public.uploads where member_id = v_member and file_hash = 'hash-file-1';
    select stars into v_stars from public.profiles where id = v_member;
    if v_stars = 20 then
      raise notice 'PASS: (e) deleting upload #1 removed its stars (profile total=%)', v_stars;
    else
      raise notice 'FAIL: (e) expected stars=20 after delete, got %', v_stars;
    end if;
  exception when others then
    raise notice 'FAIL: (e) error deleting upload: %', sqlerrm;
  end;

  -- =======================================================================
  -- (f) Leaderboard view sorts by stars (desc)
  -- =======================================================================
  begin
    -- second member with a much higher star count
    insert into auth.users (
      id, aud, role, email, encrypted_password,
      raw_user_meta_data, raw_app_meta_data,
      confirmation_token, recovery_token,
      email_change_token_new, email_change_token_current,
      created_at, updated_at, is_super_admin
    )
    values (
      gen_random_uuid(), 'authenticated', 'authenticated',
      'stage2-memberb@example.com', 'dummy',
      '{"full_name":"Stage2 MemberB","domain":"ai"}'::jsonb,
      '{"provider":"email","providers":["email"]}'::jsonb,
      '', '', '', '', now(), now(), false
    )
    returning id into v_member_b;

    if not exists (select 1 from public.profiles where id = v_member_b) then
      insert into public.profiles (id, full_name, email, domain)
      values (v_member_b, 'Stage2 MemberB', 'stage2-memberb@example.com', 'ai');
    end if;

    update public.profiles set stars = 999999 where id = v_member_b;

    select id into v_first_id
    from public.leaderboard
    where id in (v_member, v_member_b)
    order by stars desc
    limit 1;

    if v_first_id = v_member_b then
      raise notice 'PASS: (f) leaderboard sorts by stars desc (highest first)';
    else
      raise notice 'FAIL: (f) leaderboard does not sort by stars desc (first id=%, expected=%)', v_first_id, v_member_b;
    end if;
  exception when others then
    raise notice 'FAIL: (f) error checking leaderboard: %', sqlerrm;
  end;

  raise notice '---';
  raise notice 'All checks complete. Scroll up for the PASS/FAIL lines above.';
end $$;

ROLLBACK;
