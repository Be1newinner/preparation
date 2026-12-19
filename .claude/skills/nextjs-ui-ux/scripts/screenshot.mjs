#!/usr/bin/env node
// Take review screenshots of a page at phone and desktop widths.
//
// Usage:
//   node scripts/screenshot.mjs <url-or-file> [out-dir]
//
// Examples:
//   node scripts/screenshot.mjs http://localhost:3000 shots
//   node scripts/screenshot.mjs ./out/index.html shots
//
// Writes, for each width (375, 768, 1440):
//   <out-dir>/<width>-first.png   the first screen, what a visitor sees before scrolling
//   <out-dir>/<width>-full.png    the whole page (and <width>-full-partN.png for long pages)
// plus <width>-dark-first.png with prefers-color-scheme: dark, and
// 375-reduced-full.png with prefers-reduced-motion: reduce.
//
// It also prints a section audit at 1440 px: each top-level section, its height,
// and whether it has a visual (an image, SVG, canvas, video or CSS background
// image, or a figure, role="img" or aria-hidden mock-up, of at least 120 x 120 px). Sections with only small icons or nothing are
// flagged, so a thin or text-only page shows up without reading the screenshots.
//
// Needs Playwright: `npm i -D playwright && npx playwright install chromium`.
// If you already have a Playwright, Chrome DevTools or browser MCP server, you can
// use it instead; take the same set of shots.

import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [target, outDir = "screenshots"] = process.argv.slice(2);
if (!target) {
  console.error("Usage: node scripts/screenshot.mjs <url-or-file> [out-dir]");
  process.exit(2);
}

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  console.error("Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium");
  process.exit(2);
}

const url = /^https?:\/\//.test(target) ? target : pathToFileURL(resolve(target)).href;
const widths = [
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];

await mkdir(outDir, { recursive: true });
const browser = await chromium.launch();

async function shoot(viewport, name, options = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, ...options });
  const page = await context.newPage();
  const messages = [];
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") messages.push(m.text()); });
  page.on("pageerror", (e) => messages.push(String(e)));
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts && document.fonts.ready);
  // Let entrance animations settle so the shot shows the resting state.
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${outDir}/${name}-first.png` });
  await page.screenshot({ path: `${outDir}/${name}-full.png`, fullPage: true });
  // Some headless builds repeat or cut very tall full-page captures. For long pages,
  // also save the page in parts so every section can be checked.
  const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  if (pageHeight > 6000) {
    const part = 4000;
    for (let y = 0, i = 1; y < pageHeight; y += part, i++) {
      await page.screenshot({
        path: `${outDir}/${name}-full-part${i}.png`,
        fullPage: true,
        clip: { x: 0, y, width: viewport.width, height: Math.min(part, pageHeight - y) },
      });
    }
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  const audit = options.audit ? await page.evaluate(auditSections) : null;
  await context.close();
  return { name, overflow, messages, audit };
}

// Runs in the page: list top-level sections and whether each has a real visual.
function auditSections() {
  const root = document.querySelector("main") || document.body;
  let sections = [...root.querySelectorAll(":scope > section, :scope > div > section, :scope > header, :scope > footer, :scope > [role=region]")];
  if (sections.length < 2) sections = [...root.children].filter((el) => el.getBoundingClientRect().height > 80);
  const big = (r) => r.width >= 120 && r.height >= 120;
  return sections.map((el) => {
    const label = (el.querySelector("h1,h2,h3")?.textContent || el.getAttribute("aria-label") || el.tagName).trim().replace(/\s+/g, " ").slice(0, 50);
    const media = [...el.querySelectorAll("img,picture,svg,canvas,video,iframe")];
    // HTML/CSS mock-ups (device frames, rebuilt screens) count when marked as a figure or picture.
    const mocks = [...el.querySelectorAll("figure,[role=img],[aria-hidden=true]")];
    let visual = [...media, ...mocks].some((m) => big(m.getBoundingClientRect()));
    if (!visual) {
      visual = [el, ...el.querySelectorAll("*")].some((n) => /url\(/.test(getComputedStyle(n).backgroundImage) && big(n.getBoundingClientRect()));
    }
    const icons = media.length;
    return { label, height: Math.round(el.getBoundingClientRect().height), visual, icons };
  });
}

const results = [];
for (const v of widths) results.push(await shoot(v, String(v.width), v.width === 1440 ? { audit: true } : {}));
results.push(await shoot(widths[0], "375-dark", { colorScheme: "dark" }));
results.push(await shoot(widths[2], "1440-dark", { colorScheme: "dark" }));
results.push(await shoot(widths[0], "375-reduced", { reducedMotion: "reduce" }));
await browser.close();

for (const r of results) {
  const notes = [];
  if (r.overflow) notes.push("HORIZONTAL OVERFLOW");
  if (r.messages.length) notes.push(`${r.messages.length} console error(s): ${r.messages.slice(0, 3).join(" | ")}`);
  console.log(`${r.name}: ${notes.length ? notes.join("; ") : "ok"}`);
}
const audit = results.find((r) => r.audit)?.audit || [];
if (audit.length) {
  const bare = audit.filter((a) => !a.visual);
  console.log(`\nSection audit at 1440 px: ${audit.length} sections, ${audit.length - bare.length} with a real visual`);
  for (const a of audit) console.log(`  ${a.visual ? "visual " : a.icons ? "icons  " : "TEXT   "} ${String(a.height).padStart(5)}px  ${a.label}`);
  if (bare.length > 2) console.log(`  -> ${bare.length} sections have no real visual. See references/visual-assets.md.`);
}
console.log(`Screenshots written to ${resolve(outDir)}`);
