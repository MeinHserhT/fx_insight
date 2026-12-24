'use client';

import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  ReferenceDot,
  CartesianGrid,
} from 'recharts';
import { Download, TrendingUp, TrendingDown, BarChart3 } from 'lucide-react';
import { RateDataPoint, TimeRange } from '@/lib/types';
import type { FeedStatus } from '@/components/Header';

interface SectionHistoricalChartProps {
  historicalByRange?: Record<TimeRange, RateDataPoint[]>;
  selectedRange: TimeRange;
  onRangeChange: (range: TimeRange) => void;
  isLoading: boolean;
  currentRate: number;
  feedStatus?: FeedStatus;
  baseCode?: string;
  quoteCode?: string;
  baseFlag?: string;
  quoteFlag?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: readonly { payload?: RateDataPoint }[];
  showSMA7?: boolean;
  showSMA30?: boolean;
  baseCode?: string;
  quoteCode?: string;
}

function formatChartValue(val: number, qCode: string): string {
  if (!Number.isFinite(val)) return '0.00';
  if (qCode === 'VND' || qCode === 'IDR') {
    return val.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
  }
  if (qCode === 'KRW' || qCode === 'JPY') {
    return val.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  }
  if (val >= 100) {
    return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  if (val < 0.01) {
    return val.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 6 });
  }
  return val.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
}

function ChartTooltipContent({
  active,
  payload,
  showSMA7,
  showSMA30,
  baseCode = 'MYR',
  quoteCode = 'VND',
}: CustomTooltipProps) {
  if (!active || !payload || !payload.length || !payload[0].payload) return null;
  const point = payload[0].payload;
  const unitLabel = baseCode === 'VND' ? `100,000 ${baseCode}` : `1 ${baseCode}`;

  return (
    <div className="bg-[#131a22] text-[#f4f2ec] p-3 rounded-xl shadow-lg border border-[#2c3643] text-xs space-y-1.5 min-w-[180px]">
      <div className="text-[#c5cbd3] font-mono text-[11px] flex items-center justify-between gap-3">
        <span>{point.date}</span>
        {point.eventNote && (
          <span className="text-[#f3c677] font-sans font-semibold text-[11px]">★ Event</span>
        )}
      </div>

      <div className="font-mono text-base font-bold text-[#7ad6b0] tabular-nums">
        {formatChartValue(point.rate, quoteCode)} {quoteCode}
        <span className="text-[11px] text-[#c5cbd3] font-normal ml-1.5">/ {unitLabel}</span>
      </div>

      {point.eventNote && (
        <p className="text-[11px] text-[#f3d8a4] border-t border-[#2c3643] pt-1.5 max-w-[220px] leading-snug">
          {point.eventNote}
        </p>
      )}

      {showSMA7 && point.sma7 !== undefined && (
        <div className="text-[11px] text-[#f5b951] font-mono tabular-nums flex items-center justify-between gap-2">
          <span>-- SMA 7</span>
          <span>{formatChartValue(point.sma7, quoteCode)}</span>
        </div>
      )}
      {showSMA30 && point.sma30 !== undefined && (
        <div className="text-[11px] text-[#7cc4ec] font-mono tabular-nums flex items-center justify-between gap-2">
          <span>·· SMA 30</span>
          <span>{formatChartValue(point.sma30, quoteCode)}</span>
        </div>
      )}
    </div>
  );
}

const RANGES: { id: TimeRange; label: string; title: string }[] = [
  { id: '1D', label: '1D', title: '24-hour intraday points' },
  { id: '1W', label: '1W', title: 'Past 7 days' },
  { id: '1M', label: '1M', title: 'Past 30 days' },
  { id: '1Y', label: '1Y', title: 'Past 1 year' },
  { id: '5Y', label: '5Y', title: 'Past 5 years' },
  { id: '10Y', label: '10Y', title: 'Past 10 years' },
  { id: 'MAX', label: '2001–Now', title: '2001 to present historical curve' },
];

export function SectionHistoricalChart({
  historicalByRange,
  selectedRange,
  onRangeChange,
  isLoading,
  currentRate,
  feedStatus = 'live',
  baseCode = 'MYR',
  quoteCode = 'VND',
  baseFlag = '🇲🇾',
  quoteFlag = '🇻🇳',
}: SectionHistoricalChartProps) {
  const [showSMA7, setShowSMA7] = useState<boolean>(true);
  const [showSMA30, setShowSMA30] = useState<boolean>(false);
  const [showHighLow, setShowHighLow] = useState<boolean>(true);

  const unitScale = baseCode === 'VND' ? 100000 : 1;

  const data = useMemo(() => {
    if (!historicalByRange) return [];
    const raw = historicalByRange[selectedRange] || [];
    if (unitScale === 1) return raw;
    return raw.map((pt) => ({
      ...pt,
      rate: pt.rate * unitScale,
      sma7: pt.sma7 !== undefined ? pt.sma7 * unitScale : undefined,
      sma30: pt.sma30 !== undefined ? pt.sma30 * unitScale : undefined,
    }));
  }, [historicalByRange, selectedRange, unitScale]);

  const { metrics, highestPoint, lowestPoint } = useMemo(() => {
    const fallbackRate = currentRate * unitScale;
    if (!data.length) {
      return {
        metrics: {
          high: fallbackRate,
          low: fallbackRate,
          last: fallbackRate,
          change: 0,
          changePct: 0,
          avg: fallbackRate,
          volatility: 0,
        },
        highestPoint: null,
        lowestPoint: null,
      };
    }

    let maxP = data[0];
    let minP = data[0];
    let sum = 0;

    for (const p of data) {
      if (p.rate > maxP.rate) maxP = p;
      if (p.rate < minP.rate) minP = p;
      sum += p.rate;
    }

    const first = data[0].rate;
    const last = data[data.length - 1].rate;
    const change = last - first;
    const changePct = first > 0 ? (change / first) * 100 : 0;
    const avg = sum / data.length;
    const variance =
      data.reduce((acc, p) => acc + Math.pow(p.rate - avg, 2), 0) / data.length;
    const volatility = avg > 0 ? (Math.sqrt(variance) / avg) * 100 : 0;

    return {
      metrics: {
        high: maxP.rate,
        low: minP.rate,
        last,
        change,
        changePct,
        avg,
        volatility,
      },
      highestPoint: maxP,
      lowestPoint: minP,
    };
  }, [data, currentRate, unitScale]);

  const isRangePositive = metrics.changePct >= 0;

  const handleExportCSV = () => {
    if (!data.length) return;
    const headers = `Date,Rate_${quoteCode}_per_${unitScale}_${baseCode},Inverse_${baseCode}_per_${quoteCode}\n`;
    const rows = data.map((d) => `${d.date},${d.rate},${d.inverseRate}`).join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${baseCode}_${quoteCode}_${selectedRange}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const span = metrics.high - metrics.low;
  const pad = span > 0 ? span * 0.14 : Math.max(metrics.last * 0.015, 0.0001);
  const rawMin = Math.max(0, metrics.low - pad);
  const rawMax = metrics.high + pad;
  const yMin = rawMax >= 100 ? Math.floor(rawMin / 10) * 10 : rawMin;
  const yMax = rawMax >= 100 ? Math.ceil(rawMax / 10) * 10 : rawMax;

  const seriesLabel =
    selectedRange === '1D'
      ? 'Intraday curve (illustrative hourly profile)'
      : feedStatus === 'offline'
      ? 'Offline reference series'
      : baseCode === 'MYR' && quoteCode === 'VND'
      ? 'Historical ECB/Frankfurter cross-series'
      : `Scaled from MYR/VND (${baseCode}/${quoteCode} ratio)`;

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-5">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
            02 · Historical Series
          </p>
          <h2 className="text-xl sm:text-2xl font-bold font-heading text-[var(--ink)] mt-0.5">
            {baseFlag} {baseCode} / {quoteFlag} {quoteCode} Multi-Horizon Chart
          </h2>
        </div>
        <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-[var(--surface)] border border-[var(--border-hairline)] text-[var(--ink-secondary)] self-start sm:self-auto">
          {seriesLabel}
        </span>
      </div>

      {/* Main Chart Card */}
      <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border-hairline)] p-4 sm:p-6 shadow-xs space-y-4">
        {/* Top Metric + Controls */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
          <div className="flex items-baseline gap-2.5 flex-wrap">
            <span className="text-xl sm:text-2xl font-bold font-mono text-[var(--ink)] tabular-nums">
              {unitScale.toLocaleString('en-US')} {baseCode} ={' '}
              {formatChartValue(metrics.last, quoteCode)} {quoteCode}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold font-mono border tabular-nums ${
                isRangePositive
                  ? 'bg-[var(--gain-soft)] text-[var(--gain)] border-[var(--gain-border)]'
                  : 'bg-[var(--loss-soft)] text-[var(--loss)] border-[var(--loss-border)]'
              }`}
            >
              {isRangePositive ? (
                <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {isRangePositive ? '+' : ''}
                {metrics.changePct.toFixed(2)}% ({selectedRange})
              </span>
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            {/* Horizon Tabs */}
            <div
              role="group"
              aria-label="Time horizon"
              className="flex flex-wrap items-center gap-1 bg-[var(--well)] p-1 rounded-xl border border-[var(--border-hairline)]"
            >
              {RANGES.map((r) => {
                const active = selectedRange === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onRangeChange(r.id)}
                    aria-pressed={active}
                    title={r.title}
                    className={`min-h-[44px] sm:min-h-[32px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[var(--accent)] text-white shadow-xs'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-white'
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Series Legend & Overlay Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--well)] border border-[var(--border-hairline)] text-[var(--ink-secondary)] font-medium">
              <span className="w-3.5 h-0.5 bg-[var(--accent)] inline-block" aria-hidden="true" />
              Spot Rate
            </span>

            {selectedRange !== '1D' && (
              <>
                <button
                  type="button"
                  onClick={() => setShowSMA7((v) => !v)}
                  aria-pressed={showSMA7}
                  className={`inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded-lg border font-semibold transition-colors cursor-pointer ${
                    showSMA7
                      ? 'bg-[var(--warn-soft)] text-[var(--warn)] border-[var(--warn-border)]'
                      : 'bg-white text-[var(--ink-muted)] border-[var(--border-hairline)] hover:bg-[var(--well)]'
                  }`}
                >
                  <span
                    className="w-3.5 border-t-2 border-dashed border-[#c97a0a] inline-block"
                    aria-hidden="true"
                  />
                  SMA 7
                </button>
                <button
                  type="button"
                  onClick={() => setShowSMA30((v) => !v)}
                  aria-pressed={showSMA30}
                  className={`inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded-lg border font-semibold transition-colors cursor-pointer ${
                    showSMA30
                      ? 'bg-[var(--info-soft)] text-[var(--info)] border-[var(--info-border)]'
                      : 'bg-white text-[var(--ink-muted)] border-[var(--border-hairline)] hover:bg-[var(--well)]'
                  }`}
                >
                  <span
                    className="w-3.5 border-t-2 border-dotted border-[#1e7aa8] inline-block"
                    aria-hidden="true"
                  />
                  SMA 30
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowHighLow((v) => !v)}
              aria-pressed={showHighLow}
              className={`inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded-lg border font-semibold transition-colors cursor-pointer ${
                showHighLow
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)]'
                  : 'bg-white text-[var(--ink-muted)] border-[var(--border-hairline)] hover:bg-[var(--well)]'
              }`}
            >
              <span>▲/▼ High/Low Lines</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            disabled={!data.length}
            className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[32px] px-3 py-1 rounded-lg bg-[var(--well)] hover:bg-[var(--accent-soft)] text-[var(--ink)] hover:text-[var(--accent)] border border-[var(--border-strong)] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>

        {/* Chart Area */}
        <div className="w-full h-[300px] sm:h-[360px] relative">
          {isLoading ? (
            <div
              className="w-full h-full flex flex-col justify-between p-4 bg-[var(--well)] rounded-xl border border-[var(--border-hairline)] animate-pulse"
              role="status"
              aria-label="Updating historical chart"
            >
              <div className="flex items-center justify-between">
                <div className="h-4 w-32 bg-[#e3dfd6] rounded" />
                <span className="text-xs font-mono text-[var(--accent)] font-semibold">
                  Updating {selectedRange} series…
                </span>
              </div>
              <div className="w-full h-48 flex items-end gap-2 px-2">
                {[35, 52, 46, 68, 61, 80, 72, 58, 76, 64, 84, 70].map((h, i) => (
                  <div
                    key={i}
                    className="flex-1 bg-[#dedad0] rounded-t"
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>
              <div className="flex justify-between pt-2 border-t border-[var(--border-hairline)]">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-3 w-12 bg-[#e3dfd6] rounded" />
                ))}
              </div>
            </div>
          ) : data.length === 0 ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-[var(--well)] rounded-xl border border-dashed border-[var(--border-strong)] text-center space-y-2">
              <BarChart3 className="w-8 h-8 text-[var(--ink-muted)]" aria-hidden="true" />
              <p className="text-sm font-semibold text-[var(--ink)]">
                No historical points for {selectedRange}
              </p>
              <p className="text-xs text-[var(--ink-muted)] max-w-sm">
                Try another horizon or refresh rates from the header.
              </p>
              <button
                type="button"
                onClick={() => onRangeChange('1Y')}
                className="min-h-[44px] sm:min-h-[36px] px-4 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer mt-1"
              >
                Switch to 1Y
              </button>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 18, right: 12, left: 4, bottom: 12 }}>
                <defs>
                  <linearGradient id="fxAreaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0f5c4d" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0f5c4d" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2dfd7" />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={{ stroke: '#c7c1b4' }}
                  tick={{ fill: '#5a636e', fontSize: 11, fontFamily: 'var(--font-ibm-plex-mono), monospace' }}
                  minTickGap={selectedRange === '1W' ? 20 : 44}
                  tickFormatter={(val: string) => {
                    if (selectedRange === '1W' && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
                      const d = new Date(`${val}T00:00:00`);
                      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                    }
                    if ((selectedRange === 'MAX' || selectedRange === '10Y' || selectedRange === '5Y') && val.includes('-')) {
                      return val.split('-')[0];
                    }
                    if ((selectedRange === '1Y' || selectedRange === '1M') && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
                      const d = new Date(`${val}T00:00:00`);
                      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                    }
                    return val;
                  }}
                />
                <YAxis
                  domain={[yMin, yMax]}
                  tickLine={false}
                  axisLine={false}
                  width={68}
                  tick={{ fill: '#5a636e', fontSize: 11, fontFamily: 'var(--font-ibm-plex-mono), monospace' }}
                  orientation="right"
                  tickFormatter={(v) => formatChartValue(v, quoteCode)}
                />
                <Tooltip
                  content={(props) => (
                    <ChartTooltipContent
                      active={props.active}
                      payload={props.payload}
                      showSMA7={showSMA7}
                      showSMA30={showSMA30}
                      baseCode={baseCode}
                      quoteCode={quoteCode}
                    />
                  )}
                />

                {showHighLow && (
                  <>
                    <ReferenceLine
                      y={metrics.high}
                      stroke="#0e6245"
                      strokeDasharray="4 4"
                      strokeWidth={1.25}
                    />
                    <ReferenceLine
                      y={metrics.low}
                      stroke="#a12639"
                      strokeDasharray="4 4"
                      strokeWidth={1.25}
                    />
                  </>
                )}

                <Area
                  type="monotone"
                  dataKey="rate"
                  stroke="#0f5c4d"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#fxAreaFill)"
                  isAnimationActive={false}
                />

                {showSMA7 && selectedRange !== '1D' && (
                  <Line
                    type="monotone"
                    dataKey="sma7"
                    stroke="#c97a0a"
                    strokeWidth={1.5}
                    strokeDasharray="5 3"
                    dot={false}
                    isAnimationActive={false}
                  />
                )}

                {showSMA30 && selectedRange !== '1D' && (
                  <Line
                    type="monotone"
                    dataKey="sma30"
                    stroke="#1e7aa8"
                    strokeWidth={1.5}
                    strokeDasharray="2 3"
                    dot={false}
                    isAnimationActive={false}
                  />
                )}

                {highestPoint && (
                  <ReferenceDot
                    x={highestPoint.date}
                    y={highestPoint.rate}
                    r={5.5}
                    fill="#0e6245"
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                )}

                {lowestPoint && (
                  <ReferenceDot
                    x={lowestPoint.date}
                    y={lowestPoint.rate}
                    r={5.5}
                    fill="#a12639"
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Summary Metric Strip (with exact Peak/Low dates so zero label collisions on chart) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-3 border-t border-[var(--border-hairline)]">
          <div className="p-3 rounded-xl bg-[var(--gain-soft)]/70 border border-[var(--gain-border)]">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--gain)] block">
              ▲ Period High
            </span>
            <span className="font-mono font-bold text-[var(--ink)] text-sm mt-0.5 block tabular-nums">
              {formatChartValue(metrics.high, quoteCode)} {quoteCode}
            </span>
            <span className="font-mono text-[11px] text-[var(--ink-muted)] block mt-0.5">
              {highestPoint?.date || '—'}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-[var(--loss-soft)]/70 border border-[var(--loss-border)]">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--loss)] block">
              ▼ Period Low
            </span>
            <span className="font-mono font-bold text-[var(--ink)] text-sm mt-0.5 block tabular-nums">
              {formatChartValue(metrics.low, quoteCode)} {quoteCode}
            </span>
            <span className="font-mono text-[11px] text-[var(--ink-muted)] block mt-0.5">
              {lowestPoint?.date || '—'}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-[var(--well)] border border-[var(--border-hairline)]">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)] block">
              Average
            </span>
            <span className="font-mono font-bold text-[var(--ink)] text-sm mt-0.5 block tabular-nums">
              {formatChartValue(metrics.avg, quoteCode)} {quoteCode}
            </span>
            <span className="font-mono text-[11px] text-[var(--ink-muted)] block mt-0.5">
              {data.length} pts
            </span>
          </div>

          <div className="p-3 rounded-xl bg-[var(--well)] border border-[var(--border-hairline)]">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)] block">
              Range Spread
            </span>
            <span className="font-mono font-bold text-[var(--accent)] text-sm mt-0.5 block tabular-nums">
              {formatChartValue(metrics.high - metrics.low, quoteCode)} {quoteCode}
            </span>
            <span className="font-mono text-[11px] text-[var(--ink-muted)] block mt-0.5">
              High − Low
            </span>
          </div>

          <div className="p-3 rounded-xl bg-[var(--well)] border border-[var(--border-hairline)] col-span-2 sm:col-span-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)] block">
              Volatility
            </span>
            <span className="font-mono font-bold text-[var(--ink)] text-sm mt-0.5 block tabular-nums">
              {metrics.volatility.toFixed(2)}%
            </span>
            <span className="font-mono text-[11px] text-[var(--ink-muted)] block mt-0.5">
              Std dev / mean
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
