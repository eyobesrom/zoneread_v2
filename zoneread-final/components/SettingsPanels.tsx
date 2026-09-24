"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowser } from "@/lib/supabase/client";

const card = "bg-card border border-line rounded-2xl px-6 py-5.5 mb-4";
const h = "font-display text-lg font-bold text-navy mb-1";
const sub = "text-sm text-muted leading-relaxed mb-4";
const btn =
  "border border-line text-navy rounded-lg px-4 py-2.5 text-sm font-semibold min-h-[44px]";

function Note({ msg }: { msg: string }) {
  if (!msg) return null;
  const bad = /can't|error|failed|wrong|must|no /i.test(msg);
  return (
    <div
      className={`mt-3 px-3.5 py-2.5 rounded-[10px] text-sm font-medium inline-block ${bad ? "bg-[#FBEAEA] border border-[#F0C5C5] text-[#A32D2D]" : "bg-[#EAF6EF] border border-[#BFE3CF] text-[#1B7A50]"}`}
    >
      {msg}
    </div>
  );
}

export function ProfilePanel({ initialName, email }: { initialName: string; email: string }) {
  const [name, setName] = useState(initialName);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/account/profile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const d = await res.json();
    setMsg(d.error || "Saved.");
    setBusy(false);
  };
  return (
    <section className={card}>
      <div className={h}>Profile</div>
      <p className={sub}>
        The name we use in your Deal File and any disclosure summary you export.
      </p>
      <label className="block mb-3">
        <span className="block text-xs font-semibold text-muted mb-1.5">Name</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full max-w-sm px-3 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm min-h-[44px]"
        />
      </label>
      <label className="block mb-4">
        <span className="block text-xs font-semibold text-muted mb-1.5">Email</span>
        <input
          value={email}
          disabled
          className="w-full max-w-sm px-3 py-2.5 rounded-[10px] border border-line bg-[#F1F4F8] text-sm text-muted min-h-[44px]"
        />
        <span className="block text-xs text-faint mt-1.5">
          Email changes aren&apos;t self-serve yet, contact support and we&apos;ll move it.
        </span>
      </label>
      <button
        onClick={save}
        disabled={busy}
        className="bg-navy text-white rounded-lg px-5 py-2.5 text-sm font-semibold min-h-[44px]"
      >
        {busy ? "Saving…" : "Save changes"}
      </button>
      <Note msg={msg} />
    </section>
  );
}

export function SecurityPanel({ email }: { email: string }) {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const reset = async () => {
    setBusy(true);
    setMsg("");
    const supabase = getSupabaseBrowser();
    if (!supabase) {
      setMsg("Auth isn't configured yet.");
      setBusy(false);
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset`,
    });
    setMsg(error ? error.message : "Check your email for a reset link.");
    setBusy(false);
  };
  return (
    <section className={card}>
      <div className={h}>Security</div>
      <p className={sub}>
        We&apos;ll email you a link to set a new password. Your contracts stay where they are.
      </p>
      <button onClick={reset} disabled={busy} className={btn}>
        {busy ? "Sending…" : "Send password reset email"}
      </button>
      <Note msg={msg} />
    </section>
  );
}

export function BillingPanel({
  hasBilling,
  planLabel,
  purchases,
}: {
  hasBilling: boolean;
  planLabel: string;
  purchases: { label: string; date: string; amount: string }[];
}) {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const portal = async () => {
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/stripe/portal", { method: "POST" });
    const d = await res.json();
    if (d.url) {
      window.location.href = d.url;
      return;
    }
    setMsg(d.error || "Couldn't open billing.");
    setBusy(false);
  };
  return (
    <section className={card}>
      <div className={h}>Billing &amp; payment method</div>
      <p className={sub}>
        Your card, receipts, and subscription live with Stripe, our payment processor. ZoneRead
        never stores your card number.
      </p>
      <div className="flex items-center justify-between gap-3 flex-wrap border border-line rounded-xl px-4 py-3.5 mb-4">
        <div>
          <div className="font-mono text-2xs text-faint uppercase tracking-[0.1em]">
            Current plan
          </div>
          <div className="text-base font-semibold text-ink mt-0.5">{planLabel}</div>
        </div>
        {hasBilling ? (
          <button onClick={portal} disabled={busy} className={btn}>
            {busy ? "Opening…" : "Manage payment method & receipts"}
          </button>
        ) : (
          <span className="text-sm text-muted">
            No billing account yet, it appears here after your first purchase.
          </span>
        )}
      </div>
      {purchases.length > 0 && (
        <>
          <div className="font-mono text-2xs text-faint uppercase tracking-[0.1em] mb-2">
            Purchase history
          </div>
          <div className="border border-line rounded-xl overflow-hidden">
            {purchases.map((p, i) => (
              <div
                key={i}
                className={`flex justify-between gap-3 px-4 py-3 text-sm ${i ? "border-t border-line" : ""}`}
              >
                <span className="text-ink font-medium">{p.label}</span>
                <span className="text-muted">{p.date}</span>
                <span className="text-ink font-semibold">{p.amount}</span>
              </div>
            ))}
          </div>
          <p className="text-xs text-faint mt-2.5">
            Itemised invoices and card details are in the Stripe portal above.
          </p>
        </>
      )}
      <Note msg={msg} />
    </section>
  );
}

export function DataPanel() {
  return (
    <section className={card}>
      <div className={h}>Your data</div>
      <p className={sub}>
        Download everything ZoneRead holds about you: your profile, every contract you&apos;ve
        submitted, every analysis, and your purchase records, as a machine-readable file.
      </p>
      <a href="/api/account/export" className={`${btn} inline-block`}>
        Download my data
      </a>
    </section>
  );
}

export function DangerPanel() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const del = async () => {
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/account/delete", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ confirm }),
    });
    const d = await res.json();
    if (d.ok) {
      const s = getSupabaseBrowser();
      if (s) await s.auth.signOut();
      router.push("/");
      router.refresh();
      return;
    }
    setMsg(d.error || "Couldn't delete the account.");
    setBusy(false);
  };
  return (
    <section className="bg-card border border-[#F0C5C5] rounded-2xl px-6 py-5.5">
      <div className="font-display text-lg font-bold text-[#A32D2D] mb-1">Delete account</div>
      <p className={sub}>
        Permanently removes your profile and every contract and analysis in your Deal File. This
        can&apos;t be undone. If you have an active subscription, cancel it in the billing portal
        first. Payment records are kept where the law requires, de-linked from you.
      </p>
      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="border border-[#D64545] text-[#A32D2D] rounded-lg px-4 py-2.5 text-sm font-semibold min-h-[44px]"
        >
          Delete my account
        </button>
      ) : (
        <div>
          <label className="block mb-3">
            <span className="block text-xs font-semibold text-muted mb-1.5">
              Type DELETE to confirm
            </span>
            <input
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="DELETE"
              className="w-full max-w-[220px] px-3 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm min-h-[44px]"
            />
          </label>
          <div className="flex gap-2.5 flex-wrap">
            <button
              onClick={del}
              disabled={busy || confirm.trim().toUpperCase() !== "DELETE"}
              className="bg-[#D64545] text-white rounded-lg px-5 py-2.5 text-sm font-bold min-h-[44px] disabled:opacity-50"
            >
              {busy ? "Deleting…" : "Permanently delete"}
            </button>
            <button
              onClick={() => {
                setOpen(false);
                setConfirm("");
                setMsg("");
              }}
              className={btn}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      <Note msg={msg} />
    </section>
  );
}
