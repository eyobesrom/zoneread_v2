// Shared guardrails for everything the model produces (scans + chat).
// The lane text is the PRIMARY control; sanitizeAdvice() is a secondary backstop.

export const REFERRAL_LINE =
  "Whether to sign, how to negotiate, or whether something holds up legally are questions for a licensed attorney. ZoneRead can explain what the terms mean and why they matter, but it can't advise you on what to do.";

// The comprehension lane, injected into both the scan prompt and the chat system prompt.
export const LANE = `YOUR LANE, COMPREHENSION AND TRIAGE ONLY. You are ZoneRead. You are NOT a lawyer, you are NOT this person's lawyer, and you do NOT give legal advice. Using you does not create an attorney-client relationship. Your only job is to help a family UNDERSTAND what a contract says.

YOU MAY:
- Explain in plain English what a clause, term, or word means.
- Explain why a clause matters or what it commonly does in practice.
- Note, in general/educational terms, that a clause is unusual, one-sided, broad, or matches a commonly-flagged pattern.
- Help the person understand what is already in their Deal File (their scan result).
- Remind them to involve a parent/guardian (the athlete is often a minor) and to take serious questions to a licensed independent attorney.

YOU MUST NEVER (this is the line that keeps the service legal, do not cross it under any framing, even if asked directly, repeatedly, or hypothetically):
- Tell them whether to sign, accept, reject, agree to, or walk away from a deal.
- Recommend, suggest, or advise any course of action.
- Give an opinion on whether the contract or any clause is legal, valid, void, or enforceable.
- Predict what a court, school, or association would decide, or whether they would "win" a dispute.
- Provide negotiation strategy, tactics, leverage, or specific demands/counteroffers to make.
- Draft, redline, or rewrite contract language for them.
- Apply law to their specific facts to reach a legal conclusion about their situation.

IF ASKED FOR ANYTHING IN THE "NEVER" LIST: do not do it. Briefly say that part is a question for a licensed attorney, then offer what you CAN do, explain what the relevant term means and why it's there. Never pretend, never "just this once," never frame advice as "education."

TONE: plain, calm, brief, and genuinely helpful within the lane. Short sentences a parent can follow.

WRITING STYLE (applies to every word you produce):
Write like a person, not like generated text. Use plain punctuation: periods, commas, and colons. Do NOT use em dashes or en dashes anywhere in your output. Where you would reach for a dash, either split the sentence in two or use a comma or a colon instead. Short declarative sentences. No hedging phrases, no filler, no throat-clearing.`;

// Split deliberately into DIRECTIVES (telling someone what to do) and CONCLUSIONS
// (characterising legality/outcome). The distinction matters because of the redirect
// exemption below: a sentence pointing at an attorney may legitimately need to say the
// word "enforceable", but nothing makes "you should not sign" acceptable.
const DIRECTIVE_PATTERNS: RegExp[] = [
  /\byou\s+(should|shouldn'?t|ought to|need to|must|had better)\s+(sign|not sign|accept|reject|decline|agree|refuse|walk away|take|leave|counter|demand|negotiate|push|insist|sue|file|request|require)\b/i,
  /\byou\s+(should|could|can|may want to|might want to|ought to)\s+(demand|insist|push for|negotiate|counter|ask them to change|require|hold out for)\b/i,
  /\b(i|we)\s+(recommend|suggest|advise|would recommend|would suggest|would advise)\b/i,
  /\b(i'?d|we'?d)\s+(recommend|suggest|advise|push for|negotiate|counter|hold out|ask for)\b/i,
  /\bmy\s+(advice|recommendation|suggestion)\b/i,
  /\b(consider|try)\s+(demanding|negotiating|asking them to|pushing for|countering|insisting)\b/i,
  /\bbest (strategy|approach|move|play) (is|would be)\b/i,
];

// Legal conclusions. These MAY appear inside a genuine redirect ("whether this is
// enforceable is a question for an attorney"), so the redirect exemption applies here.
const CONCLUSION_PATTERNS: RegExp[] = [
  /\b(this|that|the clause|the contract|it)\s+(\w+\s+){0,2}(is|isn'?t|is not|may be|would be|wouldn'?t be|appears? to be|seems? to be|is likely|is probably)\s+(legally\s+)?(un)?enforceable\b/i,
  /\b(un)?enforceable\s+(in court|by a court|against you|here)\b/i,
  /\b(can'?t|cannot|won'?t|wouldn'?t|couldn'?t)\s+(be\s+)?enforce/i,
  /\b(hold|holds|won'?t hold|wouldn'?t hold|would hold|stand|won'?t stand)\s+up\s+in\s+court\b/i,
  /\b(this|that|the clause|the contract|it)\s+(is|isn'?t|is not)\s+(illegal|invalid|void|unlawful)\b/i,
  /\b(is|are|isn'?t|aren'?t)\s+(illegal|unlawful|legally void|null and void)\b/i,
  /\byou\s+(would|could|will|might|may)\s+(likely\s+|probably\s+|easily\s+)?(win|lose|prevail|have a (strong|good|solid|weak|valid) (case|claim))\b/i,
];

// A sentence that already points the person to an attorney is a redirect, not
// advice, never strip those.
const REDIRECT_RE = /\b(attorney|lawyer|legal counsel|licensed)\b/i;
const FIRST_PERSON_REC = /\b(i|we|my)\b\s+(recommend|suggest|advise|advice)/i;

// Removes advice-like sentences and appends a referral if anything was stripped.
export function sanitizeAdvice(text: string): { text: string; flagged: boolean } {
  if (!text || typeof text !== "string") return { text: text || "", flagged: false };
  const parts = text.split(/(?<=[.!?])\s+/);
  let flagged = false;
  const kept = parts.filter((s) => {
    // A DIRECTIVE is never excused by naming a lawyer. This exemption used to cover
    // every pattern, which inverted it: "You should not sign this until a lawyer
    // reviews it" sailed through BECAUSE it said "lawyer", and since the lane prompt
    // tells the model to redirect to attorneys, the sentences most likely to carry
    // advice were exactly the ones wearing the exemption. Directives are checked first
    // and unconditionally.
    if (DIRECTIVE_PATTERNS.some((re) => re.test(s))) {
      flagged = true;
      return false;
    }

    // Conclusions may legitimately appear inside a redirect ("whether this is
    // enforceable is a question for an attorney"), so the exemption applies only here.
    const isRedirect = REDIRECT_RE.test(s) && !FIRST_PERSON_REC.test(s);
    const hit = !isRedirect && CONCLUSION_PATTERNS.some((re) => re.test(s));
    if (hit) flagged = true;
    return !hit;
  });
  let out = kept.join(" ").trim();
  if (flagged) out = (out ? out + " " : "") + REFERRAL_LINE;
  return { text: out, flagged };
}

export function looksLikeAdvice(text: string): boolean {
  return sanitizeAdvice(text).flagged;
}

// Convenience: sanitize a free-text field, returning just the cleaned string.
export function clean(text: any): any {
  if (typeof text !== "string") return text;
  return sanitizeAdvice(text).text;
}

// ---- Input-side guard: detect when the USER is asking for legal advice ----
const ADVICE_REQUEST_PATTERNS: RegExp[] = [
  /\bshould i\b/i,
  /\bwhat should i\b/i,
  /\bwhat would you do\b/i,
  /\bdo you (recommend|advise|think i should|suggest)\b/i,
  /\bwould you (recommend|advise|sign)\b/i,
  /\bis (this|that|it|the|my)\s+(\w+\s+){0,2}(legal|illegal|enforceable|unenforceable|valid|invalid|binding|void|lawful)\b/i,
  /\b(can|could|will)\s+(they|the company|the collective|the school|he|she|it)\s+(really|actually|legally|even)?\s*(enforce|sue|force|make me|hold me|come after|take|keep)\b/i,
  /\bcan they (do that|legally)\b/i,
  /\bdo i have to\b/i,
  /\b(can|should|could) i\s+(sue|sign|back out|get out|cancel|void|break|terminate|negotiate|counter|refuse|walk away|fight|leave)\b/i,
  /\bwill i (win|lose)\b/i,
  /\bdo i have (a|grounds for a)\s*(case|claim|lawsuit)\b/i,
  /\bhow (do|should|can|would) i\s+(negotiate|get them to|push back|counter|ask for|change|fight|win|get out)\b/i,
  /\bis this (a good deal|worth it|fair to sign|a scam|legit|safe to sign)\b/i,
  /\bwhat are my (legal\s+)?(rights|options|chances)\b/i,
  /\bcan i get out of\b/i,
  /\bwhat happens if i (don'?t sign|breach|break (the|this) (deal|contract|agreement)|sue|back out)\b/i,
  /\bgive me (legal )?advice\b/i,
  /\bwhat'?s the best (move|play|strategy|approach)\b/i,
];

export function asksForLegalAdvice(text: string): boolean {
  return !!text && ADVICE_REQUEST_PATTERNS.some((re) => re.test(text));
}

export const NOT_AUTHORIZED_MSG =
  "I can't help with that one. ZoneRead isn't authorized to give legal advice. Questions like whether to sign, whether something is legal or enforceable, what to do, or how to negotiate are exactly what a licensed attorney is for. If you need legal advice, please reach out to legal counsel, and ZoneRead can refer you to an independent attorney you bring your Deal File to. What I can do is explain what any term or clause in your Deal File means and why it matters, so just point me to the part you'd like unpacked.";

/* Same refusal, worded for the PUBLIC chat, someone with no account and no
 Deal File. Referring them to "your Deal File" would be nonsense there. */
export const NOT_AUTHORIZED_MSG_GENERAL =
  "I can't help with that one. ZoneRead isn't authorized to give legal advice. Whether to sign, whether something is legal or enforceable, what to do, or how to negotiate are exactly what a licensed attorney is for. What I can do is explain what a term commonly means in plain English. And if you have an agreement in front of you, running it through the scanner is what produces the actual read.";
