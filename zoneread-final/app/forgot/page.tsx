"use client";
import Link from "next/link";
import { useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/client";

export default function Forgot() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const send = async () => {
    setBusy(true);
    setMsg("");
    const supabase = getSupabaseBrowser();
    if (!supabase) {
      setMsg("Auth isn't configured yet.");
      setBusy(false);
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset`,
    });
    // Don't confirm whether an account exists, that leaks who's a customer.
    if (error && !/rate/i.test(error.message)) setMsg(error.message);
    else setSent(true);
    setBusy(false);
  };
  return (
    <main className="max-w-md mx-auto px-5 py-16">
      <h1 className="font-display text-3xl font-bold tracking-tight mb-2">Reset your password</h1>
      {sent ? (
        <>
          <p className="zr-read text-lg text-muted leading-relaxed">
            If an account exists for <strong>{email}</strong>, a reset link is on its way. The link
            expires shortly, request another if it lapses.
          </p>
          <Link href="/login" className="inline-block mt-6 text-navy underline text-sm">
            Back to sign in
          </Link>
        </>
      ) : (
        <>
          <p className="zr-read text-lg text-muted leading-relaxed mb-6">
            Enter your email and we&apos;ll send a link to set a new one. Your Deal File stays
            exactly where it is.
          </p>
          <label className="block mb-4">
            <span className="block text-xs font-semibold text-muted mb-1.5">Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@email.com"
              className="w-full px-3.5 py-3 rounded-[10px] border border-line bg-[#FBFCFE] text-sm min-h-[46px]"
            />
          </label>
          <button
            onClick={send}
            disabled={busy || !email.trim()}
            className="w-full bg-gold text-golddark rounded-lg py-3.5 text-base font-bold min-h-[48px] disabled:opacity-50"
          >
            {busy ? "Sending…" : "Send reset link"}
          </button>
          {msg && (
            <div className="mt-3.5 px-3.5 py-2.5 bg-[#FBEAEA] border border-[#F0C5C5] rounded-[10px] text-[#A32D2D] text-sm">
              {msg}
            </div>
          )}
          <Link href="/login" className="inline-block mt-6 text-navy underline text-sm">
            Back to sign in
          </Link>
        </>
      )}
    </main>
  );
}
