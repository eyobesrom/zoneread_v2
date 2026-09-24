import legalDates from "@/lib/legal-updated.json";

export function legalUpdated(doc: "terms" | "privacy"): string {
  const iso = (legalDates as any)?.[doc]?.date;
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}
