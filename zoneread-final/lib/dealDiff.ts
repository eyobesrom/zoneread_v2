// Comparing two reads of the SAME deal, so an athlete can see what moved between
// drafts. Pure and dependency-free so it can be unit-tested without a model call.
//
// Deliberately descriptive, not evaluative: it reports what appeared, disappeared, or
// changed. It never says a change is good, bad, better, or worse, that judgment is
// exactly what the comprehension lane keeps out.

export type DealChange = { kind: string; label: string; detail?: string };

const norm = (s: any) =>
  String(s || "")
    .trim()
    .toLowerCase();

function flagKey(f: any) {
  return norm(f?.clause);
}

export function diffReads(prev: any, next: any): DealChange[] {
  if (!prev || !next) return [];
  const changes: DealChange[] = [];

  // ---- Flags ----
  const pFlags: any[] = Array.isArray(prev.flags) ? prev.flags : [];
  const nFlags: any[] = Array.isArray(next.flags) ? next.flags : [];
  const pMap = new Map(pFlags.map((f) => [flagKey(f), f]));
  const nMap = new Map(nFlags.map((f) => [flagKey(f), f]));

  for (const [k, f] of nMap) {
    if (!pMap.has(k)) {
      changes.push({
        kind: "flag_added",
        label: `New flag: ${f.clause}`,
        detail: f.plain || undefined,
      });
    } else {
      const before = norm(pMap.get(k)?.severity);
      const after = norm(f.severity);
      if (before && after && before !== after) {
        changes.push({
          kind: "flag_severity",
          label: `${f.clause} moved from ${before} to ${after}`,
        });
      }
    }
  }
  for (const [k, f] of pMap) {
    if (!nMap.has(k))
      changes.push({ kind: "flag_removed", label: `No longer flagged: ${f.clause}` });
  }

  // ---- Deliverables ----
  const pDel: any[] = Array.isArray(prev.deliverables) ? prev.deliverables : [];
  const nDel: any[] = Array.isArray(next.deliverables) ? next.deliverables : [];
  const pTitles = new Set(pDel.map((d) => norm(d?.title)));
  const nTitles = new Set(nDel.map((d) => norm(d?.title)));
  for (const d of nDel)
    if (!pTitles.has(norm(d?.title)))
      changes.push({
        kind: "deliverable_added",
        label: `New deliverable: ${d.title}`,
        detail: d.timing || undefined,
      });
  for (const d of pDel)
    if (!nTitles.has(norm(d?.title)))
      changes.push({ kind: "deliverable_removed", label: `Deliverable gone: ${d.title}` });

  // ---- Term ----
  const pt = prev.term || {},
    nt = next.term || {};
  if (
    pt.length_months != null &&
    nt.length_months != null &&
    pt.length_months !== nt.length_months
  ) {
    changes.push({
      kind: "term_length",
      label: `Term length changed: ${pt.length_months} \u2192 ${nt.length_months} months`,
    });
  }
  if (pt.auto_renews != null && nt.auto_renews != null && pt.auto_renews !== nt.auto_renews) {
    changes.push({
      kind: "term_renew",
      label: nt.auto_renews ? "Auto-renewal added" : "Auto-renewal removed",
    });
  }
  if (pt.notice_days != null && nt.notice_days != null && pt.notice_days !== nt.notice_days) {
    changes.push({
      kind: "term_notice",
      label: `Notice window changed: ${pt.notice_days} \u2192 ${nt.notice_days} days`,
    });
  }

  // ---- Compensation ----
  const pc = prev.comp || {},
    nc = next.comp || {};
  if (pc.amount_cents != null && nc.amount_cents != null && pc.amount_cents !== nc.amount_cents) {
    const fmt = (c: number) => `$${(c / 100).toLocaleString()}`;
    changes.push({
      kind: "comp_amount",
      label: `Compensation changed: ${fmt(pc.amount_cents)} \u2192 ${fmt(nc.amount_cents)}`,
    });
  }
  if (pc.structure && nc.structure && norm(pc.structure) !== norm(nc.structure)) {
    changes.push({
      kind: "comp_structure",
      label: `Pay structure changed: ${pc.structure} \u2192 ${nc.structure}`,
    });
  }

  return changes;
}

/** Push a snapshot onto a capped version history. Newest first. */
export function pushVersion(versions: any, result: any, max = 10): any[] {
  const list = Array.isArray(versions) ? versions : [];
  return [{ at: new Date().toISOString(), result }, ...list].slice(0, max);
}
