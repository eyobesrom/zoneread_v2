// Proves the scan PARSE + TRANSFORM layer holds, without a live API key.
//
// runScan() calls the model, but everything after the call — extractJSON stripping
// fences and preamble, buildPreview withholding the right layers, toShape dropping
// identity — is pure and deterministic, and it's where silent schema drift bites. If a
// prompt change makes the model's shape and the code's expectations disagree, the app
// won't crash; it'll just quietly return an empty preview or a benchmark row with no
// price, and no gate would catch it. This does.
//
// It does NOT hit the network. A real end-to-end scan against a live key is still worth
// running once before trusting the prompt on a real contract — this is the floor, not
// the ceiling.
//
// Run: node --experimental-strip-types scripts/scan-contract-test.mjs

// Imports the real production modules directly. All three are dependency-free, so they
// resolve under node's native TS type-stripping with no bundler and no drift risk —
// the test exercises exactly the code that ships.
import { extractJSON } from "../lib/scan-parse.ts";
import { buildPreview } from "../lib/entitlements.ts";
import { toShape } from "../lib/benchmark.ts";

let failures = 0;
const check = (ok, msg) => { if (!ok) failures++; console.log(`  ${ok ? "ok  " : "FAIL"}  ${msg}`); };

// A realistic, well-formed model result for a poaching-style brand deal.
const GOOD = {
  overall: { call: "Broad rights, thin protections", summary: "The brand keeps wide content rights." },
  eligibility: [{ rule: "Disclosure", status: "review", note: "Confidentiality toward the school is a flag." }],
  flags: [
    { clause: "Usage Rights §3", severity: "major", plain: "Content runs 24 months past the campaign.", why: "Your face keeps selling after payment." },
    { clause: "Kill Fee §9", severity: "review", plain: "No kill fee on cancellation.", why: "You could work and keep nothing." },
  ],
  fair_value: "Payment is approval-gated.",
  understand: ["Whether the usage window is separately paid."],
  disclosure: { counterparty: "Apex Collective", compensation: "$1,200 per campaign", deliverables_summary: "4 posts", duration: "12 months", category: "apparel", exclusivity: "category, 12 months" },
  comp: { amount_cents: 120000, structure: "per_campaign", basis: "per campaign", confident: true },
  deal_type: "social",
  term: { length_months: 12, auto_renews: true, notice_days: 30, note: "Auto-renews." },
  deliverables: [{ title: "Posts", detail: "4 IG posts", cadence: "monthly", quantity: 4, timing: "monthly", source: "§2", risk: "" }],
  next: "Talk to a parent/guardian; take your Deal File to an independent attorney.",
};

// The model rarely returns clean JSON. These are the wrappers it actually adds.
const MESSY_WRAPPERS = [
  JSON.stringify(GOOD),
  "```json\n" + JSON.stringify(GOOD) + "\n```",
  "Here is the breakdown:\n\n" + JSON.stringify(GOOD),
  "```\n" + JSON.stringify(GOOD) + "\n```\n\nLet me know if you'd like more detail.",
];

console.log("scan: extractJSON survives the wrappers the model actually uses");
for (const raw of MESSY_WRAPPERS) {
  const parsed = extractJSON(raw);
  check(parsed && parsed.overall && Array.isArray(parsed.flags), `parsed: ${raw.slice(0, 34).replace(/\n/g, " ")}…`);
}

console.log("\nscan: the schema the prompt asks for maps cleanly through every consumer");
const parsed = extractJSON(JSON.stringify(GOOD));
const preview = buildPreview(parsed, "retail");
check(preview.locked === true, "preview is locked");
check(preview.counts.major === 1 && preview.counts.review === 1, "preview severity counts are right");
check(preview.topFlag && preview.topFlag.severity === "major", "preview surfaces the highest-severity flag");
check(preview.hidden.flags === 1, "preview withholds the remaining flags");

const shape = toShape({
  sport: "basketball", level: "college", state: "Texas",
  dealType: parsed.deal_type, compStructure: parsed.comp.structure,
  compCents: parsed.comp.confident ? parsed.comp.amount_cents : null,
  termMonths: parsed.term.length_months, flags: parsed.flags,
});
check(shape.comp_cents === 120000, "benchmark captures the priced amount");
check(shape.state === "TX", "benchmark normalises the state");
check(shape.clause_patterns.length === 2, "benchmark captures the clause patterns");
check(!JSON.stringify(shape).match(/apex|athlete name|school/i), "benchmark shape carries no identity");

console.log("\nscan: garbage in does not masquerade as a valid read");
check(extractJSON("the model refused to answer") == null, "prose-only output yields null, not a fake result");
check(extractJSON("") == null, "empty output yields null");

console.log("");
if (failures) {
  console.log(`FAIL — ${failures} scan-contract check(s) failed. The prompt and the code that consumes it have drifted apart.`);
  process.exit(1);
}
console.log("PASS — scan output parses, previews, and benchmarks exactly as the prompt promises.");
