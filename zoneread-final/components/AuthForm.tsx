"use client";
import { useState } from "react";
import { PasswordField } from "@/components/PasswordField";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { getSupabaseBrowser } from "@/lib/supabase/client";

export function AuthForm({ mode }: { mode: "signin" | "signup" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Only honor a same-origin PATH (leading slash, no protocol) so ?next= can't be used
  // as an open redirect to another site.
  const rawNext = searchParams.get("next") || "";
  const next = /^\/[^/]/.test(rawNext) ? rawNext : "/account";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [pending, setPending] = useState(false);
  const [promo, setPromo] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setErr("");
    const supabase = getSupabaseBrowser();
    if (!supabase) {
      setErr("Sign-in isn't wired up yet. Add your Supabase keys to enable real accounts.");
      return;
    }
    if (mode === "signup" && !agreed) {
      setErr("Please accept the Terms and Privacy Policy to create an account.");
      return;
    }
    if (mode === "signup" && !name.trim()) {
      setErr("Add your name.");
      return;
    }
    setBusy(true);
    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: {
            name: name.trim(),
            promo_code: promo.toUpperCase().replace(/[^A-Z0-9]/g, "") || null,
          },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        },
      });
      if (error) {
        setErr(error.message);
        setBusy(false);
        return;
      }

      // Attach a promo code if we already have a session (confirmation disabled).
      const code = promo.toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (code && data.user && data.session) {
        await supabase.from("profiles").update({ promo_code: code }).eq("id", data.user.id);
      }

      // When email confirmation is ON, signUp returns a user but NO session.
      // Pushing to /account here would land them signed-out and confused.
      if (!data.session) {
        setPending(true);
        setBusy(false);
        return;
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) {
        setErr(error.message);
        setBusy(false);
        return;
      }
    }
    router.push(next);
    router.refresh();
  };

  if (pending) {
    return (
      <main className="max-w-md mx-auto px-5 py-16">
        <h1 className="font-display text-3xl font-bold tracking-tight mb-2">Confirm your email</h1>
        <p className="zr-read text-lg text-muted leading-relaxed mb-4">
          We sent a link to <strong className="text-ink">{email.trim().toLowerCase()}</strong>.
          Click it and your Deal File opens.
        </p>
        <p className="text-sm text-faint leading-relaxed">
          Nothing was charged. If it doesn&apos;t arrive in a few minutes, check spam, then try
          signing up again.
        </p>
        <Link href="/login" className="inline-block mt-6 text-navy underline text-sm">
          Back to sign in
        </Link>
      </main>
    );
  }

  return (
    <main className="max-w-md mx-auto px-5 pt-14 pb-20">
      <h1 className="font-display text-3xl font-bold tracking-tight mb-1.5">
        {mode === "signup" ? "Create your account" : "Sign in"}
      </h1>
      <p className="text-base text-muted leading-relaxed mb-6">
        Your Deal File keeps every scan, flag, and deadline in one place, and it stays here when you
        come back.
      </p>
      <div className="bg-card border border-line rounded-2xl p-6 grid gap-3.5">
        {mode === "signup" && (
          <label className="block">
            <span className="block text-xs font-semibold text-muted mb-1.5">Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jordan Carter"
              className="w-full px-3 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm"
            />
          </label>
        )}
        <label className="block">
          <span className="block text-xs font-semibold text-muted mb-1.5">Email</span>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@email.com"
            className="w-full px-3 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm"
          />
        </label>
        <label className="block">
          <span className="block text-xs font-semibold text-muted mb-1.5">Password</span>
          <PasswordField
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
            }}
            placeholder="••••••••"
            autoComplete="current-password"
            className="px-3 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm"
          />
        </label>
        {mode === "signup" && (
          <label className="block">
            <span className="block text-xs font-semibold text-muted mb-1.5">
              Promo code (optional)
            </span>
            <input
              value={promo}
              onChange={(e) => setPromo(e.target.value)}
              placeholder="From a coach or partner"
              className="w-full px-3 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm uppercase"
            />
          </label>
        )}
        {mode === "signin" && (
          <Link href="/forgot" className="text-sm text-navy underline self-start">
            Forgot your password?
          </Link>
        )}
        {mode === "signup" && (
          <label className="flex gap-2.5 items-start cursor-pointer">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-1 w-4 h-4 shrink-0"
            />
            <span className="text-sm text-muted leading-relaxed">
              I agree to the{" "}
              <Link href="/legal/terms" className="text-navy underline">
                Terms of Service
              </Link>{" "}
              and the{" "}
              <Link href="/legal/privacy" className="text-navy underline">
                Privacy Policy
              </Link>
              . If the athlete is under 18, I confirm I am their parent or legal guardian.
            </span>
          </label>
        )}
        {err && <div className="text-sm text-danger leading-relaxed">{err}</div>}
        <button
          onClick={submit}
          disabled={busy || (mode === "signup" && !agreed)}
          className="bg-gold text-golddark rounded-lg py-3 text-base font-bold mt-1 min-h-[46px] disabled:opacity-50"
        >
          {busy ? "One moment…" : mode === "signup" ? "Create account & open Deal File" : "Sign in"}
        </button>
      </div>
      <p className="text-sm text-muted mt-4">
        {mode === "signup" ? (
          <>
            Already have an account?{" "}
            <Link href="/login" className="text-teal underline">
              Sign in
            </Link>
            .
          </>
        ) : (
          <>
            New here?{" "}
            <Link href="/signup" className="text-teal underline">
              Create an account
            </Link>
            .
          </>
        )}
      </p>
    </main>
  );
}
