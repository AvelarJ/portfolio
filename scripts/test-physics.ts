// Checks for the putting-green physics. Run: npm run test:physics (needs Node 23.6+ for built-in TypeScript)
export {};
const mod = await import("../src/lib/putting/physics.ts");
const { makeGreen, rng, step, strike, maxSlope, slope, PHYS } = mod;

let fail = 0;
const check = (ok: boolean, msg: string) => { if (!ok) { fail++; console.log("FAIL", msg); } };

// 1. Every putt stops (or drops) within 20 s, on 300 random greens and strikes.
let maxT = 0, sunk = 0;
for (let i = 0; i < 300; i++) {
  const r = rng(i + 1);
  const g = makeGreen(40, 22, r);
  check(maxSlope(g) <= PHYS.MAX_SLOPE + 1e-9, `green ${i} too steep`);
  const ball = { x: 8, y: 15, vx: 0, vy: 0 };
  const v = strike({ x: -(r() * 6 + 0.5), y: r() * 4 - 2 }, 6);
  ball.vx = v.x; ball.vy = v.y;
  const cup = { x: 30, y: 8 };
  let t = 0, st = "rolling";
  while (t < 20 && st === "rolling") { st = step(ball, g, cup, 1 / 60, r); t += 1 / 60; }
  if (st === "sunk") sunk++;
  check(st !== "rolling", `putt ${i} still rolling after 20s (v=${Math.hypot(ball.vx, ball.vy).toFixed(3)})`);
  maxT = Math.max(maxT, t);
}
console.log(`longest roll ${maxT.toFixed(2)}s, sunk ${sunk}/300`);

// 2. Ball at rest stays at rest on every generated green.
for (let i = 0; i < 50; i++) {
  const r = rng(1000 + i), g = makeGreen(40, 22, r), b = { x: 20, y: 11, vx: 0, vy: 0 };
  check(step(b, g, { x: 0, y: 0 }, 1 / 60) === "stopped" && b.x === 20, `rest ball moved on green ${i}`);
}

// 3. Break goes downhill: on a pure side slope the ball drifts toward lower ground.
{
  const g = { w: 60, h: 30, tilt: { x: 0, y: 0.02 }, bumps: [] }; // height rises with y, so downhill is -y
  const b = { x: 5, y: 15, vx: 9, vy: 0 };
  while (step(b, g, { x: -10, y: -10 }, 1 / 60) === "rolling");
  check(b.y < 15, `side slope should break toward -y, ended y=${b.y.toFixed(2)}`);
  console.log(`2% side slope, 9 ft/s putt: rolled ${(b.x - 5).toFixed(1)} ft, broke ${(15 - b.y).toFixed(2)} ft`);
}

// 4. Slow ball over cup drops, fast ball lips out.
{
  const g = { w: 40, h: 20, tilt: { x: 0, y: 0 }, bumps: [] };
  const slow = { x: 5, y: 10, vx: Math.sqrt(2 * PHYS.ROLL_DECEL * 15.2), vy: 0 };
  let st = "rolling"; while (st === "rolling") st = step(slow, g, { x: 20, y: 10 }, 1 / 60);
  check(st === "sunk", `slow ball should drop, got ${st}`);
  const fast = { x: 5, y: 10, vx: 11.5, vy: 0 };
  st = "rolling"; while (st === "rolling") st = step(fast, g, { x: 20, y: 10 }, 1 / 60);
  check(st !== "sunk", `fast ball should not drop`);
}

// 5. slope() matches a numeric derivative of height().
{
  const g = makeGreen(40, 22, rng(77)), e = 1e-4;
  for (const [x, y] of [[3, 4], [20, 11], [33, 18]]) {
    const s = slope(g, x, y);
    const nx = (mod.height(g, x + e, y) - mod.height(g, x - e, y)) / (2 * e);
    const ny = (mod.height(g, x, y + e) - mod.height(g, x, y - e)) / (2 * e);
    check(Math.abs(s.x - nx) < 1e-6 && Math.abs(s.y - ny) < 1e-6, `slope mismatch at ${x},${y}`);
  }
}

console.log(fail ? `${fail} checks failed` : "all checks passed");
process.exit(fail ? 1 : 0);
