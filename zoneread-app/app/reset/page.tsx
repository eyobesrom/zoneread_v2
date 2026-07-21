"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/client";

export default function Reset() {
  const router = useRouter();
  const [pw, setPw] = useState(""); const [pw2, setPw2] = useState("");
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const save = async () => {
    if (pw.length < 8) { setMsg("Use at least 8 characters."); return; }
    if (pw !== pw2) { setMsg("Those don't match."); return; }
    setBusy(true); setMsg("");
    const supabase = getSupabaseBrowser();
    if (!supabase) { setMsg("Auth isn't configured yet."); setBusy(false); return; }
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) { setMsg(error.message); setBusy(false); return; }
    router.push("/account"); router.refresh();
  };
  return (
    <main className="max-w-md mx-auto px-5 py-16">
      <h1 className="font-display text-3xl font-bold tracking-tight mb-2">Set a new password</h1>
      <p className="zr-read text-[17px] text-muted leading-relaxed mb-6">Open this page from the link in your email. Choose something you don&apos;t reuse elsewhere.</p>
      <label className="block mb-3.5">
        <span className="block text-xs font-semibold text-muted mb-1.5">New password</span>
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} className="w-full px-3.5 py-3 rounded-[10px] border border-line bg-[#FBFCFE] text-sm min-h-[46px]" />
      </label>
      <label className="block mb-4">
        <span className="block text-xs font-semibold text-muted mb-1.5">Confirm new password</span>
        <input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} className="w-full px-3.5 py-3 rounded-[10px] border border-line bg-[#FBFCFE] text-sm min-h-[46px]" />
      </label>
      <button onClick={save} disabled={busy} className="w-full bg-gold text-golddark rounded-lg py-3.5 text-[15px] font-bold min-h-[48px] disabled:opacity-50">{busy ? "Saving…" : "Save new password"}</button>
      {msg && <div className="mt-3.5 px-3.5 py-2.5 bg-[#FBEAEA] border border-[#F0C5C5] rounded-[10px] text-[#A32D2D] text-[13px]">{msg}</div>}
    </main>
  );
}
