---
name: web-design-guidelines
description: Review UI code for Web Interface Guidelines compliance. Use when asked to "review my UI", "check accessibility", "audit design", "review UX", or "check my site against best practices".
metadata:
  author: vercel
  version: "1.0.0"
  argument-hint: <file-or-pattern>
---

# Web Interface Guidelines

Review files for compliance with Web Interface Guidelines.

## How It Works

1. Read the rules in [guidelines.md](guidelines.md) (a pinned copy; see below)
2. Read the specified files (or prompt user for files/pattern)
3. Check against all rules in the guidelines
4. Output findings in the terse `file:line` format

## Guidelines Source

Vendored from `vercel-labs/web-interface-guidelines` (`command.md`, fetched 2026-10-28) instead of
fetching it on every run. To refresh, re-download that file into `guidelines.md` after reading it.

If no files specified, ask the user which files to review.
