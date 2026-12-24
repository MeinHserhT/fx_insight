'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Header, type FeedStatus } from '@/components/Header';
import { SectionSpotConverter } from '@/components/SectionSpotConverter';
import { SectionHistoricalChart } from '@/components/SectionHistoricalChart';
import { SectionMarketProviders } from '@/components/SectionMarketProviders';
import { SectionCurrencyMatrix } from '@/components/SectionCurrencyMatrix';
import { SkeletonLoader } from '@/components/SkeletonLoader';
import { RatesApiResponse, TimeRange, PopularCurrency } from '@/lib/types';
import {
  computePeriodStats,
  transformHistoricalForPair,
  enrichWithMovingAverages,
} from '@/lib/rate-service';
import {
  getDefaultRatesApiResponse,
  generateDefaultMarketProviders,
} from '@/lib/default-rates';
import { getHistoricalFromFrankfurter } from '@/lib/frankfurter-service';
import { AlertCircle } from 'lucide-react';

const SECTIONS = ['section-1', 'section-2', 'section-3', 'section-4'] as const;
const VALID_RANGES: TimeRange[] = ['1D', '1W', '1M', '1Y', '5Y', '10Y', 'MAX'];

export default function Home() {
  const [data, setData] = useState<RatesApiResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [feedStatus, setFeedStatus] = useState<FeedStatus>('loading');
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedRange, setSelectedRange] = useState<TimeRange>('1Y');
  const [activeSection, setActiveSection] = useState<string>('section-1');

  const [fromCode, setFromCode] = useState<string>('MYR');
  const [toCode, setToCode] = useState<string>('VND');
  const [isChartLoading, setIsChartLoading] = useState<boolean>(false);
  const hasRestoredUrlRef = useRef(false);

  // Restore shareable pair & range from URL search params on client mount
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const params = new URLSearchParams(window.location.search);
        const urlFrom = params.get('from')?.toUpperCase();
        const urlTo = params.get('to')?.toUpperCase();
        const urlRange = params.get('range')?.toUpperCase() as TimeRange | undefined;
        if (urlFrom && /^[A-Z]{3}$/.test(urlFrom)) setFromCode(urlFrom);
        if (urlTo && /^[A-Z]{3}$/.test(urlTo)) setToCode(urlTo);
        if (urlRange && VALID_RANGES.includes(urlRange)) setSelectedRange(urlRange);
      } catch {
        // Ignore malformed URL params
      } finally {
        hasRestoredUrlRef.current = true;
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist active pair & range in URL query string after initial restore
  useEffect(() => {
    if (!hasRestoredUrlRef.current) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('from', fromCode);
      url.searchParams.set('to', toCode);
      url.searchParams.set('range', selectedRange);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore in restricted history contexts
    }
  }, [fromCode, toCode, selectedRange]);

  // Client-side live fetch fallback for static export hosting
  const fetchLiveFallbackClient = useCallback(
    async (
      rangeKey: TimeRange = selectedRange
    ): Promise<{ response: RatesApiResponse; status: FeedStatus } | null> => {
      const defaultData = getDefaultRatesApiResponse();
      let liveSpotOk = false;
      let liveVND = defaultData.currentRate;
      let rawRates: Record<string, number> | undefined;

      try {
        const res = await fetch('https://open.er-api.com/v6/latest/MYR', {
          signal: AbortSignal.timeout(4500),
        });
        if (res.ok) {
          const json = await res.json();
          if (json && json.rates && typeof json.rates.VND === 'number' && json.rates.VND > 0) {
            liveVND = parseFloat(json.rates.VND.toFixed(2));
            rawRates = json.rates as Record<string, number>;
            liveSpotOk = true;
          }
        }
      } catch {
        // Proceed to check historical endpoint or fall back cleanly
      }

      let liveHistoryOk = false;
      const updatedHistorical = { ...defaultData.historicalByRange };
      try {
        const frankfurterSeries = await getHistoricalFromFrankfurter(rangeKey, liveVND);
        if (frankfurterSeries && frankfurterSeries.length > 2) {
          updatedHistorical[rangeKey] = enrichWithMovingAverages(frankfurterSeries);
          liveHistoryOk = true;
        }
      } catch {
        // Keep reference curve
      }

      if (!liveSpotOk && !liveHistoryOk) {
        return null;
      }

      // Reconcile every popular currency at full precision from live rawRates
      const usdPerMyr = rawRates?.USD && rawRates.USD > 0 ? rawRates.USD : 1 / 4.425;
      const updatedCurrencies: PopularCurrency[] = defaultData.popularCurrencies.map((c) => {
        const perMyr = rawRates?.[c.code];
        if (typeof perMyr === 'number' && perMyr > 0) {
          const rateToMYR = 1 / perMyr;
          return {
            ...c,
            rateToMYR,
            rateToUSD: rateToMYR * usdPerMyr,
            rateToVND: rateToMYR * liveVND,
          };
        }
        return {
          ...c,
          rateToVND: c.rateToMYR * liveVND,
        };
      });

      const status: FeedStatus = liveSpotOk && liveHistoryOk ? 'live' : 'partial';
      const sourceLabel =
        status === 'live'
          ? 'open.er-api.com & Frankfurter (ECB)'
          : liveSpotOk
          ? 'open.er-api.com spot + reference history'
          : 'Frankfurter history + benchmark spot';

      // Recompute 24h/latest delta honestly from 1Y or active curve if available
      const activeSeries = updatedHistorical[rangeKey] || updatedHistorical['1Y'] || [];
      const lastPt = activeSeries[activeSeries.length - 1];
      const prevPt = activeSeries[activeSeries.length - 2] || lastPt;
      const change24h =
        lastPt && prevPt ? parseFloat((lastPt.rate - prevPt.rate).toFixed(2)) : defaultData.change24h;
      const change24hPct =
        prevPt && prevPt.rate > 0
          ? parseFloat(((change24h / prevPt.rate) * 100).toFixed(3))
          : defaultData.change24hPct;

      return {
        status,
        response: {
          ...defaultData,
          currentRate: liveVND,
          inverseRate: parseFloat((1 / liveVND).toFixed(7)),
          change24h,
          change24hPct,
          historicalByRange: updatedHistorical,
          historical: updatedHistorical['1Y'] || defaultData.historical,
          providers: generateDefaultMarketProviders(liveVND),
          popularCurrencies: updatedCurrencies,
          lastUpdated: new Date().toISOString(),
          source: sourceLabel,
        },
      };
    },
    [selectedRange]
  );

  // Fetch exchange rates from /api/rates, falling back cleanly on static export hosting
  const fetchData = useCallback(
    async (isManual = false) => {
      try {
        if (isManual) setIsLoading(true);
        setNotice(null);
        const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
        const url = isManual ? `${basePath}/api/rates?refresh=true` : `${basePath}/api/rates`;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 7000);
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timeoutId);

        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          throw new Error('Non-JSON response (static export)');
        }
        const json: RatesApiResponse = await res.json();
        if (json && json.currentRate) {
          setData(json);
          setFeedStatus('live');
          return;
        }
        throw new Error('Invalid rate payload');
      } catch {
        const fallbackResult = await fetchLiveFallbackClient();
        if (fallbackResult) {
          setData(fallbackResult.response);
          setFeedStatus(fallbackResult.status);
          setNotice(null);
        } else {
          setData((prev) => prev || {
            ...getDefaultRatesApiResponse(),
            source: 'Offline benchmark rates (live feed unreachable)',
          });
          setFeedStatus('offline');
          setNotice('Live exchange feeds are unreachable. Showing offline benchmark rates.');
        }
      } finally {
        setIsLoading(false);
        setIsChartLoading(false);
      }
    },
    [fetchLiveFallbackClient]
  );

  const handleRangeChange = useCallback(
    async (range: TimeRange) => {
      setSelectedRange(range);
      setIsChartLoading(true);
      try {
        const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);
        const res = await fetch(`${basePath}/api/rates?refresh=true`, { signal: controller.signal });
        clearTimeout(timeoutId);
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const json: RatesApiResponse = await res.json();
          if (json && json.currentRate) {
            setData(json);
            setFeedStatus('live');
            return;
          }
        }
        throw new Error('API route unavailable');
      } catch {
        const liveResult = await fetchLiveFallbackClient(range);
        if (liveResult) {
          setData(liveResult.response);
          setFeedStatus(liveResult.status);
        }
      } finally {
        setIsChartLoading(false);
      }
    },
    [fetchLiveFallbackClient]
  );

  // Initial load + 60s background refresh
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) {
        void fetchData(false);
      }
    });
    const interval = setInterval(() => {
      void fetchData(false);
    }, 60000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [fetchData]);

  // Track active section with native IntersectionObserver (no scroll hijacking)
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: '-12% 0px -65% 0px', threshold: [0.05, 0.25, 0.5] }
    );

    SECTIONS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [isLoading, data]);

  const scrollToSection = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    setActiveSection(id);
  }, []);

  const liveRate = data?.currentRate || 6436.9;
  const inverseRate = liveRate > 0 ? 1 / liveRate : 0;

  // Derive USD/MYR consistently from live popularCurrencies
  const usdToMyr = useMemo(() => {
    const usdEntry = data?.popularCurrencies?.find((c) => c.code === 'USD');
    return usdEntry && usdEntry.rateToMYR > 0 ? usdEntry.rateToMYR : 4.425;
  }, [data]);

  const allCurrenciesWithLocal: PopularCurrency[] = useMemo(() => {
    const map = new Map<string, PopularCurrency>();
    map.set('MYR', {
      code: 'MYR',
      name: 'Malaysian Ringgit',
      symbol: 'RM',
      flag: '🇲🇾',
      rateToUSD: 1 / usdToMyr,
      rateToMYR: 1.0,
      rateToVND: liveRate,
      change24hPct: data?.change24hPct || 0,
      category: 'Regional ASEAN',
    });
    map.set('VND', {
      code: 'VND',
      name: 'Vietnamese Dong',
      symbol: '₫',
      flag: '🇻🇳',
      rateToUSD: 1 / (usdToMyr * liveRate),
      rateToMYR: 1 / liveRate,
      rateToVND: 1.0,
      change24hPct: -(data?.change24hPct || 0),
      category: 'Regional ASEAN',
    });
    (data?.popularCurrencies || []).forEach((c) => {
      if (c.code !== 'MYR' && c.code !== 'VND') {
        map.set(c.code, c);
      }
    });
    return Array.from(map.values());
  }, [data, liveRate, usdToMyr]);

  const fromCurrency =
    allCurrenciesWithLocal.find((c) => c.code === fromCode) || allCurrenciesWithLocal[0];
  const toCurrency =
    allCurrenciesWithLocal.find((c) => c.code === toCode) || allCurrenciesWithLocal[1];

  const activeCrossRate = useMemo(() => {
    if (fromCode === toCode) return 1;
    if (fromCode === 'MYR' && toCode === 'VND') return liveRate;
    if (fromCode === 'VND' && toCode === 'MYR') return inverseRate;
    return fromCurrency.rateToUSD && toCurrency.rateToUSD
      ? fromCurrency.rateToUSD / toCurrency.rateToUSD
      : 1;
  }, [fromCode, toCode, liveRate, inverseRate, fromCurrency, toCurrency]);

  const activeInverseCrossRate = activeCrossRate > 0 ? 1 / activeCrossRate : 0;

  const transformedHistoricalByRange = useMemo(() => {
    if (!data?.historicalByRange) return undefined;
    const isDefaultPair = fromCode === 'MYR' && toCode === 'VND';
    return transformHistoricalForPair(
      data.historicalByRange,
      fromCurrency.rateToUSD,
      toCurrency.rateToUSD,
      activeCrossRate,
      isDefaultPair
    );
  }, [data, fromCurrency, toCurrency, activeCrossRate, fromCode, toCode]);

  const currentStats = useMemo(() => {
    if (!transformedHistoricalByRange) {
      return {
        currentRate: activeCrossRate,
        inverseRate: activeInverseCrossRate,
        change24h: 0,
        change24hPct: 0,
        high: activeCrossRate,
        highDate: '',
        low: activeCrossRate,
        lowDate: '',
        average: activeCrossRate,
        totalChange: 0,
        totalChangePct: 0,
        week52High: activeCrossRate,
        week52HighDate: '',
        week52Low: activeCrossRate,
        week52LowDate: '',
        volatility: 0,
        rangePositionPct: 50,
      };
    }
    const series =
      transformedHistoricalByRange[selectedRange] || transformedHistoricalByRange['1Y'] || [];
    const oneYearSeries = transformedHistoricalByRange['1Y'] || series;
    return computePeriodStats(series, oneYearSeries);
  }, [transformedHistoricalByRange, selectedRange, activeCrossRate, activeInverseCrossRate]);

  const handleCurrencyChange = useCallback((from: string, to: string) => {
    setFromCode(from);
    setToCode(to);
  }, []);

  return (
    <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)] flex flex-col">
      <Header
        lastUpdated={data?.lastUpdated || null}
        isLoading={isLoading}
        onRefresh={() => fetchData(true)}
        source={data?.source || 'Connecting…'}
        feedStatus={feedStatus}
        activeSection={activeSection}
        onNavigateSection={scrollToSection}
        baseCode={fromCode}
        quoteCode={toCode}
        baseFlag={fromCurrency.flag}
        quoteFlag={toCurrency.flag}
      />

      {notice && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 w-full">
          <div
            role="status"
            className="p-3.5 rounded-xl bg-[var(--warn-soft)] border border-[var(--warn-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--warn)]"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{notice}</span>
            </div>
            <button
              type="button"
              onClick={() => fetchData(true)}
              className="self-start sm:self-auto min-h-[36px] px-3 py-1 rounded-lg bg-white border border-[var(--warn-border)] text-[var(--warn)] font-semibold hover:bg-[var(--well)] transition-colors cursor-pointer"
            >
              Retry live feed
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 w-full">
        {isLoading && !data ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
            <SkeletonLoader />
          </div>
        ) : (
          <>
            <section
              id="section-1"
              className="ledger-surface border-b border-[var(--border-hairline)] scroll-mt-[104px] md:scroll-mt-[60px]"
            >
              <SectionSpotConverter
                currentRate={liveRate}
                inverseRate={inverseRate}
                stats={currentStats}
                change24h={data?.change24h || 0}
                change24hPct={data?.change24hPct || 0}
                source={data?.source || 'Offline benchmark'}
                feedStatus={feedStatus}
                selectedRangeLabel={selectedRange}
                lastUpdated={data?.lastUpdated || null}
                popularCurrencies={data?.popularCurrencies || []}
                fromCode={fromCode}
                toCode={toCode}
                onCurrencyChange={handleCurrencyChange}
              />
            </section>

            <section
              id="section-2"
              className="bg-[var(--band)] border-b border-[var(--border-hairline)] scroll-mt-[104px] md:scroll-mt-[60px]"
            >
              <SectionHistoricalChart
                historicalByRange={transformedHistoricalByRange}
                selectedRange={selectedRange}
                onRangeChange={handleRangeChange}
                isLoading={isChartLoading || (isLoading && !data)}
                currentRate={activeCrossRate}
                feedStatus={feedStatus}
                baseCode={fromCode}
                quoteCode={toCode}
                baseFlag={fromCurrency.flag}
                quoteFlag={toCurrency.flag}
              />
            </section>

            <section
              id="section-3"
              className="ledger-surface border-b border-[var(--border-hairline)] scroll-mt-[104px] md:scroll-mt-[60px]"
            >
              <SectionMarketProviders
                providers={data?.providers || []}
                midMarketRate={activeCrossRate}
                liveMYRtoVND={liveRate}
                baseCode={fromCode}
                quoteCode={toCode}
                baseFlag={fromCurrency.flag}
                quoteFlag={toCurrency.flag}
                baseRateToMYR={fromCurrency.rateToMYR || 1.0}
              />
            </section>

            <section
              id="section-4"
              className="bg-[var(--band)] scroll-mt-[104px] md:scroll-mt-[60px]"
            >
              <SectionCurrencyMatrix
                popularCurrencies={data?.popularCurrencies || []}
                liveMYRtoVND={liveRate}
                baseCode={fromCode}
                quoteCode={toCode}
                baseFlag={fromCurrency.flag}
                quoteFlag={toCurrency.flag}
                onCurrencyChange={handleCurrencyChange}
              />
            </section>
          </>
        )}
      </main>

      <footer className="w-full border-t border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--ink-muted)] py-8 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-6 space-y-2">
            <div className="flex items-center gap-2">
              <span className="font-bold font-heading text-sm text-[var(--ink)] tracking-tight uppercase">
                Forex<span className="text-[var(--accent)]">Sync</span>
              </span>
              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[var(--well)] border border-[var(--border-hairline)] text-[var(--ink-secondary)]">
                {fromCode}/{toCode}
              </span>
            </div>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed max-w-lg">
              Reference FX converter, multi-horizon historical chart, and remittance spread desk
              focused on the Malaysian Ringgit / Vietnamese Dong corridor and regional cross pairs.
            </p>
          </div>

          <div className="md:col-span-3 space-y-2">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
              Sections
            </h3>
            <ul className="space-y-1.5">
              {[
                { id: 'section-1', label: 'Spot Rate & Converter' },
                { id: 'section-2', label: 'Historical Chart (2001–Now)' },
                { id: 'section-3', label: 'Remittance Providers' },
                { id: 'section-4', label: 'Cross-Currency Matrix' },
              ].map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => scrollToSection(item.id)}
                    className="text-xs text-[var(--ink-secondary)] hover:text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3 space-y-2">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
              Data &amp; Methodology
            </h3>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              Spot quotes refresh every 60 seconds when connected. Provider fees, spreads, and
              local cost benchmarks are indicative estimates—confirm final terms before executing a
              transfer.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
