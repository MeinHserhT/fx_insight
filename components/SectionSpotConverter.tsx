'use client';

import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  TrendingDown,
  ArrowRightLeft,
  Copy,
  Check,
  AlertCircle,
  Banknote,
  Sliders,
  Coffee,
  Utensils,
  Car,
  Hotel,
} from 'lucide-react';
import { PeriodStats, PopularCurrency } from '@/lib/types';
import { formatForeignRate, formatRateVND } from '@/lib/rate-service';
import type { FeedStatus } from '@/components/Header';

interface SectionSpotConverterProps {
  currentRate: number;
  inverseRate: number;
  stats: PeriodStats;
  change24h: number;
  change24hPct: number;
  source: string;
  feedStatus?: FeedStatus;
  selectedRangeLabel?: string;
  lastUpdated: string | null;
  popularCurrencies?: PopularCurrency[];
  fromCode?: string;
  toCode?: string;
  onCurrencyChange?: (from: string, to: string) => void;
}

const HIGH_DENOM_CODES = new Set(['VND', 'IDR', 'KRW']);

function formatPairAmount(value: number, code: string, symbol?: string): string {
  if (!Number.isFinite(value)) return `0 ${code}`;
  if (HIGH_DENOM_CODES.has(code)) {
    return `${Math.round(value).toLocaleString('en-US')} ${code}`;
  }
  const formatted = value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return symbol && symbol !== code ? `${symbol}${formatted} ${code}` : `${formatted} ${code}`;
}

function formatDisplayRate(rateVal: number, code: string): string {
  if (!Number.isFinite(rateVal) || rateVal === 0) return '0.00';
  if (HIGH_DENOM_CODES.has(code)) {
    return formatRateVND(rateVal);
  }
  if (rateVal < 0.01) {
    return rateVal.toFixed(6);
  }
  return formatForeignRate(rateVal);
}

export function SectionSpotConverter({
  currentRate,
  inverseRate,
  stats,
  change24h,
  change24hPct,
  source,
  feedStatus = 'live',
  selectedRangeLabel = '1Y',
  popularCurrencies = [],
  fromCode: controlledFromCode,
  toCode: controlledToCode,
  onCurrencyChange,
}: SectionSpotConverterProps) {
  const [internalFromCode, setInternalFromCode] = useState<string>('MYR');
  const [internalToCode, setInternalToCode] = useState<string>('VND');

  const fromCode = controlledFromCode !== undefined ? controlledFromCode : internalFromCode;
  const toCode = controlledToCode !== undefined ? controlledToCode : internalToCode;

  const setPair = (f: string, t: string) => {
    setInternalFromCode(f);
    setInternalToCode(t);
    if (onCurrencyChange) onCurrencyChange(f, t);
  };

  const setFromCode = (nextFrom: string) => {
    if (nextFrom === toCode) {
      setPair(nextFrom, fromCode);
    } else {
      setPair(nextFrom, toCode);
    }
  };

  const setToCode = (nextTo: string) => {
    if (nextTo === fromCode) {
      setPair(toCode, nextTo);
    } else {
      setPair(fromCode, nextTo);
    }
  };

  const [prevFromCode, setPrevFromCode] = useState<string>(fromCode);
  const [amount, setAmount] = useState<string>(fromCode === 'VND' ? '100000' : '100');
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');
  const [spreadFeePct, setSpreadFeePct] = useState<number>(0);

  if (prevFromCode !== fromCode) {
    setPrevFromCode(fromCode);
    if (fromCode === 'VND') {
      setAmount('100000');
    } else if (prevFromCode === 'VND') {
      setAmount('100');
    }
  }

  // Derive consistent USD/MYR anchor from active popularCurrencies
  const usdToMyr = useMemo(() => {
    const usdEntry = popularCurrencies.find((c) => c.code === 'USD');
    return usdEntry && usdEntry.rateToMYR > 0 ? usdEntry.rateToMYR : 4.425;
  }, [popularCurrencies]);

  const allCurrencies = useMemo(() => {
    const map = new Map<string, PopularCurrency>();

    map.set('MYR', {
      code: 'MYR',
      name: 'Malaysian Ringgit',
      symbol: 'RM',
      flag: '🇲🇾',
      rateToUSD: 1 / usdToMyr,
      rateToMYR: 1.0,
      rateToVND: currentRate,
      change24hPct,
      category: 'Regional ASEAN',
    });

    map.set('VND', {
      code: 'VND',
      name: 'Vietnamese Dong',
      symbol: '₫',
      flag: '🇻🇳',
      rateToUSD: 1 / (usdToMyr * currentRate),
      rateToMYR: 1 / currentRate,
      rateToVND: 1.0,
      change24hPct: -change24hPct,
      category: 'Regional ASEAN',
    });

    popularCurrencies.forEach((c) => {
      if (c.code !== 'MYR' && c.code !== 'VND') {
        map.set(c.code, c);
      }
    });

    return Array.from(map.values());
  }, [popularCurrencies, currentRate, usdToMyr, change24hPct]);

  const fromCurrency = allCurrencies.find((c) => c.code === fromCode) || allCurrencies[0];
  const toCurrency = allCurrencies.find((c) => c.code === toCode) || allCurrencies[1];

  // Cross rate: 1 fromCode = X toCode
  const crossRate = useMemo(() => {
    if (fromCode === toCode) return 1;
    if (fromCode === 'MYR' && toCode === 'VND') return currentRate;
    if (fromCode === 'VND' && toCode === 'MYR') return inverseRate;
    const fromUsd = fromCurrency.rateToUSD;
    const toUsd = toCurrency.rateToUSD;
    if (!fromUsd || !toUsd) return 1;
    return fromUsd / toUsd;
  }, [fromCode, toCode, fromCurrency, toCurrency, currentRate, inverseRate]);

  const displayScale = fromCode === 'VND' ? 100000 : 1;
  const scaledRate = crossRate * displayScale;
  const inverseCrossRate = crossRate > 0 ? 1 / crossRate : 0;
  const inverseScale = toCode === 'VND' ? 100000 : 1;

  // Forgiving amount parse (allows empty string while typing)
  const sanitized = amount.replace(/,/g, '').trim();
  const parsedAmount = sanitized === '' ? 0 : parseFloat(sanitized);
  const numAmount = Number.isFinite(parsedAmount) && parsedAmount >= 0 ? parsedAmount : 0;

  const midMarketValue = numAmount * crossRate;
  const effectiveRate = crossRate * (1 - spreadFeePct / 100);
  const convertedValue = numAmount * effectiveRate;
  const feeLostQuote = Math.max(0, midMarketValue - convertedValue);
  const feeLostBase = numAmount * (spreadFeePct / 100);

  // Honest delta badge: exact 24h for MYR/VND, period change for other cross pairs
  const isBaseMyrVnd = fromCode === 'MYR' && toCode === 'VND';
  const isBaseVndMyr = fromCode === 'VND' && toCode === 'MYR';
  const deltaBadge = isBaseMyrVnd
    ? {
        pct: change24hPct,
        detail: `${change24h >= 0 ? '+' : ''}${change24h.toFixed(1)} ${toCode} · 24h`,
      }
    : isBaseVndMyr
    ? {
        pct: -change24hPct,
        detail: `MYR/VND inv. · 24h`,
      }
    : {
        pct: stats.totalChangePct,
        detail: `${selectedRangeLabel} range`,
      };
  const isPos = deltaBadge.pct >= 0;

  // Scale 52W range consistently for VND base
  const rangeLow = stats.week52Low * displayScale;
  const rangeHigh = stats.week52High * displayScale;
  const rangePos = Math.max(0, Math.min(100, stats.rangePositionPct));

  const feedLabel =
    feedStatus === 'offline'
      ? 'Offline Benchmark'
      : feedStatus === 'partial'
      ? 'Live Spot'
      : 'Live Interbank';

  const handleSwap = () => {
    const oldFrom = fromCode;
    const oldTo = toCode;
    setPair(oldTo, oldFrom);
    if (oldTo === 'VND') {
      setAmount('100000');
    } else if (oldFrom === 'VND') {
      setAmount('100');
    } else if (midMarketValue > 0) {
      setAmount(
        midMarketValue >= 1000
          ? String(Math.round(midMarketValue))
          : String(parseFloat(midMarketValue.toFixed(2)))
      );
    }
  };

  const handleCopyResult = async () => {
    const text = formatPairAmount(convertedValue, toCode, toCurrency.symbol);
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(text);
      setCopyState('copied');
      setTimeout(() => setCopyState('idle'), 2000);
    } catch {
      setCopyState('error');
      setTimeout(() => setCopyState('idle'), 2500);
    }
  };

  const presets = useMemo(() => {
    if (fromCode === 'VND') return [100000, 200000, 500000, 1000000, 2000000];
    if (fromCode === 'IDR') return [100000, 500000, 1000000, 2000000, 5000000];
    if (fromCode === 'KRW' || fromCode === 'JPY') return [1000, 5000, 10000, 50000, 100000];
    return [50, 100, 500, 1000, 2500];
  }, [fromCode]);

  const targetDenoms = useMemo(() => {
    const sym = toCurrency.symbol || toCode;
    if (toCode === 'VND' || toCode === 'IDR') {
      return [
        { val: 500000, label: `500k ${sym}`, desc: 'Top polymer note', swatch: 'bg-[#0f5c4d]' },
        { val: 200000, label: `200k ${sym}`, desc: 'Large daily note', swatch: 'bg-[#9a5b00]' },
        { val: 100000, label: `100k ${sym}`, desc: 'Wallet staple', swatch: 'bg-[#0e6245]' },
        { val: 50000, label: `50k ${sym}`, desc: 'Street food note', swatch: 'bg-[#a12639]' },
        { val: 20000, label: `20k ${sym}`, desc: 'Drink / small tip', swatch: 'bg-[#155e85]' },
        { val: 10000, label: `10k ${sym}`, desc: 'Small change', swatch: 'bg-[#6b7280]' },
      ];
    }
    if (toCode === 'KRW' || toCode === 'JPY') {
      return [
        { val: 50000, label: `50,000 ${sym}`, desc: 'High denomination', swatch: 'bg-[#0f5c4d]' },
        { val: 10000, label: `10,000 ${sym}`, desc: 'Standard note', swatch: 'bg-[#9a5b00]' },
        { val: 5000, label: `5,000 ${sym}`, desc: 'Mid note', swatch: 'bg-[#0e6245]' },
        { val: 1000, label: `1,000 ${sym}`, desc: 'Wallet staple', swatch: 'bg-[#a12639]' },
        { val: 500, label: `500 ${sym}`, desc: 'Coin / note', swatch: 'bg-[#155e85]' },
        { val: 100, label: `100 ${sym}`, desc: 'Small coin', swatch: 'bg-[#6b7280]' },
      ];
    }
    return [
      { val: 100, label: `100 ${toCode}`, desc: 'Large note', swatch: 'bg-[#0f5c4d]' },
      { val: 50, label: `50 ${toCode}`, desc: 'Standard note', swatch: 'bg-[#9a5b00]' },
      { val: 20, label: `20 ${toCode}`, desc: 'Mid note', swatch: 'bg-[#0e6245]' },
      { val: 10, label: `10 ${toCode}`, desc: 'Daily staple', swatch: 'bg-[#a12639]' },
      { val: 5, label: `5 ${toCode}`, desc: 'Small note', swatch: 'bg-[#155e85]' },
      { val: 1, label: `1 ${toCode}`, desc: 'Single unit', swatch: 'bg-[#6b7280]' },
    ];
  }, [toCode, toCurrency.symbol]);

  const costReferenceItems = [
    { icon: Coffee, title: 'Street coffee', costUSD: 1.5 },
    { icon: Utensils, title: 'Meal for two', costUSD: 12.0 },
    { icon: Car, title: '5 km ride', costUSD: 3.5 },
    { icon: Hotel, title: 'Hotel / night', costUSD: 35.0 },
  ];

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
      {/* Compact Heading Band */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
            01 · Spot Rate &amp; Converter
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--ink)] font-heading leading-tight mt-0.5">
            {fromCurrency.flag} {fromCode} to {toCurrency.flag} {toCode} Exchange Desk
          </h1>
        </div>
        <p className="text-xs font-mono text-[var(--ink-muted)] tabular-nums" title={source}>
          Source: <span className="font-semibold text-[var(--ink-secondary)]">{feedLabel}</span>
        </p>
      </div>

      {/* Main 2-Column Interactive Instrument Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Column: Live Spot Benchmark + Banknote Sheet */}
        <div className="lg:col-span-6 flex flex-col gap-5">
          {/* Spot Benchmark Card */}
          <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border-hairline)] p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Mid-Market Spot Rate
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold font-mono border tabular-nums ${
                  isPos
                    ? 'bg-[var(--gain-soft)] text-[var(--gain)] border-[var(--gain-border)]'
                    : 'bg-[var(--loss-soft)] text-[var(--loss)] border-[var(--loss-border)]'
                }`}
              >
                {isPos ? (
                  <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {isPos ? '+' : ''}
                  {deltaBadge.pct.toFixed(2)}%
                </span>
                <span className="font-normal opacity-90">({deltaBadge.detail})</span>
              </span>
            </div>

            {/* Big Primary Rate Output */}
            <div className="space-y-1.5">
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-base sm:text-lg font-mono font-medium text-[var(--ink-muted)] tabular-nums">
                  {displayScale.toLocaleString('en-US')} {fromCode} =
                </span>
                <span className="text-3xl sm:text-4xl font-bold font-mono text-[var(--ink)] tracking-tight tabular-nums">
                  {formatDisplayRate(scaledRate, toCode)}
                </span>
                <span className="text-lg sm:text-xl font-bold font-mono text-[var(--accent)]">
                  {toCode}
                </span>
              </div>
              <p className="text-xs font-mono text-[var(--ink-muted)] tabular-nums">
                Inverse: {inverseScale.toLocaleString('en-US')} {toCode} ={' '}
                <strong className="text-[var(--ink-secondary)]">
                  {formatDisplayRate(inverseCrossRate * inverseScale, fromCode)} {fromCode}
                </strong>
              </p>
            </div>

            {/* Active Pair 52-Week Range Bar */}
            <div className="pt-2 space-y-2 border-t border-[var(--border-hairline)]">
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--ink-muted)] tabular-nums flex-wrap">
                <span>
                  52W Low:{' '}
                  <strong className="text-[var(--ink)]">
                    {formatDisplayRate(rangeLow, toCode)} {toCode}
                  </strong>
                </span>
                <span className="font-semibold text-[var(--accent)]">
                  {Math.round(rangePos)}th percentile
                </span>
                <span>
                  52W High:{' '}
                  <strong className="text-[var(--ink)]">
                    {formatDisplayRate(rangeHigh, toCode)} {toCode}
                  </strong>
                </span>
              </div>
              <div
                className="relative w-full h-2.5 bg-[var(--well)] rounded-full border border-[var(--border-hairline)]"
                role="meter"
                aria-label="Position within 52-week range"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(rangePos)}
              >
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-[var(--accent-soft)] border-r-2 border-[var(--accent)] transition-all duration-300"
                  style={{ width: `${Math.max(4, Math.min(98, rangePos))}%` }}
                />
                <div
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[var(--accent)] border-2 border-white shadow-xs transition-all duration-300"
                  style={{ left: `${Math.max(3, Math.min(97, rangePos))}%` }}
                />
              </div>
            </div>

            {/* Micro Status Strip */}
            <div className="grid grid-cols-3 gap-2.5 text-left">
              <div className="p-2.5 rounded-xl bg-[var(--well)] border border-[var(--border-hairline)]">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)] block">
                  Pair
                </span>
                <span className="text-xs font-mono font-bold text-[var(--ink)] mt-0.5 block">
                  {fromCode} → {toCode}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--well)] border border-[var(--border-hairline)]">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)] block">
                  Spread
                </span>
                <span className="text-xs font-mono font-bold text-[var(--ink)] mt-0.5 block tabular-nums">
                  {spreadFeePct.toFixed(1)}%
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--well)] border border-[var(--border-hairline)]">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)] block">
                  Data Mode
                </span>
                <span
                  className={`text-xs font-mono font-bold mt-0.5 block ${
                    feedStatus === 'offline' ? 'text-[var(--warn)]' : 'text-[var(--accent)]'
                  }`}
                >
                  {feedStatus === 'offline' ? 'Benchmark' : feedStatus === 'partial' ? 'Mixed' : 'Live'}
                </span>
              </div>
            </div>
          </div>

          {/* Target Currency Denominations Quick Sheet */}
          <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border-hairline)] p-5 shadow-xs space-y-3 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Banknote className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ink)] font-heading">
                  {toCode} Note Quick Sheet
                </h2>
              </div>
              <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                Click to invert
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {targetDenoms.map((d) => {
                const fromEquiv = crossRate > 0 ? d.val / crossRate : 0;
                return (
                  <button
                    key={d.val}
                    type="button"
                    onClick={() => {
                      setAmount(String(d.val));
                      setPair(toCode, fromCode);
                    }}
                    className="group min-h-[56px] p-2.5 rounded-xl bg-[var(--well)] hover:bg-[var(--accent-soft)] border border-[var(--border-hairline)] hover:border-[var(--accent-border)] transition-colors cursor-pointer text-left flex flex-col justify-between"
                    title={`Convert ${d.val.toLocaleString('en-US')} ${toCode} to ${fromCode}`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${d.swatch}`} aria-hidden="true" />
                        <span className="font-mono font-bold text-xs text-[var(--ink)] tabular-nums">
                          {d.label}
                        </span>
                      </span>
                    </div>
                    <div className="mt-1 flex items-baseline justify-between gap-1">
                      <span className="font-mono text-[11px] font-semibold text-[var(--accent)] tabular-nums">
                        ≈ {formatPairAmount(fromEquiv, fromCode, fromCurrency.symbol)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Interactive Currency Converter + Spread Simulator */}
        <div className="lg:col-span-6 bg-[var(--surface)] rounded-2xl border border-[var(--border-hairline)] p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
              <div>
                <h2 className="text-base font-bold font-heading text-[var(--ink)]">
                  Currency Converter
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  Two-way spot calculation with channel spread preview
                </p>
              </div>
              <button
                type="button"
                onClick={handleSwap}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--well)] hover:bg-[var(--accent-soft)] text-[var(--ink)] hover:text-[var(--accent)] border border-[var(--border-strong)] hover:border-[var(--accent-border)] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                aria-label={`Swap ${fromCode} and ${toCode}`}
              >
                <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Swap</span>
              </button>
            </div>

            {/* Source Input Well */}
            <div className="bg-[var(--well)] rounded-xl p-3.5 border border-[var(--border-strong)] focus-within:border-[var(--accent)] focus-within:bg-white transition-colors space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="input-spot-converter-amount"
                  className="text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  You send
                </label>
                <span className="text-[11px] text-[var(--ink-muted)]">{fromCurrency.name}</span>
              </div>
              <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
                <input
                  id="input-spot-converter-amount"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full min-w-0 bg-transparent text-2xl sm:text-3xl font-mono font-bold text-[var(--ink)] tabular-nums focus:outline-none"
                  placeholder="0"
                />
                <label htmlFor="select-spot-from" className="sr-only">
                  Source currency
                </label>
                <select
                  id="select-spot-from"
                  value={fromCode}
                  onChange={(e) => setFromCode(e.target.value)}
                  className="min-h-[44px] sm:min-h-[38px] w-full sm:w-auto bg-white border border-[var(--border-strong)] text-[var(--ink)] font-bold font-mono text-xs px-3 py-1.5 rounded-lg cursor-pointer shrink-0"
                >
                  {allCurrencies.map((c) => (
                    <option key={`from-${c.code}`} value={c.code}>
                      {c.flag} {c.code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Quick Amount Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)] mr-1">
                Quick:
              </span>
              {presets.map((preset) => {
                const isSelected = numAmount === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmount(String(preset))}
                    className={`min-h-[36px] sm:min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-mono font-semibold border transition-colors cursor-pointer tabular-nums ${
                      isSelected
                        ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                        : 'bg-[var(--surface)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:bg-[var(--well)]'
                    }`}
                  >
                    {preset >= 1000000
                      ? `${preset / 1000000}M`
                      : preset.toLocaleString('en-US')}{' '}
                    {fromCode}
                  </button>
                );
              })}
            </div>

            {/* Target Output Well */}
            <div className="bg-[var(--accent-soft)] rounded-xl p-4 border border-[var(--accent-border)] space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label
                  htmlFor="select-spot-to"
                  className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]"
                >
                  Recipient gets <span className="font-normal normal-case text-[var(--ink-secondary)]">({toCurrency.name})</span>
                </label>
                <select
                  id="select-spot-to"
                  value={toCode}
                  onChange={(e) => setToCode(e.target.value)}
                  className="min-h-[44px] sm:min-h-[36px] bg-white border border-[var(--accent-border)] text-[var(--ink)] font-bold font-mono text-xs px-3 py-1 rounded-lg cursor-pointer shrink-0"
                >
                  {allCurrencies.map((c) => (
                    <option key={`to-${c.code}`} value={c.code}>
                      {c.flag} {c.code}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div
                  className="text-2xl sm:text-3xl font-mono font-bold text-[var(--ink)] tracking-tight tabular-nums break-words"
                  aria-live="polite"
                >
                  {formatPairAmount(convertedValue, toCode, toCurrency.symbol)}
                </div>

                <button
                  type="button"
                  onClick={handleCopyResult}
                  id="btn-copy-spot-result"
                  className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    copyState === 'copied'
                      ? 'bg-[var(--gain-soft)] text-[var(--gain)] border-[var(--gain-border)]'
                      : copyState === 'error'
                      ? 'bg-[var(--loss-soft)] text-[var(--loss)] border-[var(--loss-border)]'
                      : 'bg-white text-[var(--accent)] border-[var(--accent-border)] hover:bg-[var(--well)]'
                  }`}
                >
                  {copyState === 'copied' ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : copyState === 'error' ? (
                    <>
                      <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy failed</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              {spreadFeePct > 0 && numAmount > 0 && (
                <div className="pt-2 border-t border-[var(--accent-border)]/70 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums gap-2 flex-wrap">
                    <span className="text-[var(--ink-secondary)]">
                      Mid-market: {formatPairAmount(midMarketValue, toCode, toCurrency.symbol)}
                    </span>
                    <span className="font-semibold text-[var(--loss)]">
                      Spread cost: −{formatPairAmount(feeLostQuote, toCode, toCurrency.symbol)} (≈{' '}
                      {formatPairAmount(feeLostBase, fromCode, fromCurrency.symbol)})
                    </span>
                  </div>
                  <div className="flex w-full h-1.5 rounded-full overflow-hidden bg-[var(--loss-soft)]">
                    <div
                      className="bg-[var(--accent)] h-full"
                      style={{ width: `${100 - spreadFeePct}%` }}
                    />
                    <div
                      className="bg-[var(--loss)] h-full"
                      style={{ width: `${spreadFeePct}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Channel Spread Simulator */}
            <div className="bg-[var(--well)] rounded-xl p-3.5 border border-[var(--border-hairline)] space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--ink)] flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                  <span>Channel spread estimate</span>
                </span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    spreadFeePct === 0 ? 'text-[var(--gain)]' : 'text-[var(--loss)]'
                  }`}
                >
                  {spreadFeePct === 0 ? '0.0% mid-market' : `−${spreadFeePct.toFixed(1)}% markup`}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {[
                  { label: 'Mid-Market', pct: 0 },
                  { label: 'Fintech / ATM', pct: 1.0 },
                  { label: 'Bank Card', pct: 2.5 },
                  { label: 'Airport Booth', pct: 4.0 },
                ].map((chan) => {
                  const active = spreadFeePct === chan.pct;
                  return (
                    <button
                      key={chan.label}
                      type="button"
                      onClick={() => setSpreadFeePct(chan.pct)}
                      aria-pressed={active}
                      className={`min-h-[44px] sm:min-h-[40px] px-2 py-1.5 rounded-lg border text-center transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                          : 'bg-white text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:bg-[var(--surface)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <span className="block text-xs font-semibold leading-tight">{chan.label}</span>
                      <span className="block font-mono text-[11px] opacity-85 tabular-nums">
                        {chan.pct.toFixed(1)}%
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Indicative Travel Cost Reference */}
          <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Indicative Local Cost Reference
              </span>
              <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                USD-indexed estimate
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {costReferenceItems.map((item) => {
                const Icon = item.icon;
                const costTarget =
                  toCurrency.rateToUSD > 0 ? item.costUSD / toCurrency.rateToUSD : 0;
                const costSource =
                  fromCurrency.rateToUSD > 0 ? item.costUSD / fromCurrency.rateToUSD : 0;
                const fmtCompact = (val: number, code: string) =>
                  code === 'VND' || code === 'IDR'
                    ? `${Math.round(val / 1000).toLocaleString('en-US')}k ${code}`
                    : `${val.toLocaleString('en-US', {
                        minimumFractionDigits: code === 'KRW' || code === 'JPY' ? 0 : 1,
                        maximumFractionDigits: code === 'KRW' || code === 'JPY' ? 0 : 1,
                      })} ${code}`;

                return (
                  <div
                    key={item.title}
                    className="p-2.5 rounded-xl bg-[var(--well)] border border-[var(--border-hairline)]"
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                      <Icon className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" aria-hidden="true" />
                      <span>{item.title}</span>
                    </div>
                    <div className="mt-1 font-mono text-xs font-bold text-[var(--ink)] tabular-nums">
                      {fmtCompact(costTarget, toCode)}
                    </div>
                    <div className="font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
                      ≈ {fmtCompact(costSource, fromCode)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
