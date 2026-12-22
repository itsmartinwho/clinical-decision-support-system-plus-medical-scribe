'use client';

// One lab over time: its target band, a line through the readings, the latest
// one named. Dates are spaced by time, and a stretch with nothing measured in
// it is dashed and straight, so that no shape is claimed there. It fills its container's width, draws
// itself in once, and reads out by pointer, touch or arrow keys.

import * as React from 'react';
import { cn } from '@/lib/utils';
import { decimalsOf, measuredRuns, niceTicks, smoothPath, spacedLabels, unmeasured, valueDomain } from './trendMath';

export interface LabTrendSeries {
  name: string;
  unit: string;
  /** The target or normal range; either end may be open. */
  low?: number;
  high?: number;
  /** ISO dates (yyyy-mm-dd), in any order. */
  points: Array<{ date: string; value: number }>;
}

export interface LabTrendChartProps {
  series: LabTrendSeries;
  /** A day worth noting, drawn as a dashed line: "Glyburide started". */
  mark?: { date: string; label: string };
  /** In pixels. 220, or 96 when compact. */
  height?: number;
  /** A small version for cards and rows: no value axis, first and last dates only. */
  compact?: boolean;
  /** The word before the range. "Target" by default. */
  bandWord?: string;
  /** 0 to 1: draw it this far, instead of drawing itself in. */
  progress?: number;
  className?: string;
}

const at = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).getTime();
const shortDate = (iso: string) => new Date(at(iso)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const longDate = (iso: string) => new Date(at(iso)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** 0 to 1 over the first moments on screen; 1 at once with reduced motion. */
function useDrawIn(controlled: number | undefined, ready: boolean): number {
  const [own, setOwn] = React.useState(0);
  React.useEffect(() => {
    if (controlled !== undefined || !ready) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setOwn(1); return; }
    let frame = 0;
    let start = 0;
    const tick = (t: number) => {
      start ||= t;
      const p = Math.min(1, (t - start) / 1000);
      setOwn(p);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [controlled, ready]);
  return controlled ?? own;
}

function useWidth(ref: React.RefObject<HTMLElement | null>): number {
  const [width, setWidth] = React.useState(0);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth || 480);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth || 480));
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

export default function LabTrendChart({ series, mark, height, compact = false, bandWord = 'Target', progress, className }: LabTrendChartProps) {
  const box = React.useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const drawn = useDrawIn(progress, width > 0);
  const [active, setActive] = React.useState<number | null>(null);
  const clipId = React.useId().replace(/:/g, '');

  const h = height ?? (compact ? 96 : 220);
  const points = React.useMemo(() => [...series.points].sort((a, b) => at(a.date) - at(b.date)), [series.points]);
  if (points.length === 0) return null;

  const { low, high, unit, name } = series;
  const digits = decimalsOf([...points.map((p) => p.value), ...(low === undefined ? [] : [low]), ...(high === undefined ? [] : [high])]);
  const fmt = (v: number) => v.toFixed(digits);
  const withUnit = (v: number) => `${fmt(v)}${unit === '%' ? '%' : unit ? ` ${unit}` : ''}`;
  const outside = (v: number) => (low !== undefined && v < low) || (high !== undefined && v > high);
  const rangeText = low !== undefined && high !== undefined ? `${fmt(low)}–${fmt(high)}`
    : high !== undefined ? `below ${high}${unit === '%' ? '%' : ''}`
    : low !== undefined ? `above ${low}` : '';

  const left = compact ? 6 : 34;
  const right = compact ? 34 : 18;
  const top = compact ? 18 : mark ? 30 : 22;
  const bottom = 22;
  const plotW = Math.max(1, width - left - right);
  const plotH = Math.max(1, h - top - bottom);

  const times = points.map((p) => at(p.date));
  const t0 = Math.min(times[0], mark ? at(mark.date) : times[0]);
  const t1 = Math.max(times[times.length - 1], mark ? at(mark.date) : times[0]);
  const [min, max] = valueDomain(points.map((p) => p.value), low, high);
  const x = (t: number) => left + (t1 === t0 ? plotW / 2 : ((t - t0) / (t1 - t0)) * plotW);
  const y = (v: number) => top + plotH - ((v - min) / (max - min)) * plotH;
  const xy = points.map((p, i) => ({ x: x(times[i]), y: y(p.value) }));

  const breaks = unmeasured(times, mark ? at(mark.date) : undefined);
  const bandTop = y(high ?? max);
  const bandBottom = y(low ?? min);
  const hasBand = low !== undefined || high !== undefined;
  // The band's name goes on whichever edge the line leaves free.
  const near = xy.filter((p) => p.x < left + 130);
  const clear = (ly: number) => Math.min(...near.map((p) => Math.abs(p.y - (ly - 4))), 999);
  const labelY = clear(bandBottom - 6) >= clear(bandTop + 13) ? bandBottom - 6 : bandTop + 13;

  const edge = left - 8 + drawn * (plotW + right + 8);
  const last = points.length - 1;
  const lastShown = edge >= xy[last].x;
  const labelled = compact ? (last > 0 ? [0, last] : [0]) : spacedLabels(xy.map((p) => p.x), 52);
  const markX = mark ? x(at(mark.date)) : 0;
  const markFlip = markX > width - 130;

  const nearest = (clientX: number) => {
    const rect = box.current!.getBoundingClientRect();
    const px = clientX - rect.left;
    return xy.reduce((best, p, i) => (Math.abs(p.x - px) < Math.abs(xy[best].x - px) ? i : best), 0);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const from = active ?? last;
    const to = e.key === 'ArrowLeft' ? from - 1 : e.key === 'ArrowRight' ? from + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? last : null;
    if (e.key === 'Escape') setActive(null);
    if (to === null) return;
    e.preventDefault();
    setActive(Math.max(0, Math.min(last, to)));
  };

  const summary = `${name}: ${points.length} results from ${longDate(points[0].date)} to ${longDate(points[last].date)}, latest ${withUnit(points[last].value)}${hasBand ? `, ${bandWord.toLowerCase()} ${rangeText}` : ''}.`;

  return (
    <div className={cn('relative w-full', className)}>
      <div
        ref={box}
        role="group"
        aria-label={`${summary} Use the arrow keys to read each result.`}
        tabIndex={0}
        className="relative w-full touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-iris/50"
        style={{ height: h }}
        onPointerMove={(e) => setActive(nearest(e.clientX))}
        onPointerDown={(e) => setActive(nearest(e.clientX))}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse') setActive(null); }}
        onKeyDown={onKeyDown}
        onFocus={() => setActive((a) => a ?? last)}
        onBlur={() => setActive(null)}
      >
        {width > 0 && (
          <svg width={width} height={h} aria-hidden className="block select-none overflow-visible tabular-nums">
            <clipPath id={clipId}><rect x={0} y={0} width={Math.max(0, edge)} height={h} /></clipPath>

            {hasBand && (
              <>
                <rect x={left} y={bandTop} width={plotW} height={Math.max(0, bandBottom - bandTop)} rx={4} className="fill-ok/10" />
                {!compact && (
                  <text x={left + 8} y={labelY} className="fill-ok text-xs font-medium">{`${bandWord} ${rangeText}`}</text>
                )}
              </>
            )}

            {!compact && niceTicks(min, max).map((v) => (
              <g key={v}>
                <line x1={left} x2={left + plotW} y1={y(v)} y2={y(v)} className="stroke-hairline/70" />
                <text x={left - 8} y={y(v) + 4} textAnchor="end" className="fill-ink-muted text-xs">{Number(v.toFixed(2))}</text>
              </g>
            ))}

            {mark && (
              <g opacity={edge >= markX ? 1 : 0}>
                <line x1={markX} x2={markX} y1={compact ? top : 18} y2={top + plotH} className="stroke-ink/40" strokeDasharray="3 4" />
                {!compact && (
                  <text x={markFlip ? markX + 2 : markX - 2} y={11} textAnchor={markFlip ? 'end' : 'start'} className="fill-ink-2 text-xs font-medium">{mark.label}</text>
                )}
              </g>
            )}

            <g clipPath={`url(#${clipId})`}>
              {measuredRuns(xy, breaks).map((run) => (
                <path key={run[0].x} d={smoothPath(run)} fill="none" className="stroke-iris" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
              ))}
              {breaks.map((gap, i) => gap && (
                <line key={i} data-unmeasured x1={xy[i].x} y1={xy[i].y} x2={xy[i + 1].x} y2={xy[i + 1].y} className="stroke-iris/70" strokeWidth={1.25} strokeDasharray="4 4" />
              ))}
            </g>
            {xy.map((p, i) => (
              <circle
                key={points[i].date + i}
                cx={p.x}
                cy={p.y}
                r={i === last ? (compact ? 4 : 5.5) : compact ? 2.5 : 3.5}
                opacity={edge >= p.x ? 1 : 0}
                strokeWidth={2}
                className={cn(
                  i === last ? (outside(points[i].value) ? 'fill-critical stroke-card' : 'fill-iris stroke-card')
                    : outside(points[i].value) ? 'fill-card stroke-critical' : 'fill-card stroke-iris',
                )}
              />
            ))}
            {lastShown && (
              <>
                <circle cx={xy[last].x} cy={xy[last].y} r={compact ? 7 : 10} fill="none" className={outside(points[last].value) ? 'stroke-critical/30' : 'stroke-iris/30'} strokeWidth={2} />
                <text
                  x={compact ? xy[last].x + 9 : xy[last].x}
                  y={compact ? xy[last].y + 5 : xy[last].y - 14}
                  textAnchor={compact ? 'start' : 'middle'}
                  className={cn('font-semibold', compact ? 'text-[0.8125rem]' : 'text-[0.9375rem]', outside(points[last].value) ? 'fill-critical' : 'fill-ink')}
                >
                  {`${fmt(points[last].value)}${unit === '%' ? '%' : ''}`}
                </text>
              </>
            )}

            {labelled.map((i) => (
              <text key={i} x={xy[i].x} y={h - 5} textAnchor={i === last ? 'end' : i === 0 ? 'start' : 'middle'} className="fill-ink-muted text-xs">
                {shortDate(points[i].date)}
              </text>
            ))}

            {active !== null && (
              <g>
                <line x1={xy[active].x} x2={xy[active].x} y1={top} y2={top + plotH} className="stroke-ink/50" />
                <circle cx={xy[active].x} cy={xy[active].y} r={5} className="fill-ink stroke-card" strokeWidth={2} />
              </g>
            )}
          </svg>
        )}
        {active !== null && width > 0 && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs text-white shadow-float"
            style={{ left: Math.min(width - 60, Math.max(60, xy[active].x)), top: Math.max(0, xy[active].y - 44) }}
          >
            <span className="font-semibold tabular-nums">{withUnit(points[active].value)}</span>
            <span className="ml-2 text-white/75">{longDate(points[active].date)}</span>
          </div>
        )}
      </div>
      <span className="sr-only" aria-live="polite">
        {active === null ? '' : `${withUnit(points[active].value)}, ${longDate(points[active].date)}`}
      </span>
      {/* A table ignores the 1px of sr-only, so its wrapper takes it. */}
      <div className="sr-only">
        <table>
          <caption>{summary}{mark ? ` ${mark.label} on ${longDate(mark.date)}.` : ''}</caption>
          <thead><tr><th>Date</th><th>{name}</th></tr></thead>
          <tbody>{points.map((p, i) => <tr key={p.date + i}><td>{longDate(p.date)}</td><td>{withUnit(p.value)}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
