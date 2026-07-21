// Server-side only. Guarded follow-up chat about a user's Deal File.
import { LANE, sanitizeAdvice, REFERRAL_LINE, asksForLegalAdvice, NOT_AUTHORIZED_MSG } from "./guardrails";

export type ChatMsg = { role: "user" | "assistant"; content: string };

export function buildChatSystem(deal: any, contract?: string) {
  const dealJson = (() => {
    try { return JSON.stringify(deal).slice(0, 4000); } catch { return "{}"; }
  })();
  const excerpt = contract ? contract.slice(0, 4000) : "";
  return `${LANE}

CONTEXT: The person has already run a scan and is asking follow-up questions to UNDERSTAND their Deal File. Answer only to help them understand what a term or flagged clause means and why it matters. Keep answers to 1-4 short sentences. If they ask what to do, whether to sign, how to negotiate, or whether something is enforceable/legal, do not answer that — say it's for a licensed attorney and offer to explain what the term means instead. If a question is outside this contract or outside comprehension, gently redirect.

THEIR DEAL FILE (scan result):
${dealJson}
${excerpt ? `\nCONTRACT EXCERPT (for reference only):\n${excerpt}` : ""}`;
}

export async function runChat(messages: ChatMsg[], deal: any, contract?: string) {
  const key = process.env.ANTHROPIC_API_KEY;
  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6";
  if (!key) {
    return { ok: false as const, message: "Chat isn't configured yet. Add ANTHROPIC_API_KEY on the server to enable it." };
  }
  // Keep only the role/content the API expects, cap history length.
  const safeMsgs = (messages || [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-10)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }));
  if (safeMsgs.length === 0 || safeMsgs[safeMsgs.length - 1].role !== "user") {
    return { ok: false as const, message: "Ask a question to get started." };
  }

  // Input-side guard: if the user is asking for legal advice, refuse up front and
  // do not call the model at all — point them to legal counsel.
  const lastUser = safeMsgs[safeMsgs.length - 1].content;
  if (asksForLegalAdvice(lastUser)) {
    return { ok: true as const, reply: NOT_AUTHORIZED_MSG, flagged: true, refused: true };
  }

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model,
      max_tokens: 500,
      system: buildChatSystem(deal, contract),
      messages: safeMsgs,
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    return { ok: false as const, message: `Chat service error (${res.status}). ${detail.slice(0, 160)}` };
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
