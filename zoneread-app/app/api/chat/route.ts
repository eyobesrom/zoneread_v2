import { NextRequest, NextResponse } from "next/server";
import { runChat } from "@/lib/chat";
import { rateLimit, clientIp, tooMany } from "@/lib/ratelimit";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const rlc = await rateLimit(`chat:${clientIp(req)}`, { limit: 40, windowSec: 3600 });
  if (!rlc.ok) return tooMany(rlc.retryAfter, "Too many questions at once. Try again shortly.");

  const { messages, deal, contract } = await req.json().catch(() => ({}));
  if (!deal) {
    return NextResponse.json({ error: "No Deal File in context yet. Run a scan first." }, { status: 400 });
  }
  const out = await runChat(messages || [], deal, typeof contract === "string" ? contract : undefined);
  if (!out.ok) {
    return NextResponse.json({ error: out.message }, { status: 200 });
  }
  return NextResponse.json({ reply: out.reply });
}
