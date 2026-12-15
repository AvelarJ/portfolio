// Putting-green physics. Pure functions, no DOM, so they can be tested in Node.
//
// Units: feet and seconds. The renderer converts to pixels with pxPerFt.
// One height field (tilt + gaussian bumps) is the single source of truth for
// the ball's break AND for everything drawn to show the slope (contours,
// flow dots, readouts), so what you see is what the ball does.

export interface Vec { x: number; y: number }
export interface Bump { x: number; y: number; h: number; r: number } // centre (ft), height (ft), radius (ft)
export interface Green { w: number; h: number; tilt: Vec; bumps: Bump[] } // size in ft; tilt = rise per ft
export interface Ball { x: number; y: number; vx: number; vy: number }
export type BallState = "rolling" | "stopped" | "sunk";

export const PHYS = {
  /** Gravity along the slope for a rolling sphere: (5/7)·g, ft/s² per unit slope. */
  G_ROLL: (5 / 7) * 32.17,
  /** Rolling resistance, ft/s². ≈ a Stimpmeter 10 green (1.83 m/s → 10 ft). */
  ROLL_DECEL: 1.8,
  /** Fastest a putt can be struck, ft/s (rolls ~40 ft on flat). */
  MAX_SPEED: 12,
  /** Cup radius used for play (ft). Real cup is 0.177 ft; enlarged so it's fun on screen. */
  CUP_R: 0.42,
  /** Ball slower than this over the cup drops. Faster ones lip out. ft/s. */
  CAPTURE_SPEED: 4.2,
  /** Ball radius (ft), real is 0.07; enlarged for visibility. */
  BALL_R: 0.24,
  /** Steepest slope generated anywhere on a green. Must stay below ROLL_DECEL / G_ROLL (~7.8%) so balls always stop. */
  MAX_SLOPE: 0.045,
  WALL_BOUNCE: 0.45,
} as const;

export function height(g: Green, x: number, y: number): number {
  let z = g.tilt.x * x + g.tilt.y * y;
  for (const b of g.bumps) {
    const dx = x - b.x, dy = y - b.y;
    z += b.h * Math.exp(-(dx * dx + dy * dy) / (b.r * b.r));
  }
  return z;
}

/** Gradient of the height field (uphill direction, rise per ft). */
export function slope(g: Green, x: number, y: number): Vec {
  let sx = g.tilt.x, sy = g.tilt.y;
  for (const b of g.bumps) {
    const dx = x - b.x, dy = y - b.y, r2 = b.r * b.r;
    const e = b.h * Math.exp(-(dx * dx + dy * dy) / r2);
    sx += e * (-2 * dx / r2);
    sy += e * (-2 * dy / r2);
  }
  return { x: sx, y: sy };
}

/** Steepest slope found on a sample grid over the green. */
export function maxSlope(g: Green, step = 0.5): number {
  let m = 0;
  for (let y = 0; y <= g.h; y += step) for (let x = 0; x <= g.w; x += step) {
    const s = slope(g, x, y);
    m = Math.max(m, Math.hypot(s.x, s.y));
  }
  return m;
}

/** Seedable RNG so a hole can be replayed exactly. */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1_000_000) / 1_000_000; };
}

export function makeGreen(w: number, h: number, rand: () => number): Green {
  const ang = rand() * Math.PI * 2, tilt = 0.005 + rand() * 0.015; // 0.5–2 %
  const bumps: Bump[] = [];
  const n = 1 + Math.floor(rand() * 2);
  for (let i = 0; i < n; i++) {
    const r = Math.min(w, h) * (0.18 + rand() * 0.22);
    bumps.push({ x: rand() * w, y: rand() * h, r, h: (rand() * 2 - 1) * r * 0.03 });
  }
  const g: Green = { w, h, tilt: { x: Math.cos(ang) * tilt, y: Math.sin(ang) * tilt }, bumps };
  // Clamp so the steepest point never exceeds MAX_SLOPE.
  const m = maxSlope(g);
  if (m > PHYS.MAX_SLOPE) {
    const k = PHYS.MAX_SLOPE / m;
    g.tilt.x *= k; g.tilt.y *= k;
    for (const b of g.bumps) b.h *= k;
  }
  return g;
}

/** Launch velocity from a drag (pull-back) vector in ft and the max pull length in ft. */
export function strike(pull: Vec, maxPull: number): Vec {
  const d = Math.hypot(pull.x, pull.y);
  if (d < 1e-6) return { x: 0, y: 0 };
  const power = Math.min(d / maxPull, 1);
  const v = power * PHYS.MAX_SPEED;
  return { x: (-pull.x / d) * v, y: (-pull.y / d) * v };
}

/**
 * Advance the ball by dt seconds. Mutates `ball`. Sub-steps internally so fast
 * balls can't tunnel over the cup.
 */
export function step(ball: Ball, g: Green, cup: Vec, dt: number, rand: () => number = Math.random): BallState {
  const n = Math.max(1, Math.ceil((Math.hypot(ball.vx, ball.vy) * dt) / (PHYS.CUP_R * 0.5)));
  const h = dt / n;
  let state: BallState = "rolling";
  for (let i = 0; i < n; i++) {
    state = subStep(ball, g, cup, h, rand);
    if (state !== "rolling") break;
  }
  return state;
}

function subStep(ball: Ball, g: Green, cup: Vec, dt: number, rand: () => number): BallState {
  const s = slope(g, ball.x, ball.y);
  const grav = PHYS.G_ROLL * Math.hypot(s.x, s.y);
  let sp = Math.hypot(ball.vx, ball.vy);

  // At rest and gravity can't overcome friction: stays put.
  if (sp === 0 && grav <= PHYS.ROLL_DECEL) return "stopped";

  // Gravity pulls downhill (against the gradient).
  ball.vx -= PHYS.G_ROLL * s.x * dt;
  ball.vy -= PHYS.G_ROLL * s.y * dt;

  // Rolling resistance opposes motion. When it would reverse the ball, stop it.
  sp = Math.hypot(ball.vx, ball.vy);
  const dec = PHYS.ROLL_DECEL * dt;
  if (sp <= dec) {
    ball.vx = ball.vy = 0;
    return grav <= PHYS.ROLL_DECEL ? "stopped" : "rolling";
  }
  const k = (sp - dec) / sp;
  ball.vx *= k; ball.vy *= k;

  const wasInCup = Math.hypot(ball.x - cup.x, ball.y - cup.y) < PHYS.CUP_R;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Fringe walls.
  const r = PHYS.BALL_R;
  if (ball.x < r) { ball.x = r; ball.vx = Math.abs(ball.vx) * PHYS.WALL_BOUNCE; }
  if (ball.x > g.w - r) { ball.x = g.w - r; ball.vx = -Math.abs(ball.vx) * PHYS.WALL_BOUNCE; }
  if (ball.y < r) { ball.y = r; ball.vy = Math.abs(ball.vy) * PHYS.WALL_BOUNCE; }
  if (ball.y > g.h - r) { ball.y = g.h - r; ball.vy = -Math.abs(ball.vy) * PHYS.WALL_BOUNCE; }

  // Cup.
  const d = Math.hypot(ball.x - cup.x, ball.y - cup.y);
  if (d < PHYS.CUP_R) {
    const v = Math.hypot(ball.vx, ball.vy);
    if (v < PHYS.CAPTURE_SPEED) {
      ball.x = cup.x; ball.y = cup.y; ball.vx = ball.vy = 0;
      return "sunk";
    }
    if (wasInCup) return "rolling"; // already lipped on this pass
    // Lip out: lose speed and get knocked a little sideways.
    const kick = (rand() - 0.5) * 0.9;
    const c = Math.cos(kick), sn = Math.sin(kick);
    const vx = ball.vx * c - ball.vy * sn, vy = ball.vx * sn + ball.vy * c;
    ball.vx = vx * 0.7; ball.vy = vy * 0.7;
  }
  return "rolling";
}
