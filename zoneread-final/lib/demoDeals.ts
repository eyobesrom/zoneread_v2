// Demo-mode persistence. When Supabase isn't connected, saved deals live in the
// browser (this device) so the full scan → save → Deal File loop works with no
// backend, the same way the reference design persists. Connecting Supabase later
// upgrades this to real, cross-device accounts automatically.

export type DemoDeal = {
  id: string;
  verdict: string;
  summary: string;
  state: string;
  age: string;
  result: any;
  created_at: string;
  paid: boolean;
};

const KEY = "zoneread:demoDeals";

export function listDemoDeals(): DemoDeal[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as DemoDeal[]) : [];
  } catch {
    return [];
  }
}

export function saveDemoDeal(d: Omit<DemoDeal, "id">): DemoDeal {
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : String(Date.now()) + Math.random().toString(16).slice(2);
  const deal: DemoDeal = { ...d, id };
  try {
    const all = listDemoDeals();
    all.unshift(deal);
    window.localStorage.setItem(KEY, JSON.stringify(all.slice(0, 100)));
  } catch {}
  return deal;
}

export function deleteDemoDeal(id: string) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(listDemoDeals().filter((d) => d.id !== id)));
  } catch {}
}
