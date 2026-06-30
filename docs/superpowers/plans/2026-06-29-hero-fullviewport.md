# Hero Full-Viewport Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the split-layout RadialHero with a full-viewport hero where the radial SVG fills the screen as a background, hero text is centered on top, and everything fades out as the user scrolls.

**Architecture:** The `RadialHero` component is refactored in-place — the split section becomes a single `100vh` container with two absolute layers (SVG behind, text in front). A `window` scroll listener drives opacity on both layers at different rates. A bouncing `ChevronDown` hints at scroll. No new files.

**Tech Stack:** React, Astro, Tailwind CSS, Lucide React, CSS custom properties

## Global Constraints

- Branch: `fullviewport-hero` (create from `main` before any code changes)
- No changes to `index.astro`, `Layout.astro`, or any other file not listed below
- Preserve all SVG layer geometry and the build-in animation logic unchanged
- Keep the `--radial-hero-bg` / `--radial-hero-ink` CSS variable system
- No new npm dependencies

---

## File Map

| File | Change |
|---|---|
| `src/styles/global.css` | Add `@keyframes bounce-chevron` + `.animate-bounce-chevron` |
| `src/components/RadialHero.tsx` | Full refactor: layout, refs, remove interactivity, scroll fade, chevron |

---

### Task 1: Create feature branch

**Files:** none

- [ ] **Step 1: Create and switch to branch**

```bash
git checkout -b fullviewport-hero
```

Expected output: `Switched to a new branch 'fullviewport-hero'`

- [ ] **Step 2: Verify**

```bash
git branch --show-current
```

Expected output: `fullviewport-hero`

---

### Task 2: Add bounce-chevron animation to global.css

**Files:**
- Modify: `src/styles/global.css`

**Interfaces:**
- Produces: CSS class `.animate-bounce-chevron` used by Task 3

- [ ] **Step 1: Append keyframes and class at the end of `src/styles/global.css`**

Add after the existing `@media (prefers-reduced-motion: reduce)` block (after line 94):

```css
/* ── Chevron bounce ── */
@keyframes bounce-chevron {
  from { transform: translateY(0); }
  to   { transform: translateY(6px); }
}

.animate-bounce-chevron {
  animation: bounce-chevron 1.5s ease-in-out infinite alternate;
}

@media (prefers-reduced-motion: reduce) {
  .animate-bounce-chevron {
    animation: none;
  }
}
```

- [ ] **Step 2: Verify the file ends correctly (no syntax errors)**

```bash
npx astro check
```

Expected: no CSS errors reported.

- [ ] **Step 3: Commit**

```bash
git add src/styles/global.css
git commit -m "feat: add bounce-chevron keyframe animation"
```

---

### Task 3: Refactor RadialHero — full-viewport layout and strip interactivity

**Files:**
- Modify: `src/components/RadialHero.tsx`

**Interfaces:**
- Consumes: `.animate-bounce-chevron` from Task 2
- Produces: exported `RadialHero` function with refs: `sectionRef`, `svgWrapperRef`, `heroContentRef`, `chevronRef` — used internally in Task 3

This task replaces the entire `RadialHero` export. The `RadialSVG` memo and all SVG helpers (`C`, `f`, `pol`, `starPath`, `arcPath`) are **unchanged** — only the `RadialHero` function body changes.

- [ ] **Step 1: Replace `RadialHero.tsx` with the new implementation**

Replace the entire file with the following. Note: the SVG helpers and `RadialSVG` memo at the top are carried over verbatim — only the `RadialHero` function (lines 358–535 of the original) changes.

```tsx
import { memo, useEffect, useRef } from "react";
import { Trophy, ChevronRight, ChevronDown } from "lucide-react";
import HeroBadge from "./ui/hero-badge";
import InteractiveHoverButton from "./ui/interactive-hover-button";

// Colors are driven entirely by CSS variables --radial-hero-bg / --radial-hero-ink
// defined in global.css under :root and [data-theme="dark"], so they switch
// synchronously with the theme toggle — no React state or MutationObserver needed.

// ── SVG helpers ────────────────────────────────────────────────────────────

const C = 500;

function f(x: number) {
  return x.toFixed(2);
}

function pol(r: number, deg: number): [number, number] {
  const a = ((deg - 90) * Math.PI) / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
}

function starPath(r: number, n: number, step: number): string {
  let i = 0,
    c = 0;
  const p: string[] = [];
  do {
    const [x, y] = pol(r, (360 * i) / n);
    p.push((c ? "L" : "M") + f(x) + " " + f(y));
    i = (i + step) % n;
    c++;
  } while (i !== 0 && c < n * 3);
  return p.join(" ") + " Z";
}

function arcPath(r: number, d1: number, d2: number): string {
  const [x1, y1] = pol(r, d1),
    [x2, y2] = pol(r, d2);
  const la = (((d2 - d1) % 360) + 360) % 360 > 180 ? 1 : 0;
  return `M${f(x1)} ${f(y1)} A ${r} ${r} 0 ${la} 1 ${f(x2)} ${f(y2)}`;
}

// ── Static SVG (memo'd — never re-renders after mount) ─────────────────────

const RadialSVG = memo(function RadialSVG() {
  const N = 60,
    M = 48,
    K = 18,
    S = 60;

  const cross = [0, 90, 45, 135].map((d, i) => {
    const [x1, y1] = pol(478, d),
      [x2, y2] = pol(478, d + 180);
    return (
      <line
        key={i}
        x1={f(x1)}
        y1={f(y1)}
        x2={f(x2)}
        y2={f(y2)}
        strokeWidth={0.6}
        strokeOpacity={i < 2 ? 0.22 : 0.1}
      />
    );
  });

  const orbit = [
    <circle
      key="o1"
      cx={C}
      cy={C}
      r={466}
      strokeWidth={1}
      strokeOpacity={0.45}
      strokeDasharray="0.5 7"
      strokeLinecap="round"
    />,
    <circle key="o2" cx={C} cy={C} r={452} strokeWidth={0.8} strokeOpacity={0.25} />,
  ];

  const ticks = Array.from({ length: N }, (_, i) => {
    const d = (360 * i) / N,
      major = i % 8 === 0,
      mid = i % 4 === 0;
    const r1 = major ? 420 : mid ? 430 : 438,
      r2 = 448;
    const [x1, y1] = pol(r1, d),
      [x2, y2] = pol(r2, d);
    return (
      <line
        key={i}
        x1={f(x1)}
        y1={f(y1)}
        x2={f(x2)}
        y2={f(y2)}
        strokeWidth={major ? 1.5 : 0.8}
        strokeOpacity={major ? 0.7 : mid ? 0.45 : 0.28}
      />
    );
  });

  const starA = [
    <path
      key="s"
      d={starPath(408, 24, 11)}
      strokeWidth={0.8}
      strokeOpacity={0.4}
      pathLength={1}
      {...{ "data-draw": "" }}
    />,
  ];

  const rings = [
    ...Array.from({ length: K }, (_, i) => {
      const r = 300 + (92 * i) / (K - 1);
      return (
        <circle
          key={i}
          cx={C}
          cy={C}
          r={f(r)}
          strokeWidth={0.7}
          strokeOpacity={0.12 + 0.13 * Math.sin((i / (K - 1)) * Math.PI)}
        />
      );
    }),
    <circle
      key="b1"
      cx={C}
      cy={C}
      r={392}
      strokeWidth={1.4}
      strokeOpacity={0.6}
      pathLength={1}
      {...{ "data-draw": "" }}
    />,
    <circle
      key="b2"
      cx={C}
      cy={C}
      r={300}
      strokeWidth={1.4}
      strokeOpacity={0.6}
      pathLength={1}
      {...{ "data-draw": "" }}
    />,
  ];

  const starB = [
    <path
      key="s"
      d={starPath(360, 18, 7)}
      strokeWidth={0.9}
      strokeOpacity={0.5}
      pathLength={1}
      {...{ "data-draw": "" }}
    />,
  ];

  const midOrbit = [
    <circle
      key="m"
      cx={C}
      cy={C}
      r={256}
      strokeWidth={1.4}
      strokeOpacity={0.55}
      strokeDasharray="0.5 6"
      strokeLinecap="round"
    />,
  ];

  const spokes = Array.from({ length: M }, (_, i) => {
    const d = (360 * i) / M,
      major = i % 6 === 0;
    const [x1, y1] = pol(96, d),
      [x2, y2] = pol(major ? 296 : 280, d);
    return (
      <line
        key={i}
        x1={f(x1)}
        y1={f(y1)}
        x2={f(x2)}
        y2={f(y2)}
        strokeWidth={major ? 0.9 : 0.5}
        strokeOpacity={major ? 0.4 : 0.16}
      />
    );
  });

  const arcs = (
    [
      [160, 18, 158, 1.6],
      [160, 198, 332, 1.6],
      [212, -28, 64, 1.2],
      [212, 150, 248, 1.2],
      [276, 92, 178, 1.8],
      [276, 272, 352, 1.8],
    ] as [number, number, number, number][]
  ).map(([r, a, b, w], i) => (
    <path
      key={i}
      d={arcPath(r, a, b)}
      strokeWidth={w}
      strokeOpacity={0.6}
      strokeLinecap="round"
    />
  ));

  const markers = [
    ...Array.from({ length: 12 }, (_, i) => {
      const d = (360 * i) / 12,
        [cx, cy] = pol(232, d),
        s = 6.5;
      return (
        <path
          key={"d" + i}
          d={`M${f(cx)} ${f(cy - s)} L${f(cx + s)} ${f(cy)} L${f(cx)} ${f(cy + s)} L${f(cx - s)} ${f(cy)} Z`}
          fill="currentColor"
          fillOpacity={0.85}
        />
      );
    }),
    ...[0, 90, 180, 270].map((d, i) => {
      const [tx, ty] = pol(202, d),
        [lx, ly] = pol(190, d - 4.2),
        [rx, ry] = pol(190, d + 4.2);
      return (
        <path
          key={"t" + i}
          d={`M${f(tx)} ${f(ty)} L${f(lx)} ${f(ly)} L${f(rx)} ${f(ry)} Z`}
          fill="currentColor"
          fillOpacity={0.9}
        />
      );
    }),
  ];

  const poly = [
    <path
      key="h"
      d={starPath(150, 18, 5)}
      strokeWidth={0.7}
      strokeOpacity={0.4}
      pathLength={1}
      {...{ "data-draw": "" }}
    />,
    <path
      key="hex"
      d={starPath(120, 6, 1)}
      strokeWidth={1.1}
      strokeOpacity={0.6}
      pathLength={1}
      {...{ "data-draw": "" }}
    />,
    <path
      key="tri"
      d={starPath(96, 3, 1)}
      strokeWidth={1}
      strokeOpacity={0.55}
      pathLength={1}
      {...{ "data-draw": "" }}
    />,
    <rect
      key="sq"
      x={C - 53}
      y={C - 53}
      width={106}
      height={106}
      transform={`rotate(45 ${C} ${C})`}
      strokeWidth={0.8}
      strokeOpacity={0.45}
    />,
  ];

  const sun = Array.from({ length: S }, (_, i) => {
    const d = (360 * i) / S,
      [x1, y1] = pol(30, d),
      [x2, y2] = pol(78, d);
    return (
      <line
        key={i}
        x1={f(x1)}
        y1={f(y1)}
        x2={f(x2)}
        y2={f(y2)}
        strokeWidth={0.6}
        strokeOpacity={0.5}
      />
    );
  });

  const core = [
    <circle key="r1" cx={C} cy={C} r={62} strokeWidth={1} strokeOpacity={0.6} />,
    <circle
      key="r2"
      cx={C}
      cy={C}
      r={50}
      strokeWidth={0.7}
      strokeOpacity={0.4}
      strokeDasharray="0.5 5"
      strokeLinecap="round"
    />,
    <circle key="d" cx={C} cy={C} r={15} fill="currentColor" />,
  ];

  const layerDefs: {
    speed: number;
    depth: number;
    breathe?: true;
    phase?: number;
    children: React.ReactNode[];
  }[] = [
    { speed: 0, depth: 0.08, children: cross },
    { speed: 1.0, depth: 0.14, children: orbit },
    { speed: -1.4, depth: 0.2, children: ticks },
    { speed: 1.8, depth: 0.28, children: starA },
    { speed: 0, depth: 0.18, breathe: true, phase: 0, children: rings },
    { speed: -2.4, depth: 0.34, children: starB },
    { speed: 2.6, depth: 0.4, children: midOrbit },
    { speed: -0.9, depth: 0.46, children: spokes },
    { speed: 3.4, depth: 0.56, children: arcs },
    { speed: -2.8, depth: 0.64, children: markers },
    { speed: 2.0, depth: 0.74, children: poly },
    { speed: -5.0, depth: 0.9, breathe: true, phase: 1.6, children: sun },
    { speed: 1.4, depth: 0.85, children: core },
  ];

  return (
    <svg
      viewBox="0 0 1000 1000"
      preserveAspectRatio="xMidYMid meet"
      style={{ color: "inherit", display: "block", width: "100%", height: "100%" }}
    >
      {layerDefs.map((L, i) => (
        <g
          key={i}
          fill="none"
          stroke="currentColor"
          {...{
            "data-layer": "",
            "data-speed": String(L.speed),
            "data-depth": String(L.depth),
            ...(L.breathe ? { "data-breathe": "1" } : {}),
            ...(L.phase !== undefined ? { "data-phase": String(L.phase) } : {}),
          }}
        >
          {L.children}
        </g>
      ))}
    </svg>
  );
});

// ── Main export ─────────────────────────────────────────────────────────────

export function RadialHero() {
  const sectionRef = useRef<HTMLElement>(null);
  const svgWrapperRef = useRef<HTMLDivElement>(null);
  const heroContentRef = useRef<HTMLDivElement>(null);
  const chevronRef = useRef<HTMLDivElement>(null);

  // Build-in animation — plays once on mount, then passive rotation
  useEffect(() => {
    const root = svgWrapperRef.current;
    if (!root) return;

    let raf: number;
    let t0 = performance.now();

    const layers = [...root.querySelectorAll<SVGGElement>("g[data-layer]")].map((el) => ({
      el,
      speed: parseFloat(el.dataset.speed ?? "0") || 0,
      depth: parseFloat(el.dataset.depth ?? "0") || 0,
      breathe: el.dataset.breathe === "1",
      phase: parseFloat(el.dataset.phase ?? "0") || 0,
    }));

    const svg = root.querySelector<SVGSVGElement>("svg");
    const draws = [...root.querySelectorAll<SVGElement>("[data-draw]")];

    if (svg) { svg.style.transformOrigin = "50% 50%"; svg.style.opacity = "0"; }
    layers.forEach((L) => { L.el.style.opacity = "0"; });
    draws.forEach((el) => { el.style.strokeDasharray = "1"; el.style.strokeDashoffset = "1"; });

    const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
    const easeIO = (p: number) =>
      p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    const clamp = (x: number) => Math.max(0, Math.min(1, x));

    const step = (now: number) => {
      const t = (now - t0) / 1000,
        ms = t * 1000;

      if (svg) {
        const sp = easeOut(clamp(ms / 1100));
        svg.style.opacity = String(sp);
        svg.style.transform = `scale(${(0.9 + 0.1 * sp).toFixed(4)})`;
      }

      layers.forEach((L, i) => {
        L.el.style.opacity = String(easeOut(clamp((ms - i * 70) / 650)));
        const ang = (L.speed * t) % 360;
        let tf = `rotate(${ang.toFixed(3)} 500 500)`;
        if (L.breathe) {
          const sc = 1 + 0.016 * Math.sin(t * 0.8 + L.phase);
          tf += ` translate(500 500) scale(${sc.toFixed(4)}) translate(-500 -500)`;
        }
        L.el.setAttribute("transform", tf);
      });

      draws.forEach((el, j) => {
        el.style.strokeDashoffset = (
          1 - easeIO(clamp((ms - (250 + j * 80)) / 1150))
        ).toFixed(4);
      });

      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); };
  }, []);

  // Scroll-driven opacity fade
  useEffect(() => {
    const section = sectionRef.current;
    const svgWrapper = svgWrapperRef.current;
    const heroContent = heroContentRef.current;
    const chevron = chevronRef.current;
    if (!section || !svgWrapper || !heroContent || !chevron) return;

    let rafId: number | null = null;

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        const h = section.offsetHeight;
        const ratio = Math.min(window.scrollY / h, 1);

        // Text + chevron: fade over first 30% of hero height
        const textOpacity = Math.max(0, 1 - ratio / 0.3);
        heroContent.style.opacity = String(textOpacity);
        chevron.style.opacity = String(textOpacity);

        // SVG: fade over first 60% of hero height (lingers behind text)
        const svgOpacity = Math.max(0, 1 - ratio / 0.6);
        svgWrapper.style.opacity = String(svgOpacity);

        // Disable pointer events once fully faded so content below is reachable
        section.style.pointerEvents = ratio >= 1 ? "none" : "";
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative overflow-hidden"
      style={{ height: "100vh", background: "var(--radial-hero-bg)", color: "var(--radial-hero-ink)" }}
    >
      {/* Radial SVG — 120vmin, centered, edges bleed off viewport */}
      <div
        ref={svgWrapperRef}
        className="absolute inset-0 flex items-center justify-center"
        style={{ transition: "opacity 0.1s linear" }}
      >
        <div style={{ width: "120vmin", height: "120vmin", flexShrink: 0 }}>
          <RadialSVG />
        </div>
      </div>

      {/* Hero content — centered over the animation */}
      <div
        ref={heroContentRef}
        className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
        style={{ transition: "opacity 0.1s linear" }}
      >
        <div className="mb-6">
          <HeroBadge
            href="https://avelarj.github.io/penaltynet/?ref=jordan-avelar.com"
            target="_blank"
            rel="noopener"
            text="NEW - Check out the 2026 World Cup Penalty Dashboard"
            icon={<Trophy className="h-4 w-4" />}
            endIcon={<ChevronRight className="h-4 w-4" />}
            variant="outline"
            size="sm"
          />
        </div>

        <h1 className="mb-4 text-5xl font-bold tracking-tighter sm:text-6xl md:text-7xl">
          Jordan Avelar
        </h1>

        <p className="mb-8 text-xl font-medium opacity-65 md:text-2xl">
          Full-Stack Developer
        </p>

        <InteractiveHoverButton
          text="View My Work"
          onClick={() =>
            document.getElementById("about")?.scrollIntoView({ behavior: "smooth" })
          }
        />
      </div>

      {/* Scroll indicator — bouncing chevron, fades with hero text */}
      <div
        ref={chevronRef}
        className="absolute bottom-8 left-1/2 -translate-x-1/2"
        style={{ transition: "opacity 0.1s linear" }}
      >
        <ChevronDown className="animate-bounce-chevron" size={24} style={{ opacity: 0.6 }} />
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Type-check**

```bash
npx astro check
```

Expected: no TypeScript errors.

- [ ] **Step 3: Start dev server and visually verify layout**

```bash
npm run dev
```

Open `http://localhost:4321` and confirm:
- Radial SVG fills the full viewport; circle edges bleed off screen on all sides
- Badge, "Jordan Avelar", "Full-Stack Developer", and CTA button are centered
- Bouncing chevron is visible at the bottom center
- Build-in animation plays on load
- No click-to-replay tooltip appears on hover

- [ ] **Step 4: Commit**

```bash
git add src/components/RadialHero.tsx
git commit -m "feat: refactor RadialHero to full-viewport layout with scroll fade"
```

---

### Task 4: Visual verification of scroll fade

**Files:** none — verification only

- [ ] **Step 1: Open the dev server (if not running)**

```bash
npm run dev
```

Open `http://localhost:4321`.

- [ ] **Step 2: Verify scroll fade — text**

Slowly scroll down. The Badge, name, subtitle, CTA, and chevron should fade to invisible by the time you've scrolled ~30% of the viewport height (roughly 230px on a 768px screen).

- [ ] **Step 3: Verify scroll fade — SVG**

Continue scrolling. The radial SVG should still be faintly visible after the text has gone, then fade out completely by ~60% scroll (roughly 460px).

- [ ] **Step 4: Verify content below**

After scrolling past the hero entirely (100vh+), the About section should be fully interactive. Click a link in About/Contact to confirm pointer events work normally below the fold.

- [ ] **Step 5: Verify theme toggle**

Toggle dark/light mode with the Nav toggle. Confirm the hero background and SVG ink color switch correctly (the `--radial-hero-bg` / `--radial-hero-ink` variables).

- [ ] **Step 6: Verify mobile (375px width)**

In DevTools, switch to a 375px viewport. Confirm the SVG still fills the screen, text is readable and centered, and the chevron is visible.

- [ ] **Step 7: Commit and push branch**

```bash
git add -p  # confirm nothing unstaged
git push -u origin fullviewport-hero
```

---

## Self-Review

**Spec coverage:**
- ✅ Full-viewport radial SVG background (Task 3)
- ✅ 120vmin centered, edges bleed (Task 3)
- ✅ Badge + name + subtitle + CTA centered on top (Task 3)
- ✅ Scroll fade — text at 30%, SVG at 60% (Task 3)
- ✅ `pointer-events: none` at full fade (Task 3)
- ✅ Bouncing chevron with `prefers-reduced-motion` fallback (Tasks 2 + 3)
- ✅ Interactivity stripped — no parallax, no click-to-replay, no tooltip (Task 3)
- ✅ Build-in animation preserved (Task 3)
- ✅ Feature branch (Task 1)

**Placeholder scan:** None found.

**Type consistency:** `sectionRef`, `svgWrapperRef`, `heroContentRef`, `chevronRef` defined and used only in Task 3. No cross-task type dependencies.
