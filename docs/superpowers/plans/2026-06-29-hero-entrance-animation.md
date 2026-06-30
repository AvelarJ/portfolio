# Hero Entrance Animation + Frosted Glass Readability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Delay hero text visibility until the radial SVG has established itself (~1.2s), animate text in from the center with a scale-up entrance, and wrap the text stack in a frosted glass bubble for readability.

**Architecture:** A 4th animation track is added inside the existing `step()` rAF loop (already driving SVG build-in). A shared `entranceDoneRef` coordinates ownership of `heroContent.style.opacity` between the animation loop (owns it during entrance, 0–1800ms) and the scroll-fade useEffect (owns it after entrance completes). Child element stagger uses CSS transitions triggered by a class added when the entrance begins. The glass bubble is an inline-styled div wrapping the text stack.

**Tech Stack:** React (useRef, useEffect), TypeScript, CSS custom properties, `backdrop-filter`, Tailwind CSS, Astro.

## Global Constraints

- Do not add any new npm dependencies.
- Do not modify any file other than `src/components/RadialHero.tsx` and `src/styles/global.css`.
- Preserve all existing SVG animation logic (Tracks 1–3) exactly — do not alter timing constants, easing functions, or layer iteration.
- The pre-existing TypeScript error in `src/components/ui/hero-badge.tsx` (`Type 'number[]' is not assignable to type 'Easing | Easing[]'`) must remain the only error after `npx astro check`.
- `prefers-reduced-motion: reduce` must skip the entrance animation entirely (text appears immediately, scroll fade works from frame 0).
- Branch name: `hero-entrance-animation` (branch off `main`, which is at commit `27c94b7`).

---

### Task 1: Create feature branch

**Files:** None (git only)

**Interfaces:**
- Produces: branch `hero-entrance-animation` checked out at `27c94b7`

- [ ] **Step 1: Create and switch to branch**

```bash
git checkout main
git checkout -b hero-entrance-animation
```

Expected output: `Switched to a new branch 'hero-entrance-animation'`

- [ ] **Step 2: Verify branch**

```bash
git branch --show-current
```

Expected output: `hero-entrance-animation`

---

### Task 2: Add hero-child stagger CSS to global.css

**Files:**
- Modify: `src/styles/global.css` (append after line 110, after the `bounce-chevron` block)

**Interfaces:**
- Produces: `.hero-child` class (initial hidden state + transitions), `.hero-text-visible .hero-child` (revealed state), `prefers-reduced-motion` override

- [ ] **Step 1: Verify the insertion point**

Open `src/styles/global.css`. Confirm line 110 is `}` (closing the second `@media (prefers-reduced-motion: reduce)` block that contains `.animate-bounce-chevron { animation: none; }`). The file currently ends at line 110.

- [ ] **Step 2: Append the stagger CSS**

Add the following block at the end of `src/styles/global.css` (after line 110):

```css

/* ── Hero text entrance stagger ── */
.hero-child {
  opacity: 0;
  transform: translateY(8px);
  transition: opacity 0.5s ease var(--delay, 0ms), transform 0.5s ease var(--delay, 0ms);
}

.hero-text-visible .hero-child {
  opacity: 1;
  transform: translateY(0);
}

@media (prefers-reduced-motion: reduce) {
  .hero-child {
    opacity: 1;
    transform: none;
    transition: none;
  }
}
```

- [ ] **Step 3: Run type/build check**

```bash
npx astro check
```

Expected: 1 error (pre-existing in `hero-badge.tsx`), 0 new errors.

- [ ] **Step 4: Commit**

```bash
git add src/styles/global.css
git commit -m "feat: add hero-child entrance stagger CSS"
```

---

### Task 3: Update RadialHero.tsx — entrance animation + glass bubble

**Files:**
- Modify: `src/components/RadialHero.tsx`

**Interfaces:**
- Consumes: `.hero-child`, `.hero-text-visible` CSS classes from Task 2
- Produces: sequenced entrance (SVG first, text second), frosted glass readability bubble

This task has four sub-changes that must all land in one commit since they are tightly coupled:
1. Add `entranceDoneRef`
2. Setup heroContent initial state in animation useEffect
3. Add 4th track (text entrance) in `step()`
4. Gate scroll useEffect's heroContent write behind `entranceDoneRef`
5. Wrap text stack in glass bubble + apply `hero-child` to children

#### Sub-change 1: Add `entranceDoneRef`

- [ ] **Step 1: Add the ref declaration**

In `RadialHero()` (line 358), after the existing 4 refs (sectionRef, svgWrapperRef, heroContentRef, chevronRef), add:

```tsx
const entranceDoneRef = useRef(false);
```

Full refs block after the change (lines 359–364):
```tsx
const sectionRef = useRef<HTMLElement>(null);
const svgWrapperRef = useRef<HTMLDivElement>(null);
const heroContentRef = useRef<HTMLDivElement>(null);
const chevronRef = useRef<HTMLDivElement>(null);
const entranceDoneRef = useRef(false);
```

#### Sub-change 2: Setup initial state in animation useEffect

- [ ] **Step 2: Capture heroContent inside animation useEffect and set initial hidden state**

In the animation useEffect (starting at line 365), after:
```ts
const root = svgWrapperRef.current;
if (!root) return;
```

Add these lines:
```ts
const heroContent = heroContentRef.current;

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (!reducedMotion && heroContent) {
  heroContent.style.opacity = "0";
  heroContent.style.transform = "scale(0.85)";
  heroContent.style.transformOrigin = "center";
} else {
  entranceDoneRef.current = true;
}
```

#### Sub-change 3: Add 4th track in `step()`

- [ ] **Step 3: Add text entrance track at the end of `step()`**

In the `step()` function, after the existing `draws.forEach(...)` block and before `raf = requestAnimationFrame(step);`, add:

```ts
// Track 4 — text entrance: 0.85 → 1.0 scale, 0 → 1 opacity, starting at 1200ms
if (!entranceDoneRef.current && heroContent) {
  const textP = easeOut(clamp((ms - 1200) / 600));
  heroContent.style.opacity = String(textP);
  heroContent.style.transform = `scale(${(0.85 + 0.15 * textP).toFixed(4)})`;
  if (textP >= 1) {
    entranceDoneRef.current = true;
    heroContent.style.transform = "";
    heroContent.classList.add("hero-text-visible");
  }
}
```

The full `step()` function after this change:
```ts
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

  // Track 4 — text entrance: 0.85 → 1.0 scale, 0 → 1 opacity, starting at 1200ms
  if (!entranceDoneRef.current && heroContent) {
    const textP = easeOut(clamp((ms - 1200) / 600));
    heroContent.style.opacity = String(textP);
    heroContent.style.transform = `scale(${(0.85 + 0.15 * textP).toFixed(4)})`;
    if (textP >= 1) {
      entranceDoneRef.current = true;
      heroContent.style.transform = "";
      heroContent.classList.add("hero-text-visible");
    }
  }

  raf = requestAnimationFrame(step);
};
```

#### Sub-change 4: Gate scroll useEffect heroContent write

- [ ] **Step 4: Gate `heroContent.style.opacity` in the scroll useEffect**

In the scroll useEffect (starting at line 427), find this line:
```ts
heroContent.style.opacity = String(textOpacity);
```

Wrap it in an `entranceDoneRef` guard:
```ts
if (entranceDoneRef.current) {
  heroContent.style.opacity = String(textOpacity);
}
```

The full `onScroll` callback after this change:
```ts
const onScroll = () => {
  if (rafId !== null) return;
  rafId = requestAnimationFrame(() => {
    rafId = null;
    const h = section.offsetHeight;
    const ratio = Math.min(window.scrollY / h, 1);

    const textOpacity = Math.max(0, 1 - ratio / 0.3);
    if (entranceDoneRef.current) {
      heroContent.style.opacity = String(textOpacity);
    }
    chevron.style.opacity = String(textOpacity);

    const svgOpacity = Math.max(0, 1 - ratio / 0.6);
    svgWrapper.style.opacity = String(svgOpacity);

    section.style.pointerEvents = ratio >= 1 ? "none" : "";
  });
};
```

#### Sub-change 5: JSX — glass bubble + hero-child classes

- [ ] **Step 5: Replace the hero content JSX**

Replace the existing content inside `heroContentRef` div (lines 488–516 — the children of the div with `ref={heroContentRef}`) with this:

```tsx
{/* Frosted glass backdrop wrapping the text stack */}
<div
  style={{
    background: "color-mix(in srgb, var(--radial-hero-bg) 40%, transparent)",
    backdropFilter: "blur(14px) saturate(0.85)",
    WebkitBackdropFilter: "blur(14px) saturate(0.85)",
    borderRadius: "2rem",
    padding: "2rem 3rem",
  }}
>
  <div
    className="mb-6 hero-child"
    style={{ "--delay": "0ms" } as React.CSSProperties}
  >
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

  <h1
    className="mb-4 text-5xl font-bold tracking-tighter sm:text-6xl md:text-7xl hero-child"
    style={{ "--delay": "70ms" } as React.CSSProperties}
  >
    Jordan Avelar
  </h1>

  <p
    className="mb-8 text-xl font-medium opacity-65 md:text-2xl hero-child"
    style={{ "--delay": "140ms" } as React.CSSProperties}
  >
    Full-Stack Developer
  </p>

  <div
    className="hero-child"
    style={{ "--delay": "210ms" } as React.CSSProperties}
  >
    <InteractiveHoverButton
      text="View My Work"
      onClick={() =>
        document.getElementById("about")?.scrollIntoView({ behavior: "smooth" })
      }
    />
  </div>
</div>
```

#### Verification

- [ ] **Step 6: Run type check**

```bash
npx astro check
```

Expected: 1 error (pre-existing `hero-badge.tsx`), 0 new errors.

- [ ] **Step 7: Visual check — run dev server**

```bash
npm run dev
```

Open `http://localhost:4321` and verify:
- Hard refresh: text is invisible for first ~1.2s, then fades + scales in from center
- Children stagger: badge → name → tagline → button, ~70ms apart each
- Glass bubble visible in both light and dark mode
- Scroll: text and SVG fade out as before (scroll fade not broken)
- Back-navigate (browser back from another page): text appears correctly, not stuck invisible

- [ ] **Step 8: Commit**

```bash
git add src/components/RadialHero.tsx
git commit -m "feat: sequenced hero entrance animation with frosted glass backdrop"
```
