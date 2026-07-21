"use client";
import { useState, useRef, useEffect } from "react";

type Msg = { role: "user" | "assistant"; content: string };

const STARTERS = [
  "What does this clause actually mean?",
  "Why is this flagged as major?",
  "What does “perpetual” mean here?",
];

export function ChatPanel({ deal, contract }: { deal: any; contract?: string }) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, busy]);

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    setErr("");
    const next = [...messages, { role: "user" as const, content: q }];
    setMessages(next);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: next, deal, contract }),
      });
      const data = await res.json();
      if (data.error) setErr(data.error);
      else setMessages((m) => [...m, { role: "assistant", content: data.reply }]);
    } catch (e: any) {
      setErr(`Couldn't reach the chat service: ${e?.message || e}`);
    }
    setBusy(false);
  };

  return (
    <div className="bg-card border border-line rounded-2xl px-5 py-5 mt-3.5">
      <div className="flex items-center gap-2 mb-1">
        <span className="font-display text-lg font-bold text-navy">Ask about your Deal File</span>
      </div>
      <p className="text-[12.5px] text-muted leading-relaxed mb-3">
        ZoneRead can explain what any term or flagged clause means and why it matters. It can&apos;t tell you
        what to do, suggest negotiation moves, or give legal advice &mdash; those are for a licensed attorney.
      </p>

      {messages.length === 0 && (
        <div className="flex flex-wrap gap-2 mb-3">
          {STARTERS.map((s) => (
            <button key={s} onClick={() => send(s)} className="text-[12.5px] border border-line text-navy rounded-full px-3 py-1.5 hover:bg-[#FBFCFE]">
              {s}
            </button>
          ))}
        </div>
      )}

      {messages.length > 0 && (
        <div className="grid gap-2.5 mb-3 max-h-[360px] overflow-y-auto pr-1">
          {messages.map((m, i) => (
            <div key={i} className={m.role === "user" ? "justify-self-end max-w-[85%]" : "justify-self-start max-w-[90%]"}>
              <div className={m.role === "user"
                ? "bg-navy text-[#EAF1FA] rounded-2xl rounded-br-sm px-3.5 py-2.5 text-[13.5px] leading-relaxed"
                : "bg-[#F1F8F7] border border-teal/30 text-ink rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-[13.5px] leading-relaxed"}>
                {m.role === "assistant" && <span className="font-mono text-[10px] text-tealdark font-semibold block mb-1">ZONEREAD</span>}
                {m.content}
              </div>
            </div>
          ))}
          {busy && (
            <div className="justify-self-start">
              <div className="bg-[#F1F8F7] border border-teal/30 rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-[13px] text-muted">Reading your Deal File…</div>
            </div>
          )}
          <div ref={endRef} />
        </div>
      )}

      {err && <div className="text-[12.5px] text-warn mb-2">{err}</div>}

      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") send(input); }}
          placeholder="Ask about a term or a flagged clause…"
          className="flex-1 px-3.5 py-2.5 rounded-full border border-line bg-[#FBFCFE] text-[13.5px]"
        />
        <button onClick={() => send(input)} disabled={busy || !input.trim()} className="bg-gold text-golddark rounded-full px-5 py-2.5 text-[13.5px] font-bold disabled:opacity-50">
          Ask
        </button>
      </div>
      <p className="text-[11px] text-faint leading-relaxed mt-2.5">
        Educational only &mdash; not legal advice, and no substitute for a licensed attorney reading your deal.
      </p>
    </div>
  );
}
