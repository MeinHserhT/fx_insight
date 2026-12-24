import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center ledger-surface text-[var(--ink)] px-4 text-center">
      <div className="max-w-md w-full bg-[var(--surface)] border border-[var(--border-hairline)] rounded-2xl p-8 shadow-sm space-y-4">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-[var(--accent)]">
          404 · Route Not Found
        </p>
        <h1 className="text-2xl font-bold font-heading text-[var(--ink)]">
          This desk page does not exist
        </h1>
        <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
          The requested path could not be found. Return to the spot converter and historical rate view.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 bg-[var(--accent)] text-white rounded-xl text-sm font-semibold hover:bg-[var(--accent-hover)] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Spot Desk</span>
        </Link>
      </div>
    </main>
  );
}
