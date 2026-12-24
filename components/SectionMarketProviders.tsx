'use client';

import React, { useState, useMemo } from 'react';
import {
  Layers,
  ArrowUpDown,
  Filter,
  Clock,
  Info,
  CreditCard,
  Building2,
  Store,
  Smartphone,
  Award,
} from 'lucide-react';
import { MarketProvider } from '@/lib/types';

export const APP_BRAND_COLORS: Record<
  string,
  { c1: string; c2: string; text: string; bg: string; border: string }
> = {
  wise: { c1: '#9FE870', c2: '#163300', text: '#163300', bg: '#F2FCE8', border: '#9FE870' },
  xe: { c1: '#0052FF', c2: '#002D80', text: '#0037A6', bg: '#EFF4FF', border: '#93B4FF' },
  remitly: { c1: '#0F1B4C', c2: '#00C389', text: '#0F1B4C', bg: '#ECFDF5', border: '#6EE7B7' },
  worldremit: { c1: '#660066', c2: '#FF4F00', text: '#660066', bg: '#FDF2F8', border: '#E5A3C6' },
  western_union: { c1: '#FFDD00', c2: '#111827', text: '#111827', bg: '#FEFCE8', border: '#E5C600' },
  touch_n_go: { c1: '#0055A5', c2: '#FFD100', text: '#004485', bg: '#EFF6FF', border: '#93C5FD' },
  ria: { c1: '#FF6600', c2: '#0A1E3F', text: '#9A3412', bg: '#FFF7ED', border: '#FDBA74' },
  maybank: { c1: '#FFC800', c2: '#1F2937', text: '#78350F', bg: '#FEF3C7', border: '#F59E0B' },
  cimb: { c1: '#ED1B24', c2: '#7A0019', text: '#991B1B', bg: '#FEF2F2', border: '#FCA5A5' },
  vietcombank: { c1: '#008853', c2: '#004C2E', text: '#065F46', bg: '#ECFDF5', border: '#6EE7B7' },
  merchantrade: { c1: '#E31B23', c2: '#F7931E', text: '#991B1B', bg: '#FFF1F2', border: '#FDA4AF' },
  sunway_money: { c1: '#003399', c2: '#FF6600', text: '#003399', bg: '#EFF6FF', border: '#93C5FD' },
};

interface SectionMarketProvidersProps {
  providers: MarketProvider[];
  midMarketRate: number;
  liveMYRtoVND?: number;
  baseCode?: string;
  quoteCode?: string;
  baseFlag?: string;
  quoteFlag?: string;
  baseRateToMYR?: number;
}

const HIGH_DENOM = new Set(['VND', 'IDR', 'KRW', 'JPY']);

function formatProviderCurrency(val: number, code: string): string {
  if (!Number.isFinite(val)) return `0 ${code}`;
  if (HIGH_DENOM.has(code)) {
    return `${Math.round(val).toLocaleString('en-US')} ${code}`;
  }
  if (Math.abs(val) > 0 && Math.abs(val) < 1) {
    return `${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} ${code}`;
  }
  return `${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${code}`;
}

function formatRateDisplay(val: number, quoteCode: string): string {
  if (!Number.isFinite(val)) return '0.00';
  if (quoteCode === 'VND' || quoteCode === 'IDR') {
    return val.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
  }
  if (quoteCode === 'KRW' || quoteCode === 'JPY') {
    return val.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  }
  if (val >= 100) {
    return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  if (val < 0.01) {
    return val.toFixed(6);
  }
  return val.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
}

function computeProviderPayout(
  sendAmount: number,
  provider: MarketProvider,
  crossRate: number,
  baseRateToMYR: number,
  myrVndBenchmark: number
) {
  const safeBaseToMyr = baseRateToMYR > 0 ? baseRateToMYR : 1;
  const feeInBase = provider.fixedFeeMYR / safeBaseToMyr;
  const percentageFee = sendAmount * (provider.variableFeePct / 100);
  const totalFee = sendAmount > 0 ? feeInBase + percentageFee : 0;

  // Respect explicit spreadMarginPct (including 0%); otherwise derive true spread from effectiveRate
  const spreadMarginPct =
    provider.spreadMarginPct !== undefined
      ? Math.max(0, provider.spreadMarginPct)
      : myrVndBenchmark > 0 && provider.effectiveRate > 0
      ? Math.max(0, (1 - provider.effectiveRate / myrVndBenchmark) * 100)
      : 0;

  const effectiveProviderRate = crossRate * (1 - spreadMarginPct / 100);
  const netConverted = Math.max(0, sendAmount - totalFee);
  const payout = netConverted * effectiveProviderRate;
  const benchmarkPayout = sendAmount * crossRate;
  const diff = payout - benchmarkPayout;
  const totalCostBase = crossRate > 0 ? Math.max(0, (benchmarkPayout - payout) / crossRate) : 0;

  return {
    totalFee,
    feeInBase,
    effectiveProviderRate,
    payout,
    benchmarkPayout,
    diff,
    spreadMarginPct,
    totalCostBase,
  };
}

function getCategoryIcon(type: string) {
  const cls = 'w-3.5 h-3.5 shrink-0 text-[var(--ink-muted)]';
  switch (type) {
    case 'app':
    case 'wallet':
      return <Smartphone className={cls} aria-hidden="true" />;
    case 'bank':
      return <Building2 className={cls} aria-hidden="true" />;
    case 'cash':
      return <CreditCard className={cls} aria-hidden="true" />;
    case 'booth':
      return <Store className={cls} aria-hidden="true" />;
    default:
      return <Layers className={cls} aria-hidden="true" />;
  }
}

export function SectionMarketProviders({
  providers,
  midMarketRate,
  liveMYRtoVND = 6436.9,
  baseCode = 'MYR',
  quoteCode = 'VND',
  baseFlag = '🇲🇾',
  quoteFlag = '🇻🇳',
  baseRateToMYR = 1.0,
}: SectionMarketProvidersProps) {
  const isVND = baseCode === 'VND';
  const isHighDenom = isVND || baseCode === 'IDR' || baseCode === 'KRW';
  const defaultSendStr = isVND ? '100000' : isHighDenom ? '1000000' : '1000';

  const [prevBaseCode, setPrevBaseCode] = useState<string>(baseCode);
  const [sendAmountInput, setSendAmountInput] = useState<string>(defaultSendStr);
  const [sortBy, setSortBy] = useState<'payout' | 'fee' | 'speed' | 'rating'>('payout');
  const [filterType, setFilterType] = useState<string>('all');

  if (prevBaseCode !== baseCode) {
    setPrevBaseCode(baseCode);
    setSendAmountInput(isVND ? '100000' : prevBaseCode === 'VND' ? '1000' : defaultSendStr);
  }

  const parsedSend = parseFloat(sendAmountInput.replace(/,/g, '').trim());
  const sendAmount = Number.isFinite(parsedSend) && parsedSend >= 0 ? parsedSend : 0;

  const presets = isVND
    ? [100000, 500000, 1000000, 2000000, 5000000]
    : isHighDenom
    ? [500000, 1000000, 2500000, 5000000]
    : [100, 500, 1000, 2500, 5000];

  const evaluatedAll = useMemo(
    () =>
      providers.map((p) => ({
        ...p,
        calc: computeProviderPayout(sendAmount, p, midMarketRate, baseRateToMYR, liveMYRtoVND),
      })),
    [providers, sendAmount, midMarketRate, baseRateToMYR, liveMYRtoVND]
  );

  const bestOverall = useMemo(() => {
    if (!evaluatedAll.length) return null;
    return evaluatedAll.reduce((best, curr) =>
      curr.calc.payout > best.calc.payout ? curr : best
    );
  }, [evaluatedAll]);

  const worstOverall = useMemo(() => {
    if (!evaluatedAll.length) return null;
    return evaluatedAll.reduce((worst, curr) =>
      curr.calc.payout < worst.calc.payout ? curr : worst
    );
  }, [evaluatedAll]);

  const evaluatedProviders = useMemo(() => {
    return evaluatedAll
      .filter((p) => (filterType === 'all' ? true : p.type === filterType))
      .sort((a, b) => {
        if (sortBy === 'payout') return b.calc.payout - a.calc.payout;
        if (sortBy === 'fee') return a.calc.totalFee - b.calc.totalFee;
        if (sortBy === 'rating') return b.reliabilityScore - a.reliabilityScore;
        const speedRank = (s: string) =>
          s.toLowerCase().includes('minutes') ? 0 : s.toLowerCase().includes('instant') ? 1 : 2;
        return speedRank(a.transferSpeed) - speedRank(b.transferSpeed);
      });
  }, [evaluatedAll, filterType, sortBy]);

  const maxPayout = Math.max(...evaluatedProviders.map((p) => p.calc.payout), 0);
  const minPayout = evaluatedProviders.length
    ? Math.min(...evaluatedProviders.map((p) => p.calc.payout))
    : 0;
  const savingsQuote = bestOverall && worstOverall ? bestOverall.calc.payout - worstOverall.calc.payout : 0;
  const savingsBase = midMarketRate > 0 ? savingsQuote / midMarketRate : 0;

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-5">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
            03 · Remittance Providers
          </p>
          <h2 className="text-xl sm:text-2xl font-bold font-heading text-[var(--ink)] mt-0.5">
            {baseFlag} {baseCode} → {quoteFlag} {quoteCode} Net Payout Comparison
          </h2>
        </div>
        <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-[var(--warn-soft)] border border-[var(--warn-border)] text-[var(--warn)] self-start sm:self-auto">
          Indicative benchmark · calibrated to spot
        </span>
      </div>

      {/* Main Card */}
      <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border-hairline)] p-4 sm:p-6 shadow-xs space-y-4">
        {/* Top Savings Callout + Mid-Market Reference */}
        {sendAmount > 0 && bestOverall && worstOverall && savingsQuote > 0 && (
          <div className="p-3.5 rounded-xl bg-[var(--gain-soft)] border border-[var(--gain-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 text-xs text-[var(--ink)]">
              <Award className="w-4 h-4 text-[var(--gain)] shrink-0" aria-hidden="true" />
              <span>
                Best net payout for{' '}
                <strong className="font-mono tabular-nums">
                  {sendAmount.toLocaleString('en-US')} {baseCode}
                </strong>
                : <strong>{bestOverall.name}</strong> — saves{' '}
                <strong className="font-mono text-[var(--gain)] tabular-nums">
                  +{formatProviderCurrency(savingsQuote, quoteCode)}
                </strong>{' '}
                (≈{' '}
                <span className="font-mono tabular-nums">
                  {formatProviderCurrency(savingsBase, baseCode)}
                </span>
                ) vs. {worstOverall.name}.
              </span>
            </div>
            <span className="font-mono text-[11px] text-[var(--ink-secondary)] whitespace-nowrap tabular-nums">
              Spot: 1 {baseCode} = {formatRateDisplay(midMarketRate, quoteCode)} {quoteCode}
            </span>
          </div>
        )}

        {/* Interactive Toolbar */}
        <div className="bg-[var(--well)] rounded-xl p-3.5 border border-[var(--border-hairline)] space-y-3">
          {/* Amount & Presets */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="input-provider-send-amount"
                className="text-xs font-semibold text-[var(--ink-secondary)] whitespace-nowrap"
              >
                Send amount ({baseCode}):
              </label>
              <input
                id="input-provider-send-amount"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={sendAmountInput}
                onChange={(e) => setSendAmountInput(e.target.value)}
                placeholder="0"
                className="w-40 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 bg-white rounded-lg border border-[var(--border-strong)] font-mono font-bold text-sm text-[var(--ink)] tabular-nums"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {presets.map((amt) => {
                const active = sendAmount === amt;
                return (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setSendAmountInput(String(amt))}
                    className={`min-h-[40px] sm:min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-mono font-semibold border transition-colors cursor-pointer tabular-nums ${
                      active
                        ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                        : 'bg-white text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:bg-[var(--surface)]'
                    }`}
                  >
                    {amt >= 1000000 ? `${amt / 1000000}M` : amt.toLocaleString('en-US')} {baseCode}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filters & Sort */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pt-2.5 border-t border-[var(--border-hairline)]">
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter by provider type">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)] mr-1">
                <Filter className="w-3.5 h-3.5" aria-hidden="true" />
                Type:
              </span>
              {[
                { id: 'all', label: `All (${providers.length})` },
                { id: 'app', label: 'Fintech' },
                { id: 'wallet', label: 'eWallet' },
                { id: 'cash', label: 'Cash / Pickup' },
              ].map((f) => {
                const active = filterType === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilterType(f.id)}
                    aria-pressed={active}
                    className={`min-h-[40px] sm:min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)]'
                        : 'bg-white text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:bg-[var(--surface)]'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Sort providers">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)] mr-1">
                <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
                Sort:
              </span>
              {[
                { id: 'payout', label: 'Best payout' },
                { id: 'fee', label: 'Lowest fee' },
                { id: 'speed', label: 'Fastest' },
                { id: 'rating', label: 'Rating' },
              ].map((s) => {
                const active = sortBy === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSortBy(s.id as 'payout' | 'fee' | 'speed' | 'rating')}
                    aria-pressed={active}
                    className={`min-h-[40px] sm:min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)]'
                        : 'bg-white text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:bg-[var(--surface)]'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Empty State */}
        {evaluatedProviders.length === 0 ? (
          <div className="p-8 rounded-xl bg-[var(--well)] border border-dashed border-[var(--border-strong)] text-center space-y-2">
            <p className="text-sm font-semibold text-[var(--ink)]">
              No providers match this filter
            </p>
            <button
              type="button"
              onClick={() => setFilterType('all')}
              className="min-h-[44px] sm:min-h-[36px] px-4 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
            >
              Show all providers
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--well)] border-y border-[var(--border-hairline)] text-[var(--ink-muted)] font-semibold uppercase tracking-wider text-[11px]">
                    <th className="py-2.5 px-3">Provider</th>
                    <th className="py-2.5 px-3">Effective Rate / Spread</th>
                    <th className="py-2.5 px-3">Transfer Fee</th>
                    <th className="py-2.5 px-3">Speed</th>
                    <th className="py-2.5 px-3 text-right">Recipient Gets</th>
                    <th className="py-2.5 px-3 text-right">vs. Mid-Market</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {evaluatedProviders.map((p) => {
                    const isTop = bestOverall && p.id === bestOverall.id && sendAmount > 0;
                    const brand = APP_BRAND_COLORS[p.id] || {
                      c1: '#0f5c4d',
                      c2: '#0b473b',
                      text: '#0f5c4d',
                      bg: '#e5f2ee',
                      border: '#b6d8ce',
                    };
                    const payoutRange = maxPayout - minPayout;
                    const barPct =
                      maxPayout <= 0
                        ? 0
                        : payoutRange > 0
                        ? 35 + ((p.calc.payout - minPayout) / payoutRange) * 65
                        : 100;

                    return (
                      <tr
                        key={p.id}
                        className={`hover:bg-[var(--well)]/60 transition-colors ${
                          isTop ? 'bg-[var(--gain-soft)]/35' : ''
                        }`}
                      >
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <div
                              className="w-1 h-9 rounded-full shrink-0"
                              style={{ background: `linear-gradient(180deg, ${brand.c1} 0%, ${brand.c2} 100%)` }}
                              aria-hidden="true"
                            />
                            <div
                              className="w-9 h-9 rounded-lg flex items-center justify-center font-bold text-[11px] font-mono border shrink-0"
                              style={{
                                backgroundColor: brand.bg,
                                borderColor: brand.border,
                                color: brand.text,
                              }}
                              aria-hidden="true"
                            >
                              {p.logoText}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-[var(--ink)] text-xs flex items-center gap-1.5 whitespace-nowrap">
                                <span>{p.name}</span>
                                {isTop && (
                                  <span className="bg-[var(--gain)] text-white text-[10px] px-1.5 py-0.5 rounded font-semibold uppercase tracking-wide shrink-0">
                                    Best
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)] mt-0.5">
                                {getCategoryIcon(p.type)}
                                <span>{p.category}</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-[var(--warn)] font-semibold">
                                  ★ {p.reliabilityScore.toFixed(1)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-3 font-mono tabular-nums">
                          <div className="font-semibold text-[var(--ink)]">
                            {formatRateDisplay(p.calc.effectiveProviderRate, quoteCode)} {quoteCode}
                          </div>
                          <div
                            className={`text-[11px] ${
                              p.calc.spreadMarginPct <= 0.05
                                ? 'text-[var(--gain)] font-semibold'
                                : 'text-[var(--ink-muted)]'
                            }`}
                          >
                            {p.calc.spreadMarginPct <= 0.05
                              ? '0.00% FX spread'
                              : `${p.calc.spreadMarginPct.toFixed(2)}% FX spread`}
                          </div>
                        </td>

                        <td className="py-3 px-3 font-mono tabular-nums">
                          <div className="font-semibold text-[var(--ink)]">
                            {p.calc.totalFee === 0
                              ? '0.00 ' + baseCode
                              : formatProviderCurrency(p.calc.totalFee, baseCode)}
                          </div>
                          <div className="text-[11px] text-[var(--ink-muted)]">
                            {p.fixedFeeMYR > 0
                              ? `${formatProviderCurrency(p.calc.feeInBase, baseCode)} + `
                              : ''}
                            {p.variableFeePct.toFixed(2)}%
                          </div>
                        </td>

                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5 text-[var(--ink-secondary)] font-medium">
                            <Clock className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" aria-hidden="true" />
                            <span>{p.transferSpeed}</span>
                          </div>
                          <span className="text-[11px] text-[var(--ink-muted)] block mt-0.5">
                            {p.receiveMethods[0]}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          <div className="text-sm font-bold text-[var(--ink)]">
                            {formatProviderCurrency(p.calc.payout, quoteCode)}
                          </div>
                          <div className="mt-1 ml-auto w-28 h-1.5 rounded-full bg-[var(--well)] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${isTop ? 'bg-[var(--gain)]' : 'bg-[var(--accent)]/60'}`}
                              style={{ width: `${barPct}%` }}
                            />
                          </div>
                        </td>

                        <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                              p.calc.diff >= -0.01 * p.calc.benchmarkPayout
                                ? 'bg-[var(--gain-soft)] text-[var(--gain)] border-[var(--gain-border)]'
                                : 'bg-[var(--loss-soft)] text-[var(--loss)] border-[var(--loss-border)]'
                            }`}
                          >
                            {p.calc.diff >= 0 ? '+' : '−'}
                            {formatProviderCurrency(Math.abs(p.calc.diff), quoteCode)}
                          </span>
                          <div className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                            Cost: {formatProviderCurrency(p.calc.totalCostBase, baseCode)}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Stack (Zero Horizontal Clipping) */}
            <div className="md:hidden space-y-3">
              {evaluatedProviders.map((p) => {
                const isTop = bestOverall && p.id === bestOverall.id && sendAmount > 0;
                const brand = APP_BRAND_COLORS[p.id] || {
                  c1: '#0f5c4d',
                  c2: '#0b473b',
                  text: '#0f5c4d',
                  bg: '#e5f2ee',
                  border: '#b6d8ce',
                };
                return (
                  <article
                    key={`mob-${p.id}`}
                    className={`rounded-xl border p-3.5 space-y-2.5 ${
                      isTop
                        ? 'bg-[var(--gain-soft)]/35 border-[var(--gain-border)]'
                        : 'bg-white border-[var(--border-hairline)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-9 h-9 rounded-lg flex items-center justify-center font-bold text-[11px] font-mono border shrink-0"
                          style={{
                            backgroundColor: brand.bg,
                            borderColor: brand.border,
                            color: brand.text,
                          }}
                          aria-hidden="true"
                        >
                          {p.logoText}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-[var(--ink)] leading-snug">
                            {p.name}
                          </h3>
                          <p className="text-[11px] text-[var(--ink-muted)]">
                            {p.category} · ★ {p.reliabilityScore.toFixed(1)}
                          </p>
                        </div>
                      </div>
                      {isTop && (
                        <span className="bg-[var(--gain)] text-white text-[10px] px-2 py-0.5 rounded font-semibold uppercase shrink-0">
                          Best
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline justify-between gap-2 pt-2 border-t border-[var(--border-hairline)]">
                      <span className="text-[11px] uppercase font-semibold tracking-wide text-[var(--ink-muted)]">
                        Recipient gets
                      </span>
                      <span className="font-mono text-base font-bold text-[var(--ink)] tabular-nums">
                        {formatProviderCurrency(p.calc.payout, quoteCode)}
                      </span>
                    </div>

                    <dl className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                      <div className="p-2 rounded-lg bg-[var(--well)]">
                        <dt className="text-[10px] font-sans uppercase text-[var(--ink-muted)]">Rate / Spread</dt>
                        <dd className="font-semibold text-[var(--ink)] mt-0.5">
                          {formatRateDisplay(p.calc.effectiveProviderRate, quoteCode)}
                        </dd>
                        <dd className="text-[11px] text-[var(--ink-muted)]">
                          {p.calc.spreadMarginPct.toFixed(2)}% spread
                        </dd>
                      </div>
                      <div className="p-2 rounded-lg bg-[var(--well)]">
                        <dt className="text-[10px] font-sans uppercase text-[var(--ink-muted)]">Fee / Cost</dt>
                        <dd className="font-semibold text-[var(--ink)] mt-0.5">
                          {formatProviderCurrency(p.calc.totalFee, baseCode)}
                        </dd>
                        <dd className="text-[11px] text-[var(--loss)]">
                          Total −{formatProviderCurrency(p.calc.totalCostBase, baseCode)}
                        </dd>
                      </div>
                    </dl>

                    <p className="text-[11px] text-[var(--ink-muted)] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {p.transferSpeed} · {p.receiveMethods[0]}
                      </span>
                    </p>
                  </article>
                );
              })}
            </div>
          </>
        )}

        {/* Honest Methodology Note */}
        <div className="p-3.5 rounded-xl bg-[var(--well)] border border-[var(--border-hairline)] flex items-start gap-2.5 text-xs text-[var(--ink-secondary)]">
          <Info className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Indicative comparison:</strong> Provider spreads and transfer fees are modeled
            benchmarks applied to the active {baseCode}/{quoteCode} mid-market rate. Actual checkout
            quotes vary by payment rail, promo eligibility, and transfer corridor.
          </p>
        </div>
      </div>
    </div>
  );
}
