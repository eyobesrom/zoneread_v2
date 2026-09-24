/* ============================================================================
 BENCHMARK, "is this normal for someone like me?"
 ----------------------------------------------------------------------------
 The question families actually have. NIL Go answers a version of it for the
 schools; nothing answers it for the athlete. It's the one moat a competitor
 cannot copy without our scan volume.

 COLLECT NOW, DISPLAY LATER. These two decisions are independent and were
 conflated once already. Displaying a benchmark needs volume; *collecting* one
 does not, and every scan that runs without contributing is data destroyed
 permanently. The pipe goes in on day one even while the tap stays shut.

 WHAT WE STORE: shape, never identity. Sport, level, state, deal type, the
 compensation structure, term length, and which clause patterns appeared.

 WHAT WE NEVER STORE: athlete name, school, or counterparty name. Beyond the
 privacy promise, a database of "which brands write predatory contracts" keyed
 to named companies is a trade-libel exhibit with our name on it. The patterns
 are the product; the names are the liability.

 UPL / financial-advice line: we report the distribution of what comparable
 deals looked like. We never say a number is low, unfair, or that anyone should
 ask for more. Reporting market data is factual. Telling someone their deal is
 bad and to push back is advice, and it isn't ours to give.
 ========================================================================== */

/** Below this, a "benchmark" is noise wearing authority. Never display under it. */
export const MIN_SAMPLE = 12;

export type DealShape = {
  sport: string | null;
  level: "hs" | "college" | null;
  state: string | null;
  deal_type: string | null; // e.g. social, appearance, collective, licensing
  comp_structure: string | null; // flat | per_campaign | revenue_share | equity | advance
  comp_cents: number | null; // normalised to a per-campaign figure where possible
  term_months: number | null;
  clause_patterns: string[]; // the flags that fired, by key
};

/** Strip a scan down to the shape worth keeping. Identity never enters. */
export function toShape(input: {
  sport?: string | null;
  level?: string | null;
  state?: string | null;
  dealType?: string | null;
  compStructure?: string | null;
  compCents?: number | null;
  termMonths?: number | null;
  flags?: { clause?: string; severity?: string }[];
}): DealShape {
  const lvl = input.level === "hs" || input.level === "college" ? input.level : null;
  return {
    sport: clean(input.sport),
    level: lvl,
    state: normaliseState(input.state),
    deal_type: clean(input.dealType),
    comp_structure: clean(input.compStructure),
    comp_cents: Number.isFinite(input.compCents as number)
      ? Math.max(0, Math.round(input.compCents as number))
      : null,
    term_months: Number.isFinite(input.termMonths as number)
      ? Math.max(0, Math.round(input.termMonths as number))
      : null,
    clause_patterns: (input.flags ?? [])
      .map((f) =>
        (f.clause ?? "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^_|_$/g, "")
      )
      .filter(Boolean)
      .slice(0, 24),
  };
}
function clean(v: unknown): string | null {
  const s = String(v ?? "").trim();
  return s ? s.slice(0, 40) : null;
}

/* Never truncate a state name to make it look like a code: "texas".slice(0,2) is
 "TE", which is not a state and silently corrupts every cohort keyed on it. Accept
 a real two-letter code, or map a full name, or store nothing. A null cohort is
 honest; a wrong one poisons the benchmark quietly. */
const STATE_CODES = new Set([
  "AL",
  "AK",
  "AZ",
  "AR",
  "CA",
  "CO",
  "CT",
  "DE",
  "FL",
  "GA",
  "HI",
  "ID",
  "IL",
  "IN",
  "IA",
  "KS",
  "KY",
  "LA",
  "ME",
  "MD",
  "MA",
  "MI",
  "MN",
  "MS",
  "MO",
  "MT",
  "NE",
  "NV",
  "NH",
  "NJ",
  "NM",
  "NY",
  "NC",
  "ND",
  "OH",
  "OK",
  "OR",
  "PA",
  "RI",
  "SC",
  "SD",
  "TN",
  "TX",
  "UT",
  "VT",
  "VA",
  "WA",
  "WV",
  "WI",
  "WY",
  "DC",
]);
const STATE_NAMES: Record<string, string> = {
  alabama: "AL",
  alaska: "AK",
  arizona: "AZ",
  arkansas: "AR",
  california: "CA",
  colorado: "CO",
  connecticut: "CT",
  delaware: "DE",
  florida: "FL",
  georgia: "GA",
  hawaii: "HI",
  idaho: "ID",
  illinois: "IL",
  indiana: "IN",
  iowa: "IA",
  kansas: "KS",
  kentucky: "KY",
  louisiana: "LA",
  maine: "ME",
  maryland: "MD",
  massachusetts: "MA",
  michigan: "MI",
  minnesota: "MN",
  mississippi: "MS",
  missouri: "MO",
  montana: "MT",
  nebraska: "NE",
  nevada: "NV",
  "new hampshire": "NH",
  "new jersey": "NJ",
  "new mexico": "NM",
  "new york": "NY",
  "north carolina": "NC",
  "north dakota": "ND",
  ohio: "OH",
  oklahoma: "OK",
  oregon: "OR",
  pennsylvania: "PA",
  "rhode island": "RI",
  "south carolina": "SC",
  "south dakota": "SD",
  tennessee: "TN",
  texas: "TX",
  utah: "UT",
  vermont: "VT",
  virginia: "VA",
  washington: "WA",
  "west virginia": "WV",
  wisconsin: "WI",
  wyoming: "WY",
  "district of columbia": "DC",
};
export function normaliseState(v: unknown): string | null {
  const raw = String(v ?? "").trim();
  if (!raw) return null;
  const upper = raw.toUpperCase();
  if (upper.length === 2 && STATE_CODES.has(upper)) return upper;
  return STATE_NAMES[raw.toLowerCase()] ?? null;
}

export type Cohort = {
  sport?: string | null;
  level?: string | null;
  state?: string | null;
  deal_type?: string | null;
};

export type BenchmarkResult =
  | { status: "insufficient"; n: number; needed: number }
  | {
      status: "ok";
      n: number;
      cohort: string;
      p25: number;
      median: number;
      p75: number; // cents
      commonPatterns: { pattern: string; share: number }[];
    };

function pct(sorted: number[], p: number) {
  if (!sorted.length) return 0;
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i),
    hi = Math.ceil(i);
  return Math.round(lo === hi ? sorted[lo] : sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo));
}

/** Pure so it's testable without a database. */
export function summarise(rows: DealShape[], cohort: Cohort): BenchmarkResult {
  const match = rows.filter(
    (r) =>
      (!cohort.sport || r.sport === cohort.sport) &&
      (!cohort.level || r.level === cohort.level) &&
      (!cohort.state || r.state === cohort.state) &&
      (!cohort.deal_type || r.deal_type === cohort.deal_type)
  );
  const amounts = match
    .map((r) => r.comp_cents)
    .filter((n): n is number => typeof n === "number" && n > 0)
    .sort((a, b) => a - b);

  // Gate on the number of PRICED deals, not rows. Twenty rows with three prices
  // is a three-deal benchmark, and quoting a median off it would be a fiction.
  if (amounts.length < MIN_SAMPLE)
    return { status: "insufficient", n: amounts.length, needed: MIN_SAMPLE };

  const counts = new Map<string, number>();
  for (const r of match)
    for (const p of new Set(r.clause_patterns)) counts.set(p, (counts.get(p) ?? 0) + 1);
  const commonPatterns = [...counts.entries()]
    .map(([pattern, c]) => ({ pattern, share: c / match.length }))
    .filter((x) => x.share >= 0.2)
    .sort((a, b) => b.share - a.share)
    .slice(0, 6);

  const label =
    [
      cohort.sport,
      cohort.level === "hs" ? "high school" : cohort.level === "college" ? "college" : null,
      cohort.state,
    ]
      .filter(Boolean)
      .join(" \u00b7 ") || "all reported deals";

  return {
    status: "ok",
    n: amounts.length,
    cohort: label,
    p25: pct(amounts, 0.25),
    median: pct(amounts, 0.5),
    p75: pct(amounts, 0.75),
    commonPatterns,
  };
}
