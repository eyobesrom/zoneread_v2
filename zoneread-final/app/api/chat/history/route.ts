import { NextRequest, NextResponse } from "next/server";
import { getUser, getSupabaseServer } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* Chat workspace API.
 ---------------------------------------------------------------------------
 Two shapes, one route:

 GET /api/chat/history -> sidebar: every deal, with its chat summary
 GET /api/chat/history?hash=XXX -> one thread: the deal's stored read, so the
 conversation can be CONTINUED, not just read

 Threads are keyed by `contract_hash`, one conversation per deal, which is how
 people actually think about them ("the chat about my Nike deal").

 The 30-day window is enforced here as well as in /api/chat. The write-path
 purge is opportunistic, and the cron sweep runs daily, so filtering on read is
 what guarantees expired chat is never shown in between. */

const RETENTION_DAYS = 30;

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  const hash = req.nextUrl.searchParams.get("hash");

  try {
    const user = await getUser();
    const sb = getSupabaseServer();
    if (!user || !sb) return NextResponse.json({ conversations: [], authed: false });

    const since = new Date(Date.now() - RETENTION_DAYS * 864e5).toISOString();

    /* ---- single thread: everything needed to keep chatting ---- */
    if (hash) {
      const { data: deal } = await sb
        .from("deals")
        .select("id,verdict,summary,result,contract_hash,created_at,archived_at")
        .eq("user_id", user.id)
        .eq("contract_hash", hash)
        .maybeSingle();

      const { data: msgs } = await sb
        .from("chat_messages")
        .select("role,content,created_at")
        .eq("user_id", user.id)
        .eq("contract_hash", hash)
        .gte("created_at", since)
        .order("created_at", { ascending: true })
        .limit(200);

      return NextResponse.json({
        authed: true,
        thread: {
          hash,
          dealId: deal?.id || null,
          title: deal?.verdict || "Deal chat",
          subtitle: deal?.summary ? String(deal.summary).slice(0, 160) : null,
          archived: !!deal?.archived_at,
          result: deal?.result || null,
          messages: (msgs || []).map((m: any) => ({
            role: m.role,
            content: m.content,
            at: m.created_at,
          })),
        },
      });
    }

    /* ---- sidebar list ---- */
    let mq = sb
      .from("chat_messages")
      .select("contract_hash,role,content,created_at")
      .eq("user_id", user.id)
      .gte("created_at", since)
      .order("created_at", { ascending: true })
      .limit(2000);
    if (q) mq = mq.ilike("content", `%${q}%`);

    const [{ data: msgs }, { data: deals }] = await Promise.all([
      mq,
      sb
        .from("deals")
        .select("id,verdict,summary,contract_hash,created_at,archived_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
    ]);

    const byHash = new Map<string, any[]>();
    for (const m of msgs || []) {
      if (!byHash.has(m.contract_hash)) byHash.set(m.contract_hash, []);
      byHash.get(m.contract_hash)!.push(m);
    }

    // Every deal appears in the sidebar, whether or not it has been chatted about,
    // so starting a new conversation is one click, the way "New chat" works elsewhere.
    let conversations = (deals || [])
      .filter((d: any) => d.contract_hash)
      .map((d: any) => {
        const thread = byHash.get(d.contract_hash) || [];
        const last = thread[thread.length - 1];
        const firstQ = thread.find((m: any) => m.role === "user");
        return {
          hash: d.contract_hash,
          dealId: d.id,
          title: d.verdict || "Deal chat",
          subtitle: d.summary ? String(d.summary).slice(0, 110) : null,
          archived: !!d.archived_at,
          count: thread.length,
          lastAt: last?.created_at || null,
          preview: (firstQ?.content || last?.content || "").slice(0, 120),
          dealAt: d.created_at,
        };
      });

    // When searching, only surface threads that actually matched.
    if (q) conversations = conversations.filter((c: any) => c.count > 0);

    conversations.sort(
      (a: any, b: any) =>
        +new Date(b.lastAt || b.dealAt || 0) - +new Date(a.lastAt || a.dealAt || 0)
    );

    return NextResponse.json({ conversations, authed: true, retentionDays: RETENTION_DAYS });
  } catch {
    return NextResponse.json({ conversations: [], authed: false });
  }
}
