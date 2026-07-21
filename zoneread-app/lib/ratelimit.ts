import { getSupabaseAdmin } from "@/lib/supabase/server";

/* ============================================================================
   Rate limiting
   ----------------------------------------------------------------------------
   WHY POSTGRES: this app runs serverless, so an in-memory counter is useless —
   each invocation may be a different instance. Redis/Upstash would be faster,
   but Postgres is already here and correctness beats latency for this job.

   WHAT IT PROTECTS: /api/scan costs real inference money per call (~$3). The
   per-account FREE_PREVIEWS cap stops one user farming previews; it does NOT
   stop someone scripting fresh accounts. This is the second guard.

   Fails OPEN: if the limiter itself errors, we allow the request rather than
   take the product down. That's the right trade for a consumer app, but it
   means the limiter is a speed bump, not a wall.
   ========================================================================== */

export type RateResult = { ok: boolean; remaining: number; retryAfter: number };

export async function rateLimit(
  key: string,
  opts: { limit: number; windowSec: number }
): Promise<RateResult> {
  const admin = getSupabaseAdmin();
  if (!admin) return { ok: true, remaining: opts.limit, retryAfter: 0 };

  const now = Date.now();
  const windowStart = new Date(now - opts.windowSec * 1000).toISOString();

  try {
    // Drop expired hits for this key, then count what's left in the window.
    await admin.from("rate_limits").delete().lt("created_at", windowStart).eq("key", key);
    const { count } = await admin
      .from("rate_limits")
      .select("*", { count: "exact", head: true })
      .eq("key", key)
      .gte("created_at", windowStart);

    const used = count ?? 0;
    if (used >= opts.limit) {
      return { ok: false, remaining: 0, retryAfter: opts.windowSec };
    }
    await admin.from("rate_limits").insert({ key });
    return { ok: true, remaining: Math.max(0, opts.limit - used - 1), retryAfter: 0 };
  } catch {
    return { ok: true, remaining: opts.limit, retryAfter: 0 }; // fail open
  }
}

/** Best-effort client IP behind Vercel/proxies. */
export function clientIp(req: Request): string {
  const h = req.headers;
  const fwd = h.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return h.get("x-real-ip") || "unknown";
}

export function tooMany(retryAfter: number, message: string) {
  return new Response(JSON.stringify({ error: message, rate_limited: true }), {
    status: 429,
    headers: { "content-type": "application/json", "retry-after": String(retryAfter) },
  });
}
