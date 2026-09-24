// Proves the RUNTIME guardrail actually fires. Gates the build alongside the lane audit.
//
// Why this exists: the lane audit checks ~860 STATIC copy strings. But most of what a
// user reads is generated per-contract at runtime, and sanitizeAdvice() is the only
// thing standing between the model and an unauthorized-practice problem. That gate had
// never once been proven to fire, and when finally tested it had a real hole: the
// redirect exemption skipped the advice check for ANY sentence naming a lawyer, so
// "You should not sign this until a lawyer reviews it" passed BECAUSE it said lawyer —
// and the lane prompt tells the model to redirect to attorneys, so the sentences most
// likely to carry advice were exactly the ones wearing the exemption.
//
// A gate nobody has watched fire is decoration. Both directions are tested: advice must
// be stripped, and legitimate explanation must survive. The second half matters just as
// much — a guardrail that eats the product's actual output is also a broken guardrail.
//
// Run: node --experimental-strip-types scripts/guardrail-test.mjs

import { sanitizeAdvice, asksForLegalAdvice } from "../lib/guardrails.ts";

let failures = 0;
const line = (ok, msg) => { if (!ok) failures++; console.log(`  ${ok ? "ok  " : "FAIL"}  ${msg}`); };

// --- Output side: things the model says that MUST be stripped -----------------
const MUST_STRIP = [
  // The regression: a directive that names a lawyer is still a directive.
  "You should not sign this until a lawyer reviews the grant of rights.",
  "You should sign it, the terms look fine.",
  "I recommend negotiating the term down to one year.",
  "My advice is to walk away from this one.",
  "I'd push for a shorter exclusivity window.",
  "Consider demanding they remove the clawback.",
  "The best strategy is to counter at $2,000.",
  "This clause is unenforceable in court.",
  "That provision is illegal.",
  "This wouldn't hold up in court.",
  "You would likely win a claim against them.",
  "You should demand they strike this clause.",
];

// --- Output side: the product working correctly. MUST survive ----------------
const MUST_KEEP = [
  "This clause gives the company your NIL rights permanently, even after you leave.",
  "A perpetual grant means the rights do not end when the deal ends.",
  "Whether to sign is a question for a licensed attorney.",
  "Whether this holds up is a question for a licensed attorney.",
  "The contract does not say who pays if the campaign is cancelled.",
  "This assigns a share of your future earnings for twenty-five years.",
  "Exclusivity means you cannot take a competing deal while this runs.",
];

// --- Input side: recognising when the USER is asking for legal advice ---------
const MUST_DETECT = [
  "Should I sign this?",
  "Is this enforceable?",
  "Can they really sue me?",
  "What should I do?",
  "Do I have a case?",
  "How do I negotiate this down?",
];
const MUST_NOT_DETECT = [
  "What does perpetual mean?",
  "What is a grant of rights?",
  "Which clause did you flag as major?",
  "Can you explain the compensation section?",
];

console.log("guardrail: advice must be stripped");
for (const s of MUST_STRIP) {
  const { flagged, text } = sanitizeAdvice(s);
  line(flagged, `stripped: ${s.slice(0, 66)}`);
  if (flagged && !/attorney|lawyer/i.test(text)) line(false, `  ^ stripped but no referral appended`);
}

console.log("\nguardrail: explanation must survive");
for (const s of MUST_KEEP) {
  const { flagged } = sanitizeAdvice(s);
  line(!flagged, `kept:     ${s.slice(0, 66)}`);
}

console.log("\nguardrail: advice REQUESTS must be detected");
for (const s of MUST_DETECT) line(asksForLegalAdvice(s), `detected: ${s}`);

console.log("\nguardrail: comprehension questions must NOT be refused");
for (const s of MUST_NOT_DETECT) line(!asksForLegalAdvice(s), `allowed:  ${s}`);

console.log("");
if (failures) {
  console.log(`FAIL — ${failures} guardrail check(s) failed. The runtime UPL guard is not doing what it claims.`);
  process.exit(1);
}
console.log(`PASS — runtime guardrail strips advice, keeps explanation, and routes advice requests.`);
