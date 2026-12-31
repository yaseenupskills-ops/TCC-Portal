# TCC Portal — Design System (Bold & Colourful)

This document defines the active visual system for `frontend/`. It replaces the retired dark "Etched in Stone" style.

## Direction
Bold, colourful, friendly student/community portal with flat vivid colour blocks, rounded corners, chunky tactile buttons, and clear visual hierarchy.

- **Light theme is the default** on first visit. Users can switch between **System**, **Light**, and **Dark** in the sidebar footer, mobile **More** sheet, or `/settings`.
- **No gradients on backgrounds, no glows, no neon.** Flat vivid fills and crisp 2px borders.

## Colour tokens (`frontend/src/app/globals.css`)
### Surfaces & text
| Token | Light (Default) | Dark |
|---|---|---|
| `--bg-app` | `#FBF7F0` | `#14112B` |
| `--surface-1` (card) | `#FFFFFF` | `#1E1A3A` |
| `--surface-2` | `#F4EDE0` | `#27224A` |
| `--surface-3` | `#EBE2D2` | `#322C5D` |
| `--border-stone` | `#EFE6D6` (`2px`) | `#2E2950` (`2px`) |
| `--text-primary` | `#1B1530` | `#F4F1FF` |
| `--text-secondary` | `#4A4263` | `#C4BFE0` |
| `--text-muted` | `#665C7D` (AA-tuned from `#7A7090`) | `#9B94BF` |

### Brand accents & AA contrast pairings
- **Vermilion:** vivid `#FF5A36` (dark ink `#1B1530` = `5.66:1`), deep `#C93E1F` (white ink = `5.01:1` AA) for primary buttons and hero greeting card.
- **Gold:** `#FFC53D` (dark ink `#1B1530` = `11.12:1` AA) — stars, achievements, Core Team, 1st place podium.
- **Violet:** vivid `#7C5CFF`, AA white-text fill `#6342F5` (`5.79:1` AA).
- **Mint:** `#2DD4A7` (dark ink `#1B1530` = `9.27:1` AA) — success, positive states.
- **Blue:** vivid `#3B82F6`, AA white-text fill `#2563EB` (`5.17:1` AA).
- **Pink:** `#FF5C8A` (dark ink `#1B1530` = `5.98:1` AA).
- **Orange:** `#FF9F1C` (dark ink `#1B1530` = `8.55:1` AA).
- **Cyan:** `#14B8D4` (dark ink `#1B1530` = `7.39:1` AA).

### Domain colours
| Team | Hue | Chip tint & dark ink |
|---|---|---|
| Design Team | Pink `#FF5C8A` | `--domain-design-soft` / `--domain-design-ink` |
| R&D Team | Violet `#7C5CFF` | `--domain-rnd-soft` / `--domain-rnd-ink` |
| O&PR Team | Orange `#FF9F1C` | `--domain-oandpr-soft` / `--domain-oandpr-ink` |
| Marketing Team | Cyan `#14B8D4` | `--domain-marketing-soft` / `--domain-marketing-ink` |
| Media Team | Vermilion `#FF5A36` | `--domain-media-soft` / `--domain-media-ink` |
| Content Team | Mint `#2DD4A7` | `--domain-content-soft` / `--domain-content-ink` |
| Technical Team | Blue `#3B82F6` | `--domain-technical-soft` / `--domain-technical-ink` |
| Core Team | Gold `#FFC53D` | `--gold-soft` / `--gold-ink` |

## Typography (`next/font/google`)
- **Plus Jakarta Sans** (`--font-heading`) — headings, stat numbers, badges, buttons.
- **Inter** (`--font-inter`) — body copy and forms.
- **Hind Madurai** (`--font-tamil`, `lang="ta"`) — Tamil text.
- Always apply `tabular-nums` to stats, ranks, percentages, and star counts.

## Shape, buttons & motion
- **Radii:** cards `20px`, buttons `14px`, chips/tabs fully rounded (`rounded-full`).
- **Chunky buttons:** `3px` darker bottom border, translate down `2px` when pressed (`active:translate-y-[2px] active:border-b`).
- **Motion (150–300ms, respects `prefers-reduced-motion`):** staggered card fade+rise (`40ms` steps), subtle hover lift (`-2px`), shimmer skeletons, animated star count-up, progress fills, and `canvas-confetti` when an upload earns stars.

## Gamification (frontend-only)
- **Tiers:** Bronze (`0`), Silver (`100`), Gold (`300`), Platinum (`600`) with badge and progress bar to next tier.
- **Leaderboard podium:** top 3 spotlight above the ranked list.
- **Attendance streak:** consecutive eligible started sessions attended, displayed on Home.

## Club Logo Usage Rules
Assets live in `frontend/public/brand/` (`tcc-logo-light.webp` and `tcc-logo-dark.webp`, both `512×512` transparent circles), with app icons at `frontend/src/app/icon.png` and `apple-icon.png`.

- **Component:** always use `BrandLogo` (`frontend/src/components/BrandLogo.tsx`) which renders both theme variants via `next/image` and switches them purely with CSS (`[data-theme="dark"]` via `.tcc-logo-light` / `.tcc-logo-dark`) — never with JavaScript, so there is no flash or hydration mismatch.
- **Minimum size:** **32px** (`BrandLogo` enforces `Math.max(size, 32)`).
- **Shape & aspect ratio:** always keep it circular (`rounded-full aspect-square object-cover`). **Never stretch**, crop off-center, or distort it.
- **Clear space & legibility:** **never place text, badges, or icons over the logo**.
- **Coloured panels:** use `variant="light"` on coloured brand panels (Auth split layout, Home hero, Member ID card header band) so its white disc stands out cleanly in both light and dark themes.
- **Alt text:** `"Tamil Computing Club (தமிழ் கணினி மன்றம்) logo"`.
- **Priority loading:** pass `priority` only on above-the-fold auth pages (`AuthSplitLayout`).

## Flat SVG illustrations (`src/components/ui/illustrations.tsx`)
Original geometric shapes in brand colours: `no-uploads`, `no-tasks`, `no-sessions`, `pending-approval`, `empty-leaderboard`.
