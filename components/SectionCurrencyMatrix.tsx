'use client';

import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Globe2,
  Copy,
  Check,
  AlertCircle,
  Search,
  X,
  ArrowUpRight,
} from 'lucide-react';
import { PopularCurrency } from '@/lib/types';
import { formatForeignRate, formatRateVND } from '@/lib/rate-service';

interface SectionCurrencyMatrixProps {
  popularCurrencies: PopularCurrency[];
  liveMYRtoVND: number;
  baseCode?: string;
  quoteCode?: string;
  baseFlag?: string;
  quoteFlag?: string;
  onCurrencyChange?: (from: string, to: string) => void;
}

const HIGH_DENOM = new Set(['VND', 'IDR', 'KRW']);

function formatMatrixRate(value: number, code: string): string {
  if (!Number.isFinite(value) || value === 0) return '0.00';
  if (HIGH_DENOM.has(code)) return formatRateVND(value);
  if (value < 0.001) return value.toFixed(6);
  if (value < 0.1) return value.toFixed(4);
  return formatForeignRate(value);
}

function formatUsdParity(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '$0.00';
  if (value < 0.001) return `$${value.toFixed(6)}`;
  if (value < 0.01) return `$${value.toFixed(5)}`;
  return `$${value.toFixed(4)}`;
}

export function SectionCurrencyMatrix({
  popularCurrencies,
  liveMYRtoVND,
  baseCode: controlledBaseCode,
  quoteCode: controlledQuoteCode = 'VND',
  baseFlag = '🇲🇾',
  quoteFlag = '🇻🇳',
  onCurrencyChange,
}: SectionCurrencyMatrixProps) {
  const [internalBaseCode, setInternalBaseCode] = useState<string>('MYR');
  const baseCode = controlledBaseCode !== undefined ? controlledBaseCode : internalBaseCode;
  const quoteCode = controlledQuoteCode;

  const isVND = baseCode === 'VND';
  const isHighDenom = HIGH_DENOM.has(baseCode);
  const [prevBaseCode, setPrevBaseCode] = useState<string>(baseCode);
  const [calcAmount, setCalcAmount] = useState<string>(
    isVND ? '100000' : isHighDenom ? '1000000' : '100'
  );
  const [copyStatus, setCopyStatus] = useState<{ code: string; state: 'copied' | 'error' } | null>(
    null
  );
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  if (prevBaseCode !== baseCode) {
    setPrevBaseCode(baseCode);
    if (isVND) {
      setCalcAmount('100000');
    } else if (prevBaseCode === 'VND') {
      setCalcAmount('100');
    }
  }

  const parsedAmount = parseFloat(calcAmount.replace(/,/g, '').trim());
  const numAmount = Number.isFinite(parsedAmount) && parsedAmount >= 0 ? parsedAmount : 0;

  // Derive USD/MYR consistently from active feed
  const usdToMyr = useMemo(() => {
    const usdEntry = popularCurrencies.find((c) => c.code === 'USD');
    return usdEntry && usdEntry.rateToMYR > 0 ? usdEntry.rateToMYR : 4.425;
  }, [popularCurrencies]);

  const allCurrenciesWithLocal: PopularCurrency[] = useMemo(() => {
    const map = new Map<string, PopularCurrency>();

    map.set('MYR', {
      code: 'MYR',
      name: 'Malaysian Ringgit',
      symbol: 'RM',
      flag: '🇲🇾',
      rateToUSD: 1 / usdToMyr,
      rateToMYR: 1.0,
      rateToVND: liveMYRtoVND,
      change24hPct: 0.0,
      category: 'Regional ASEAN',
    });

    map.set('VND', {
      code: 'VND',
      name: 'Vietnamese Dong',
      symbol: '₫',
      flag: '🇻🇳',
      rateToUSD: 1 / (usdToMyr * liveMYRtoVND),
      rateToMYR: 1 / liveMYRtoVND,
      rateToVND: 1.0,
      change24hPct: 0.0,
      category: 'Regional ASEAN',
    });

    popularCurrencies.forEach((c) => {
      if (c.code !== 'MYR' && c.code !== 'VND') {
        map.set(c.code, c);
      }
    });

    return Array.from(map.values());
  }, [popularCurrencies, liveMYRtoVND, usdToMyr]);

  const baseCurrency =
    allCurrenciesWithLocal.find((c) => c.code === baseCode) || allCurrenciesWithLocal[0];
  const quoteCurrency =
    allCurrenciesWithLocal.find((c) => c.code === quoteCode) || allCurrenciesWithLocal[1];

  const getCrossRate = (target: PopularCurrency) => {
    if (target.code === baseCurrency.code) return 1.0;
    if (!target.rateToUSD) return 0;
    return baseCurrency.rateToUSD / target.rateToUSD;
  };

  const handleBaseCodeChange = (newBase: string) => {
    setInternalBaseCode(newBase);
    if (onCurrencyChange) {
      const nextQuote = newBase === quoteCode ? baseCode : quoteCode;
      onCurrencyChange(newBase, nextQuote);
    }
  };

  const handleSelectPairFromRow = (rowCode: string) => {
    const nextQuote = rowCode === quoteCode ? baseCode : quoteCode;
    if (onCurrencyChange) {
      onCurrencyChange(rowCode, nextQuote);
      const top = document.getElementById('section-1');
      if (top) top.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleCopy = async (code: string, valueStr: string) => {
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(valueStr);
      setCopyStatus({ code, state: 'copied' });
      setTimeout(() => setCopyStatus((prev) => (prev?.code === code ? null : prev)), 2000);
    } catch {
      setCopyStatus({ code, state: 'error' });
      setTimeout(() => setCopyStatus((prev) => (prev?.code === code ? null : prev)), 2400);
    }
  };

  const q = searchQuery.trim().toLowerCase();

  const matchesSearch = (c: PopularCurrency) =>
    !q ||
    c.code.toLowerCase().includes(q) ||
    c.name.toLowerCase().includes(q) ||
    c.category.toLowerCase().includes(q);

  const filteredCurrencies = popularCurrencies.filter((c) => {
    const catOk = categoryFilter === 'All' || c.category === categoryFilter;
    return catOk && matchesSearch(c);
  });

  const multiConverterRows = allCurrenciesWithLocal.filter(
    (c) => c.code !== baseCode && matchesSearch(c)
  );

  // Live benchmark anchor cards computed directly from active currencies
  const benchmarkAnchors = useMemo(() => {
    const codes = [
      { code: 'USD', label: 'USD Benchmark', sym: '$1' },
      { code: 'SGD', label: 'SGD ASEAN Anchor', sym: 'S$1' },
      { code: 'CNY', label: 'CNY Trade Corridor', sym: '¥1' },
    ];
    return codes
      .map((item) => {
        const entry = allCurrenciesWithLocal.find((c) => c.code === item.code);
        if (!entry || !baseCurrency.rateToUSD || !quoteCurrency.rateToUSD) return null;
        return {
          ...item,
          inBase: entry.rateToUSD / baseCurrency.rateToUSD,
          inQuote: entry.rateToUSD / quoteCurrency.rateToUSD,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [allCurrenciesWithLocal, baseCurrency, quoteCurrency]);

  const presets = isVND
    ? [100000, 500000, 1000000, 5000000]
    : isHighDenom
    ? [500000, 1000000, 2500000, 5000000]
    : [50, 100, 500, 1000];

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-5">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
            04 · Cross-Currency Matrix
          </p>
          <h2 className="text-xl sm:text-2xl font-bold font-heading text-[var(--ink)] mt-0.5">
            Global &amp; ASEAN Rates vs. {baseFlag} {baseCode} / {quoteFlag} {quoteCode}
          </h2>
        </div>

        {/* Shared Currency Search */}
        <div className="relative w-full sm:w-64">
          <Search
            className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="input-matrix-search" className="sr-only">
            Search currencies by code, name, or region
          </label>
          <input
            id="input-matrix-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter currency (e.g. SGD, Yen)"
            className="w-full min-h-[44px] sm:min-h-[36px] pl-9 pr-9 py-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border-strong)] text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear currency search"
              className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Main 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Multi-Currency Simultaneous Converter */}
        <div className="lg:col-span-5 bg-[var(--surface)] rounded-2xl border border-[var(--border-hairline)] p-4 sm:p-5 shadow-xs space-y-3.5">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-hairline)]">
            <div>
              <h3 className="text-sm font-bold font-heading text-[var(--ink)]">
                Simultaneous Converter
              </h3>
              <p className="text-xs text-[var(--ink-muted)]">
                Click any row to copy converted value
              </p>
            </div>
            <Globe2 className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
          </div>

          <div className="bg-[var(--well)] rounded-xl p-3 border border-[var(--border-strong)] space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <label
                htmlFor="input-matrix-calc-amount"
                className="font-semibold uppercase tracking-wide text-[var(--ink-muted)]"
              >
                Base Amount
              </label>
              <span className="font-medium text-[var(--ink-secondary)]">{baseCurrency.name}</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="input-matrix-calc-amount"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={calcAmount}
                onChange={(e) => setCalcAmount(e.target.value)}
                placeholder="0"
                className="w-full min-w-0 bg-transparent text-xl font-mono font-bold text-[var(--ink)] tabular-nums focus:outline-none"
              />
              <label htmlFor="select-matrix-base" className="sr-only">
                Base currency
              </label>
              <select
                id="select-matrix-base"
                value={baseCode}
                onChange={(e) => handleBaseCodeChange(e.target.value)}
                className="min-h-[44px] sm:min-h-[34px] bg-white border border-[var(--border-strong)] text-[var(--ink)] font-bold font-mono text-xs px-2.5 py-1 rounded-lg cursor-pointer shrink-0"
              >
                {allCurrenciesWithLocal.map((c) => (
                  <option key={`mb-${c.code}`} value={c.code}>
                    {c.flag} {c.code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {presets.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setCalcAmount(String(v))}
                className={`min-h-[36px] sm:min-h-[28px] px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition-colors cursor-pointer tabular-nums ${
                  numAmount === v
                    ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                    : 'bg-[var(--well)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:bg-[var(--surface)]'
                }`}
              >
                {v >= 1000000 ? `${v / 1000000}M` : v.toLocaleString('en-US')} {baseCode}
              </button>
            ))}
          </div>

          {/* Scrollable Copyable Rows */}
          <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1">
            {multiConverterRows.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)] text-center py-6">
                No currencies match &ldquo;{searchQuery}&rdquo;.
              </p>
            ) : (
              multiConverterRows.map((cur) => {
                const cross = getCrossRate(cur);
                const converted = numAmount * cross;
                const isLarge = HIGH_DENOM.has(cur.code);
                const formattedVal = isLarge
                  ? `${Math.round(converted).toLocaleString('en-US')} ${cur.symbol || cur.code}`
                  : `${cur.symbol} ${converted.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}`;
                const rowCopy = copyStatus?.code === cur.code ? copyStatus.state : null;

                return (
                  <button
                    key={cur.code}
                    type="button"
                    onClick={() => handleCopy(cur.code, formattedVal)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[var(--well)] hover:bg-[var(--accent-soft)] border border-[var(--border-hairline)] hover:border-[var(--accent-border)] flex items-center justify-between gap-2 transition-colors cursor-pointer text-left"
                    aria-label={`Copy ${formattedVal} (${cur.name})`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-base shrink-0" aria-hidden="true">
                        {cur.flag}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-[var(--ink)] text-xs flex items-center gap-1.5">
                          <span className="font-mono">{cur.code}</span>
                          <span className="text-[11px] text-[var(--ink-muted)] font-normal truncate">
                            {cur.name}
                          </span>
                        </div>
                        <span className="text-[11px] text-[var(--ink-muted)] font-mono tabular-nums">
                          1 {baseCode} = {formatMatrixRate(cross, cur.code)} {cur.code}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 font-mono tabular-nums">
                      <span className="text-xs font-bold text-[var(--ink)]">{formattedVal}</span>
                      {rowCopy === 'copied' ? (
                        <Check className="w-3.5 h-3.5 text-[var(--gain)]" aria-hidden="true" />
                      ) : rowCopy === 'error' ? (
                        <AlertCircle className="w-3.5 h-3.5 text-[var(--loss)]" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Cross Matrix Table + Live Benchmark Cards */}
        <div className="lg:col-span-7 bg-[var(--surface)] rounded-2xl border border-[var(--border-hairline)] p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-[var(--border-hairline)]">
            <div>
              <h3 className="text-sm font-bold font-heading text-[var(--ink)]">
                World &amp; ASEAN Cross Matrix
              </h3>
              <p className="text-xs text-[var(--ink-muted)]">
                1 unit quoted in {baseCode}, {quoteCode}, and USD
              </p>
            </div>

            <div
              className="flex flex-wrap items-center gap-1 bg-[var(--well)] p-1 rounded-xl border border-[var(--border-hairline)]"
              role="group"
              aria-label="Filter currencies by region"
            >
              {['All', 'Major', 'Regional ASEAN', 'East Asia'].map((cat) => {
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    aria-pressed={active}
                    className={`min-h-[36px] sm:min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-white text-[var(--accent)] shadow-xs'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {cat === 'Regional ASEAN' ? 'ASEAN' : cat}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredCurrencies.length === 0 ? (
            <div className="p-8 rounded-xl bg-[var(--well)] border border-dashed border-[var(--border-strong)] text-center space-y-2">
              <p className="text-sm font-semibold text-[var(--ink)]">No matching currencies</p>
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('All');
                  setSearchQuery('');
                }}
                className="min-h-[44px] sm:min-h-[36px] px-4 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <>
              {/* Desktop & Tablet Table */}
              <div className="hidden sm:block overflow-x-auto max-h-[380px] overflow-y-auto border border-[var(--border-hairline)] rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 z-10 bg-[var(--well)] border-b border-[var(--border-hairline)]">
                    <tr className="text-[var(--ink-muted)] font-semibold uppercase tracking-wider text-[11px]">
                      <th className="py-2.5 px-3">Currency</th>
                      <th className="py-2.5 px-3 text-right">In {baseCode}</th>
                      <th className="py-2.5 px-3 text-right">In {quoteCode}</th>
                      <th className="py-2.5 px-3 text-right">In USD</th>
                      <th className="py-2.5 px-3 text-right">24h</th>
                      <th className="py-2.5 px-3 text-right">Pair</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)] font-mono tabular-nums">
                    {filteredCurrencies.map((cur) => {
                      const isPos = cur.change24hPct >= 0;
                      const curInBase =
                        baseCurrency.rateToUSD > 0 ? cur.rateToUSD / baseCurrency.rateToUSD : 0;
                      const curInQuote =
                        quoteCurrency.rateToUSD > 0 ? cur.rateToUSD / quoteCurrency.rateToUSD : 0;

                      return (
                        <tr key={cur.code} className="hover:bg-[var(--well)]/60 transition-colors">
                          <td className="py-2.5 px-3 font-sans">
                            <div className="flex items-center gap-2">
                              <span className="text-sm shrink-0" aria-hidden="true">
                                {cur.flag}
                              </span>
                              <div>
                                <span className="font-mono font-bold text-[var(--ink)] block">
                                  {cur.code}
                                </span>
                                <span className="text-[11px] text-[var(--ink-muted)] block leading-tight">
                                  {cur.name}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-[var(--ink)] whitespace-nowrap">
                            {formatMatrixRate(curInBase, baseCode)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-[var(--accent)] whitespace-nowrap">
                            {formatMatrixRate(curInQuote, quoteCode)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-[var(--ink-secondary)] whitespace-nowrap">
                            {formatUsdParity(cur.rateToUSD)}
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[11px] font-semibold border ${
                                isPos
                                  ? 'bg-[var(--gain-soft)] text-[var(--gain)] border-[var(--gain-border)]'
                                  : 'bg-[var(--loss-soft)] text-[var(--loss)] border-[var(--loss-border)]'
                              }`}
                            >
                              {isPos ? (
                                <TrendingUp className="w-3 h-3" aria-hidden="true" />
                              ) : (
                                <TrendingDown className="w-3 h-3" aria-hidden="true" />
                              )}
                              {isPos ? '+' : ''}
                              {cur.change24hPct.toFixed(2)}%
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleSelectPairFromRow(cur.code)}
                              className="inline-flex items-center gap-0.5 px-2 py-1 rounded-md bg-[var(--well)] hover:bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-hairline)] hover:border-[var(--accent-border)] font-sans text-[11px] font-semibold cursor-pointer"
                              title={`Load ${cur.code}/${cur.code === quoteCode ? baseCode : quoteCode} in converter`}
                            >
                              <span>Use</span>
                              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List (Zero Horizontal Clipping) */}
              <div className="sm:hidden space-y-2.5 max-h-[440px] overflow-y-auto pr-0.5">
                {filteredCurrencies.map((cur) => {
                  const isPos = cur.change24hPct >= 0;
                  const curInBase =
                    baseCurrency.rateToUSD > 0 ? cur.rateToUSD / baseCurrency.rateToUSD : 0;
                  const curInQuote =
                    quoteCurrency.rateToUSD > 0 ? cur.rateToUSD / quoteCurrency.rateToUSD : 0;

                  return (
                    <div
                      key={`mob-m-${cur.code}`}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--well)]/60 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-base shrink-0" aria-hidden="true">
                            {cur.flag}
                          </span>
                          <div className="min-w-0">
                            <span className="font-mono font-bold text-xs text-[var(--ink)] block">
                              {cur.code}
                            </span>
                            <span className="text-[11px] text-[var(--ink-muted)] block truncate">
                              {cur.name}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[11px] font-mono font-semibold border shrink-0 ${
                            isPos
                              ? 'bg-[var(--gain-soft)] text-[var(--gain)] border-[var(--gain-border)]'
                              : 'bg-[var(--loss-soft)] text-[var(--loss)] border-[var(--loss-border)]'
                          }`}
                        >
                          {isPos ? (
                            <TrendingUp className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <TrendingDown className="w-3 h-3" aria-hidden="true" />
                          )}
                          {isPos ? '+' : ''}
                          {cur.change24hPct.toFixed(2)}%
                        </span>
                      </div>

                      <dl className="grid grid-cols-3 gap-1.5 text-[11px] font-mono tabular-nums pt-1.5 border-t border-[var(--border-hairline)]">
                        <div>
                          <dt className="text-[10px] font-sans text-[var(--ink-muted)]">In {baseCode}</dt>
                          <dd className="font-bold text-[var(--ink)]">{formatMatrixRate(curInBase, baseCode)}</dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-sans text-[var(--ink-muted)]">In {quoteCode}</dt>
                          <dd className="font-bold text-[var(--accent)]">{formatMatrixRate(curInQuote, quoteCode)}</dd>
                        </div>
                        <div className="text-right">
                          <dt className="text-[10px] font-sans text-[var(--ink-muted)]">USD</dt>
                          <dd className="font-semibold text-[var(--ink-secondary)]">{formatUsdParity(cur.rateToUSD)}</dd>
                        </div>
                      </dl>

                      <button
                        type="button"
                        onClick={() => handleSelectPairFromRow(cur.code)}
                        className="w-full min-h-[40px] px-3 py-1.5 rounded-lg bg-white hover:bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-hairline)] font-semibold text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <span>Load {cur.code}/{cur.code === quoteCode ? baseCode : quoteCode}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* Live Benchmark Anchors */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-[var(--border-hairline)]">
            {benchmarkAnchors.map((b) => (
              <div
                key={b.code}
                className="p-3 rounded-xl bg-[var(--well)] border border-[var(--border-hairline)]"
              >
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)] block">
                  {b.label}
                </span>
                <span className="font-mono font-bold text-[var(--ink)] text-xs mt-1 block tabular-nums">
                  {b.sym} {b.code} = {formatMatrixRate(b.inBase, baseCode)} {baseCode}
                </span>
                <span className="font-mono text-[11px] text-[var(--ink-muted)] block tabular-nums">
                  ≈ {formatMatrixRate(b.inQuote, quoteCode)} {quoteCode}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
