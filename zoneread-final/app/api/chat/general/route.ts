import { NextRequest, NextResponse } from "next/server";
import { runGeneralChat } from "@/lib/chat";
import { rateLimit, clientIp, tooMany } from "@/lib/ratelimit";
import { track } from "@/lib/track";

export const runtime = "nodejs";

/* Public, unauthenticated general-NIL chat.
   ---------------------------------------------------------------------------
   Anonymous + AI inference means anyone can farm free tokens, so the limit here
   is deliberately tighter than the signed-in Deal File chat (40/hr).

   We deliberately DO NOT store message content for anonymous visitors. People
   type private details into chat boxes; keeping that text from people who never
   made an account isn't worth the exposure. We record only that a question was
   asked, for the engagement metrics. */

export async function POST(req: NextRequest) {
  const rl = await rateLimit(`chat-general:${clientIp(req)}`, { limit: 15, windowSec: 3600 });
  if (!rl.ok)
    return tooMany(rl.retryAfter, "That's a lot of questions at once. Try again shortly.");

  const { messages } = await req.json().catch(() => ({}));
  const out = await runGeneralChat(messages || []);
  if (!out.ok) return NextResponse.json({ error: out.message }, { status: 200 });

  try {
    await track("chat_sent", { props: { mode: "general" } });
  } catch {}

  return NextResponse.json({ reply: out.reply, refused: !!(out as any).refused });
}
