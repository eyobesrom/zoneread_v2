import { getSupabaseAdmin } from "@/lib/supabase/server";

/* ZoneRead, event tracking (server side)
 ---------------------------------------------------------------------------
 Fire-and-forget. Tracking must never break a user action: every call is
 wrapped so a failed insert can't fail a scan. Never pass contract content,
 clause text, or anything a family typed, props are for small scalars only. */

export type EventName =
  | "page_view"
  | "signup"
  | "scan_started"
  | "scan_completed"
  | "deal_opened"
  | "deal_revisited"
  | "chat_sent"
  | "deliverable_view"
  | "alert_click"
  | "rescan";

export async function track(
  name: EventName,
  opts: {
    userId?: string | null;
    anonId?: string | null;
    path?: string | null;
    props?: Record<string, any>;
  } = {}
) {
  try {
    const sb = getSupabaseAdmin();
    if (!sb) return;
    await sb.from("events").insert({
      name,
      user_id: opts.userId || null,
      anon_id: opts.anonId || null,
      path: opts.path || null,
      props: sanitize(opts.props || {}),
    });
  } catch {
    /* analytics must never break the product */
  }
}

/** Strip anything that isn't a small scalar. Guards against a caller
 * accidentally passing contract text or a whole result object. */
function sanitize(props: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(props).slice(0, 12)) {
    if (v === null || v === undefined) continue;
    if (typeof v === "number" || typeof v === "boolean") out[k] = v;
    else if (typeof v === "string") out[k] = v.slice(0, 64);
  }
  return out;
}
