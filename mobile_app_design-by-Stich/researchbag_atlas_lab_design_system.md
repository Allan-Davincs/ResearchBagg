---
name: "ResearchBag (Atlas Lab)"
description: "A quiet near-black research lab aesthetic pairing Newsreader serif headlines with Inter body text and JetBrains Mono small-caps controls over graphite cards."
---

## Overview

ResearchBag (Atlas Lab Edition) adapts the quiet near-black laboratory aesthetic for mobile research onboarding. The interface pairs a `#0F1112` dark canvas with graphite gradient cards (`#1B1D1E` to `#141617`), crisp 1px hairline borders, softly lit inner technical panels with inline SVG line diagrams, Newsreader serif headlines with italic emphasis, and JetBrains Mono small-caps labels and actions.

## Colors

The system operates strictly in a quiet near-black polarity. Pure white ink (`#FFFFFF`) anchors headlines and primary actions; muted 62% white (`#A0A3A5`) carries body copy and secondary captions while clearing WCAG AA contrast.

```yaml
colors:
  surface: "#0F1112"
  on-surface: "#FFFFFF"
  on-surface-variant: "#A0A3A5"
  background: "#0F1112"
  on-background: "#FFFFFF"
  surface-container-lowest: "#0B0C0D"
  surface-container-low: "#141617"
  surface-container: "#1B1D1E"
  surface-container-high: "#242628"
  surface-container-highest: "#2F3234"
  primary: "#FFFFFF"
  on-primary: "#0F1112"
  secondary: "#1B1D1E"
  on-secondary: "#FFFFFF"
  outline: "#73777A"
  outline-variant: "#2A2D2F"
  success: "#4ADE80"
  on-success: "#0F1112"
  error: "#F87171"
  on-error: "#0F1112"
```

## Typography

**Newsreader** (optical serif, regular and italic) sets all screen titles and editorial headlines. **Inter** carries body descriptions and form inputs. **JetBrains Mono** sets step numbers, field labels, verification digits, and small-caps button labels.

```yaml
typography:
  display-lg:
    fontFamily: "Newsreader"
    fontSize: 38px
    fontWeight: 400
    lineHeight: 42px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Newsreader"
    fontSize: 32px
    fontWeight: 400
    lineHeight: 36px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Newsreader"
    fontSize: 28px
    fontWeight: 400
    lineHeight: 33px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: "Newsreader"
    fontSize: 22px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: -0.25px
  headline-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 18px
    fontWeight: 500
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 1.2px
  label-md:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 1px
  label-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 1px
  mono-md:
    fontFamily: "JetBrains Mono"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0.2px
```

## Layout & Spacing

Single-column `390px` mobile layout with `16px` horizontal margins, `16px` card padding, and `48dp` minimum touch targets.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  page-margin: 16px
  touch-target: 48px
```

## Elevation & Depth

Cards use a subtle vertical graphite gradient (`#1B1D1E` to `#141617`) with a `1px` hairline border (`outline-variant`) and a soft top-left radial highlight (`rgba(255,255,255,0.04)`). Inner technical panels sit recessed in `surface-container-low` (`#141617`).

## Shapes

Crisp, technical corners: `14px` (`lg`) on graphite cards, `10px` (`md`) on inner panels and inputs, `8px` (`sm`) on mono buttons, and `full` pills for compact tags.

```yaml
rounded:
  sm: 8px
  DEFAULT: 10px
  md: 10px
  lg: 14px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Cards enter with a subtle 90ms staggered fade-and-rise, SVG line strokes draw in once, and `prefers-reduced-motion` disables all movement.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  card-enter:
    duration: 400ms
    delay: 90ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

Concise, technical, and understated. Buttons use JetBrains Mono uppercase labels with directional arrows (`SIGN UP →`, `VERIFY EMAIL →`, `SAVE & CONTINUE →`).
