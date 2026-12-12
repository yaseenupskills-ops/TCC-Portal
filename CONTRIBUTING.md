# Contributing to TCC Portal

Welcome to the team! These simple rules keep 12 people working on one project without stepping on each other.

---

## The golden rules

1. **Never push directly to `main`.** Always work on your own branch.
2. **One person, one task, one branch.** Work only on the task assigned to you.
3. **Open a pull request (PR) when your piece works.** Your group lead reviews it.
4. **Never commit secrets.** No `.env` files, passwords, or API keys in the repo.
5. **Ask for help early.** Being stuck silently costs the whole team time.

---

## Getting set up

1. Make sure you have a GitHub account and have accepted the repo invite.
2. Install **Git**, **Node.js (LTS)**, and **VS Code**.
3. Clone the repo:
   ```bash
   git clone https://github.com/<org-or-user>/tcc-portal.git
   cd tcc-portal
   ```

---

## Branch naming

Use this format:

```
group<number>/<short-task-name>-<yourname>
```

Examples:

- `group1/auth-api-saran`
- `group2/upload-form-nanda`
- `group3/qr-scanner-kripal`

---

## Daily workflow

```bash
# 1. Get the latest main
git checkout main
git pull origin main

# 2. Create your branch (first time only)
git checkout -b group2/upload-api-yourname

# 3. Do your work, then save it in small commits
git add .
git commit -m "add upload endpoint with file size check"

# 4. Keep your branch updated with main
git pull origin main

# 5. Push your branch
git push origin group2/upload-api-yourname
```

Then open a **Pull Request** on GitHub from your branch into `main`.

---

## Commit messages

Write short messages that say what changed.

| Good | Not good |
|------|----------|
| `add QR scan endpoint` | `changes` |
| `fix duplicate upload check` | `update` |
| `build weekly task board UI` | `done` |

Commit small and often. It makes mistakes easy to undo.

---

## Pull requests

- Fill in the PR template.
- Keep PRs **small and focused** on one task.
- Make sure the code runs on your machine before you open the PR.
- **Reviewer:** your group lead. If they ask for changes, fix them on the same branch and push again.
- Final merges into `main` are done by the overall lead (Yaseen).
- After your PR is merged, delete your branch and pull the latest `main`.

---

## Frontend and backend: how we stay connected

- The **API contract** (`docs/api-contract.md`) lists every endpoint and what data it sends and receives. Follow it exactly.
- If you need to change an endpoint, tell your group lead first and update the contract in the same PR.
- **Frontend developers** use mock data until the real endpoint is ready, then switch over.
- **Backend developers** announce in the group chat when an endpoint is ready to use.

---

## Code style

- Use clear names (`getMemberStars`, not `gms`).
- Keep functions short and focused.
- Add a short comment when something isn't obvious.
- Remove unused code and `console.log` debugging before you open a PR.
- Frontend: use the shared design system components. Don't create your own colors or buttons.

---

## Folder ownership

| Folder | Who works here |
|--------|----------------|
| `frontend/` | Frontend developers, in the feature folder for their task |
| `backend/` | Backend developers, in the folder for their feature |
| `docs/` | Group leads (API contract and schema) |

Stay inside your own feature folder. This avoids merge conflicts.

---

## Secrets and security

- Keep keys in `.env` files, and make sure `.env` is listed in `.gitignore`.
- Share keys with teammates privately, never in the repo.
- The Supabase **service role key** must never appear in frontend code.
- If you commit a secret by mistake, tell your group lead immediately so the key can be replaced.

---

## Weekly check-in

Every week, post in the group:

1. What I finished
2. What I'm working on next
3. What is blocking me

---

Thanks for building this with us. 🙌
