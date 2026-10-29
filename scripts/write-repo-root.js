#!/usr/bin/env node
/**
 * Records this repo's path in electron/repo-root.json so the packaged app
 * uses the live repo (database, lesson files, CLAUDE.md, skills, scripts)
 * instead of the copy bundled at build time.
 */

const fs = require("fs");
const path = require("path");

const repoRoot = path.resolve(__dirname, "..");
const outPath = path.join(repoRoot, "electron", "repo-root.json");

fs.writeFileSync(outPath, JSON.stringify({ repoRoot }, null, 2) + "\n");

console.log(`Repo root recorded: ${repoRoot}`);
