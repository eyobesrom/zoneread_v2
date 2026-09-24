import Link from "next/link";
export default function NotFound() {
  return (
    <main className="max-w-lg mx-auto px-5 py-20 text-center">
      <div className="font-mono text-2xs text-faint uppercase tracking-[0.14em] mb-3">404</div>
      <h1 className="font-display text-[clamp(26px,4vw,36px)] font-bold tracking-tight mb-3">
        This page isn&apos;t here.
      </h1>
      <p className="zr-read text-lg text-muted leading-relaxed mb-7">
        The link may be old, or the page may have moved. Your Deal File is safe either way.
      </p>
      <div className="flex gap-3 justify-center flex-wrap">
        <Link
          href="/"
          className="bg-gold text-golddark rounded-lg px-6 py-3 text-sm font-bold min-h-[44px]"
        >
          Home
        </Link>
        <Link
          href="/learn"
          className="border border-navy text-navy rounded-lg px-6 py-3 text-sm font-semibold min-h-[44px]"
        >
          About NIL, free
        </Link>
        <Link
          href="/account"
          className="border border-line text-muted rounded-lg px-6 py-3 text-sm font-semibold min-h-[44px]"
        >
          My Deal File
        </Link>
      </div>
    </main>
  );
}
