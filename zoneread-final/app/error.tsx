"use client";
import Link from "next/link";
import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="max-w-lg mx-auto px-5 py-20 text-center">
      <div className="font-mono text-2xs text-faint uppercase tracking-[0.14em] mb-3">
        Something broke
      </div>
      <h1 className="font-display text-[clamp(24px,3.6vw,32px)] font-bold tracking-tight mb-3">
        That didn&apos;t work.
      </h1>
      <p className="zr-read text-lg text-muted leading-relaxed mb-7">
        An error on our end, not yours. Nothing in your Deal File was changed. Try again, if it
        keeps happening, contact support{error?.digest ? ` and quote ${error.digest}` : ""}.
      </p>
      <div className="flex gap-3 justify-center flex-wrap">
        <button
          onClick={reset}
          className="bg-gold text-golddark rounded-lg px-6 py-3 text-sm font-bold min-h-[44px]"
        >
          Try again
        </button>
        <Link
          href="/"
          className="border border-navy text-navy rounded-lg px-6 py-3 text-sm font-semibold min-h-[44px]"
        >
          Home
        </Link>
      </div>
    </main>
  );
}
