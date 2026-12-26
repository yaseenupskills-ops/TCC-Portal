# Schema review findings (docs/schema.sql vs AGENTS.md)

Reviewed `docs/schema.sql` against `AGENTS.md`. `schema.sql` itself must not be
changed; suggested fixes live as numbered SQL migrations in this directory,
to be run **after** `docs/schema.sql`.

## Findings

| # | Area | Finding | Severity | Fix |
|---|------|---------|----------|-----|
| 1 | uploads / stars | **Race condition on the daily star cap.** `award_stars()` counts today's starred uploads then decides stars, with no locking. Two concurrent uploads by the same member can both see `todays < daily_cap` and both earn 10 stars, breaking the cap of 3 starred uploads/day. | High | `001_lock_daily_star_cap.sql` — `pg_advisory_xact_lock` per member per Kolkata date inside `award_stars()`. |
| 2 | uploads | **Duplicate uploads can bypass the dedup index.** `uploads_no_duplicate_file` only covers rows where `file_hash is not null`. AGENTS.md requires a SHA-256 `file_hash` for every file upload, but nothing enforces it, so a hash-less upload is never deduped. | Medium | `002_require_hash_for_file_uploads.sql` — `file_path` not null ⇒ `file_hash` not null. |
| 3 | attendance | **TOCTOU + unclear "marked vs already_marked".** `mark_attendance()` checks `is_open`, then inserts; the session could be closed in between. Also `IF FOUND` after `INSERT ... ON CONFLICT DO NOTHING` is easy to misread; use `GET DIAGNOSTICS row_count` instead. | Medium | `003_mark_attendance_lock_and_rowcount.sql` — `FOR UPDATE` on the session row; `row_count` distinguishes inserted vs skipped. |
| 4 | profiles | `email` is copied into `profiles` at signup. If a user changes their email in Auth later, `profiles.email` goes stale. No trigger keeps it in sync. | Low | Documented; no migration (email changes are rare and intentional). |
| 5 | uploads | `file_path` is unconstrained, but AGENTS.md requires `<user-id>/<filename>`. A wrong path breaks storage RLS (`storage.foldername(name)[1] = auth.uid()`). | Low | Documented; enforced by storage policy, not by a check constraint. |
| 6 | tasks | A member can update `submission_url`/`submission_note` while status is `pending`, then flip to `submitted`; `submitted_at` is only set on pending → submitted. That matches the intent ("members may only move their own task between pending and submitted"). | Low | None needed. |

## What's consistent with AGENTS.md (no fix needed)

- RLS enabled on every table; no table is open to everyone. ✅
- Role changes only via SQL (documented in `backend/README.md`), never from the app. ✅
- `stars` decided by the database (`award_stars()` trigger + `adjust_stars()` RPC). ✅
- Attendance written only through `mark_attendance()` — there is no INSERT policy on `attendance`. ✅
- `supabase.rpc` functions: `mark_attendance(p_session_id, p_member_code)` and `adjust_stars(p_member_id, p_delta)` match the contract. ✅
- Security-definer functions use `set search_path = public`. ✅
- Storage bucket `uploads`: private, 5 MB, PDF/JPG/PNG, path `<user-id>/<filename>`. ✅
