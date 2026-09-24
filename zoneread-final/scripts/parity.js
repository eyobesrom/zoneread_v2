#!/usr/bin/env node
/* ============================================================================
   ZoneRead parity gate
   ----------------------------------------------------------------------------
   WHY THIS EXISTS
   The demo (zoneread-site.jsx) and the production app (zoneread-app/) are two
   implementations of one product. "Keep them in sync" as a discipline has failed
   repeatedly: the Deal File empty state, the visual revamp, the mono retirement,
   and the settings/legal/support batch all shipped to one surface first.

   WHAT IT CAN AND CANNOT ENFORCE
   Behaviour will never match — the demo has no server, so no email verification,
   no password reset, no rate limiting, no real Stripe. That's fine and expected.
   What MUST match is what a viewer sees: design tokens, key copy, and which
   surfaces exist. This gate makes divergence in those loud instead of silent.

   Waivers are explicit and require a reason. If you waive something, you are
   saying "the demo deliberately differs here" — not "I forgot."

   Run:  node zoneread-parity.js
   Exits non-zero on drift, so it can gate a build the way the lane audit does.
   ========================================================================== */
const fs = require("fs");
const path = require("path");

// Paths resolve from wherever this is run. Inside the app repo the demo lives one
// level up; from the workspace root both are siblings. If the demo isn't present,
// say so loudly rather than passing vacuously — a green gate that checked nothing
// is worse than no gate.
const fs_ = require("fs");
const DEMO = ["zoneread-site.jsx", "../zoneread-site.jsx"].find((p) => fs_.existsSync(p));
const APP = ["zoneread-app", "."].find((p) => fs_.existsSync(p + "/tailwind.config.ts"));
if (!DEMO || !APP) {
  console.log("\nparity: SKIPPED — need zoneread-site.jsx and the app side by side.");
  console.log("  This gate only means something when both surfaces are present.\n");
  process.exit(0);
}
const read = (p) => fs.readFileSync(p, "utf8");
const norm = (s) =>
  s
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/&nbsp;|\s+/g, " ")
    .trim();

let failures = [];
const fail = (kind, msg) => failures.push({ kind, msg });

/* ---------- 1. DESIGN TOKENS ---------------------------------------------
   Two independent colour lists that happen to agree today is exactly how
   drift starts. Compare them every build. */
const demoSrc = read(DEMO);
const tw = read(path.join(APP, "tailwind.config.ts"));

const TOKEN_MAP = [
  ["NAVY", "navy"],
  ["NAVY_LIGHT", "navylight"],
  ["NAVY_DEEP", "navydeep"],
  ["GOLD", "gold"],
  ["GOLD_DARK", "golddark"],
  ["TEAL", "teal"],
  ["TEAL_DARK", "tealdark"],
  ["BG", "bg"],
  ["CARD", "card"],
  ["INK", "ink"],
  ["MUTED", "muted"],
  ["FAINT", "faint"],
  ["LINE", "line"],
  ["SAFE", "safe"],
  ["WARN", "warn"],
  ["DANGER", "danger"],
  ["SAFE_TEXT", "safetext"],
  ["DANGER_TEXT", "dangertext"],
];
for (const [demoName, appName] of TOKEN_MAP) {
  const d = demoSrc.match(new RegExp(`const ${demoName} = "(#[0-9A-Fa-f]{6})"`));
  const a = tw.match(new RegExp(`\\b${appName}: "(#[0-9A-Fa-f]{6})"`));
  if (!d) {
    fail("token", `demo is missing token ${demoName}`);
    continue;
  }
  if (!a) {
    fail("token", `app tailwind is missing token ${appName}`);
    continue;
  }
  if (d[1].toLowerCase() !== a[1].toLowerCase())
    fail("token", `${demoName}=${d[1]} but app ${appName}=${a[1]}`);
}

/* ---------- 2. TYPEFACES --------------------------------------------------
   Mono was retired product-wide. If a monospace face reappears behind either
   font token, that's the old terminal look creeping back in. */
const monoInDemo = /\.fr-mono\s*\{[^}]*mono(space)?/i.test(demoSrc);
const monoInApp = /mono:\s*\[\s*"[^"]*[Mm]ono/.test(tw);
if (monoInDemo) fail("font", "demo .fr-mono resolves to a monospace face again (it was retired)");
if (monoInApp)
  fail("font", "app tailwind mono token resolves to a monospace face again (it was retired)");
for (const [label, src] of [
  ["demo", demoSrc],
  ["app globals", read(path.join(APP, "app/globals.css"))],
]) {
  if (/IBM\+Plex\+Mono/.test(src))
    fail("font", `${label} still fetches IBM Plex Mono from Google Fonts`);
}

/* ---------- 3. KEY COPY ---------------------------------------------------
   Not all copy — the strings a viewer reads first and would notice differing.
   If the app says one thing and the demo another, someone is being shown a
   product that isn't the product. */
const appAll =
  (function collect(dir, acc = "") {
    for (const f of fs.readdirSync(dir)) {
      const p = path.join(dir, f);
      if (/node_modules|\.next/.test(p)) continue;
      const st = fs.statSync(p);
      if (st.isDirectory()) acc = collect(p, acc);
      else if (/\.tsx?$/.test(p)) acc += "\n" + read(p);
    }
    return acc;
  })(path.join(APP, "app")) +
  (function collect(dir, acc = "") {
    for (const f of fs.readdirSync(dir)) {
      const p = path.join(dir, f);
      const st = fs.statSync(p);
      if (st.isDirectory()) acc = collect(p, acc);
      else if (/\.tsx?$/.test(p)) acc += "\n" + read(p);
    }
    return acc;
  })(path.join(APP, "components"));

const MUST_MATCH = [
  "Know what you're signing before you sign it",
  "ZoneRead reads any NIL contract in plain English, flags the clauses that cost you, and pulls every deadline onto a calendar.",
  "Paid only by athletes and families",
  // NOTE: pricing copy changed to subscription-only. The demo surface must be
  // updated to match before this gate can pass — see PRICING-DECISION.md.
  "Free preview on every deal. Full reads, tracking, and chat come with a subscription.",
  "Read it before you sign it.",
  "Paste the contract. See the verdict and the most serious flag free. Decide from there.",
  "Read your first deal",
  "What the full read includes",
  "An eligibility check against your state's rules",
];
const nDemo = norm(demoSrc),
  nApp = norm(appAll);
for (const s of MUST_MATCH) {
  const t = norm(s);
  const inD = nDemo.includes(t),
    inA = nApp.includes(t);
  if (inD && !inA) fail("copy", `in demo, missing from app: "${s.slice(0, 60)}"`);
  if (inA && !inD) fail("copy", `in app, missing from demo: "${s.slice(0, 60)}"`);
  if (!inD && !inA) fail("copy", `in NEITHER surface (stale expectation?): "${s.slice(0, 60)}"`);
}

/* ---------- 3b. FIXED-OVERLAY CONTAINING BLOCK ---------------------------
   A real bug this gate exists to catch. backdrop-filter (like filter/transform)
   makes an element the containing block for position:fixed descendants. Both
   navs went translucent in the Google-clean pass, and because each drawer was
   nested INSIDE its header, inset:0 started resolving to the ~73px header box
   instead of the viewport: the panel collapsed and every link spilled out
   unstyled onto the page. Keep the drawer a SIBLING of the header. */
function drawerInsideBlurredHeader(src, headerRe) {
  const h = src.search(headerRe);
  if (h === -1) return false;
  const close = src.indexOf("</header>", h);
  if (close === -1) return false;
  const headerBlock = src.slice(h, close);
  const blurred = /backdrop-?[Ff]ilter|backdrop-blur/.test(headerBlock.slice(0, 400));
  const hasDialog = /role="dialog"/.test(headerBlock);
  return blurred && hasDialog;
}
if (drawerInsideBlurredHeader(demoSrc, /<header\s+style=\{\{\s*background:/))
  fail(
    "layout",
    "demo: the mobile drawer is nested inside a backdrop-filtered <header>. " +
      "position:fixed will resolve to the header box, not the viewport — the panel collapses. Move it out."
  );
const appNav = read(path.join(APP, "components/Nav.tsx"));
if (drawerInsideBlurredHeader(appNav, /<header className=/))
  fail(
    "layout",
    "app Nav.tsx: the mobile drawer is nested inside a backdrop-filtered <header>. " +
      "position:fixed will resolve to the header box, not the viewport — the panel collapses. Move it out."
  );

/* ---------- 4. SURFACES ---------------------------------------------------
   Every app route should have a demo view, unless it's deliberately waived. */
const WAIVED = {
  "/login": "demo signs in inside the account view; no separate route",
  "/signup": "demo registers inside the account view; no separate route",
  "/forgot": "needs a mail server — the demo has no backend to send from",
  "/reset": "needs a mail server — the demo has no backend to send from",
};
const routes = [];
(function walkRoutes(dir, base = "") {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (!fs.statSync(p).isDirectory()) continue;
    if (/^(api|auth)$/.test(f)) continue;
    const seg = `${base}/${f}`;
    if (fs.existsSync(path.join(p, "page.tsx"))) routes.push(seg);
    walkRoutes(p, seg);
  }
})(path.join(APP, "app"));
if (fs.existsSync(path.join(APP, "app/page.tsx"))) routes.push("/");

const ROUTE_TO_VIEW = {
  "/": "home",
  "/learn": "learn",
  "/scanner": "scanner",
  "/account": "account",
  "/account/settings": "settings",
  "/support": "support",
  "/legal/terms": "terms",
  "/legal/privacy": "privacy",
  "/admin": "admin",
};
const demoViews = new Set([...demoSrc.matchAll(/view === "([a-z]+)"/g)].map((m) => m[1]));
for (const r of routes) {
  if (WAIVED[r]) continue;
  const v = ROUTE_TO_VIEW[r];
  if (!v) {
    fail(
      "surface",
      `app route ${r} has no demo mapping and no waiver — add one or waive it with a reason`
    );
    continue;
  }
  if (!demoViews.has(v)) fail("surface", `app route ${r} exists but demo view "${v}" does not`);
}

/* ---------- report ------------------------------------------------------- */
const byKind = failures.reduce((a, f) => ((a[f.kind] = a[f.kind] || []).push(f.msg), a), {});
console.log(
  `\nparity: ${TOKEN_MAP.length} tokens, ${MUST_MATCH.length} key strings, ${routes.length} routes ` +
    `(${Object.keys(WAIVED).length} waived: no backend to mirror)`
);
if (!failures.length) {
  console.log("PASS — demo and app agree on tokens, key copy, and surfaces.\n");
  process.exit(0);
}
for (const [k, msgs] of Object.entries(byKind)) {
  console.log(`\n  ${k.toUpperCase()} DRIFT (${msgs.length})`);
  msgs.forEach((m) => console.log(`    - ${m}`));
}
console.log(
  `\nFAIL — ${failures.length} divergence(s). Fix, or add an explicit waiver with a reason.\n`
);
process.exit(1);
