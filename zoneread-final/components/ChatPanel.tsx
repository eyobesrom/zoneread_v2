"use client";
import { useState, useRef, useEffect } from "react";

type Msg = { role: "user" | "assistant"; content: string };

const DEAL_STARTERS = [
  "What does this clause actually mean?",
  "Why is this flagged as major?",
  "What does “perpetual” mean here?",
];
const GENERAL_STARTERS = [
  "What does “exclusivity” mean in an NIL deal?",
  "What is a perpetual rights clause?",
  "How does ZoneRead work?",
  "What’s in a Deal File?",
];

/* One chat surface, two lanes.
 mode="deal", questions about a scanned Deal File (needs `deal`, signed in).
 mode="general", public NIL/product questions. No account, no contract in context;
 hits the tighter /api/chat/general lane. */
export function ChatPanel({
  deal,
  contract,
  embedded = false,
  contractHash,
  mode = "deal",
}: {
  deal?: any;
  contract?: string;
  embedded?: boolean;
  contractHash?: string;
  mode?: "deal" | "general";
}) {
  const general = mode === "general";
  const STARTERS = general ? GENERAL_STARTERS : DEAL_STARTERS;
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  /* Keep the newest message in view by scrolling ONLY the message list.
 scrollIntoView() would scroll every scrollable ancestor, including the
 page, which on a long Deal File page yanks the reader down away from the
 chat they're typing in. Scrolling the container directly can't do that. */
  useEffect(() => {
    const el = listRef.current;
    if (!el || messages.length === 0) return;
    try {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    } catch {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, busy]);

  // Load saved chat history for this deal (last 30 days). No-ops without accounts.
  useEffect(() => {
    if (general || !contractHash) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/chat?hash=${encodeURIComponent(contractHash)}`);
        const data = await res.json();
        if (!cancelled && Array.isArray(data.messages) && data.messages.length)
          setMessages(data.messages);
      } catch {
        /* ignore, history is a bonus, not required */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [contractHash, general]);

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    setErr("");
    const next = [...messages, { role: "user" as const, content: q }];
    setMessages(next);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch(general ? "/api/chat/general" : "/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          general ? { messages: next } : { messages: next, deal, contract, hash: contractHash }
        ),
      });
      const data = await res.json();
      if (data.error) setErr(data.error);
      else setMessages((m) => [...m, { role: "assistant", content: data.reply }]);
    } catch (e: any) {
      setErr(`Couldn't reach the chat service: ${e?.message || e}`);
    }
    setBusy(false);
    // Clicking "Ask" moves focus to the button, which then disables, focus falls
    // to <body> and some browsers shift scroll position with it. Put it back.
    inputRef.current?.focus({ preventScroll: true });
  };

  return (
    <div
      className={
        embedded ? "px-4 py-3.5" : "bg-card border border-line rounded-2xl px-5 py-5 mt-3.5"
      }
    >
      {!embedded && (
        <div className="flex items-center gap-2 mb-1">
          <span className="font-display text-lg font-bold text-navy">
            {general ? "Ask about NIL" : "Ask about your Deal File"}
          </span>
        </div>
      )}
      <p className="text-xs text-muted leading-relaxed mb-3">
        {general
          ? "General questions about NIL terms and how ZoneRead works. It can’t read your contract here and it isn’t legal advice, whether to sign, and what any deal means for you, are for a licensed attorney."
          : "ZoneRead can explain what any term or flagged clause means and why it matters. It can’t tell you what to do, suggest negotiation moves, or give legal advice, those are for a licensed attorney."}
      </p>

      {messages.length === 0 && (
        <div className="flex flex-wrap gap-2 mb-3">
          {STARTERS.map((s) => (
            <button
              key={s}
              onClick={() => send(s)}
              className="text-xs border border-line text-navy rounded-full px-3 py-1.5 hover:bg-[#FBFCFE]"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {messages.length > 0 && (
        <div ref={listRef} className="grid gap-2.5 mb-3 max-h-[360px] overflow-y-auto pr-1">
          {messages.map((m, i) => (
            <div
              key={i}
              className={
                m.role === "user"
                  ? "justify-self-end max-w-[85%]"
                  : "justify-self-start max-w-[90%]"
              }
            >
              <div
                className={
                  m.role === "user"
                    ? "bg-navy text-[#EAF1FA] rounded-2xl rounded-br-sm px-3.5 py-2.5 text-sm leading-relaxed"
                    : "bg-[#F1F8F7] border border-teal/30 text-ink rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-sm leading-relaxed"
                }
              >
                {m.role === "assistant" && (
                  <span className="font-mono text-2xs text-tealdark font-semibold block mb-1">
                    ZONEREAD
                  </span>
                )}
                {m.content}
              </div>
            </div>
          ))}
          {busy && (
            <div className="justify-self-start">
              <div className="bg-[#F1F8F7] border border-teal/30 rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-sm text-muted">
                {general ? "Thinking…" : "Reading your Deal File…"}
              </div>
            </div>
          )}
        </div>
      )}

      {err && <div className="text-xs text-warn mb-2">{err}</div>}

      <div className="flex gap-2">
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") send(input);
          }}
          placeholder={
            general ? "Ask a general NIL question…" : "Ask about a term or a flagged clause…"
          }
          className="flex-1 px-3.5 py-2.5 rounded-full border border-line bg-[#FBFCFE] text-sm"
        />
        <button
          onClick={() => send(input)}
          disabled={busy || !input.trim()}
          className="bg-gold text-golddark rounded-full px-5 py-2.5 text-sm font-bold disabled:opacity-50"
        >
          Ask
        </button>
      </div>
      <p className="text-2xs text-faint leading-relaxed mt-2.5">
        {general
          ? "Educational only, not legal advice. Got a real agreement in front of you? Run it through the scanner, that’s where the read, the flags, and the deadlines come from."
          : "Educational only, not legal advice, and no substitute for a licensed attorney reading your deal."}
      </p>
    </div>
  );
}
