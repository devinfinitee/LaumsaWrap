---
name: "Friendship Wrapped 2026"
description: "Warm editorial celebration design system for the medical school community's end-of-year Friendship Wrapped 2026 campaign."
---

## Overview

Friendship Wrapped 2026 is a warm, editorial digital campaign celebrating the friendships, shared late nights, and quiet support systems of the medical school community. Rather than feeling like a generic university portal, the interface pairs magazine-style serif headlines with approachable geometric sans-serif body copy and a rich, nostalgic palette of Deep Espresso, Burgundy, Dusty Rose, Warm Cream, and Muted Gold.

The aesthetic blends **Editorial Warmth** with **Tactile Card Storytelling**: generous Warm Cream breathing room, high-contrast Deep Espresso anchor blocks for celebratory moments, and crisp, low-elevation cards that keep mobile reading effortless and shareable.

## Colors

The palette is anchored in five campaign brand colors specified by the Office of the Social Director, paired with contrast-compliant Material semantic roles for light and dark surfaces.

- **Burgundy (`#803B4A`) & Primary (`#642534`)**: Primary brand accent and action color. Used for primary CTAs, active states, and key campaign highlights.
- **Warm Cream (`#F3E9DC`) & Surface (`#FFF8F7`)**: Primary light canvas and card backgrounds, evoking printed yearbook paper and warmth.
- **Deep Espresso (`#291D1C`)**: High-contrast dark surface for celebratory hero bands, story cards, and primary text ink.
- **Dusty Rose (`#D5A89A`)**: Soft secondary accent for category tags, subtle dividers, and warm tinted containers.
- **Muted Gold (`#D6B56D`)**: Celebratory highlight reserved sparingly for award badges, reveal dates, and winner accents.

```yaml
colors:
  deep-espresso: "#291D1C"
  burgundy: "#803B4A"
  dusty-rose: "#D5A89A"
  warm-cream: "#F3E9DC"
  muted-gold: "#D6B56D"
  light:
    primary: "#642534"
    on-primary: "#FFFFFF"
    primary-container: "#803B4A"
    on-primary-container: "#FFAEBC"
    secondary: "#7A564A"
    on-secondary: "#FFFFFF"
    secondary-container: "#FDCDBE"
    on-secondary-container: "#795549"
    tertiary: "#4C3700"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#664E0F"
    on-tertiary-container: "#E2C177"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FFF8F7"
    on-background: "#241918"
    surface: "#FFF8F7"
    surface-dim: "#EBD5D3"
    surface-bright: "#FFF8F7"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#FFF0EF"
    surface-container: "#FFE9E7"
    surface-container-high: "#FAE3E1"
    surface-container-highest: "#F4DEDB"
    on-surface: "#241918"
    surface-variant: "#F5DDDF"
    on-surface-variant: "#534345"
    outline: "#857275"
    outline-variant: "#D8C1C3"
    inverse-surface: "#3A2D2C"
    inverse-on-surface: "#FFEDEB"
    inverse-primary: "#FFB2BF"
  dark:
    primary: "#FFB2BF"
    on-primary: "#571B2A"
    primary-container: "#803B4A"
    on-primary-container: "#FFAEBC"
    secondary: "#EBBCAE"
    on-secondary: "#46291F"
    secondary-container: "#603F34"
    on-secondary-container: "#D8AB9D"
    tertiary: "#E4C279"
    on-tertiary: "#3F2E00"
    tertiary-container: "#664E0F"
    on-tertiary-container: "#E2C177"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#1B1110"
    on-background: "#F4DEDB"
    surface: "#1B1110"
    surface-dim: "#1B1110"
    surface-bright: "#443635"
    surface-container-lowest: "#160C0B"
    surface-container-low: "#241918"
    surface-container: "#291D1C"
    surface-container-high: "#342726"
    surface-container-highest: "#3F3230"
    on-surface: "#F4DEDB"
    surface-variant: "#534345"
    on-surface-variant: "#D8C1C3"
    outline: "#A08C8E"
    outline-variant: "#534345"
    inverse-surface: "#F4DEDB"
    inverse-on-surface: "#3A2D2C"
    inverse-primary: "#904857"
```

## Typography

A three-role editorial pairing balances celebratory warmth with crisp mobile legibility. **Playfair** provides expressive Didone serif authority for hero titles and section headings. **Poppins** handles all UI copy, descriptions, and form labels with open, friendly geometry. **Spline Sans Mono** is reserved for campaign dates, submission counts, and category tags.

```yaml
typography:
  display-lg:
    fontFamily: "Playfair"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 54px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Playfair"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Playfair"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  headline-lg-mobile:
    fontFamily: "Playfair"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Playfair"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.2px
  title-lg:
    fontFamily: "Poppins"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Poppins"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Poppins"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Poppins"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Poppins"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.25px
  label-sm:
    fontFamily: "Poppins"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.3px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.4px
```

## Layout & Spacing

The system is **mobile-first** (390px single-column fluid grid with 20px–24px page margins) and scales up to a **1200px max-width 12-column grid** on desktop. Spacing follows a strict 4px/8px rhythm so stacked cards, editorial sections, and interactive controls align cleanly.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 20px
```

## Elevation & Depth

Hierarchy relies on **tonal surface layering** and **crisp low-contrast outlines** rather than heavy drop shadows. Light mode steps from `surface` (`#FFF8F7`) to `warm-cream` (`#F3E9DC`) and `surface-container-lowest` (`#FFFFFF`) with `outline-variant` (`#D8C1C3`) hairline borders. High-contrast campaign moments invert onto `deep-espresso` (`#291D1C`) with `warm-cream` ink.

## Shapes

Corners are soft and approachable—editorial without feeling rigid. Buttons and chips use pill radii (`full`), cards use generous `lg` (`16px`) or `xl` (`24px`) corners, and inputs use `md` (`12px`).

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Motion is warm, responsive, and restrained. Button presses and card taps respond immediately, while accordion panels and story cards enter with a smooth decelerating curve. Honors `prefers-reduced-motion` and animates only `transform` and `opacity`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice**: Warm, celebratory, sincere, and witty without being unprofessional. Speaks like a thoughtful medical school classmate, never like an automated HR form.
- **Capitalisation**: Sentence case for section headings, card titles, and FAQ questions; title case for official award names (e.g., *Friend of the Year*, *Academic Lifeline*).
- **Terminology**: Always use *Friendship Wrapped*, *Appreciation Wall*, *Friendship Awards*, and *Wrapped Cards*. Never say *survey* when referring to the *questionnaire*.
- **Button and action labels**: Action-oriented verb phrases (`Create My Friendship Wrapped`, `Explore Friendship Awards`, `Send an Appreciation`).
- **Numbers and dates**: Use `tabular-nums` for countdowns, submission counts, and deadlines (e.g., `Dec 18, 2026`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Accordion** → `@components/accordion.html` — `accordion-single`, `accordion-group`
- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
