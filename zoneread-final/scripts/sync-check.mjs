// The lane audit runs from scripts/lane-audit.js inside the app, but the canonical
// copy lives at repo root as zoneread-lane-audit.js and the two MUST stay identical —
// a fix applied to one and not the other means a UPL hole reopens on one surface while
// the gate reports green on the other. That exact class of bug cost a full session.
// This makes the invariant enforce itself instead of relying on someone remembering to
// copy the file. Skips loudly (exit 0) if the root copy isn't present, e.g. inside the
// shipped zip, where only the app-local copy travels.
import { readFileSync, existsSync } from "node:fs";

const local = "scripts/lane-audit.js";
const roots = ["../zoneread-lane-audit.js", "zoneread-lane-audit.js"];
const root = roots.find((p) => existsSync(p));

if (!root) {
  console.log("sync-check: SKIPPED — canonical zoneread-lane-audit.js not alongside (expected inside the shipped app zip).");
  process.exit(0);
}
const a = readFileSync(local, "utf8");
const b = readFileSync(root, "utf8");
if (a !== b) {
  console.log(`FAIL — ${local} and ${root} have drifted. A lane-audit fix was applied to one but not the other; copy the canonical file so both surfaces enforce the same rules.`);
  process.exit(1);
}
console.log("sync-check: PASS — app lane audit is byte-identical to the canonical copy.");
