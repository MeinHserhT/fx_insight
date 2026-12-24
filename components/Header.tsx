'use client';

import React from 'react';
import { RefreshCw, Clock, ArrowRightLeft, Radio, AlertTriangle } from 'lucide-react';

export type FeedStatus = 'live' | 'partial' | 'offline' | 'loading';

interface HeaderProps {
  lastUpdated: string | null;
  isLoading: boolean;
  onRefresh: () => void;
  source: string;
  feedStatus?: FeedStatus;
  activeSection?: string;
  onNavigateSection?: (sectionId: string) => void;
  baseCode?: string;
  quoteCode?: string;
  baseFlag?: string;
  quoteFlag?: string;
}

const NAV_ITEMS = [
  { id: 'section-1', label: 'Spot & Converter', shortLabel: 'Convert' },
  { id: 'section-2', label: 'Historical Chart', shortLabel: 'Chart' },
  { id: 'section-3', label: 'Providers', shortLabel: 'Providers' },
  { id: 'section-4', label: 'Currency Matrix', shortLabel: 'Matrix' },
];

export function Header({
  lastUpdated,
  isLoading,
  onRefresh,
  source,
  feedStatus = 'loading',
  activeSection = 'section-1',
  onNavigateSection,
  baseCode = 'MYR',
  quoteCode = 'VND',
  baseFlag = '🇲🇾',
  quoteFlag = '🇻🇳',
}: HeaderProps) {
  const formattedTime = lastUpdated
    ? new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date(lastUpdated))
    : 'Pending';

  const statusMeta = (() => {
    if (feedStatus === 'loading') {
      return {
        label: 'Connecting',
        cls: 'text-[var(--ink-secondary)]',
        dot: 'bg-[var(--ink-muted)] animate-pulse',
        icon: 'pulse' as const,
      };
    }
    if (feedStatus === 'offline') {
      return {
        label: 'Offline Benchmark',
        cls: 'text-[var(--warn)]',
        dot: 'bg-[var(--warn)]',
        icon: 'warn' as const,
      };
    }
    if (feedStatus === 'partial') {
      return {
        label: 'Live Spot · Ref. Curve',
        cls: 'text-[var(--info)]',
        dot: 'bg-[var(--info)]',
        icon: 'live' as const,
      };
    }
    return {
      label: 'Live Interbank',
      cls: 'text-[var(--gain)]',
      dot: 'bg-[var(--gain)]',
      icon: 'live' as const,
    };
  })();

  const handleNav = (id: string, e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (onNavigateSection) {
      onNavigateSection(id);
    } else {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="w-full bg-[var(--canvas)]/92 backdrop-blur-md border-b border-[var(--border-hairline)] sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[60px] flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand & Honest Feed Status */}
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <div className="w-8 h-8 bg-[var(--accent)] rounded-lg flex items-center justify-center shrink-0 text-white shadow-xs">
            <ArrowRightLeft className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold font-heading tracking-tight text-[var(--ink)] uppercase whitespace-nowrap">
                Forex<span className="text-[var(--accent)]">Sync</span>
              </span>
              <span className="text-[11px] px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] font-semibold border border-[var(--accent-border)] font-mono whitespace-nowrap hidden sm:inline-flex items-center gap-1">
                <span aria-hidden="true">{baseFlag}</span>
                <span>{baseCode}</span>
                <span aria-hidden="true">/</span>
                <span aria-hidden="true">{quoteFlag}</span>
                <span>{quoteCode}</span>
              </span>
            </div>
            <p
              className={`text-[11px] font-medium flex items-center gap-1 leading-tight whitespace-nowrap ${statusMeta.cls}`}
              title={source}
            >
              {statusMeta.icon === 'warn' ? (
                <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
              ) : (
                <Radio className="w-3 h-3 shrink-0" aria-hidden="true" />
              )}
              <span>{statusMeta.label}</span>
            </p>
          </div>
        </div>

        {/* Desktop Navigation */}
        <nav
          aria-label="Primary sections"
          className="hidden md:flex items-center gap-1 bg-[var(--surface)] p-1 rounded-xl border border-[var(--border-hairline)] shadow-xs"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={(e) => handleNav(item.id, e)}
                aria-current={isActive ? 'location' : undefined}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[var(--accent)] text-white shadow-xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--well)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Timestamp & Refresh Control */}
        <div className="flex items-center justify-end gap-2 shrink-0">
          <div
            className="hidden lg:flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)] bg-[var(--surface)] px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)]"
            title={lastUpdated ? `Last updated: ${new Date(lastUpdated).toLocaleString()}` : 'Waiting for data'}
          >
            <Clock className="w-3.5 h-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
            <span className="font-mono text-[var(--ink-secondary)] tabular-nums" suppressHydrationWarning>
              {formattedTime}
            </span>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            id="btn-refresh-rates"
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded-lg bg-[var(--surface)] hover:bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-strong)] hover:border-[var(--accent-border)] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed whitespace-nowrap"
            title="Refresh exchange rates"
            aria-label={isLoading ? 'Refreshing exchange rates' : 'Refresh exchange rates'}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{isLoading ? 'Updating' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Mobile Compact Section Strip */}
      <nav
        aria-label="Mobile sections"
        className="md:hidden border-t border-[var(--border-hairline)] bg-[var(--surface)]/95 px-2 grid grid-cols-4 gap-1"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={`mob-${item.id}`}
              type="button"
              onClick={(e) => handleNav(item.id, e)}
              aria-current={isActive ? 'location' : undefined}
              className={`min-h-[44px] px-1 text-xs font-semibold flex items-center justify-center border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent-soft)]/50'
                  : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              {item.shortLabel}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
