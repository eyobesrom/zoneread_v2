import Link from "next/link";

export function LegalShell({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <main className="max-w-3xl mx-auto px-5 py-12">
      <Link href="/" className="font-mono text-2xs text-muted uppercase tracking-[0.12em]">
        ← ZoneRead
      </Link>
      <h1 className="font-display text-[clamp(28px,4vw,40px)] font-bold tracking-tight mt-4 mb-2">
        {title}
      </h1>
      <p className="font-mono text-xs text-faint mb-8">Last updated {updated}</p>
      <div className="zr-read text-base leading-[1.65] text-ink [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-navy [&_h2]:mt-9 [&_h2]:mb-2.5 [&_p]:mb-4 [&_ul]:mb-4 [&_ul]:pl-5 [&_li]:mb-2 [&_li]:list-disc [&_strong]:font-semibold [&_a]:text-navy [&_a]:underline">
        {children}
      </div>
      <div className="mt-12 pt-6 border-t border-line flex gap-5 text-sm">
        <Link href="/legal/terms" className="text-navy underline">
          Terms of Service
        </Link>
        <Link href="/legal/privacy" className="text-navy underline">
          Privacy Policy
        </Link>
        <Link href="/" className="text-muted">
          Home
        </Link>
      </div>
    </main>
  );
}
