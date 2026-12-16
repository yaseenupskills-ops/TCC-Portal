# TCC Portal

The official club management portal of the **Tamil Computing Club (TCC)**.

One place to manage members, their work, attendance, and weekly tasks. This replaces the scattered chats and sheets we use today.

> This is the first project of the TCC Technical Domain. Let's build it well. 🚀

---

## What the portal does

| # | Feature | Summary |
|---|---------|---------|
| 1 | **Member ID and Profile** | Every member gets a unique ID (e.g. `TCC-2026-014`), a domain (Web / AI / Cyber...), a star count, and a gallery of their work. |
| 2 | **Certificate and Work Upload** | Members upload certificates and projects under their domain. Stars are added to their profile instantly. No approval needed. |
| 3 | **Fair-play protection** | Daily limit on starred uploads per member, duplicate-file check, and stars removed automatically if a lead deletes an upload. |
| 4 | **Leaderboard and Review view** | Leads and admins can see all uploads, filter by member or domain, view the star leaderboard, and remove an upload or adjust stars. |
| 5 | **QR Attendance** | Each member has a personal QR code. A lead scans members in during a meeting, and attendance is recorded with the time. Reports are generated automatically. |
| 6 | **Weekly Task Assignment** | Leads create tasks (description, domain, deadline) and assign them to members. Members submit work, and leads see a weekly board: Pending / Submitted / Done. |

### Roles

- **Member:** uploads work, earns stars, shows their QR for attendance, completes weekly tasks.
- **Lead:** assigns tasks, takes attendance, views and moderates uploads.
- **Admin:** manages members, roles, and overall club data.

---

## Tech stack

| Layer | Tool |
|-------|------|
| Frontend | React / Next.js |
| Backend, auth, database, file storage | Supabase (PostgreSQL) |
| QR | A QR generation library and a camera scanning library |
| Hosting | Vercel |

---

## Team and groups

The technical team is split into 3 groups of 4 (2 backend + 2 frontend each). Each group owns its features from database to screen.

### Group 1: Core and Members
| Name | Role | Tasks |
|------|------|-------|
| Mohamed Yaseen | Backend, overall lead | Database schema, API contract, roles and permissions, deployment, final merges |
| Saran | Backend | Login/signup, sessions, role checks, member ID generation, profile API |
| Vishal Varshan | Frontend | Project setup, routing, API client, route guards, shared design system |
| Deepak | Frontend | Login/signup pages, profile page, domain tags, star count, work gallery |

### Group 2: Uploads and Leaderboard
| Name | Role | Tasks |
|------|------|-------|
| Kamalesh Kumar | Backend, group lead | Upload API, storage, validation, instant stars, daily limit, duplicate check, star removal on delete |
| Sri Ram | Backend | Uploads listing with filters, leaderboard API, remove/adjust stars |
| Nanda | Frontend | Upload form with preview, "my uploads" list, limit and duplicate messages |
| Shravan | Frontend | Leads' uploads view with filters, leaderboard page, remove/adjust action |

### Group 3: Attendance and Tasks
| Name | Role | Tasks |
|------|------|-------|
| Rakesh | Backend, group lead | Sessions, QR token per member, scan endpoint, duplicate-scan protection, attendance reports |
| Sanjai | Backend | Task create/assign/submit APIs, weekly board data, task status |
| Kripal Kumar | Frontend | Member QR page, lead scanner page, session start/stop, attendance report view |
| Jeffriel | Frontend | Task creation and assignment screens, member task view, weekly board |

> Group 1 finishes the foundation first (database, login, roles, design system). Groups 2 and 3 depend on it, so we aim to complete it in the first 3 days.

---

## Repository structure

```
tcc-portal/
├── frontend/      # React / Next.js app
├── backend/       # Supabase SQL, functions, and any server code
├── docs/          # api-contract.md, schema.sql, notes
├── .github/       # pull request template
├── CONTRIBUTING.md
└── README.md
```

---

## Getting started

1. **Clone the repo**
   ```bash
   git clone https://github.com/<org-or-user>/tcc-portal.git
   cd tcc-portal
   ```
2. **Create your own branch** (see [CONTRIBUTING.md](CONTRIBUTING.md))
   ```bash
   git checkout -b group2/upload-api-yourname
   ```
3. **Frontend setup** (once the frontend is initialised)
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
4. **Environment variables:** create `frontend/.env.local` with the values the group lead shares privately:
   ```
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
   ```
   Never commit `.env` files or secret keys. Never put the Supabase service role key in frontend code.

---

## How we work

- Frontend starts on **mock data** based on the API contract, so nobody waits for the backend.
- Backend delivers in this order: **login → uploads → attendance → tasks**.
- Nobody pushes directly to `main`. Everything goes through a pull request.
- Group leads review pull requests in their group. Final merges to `main` are done by the overall lead.
- Weekly check-in: what's done, what's next, what's blocked.

## Timeline (about 4 weeks)

| Week | Goal |
|------|------|
| 1 | API contract, database schema, login, project setup, first screens on mock data |
| 2-3 | Each group builds its features and connects them to the real APIs |
| 4 | Groups test each other's features, fix bugs, deploy |

---

## Documentation

- [Contributing guide](CONTRIBUTING.md)
- API contract: `docs/api-contract.md` (coming soon)
- Database schema: `docs/schema.sql` (coming soon)

---

Built with ❤️ by the TCC Technical Team.
