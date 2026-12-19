---
name: "ResearchBag Design System"
description: "A calm, editorial, content-first mobile design system pairing Deep Teal accents with Crimson Pro serif titles and PT Sans UI typography across light and dark modes."
---

## Overview

ResearchBag is a React Native (Expo) mobile application for discovering, reading, and publishing academic research. The design system balances two distinct modes of focus: an editorial, paper-first reading feed in **Discover** and a calm, distraction-free, modular editor in **BagBox** (inspired by the clarity of modern conversational workspaces without any AI features).

The aesthetic is **Editorial Minimalism**: generous whitespace, soft tonal surface layering, rounded cards with subtle ambient shadows, and high-legibility typography that respects low-bandwidth constraints and WCAG AA accessibility.

## Colors

The palette is anchored by **Deep Teal** (`#005C55` light primary / `#0F766E` container) to evoke scholarly focus and calm authority, paired with crisp paper-white surfaces in light mode (`#F7FAF8`) and deep neutral charcoal (`#101414`) in dark mode—never pure `#000000`—to prevent text halation during long reading sessions.

- **Primary:** Deep Teal for primary actions, active navigation states, and readiness indicators.
- **Secondary:** Muted slate-teal for chips, metadata badges, and supporting actions.
- **Tertiary:** Warm terracotta (`#7F4025` light / `#FFB598` dark) reserved sparingly for draft highlights or featured tags.
- **Semantic Status:** `success` (`#15803D`), `warning` (`#B45309`), and `error` (`#BA1A1A` light / `#FFB4AB` dark) communicate readiness, upload progress, and validation states only.

```yaml
colors:
  success: "#15803D"
  on-success: "#FFFFFF"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  light:
    primary: "#005C55"
    on-primary: "#FFFFFF"
    primary-container: "#0F766E"
    on-primary-container: "#A3FAEF"
    secondary: "#466460"
    on-secondary: "#FFFFFF"
    secondary-container: "#C5E6E1"
    on-secondary-container: "#4A6864"
    tertiary: "#7F4025"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#9C573A"
    on-tertiary-container: "#FFE5DB"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F7FAF8"
    on-background: "#181C1C"
    surface: "#F7FAF8"
    surface-dim: "#D7DBD9"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F1F4F3"
    surface-container: "#EBEFED"
    surface-container-high: "#E5E9E7"
    surface-container-highest: "#E0E3E1"
    on-surface: "#181C1C"
    surface-variant: "#D9E5E2"
    on-surface-variant: "#3E4947"
    outline: "#6E7977"
    outline-variant: "#BDC9C6"
    inverse-surface: "#2D3130"
    inverse-on-surface: "#EEF1F0"
    inverse-primary: "#80D5CB"
  dark:
    primary: "#80D5CB"
    on-primary: "#003733"
    primary-container: "#0F766E"
    on-primary-container: "#A3FAEF"
    secondary: "#ACCDC8"
    on-secondary: "#173532"
    secondary-container: "#304E4B"
    on-secondary-container: "#9EBFBA"
    tertiary: "#FFB598"
    on-tertiary: "#552007"
    tertiary-container: "#9C573A"
    on-tertiary-container: "#FFE5DB"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#101414"
    on-background: "#E0E3E1"
    surface: "#101414"
    surface-dim: "#101414"
    surface-bright: "#363A39"
    surface-container-lowest: "#0B0F0E"
    surface-container-low: "#181C1C"
    surface-container: "#1C2020"
    surface-container-high: "#262B2A"
    surface-container-highest: "#313635"
    on-surface: "#E0E3E1"
    surface-variant: "#3E4947"
    on-surface-variant: "#BDC9C6"
    outline: "#889391"
    outline-variant: "#3E4947"
    inverse-surface: "#E0E3E1"
    inverse-on-surface: "#2D3130"
    inverse-primary: "#006A63"
```

## Typography

ResearchBag uses a dual-font editorial pairing: **Crimson Pro** (serif) for research paper titles, abstracts, and long-form reading; **PT Sans** (humanist sans-serif) for navigation, buttons, forms, and metadata; and **Source Code Pro** (monospace) for verification codes, file sizes, and tabular figures. All body and label text scales cleanly up to 200% for accessibility.

```yaml
typography:
  display-lg:
    fontFamily: "Crimson Pro"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Crimson Pro"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Crimson Pro"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Crimson Pro"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  headline-sm:
    fontFamily: "PT Sans"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "PT Sans"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Crimson Pro"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 27px
    letterSpacing: 0px
  body-md:
    fontFamily: "PT Sans"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "PT Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "PT Sans"
    fontSize: 15px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "PT Sans"
    fontSize: 13px
    fontWeight: 700
    lineHeight: 18px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "PT Sans"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 16px
    letterSpacing: 0.3px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout & Spacing

The mobile layout uses a **Fluid Single-Column Grid** (`390px` reference viewport, `16px` horizontal page margins, `12px` card gaps) built on a strict **4px / 8px** spacing scale. Interactive touch targets (buttons, chips, tab items, icon actions) maintain a minimum **48dp (48px)** hit area.

- **Bottom Tab Bar:** Anchored to two primary tabs (**Discover** and **BagBox**) with balanced horizontal spacing so a third or fourth V2 tab (e.g., *Following* or *Collections*) can be inserted without altering the bar's height or visual weight.
- **Section-Based Workspace:** BagBox draft screens stack modular sections with `16px` vertical gaps so future metadata sections can be appended cleanly.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  section: 40px
  page-margin: 16px
  touch-target: 48px
```

## Elevation & Depth

Hierarchy is established primarily through **tonal surface steps** (`surface` -> `surface-container-low` -> `surface-container-lowest`) paired with subtle `1px` `outline-variant` hairlines and soft ambient shadows (`0 2px 8px rgba(0,0,0,0.05)`) on floating cards and bottom sheets. Avoid heavy drop shadows, neon glows, or decorative accent borders.

## Shapes

Corners are softly rounded to feel approachable yet structured. Cards use `16px` (`lg`), inputs and action buttons use `12px` (`md`), filter chips and status badges use `full` pills, and bottom sheets use `24px` (`xl`) top corners.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are calm, tactile, and respectful of `prefers-reduced-motion`. Interactive press states respond within `100ms`, bottom sheets slide up with a decelerating curve (`250ms`), and skeleton loaders pulse gently without jarring jumps.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  sheet-enter:
    duration: 250ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  sheet-exit:
    duration: 180ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Clear, scholarly, encouraging, and plain-spoken. Never robotic or hype-driven.
- **Capitalisation:** Sentence case across all headings, buttons, tabs, and empty states (e.g., *"Explore as guest"*, *"Save paper"*, *"Ready to publish"*).
- **Action Labels:** Verb-first, outcome-specific labels (*"Download PDF"*, *"Publish paper"*, *"Add supporting files"*).
- **States:** Empty states explain what belongs there and offer one clear next action. Errors state what went wrong in plain English and provide a retry or recovery path.
- **Numbers & Dates:** Tabular figures (`tabular-nums`) for counts, file sizes (`2.4 MB`), and dates (`Dec 19, 2026`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
