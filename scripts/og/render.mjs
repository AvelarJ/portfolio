// Renders scripts/og/card.html to public/og-image.png with headless Chrome or Edge.
// Run: npm run og   (edit the stats in card.html first if they've changed)
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const browsers = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);
const browser = browsers.find((b) => existsSync(b));
if (!browser) throw new Error("No Chrome/Edge found; set CHROME_PATH.");

const card = pathToFileURL(fileURLToPath(new URL("./card.html", import.meta.url))).href;
const out = fileURLToPath(new URL("../../public/og-image.png", import.meta.url));
execFileSync(browser, [
  "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
  "--window-size=1200,630", "--virtual-time-budget=4000", `--screenshot=${out}`, card,
], { stdio: "inherit" });
console.log("wrote", out);
