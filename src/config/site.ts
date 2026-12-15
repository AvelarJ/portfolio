// Content for the HUD redesign that isn't pulled from GitHub.
// Anything marked PLACEHOLDER needs a real value before this branch ships.
// See docs/superpowers/specs/2026-12-15-golf-hud-redesign-design.md

export const PROFILE = {
  name: "Jordan Avelar",
  role: "Full-stack developer",
  employer: "Statistics Canada",
  title: "Data Analyst",
  email: "javelar@uwo.ca",
  github: "https://github.com/AvelarJ",
  githubHandle: "AvelarJ",
  linkedin: "https://linkedin.com/in/jordan-avelar",
  resume: "/Jordan_Avelar_Resume.pdf",
};

/**
 * Golf numbers shown in the hero's stats bar.
 *
 * `handicap` and `latestRound` are entered by hand for now. The plan is to pull
 * both from Golf Canada (see the spec's "Future integrations"); `syncNote` is the
 * hover tip shown on those tiles until then. `carry` only feeds the label next
 * to the landing target; launch-monitor data could replace it later.
 */
export const GOLF = {
  handicap: { value: 14.1, source: "manual" as const },
  latestRound: { value: 87, source: "manual" as const },
  carry: { value: 275, unit: "YD", source: "manual" as const },
  syncNote: "Entered by hand for now. I'm looking into Golf Canada's API to pull this in automatically.",
};

/** "Now building" bar on the homepage. Set `active: false` to hide it. */
export const NOW_BUILDING = {
  active: true,
  name: "ParSave",
  blurb: "A golf study and practice companion",
  url: "" as string, // optional link (repo or demo)
};

/** Career timeline (About section). Newest last. */
export const EXPERIENCE = [
  { year: "2018", text: "Started CS classes in high school" },
  { year: "2019", text: "Enrolled in Computer Science — Western University" },
  { year: "2022", text: "Work term as Data Analyst / Developer — Statistics Canada" },
  { year: "2023", text: "Graduated with a B.S. in Computer Science — Western University" },
  { year: "2023–2024", text: "Full-time contract — Statistics Canada" },
  { year: "2024–2025", text: "Service Coordinator — CF Industrial" },
  { year: "2026", text: "Data Analyst — Statistics Canada" },
];

/** Projects that aren't GitHub repos, shown first in the projects grid. */
export const EXTRA_PROJECTS = [
  {
    name: "2026 World Cup Penalty Dashboard",
    description: "How hard is it to score a penalty on the world's biggest stage? An interactive look at World Cup shootouts.",
    language: "Dashboard",
    url: "https://avelarj.github.io/penaltynet/?ref=jordan-avelar.com",
    tag: "Live",
  },
];

/** Golf clubs handed out to projects in shot-log order, just for fun. */
export const CLUBS = ["DRIVER", "3W", "5I", "7I", "9I", "WEDGE", "PUTTER"];

export function languageColor(lang: string | null | undefined): string {
  switch ((lang ?? "").toLowerCase()) {
    case "python": return "var(--lang-python)";
    case "go": return "var(--lang-go)";
    case "typescript": return "var(--lang-typescript)";
    case "javascript": return "var(--lang-javascript)";
    default: return "var(--lang-other)";
  }
}

/** Two/three-letter code for a language, used in the shot log. */
export function languageCode(lang: string | null | undefined): string {
  const map: Record<string, string> = { python: "PY", go: "GO", typescript: "TS", javascript: "JS", "c++": "C++", "c#": "C#", java: "JV", rust: "RS" };
  const l = (lang ?? "").toLowerCase();
  return map[l] ?? (l ? l.slice(0, 2).toUpperCase() : "—");
}
