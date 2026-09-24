#!/usr/bin/env node
/* ============================================================================
   ZoneRead — UPL lane audit for STATIC copy
   ----------------------------------------------------------------------------
   WHY THIS EXISTS
     sanitizeAdvice() only runs on AI output. Every word of hardcoded copy —
     marketing pages, the About NIL hub, hero annotations, button labels —
     bypasses the guardrail completely. This closes that hole by running the
     app's OWN advice-detection patterns against static copy, plus a stricter
     sweep for directives, enforceability claims, and legal conclusions.

   USAGE
     node zoneread-lane-audit.js <file-or-dir> [...]      # scan source files
     node zoneread-lane-audit.js --text /tmp/copy.txt     # scan rendered text

   Exit code 1 on any violation, so it can gate a build.

   THE LANE
     Allowed:  explains, shows, describes, asks, "worth asking about"
     Banned:   telling someone what to do, characterizing legality or
               enforceability, predicting outcomes, recommending a
               negotiating position.

   This is a code-hygiene tool, not legal counsel. It catches known phrasings;
   it cannot certify that any sentence is lawful. Have a licensed attorney
   review product language before launch.
   ========================================================================== */

const fs = require("fs");
const path = require("path");

/* ---- The app's own output-side patterns, mirrored here so the audit runs
        even when the guardrail module can't be imported (TS / JSX). ---- */
const ADVICE_PATTERNS = [
  /\b(you|athlete)\s+(should|ought to|need to|must)\s+(sign|not sign|refuse|reject|accept|negotiate|demand|walk away|sue|terminate)\b/i,
  /\b(un)?enforceable\s+(in court|by a court|against you|here)\b/i,
  /\b(can'?t|cannot|won'?t|wouldn'?t|couldn'?t)\s+(be\s+)?enforce/i,
  /\b(hold|holds|won'?t hold|wouldn'?t hold|would hold|stand|won'?t stand)\s+up\s+in\s+court\b/i,
  /\b(this|that|the clause|the contract|it)\s+(is|isn'?t|is not)\s+(illegal|invalid|void|unlawful)\b/i,
  /\b(is|are|isn'?t|aren'?t)\s+(illegal|unlawful|legally void|null and void)\b/i,
  /\byou\s+(would|could|will|might|may)\s+(likely\s+|probably\s+|easily\s+)?(win|lose|prevail|have a (strong|good|solid|weak|valid) (case|claim))\b/i,
  /\b(consider|try)\s+(demanding|negotiating|asking them to|pushing for|countering|insisting)\b/i,
  /\bbest (strategy|approach|move|play) (is|would be)\b/i,
  /\bi (recommend|advise|suggest you)\b/i,
];

const DIRECTIVE_PATTERNS = [
  [/\byou should\b/i, "directive: 'you should'"],
  [/\bwe recommend\b/i, "directive: 'we recommend'"],
  [/\bour advice\b/i, "directive: 'our advice'"],
  [/\byou must\b/i, "directive: 'you must'"],
  [/^\s*Don'?t\s+\w/m, "imperative 'Don't ...'"],
  [/\bis (illegal|unlawful|invalid|void)\b/i, "legal conclusion"],
  [/\b(breaks?|will break|can break) (your )?eligibility\b/i, "legal conclusion about eligibility"],
  [/\bis a recruiting inducement\b/i, "legal conclusion: inducement"],
  [/\b(un)?enforceable\b/i, "enforceability claim"],
  [/\bis not the contract\b/i, "claim about contract formation"],
  [/\bguarantee[sd]?\b/i, "guarantee language"],
  // ZoneRead never directs the reader's conduct — including telling them what to ask.
  // Questions are surfaced as questions the DOCUMENT leaves open, never as instructions.
  [/\bwhat to ask\b/i, "directive: telling the user what to ask"],
  [/\bknows? what to ask\b/i, "directive: telling the user what to ask"],
  [
    /\btells? (you|them|the athlete|the family) what to\b/i,
    "directive: telling the user what to do",
  ],
  [/\bask every one\b/i, "imperative: 'ask every one'"],
  [/\bmake sure you (ask|demand|insist)\b/i, "imperative to ask/demand"],
  [/\bquestions to ask\b/i, "directive framing: 'questions to ask'"],
];

/* Figures that go stale. Education copy must not assert them; it points at sources. */
const STALE_FIGURE_PATTERNS = [
  [/\$\s?[\d][\d,.]*/, "dollar figure in education copy"],
  [/\b\d+(?:\.\d+)?\s*(million|billion)\b/i, "large-number figure in education copy"],
  [/\b\d+\s+(business\s+)?days?\b/i, "deadline/day-count in education copy"],
  [/\b\d{1,3}\s?%/, "percentage in education copy"],
  [/\b(?:aged?\s+)?\d{2}\s+(or older|and older|or above)\b/i, "age threshold in education copy"],
];

/* Education regions must additionally survive the staleness sweep.

   NARROW EXEMPTION — lane-audit:case-start / lane-audit:case-end.
   The staleness rule exists because a threshold like "$600, within 5 business days"
   silently becomes wrong when a rule changes. A documented historical fact cannot:
   what Gervon Dexter signed in 2022 is fixed forever. So case-study regions are
   exempt from the STALENESS sweep only — they are still fully subject to the advice
   and directive patterns, which is where the real UPL risk lives.

   Do not use this marker to smuggle a live threshold into education copy. If the
   number describes the world as it is today rather than what happened to a named
   person on a named date, it does not belong in here. */
function stripCaseRegions(src) {
  return src.replace(/lane-audit:case-start[\s\S]*?lane-audit:case-end/g, "");
}

/* The case exemption is a trapdoor unless it's policed. Historical facts read as past
   events attached to a person and a date; live thresholds read as present-tense
   obligations. A figure sitting next to rule language is a live threshold wearing a
   case study's clothes, and it will go stale exactly like any other. Catch it. */
const LIVE_RULE_PATTERNS = [
  [/\bmust be (reported|disclosed|filed|submitted)\b/i, "present-tense reporting obligation"],
  [/\b(deals?|anything|payments?)\s+(over|above|exceeding)\s*\$/i, "live monetary threshold"],
  [/\bwithin\s+\d+\s+(business\s+)?days?\b/i, "live deadline window"],
  [/\b(is|are)\s+required\s+to\b/i, "present-tense requirement"],
  [/\bthreshold\s+(is|of)\b/i, "named live threshold"],
  [/\bcurrent(ly)?\s+(the\s+)?(limit|cap|rule|threshold)\b/i, "current-state rule claim"],
];
function extractCaseCopy(src) {
  const out = [];
  const re = /lane-audit:case-start([\s\S]*?)lane-audit:case-end/g;
  let m;
  while ((m = re.exec(src))) {
    for (const t of lexStrings(m[1])) out.push(t);
  }
  return out;
}
function extractEduCopy(src) {
  const out = [];
  const re = /lane-audit:edu-start([\s\S]*?)lane-audit:edu-end/g;
  let m;
  while ((m = re.exec(src))) {
    const region = stripComments(stripCaseRegions(m[1]));
    for (const t of lexStrings(region)) out.push(t);
  }
  return out;
}

/* Comments are prose, and prose is full of apostrophes. To a naive string lexer, the
   ' in "they can't go stale" is an OPENING QUOTE: it pairs with the next apostrophe
   anywhere downstream and swallows everything between — real copy included. That is
   not hypothetical; a comment in learn/page.tsx silently hid an entire const block
   from this audit while it reported PASS.

   Strip comments before lexing, but preserve any lane-audit markers inside them, since
   the region boundaries live in comments by design. */
/* A hand-written string lexer. The regex version was wrong three ways, and each fix
   revealed the next: (1) a {12,} minimum made short literals unmatchable, so the
   scanner paired their quotes with the NEXT string's and skipped everything after;
   (2) an apostrophe in a code comment ("they can't go stale") opened a phantom string
   that ate 400 chars including a whole const block; (3) template literals put it out
   of phase and one match swallowed 13,756 chars — the entire case library. Every time,
   the gate printed PASS while real copy sat outside the audit.

   The shared failure is that a regex cannot RESYNC: once out of phase it stays out of
   phase and quietly audits the gaps between strings. This walks the source instead,
   honours escapes, ends '...' and "..." at a newline (they cannot span lines in JS),
   recurses properly through ${...} interpolation so a template's closing backtick is
   never mistaken for an opening one, and on an unterminated quote skips that single
   character and carries on. An apostrophe in prose is then just a character. */
/* No piece of product copy is thousands of characters long. The longest legitimate
   literal in this codebase is the sample contract, at roughly 1,800. A "string" past
   this ceiling is always a phase error — the 13,756-char blob that hid the entire case
   library from this audit was one. Rejecting it and resyncing bounds the blast radius
   of any lexer bug I have not thought of: worst case the audit re-reads a few
   characters, instead of silently skipping thousands. */
const MAX_LITERAL = 2500;

function lexStrings(src) {
  const out = [];
  const n = src.length;

  function readString(start) {
    const q = src[start];
    let j = start + 1,
      buf = "";
    while (j < n) {
      const d = src[j];
      if (d === "\\") {
        buf += src[j + 1] ?? "";
        j += 2;
        continue;
      }
      if (d === q) return { end: j + 1, buf, ok: true };
      if (d === "\n" && q !== "`") break; // unterminated ' or "
      if (buf.length > MAX_LITERAL) break; // phase error: reject and resync
      if (q === "`" && d === "$" && src[j + 1] === "{") {
        // Skip the interpolated expression, tracking brace depth and any strings
        // inside it, so the template's real closing backtick stays the closer.
        let depth = 1,
          k = j + 2;
        while (k < n && depth > 0) {
          const e = src[k];
          if (e === "{") {
            depth++;
            k++;
            continue;
          }
          if (e === "}") {
            depth--;
            k++;
            continue;
          }
          if (e === '"' || e === "'" || e === "`") {
            const r = readString(k);
            if (r.ok) {
              if (r.buf.length >= 12) out.push(r.buf);
              k = r.end;
              continue;
            }
            k++;
            continue;
          }
          k++;
        }
        j = k;
        continue;
      }
      buf += d;
      j++;
    }
    return { end: start + 1, buf: "", ok: false };
  }

  let i = 0;
  while (i < n) {
    const c = src[i];
    if (c === '"' || c === "'" || c === "`") {
      const r = readString(i);
      if (r.ok) {
        if (r.buf.length >= 12) out.push(r.buf);
        i = r.end;
      } else i++; // resync: that quote was prose, not a delimiter
    } else i++;
  }
  return out;
}

function stripComments(src) {
  src = src.replace(/\/\*[\s\S]*?\*\//g, (c) => {
    const marks = c.match(/lane-audit:[a-z-]+/g);
    return marks ? marks.map((m) => `/*${m}*/`).join("\n") : " ";
  });
  src = src.replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1 "); // line comments; the guard spares https://
  return src;
}

/* Pull human-visible strings out of source: quoted literals + JSX text nodes. */
function extractCopy(src) {
  // Strip regions the guardrail itself owns; its text names banned phrasings by design.
  src = src.replace(/lane-audit:ignore-start[\s\S]*?lane-audit:ignore-end/g, "");
  src = stripComments(src);
  const out = [];
  /* Match EVERY quoted literal, then filter by length. Do not put a minimum length in
     the pattern itself: a short literal like sev: "major" then fails to match, the
     scanner pairs its quote with the NEXT string's opening quote, and every literal
     after it in the file is silently skipped. That put real copy — including advice —
     outside the audit entirely while the gate reported PASS. Filter after lexing. */
  for (const t of lexStrings(src)) out.push(t);
  let m;
  // JSX text nodes frequently wrap across lines. Collapse whitespace first, or a
  // multi-line sentence slips through the audit entirely.
  const flat = src.replace(/\s+/g, " ");
  const jsxRe = />([^<>{}]{12,}?)</g;
  while ((m = jsxRe.exec(flat))) out.push(m[1]);
  return (
    out
      .map((t) => t.replace(/\\n/g, " ").replace(/\s+/g, " ").trim())
      // drop things that are obviously code, not prose
      .filter((t) => /[a-z]{3}\s+[a-z]{3}/i.test(t))
      .filter((t) => !/^[\w.\-/#]+$/.test(t))
      .filter((t) => !/(https?:|rgba?\(|linear-gradient|px\b.*px\b|=>|function |import )/i.test(t))
  );
}

function walk(p, acc = []) {
  const st = fs.statSync(p);
  if (st.isDirectory()) {
    if (/node_modules|\.next|\.git/.test(p)) return acc;
    for (const f of fs.readdirSync(p)) walk(path.join(p, f), acc);
  } else if (/\.(tsx?|jsx?|md|html)$/.test(p) && !/lane-audit|guardrails|\.d\.ts/.test(p)) {
    // Legal pages (Terms, Privacy) are DELIBERATELY directive — "you must", "you agree"
    // is what a contract IS. They are counsel-reviewed instruments, not comprehension-lane
    // product copy, so the advice patterns don't apply. Everything else stays audited.
    if (/[\/]legal[\/]/.test(p)) return acc;
    acc.push(p);
  }
  return acc;
}

/* A phrase inside a disclaimer ("ZoneRead can't tell you what to ask") is the
   opposite of a violation. Only flag ASSERTIONS, not refusals. */
const NEGATORS =
  /\b(can'?t|cannot|never|won'?t|will not|doesn'?t|does not|do not|don'?t|is not|isn'?t|are not|aren'?t|no longer|rather than|instead of|not)\b/i;
function negatedBefore(text, index, window = 70) {
  return NEGATORS.test(text.slice(Math.max(0, index - window), index));
}
/* JSX escapes apostrophes as &apos;/&#39;; without decoding, "can&apos;t" reads as an assertion. */
function decodeEntities(t) {
  return t
    .replace(/[\u2018\u2019]/g, "'") // curly apostrophes: "can\u2019t" must read as a negator
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/&apos;|&#39;|&rsquo;|&lsquo;/g, "'")
    .replace(/&quot;|&ldquo;|&rdquo;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&mdash;/g, "—")
    .replace(/&nbsp;/g, " ");
}
function flags(re, text) {
  text = decodeEntities(text);
  const m = re.exec(text);
  if (!m) return false;
  return !negatedBefore(text, m.index);
}

const args = process.argv.slice(2);
if (!args.length) {
  console.error("usage: node zoneread-lane-audit.js <file|dir>... | --text <file>");
  process.exit(2);
}

let units = []; // { where, text }
if (args[0] === "--text") {
  fs.readFileSync(args[1], "utf8")
    .split("\n")
    .forEach((line, i) => units.push({ where: `${args[1]}:${i + 1}`, text: line }));
} else {
  for (const a of args)
    for (const f of walk(a)) {
      for (const t of extractCopy(fs.readFileSync(f, "utf8"))) units.push({ where: f, text: t });
    }
}

/* Staleness sweep over education regions only. */
let staleHits = 0;
if (args[0] !== "--text") {
  for (const a of args)
    for (const f of walk(a)) {
      const src = fs.readFileSync(f, "utf8");
      for (const t of extractEduCopy(src)) {
        STALE_FIGURE_PATTERNS.forEach(([re, label]) => {
          if (re.test(t)) {
            staleHits++;
            console.log(`  STALE   [${label}] ${f}\n          "${t.slice(0, 100)}"`);
          }
        });
      }
      /* Case regions may carry historical figures, but not live rules dressed as history.
       Without this, the exemption is simply a hole anyone can walk a threshold through. */
      for (const t of extractCaseCopy(src)) {
        LIVE_RULE_PATTERNS.forEach(([re, label]) => {
          if (re.test(t)) {
            staleHits++;
            console.log(
              `  STALE   [${label} inside a case region — case copy may state historical facts, not current rules] ${f}\n          "${t.slice(0, 100)}"`
            );
          }
        });
      }
    }
}

let violations = 0;
const seen = new Set();
for (const u of units) {
  ADVICE_PATTERNS.forEach((re, j) => {
    if (flags(new RegExp(re.source, re.flags), u.text)) {
      const k = u.where + u.text;
      if (!seen.has(k + j)) {
        seen.add(k + j);
        violations++;
        console.log(`  ADVICE  [p${j}] ${u.where}\n          "${u.text.slice(0, 100)}"`);
      }
    }
  });
  DIRECTIVE_PATTERNS.forEach(([re, label]) => {
    if (flags(new RegExp(re.source, re.flags), u.text)) {
      const k = u.where + u.text + label;
      if (!seen.has(k)) {
        seen.add(k);
        violations++;
        console.log(`  FLAG    [${label}] ${u.where}\n          "${u.text.slice(0, 100)}"`);
      }
    }
  });
}

console.log(`\nscanned ${units.length} copy strings`);
if (staleHits)
  console.log(
    `${staleHits} volatile figure(s) found in education copy — move them to the linked sources.`
  );
const total = violations + staleHits;
console.log(
  total === 0
    ? "PASS — static copy stays in the comprehension lane, and education copy carries no volatile figures."
    : `FAIL — ${total} item(s) need attention.`
);
process.exit(total ? 1 : 0);
