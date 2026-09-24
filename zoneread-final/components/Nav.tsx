"use client";
import Link from "next/link";
import { IconClose } from "@/components/Icons";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/client";

const LINKS: [string, string][] = [
  ["How it works", "/"],
  ["About NIL", "/learn"],
  ["Scan a deal", "/scanner"],
  ["My Deal File", "/account"],
];
// Deliberately NOT in the public nav. Reach it by typing /admin directly.
// Hiding the link is cosmetic only, the real gate is the server-side
// passcode check in app/api/admin/route.ts.
// Shown only to signed-in users: an account page is meaningless without an account.
const AUTHED_LINKS: [string, string][] = [["Settings", "/account/settings"]];

export function Nav({ userEmail }: { userEmail: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Close the drawer on navigation.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Lock body scroll while the drawer is open.
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const signOut = async () => {
    const supabase = getSupabaseBrowser();
    if (supabase) await supabase.auth.signOut();
    setOpen(false);
    router.push("/");
    router.refresh();
  };

  const logo = (
    <Link href="/" className="flex items-center gap-3">
      <span className="font-display w-10 h-10 rounded-[10px] bg-navy text-white flex flex-col items-center justify-center font-bold text-base gap-0.5 shrink-0">
        ZR
        <span className="w-[18px] h-0.5 bg-gold rounded-sm" />
      </span>
      <span>
        <span className="font-display block text-xl font-bold leading-none">ZoneRead</span>
        <span className="block text-2xs text-faint mt-0.5">In your corner on every deal.</span>
      </span>
    </Link>
  );

  return (
    <>
      {/* NOTE: the drawer must NOT live inside this header. backdrop-filter makes an
 element the containing block for position:fixed descendants, so a drawer
 nested here resolves inset:0 to the ~73px header box instead of the
 viewport, the panel collapses and its links spill out unstyled. */}
      <header className="sticky top-0 z-50 bg-white/[0.88] backdrop-blur-md backdrop-saturate-150 text-navy border-b border-line">
        <div className="max-w-6xl mx-auto px-5 py-3 flex items-center justify-between gap-4">
          {logo}

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-5 text-sm">
            {LINKS.map(([label, href]) => (
              <Link
                key={href}
                href={href}
                className={
                  pathname === href
                    ? "text-navy font-bold border-b-2 border-navy pb-1"
                    : "text-muted hover:text-navy"
                }
              >
                {label}
              </Link>
            ))}
            {userEmail ? (
              <>
                {AUTHED_LINKS.map(([label, href]) => (
                  <Link
                    key={href}
                    href={href}
                    className={
                      pathname === href
                        ? "text-navy font-bold border-b-2 border-navy pb-1"
                        : "text-muted hover:text-navy"
                    }
                  >
                    {label}
                  </Link>
                ))}
                <button onClick={signOut} className="text-faint underline text-xs">
                  sign out
                </button>
              </>
            ) : (
              <Link
                href="/signup"
                className="bg-navy text-white rounded-full px-5 py-2.5 text-sm font-semibold"
              >
                Sign in
              </Link>
            )}
          </nav>

          {/* Mobile: hamburger only. 44px target. */}
          <button
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            aria-expanded={open}
            className="md:hidden w-11 h-11 border border-line rounded-full flex flex-col items-center justify-center gap-1 shrink-0"
          >
            <span className="w-[18px] h-0.5 bg-navy rounded-sm" />
            <span className="w-[18px] h-0.5 bg-navy rounded-sm" />
            <span className="w-[18px] h-0.5 bg-navy rounded-sm" />
          </button>
        </div>
      </header>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setOpen(false)}
          className="md:hidden fixed inset-0 z-[60] bg-[rgba(8,16,28,0.55)] flex justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[min(320px,84vw)] h-full bg-navydeep border-l border-white/10 px-4 pt-4 pb-6 flex flex-col"
          >
            <div className="flex justify-between items-center mb-2.5">
              <span className="font-mono text-2xs text-[#8FA3BC] uppercase tracking-[0.12em]">
                Menu
              </span>
              <button
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="w-10 h-10 border border-white/[0.22] rounded-lg text-[#EAF1FA] flex items-center justify-center"
              >
                <IconClose width={20} height={20} />
              </button>
            </div>
            <nav className="flex flex-col">
              {[...LINKS, ...(userEmail ? AUTHED_LINKS : [])].map(([label, href]) => (
                <Link
                  key={href}
                  href={href}
                  className={`text-left px-3.5 py-4 min-h-[52px] text-base border-l-[3px] ${pathname === href ? "bg-white/[0.06] border-gold text-[#F4F7FB] font-bold" : "border-transparent text-[#C3D1E2] font-medium"}`}
                >
                  {label}
                </Link>
              ))}
            </nav>
            <div className="mt-auto pt-4 border-t border-white/10">
              <div className="flex gap-4 mb-3.5 text-xs text-[#8FA3BC]">
                <Link href="/legal/terms">Terms</Link>
                <Link href="/legal/privacy">Privacy</Link>
              </div>
              {userEmail ? (
                <div className="flex justify-between items-center">
                  <span className="text-sm text-[#C3D1E2] truncate">{userEmail}</span>
                  <button
                    onClick={signOut}
                    className="text-[#8FA3BC] underline text-sm min-h-[44px] shrink-0 ml-3"
                  >
                    sign out
                  </button>
                </div>
              ) : (
                <Link
                  href="/signup"
                  className="block w-full text-center bg-gold text-golddark rounded-lg py-3.5 text-base font-bold min-h-[48px]"
                >
                  Sign in
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
