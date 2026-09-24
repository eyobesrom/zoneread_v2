// Server-side only. Guarded follow-up chat about a user's Deal File.
import {
  LANE,
  sanitizeAdvice,
  REFERRAL_LINE,
  asksForLegalAdvice,
  NOT_AUTHORIZED_MSG,
  NOT_AUTHORIZED_MSG_GENERAL,
} from "./guardrails";

export type ChatMsg = { role: "user" | "assistant"; content: string };

/* lane-audit:ignore-start
 These are SYSTEM PROMPTS, not user-facing copy. They contain the words the
 audit looks for ("you must never", "enforceable") precisely because they are
 the instructions FORBIDDING that behaviour. Scanning them as copy produces
 false positives; weakening them to satisfy the linter would invert the guard. */
export function buildChatSystem(deal: any, contract?: string) {
  const dealJson = (() => {
    try {
      return JSON.stringify(deal).slice(0, 4000);
    } catch {
      return "{}";
    }
  })();
  const excerpt = contract ? contract.slice(0, 4000) : "";
  return `${LANE}

CONTEXT: The person has already run a scan and is asking follow-up questions to UNDERSTAND their Deal File. Answer only to help them understand what a term or flagged clause means and why it matters. Keep answers to 1-4 short sentences. If they ask what to do, whether to sign, how to negotiate, or whether something is enforceable/legal, do not answer that, say it's for a licensed attorney and offer to explain what the term means instead. If a question is outside this contract or outside comprehension, gently redirect.

THEIR DEAL FILE (scan result):
${dealJson}
${excerpt ? `\nCONTRACT EXCERPT (for reference only):\n${excerpt}` : ""}`;
}
/* lane-audit:ignore-end */

export async function runChat(messages: ChatMsg[], deal: any, contract?: string) {
  const key = process.env.ANTHROPIC_API_KEY;
  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6";
  if (!key) {
    return {
      ok: false as const,
      message: "Chat isn't configured yet. Add ANTHROPIC_API_KEY on the server to enable it.",
    };
  }
  // Keep only the role/content the API expects, cap history length.
  const safeMsgs = (messages || [])
    .filter(
      (m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string"
    )
    .slice(-10)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }));
  if (safeMsgs.length === 0 || safeMsgs[safeMsgs.length - 1].role !== "user") {
    return { ok: false as const, message: "Ask a question to get started." };
  }

  // Input-side guard: if the user is asking for legal advice, refuse up front and
  // do not call the model at all, point them to legal counsel.
  const lastUser = safeMsgs[safeMsgs.length - 1].content;
  if (asksForLegalAdvice(lastUser)) {
    return { ok: true as const, reply: NOT_AUTHORIZED_MSG, flagged: true, refused: true };
  }

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 500,
      system: buildChatSystem(deal, contract),
      messages: safeMsgs,
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    return {
      ok: false as const,
      message: `Chat service error (${res.status}). ${detail.slice(0, 160)}`,
    };
  }
  const data = await res.json();
  const rawReply = (data?.content || [])
    .filter((b: any) => b.type === "text")
    .map((b: any) => b.text)
    .join("\n")
    .trim();

  // Backstop: strip anything advice-like before it reaches the user.
  const { text, flagged } = sanitizeAdvice(rawReply);
  const reply = text || REFERRAL_LINE;
  return { ok: true as const, reply, flagged };
}

/* ===========================================================================
 GENERAL CHAT, public, no account, no contract in context.
 ---------------------------------------------------------------------------
 This is a DIFFERENT and TIGHTER lane than the Deal File chat above. It runs on
 public pages for people who have not scanned anything, so it carries two extra
 restrictions the deal chat doesn't need:

 1. NO VOLATILE SPECIFICS. No state rule details, thresholds, ages, dollar
 amounts, day-counts, or deadlines. Those go stale and become a liability
 in education copy, the same rule the site's education pages follow.
 2. NO CONTRACT ANALYSIS. It cannot see a contract. If someone pastes clause
 text or describes their deal, it must not analyze it: a read is what the
 scanner is for. (That refusal is also the natural conversion path.)
 ========================================================================= */

/* lane-audit:ignore-start, system prompt, not user-facing copy (see note above) */
export function buildGeneralSystem() {
  return `${LANE}

CONTEXT: You are answering on a PUBLIC page. The person has NOT run a scan, has no Deal File, and may not have a contract at all. They are asking general questions about how NIL works, or about what ZoneRead does as a product. You cannot see any contract.

YOU MAY:
- Explain general NIL concepts in plain English: what common contract terms mean (exclusivity, perpetuity, irrevocable, right of first refusal, morals clause, deliverables, renewal windows, termination, indemnity), and what those terms commonly do in practice.
- Explain how NIL agreements are typically structured, and the kinds of obligations they create.
- Explain what ZoneRead is and how it works: the plain-English read, severity flags (Major, Review, Watch), the Deal File, the deliverable and deadline calendar, the state rule check, and that an attorney referral happens only when the user asks for one.
- Say plainly that ZoneRead is paid only by athletes and families, never a school, brand, agent, or collective.
- Say that rules differ by state, association, and school, and change often, and that the sources listed on the page are where to verify.

YOU MUST ALSO NEVER (these are IN ADDITION to the rules above):
- State a specific rule, threshold, age, dollar amount, day-count, percentage, or deadline for any state, athletic association, school, or governing body. Say the category exists and that it must be verified at the source. Never guess a number.
- Analyze, summarize, or react to any contract text the person pastes or describes. You have not seen their contract and cannot read one here.
- Say what is or isn't allowed in their state or for their school.
- Imply you know anything about their particular situation.

IF THEY ASK ABOUT THEIR OWN DEAL, or paste contract language: do not analyze it. Say you can't read a contract in this chat, and that running it through the scanner is what produces the read, the plain-English breakdown, the flags, and the deadlines. Then offer to explain any general term they're curious about.

LENGTH: 1-4 short sentences. Plain words a parent can follow. No lists unless asked.`;
}
/* lane-audit:ignore-end */

export async function runGeneralChat(messages: ChatMsg[]) {
  const key = process.env.ANTHROPIC_API_KEY;
  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6";
  if (!key) {
    return { ok: false as const, message: "Chat isn't configured yet." };
  }
  const safeMsgs = (messages || [])
    .filter(
      (m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string"
    )
    .slice(-8)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1200) }));
  if (safeMsgs.length === 0 || safeMsgs[safeMsgs.length - 1].role !== "user") {
    return { ok: false as const, message: "Ask a question to get started." };
  }

  // Input-side guard, same as the deal chat: refuse advice-seeking before spending a call.
  const lastUser = safeMsgs[safeMsgs.length - 1].content;
  if (asksForLegalAdvice(lastUser)) {
    return { ok: true as const, reply: NOT_AUTHORIZED_MSG_GENERAL, flagged: true, refused: true };
  }

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 400,
      system: buildGeneralSystem(),
      messages: safeMsgs,
    }),
  });
  if (!res.ok) {
    return { ok: false as const, message: `Chat service error (${res.status}).` };
  }
  const data = await res.json();
  const rawReply = (data?.content || [])
    .filter((b: any) => b.type === "text")
    .map((b: any) => b.text)
    .join("\n")
    .trim();

  const { text, flagged } = sanitizeAdvice(rawReply);
  const reply = text || REFERRAL_LINE;
  return { ok: true as const, reply, flagged };
}
