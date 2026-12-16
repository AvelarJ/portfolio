---
name: golf-hud-redesign
description: Portfolio redesign. Golf launch-monitor homepage in an original Destiny-inspired sci-fi HUD style, a playable putting green at /green reached through a shard-style golf ball, plus notes on placeholders and future golf data integrations.
metadata:
  type: project
---

# Portfolio redesign: Launch Monitor × Signal HUD

**Date:** 2026-12-15
**Branch:** `redesign/exploration`
**Status:** Working copy built and checked locally. Not merged or deployed. Deploys only happen from `main`.

---

## 1. Why

The old site was a clean, minimal Swiss-style portfolio with a light/dark toggle and an animated radial SVG hero. Jordan wanted something fun and not generic that reflects who they are:

- **Golf:** a big part of life outside work.
- **Destiny:** the game's sci-fi UI was already the inspiration for the radial hero.
- **Software + data:** Jordan now works at **Statistics Canada**, builds side projects and is getting into open source.

Jordan is **not job-hunting**, so the site must not advertise availability. Jordan said design isn't their strength and welcomed extras, so several of the features below are Claude's suggestions (marked *extra*).

### Goals
- A homepage that feels like a golf **launch monitor** (shot tracer, range floor, stats readout) drawn in an original **sci-fi HUD** style.
- A small **putting game** on its own page, reached by a distinctive button.
- Still a real portfolio: About, career, projects from GitHub, contact.
- Works well on phones.
- Leaves room for real golf data later (handicap, launch-monitor sessions).

### Non-goals / anti-goals
- **No Destiny assets, logos, fonts, glyphs or names.** The look is *inspired by*, never copied. The shard button is an original drawing that nods to the ascendant shard ("golf ball" in the community).
- No "open to work" messaging.
- The game must never block the portfolio: it lives on `/green`, and the homepage works fine without touching it.

---

## 2. How we got here (mockup history)

All mockups are in `.superpowers/brainstorm/` (gitignored, kept for reference):

| File | What it showed | Outcome |
|---|---|---|
| `directions.html` | A Yardage Book, B On the Green (putting game), C Signal (sci-fi), D Launch Monitor | Jordan liked all four. Picked **D for the homepage**, **C's style**, **B's game as its own page** |
| `combined-v2.html` | D + C combined, gold crystal button, restyled putting page with slopes | Direction approved. Button changed to an **ascendant-shard-style golf ball** |
| `combined-v3.html` | Shard golf ball, StatCan status, full homepage, phone layout, extras | Approved with two game fixes (below). Led to this build |

Game feedback from Jordan on v3, fixed in the build:
1. **The ball didn't stop after a miss.** The cause was that slope pull and multiplicative friction reached a balance, so the ball crept forever. Fixed with real rolling resistance (constant deceleration) and a static-friction stop (see §6).
2. **The slope particles didn't match the slope.** The display and the ball used different maths. Now one height field drives everything (see §6).

---

## 3. Design system

Dark only. The light/dark toggle was removed on purpose (`ThemeToggle.astro` deleted).

| Token | Value | Use |
|---|---|---|
| `--hud-bg` | `#0a0d0f` | page background (plus a faint 40px grid) |
| `--hud-panel` | `#0e1216` | panels, cards |
| `--hud-line` | `#262c33` | borders |
| `--hud-ink` / `--hud-text` / `--hud-dim` | `#e7e9ec` / `#b9bfc8` / `#8a929c` | text levels |
| `--hud-gold` | `#e9b949` | UI accent: brackets, active nav, highlights |
| `--hud-lime` | `#c6f24e` | "live" things: ball tracer, pulse, activity grid |
| `--hud-ok` | `#7fd99a` | status dots |
| `--hud-shard` | `#dce8ff` | shard glow |
| `--lang-*` | python `#9b7be0`, go `#e9b949`, ts `#6cc4f0`, js `#f0d96c`, other `#8a929c` | project language stripes |

**Type** (self-hosted with `@fontsource`, no Google Fonts requests):
- **Rajdhani** 500/600/700: display, uppercase, wide letter-spacing (headings, names, buttons)
- **JetBrains Mono** 400–600: labels, numbers, readouts
- **Inter Variable**: body text

**Building blocks** (in `src/styles/global.css`): `.hud-brk` (gold corner brackets), `.hud-eyebrow`, `.hud-h2`, `.hud-label`, `.hud-panel`, `.hud-btn`, `.font-display`, `.font-hudmono`.

**Motion:** slow, quiet loops (tracer every 3.6s, rings 40–60s per turn, shard bob 3.2s). Everything respects `prefers-reduced-motion`.

---

## 4. Pages and components

### Homepage `/` (`src/pages/index.astro`)
1. **Hero** (`src/components/hud/Hero.astro`)
   - Range floor in perspective with yardage markers; an animated ball tracer lands in a **target made from the old radial hero** (rings + triangles laid flat), labelled "Target // Projects".
   - **The tracer is a slice** (starts left of the target line, curls right), and the site owns it: a callout above the apex reads "Shot shape: slice ↘ · Working on straightening out the slice off the tee…" and the target label says "31 yd right". The callout shows at 1024px and wider (hidden where the shot log is hidden). Its position comes from `APEX` in `Hero.astro`; recompute it if `TRACER` changes.
   - Name, role, short bio (Statistics Canada, side projects, open source, golf).
   - **Shot log** (top right, desktop ≥1024px): first five GitHub projects with language stripe, language code and a golf club (*extra*, just for fun).
   - **Shard button** (bottom right): hover shows "Practice green". Clicking drops the ball into a cup, then goes to `/green` (skipped with reduced motion or modifier-click).
   - **Stats bar:** Latest round, Projects (live count), Stack (from GitHub languages), Handicap, Currently (Statistics Canada · building side projects). **Latest round** and **Handicap** have an ⓘ hover/focus tip: "Entered by hand for now. I'm looking into Golf Canada's API to pull this in automatically." (tapping the tile shows it on phones). The tips now say the numbers come from the Golf Canada Score Centre and show when they were last updated (§8.1).
   - The label beside the landing target uses `GOLF.carry` (275 yd).
2. **About:** two paragraphs, *extra* **Practice log** (GitHub contribution grid, `src/components/hud/ActivityGrid.astro`), a dossier panel and the **career timeline** ("round history"; the latest entry glows).
3. **Projects:** *extra* **Now building** panel (name + one-line blurb, no percentage), the World Cup Penalty Dashboard card, GitHub project cards (`src/components/ProjectCard.astro`: language, stars if >0, last updated, club) and an *extra* dashed **"Slot open"** card.
4. **Contact:** "Not looking for a new role, but always happy to talk side projects, open source or golf." Link tiles plus the existing Formspree form (restyled).
5. **Footer** (`src/components/Footer.astro`): links plus the *extra* hint "Press G for the practice green" (hidden on touch devices).

### Practice green `/green` (`src/pages/green.astro`)
- Full-screen canvas: dark green with **contour lines** and **flow dots**, both computed from the same height field the ball uses.
- Panels: hole number; readout (distance to pin in ft, **slope under the ball** with downhill arrow, strokes, best); power meter while dragging; Next hole and Back buttons.
- Win card: "In the cup" / "Hole in one", with Next hole or Replay (same seed).
- Best score is saved in `localStorage` (`practice-green-best`).
- Legend under the green explains the dots and how far apart the contours are (spacing picked per hole: ⅛, ¼, ½ or 1 inch).

### Shared
- `src/components/Nav.astro`: wordmark `J·AVELAR`, links (About, Projects, Setup, Contact) and a small shard icon to `/green`. Phones get the shard icon plus the restyled `NavMenu.tsx`.
- `src/components/hud/Shard.astro`: the golf-ball shard, drawn at build time (dimples from a Fibonacci sphere, crystal facets, gold ring). `icon` prop for the small version.
- `src/layouts/Layout.astro`: fonts, `theme-color`, Person schema now has `worksFor: Statistics Canada`, and the **G key** shortcut (ignored while typing in form fields).
- `src/pages/404.astro` (*extra*): "That shot went OB", "Take a drop · Home".
- `/dev-stack` keeps its content and picks up the dark style through the token mapping.

### Removed
`RadialHero.tsx`, `ThemeToggle.astro`, `ui/background-paths.tsx`, `ui/hero-badge.tsx`, `ui/interactive-hover-button.tsx`, `ui/button.tsx` (all unused after the redesign; recoverable from git history).

---

## 5. Data and configuration

| What | Where | Notes |
|---|---|---|
| Featured repos | `src/config/projects.ts` → `FEATURED_REPOS` | Fetched at build time (`src/lib/github.ts`). `GITHUB_TOKEN` env var is optional (raises the rate limit) |
| Friendly repo names | `src/config/projects.ts` → `DISPLAY_NAMES` | e.g. `aiagent` → "AI Agent" |
| Profile, links, employer | `src/config/site.ts` → `PROFILE` | |
| Golf stats | `src/data/golf.json` (handicap, latest round) → `GOLF` in `src/config/site.ts` | Update with the "Update golf stats" workflow (§8.1). `carry` stays in `site.ts` |
| Now building | `src/config/site.ts` → `NOW_BUILDING` | `active: false` hides it |
| Career timeline | `src/config/site.ts` → `EXPERIENCE` | Moved out of the page |
| Non-GitHub projects | `src/config/site.ts` → `EXTRA_PROJECTS` | Penalty Dashboard lives here |
| Club per shot-log slot | `src/config/site.ts` → `CLUBS` | |
| Language colours / codes | `languageColor()`, `languageCode()` in `site.ts` + `--lang-*` in CSS | Add a case for any new language |
| Activity grid | `fetchContributions()` in `src/lib/github.ts` | Reads `github.com/users/AvelarJ/contributions` at build time (no token). **Hides itself** if GitHub changes the markup or the request fails |

README descriptions: the first prose line of each repo's README is used. Blockquotes (`> WARNING…`) are now skipped.

---

## 6. Putting physics (`src/lib/putting/physics.ts`)

Pure functions with no DOM, in **feet and seconds**. The renderer converts with `ppf` (pixels per foot, `W/40`, clamped 18–32).

- **Height field** = tilt plane (0.5–2%) + 1–2 Gaussian bumps. Every green is scaled so the steepest point is ≤ **4.5%**.
- **One source of truth:** `slope()` (analytic gradient of `height()`) drives the ball's acceleration, the flow dots (move straight downhill at a speed ∝ slope), the contour lines (bands of `height()`), and the "slope here" readout.
- **Ball:** gravity along slope = (5/7)·g·slope (rolling sphere); rolling resistance is a constant **1.8 ft/s²** (≈ Stimpmeter 10). If friction would reverse the ball, it stops. If gravity can't beat friction (always true at ≤ 4.5% < 7.8%), it stays stopped. **So every putt ends.**
- **Cup:** radius 0.42 ft (enlarged from the real 0.177 ft for fun). Drops if slower than 4.2 ft/s; faster balls **lip out** once (lose 30% speed, small random kick). Sub-stepping stops fast balls skipping over the cup.
- **Strike:** pull back up to 170px; power maps linearly to 0–12 ft/s (~40 ft on flat).
- **Tests:** `npm run test:physics` (Node 23.6+). It checks that 300 random putts all stop (longest 6.7s), balls at rest stay put, the break goes downhill, slow balls drop and fast ones lip out, and `slope()` matches a numeric derivative of `height()`.

Tuning knobs are all in `PHYS`. If putts feel too long or short, change `ROLL_DECEL`. For more or less break, change `MAX_SLOPE` (keep it below `ROLL_DECEL / G_ROLL`) or the tilt range in `makeGreen()`.

---

## 7. Placeholders

Filled in by Jordan on 2026-12-15:

| Item | Where | Value |
|---|---|---|
| Handicap | `GOLF.handicap` | **14.1** (manual until §8.1 exists) |
| Latest round | `GOLF.latestRound` | **87** (manual until §8.1 exists). Replaced the Carry tile on 2026-12-15 |
| Driver carry | `GOLF.carry` | **275 yd**, now only in the landing-target label (manual until §8.2 exists) |
| Now building | `NOW_BUILDING` | **ParSave**: "A golf study and practice companion". Progress bar removed at Jordan's request |
| Current role | last row of `EXPERIENCE`, `PROFILE.title` | **2026 · Data Analyst — Statistics Canada**. Also used in the hero bio, About, the dossier, the Person schema `jobTitle` and `llms.txt` |
| Penalty Dashboard blurb | `EXTRA_PROJECTS[0].description` | "How hard is it to score a penalty on the world's biggest stage? An interactive look at World Cup shootouts." (Jordan's line plus a short follow-on) |
| `public/llms.txt` | | Updated: role, `/green`, ParSave, the dashboard, not job-hunting |

Still open:

| Item | Where | Notes |
|---|---|---|
| ParSave link | `NOW_BUILDING.url` | Add a repo or demo URL when one exists; the name becomes a link |
| OG image | `public/og-image.png` | **Done** (2026-12-15): "Player card" built from `public/JAvelarHeadshot.jpg`, with stats that rarely change: Occupation, Stack, Off the clock (golf numbers were dropped from the card as too informal and too quick to go stale). Source is `scripts/og/card.html`; after a job or stack change, edit it there and run `npm run og` (uses local Chrome or Edge, or `CHROME_PATH`) |
| Wording | `index.astro`, `Hero.astro` | Bio approved by Jordan. Off the clock changed to **Golf · Gaming** |

---

## 8. Future integrations (not now, planned)

### 8.1 Golf Canada: handicap and latest round

**Findings (2026-12-15).** Golf Canada has no public API. The Score Centre (`scg.golfcanada.ca`) is an Angular app backed by a private API: it gets a login token from `/connect/token`, then calls `api/members/<id>/getSnapshot` (Handicap Index + recent rounds), `api/scores/getHistory` and `api/members/<id>/getHandicapHistory`. Without a login, `getSnapshot` returns 401.

**Decision: entered by hand through a GitHub Action, not automated.** Automating would mean storing Jordan's Golf Canada password in GitHub (there are no read-only keys), depending on an undocumented API that can change without notice, and possibly breaking Golf Canada's terms. Instead:

- The numbers live in `src/data/golf.json` (`handicap`, `latestRound`, optional `played` and `course`, `updated`).
- **Actions → "Update golf stats" → Run workflow** (works from the GitHub mobile app). Inputs: Handicap Index (`14.1`, or `+0.4` for plus handicaps), score, optional date played and course.
- `.github/workflows/update-golf-stats.yml` runs `scripts/update-golf.mjs` (validates every input), commits `golf.json` to `main`, then starts `deploy.yml` itself (pushes made by a workflow don't trigger other workflows).
- Locally: `node scripts/update-golf.mjs 14.1 87 2026-10-08 "Course name"`.
- The ⓘ tooltips say the numbers come from the Score Centre and show the "Updated" date, plus when and where the round was played if given.

**If it ever becomes automatic:** ask Golf Canada about API access for a personal site. A scheduled job could then write the same `golf.json`, and nothing else on the site would need to change.

### 8.2 Launch-monitor data import
Goal: the hero's numbers (carry, ball speed and more) and possibly a real tracer come from Jordan's own sessions.
- **Suggested path:** export sessions as CSV from the launch monitor's app → commit to `src/data/launch-monitor/*.csv` → parse at build time into a typed `Shot[]` (club, carry, total, ball speed, launch angle, spin, offline, date).
- **What it could power:**
  - The landing-target label (driver carry) and new tiles such as ball speed (e.g. driver averages from the last session).
  - The hero tracer's shape from a real shot's launch angle, apex and offline values. The current SVG path would be generated from data.
  - A future "Range sessions" page with dispersion plots per club, which fits Jordan's data-science side.
- Keep the CSV columns mapped in one adapter file, so a different launch-monitor brand only needs a new adapter.

---

## 9. Found and fixed along the way (were broken in production)

- **Fonts:** `nginx.conf`'s CSP (`default-src 'self'`) blocked the Google Fonts `@import`, so Inter likely never loaded live. Fonts are now bundled with `@fontsource`.
- **Contact form:** the same CSP blocked the `fetch` to Formspree. Added `connect-src 'self' https://formspree.io`. Worth a real test after deploy.

---

## 10. Ideas not built (for later)

- A 9-hole run on the green with a scorecard and total vs. par.
- A "hole in one" gold flash or confetti on the green.
- Clicking a shot-log row fires a fresh tracer before opening the project.
- A short "boot-up" entrance for the hero (panels drawing in) on first visit.
- An "updated <date>" line on the OG card once handicap data is automatic.
- Setup page (`/dev-stack`) restyled as a "loadout" with the gear-card look.

---

## 11. Verification done

- `astro check`: 0 errors. `astro build`: 4 pages, OK. Real GitHub data loads (5 repos, 45 active days in the activity grid).
- Desktop (1280×800) and phone (375×812): homepage, `/green`, `/dev-stack`, 404 checked in the browser. No horizontal scroll on phones. No console errors.
- On `/green`, simulated mouse and touch putts register a stroke, roll, and stop for good (e.g. 18.2 ft → 10.7 ft, then stays there).
- `npm run test:physics`: all checks pass.

**Not verified:** a real iPhone (only emulated), a real Formspree submission, and the live server's response headers.
