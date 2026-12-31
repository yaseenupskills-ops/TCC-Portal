# AGENTS.md: TCC Portal

Read this file fully before writing any code. It applies to every AI coding tool working in this repo (Antigravity for frontend, OpenCode for backend).

## What this project is
A club management portal for the Tamil Computing Club (TCC):
1. Members sign up and get a unique ID (e.g. `TCC-2026-001`) and a profile.
2. Members upload certificates and work under their domain and get stars instantly (no approval).
3. Leads see all uploads, a leaderboard, and can delete uploads or adjust stars.
4. QR attendance: each member's QR code contains their member ID, and a lead scans it in a session.
5. Leads assign weekly tasks to members, and members submit them.

Roles: see **Roles and domains** below. The solo developer (Yaseen) is the only person reviewing and merging.

## Roles and domains (migrations 005 & 008)
- **Roles (`profiles.role`):**
  - Core team: `president`, `vice_president`, `secretary`, `treasurer` (can manage all domains and view `/audit`).
  - Domain managers: `lead`, `co_lead` (can manage only their own domain; `co_lead` cannot remove members).
  - Regular member: `member`.
  - Only the `president` can assign `vice_president`, `secretary`, or `treasurer`. Other Core members can assign `lead`, `co_lead`, and `member`.
  - A team `lead` may appoint or release the `co_lead` of their own team via `assign_role` (`p_role: 'co_lead'` with their own domain, or `p_role: 'member'`). Co-Leads and regular members cannot do this.
- **Approval status (`profiles.status`):** `pending`, `active`, `removed`.
  - `pending` users see "Waiting for approval" and are blocked from the app.
  - `removed` users see "Your access has been removed. Contact the club core team." and are blocked from the app.
- **Canonical domains (`profiles.domain`, `sessions.domain`, `tasks.domain`):**
  - Exactly one of: `"Design Team"`, `"R&D Team"`, `"O&PR Team"`, `"Marketing Team"`, `"Media Team"`, `"Content Team"`, `"Technical Team"`.
  - Never put raw domain names in URLs, query strings, or React keys (because `&` breaks URLs); use `getDomainSlug()` / `getDomainFromSlug()` from `frontend/src/lib/domains.ts` (e.g. `"o-and-pr"` → `"O&PR Team"`).
  - `sessions.domain` and `tasks.domain` may be `null` for **Club-wide** items (Core only).
- **Member & audit RPCs:** `approve_member(p_member)`, `remove_member(p_member)`, `set_member_domain(p_member, p_domain)`, `assign_role(p_member, p_role, p_domain)`, `adjust_stars(p_member_id, p_delta)`, and `mark_attendance(p_session_id, p_member_code)` (now also returns `'wrong_domain'`).
- **Audit table:** `audit_log` (Core read-only, latest 100 actions at `/audit`).

## Stack
- Frontend: Next.js (React), in `frontend/`
- Backend: Supabase (PostgreSQL, Auth, Storage, Row Level Security), SQL and functions in `backend/` and `docs/`
- QR: a QR generation library (`qrcode`) and a camera scanner library (`html5-qrcode`)
- Hosting: Vercel

## Source of truth
- Database: `docs/schema.sql` (tables, triggers, access rules, storage bucket). Do not invent tables or columns that are not in it. If a change is needed, propose it, add it as a new SQL file in `backend/migrations/` (numbered, e.g. `001_add_column.sql`), and tell the developer to run it in the Supabase SQL Editor.
- API contract: `docs/api-contract.md` (once it exists). Follow it exactly.

Key names from the schema:
- Tables: `profiles`, `uploads`, `sessions`, `attendance`, `tasks`, `task_assignments`
- Foreign keys to members are called `member_id` (profiles use `id`)
- View: `leaderboard`
- Functions (call with `supabase.rpc`): `mark_attendance(p_session_id, p_member_code)` returns `marked | already_marked | session_closed | session_not_found | member_not_found`, and `adjust_stars(p_member_id, p_delta)` for leads
- Storage bucket: `uploads` (private, 5 MB, PDF/JPG/PNG). File path must be `<user-id>/<filename>`

## Rules that must never be broken
1. **Stars are decided by the database.** Never calculate or send stars from the frontend. Insert the upload row, and the trigger sets `stars_awarded` and updates the profile.
2. **Never use the secret key** (`sb_secret_...`) in frontend code or commit it. The frontend uses only the URL and the publishable key.
3. **Never commit `.env*` files.** Use `frontend/.env.local` with:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
4. **Never disable Row Level Security** and never write policies that open a table to everyone.
5. Role changes (`member`, `lead`, `admin`) happen only in the Supabase SQL Editor, never from the app.
6. Compute a SHA-256 hash of each file in the browser and send it as `file_hash` (it blocks duplicate uploads).
7. Attendance is written only through `mark_attendance()`, never by inserting into `attendance` directly.

## Who works where
- **Frontend agent (Antigravity):** only edits files inside `frontend/`.
- **Backend agent (OpenCode):** only edits files inside `backend/` and `docs/`.
- If one side needs something from the other, write it down in `docs/api-contract.md` instead of editing the other side's folder.

## Frontend notes
- Pages: login/signup, my profile (ID, stars, QR code, uploads), upload form, leaderboard, attendance scanner (leads), sessions list (leads), tasks (member view + lead view).
- Show friendly messages for the results of `mark_attendance` and for the daily star cap (an upload can succeed with 0 stars).
- Theme: dark "stone" look, colors vermilion `#a8391f`, gold `#c9a24b`, teal `#1c6e68`, background `#1c1712`. Fonts: Inter for UI, Arima for Tamil text.
- Keep components small and reusable. Mobile-first (the scanner is used on a phone).

## Git workflow
- Never push to `main`. Work on a branch named `frontend/<feature>` or `backend/<feature>`.
- Small commits with clear messages. Open a pull request when a feature works.
- Run the project and check it works before saying a task is done.

## Build order (do one stage at a time)
1. Auth + profile (signup, login, member ID shown, profile page)
2. Uploads + stars + leaderboard
3. QR attendance (member QR, lead scanner, sessions)
4. Weekly tasks
5. Polish, error messages, deploy to Vercel
