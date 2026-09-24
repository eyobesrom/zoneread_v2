#!/usr/bin/env node
/**
 * Legal "Last updated" stamping.
 *
 * WHY NOT JUST USE THE BUILD DATE: on a legal document, "Last updated" means the TERMS
 * changed on that date. If it auto-bumped on every deploy, a CSS fix would announce that
 * your Terms changed — misleading to users, and useless to anyone checking whether they
 * need to re-read it.
 *
 * So the date is tied to the CONTENT of each legal page. This script hashes the source of
 * each document and compares it to the recorded hash:
 *   - default (build gate): if the content changed but the date wasn't stamped, FAIL loudly.
 *   - `--write`: stamp today's date for whichever documents actually changed.
 *
 * Net effect: nobody ever types a date, and the date is never wrong.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.resolve(__dirname, "..");
const RECORD = path.join(ROOT, "lib", "legal-updated.json");

const DOCS = {
  terms: path.join(ROOT, "app", "legal", "terms", "page.tsx"),
  privacy: path.join(ROOT, "app", "legal", "privacy", "page.tsx"),
};

// Hash only the human-readable copy, so formatting, import, or styling churn
// doesn't fake a change. Only words a reader actually sees count.
function contentHash(file) {
  const src = fs.readFileSync(file, "utf8");
  const text = src
    .replace(/import[\s\S]*?from\s+["'][^"']+["'];?/g, "")
    // The stamping mechanism itself must not count as a content change.
    .replace(/updated=\{[^}]*\}/g, "")
    .replace(/updated="[^"]*"/g, "")
    // Presentation is not copy. A restyle (className, style) must not read as a
    // policy change, or the "Last updated" date starts lying in the other
    // direction: claiming an update that never happened.
    .replace(/className=\{[^}]*\}/g, "")
    .replace(/className="[^"]*"/g, "")
    .replace(/style=\{\{[^}]*\}\}/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return crypto.createHash("sha256").update(text).digest("hex").slice(0, 16);
}

const write = process.argv.includes("--write");
const record = fs.existsSync(RECORD) ? JSON.parse(fs.readFileSync(RECORD, "utf8")) : {};
const today = new Date().toISOString().slice(0, 10);

let changed = [];
for (const [key, file] of Object.entries(DOCS)) {
  if (!fs.existsSync(file)) continue;
  const hash = contentHash(file);
  const prev = record[key];
  if (!prev || prev.hash !== hash) {
    changed.push(key);
    if (write) record[key] = { hash, date: today };
  }
}

if (write) {
  fs.writeFileSync(RECORD, JSON.stringify(record, null, 2) + "\n");
  console.log(
    changed.length
      ? `legal-stamp: updated ${changed.join(", ")} -> ${today}`
      : "legal-stamp: no legal copy changed; dates left as-is."
  );
  process.exit(0);
}

if (changed.length) {
  console.error(
    `\nlegal-stamp: FAIL — legal copy changed (${changed.join(", ")}) but the "Last updated" date was not stamped.\n` +
      `  Run:  npm run legal:stamp\n` +
      `  That records today's date for the documents that actually changed.\n`
  );
  process.exit(1);
}
console.log("legal-stamp: PASS — legal copy matches its recorded 'Last updated' dates.");
