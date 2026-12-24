'use client';

import React from 'react';

export function SkeletonLoader() {
  return (
    <div
      className="w-full space-y-6 animate-pulse"
      role="status"
      aria-live="polite"
      aria-label="Loading exchange rate desk"
    >
      <span className="sr-only">Loading exchange rates and historical series…</span>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-6 bg-[#e3dfd6] rounded-lg w-72 max-w-full" />
          <div className="h-4 bg-[#e8e4dc] rounded-md w-56 max-w-full" />
        </div>
        <div className="h-9 bg-[#e8e4dc] rounded-xl w-44" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 space-y-5">
          <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border-hairline)] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="h-4 bg-[#e8e4dc] rounded w-36" />
              <div className="h-6 bg-[#e8e4dc] rounded-full w-28" />
            </div>
            <div className="h-12 bg-[var(--well)] rounded-xl" />
            <div className="h-12 bg-[#e8e4dc] rounded-xl w-4/5" />
            <div className="h-3 bg-[var(--well)] rounded-full w-full" />
            <div className="grid grid-cols-3 gap-2.5 pt-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 bg-[var(--well)] rounded-xl" />
              ))}
            </div>
          </div>

          <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border-hairline)] p-5 space-y-3">
            <div className="h-4 bg-[#e8e4dc] rounded w-48" />
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-14 bg-[var(--well)] rounded-xl" />
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 bg-[var(--surface)] rounded-2xl border border-[var(--border-hairline)] p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
            <div className="h-5 bg-[#e8e4dc] rounded w-44" />
            <div className="h-9 bg-[var(--well)] rounded-xl w-28" />
          </div>
          <div className="h-24 bg-[var(--well)] rounded-xl" />
          <div className="flex gap-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-8 bg-[var(--well)] rounded-lg flex-1" />
            ))}
          </div>
          <div className="h-28 bg-[var(--accent-soft)] rounded-xl" />
          <div className="h-20 bg-[var(--well)] rounded-xl" />
        </div>
      </div>
    </div>
  );
}
