# TCC Portal — Backend (Supabase)

Database schema, functions, triggers, RLS policies, and the storage bucket live
in `docs/schema.sql`. This repo's backend agent only touches `backend/` and
`docs/`; never `frontend/`.

## 1. Run the schema (do once)

1. Open **Supabase Dashboard → SQL Editor → New query**.
2. Paste the entire contents of `docs/schema.sql` and click **Run**.
3. The script creates: `profiles`, `uploads`, `sessions`, `attendance`,
   `tasks`, `task_assignments`, the `leaderboard` view, star/attendance/task
   functions, RLS policies, and the private storage bucket `uploads`
   (5 MB, PDF/JPG/PNG, path `<user-id>/<filename>`).

The schema is the source of truth. Do not edit `docs/schema.sql` directly;
add changes as numbered SQL files in `backend/migrations/` (for example, the
fixes already there: `001_lock_daily_star_cap.sql`,
`002_require_hash_for_file_uploads.sql`, `003_mark_attendance_lock_and_rowcount.sql`)
and tell the developer to run them in the SQL Editor after the schema.

## 2. Create the first admin / promote a lead or admin

Roles (`member`, `lead`, `admin`) change **only in the SQL Editor**, never from
the app.

1. Sign up once through the app (or **Authentication → Users** in the
   Dashboard). The `on_auth_user_created` trigger runs `public.handle_new_user()`,
   which auto-creates the `profiles` row and assigns a member ID like
   `TCC-2026-001`.
2. In the SQL Editor, promote yourself:

   ```sql
   -- by email
   update public.profiles set role = 'admin' where email = 'you@example.com';

   -- or by id
   update public.profiles set role = 'lead' where id = '00000000-0000-0000-0000-000000000000';
   ```

3. Verify:

   ```sql
   select id, member_code, email, role, stars from public.profiles;
   select public.is_lead();   -- true if you are a lead or admin
   ```

## 3. Test in the SQL Editor

Run these snippets one at a time in **SQL Editor → New query**:

```sql
-- 1. Leaderboard
select * from public.leaderboard limit 10;

-- 2. Profiles and roles
select id, member_code, full_name, role, stars from public.profiles;

-- 3. Sessions
select * from public.sessions order by starts_at desc;

-- 4. mark_attendance (lead only; mutates attendance)
--    Returns: 'marked' | 'already_marked' | 'session_closed' |
--    'session_not_found' | 'member_not_found'
select public.mark_attendance(
  '<session-id-from-above>', 'TCC-2026-001'
);

-- 5. adjust_stars (lead only)
select public.adjust_stars('<member-id-from-profiles>', 5);

-- 6. Storage bucket exists
select id, name, public, file_size_limit from storage.buckets where id = 'uploads';
```

`mark_attendance` and `adjust_stars` mutate data — that is expected when
testing.

## 4. Environment variables (frontend, not this folder)

`frontend/.env.local` (never commit):

```
NEXT_PUBLIC_SUPABASE_URL=<your-project-url>
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable (anon) key>
```

The secret key (`sb_secret_...`) is never used in frontend code and never committed.

## 5. Rules that must never be broken

- Never disable Row Level Security; never write policies that open a table to
  everyone.
- Stars are decided by the database (`award_stars()` trigger + `adjust_stars()`
  RPC). Never compute or send stars from the frontend.
- Attendance is written only through `mark_attendance()`, never by inserting
  into `attendance` directly.
- Role changes happen only in the Supabase SQL Editor.
- Compute a SHA-256 hash of each file in the browser and send it as
  `file_hash`.

## 6. Migration order

Apply `docs/schema.sql` first, then migrations in number order:

```
001_lock_daily_star_cap.sql
002_require_hash_for_file_uploads.sql
003_mark_attendance_lock_and_rowcount.sql
```

See `backend/migrations/000_REVIEW_FINDINGS.md` for the schema review behind
each migration.
