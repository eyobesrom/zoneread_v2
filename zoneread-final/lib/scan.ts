import { buildContext } from "./situation";
// Server-side only. The Anthropic key lives here and is never sent to the browser.
import { LANE, clean } from "./guardrails";
import { extractJSON } from "./scan-parse";
export { extractJSON };

export function buildScanPrompt(
  contract: string,
  state: string,
  age: string,
  situation?: { stage?: string; scenario?: string; rep?: string }
) {
  return `${LANE}

TASK: Read the NIL (name, image, and likeness) contract below for a family and produce a structured plain-English breakdown. Flag clauses by severity and explain what each clause means and why it matters, strictly as comprehension, never as advice, a recommendation, a negotiation tactic, or a legal opinion.

${buildContext(situation?.stage || "hs_senior", situation?.scenario || "first_offer", situation?.rep || "none", state, age)}

Brand-deal mechanics (an athlete with a following signs the same clauses a creator does, read these whenever the deal is a social/endorsement/licensing deal, not just a collective payment). Explain what each does; never advise on it. Watch for: usage/licensing rights that outlast the campaign or the term (a license to keep running the athlete's content after the deal ends), and rights granted in perpetuity; paid amplification / whitelisting / allowlisting (the brand running ads behind the athlete's own handle or face, often without added pay); content ownership that transfers to the brand rather than licensing it, so the athlete cannot reuse their own footage; exclusivity scope: what category is locked, how wide it is, and how long it runs past the last post (a broad or long exclusivity window can quietly block other deals); missing kill fee (what the athlete keeps if the brand cancels after work has started); payment triggers tied to the brand's approval or posting rather than delivery, and long payment windows; morality / disparagement clauses that let the brand terminate on conduct; renewal or right-of-first-refusal that ties up future deals; and FTC disclosure obligations, whether the contract makes clear that required sponsorship disclosure is allowed and who is responsible, since a clause discouraging disclosure is a red flag. Do not state penalty amounts or specific day-counts as fact; describe the mechanism and flag what the document leaves open.

Respond with ONLY valid JSON. No markdown fences, no preamble, no text after. Be concise: every string under 25 words. Maximum 5 flags, 4 eligibility rows, 4 understand items. Also fill "comp" with the compensation as a NUMBER in cents (amount_cents) plus its structure, set confident:false and amount_cents:null if the contract does not state a clear figure, and never guess. Fill "deal_type" with the closest category. Also fill "disclosure" with the facts a school or association NIL disclosure form asks for, and fill "term" (initial length, whether it auto-renews, notice window) and "deliverables" (every concrete obligation with its cadence), pulled straight from the contract. Also fill "detected" by extracting, strictly from the contract text: the ATHLETE'S OWN age as a number (athlete_age), never an age requirement to sign, a company's years in business, a term length, or any other number; if the athlete's own age is not clearly stated, set athlete_age:null and athlete_age_confidence:"low". Set athlete_state to the athlete's home/residence state if the contract states it (else null), and governing_law_state to the state whose law governs the agreement (else null), these are frequently different (governing law is often the company's state, not the athlete's); never conflate them, and use state_confidence:"low" if unsure. Schema:
{"overall":{"call":"3-6 word read","summary":"1-2 short sentences"},"eligibility":[{"rule":"name","status":"concern|review|clear","note":"1 short sentence"}],"flags":[{"clause":"name + section #","severity":"major|review|watch","plain":"1 short sentence in plain English","why":"1 short sentence on why it matters for the family"}],"fair_value":"1 short sentence","understand":["1 short thing to make sure you understand"],"disclosure":{"counterparty":"company/collective paying, or 'not stated'","compensation":"amount and pay structure in plain terms","deliverables_summary":"1 short line: what the athlete must do","duration":"term length or start-end if stated","category":"product/brand category promoted","exclusivity":"short note on exclusivity scope, or 'none'"},"comp":{"amount_cents":75000,"structure":"flat|per_campaign|monthly|revenue_share|equity|advance|unclear","basis":"short e.g. per campaign","confident":true},"deal_type":"social|appearance|licensing|collective|camp|autograph|other","term":{"length_months":12,"auto_renews":true,"notice_days":180,"note":"1 short sentence"},"deliverables":[{"title":"short label","detail":"1 short sentence","cadence":"one-time|weekly|monthly|quarterly","quantity":6,"timing":"short e.g. by end of each month","source":"Section #","risk":"short note if it touches a prohibited category, else empty"}],"detected":{"athlete_age":17,"athlete_age_confidence":"high","athlete_age_source":"short quote from the contract","athlete_state":"Texas","governing_law_state":"Delaware","state_confidence":"high"}}

Contract:
${contract.slice(0, 6000)}`;
}

type ScanFile = { media_type: string; data: string };

/** Build the message content. With a file, send it to the model's vision as a
 * document (PDF) or image block, followed by the scan instructions. Phone photos
 * and scanned PDFs read far better this way than any client-side OCR would. */
function buildScanContent(
  contract: string,
  state: string,
  age: string,
  file?: ScanFile | null,
  situation?: { stage?: string; scenario?: string; rep?: string }
): any {
  const usingFile = !!(file && file.data && file.media_type);
  const text = buildScanPrompt(
    usingFile
      ? "The athlete's NIL contract is attached as a document or image. Read the ENTIRE attached contract carefully, including fine print and any capitalized sections, and analyze it per the schema above."
      : contract,
    state,
    age,
    situation
  );
  if (!usingFile) return text;
  const block =
    file!.media_type === "application/pdf"
      ? {
          type: "document",
          source: { type: "base64", media_type: file!.media_type, data: file!.data },
        }
      : {
          type: "image",
          source: { type: "base64", media_type: file!.media_type, data: file!.data },
        };
  return [block, { type: "text", text }];
}

/**
 * Deterministic next-step routing. This used to be a free-text field the model wrote,
 * which made it the single most directive-shaped surface in the output, and the regex
 * backstop only catches "you should <verb>" constructions, not bare imperatives like
 * "Ask them to add an end date." Since the field only ever needs to route to two places
 * (a guardian, or an independent attorney), the CODE picks the line instead of the model.
 * No generation means no drift.
 */
export function nextStep(parsed: any, age: string): string {
  const isMinor = age === "15" || age === "16" || age === "17";
  const hasMajor =
    Array.isArray(parsed?.flags) &&
    parsed.flags.some((f: any) => String(f?.severity || "").toLowerCase() === "major");

  if (isMinor && hasMajor) {
    return "The athlete is a minor, so a parent or guardian should be part of this. With items flagged at the most serious level, many athletes take their Deal File to an independent attorney before signing.";
  }
  if (isMinor) {
    return "The athlete is a minor, so a parent or guardian should be part of this before anyone signs.";
  }
  if (hasMajor) {
    return "Items here were flagged at the most serious level. Many athletes take their Deal File to an independent attorney before signing.";
  }
  return "Anything in this read you want unpacked, the chat can explain what it means. Whether to sign, and whether to bring in an attorney, is your call.";
}

export async function runScan(
  contract: string,
  state: string,
  age: string,
  file?: ScanFile | null,
  situation?: { stage?: string; scenario?: string; rep?: string }
) {
  const key = process.env.ANTHROPIC_API_KEY;
  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6";
  if (!key) {
    return {
      ok: false as const,
      error: "demo",
      message:
        "Live scanning is not configured yet. Add ANTHROPIC_API_KEY on the server to enable real scans.",
    };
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
        max_tokens: 2600,
        messages: [
          { role: "user", content: buildScanContent(contract, state, age, file, situation) },
        ],
      }),
      signal: controller.signal,
    });
  } catch (e: any) {
    if (e?.name === "AbortError") {
      return {
        ok: false as const,
        error: "timeout",
        message:
          "The read took too long. This can happen with very long contracts, try again, or trim to the sections you care about.",
      };
    }
    return {
      ok: false as const,
      error: "network",
      message: "Couldn't reach the scan service. Check your connection and try again.",
    };
  } finally {
    clearTimeout(timeout);
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    return {
      ok: false as const,
      error: "upstream",
      message: `Scan service error (${res.status}). ${detail.slice(0, 200)}`,
    };
  }
  const data = await res.json();
  const raw = (data?.content || [])
    .filter((b: any) => b.type === "text")
    .map((b: any) => b.text)
    .join("\n")
    .replace(/```json|```/g, "")
    .trim();
  const parsed = extractJSON(raw);
  if (!parsed)
    return {
      ok: false as const,
      error: "parse",
      message: "The scan came back unreadable. Try again or trim the contract.",
    };

  // Backstop: strip any advice-like language the model may have slipped in.
  if (parsed.overall?.summary) parsed.overall.summary = clean(parsed.overall.summary);
  if (Array.isArray(parsed.flags)) {
    parsed.flags = parsed.flags.map((f: any) => ({
      ...f,
      plain: clean(f.plain),
      why: clean(f.why),
    }));
  }
  if (parsed.fair_value) parsed.fair_value = clean(parsed.fair_value);
  if (Array.isArray(parsed.understand))
    parsed.understand = parsed.understand.map((u: any) => clean(u));
  if (parsed.disclosure && typeof parsed.disclosure === "object") {
    for (const k of Object.keys(parsed.disclosure))
      parsed.disclosure[k] = clean(parsed.disclosure[k]);
  }
  if (parsed.term && parsed.term.note) parsed.term.note = clean(parsed.term.note);
  if (Array.isArray(parsed.deliverables))
    parsed.deliverables = parsed.deliverables.map((d: any) => ({ ...d, detail: clean(d.detail) }));
  // Routing line is chosen by code, never generated, see nextStep().
  parsed.next = nextStep(parsed, age);

  return { ok: true as const, result: parsed };
}
