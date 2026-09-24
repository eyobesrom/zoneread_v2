import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { track, EventName } from "@/lib/track";

export const runtime = "nodejs";

/* Client-side event ingestion. Only accepts names from the known vocabulary so
   a stray call can't pollute the dataset with ad-hoc event names. */
const ALLOWED: EventName[] = [
  "page_view",
  "deal_opened",
  "deal_revisited",
  "chat_sent",
  "deliverable_view",
  "alert_click",
];

export async function POST(req: NextRequest) {
  try {
    const { name, path, props, anonId } = await req.json().catch(() => ({}));
    if (!ALLOWED.includes(name)) return NextResponse.json({ ok: false }, { status: 204 });
    const user = await getUser().catch(() => null);
    await track(name, {
      userId: (user as any)?.id || null,
      anonId: typeof anonId === "string" ? anonId.slice(0, 40) : null,
      path: typeof path === "string" ? path.slice(0, 120) : null,
      props: props && typeof props === "object" ? props : {},
    });
  } catch {
    /* never fail the page */
  }
  return NextResponse.json({ ok: true });
}
