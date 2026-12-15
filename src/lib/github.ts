// Build-time GitHub data. Runs during `astro build` / `astro dev`, never in the browser.
import { DISPLAY_NAMES } from "../config/projects";

export interface Project {
  name: string;
  description: string | null;
  language: string | null;
  stars: number;
  url: string;
  pushedAt: string | null;
}

interface GitHubRepo {
  description: string | null;
  stargazers_count: number;
  language: string | null;
  html_url: string;
  pushed_at: string | null;
}

function headers(): Record<string, string> {
  const h: Record<string, string> = { Accept: "application/vnd.github+json" };
  if (import.meta.env.GITHUB_TOKEN) h["Authorization"] = `Bearer ${import.meta.env.GITHUB_TOKEN}`;
  return h;
}

export function formatName(repo: string): string {
  return repo.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function extractReadmeDescription(base64Content: string): string | null {
  let text: string;
  try {
    text = atob(base64Content.replace(/\n/g, ""));
  } catch {
    return null;
  }
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || /^[-*_]{3,}$/.test(line)) continue;
    if (line.startsWith("<") || line.startsWith("<!--") || line.startsWith(">")) continue; // skip HTML and blockquotes (warnings, notes)
    if (/!\[.*?\]\(.*?(shields\.io|badge|img\.shields).*?\)/.test(line) || /^\[!\[/.test(line)) continue;
    const prose = line
      .replace(/\*\*(.+?)\*\*/g, "$1")
      .replace(/__(.+?)__/g, "$1")
      .replace(/\*(.+?)\*/g, "$1")
      .replace(/_(.+?)_/g, "$1")
      .replace(/`(.+?)`/g, "$1")
      .replace(/\[(.+?)\]\(.+?\)/g, "$1")
      .trim();
    if (prose.length > 20) return prose;
  }
  return null;
}

async function fetchProject(username: string, repo: string): Promise<Project | null> {
  try {
    const base = `https://api.github.com/repos/${username}/${repo}`;
    const [repoRes, readmeRes] = await Promise.all([
      fetch(base, { headers: headers() }),
      fetch(`${base}/readme`, { headers: headers() }),
    ]);
    if (!repoRes.ok) return null;
    const data: GitHubRepo = await repoRes.json();
    let description = data.description;
    if (readmeRes.ok) {
      const readme = await readmeRes.json();
      const prose = extractReadmeDescription(readme.content ?? "");
      if (prose) description = prose;
    }
    return {
      name: DISPLAY_NAMES[repo] ?? formatName(repo),
      description,
      language: data.language,
      stars: data.stargazers_count,
      url: data.html_url,
      pushedAt: data.pushed_at,
    };
  } catch {
    return null;
  }
}

export async function fetchProjects(username: string, repos: string[]): Promise<Project[]> {
  const all = await Promise.all(repos.map((r) => fetchProject(username, r)));
  return all.filter((p): p is Project => p !== null);
}

export interface ContributionDay { date: string; level: 0 | 1 | 2 | 3 | 4 }

/**
 * Last year of contributions, read from GitHub's public contributions page
 * (no token needed). Returns null if GitHub changes the markup or the request
 * fails, and the activity grid hides itself.
 */
export async function fetchContributions(username: string): Promise<ContributionDay[] | null> {
  try {
    const res = await fetch(`https://github.com/users/${username}/contributions`, {
      headers: { Accept: "text/html" },
    });
    if (!res.ok) return null;
    const html = await res.text();
    const days: ContributionDay[] = [];
    for (const m of html.matchAll(/<td[^>]*?data-date="(\d{4}-\d{2}-\d{2})"[^>]*>/g)) {
      const level = /data-level="(\d)"/.exec(m[0]);
      if (level) days.push({ date: m[1], level: Number(level[1]) as ContributionDay["level"] });
    }
    if (days.length < 200) return null;
    days.sort((a, b) => a.date.localeCompare(b.date));
    return days;
  } catch {
    return null;
  }
}
