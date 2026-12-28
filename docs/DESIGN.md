# TCC Portal — Design System ("Etched in Stone")

This document is the source of truth for the visual language, design tokens, and shared UI primitives used across `frontend/`.

## Design direction
Dark, calm, and tactile — as if the interface is carved from warm dark stone with subtle gold inlays.

- **Do:** matte stone surfaces, hairline borders with a faint top inner highlight, muted earthy domain hues, crisp typography, generous spacing, tabular numerals for numbers, smooth 150–250ms transitions.
- **Do not:** neon accents, outer glows, gradient-on-black backgrounds, temple or kolam imagery, emojis as icons, or heavy drop shadows.

## Color tokens
Defined as CSS variables in `frontend/src/app/globals.css` and exposed to Tailwind v4 via `@theme inline`.

### Surfaces & ink
| Token | CSS variable | Value | Usage |
|---|---|---|---|
| App background | `--bg-app` | `#14110d` | Page canvas |
| Surface 1 | `--surface-1` | `#1c1712` | Primary cards, sidebar, mobile header |
| Surface 2 | `--surface-2` | `#241e17` | Nested cards, inputs, table headers, hover |
| Surface 3 | `--surface-3` | `#2d261e` | Active pills, pressed states, skeleton shimmer |
| Hairline border | `--border-stone` | `rgba(255, 255, 255, 0.07)` | Default borders and dividers |
| Strong border | `--border-stone-strong` | `rgba(255, 255, 255, 0.13)` | Focus/hover emphasis |
| Etched highlight | `--etched-highlight` | `inset 0 1px 0 rgba(255, 255, 255, 0.04)` | Top inner edge on raised surfaces |
| Text primary | `--text-primary` | `#f3ece1` | Headings, body copy |
| Text secondary | `--text-secondary` | `#b9ad9c` | Descriptions, metadata |
| Text muted | `--text-muted` | `#8a7f70` | Labels, placeholders, timestamps |

### Semantic accents
| Token | CSS variable | Value | Usage |
|---|---|---|---|
| Vermilion | `--accent-vermilion` | `#a8391f` | Primary actions, Lead role badge |
| Vermilion hover | `--accent-vermilion-hover` | `#c0452a` | Hover state for primary buttons |
| Gold | `--accent-gold` | `#c9a24b` | Stars, rank, achievements, President/Core accents |
| Teal | `--accent-teal` | `#1c6e68` | Active status surface, positive indicators |
| Teal text | `--accent-teal-text` | `#2a9d8f` | Accessible teal text on dark stone |
| Warning amber | `--accent-amber` | `#d49a42` | Pending status, overdue/warning states |
| Danger red | `--accent-danger` | `#c0392b` | Destructive actions, removed status, errors |

### Domain accents
Muted earthy hues used **only** for domain badges, avatars, and thin card top accent strips. Core Team roles (`president`, `vice_president`, `secretary`, `treasurer`) always display **Core Team** with gold (`#c9a24b`).

| Team | Hex |
|---|---|
| Design Team | `#b86f60` (muted terracotta) |
| R&D Team | `#6b82a8` (muted slate) |
| OLPR Team | `#b58b4e` (muted bronze) |
| Marketing Team | `#9b6b84` (muted mauve) |
| Media Team | `#78946e` (muted sage) |
| Content Team | `#b89762` (muted sandstone) |
| Technical Team | `#2a9d8f` (muted teal) |
| Core Team | `#c9a24b` (gold) |

## Badges
- **Role badges**
  - `President`: gold filled (`#c9a24b` surface, `#14110d` ink)
  - `Vice President` / `Secretary` / `Treasurer`: gold outline
  - `Lead`: vermilion filled (`#a8391f` surface, `#f3ece1` ink)
  - `Co-Lead`: vermilion outline
  - `Member`: neutral outline/surface
- **Status badges**
  - `pending`: amber
  - `active`: teal
  - `removed`: danger red

## Typography
Loaded via `next/font/google` in `frontend/src/app/layout.tsx`:
- **Inter (`--font-inter`)** — all UI text (`font-sans`).
- **Arima (`--font-arima`)** — Tamil text (`font-tamil`, always paired with `lang="ta"`).
- **Cormorant Garamond italic (`--font-display`)** — small display accents only (taglines, subtitles, empty states).
- **Scale:** `12px / 14px / 16px / 20px / 24px / 32px`. Use `tabular-nums` on every stat, rank, percentage, and date/count column.

## Elevation, radius & spacing
- **Spacing grid:** 4px / 8px multiples (`gap-2`, `gap-3`, `gap-4`, `p-5`, `p-6`).
- **Radius:** `12px` (`rounded-xl`) for controls/inputs/buttons/nested surfaces; `16px` (`rounded-2xl`) for cards and modals.
- **Shadows:** soft layered dark shadows paired with the etched inner top highlight.

## Libraries
Only the following UI libraries are allowed:
- Radix UI primitives (shadcn/ui style): `@radix-ui/react-dialog`, `@radix-ui/react-tabs`, `@radix-ui/react-slot`
- `lucide-react` (icons)
- `sonner` (toasts)
- `clsx` + `tailwind-merge` (`cn()` helper)

## Shared components (`frontend/src/components/ui/`)
- `Button` — `primary`, `secondary`, `ghost`, `danger`; sizes `sm`, `md`, `lg`, `icon`; `loading` spinner state; 44px minimum touch target on `md`/`lg`.
- `Input`, `Textarea`, `Select` — wrapped fields with label, optional hint, and accessible inline error text.
- `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter` — etched stone surface with optional thin `accentColor` top strip.
- `Badge` — variants for neutral, vermilion/outline, gold/outline, teal, amber, danger, plus domain/role/status helpers.
- `Avatar` — member initials with muted domain (or Core Team gold) tint.
- `Tabs` — Radix Tabs themed in stone.
- `Dialog` & `Sheet` — Radix Dialog themed for centered modals and slide-over/bottom mobile sheets.
- `Skeleton` — subtle stone shimmer matching final geometry (prevents layout shift).
- `EmptyState` — Lucide icon, title, Cormorant italic or muted description, optional action.
- `StatCard` — label, tabular numeric value, subtle icon, optional footnote or link.
- `ProgressBar` — thin stone track with accessible `role="progressbar"`.
- `PageHeader` — title, optional subtitle (or italic accent), and right-aligned actions.
- `DataTable` — semantic `<table>` on `md+` screens that automatically transforms into stacked cards below `md`.
- `Toaster` — Sonner toast provider themed to stone tokens.

## Navigation & App Shell
- **Desktop (`lg+`):** collapsible left sidebar (`248px` expanded / `76px` collapsed) with grouped navigation:
  - **Member:** Home (`/`), Profile (`/profile`), Upload (`/upload`), My uploads (`/uploads`), Leaderboard (`/leaderboard`), Attendance (`/attendance`), Tasks (`/tasks`).
  - **Manage (managers only):** Members (`/members`), Review (`/review`), Sessions (`/sessions`), Manage tasks (`/tasks/manage`).
  - **Club (Core only):** Audit (`/audit`).
  - Footer: avatar, name, role badge, and log out button.
- **Mobile (`< lg`):** sticky top bar + fixed bottom tab bar (**Home**, **Upload**, **Tasks**, **Profile**, **More** sheet with remaining Member/Manage/Club links and log out).
- `pending` and `removed` users never see navigation links; they are shown a full split-layout status screen with a Log out button (and **Check again** for `pending`).

## Motion & Accessibility
- Target WCAG AA contrast across all text/surface pairs.
- Visible focus rings (`focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:ring-offset-2 focus-visible:ring-offset-bg-app`).
- Full keyboard navigation inside Radix Dialogs, Sheets, and Tabs.
- Minimum `44px` tap targets on primary interactive controls on mobile.
- Transitions limited to `150ms–250ms` (hover, focus, subtle page fade).
- Respect `prefers-reduced-motion: reduce` globally in `globals.css`.
