"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { ChatPanel } from "@/components/ChatPanel";

type Convo = {
  hash: string;
  dealId: string | null;
  title: string;
  subtitle: string | null;
  archived: boolean;
  count: number;
  lastAt: string | null;
  preview: string;
};
type Thread = Convo & { result: any; messages: { role: string; content: string; at: string }[] };

/* Chat workspace, sidebar of conversations, live thread on the right.
 ---------------------------------------------------------------------------
 Master–detail, which collapses cleanly on mobile: the list is full-width until
 you pick a thread, then the thread takes over with a back control. Avoids a
 cramped permanent sidebar on a phone, which is where most of this gets read.

 The thread pane renders ChatPanel, so continuing a conversation here runs the
 exact same guardrails as chatting from the Deal File or the launcher. */
export default function ChatWorkspace() {
  const [convos, setConvos] = useState<Convo[]>([]);
  const [q, setQ] = useState("");
  const [activeHash, setActiveHash] = useState<string | null>(null);
  const [thread, setThread] = useState<Thread | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [authed, setAuthed] = useState(true);
  const [retention, setRetention] = useState(30);

  const loadList = useCallback(async (query: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/chat/history${query ? `?q=${encodeURIComponent(query)}` : ""}`);
      const data = await res.json();
      setConvos(data.conversations || []);
      setAuthed(data.authed !== false);
      if (data.retentionDays) setRetention(data.retentionDays);
    } catch {
      setConvos([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadList("");
  }, [loadList]);
  useEffect(() => {
    const t = setTimeout(() => loadList(q), 280);
    return () => clearTimeout(t);
  }, [q, loadList]);

  const openThread = useCallback(async (hash: string) => {
    setActiveHash(hash);
    setLoadingThread(true);
    setThread(null);
    try {
      const res = await fetch(`/api/chat/history?hash=${encodeURIComponent(hash)}`);
      const data = await res.json();
      if (data.thread) setThread(data.thread);
    } catch {
      /* leave empty */
    } finally {
      setLoadingThread(false);
    }
  }, []);

  const mark = (text: string) => {
    if (!q.trim()) return text;
    const i = text.toLowerCase().indexOf(q.toLowerCase());
    if (i < 0) return text;
    return (
      <>
        {text.slice(0, i)}
        <mark className="bg-[#FDF0C8] text-ink rounded-sm px-0.5">
          {text.slice(i, i + q.length)}
        </mark>
        {text.slice(i + q.length)}
      </>
    );
  };

  if (!loading && !authed) {
    return (
      <main className="max-w-md mx-auto px-5 pt-14 pb-24 text-center">
        <h1 className="font-display text-2xl font-bold text-navy mb-2">Your chats</h1>
        <p className="text-sm text-muted mb-5">Sign in to see your chat history.</p>
        <Link
          href="/login"
          className="inline-block bg-navy text-white rounded-full px-6 py-3 text-sm font-bold"
        >
          Sign in
        </Link>
      </main>
    );
  }

  const Sidebar = (
    <aside className="min-w-0">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search your chats…"
        className="w-full px-3.5 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm mb-3"
      />
      {loading && <div className="text-sm text-faint px-1">Loading…</div>}
      {!loading && convos.length === 0 && (
        <div className="text-sm text-faint px-1 leading-relaxed">
          {q
            ? "Nothing matched that search."
            : "No deals yet. Read a deal and you can ask about it here."}
        </div>
      )}
      <div className="grid gap-1.5 max-h-[62vh] overflow-y-auto pr-1">
        {convos.map((c) => {
          const active = c.hash === activeHash;
          return (
            <button
              key={c.hash}
              onClick={() => openThread(c.hash)}
              className={`text-left rounded-xl px-3.5 py-3 border transition-colors ${
                active ? "bg-navy border-navy" : "bg-card border-line hover:bg-[#FAFCFE]"
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className={`text-sm font-bold truncate ${active ? "text-white" : "text-navy"}`}
                >
                  {c.title}
                </span>
                {c.lastAt && (
                  <span
                    className={`text-2xs whitespace-nowrap ${active ? "text-[#9DB4CE]" : "text-faint"}`}
                  >
                    {new Date(c.lastAt).toLocaleDateString()}
                  </span>
                )}
              </div>
              <div
                className={`text-xs mt-1 leading-snug line-clamp-2 ${active ? "text-[#C3D1E2]" : "text-muted"}`}
              >
                {c.count === 0 ? "No messages yet, ask your first question." : mark(c.preview)}
              </div>
              <div className={`text-2xs mt-1.5 ${active ? "text-[#7C93B0]" : "text-faint"}`}>
                {c.count > 0 ? `${c.count} message${c.count === 1 ? "" : "s"}` : "New chat"}
                {c.archived ? " · archived" : ""}
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );

  const ThreadPane = (
    <section className="min-w-0">
      {!activeHash && (
        <div className="bg-card border border-line rounded-2xl p-8 text-center">
          <p className="text-sm text-muted leading-relaxed m-0">
            Pick a deal on the left to read that conversation, or start a new one.
          </p>
        </div>
      )}
      {activeHash && loadingThread && (
        <div className="bg-card border border-line rounded-2xl p-8 text-center text-sm text-faint">
          Loading…
        </div>
      )}
      {activeHash && !loadingThread && thread && (
        <div className="bg-card border border-line rounded-2xl overflow-hidden">
          <div className="px-5 pt-4 pb-3 border-b border-line flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-navy m-0 truncate">
                {thread.title}
              </h2>
              {thread.subtitle && (
                <p className="text-xs text-muted mt-1 mb-0 leading-snug">{thread.subtitle}</p>
              )}
            </div>
            {thread.dealId && (
              <Link
                href={`/account?deal=${thread.dealId}`}
                className="text-xs text-tealdark underline hover:text-navy whitespace-nowrap shrink-0"
              >
                Open deal
              </Link>
            )}
          </div>
          {/* ChatPanel loads this thread's history itself via contractHash, so the
 conversation continues here with the same guardrails as anywhere else. */}
          <ChatPanel deal={thread.result} contractHash={thread.hash} embedded mode="deal" />
        </div>
      )}
    </section>
  );

  return (
    <main className="max-w-6xl mx-auto px-5 pt-8 pb-24">
      <div className="flex items-baseline justify-between gap-3 flex-wrap mb-1">
        <h1 className="font-display text-2xl font-bold text-navy">Your chats</h1>
        <Link href="/account" className="text-sm text-muted hover:text-navy underline">
          Back to Deal File
        </Link>
      </div>
      <p className="text-sm text-muted leading-relaxed mb-5">
        Every question you&apos;ve asked, grouped by deal. Chats are kept for {retention} days and
        then deleted.
      </p>

      {/* One render tree, CSS-driven layout. Rendering the panes twice (mobile +
 desktop blocks) would MOUNT ChatPanel twice, CSS hiding doesn't unmount,
 causing duplicate history fetches and two live chat states. So each pane
 appears exactly once and visibility is toggled per breakpoint. */}
      {activeHash && (
        <button
          onClick={() => {
            setActiveHash(null);
            setThread(null);
          }}
          className="md:hidden text-sm text-muted hover:text-navy mb-3"
        >
          ← All chats
        </button>
      )}
      <div className="grid gap-5 md:[grid-template-columns:300px_1fr] md:items-start">
        <div className={activeHash ? "hidden md:block min-w-0" : "block min-w-0"}>{Sidebar}</div>
        <div className={!activeHash ? "hidden md:block min-w-0" : "block min-w-0"}>
          {ThreadPane}
        </div>
      </div>
    </main>
  );
}
