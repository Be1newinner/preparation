/**
 * Imports the DSA plan files (interviews/dsa/week-NN-*.md) into the plan tables:
 * each week's intro, each day's theme and focus note, and the week's problems.
 *
 * Problems already in the tracker (same week + slot) are left alone, so this never
 * overwrites progress; it only adds weeks that haven't started yet. Safe to re-run.
 *
 *   pnpm db:import-dsa-plan
 */
import "dotenv/config";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "@/lib/db.js";

const DIR = path.resolve(process.cwd(), "../interviews/dsa");
const files = readdirSync(DIR).filter((f) => /^week-\d+-.+\.md$/.test(f));

let weeks = 0;
let days = 0;
let added = 0;

for (const file of files) {
  const md = readFileSync(path.join(DIR, file), "utf8");
  const h1 = md.match(/^# Week (\d+) — (.+?)(?: \(\d+ Problems\))?\s*$/m);
  if (!h1) throw new Error(`${file}: no "# Week N — Title" heading`);
  const week = Number(h1[1]);

  // Intro: everything between the title and the first "---" or "## "
  const afterTitle = md.slice(md.indexOf(h1[0]) + h1[0].length);
  const intro = afterTitle.split(/^---\s*$|^## /m)[0].trim() || null;

  const existing = await prisma.dsaWeek.findUnique({ where: { week } });
  await prisma.dsaWeek.upsert({
    where: { week },
    // Keep the tracker's week title if the week already exists
    create: { week, title: h1[2].trim(), intro },
    update: { intro },
  });
  weeks += existing ? 0 : 1;

  for (const block of md.split(/^## /m).slice(1)) {
    const head = block.match(/^Day (\d+) — (.+)$/m);
    if (!head) continue;
    const day = Number(head[1]);
    const focus = block.match(/^> \*\*Day \d+ Focus:\*\*\s*(.+)$/m)?.[1].trim() ?? null;
    await prisma.dsaDay.upsert({
      where: { week_day: { week, day } },
      create: { week, day, title: head[2].trim(), focusMd: focus },
      update: { title: head[2].trim(), focusMd: focus },
    });
    days++;

    for (const line of block.split("\n")) {
      if (!line.startsWith("|")) continue;
      const c = line.split("|").slice(1, -1).map((s) => s.trim());
      if (!/^(\d+|W)$/.test(c[0] ?? "") || c.length < 5) continue;
      const [slot, lc, nameCell, level, pattern] = c;
      if (await prisma.dsaProblem.findUnique({ where: { week_slot: { week, slot } } })) continue;
      const link = nameCell.match(/^\[(.+?)\]\((.+?)\)\s*(.*)$/);
      await prisma.dsaProblem.create({
        data: {
          week,
          day,
          slot,
          lcNumber: /^\d+$/.test(lc) ? Number(lc) : null,
          title: link ? `${link[1]}${link[3] ? ` ${link[3]}` : ""}` : nameCell,
          url: link?.[2] ?? null,
          level: level.replace(/\*/g, ""),
          pattern,
        },
      });
      added++;
    }
  }
}

console.log(`DSA plan: ${files.length} week files, ${weeks} new weeks, ${days} days, ${added} new problems.`);
await prisma.$disconnect();
