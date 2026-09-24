// Composable Situation Engine, Stage × Scenario × Representation × State × Age.
// Ported from the reference design. A situation is composed from independent
// dimensions and assembled into the scan prompt so every read is tailored to
// THIS deal, not a generic one. `detectFromContract` reads the contract text and
// infers the situation to pre-fill the form. Pure/isomorphic, safe on client too.

export const STATES = [
  "Alabama",
  "Alaska",
  "Arizona",
  "Arkansas",
  "California",
  "Colorado",
  "Connecticut",
  "Delaware",
  "Florida",
  "Georgia",
  "Hawaii",
  "Idaho",
  "Illinois",
  "Indiana",
  "Iowa",
  "Kansas",
  "Kentucky",
  "Louisiana",
  "Maine",
  "Maryland",
  "Massachusetts",
  "Michigan",
  "Minnesota",
  "Mississippi",
  "Missouri",
  "Montana",
  "Nebraska",
  "Nevada",
  "New Hampshire",
  "New Jersey",
  "New Mexico",
  "New York",
  "North Carolina",
  "North Dakota",
  "Ohio",
  "Oklahoma",
  "Oregon",
  "Pennsylvania",
  "Rhode Island",
  "South Carolina",
  "South Dakota",
  "Tennessee",
  "Texas",
  "Utah",
  "Vermont",
  "Virginia",
  "Washington",
  "West Virginia",
  "Wisconsin",
  "Wyoming",
  "District of Columbia",
  "Other / not sure",
];

export const STAGES: Record<
  string,
  { label: string; ages: string[]; defaultAge: string; minor: boolean; rules: string }
> = {
  hs_underclass: {
    label: "HS underclassman",
    ages: ["13", "14", "15", "16"],
    defaultAge: "15",
    minor: true,
    rules:
      "STAGE: High school underclassman (not yet a senior). In many states a non-senior cannot sign an NIL deal at all, and accepting money or product can forfeit eligibility, often a hard stop. Almost certainly a minor: the contract may be voidable and should require a parent/guardian signature.",
  },
  hs_senior: {
    label: "HS senior",
    ages: ["16", "17", "18"],
    defaultAge: "17",
    minor: true,
    rules:
      "STAGE: High school senior. Some states let a 17–18-year-old senior sign, but payment is often deferred until college enrollment, flag deals with no escrow or no plan if the athlete never enrolls. If under 18, treat as a minor: parent/guardian signature matters.",
  },
  college: {
    label: "College athlete",
    ages: ["17", "18", "19", "20", "21", "22", "23"],
    defaultAge: "19",
    minor: false,
    rules:
      "STAGE: College athlete (post-House settlement). The school itself can now be the counterparty via revenue share. Watch for clawbacks, buyouts, exclusivity, and broad assignment of NIL rights to the school or collective.",
  },
  portal: {
    label: "Transfer portal",
    ages: ["18", "19", "20", "21", "22", "23"],
    defaultAge: "20",
    minor: false,
    rules:
      "STAGE: Transfer-portal athlete. Watch clawback clauses that recover money on transfer, payment conditioned on continued enrollment at a specific school, and tampering / tortious-interference exposure from the new party.",
  },
  juco: {
    label: "Junior college",
    ages: ["17", "18", "19", "20"],
    defaultAge: "18",
    minor: false,
    rules:
      "STAGE: Junior-college athlete. NJCAA NIL rules differ from the NCAA, verify that association's posture; otherwise apply the national framework.",
  },
  pro_entry: {
    label: "Entering pro / draft",
    ages: ["18", "19", "20", "21", "22"],
    defaultAge: "21",
    minor: false,
    rules:
      "STAGE: Entering the pros / draft. Agent conduct is regulated by the relevant players' association (e.g., NFLPA/NBPA): a different regime. ZoneRead is comprehension only here; strongly route to a certified agent and an attorney.",
  },
};

export const SCENARIOS: Record<string, { label: string; rules: string }> = {
  first_offer: {
    label: "First offer / recruited",
    rules:
      "SCENARIO: First NIL offer or being recruited. The athlete is new to this; explain plainly and emphasize what to make sure they understand before signing.",
  },
  brand_deal: {
    label: "Brand / endorsement deal",
    rules:
      "SCENARIO: Brand or endorsement deal \u2014 the athlete is paid to promote a product or company. Watch category exclusivity (locking up more than the brand actually uses), broad or perpetual NIL usage rights, morals/termination clauses, approval- or milestone-gated payment, and deliverables that grow beyond what the pay reflects.",
  },
  content: {
    label: "Social / content deal",
    rules:
      "SCENARIO: Social or content deal \u2014 payment for posts, videos, or content. Watch how long the brand can reuse content and where, exclusivity that blocks other deals, per-post vs. flat pay, required FTC disclosures, and content-approval bottlenecks that can withhold payment.",
  },
  renewal: {
    label: "Renewal / re-signing",
    rules:
      "SCENARIO: Renewal or re-signing. Scrutinize auto-renewal traps, notice windows, and whether pay escalates or stays flat while obligations grow.",
  },
  poached: {
    label: "Being recruited away",
    rules:
      "SCENARIO: Being recruited away / poached. Watch recruiting inducements \u2014 any payment contingent on attending or committing to a specific school is a serious violation.",
  },
  advance: {
    label: "Cash advance / financing",
    rules:
      "SCENARIO: Cash advance or financing against future NIL or earnings \u2014 money now in exchange for a share of future income or repayment later. Among the highest-risk structures: watch personal-liability repayment, the true effective cost, assignment of future earnings, clawbacks, and what happens if the future deals never materialize. Strongly route to an attorney.",
  },
  multiparty: {
    label: "Complex / multi-party",
    rules:
      "SCENARIO: Complex multi-party deal (collective + brand + agent layered). Watch double-commission structures, cash advances disguised as pay, personal-liability repayment, and forced arbitration in a distant venue.",
  },
  revshare: {
    label: "School revenue-share",
    rules:
      "SCENARIO: School revenue-share (post-House). The school is the counterparty. Examine pool/cap mechanics, clawback on transfer, buyouts, and how much NIL control the athlete signs away.",
  },
};

export const REPRESENTATION: Record<string, { label: string; rules: string }> = {
  none: {
    label: "No agent or attorney",
    rules:
      "REPRESENTATION: Unrepresented, the athlete is the only set of eyes on this. Be especially thorough and flag clearly when a deal warrants independent counsel.",
  },
  agent: {
    label: "Has an agent",
    rules:
      "REPRESENTATION: Has an agent. ZoneRead is the comprehension layer UNDERNEATH the agent, never frame as replacing them. Help the athlete understand the deal well enough to know if the agent is earning their cut, and note any clause where the agent's interests could diverge (commission, exclusivity).",
  },
  attorney: {
    label: "Has an attorney",
    rules:
      "REPRESENTATION: Has an attorney. Position as comprehension and triage that complements counsel; defer legal conclusions to the attorney.",
  },
  both: {
    label: "Has an agent + attorney",
    rules:
      "REPRESENTATION: Has both an agent and an attorney. Comprehension only; surface what's worth reviewing with their own team.",
  },
};

const NATIONAL_RULES =
  "The House v. NCAA settlement now lets schools pay athletes directly (revenue share), with sizable third-party NIL deals routed through a clearinghouse and screened for fair-market value and a valid business purpose. NIL income is taxable. Generally prohibited endorsement categories include alcohol, tobacco/vaping, gambling and daily-fantasy, firearms, adult content, and controlled substances/CBD. Deals are disclosable, secrecy toward a school or association is a red flag. Pay-for-play and deals contingent on enrolling or committing to a specific school are recruiting inducements.";

const STATE_RULES: Record<string, string> = {
  Texas:
    "High school (UIL / HB 126): a senior 17+ may sign, but payment is generally deferred until college enrollment; non-seniors generally cannot sign and accepting pay can forfeit eligibility. No school marks, uniforms, or facilities without permission. Coaches and school staff cannot be paid middlemen.",
  California:
    "High school (CIF): high schoolers may earn NIL, but cannot use school/team marks, uniforms, or logos, and booster/recruiting-inducement deals are barred.",
  Florida:
    "High school (FHSAA): high school NIL is permitted with limits, no school IP, no prohibited categories, no recruiting inducements.",
  Georgia:
    "High school (GHSA): high school NIL is permitted with restrictions on school marks and prohibited categories, and recruiting inducements are barred.",
};

/** Compose the independent situation dimensions into a tailored context block. */
export function buildContext(
  stageKey: string,
  scenKey: string,
  repKey: string,
  state: string,
  age: string
): string {
  const stage = STAGES[stageKey],
    scen = SCENARIOS[scenKey],
    rep = REPRESENTATION[repKey];
  const verified = STATE_RULES[state];
  const stateBlock = verified
    ? `STATE, ${state}: ${verified}`
    : `STATE, ${state}: No verified state-specific high-school NIL rule on file. Apply the national framework, treat high-school NIL as restricted until confirmed, and tell the athlete to verify with their state athletic association and an attorney.`;
  return [
    `Athlete age ${age}, state ${state}.`,
    stage?.rules,
    scen?.rules,
    rep?.rules,
    `NATIONAL FRAMEWORK: ${NATIONAL_RULES}`,
    stateBlock,
    "Tailor every flag, question, deliverable, and fix to THIS specific situation.",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export type Detected = {
  state?: string;
  stage?: string;
  scenario?: string;
  rep?: string;
  age?: string;
  found: string[];
};

/** Read contract text and infer the athlete's situation to pre-fill the form. Heuristic, no model call. */
export function detectFromContract(text: string): Detected {
  const raw = text || "";
  const t = raw.toLowerCase();
  const out: Detected = { found: [] };

  // STATE, prefer the governing-law clause, else any explicit state mention
  let st: string | null = null;
  const gov = raw.match(
    /laws? of (?:the )?(?:State|Commonwealth) of ([A-Za-z][A-Za-z .]+?)\s*[.,;)\n]/i
  );
  if (gov) {
    const cand = gov[1].trim().toLowerCase();
    st = STATES.find((s) => s.toLowerCase() === cand) || null;
    if (st) out.found.push("State \u2192 " + st + " (governing law)");
  }
  if (!st) {
    for (const s of STATES) {
      if (s === "Other / not sure") continue;
      const re = new RegExp("\\b" + s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i");
      if (re.test(raw)) {
        st = s;
        out.found.push("State \u2192 " + s);
        break;
      }
    }
  }
  if (st) out.state = st;

  // STAGE
  let stage: string | null = null;
  if (/\btransfer portal\b|\bentered the portal\b/.test(t)) stage = "portal";
  else if (/\bjunior college\b|\bjuco\b|\bnjcaa\b/.test(t)) stage = "juco";
  else if (
    /\b(nfl|nba|wnba|professional athlete|the draft|rookie (?:deal|contract)|players association|nflpa|nbpa)\b/.test(
      t
    )
  )
    stage = "pro_entry";
  else if (/\b(university|college|ncaa|revenue[ -]share|house settlement)\b/.test(t))
    stage = "college";
  else if (/\bsenior\b/.test(t) && /\bhigh school\b/.test(t)) stage = "hs_senior";
  else if (/\b(freshman|sophomore|underclass)\b/.test(t)) stage = "hs_underclass";
  else if (/\bhigh school\b/.test(t)) stage = "hs_senior";
  if (stage) {
    out.stage = stage;
    out.found.push("Stage \u2192 " + STAGES[stage].label);
  }

  // SCENARIO
  let scen: string | null = null;
  if (
    /\b(cash advance|advance against|advance on|recoup|repay(?:ment|able)?|financing)\b/.test(t) ||
    (/\badvance\b/.test(t) && /\b(future|earnings|income|principal|against)\b/.test(t))
  )
    scen = "advance";
  else if (/\b(revenue[ -]share|house settlement|rev[ -]share)\b/.test(t)) scen = "revshare";
  else if (/\b(instagram|tiktok|social media|per post|posts? per|content deliverab)\b/.test(t))
    scen = "content";
  else if (
    /\b(endorsement|sponsorship|sponsor|brand ambassador|ambassador|marketing agreement|promot(?:e|ion|ional)|campaign)\b/.test(
      t
    )
  )
    scen = "brand_deal";
  else if (/\brenew(?:s|al|ed|ing)?\b|\bre-?sign(?:s|ed|ing)?\b|\bautomatically renew/.test(t))
    scen = "renewal";
  else if (
    /\b(commit|committing|enroll|attend)\b/.test(t) &&
    /\b(collective|school|university|program)\b/.test(t)
  )
    scen = "poached";
  else {
    const parties = (t.match(/\b(collective|brand|agency|sponsor|platform|partner brand)\b/g) || [])
      .length;
    if (parties >= 2) scen = "multiparty";
  }
  if (scen) {
    out.scenario = scen;
    out.found.push("Scenario \u2192 " + SCENARIOS[scen].label);
  }

  // REPRESENTATION
  let rep: string | null = null;
  if (/\b(athlete'?s? attorney|counsel for (?:the )?athlete|my attorney)\b/.test(t))
    rep = "attorney";
  else if (/\b(representation (?:and marketing )?fee|athlete'?s? agent|agent of record)\b/.test(t))
    rep = "agent";
  if (rep) {
    out.rep = rep;
    out.found.push("Representation \u2192 " + REPRESENTATION[rep].label);
  }

  // AGE
  const am = raw.match(/\b(1[0-9]|2[0-5])\s*(?:years?\s*(?:old|of age))\b/i);
  if (am) {
    out.age = am[1];
    out.found.push("Age \u2192 " + am[1]);
  }

  return out;
}
