---
name: hero-redesign-fullviewport
description: Replace split-layout RadialHero with a full-viewport background hero inspired by p5aholic.me — radial SVG fills the screen, text centered on top, scroll-driven opacity fade, bouncing chevron scroll hint.
metadata:
  type: project
---

# Hero Redesign — Full-Viewport Radial Background

**Date:** 2026-06-29
**Inspiration:** https://p5aholic.me/

## Goal

Replace the current split-layout RadialHero (text left, SVG right) with a full-viewport hero where the radial SVG animation fills the entire screen as a background, hero text is centered on top, and the whole section fades out as the user scrolls — revealing the rest of the page below.

---

## Layout & Structure

The `RadialHero` section becomes a single `100vh` container with layered absolute children:

```
section (position: relative; height: 100vh; overflow: hidden)
├── SVG wrapper (position: absolute; inset: 0)
│     └── RadialSVG at 120vmin × 120vmin, centered (bleeds edges)
├── Hero content (position: absolute; inset: 0; flex; items-center; justify-center)
│     ├── HeroBadge
│     ├── h1 — "Jordan Avelar"
│     ├── p  — "Full-Stack Developer"
│     └── InteractiveHoverButton — "View My Work"
└── ChevronDown (position: absolute; bottom: 2rem; left: 50%; translateX(-50%))
      └── CSS bounce animation, infinite
```

The `<main>` content (About, Experience, Projects, Contact) starts immediately below the section in normal document flow — no spacer, no snap.

---

## Scroll Fade Behavior

A single `window` scroll listener (rAF-throttled) reads `scrollY` relative to the section's `offsetHeight` and writes opacity directly on two elements:

| Element | Fade range (% of hero height scrolled) |
|---|---|
| Hero content + chevron | 0% → 30% (fast fade) |
| Radial SVG wrapper | 0% → 60% (slow linger) |

- Opacity is clamped to [0, 1] with a linear interpolation over the range.
- Both elements use `transition: opacity 0.1s linear` so the JS only sets the value; CSS handles micro-easing.
- At full fade (`scrollY >= heroHeight`), `pointer-events: none` is applied to the whole section so underlying content is fully interactive.
- Listener is removed on component unmount.

---

## Radial SVG Sizing

- SVG wrapper: `position: absolute; inset: 0; display: flex; align-items: center; justify-content: center`
- SVG element: `width: 120vmin; height: 120vmin`
- `preserveAspectRatio="xMidYMid meet"` (unchanged)
- Result: on any viewport, the circle overflows all four edges slightly, with no empty gutters.

---

## Animation Changes

Remove from `RadialHero`:
- `pointermove` / `pointerleave` listeners (no parallax)
- `restartFn` ref and all click-to-replay logic
- `role="button"`, `tabIndex`, `onClick`, `onKeyDown` on the SVG wrapper
- Hover tooltip span ("Click to replay animation")

Keep unchanged:
- All SVG layer definitions (`layerDefs`) and rotation logic
- Build-in animation (plays once on mount via `strokeDashoffset` draw sequence)
- Passive rotation loop after build-in completes

---

## Chevron Scroll Hint

- Component: `<ChevronDown>` from `lucide-react`, size 24px
- Position: `position: absolute; bottom: 2rem; left: 50%; transform: translateX(-50%)`
- Animation: `@keyframes bounce-chevron` — 6px vertical pulse, `1.5s ease-in-out infinite alternate`
- Opacity: driven by the same scroll fade as hero content (fades at 30% scroll threshold)
- No click handler (the CTA button already handles `scrollIntoView('#about')`)

---

## File Changes

| File | Change |
|---|---|
| `src/components/RadialHero.tsx` | Refactored in-place — new layout, scroll listener, remove interactivity |
| `src/styles/global.css` | Add `@keyframes bounce-chevron` rule |
| `src/pages/index.astro` | No changes |
| `src/layouts/Layout.astro` | No changes |

---

## Out of Scope

- No changes to Nav, theme toggle, or any other section
- No new files or components
- No changes to the radial SVG geometry or color variables
