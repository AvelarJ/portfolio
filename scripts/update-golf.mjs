// Updates src/data/golf.json with a new Handicap Index and latest round.
// Used by .github/workflows/update-golf-stats.yml (inputs arrive as env vars),
// or locally:  node scripts/update-golf.mjs <handicap> <score> [played YYYY-MM-DD] [course]
import { readFileSync, writeFileSync } from "node:fs";

const file = new URL("../src/data/golf.json", import.meta.url);
const [argH, argS, argP, ...argC] = process.argv.slice(2);
const raw = {
  handicap: (process.env.HANDICAP ?? argH ?? "").trim(),
  score: (process.env.SCORE ?? argS ?? "").trim(),
  played: (process.env.PLAYED ?? argP ?? "").trim(),
  course: (process.env.COURSE ?? argC.join(" ")).trim(),
};

const fail = (msg) => {
  console.error(`::error::${msg}`);
  process.exit(1);
};

// Handicap Index: 0–54, one decimal; a plus handicap ("+1.2") is stored as negative.
if (!/^\+?\d{1,2}(\.\d)?$/.test(raw.handicap)) fail(`Handicap "${raw.handicap}" should look like 14.1 or +0.4`);
const plus = raw.handicap.startsWith("+");
const index = Number(raw.handicap.replace("+", ""));
if (index > 54) fail("Handicap Index can't be above 54.0");
const handicap = plus && index > 0 ? -index : index;

// Score: whole number; covers 9- and 18-hole rounds.
if (!/^\d{2,3}$/.test(raw.score)) fail(`Score "${raw.score}" should be a whole number like 87`);
const latestRound = Number(raw.score);
if (latestRound < 20 || latestRound > 200) fail("Score should be between 20 and 200");

// Date played: optional, YYYY-MM-DD, not in the future.
const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
if (raw.played && (!/^\d{4}-\d{2}-\d{2}$/.test(raw.played) || Number.isNaN(Date.parse(raw.played)))) {
  fail(`Date "${raw.played}" should look like 2026-10-08`);
}
if (raw.played > today) fail("Date played is in the future");

// Course: optional plain text.
const course = raw.course.replace(/[^\p{L}\p{N} &'.,()\-]/gu, "").slice(0, 60);

const prev = JSON.parse(readFileSync(file, "utf8"));
const next = { handicap, latestRound, played: raw.played, course, updated: today };
writeFileSync(file, JSON.stringify(next, null, 2) + "\n");

const show = (h) => (h < 0 ? `+${Math.abs(h).toFixed(1)}` : h.toFixed(1));
console.log(`Handicap ${show(prev.handicap)} → ${show(handicap)}, latest round ${prev.latestRound} → ${latestRound}`);
