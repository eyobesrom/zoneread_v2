// Server-side only. The Anthropic key lives here and is never sent to the browser.
import { LANE, clean } from "./guardrails";
import { extractJSON } from "./scan-parse";
export { extractJSON };

export function buildScanPrompt(contract: string, state: string, age: string) {
  return `${LANE}

TASK: Read the NIL (name, image, and likeness) contract below for a family and produce a structured plain-English breakdown. Flag clauses by severity and explain what each clause means and why it matters — strictly as comprehension, never as advice, a recommendation, a negotiation tactic, or a legal opinion.

Athlete: age ${age}, state: ${state}.

General NIL framework (varies by state and association — flag uncertainty honestly): NIL deals generally must be disclosed, so confidentiality clauses toward schools/associations are red flags; prohibited categories commonly include alcohol, tobacco/vaping, gambling/fantasy sports, firearms, adult content, and controlled substances; school marks/uniforms/facilities usually require permission; coaches and school employees generally cannot act as paid middlemen; deals contingent on attending or committing to a specific school can be improper recruiting inducements; minors' contracts may be voidable and usually need a parent/guardian signature; some states bar high school NIL entirely (e.g., Texas UIL public schools).

Brand-deal mechanics (an athlete with a following signs the same clauses a creator does — read these whenever the deal is a social/endorsement/licensing deal, not just a collective payment). Explain what each does; never advise on it. Watch for: usage/licensing rights that outlast the campaign or the term (a license to keep running the athlete's content after the deal ends), and rights granted in perpetuity; paid amplification / whitelisting / allowlisting (the brand running ads behind the athlete's own handle or face, often without added pay); content ownership that transfers to the brand rather than licensing it, so the athlete cannot reuse their own footage; exclusivity scope — what category is locked, how wide it is, and how long it runs past the last post (a broad or long exclusivity window can quietly block other deals); missing kill fee (what the athlete keeps if the brand cancels after work has started); payment triggers tied to the brand's approval or posting rather than delivery, and long payment windows; morality / disparagement clauses that let the brand terminate on conduct; renewal or right-of-first-refusal that ties up future deals; and FTC disclosure obligations — whether the contract makes clear that required sponsorship disclosure is allowed and who is responsible, since a clause discouraging disclosure is a red flag. Do not state penalty amounts or specific day-counts as fact; describe the mechanism and flag what the document leaves open.

Respond with ONLY valid JSON. No markdown fences, no preamble, no text after. Be concise — every string under 25 words. Maximum 5 flags, 4 eligibility rows, 4 understand items. Also fill "comp" with the compensation as a NUMBER in cents (amount_cents) plus its structure — set confident:false and amount_cents:null if the contract does not state a clear figure, and never guess. Fill "deal_type" with the closest category. Also fill "disclosure" with the facts a school or association NIL disclosure form asks for, and fill "term" (initial length, whether it auto-renews, notice window) and "deliverables" (every concrete obligation with its cadence), pulled straight from the contract. Schema:
{"overall":{"call":"3-6 word read","summary":"1-2 short sentences"},"eligibility":[{"rule":"name","status":"concern|review|clear","note":"1 short sentence"}],"flags":[{"clause":"name + section #","severity":"major|review|watch","plain":"1 short sentence in plain English","why":"1 short sentence on why it matters for the family"}],"fair_value":"1 short sentence","understand":["1 short thing to make sure you understand"],"disclosure":{"counterparty":"company/collective paying, or 'not stated'","compensation":"amount and pay structure in plain terms","deliverables_summary":"1 short line: what the athlete must do","duration":"term length or start-end if stated","category":"product/brand category promoted","exclusivity":"short note on exclusivity scope, or 'none'"},"comp":{"amount_cents":75000,"structure":"flat|per_campaign|monthly|revenue_share|equity|advance|unclear","basis":"short e.g. per campaign","confident":true},"deal_type":"social|appearance|licensing|collective|camp|autograph|other","term":{"length_months":12,"auto_renews":true,"notice_days":180,"note":"1 short sentence"},"deliverables":[{"title":"short label","detail":"1 short sentence","cadence":"one-time|weekly|monthly|quarterly","quantity":6,"timing":"short e.g. by end of each month","source":"Section #","risk":"short note if it touches a prohibited category, else empty"}],"next":"1 short sentence on what to do next (talk to parent/guardian; for serious findings, take your Deal File to an independent attorney)"}

Contract:
${contract.slice(0, 6000)}`;
}


export async function runScan(contract: string, state: string, age: string) {
  const key = process.env.ANTHROPIC_API_KEY;
  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6";
  if (!key) {
    return { ok: false as const, error: "demo", message: "Live scanning is not configured yet. Add ANTHROPIC_API_KEY on the server to enable real scans." };
  }
  // A model call with no ceiling is a permanent spinner. For a product whose whole
  // promise is "we read the scary document for you," a silent hang is the worst first
  // impression there is. Abort at 45s and hand the client a clean, retryable error.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);
  let res: Response;
  try {
    res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 1200,
        messages: [{ role: "user", content: buildScanPrompt(contract, state, age) }],
      }),
      signal: controller.signal,
    });
  } catch (e: any) {
    if (e?.name === "AbortError") {
      return { ok: false as const, error: "timeout", message: "The read took too long. This can happen with very long contracts — try again, or trim to the sections you care about." };
    }
    return { ok: false as const, error: "network", message: "Couldn't reach the scan service. Check your connection and try again." };
  } finally {
    clearTimeout(timeout);
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    return { ok: false as const, error: "upstream", message: `Scan service error (${res.status}). ${detail.slice(0, 200)}` };
  }
  const data = await res.json();
  const raw = (data?.content || [])
    .filter((b: any) => b.type === "text")
    .map((b: any) => b.text)
    .join("\n")
    .replace(/```json|```/g, "")
    .trim();
  const parsed = extractJSON(raw);
  if (!parsed) return { ok: false as const, error: "parse", message: "The scan came back unreadable. Try again or trim the contract." };

  // Backstop: strip any advice-like language the model may have slipped in.
  if (parsed.overall?.summary) parsed.overall.summary = clean(parsed.overall.summary);
  if (Array.isArray(parsed.flags)) {
    parsed.flags = parsed.flags.map((f: any) => ({ ...f, plain: clean(f.plain), why: clean(f.why) }));
  }
  if (parsed.fair_value) parsed.fair_value = clean(parsed.fair_value);
  if (Array.isArray(parsed.understand)) parsed.understand = parsed.understand.map((u: any) => clean(u));
  if (parsed.disclosure && typeof parsed.disclosure === "object") {
    for (const k of Object.keys(parsed.disclosure)) parsed.disclosure[k] = clean(parsed.disclosure[k]);
  }
  if (parsed.term && parsed.term.note) parsed.term.note = clean(parsed.term.note);
  if (Array.isArray(parsed.deliverables)) parsed.deliverables = parsed.deliverables.map((d: any) => ({ ...d, detail: clean(d.detail) }));
  if (parsed.next) parsed.next = clean(parsed.next);

  return { ok: true as const, result: parsed };
}
