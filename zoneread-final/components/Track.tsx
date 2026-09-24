"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

/* Drop <Track /> once in app/layout.tsx. Records a page_view per route change
 and keeps a stable per-browser id so signed-out visitors can be counted as
 people rather than hits. No third-party scripts, no cookies shipped to
 anyone else, the data stays in your own Supabase. */
function anonId(): string {
  try {
    const k = "zr_aid";
    let v = localStorage.getItem(k);
    if (!v) {
      v = (crypto?.randomUUID?.() || String(Math.random()).slice(2)) as string;
      localStorage.setItem(k, v);
    }
    return v;
  } catch {
    return "";
  }
}

export function Track() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname) return;
    if (pathname.startsWith("/admin")) return; // don't count your own console
    const body = JSON.stringify({ name: "page_view", path: pathname, anonId: anonId() });
    try {
      navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" })) ||
        fetch("/api/track", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body,
          keepalive: true,
        });
    } catch {
      /* ignore */
    }
  }, [pathname]);
  return null;
}

/** Call from any client component for a non-pageview event. */
export function trackEvent(name: string, props: Record<string, any> = {}) {
  try {
    fetch("/api/track", {
      method: "POST",
      headers: { "content-type": "application/json" },
      keepalive: true,
      body: JSON.stringify({ name, props, anonId: anonId(), path: location.pathname }),
    });
  } catch {
    /* ignore */
  }
}
