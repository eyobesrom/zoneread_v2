"use client";
import { useState } from "react";
import { PasswordField } from "@/components/PasswordField";

export default function Admin() {
  const [pass, setPass] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [tab, setTab] = useState<"dash" | "partners">("dash");
  const [promos, setPromos] = useState<any[]>([]);
  const [an, setAn] = useState<any>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState({
    partner: "",
    code: "",
    discount_pct: "",
    commission_pct: "",
    note: "",
  });

  const call = async (action: string, payload?: any) => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ passcode: pass, action, payload }),
      });
      const data = await res.json();
      if (data.error) {
        setErr(data.error);
        return false;
      }
      setErr("");
      setPromos(data.promos || []);
      if (data.analytics) setAn(data.analytics);
      return true;
    } finally {
      setBusy(false);
    }
  };

  const unlock = async () => {
    if (await call("load")) setUnlocked(true);
  };
  const add = async () => {
    if (await call("create", draft))
      setDraft({ partner: "", code: "", discount_pct: "", commission_pct: "", note: "" });
  };

  if (!unlocked) {
    return (
      <main className="max-w-sm mx-auto px-5 pt-14 pb-24">
        <h1 className="font-display text-2xl font-bold mb-2">Admin console</h1>
        <p className="text-sm text-muted mb-5">Manage promo codes and partner attribution.</p>
        <div className="bg-card border border-line rounded-2xl p-6 grid gap-3">
          <PasswordField
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            placeholder="Passcode"
            onKeyDown={(e) => {
              if (e.key === "Enter") unlock();
            }}
            className="px-3 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm"
          />
          <button
            onClick={unlock}
            className="bg-navy text-white rounded-full py-3 text-base font-bold"
          >
            Unlock
          </button>
          {err && <span className="text-xs text-danger">{err}</span>}
        </div>
      </main>
    );
  }

  const totals = promos.reduce(
    (a, p) => ({
      signups: a.signups + p.signups,
      members: a.members + p.members,
      mrr: a.mrr + p.mrr,
      commission: a.commission + p.commission,
    }),
    { signups: 0, members: 0, mrr: 0, commission: 0 }
  );

  const Metric = ({ v, l, c, sub }: { v: any; l: string; c?: string; sub?: string }) => (
    <div className="bg-card border border-line rounded-xl px-4 py-3.5">
      <div
        className="font-display text-2xl font-bold leading-none"
        style={{ color: c || "#14263F" }}
      >
        {v}
      </div>
      <div className="text-xs text-muted mt-1">{l}</div>
      {sub && <div className="text-2xs text-faint mt-0.5">{sub}</div>}
    </div>
  );

  const Bar = ({ pct, color }: { pct: number; color: string }) => (
    <div className="h-1.5 rounded-full bg-[#EDF1F7] overflow-hidden mt-2">
      <div
        className="h-full rounded-full"
        style={{ width: `${Math.min(100, pct)}%`, background: color }}
      />
    </div>
  );

  const h = an?.headline;

  return (
    <main className="max-w-6xl mx-auto px-5 pt-8 pb-24">
      <div className="flex items-center justify-between gap-3 mb-1 flex-wrap">
        <h1 className="font-display text-2xl font-bold">ZoneRead, Admin</h1>
        <button
          onClick={() => call("analytics")}
          disabled={busy}
          className="text-xs border border-line rounded-full px-3.5 py-1.5 hover:bg-[#F5F8FC] disabled:opacity-50"
        >
          {busy ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <div className="flex gap-1.5 mt-4 mb-6">
        {(
          [
            ["dash", "Founding 25"],
            ["partners", "Partners"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`text-sm font-bold rounded-full px-4 py-2 ${tab === k ? "bg-navy text-white" : "border border-line text-muted hover:bg-[#F5F8FC]"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {err && <div className="text-xs text-danger mb-4">{err}</div>}

      {tab === "dash" &&
        (!an ? (
          <div className="text-sm text-muted">No analytics yet, hit Refresh.</div>
        ) : an.error ? (
          <div className="text-sm text-danger">
            Analytics error: {an.error}. Have you run <code>migration-analytics.sql</code>?
          </div>
        ) : (
          <>
            <div className="bg-navy text-white rounded-2xl p-5 mb-5">
              <div className="text-2xs font-mono tracking-[0.16em] text-[#E8B93B] mb-3">
                THE GATE, DO PEOPLE COME BACK?
              </div>
              <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(170px,1fr))]">
                <div>
                  <div className="font-display text-4xl font-bold leading-none">{h.returnPct}%</div>
                  <div className="text-xs text-[#9DB4CE] mt-1.5">Came back on another day</div>
                  <div className="text-2xs text-[#6E88A6] mt-0.5">
                    {h.returned} of {h.founding.count}
                  </div>
                </div>
                <div>
                  <div className="font-display text-4xl font-bold leading-none">
                    {h.secondScanPct}%
                  </div>
                  <div className="text-xs text-[#9DB4CE] mt-1.5">Scanned a second deal</div>
                  <div className="text-2xs text-[#6E88A6] mt-0.5">
                    {h.twoPlusScans} of {h.founding.count}
                  </div>
                </div>
                <div>
                  <div className="font-display text-4xl font-bold leading-none">
                    {h.activationPct}%
                  </div>
                  <div className="text-xs text-[#9DB4CE] mt-1.5">Ran at least one read</div>
                  <div className="text-2xs text-[#6E88A6] mt-0.5">
                    {h.activated} of {h.founding.count}
                  </div>
                </div>
                <div>
                  <div className="font-display text-4xl font-bold leading-none">
                    {h.founding.count}
                    <span className="text-xl text-[#6E88A6]">/{h.founding.target}</span>
                  </div>
                  <div className="text-xs text-[#9DB4CE] mt-1.5">Founding cohort</div>
                  <Bar pct={(h.founding.count / h.founding.target) * 100} color="#E8B93B" />
                </div>
              </div>
            </div>

            <div className="grid gap-3 mb-5 [grid-template-columns:repeat(auto-fit,minmax(150px,1fr))]">
              <Metric v={h.totalScans} l="Total reads" />
              <Metric v={h.scansPerUser} l="Reads per account" />
              <Metric
                v={h.chatPct + "%"}
                l="Asked a question"
                c="#1F9E94"
                sub={`${h.chatted} accounts`}
              />
              <Metric v={h.revisits} l="Deal File revisits" c="#1F9E94" />
              <Metric
                v={h.medianTTF === null ? ", " : `${h.medianTTF}h`}
                l="Median time to first read"
              />
              <Metric v={h.visitors7} l="Visitors (7d)" />
              <Metric v={h.wau} l="Weekly active" c="#B8860B" />
              <Metric v={h.stickiness + "%"} l="Stickiness (DAU/MAU)" c="#B8860B" />
            </div>

            <div className="bg-card border border-line rounded-xl p-5 mb-5">
              <div className="text-sm font-bold text-navy mb-1">Retention</div>
              <p className="text-2xs text-faint mb-4">
                Of accounts old enough to qualify, how many were still active N days after signing
                up.
              </p>
              <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(140px,1fr))]">
                {an.retention.map((r: any) => (
                  <div key={r.n}>
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs text-muted">Day {r.n}</span>
                      <span className="font-display text-lg font-bold text-navy">
                        {r.eligible ? r.pct + "%" : ", "}
                      </span>
                    </div>
                    <Bar pct={r.pct} color="#0E6E66" />
                    <div className="text-2xs text-faint mt-1">
                      {r.kept} of {r.eligible} eligible
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-card border border-line rounded-xl p-5 mb-5">
              <div className="text-sm font-bold text-navy mb-3">Last 30 days</div>
              <div className="flex items-end gap-[3px] h-24">
                {an.series.map((d: any) => {
                  const max = Math.max(
                    1,
                    ...an.series.map((x: any) => Math.max(x.visitors, x.scans))
                  );
                  return (
                    <div
                      key={d.d}
                      className="flex-1 flex flex-col justify-end gap-[2px]"
                      title={`${d.d} · ${d.visitors} visitors · ${d.scans} reads · ${d.signups} signups`}
                    >
                      <div
                        style={{ height: `${(d.scans / max) * 100}%`, background: "#0E6E66" }}
                        className="rounded-sm min-h-[1px]"
                      />
                      <div
                        style={{ height: `${(d.visitors / max) * 100}%`, background: "#D4DEEA" }}
                        className="rounded-sm min-h-[1px]"
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-4 mt-3 text-2xs text-muted">
                <span className="flex items-center gap-1.5">
                  <i
                    className="w-2.5 h-2.5 rounded-sm inline-block"
                    style={{ background: "#0E6E66" }}
                  />
                  Reads
                </span>
                <span className="flex items-center gap-1.5">
                  <i
                    className="w-2.5 h-2.5 rounded-sm inline-block"
                    style={{ background: "#D4DEEA" }}
                  />
                  Visitors
                </span>
              </div>
            </div>

            <div className="grid gap-4 mb-5 [grid-template-columns:repeat(auto-fit,minmax(260px,1fr))]">
              <div className="bg-card border border-line rounded-xl p-5">
                <div className="text-sm font-bold text-navy mb-3">What the reads are finding</div>
                <div className="flex gap-6 mb-3">
                  <div>
                    <div className="font-display text-2xl font-bold text-navy">{an.avgFlags}</div>
                    <div className="text-2xs text-muted">avg flags</div>
                  </div>
                  <div>
                    <div className="font-display text-2xl font-bold" style={{ color: "#C0392B" }}>
                      {an.avgMajors}
                    </div>
                    <div className="text-2xs text-muted">avg major</div>
                  </div>
                </div>
                {Object.entries(an.verdicts)
                  .sort((a: any, b: any) => b[1] - a[1])
                  .slice(0, 5)
                  .map(([k, v]: any) => (
                    <div key={k} className="flex justify-between text-xs py-1 border-t border-line">
                      <span className="text-muted">{k}</span>
                      <span className="font-bold text-navy">{v}</span>
                    </div>
                  ))}
              </div>
              <div className="bg-card border border-line rounded-xl p-5">
                <div className="text-sm font-bold text-navy mb-3">Where they're coming from</div>
                {Object.entries(an.states)
                  .sort((a: any, b: any) => b[1] - a[1])
                  .slice(0, 8)
                  .map(([k, v]: any) => (
                    <div key={k} className="flex justify-between text-xs py-1 border-t border-line">
                      <span className="text-muted">{k}</span>
                      <span className="font-bold text-navy">{v}</span>
                    </div>
                  ))}
                {!Object.keys(an.states).length && (
                  <div className="text-xs text-faint">No state data yet.</div>
                )}
              </div>
            </div>

            <div className="bg-card border border-line rounded-xl overflow-hidden">
              <div className="px-5 pt-5 pb-3">
                <div className="text-sm font-bold text-navy">The Founding 25</div>
                <p className="text-2xs text-faint mt-0.5">
                  Earliest accounts first. &quot;Days&quot; is how many separate days they showed
                  up.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-muted border-y border-line bg-[#FAFCFE]">
                      <th className="px-4 py-2.5 font-semibold">Account</th>
                      <th className="px-3 py-2.5 font-semibold">Code</th>
                      <th className="px-3 py-2.5 font-semibold">Reads</th>
                      <th className="px-3 py-2.5 font-semibold">Days</th>
                      <th className="px-3 py-2.5 font-semibold">Qs</th>
                      <th className="px-3 py-2.5 font-semibold">Back?</th>
                      <th className="px-3 py-2.5 font-semibold">Last seen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {an.cohort.map((c: any, i: number) => (
                      <tr key={i} className="border-b border-line last:border-0">
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-navy">{c.name || ", "}</div>
                          <div className="text-2xs text-faint">{c.email}</div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-2xs text-muted">
                          {c.promo || ", "}
                        </td>
                        <td className="px-3 py-2.5 font-bold text-navy">{c.scans}</td>
                        <td className="px-3 py-2.5">{c.days}</td>
                        <td className="px-3 py-2.5">{c.chat || ", "}</td>
                        <td className="px-3 py-2.5">
                          <span
                            className="rounded-full px-2 py-0.5 text-2xs font-bold text-white"
                            style={{ background: c.returned ? "#0E6E66" : "#B9C4D2" }}
                          >
                            {c.returned ? "YES" : "no"}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-muted">
                          {c.lastSeenDays === null
                            ? ", "
                            : c.lastSeenDays === 0
                              ? "today"
                              : `${c.lastSeenDays}d ago`}
                        </td>
                      </tr>
                    ))}
                    {!an.cohort.length && (
                      <tr>
                        <td colSpan={7} className="px-4 py-6 text-center text-faint">
                          No accounts yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ))}

      {tab === "partners" && (
        <>
          <p className="text-sm text-muted mb-5">
            Codes bring families into the founding cohort. Attribution is tracked here so you know
            which ambassadors are actually delivering.
          </p>
          <div className="grid gap-3 mb-6 [grid-template-columns:repeat(auto-fit,minmax(150px,1fr))]">
            <Metric v={promos.filter((p) => p.status === "active").length} l="Active codes" />
            <Metric v={totals.signups} l="Attributed sign-ups" c="#1F9E94" />
            <Metric v={totals.members} l="Paid members" />
            <Metric v={"$" + totals.mrr.toLocaleString()} l="Attributed MRR (est.)" />
          </div>

          <div className="bg-card border border-line rounded-xl p-5 mb-6">
            <div className="text-sm font-bold text-navy mb-3">New code</div>
            <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(150px,1fr))]">
              {(["partner", "code", "note"] as const).map((k) => (
                <input
                  key={k}
                  value={(draft as any)[k]}
                  onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
                  placeholder={
                    k === "partner" ? "Ambassador name" : k === "code" ? "CODE" : "Note (optional)"
                  }
                  className="px-3 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm"
                />
              ))}
              <button
                onClick={add}
                disabled={busy}
                className="bg-navy text-white rounded-full py-2.5 px-5 text-sm font-bold disabled:opacity-50"
              >
                Create
              </button>
            </div>
            <p className="text-2xs text-faint mt-3">
              Founding phase is free access, not a discount, leave the percentages alone unless
              billing is live.
            </p>
          </div>

          <div className="bg-card border border-line rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-muted border-b border-line bg-[#FAFCFE]">
                    <th className="px-4 py-2.5 font-semibold">Code</th>
                    <th className="px-3 py-2.5 font-semibold">Ambassador</th>
                    <th className="px-3 py-2.5 font-semibold">Sign-ups</th>
                    <th className="px-3 py-2.5 font-semibold">Members</th>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                    <th className="px-3 py-2.5"></th>
                  </tr>
                </thead>
                <tbody>
                  {promos.map((p) => (
                    <tr key={p.id} className="border-b border-line last:border-0">
                      <td className="px-4 py-2.5 font-mono font-bold text-navy">{p.code}</td>
                      <td className="px-3 py-2.5">{p.partner}</td>
                      <td className="px-3 py-2.5 font-bold" style={{ color: "#1F9E94" }}>
                        {p.signups}
                      </td>
                      <td className="px-3 py-2.5">{p.members}</td>
                      <td className="px-3 py-2.5">
                        <span
                          className="rounded-full px-2 py-0.5 text-2xs font-bold text-white"
                          style={{ background: p.status === "active" ? "#0E6E66" : "#B9C4D2" }}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <button
                          onClick={() => call("toggle", { id: p.id })}
                          className="text-xs text-muted hover:text-navy mr-3"
                        >
                          Toggle
                        </button>
                        <button
                          onClick={() => call("remove", { id: p.id })}
                          className="text-xs text-danger"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {!promos.length && (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-faint">
                        No codes yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
