# TCC Portal — Design System

This document is the source of truth for the semantic colour tokens, themes, typography, and shared UI primitives used across `frontend/`.

## Design direction
Calm, matte, tactile surfaces in both **Dark** and **Light** modes with clear contrast and restrained accents.

- **Accent rule:** Primary actions are **vermilion**; stars and achievements are **gold**; success and positive states are **teal**. Use at most these three accents in any single component.
- **Do not:** gradients, outer glows, neon accents, temple or kolam imagery, emojis as icons, or hard-coded hex/rgb colours in components.

## Semantic colour tokens (`frontend/src/app/globals.css`)
All themes are controlled via `[data-theme="dark" | "light"]` on `<html>`, defaulting to the user's `prefers-color-scheme` (`System`), persisted in `localStorage("tcc-theme")`, and applied before first paint via an inline script in `layout.tsx`.

### Core surfaces & text
| Token | CSS variable | Dark | Light |
|---|---|---|---|
| App background | `--bg-app` | `#121212` | `#f7f3ec` |
| Surface 1 | `--surface-1` | `#1b1b1d` | `#ffffff` |
| Surface 2 | `--surface-2` | `#252528` | `#efe9dd` |
| Surface 3 | `--surface-3` | `#2e2e33` | `#e6dfd0` |
| Border | `--border-stone` | `#2e2e33` | `#e3dccd` |
| Strong border | `--border-stone-strong` | `#3d3d44` | `#cfc6b4` |
| Primary text | `--text-primary` | `#f2f0ec` (15.1:1) | `#1d1a16` (17.3:1) |
| Secondary text | `--text-secondary` | `#b4b0a8` (8.0:1) | `#4d463d` (9.3:1) |
| Muted text | `--text-muted` | `#9a968e` (5.8:1) | `#686055` (5.1:1 on `surface-2`)* |

> \*Light muted text was deepened from `#7a7165` (3.97:1 on `surface-2`) to `#686055` so every surface passes WCAG AA (`≥ 4.5:1`).

### Brand & semantic accents
| Token | Dark | Light | AA note |
|---|---|---|---|
| `--primary` (vermilion button fill) | `#c93f24` (hover `#d9482b`)* | `#b3351b` (hover `#9a2c16`) | White text: **4.98:1** dark, **6.10:1** light |
| `--primary-text` | `#e05a3e` | `#9e2d16` | **4.67:1** on dark `surface-1` |
| `--gold` (fills / stars) | `#d4a84b` | `#a87b12` | Dark ink on fill: **8.48:1** dark, **4.55:1** light |
| `--gold-text` | `#d4a84b` (7.8:1) | `#835e06` (4.9:1 on `surface-2`)* | Deepened in light mode for small text AA |
| `--teal` / `--success` | `#2fa39a` (5.6:1) | `#12766f` (5.5:1) | AA on both themes |
| `--warning` | `#e0a43a` (7.8:1) | `#9a6700` (4.9:1) | AA on both themes |
| `--danger` | `#e5534b` (4.6:1) | `#b42318` (6.6:1) | AA on both themes |

> \*Deepened slightly in the same hue to satisfy WCAG AA `≥ 4.5:1` for normal text (dark `#d9482b` with white is 4.28:1; light `#a87b12` text on white is 3.81:1).

### Domain accents (muted, distinct, light + dark variants)
Used **only** for domain badges, avatars, and thin card top strips. Core Team roles always display **Core Team** in gold (`var(--gold)`).

| Team | CSS variable | Dark | Light |
|---|---|---|---|
| Design Team | `--domain-design` | `#d97e6e` (5.9:1) | `#9e4738` (6.2:1) |
| R&D Team | `--domain-rnd` | `#7ea0cc` (6.4:1) | `#3b5984` (7.1:1) |
| OLPR Team | `--domain-olpr` | `#c99d55` (6.9:1) | `#7f5a18` (6.2:1) |
| Marketing Team | `--domain-marketing` | `#b982a1` (5.5:1) | `#7c4163` (7.5:1) |
| Media Team | `--domain-media` | `#8cb080` (7.1:1) | `#42643a` (6.7:1) |
| Content Team | `--domain-content` | `#d2a866` (7.8:1) | `#855e1c` (5.8:1) |
| Technical Team | `--domain-technical` | `#2fa39a` (5.6:1) | `#12766f` (5.5:1) |

## Badges
- **Role badges:** `President` gold filled, other Core roles gold outline, `Lead` vermilion filled, `Co-Lead` vermilion outline, `Member` neutral.
- **Status badges:** `pending` warning amber, `active` teal, `removed` danger red.
- **QR code card:** intentionally keeps crisp `#ffffff` background and `#121212` modules in both themes for reliable phone camera scanning.

## Theme toggle (`frontend/src/components/ThemeToggle.tsx`)
- 3-way segmented control: **System** / **Light** / **Dark**.
- Shown in the desktop sidebar footer (compact icon cycler when collapsed) and in the mobile **More** sheet.
- Defaults to `System`, persists to `localStorage("tcc-theme")`, responds live to OS theme changes when set to `System`, and applies before first paint with zero flash.

## Typography, elevation & motion
- **Inter** (`font-sans`) for UI, **Arima** (`font-tamil`, `lang="ta"`) for Tamil, **Cormorant Garamond italic** (`font-display`) for subtle display accents.
- Scale: `12 / 14 / 16 / 20 / 24 / 32px` with `tabular-nums` for all numeric stats.
- Radii: `12px` controls, `16px` cards/dialogs. Subtle non-glow shadows.
- Transitions: `150–250ms` only, respecting `prefers-reduced-motion`.
