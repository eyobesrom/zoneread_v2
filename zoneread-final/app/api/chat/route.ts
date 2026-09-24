import { NextRequest, NextResponse } from "next/server";
import { runChat } from "@/lib/chat";
import { rateLimit, clientIp, tooMany } from "@/lib/ratelimit";
import { getSupabaseServer, getUser } from "@/lib/supabase/server";
import { track } from "@/lib/track";

export const runtime = "nodejs";

const RETENTION_DAYS = 30;

// GET /api/chat?hash=<contract_hash> -> this user's saved messages for that deal,
// from the last 30 days, oldest-first. Returns [] when Supabase/auth isn't set up.
export async function GET(req: NextRequest) {
  const hash = req.nextUrl.searchParams.get("hash");
  if (!hash) return NextResponse.json({ messages: [] });
  try {
    const user = await getUser();
    const sb = getSupabaseServer();
    if (!user || !sb) return NextResponse.json({ messages: [] });
    const since = new Date(Date.now() - RETENTION_DAYS * 864e5).toISOString();
    const { data } = await sb
      .from("chat_messages")
      .select("role,content,created_at")
      .eq("user_id", user.id)
      .eq("contract_hash", hash)
      .gte("created_at", since)
      .order("created_at", { ascending: true })
      .limit(200);
    return NextResponse.json({
      messages: (data || []).map((m: any) => ({ role: m.role, content: m.content })),
    });
  } catch {
    return NextResponse.json({ messages: [] });
  }
}

export async function POST(req: NextRequest) {
  const rlc = await rateLimit(`chat:${clientIp(req)}`, { limit: 40, windowSec: 3600 });
  if (!rlc.ok) return tooMany(rlc.retryAfter, "Too many questions at once. Try again shortly.");

  const { messages, deal, contract, hash } = await req.json().catch(() => ({}));
  if (!deal) {
    return NextResponse.json(
      { error: "No Deal File in context yet. Run a scan first." },
      { status: 400 }
    );
  }
  const out = await runChat(
    messages || [],
    deal,
    typeof contract === "string" ? contract : undefined
  );
  if (!out.ok) {
    return NextResponse.json({ error: out.message }, { status: 200 });
  }

  // Persist this exchange (last user question + the reply) and prune >30 days.
  // Best-effort: chat still works if Supabase/auth isn't configured.
  if (hash && typeof hash === "string") {
    try {
      const user = await getUser();
      const sb = getSupabaseServer();
      if (user && sb) {
        const lastUser = Array.isArray(messages)
          ? [...messages].reverse().find((m: any) => m.role === "user")
          : null;
        const rows: any[] = [];
        if (lastUser?.content)
          rows.push({
            user_id: user.id,
            contract_hash: hash,
            role: "user",
            content: String(lastUser.content).slice(0, 4000),
          });
        rows.push({
          user_id: user.id,
          contract_hash: hash,
          role: "assistant",
          content: String(out.reply).slice(0, 4000),
        });
        await sb.from("chat_messages").insert(rows);
        await track("chat_sent", { userId: (user as any)?.id || null });
        const cutoff = new Date(Date.now() - RETENTION_DAYS * 864e5).toISOString();
        await sb.from("chat_messages").delete().eq("user_id", user.id).lt("created_at", cutoff);
      }
    } catch {
      /* persistence is best-effort; never block the reply */
    }
  }

  return NextResponse.json({ reply: out.reply });
}
