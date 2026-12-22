'use client';

// One lab over time: the last value large, which way it went, and the line with
// its normal or target band. Point at it (or use the arrow keys) for each value.

import * as React from 'react';
import { ArrowDownRight, ArrowRight, ArrowUpRight } from '@phosphor-icons/react';
import { outOfRange, type Trend } from '@/lib/chartSummary';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

const HEIGHT = 72;
const PAD = 6;

const rangeLabel = ({ low, high }: Trend) =>
  low !== undefined && high !== undefined ? `${low}–${high}` : high !== undefined ? `under ${high}` : low !== undefined ? `over ${low}` : '';

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' });

export default function TrendChart({ trend }: { trend: Trend }) {
  const box = React.useRef<HTMLDivElement>(null);
  const [width, setWidth] = React.useState(280);
  const [at, setAt] = React.useState<number | null>(null);

  React.useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(120, entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { points, low, high, unit, name } = trend;
  const last = points[points.length - 1];
  const before = points[points.length - 2];
  const off = outOfRange(last.value, trend);
  const Direction = !before || last.value === before.value ? ArrowRight : last.value > before.value ? ArrowUpRight : ArrowDownRight;
  const moved = !before ? null : last.value === before.value ? 'unchanged' : `${last.value > before.value ? 'up' : 'down'} from ${before.value}`;

  const seen = points.map((p) => p.value).concat(low ?? [], high ?? []);
  // "Under 100" or "over 60": leave room past the bound, so the band reads as a region.
  const room = (Math.max(...seen) - Math.min(...seen) || Math.abs(seen[0]) * 0.1) * 0.35;
  const values = seen.concat(low === undefined && high !== undefined ? high - room : [], high === undefined && low !== undefined ? low + room : []);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const margin = (max - min) * 0.14 || Math.abs(max) * 0.1 || 1;
  const t0 = Date.parse(points[0].date);
  const t1 = Date.parse(last.date);
  const x = (iso: string) => (t1 === t0 ? width / 2 : PAD + ((Date.parse(iso) - t0) / (t1 - t0)) * (width - 2 * PAD));
  const y = (v: number) => HEIGHT - ((v - (min - margin)) / (max - min + 2 * margin)) * HEIGHT;

  const bandTop = high !== undefined ? y(high) : 0;
  const bandBottom = low !== undefined ? y(low) : HEIGHT;
  const hover = at === null ? null : points[at];
  const summary = `${name}: ${points.map((p) => `${p.value} on ${formatDate(p.date)}`).join(', ')}`;

  const pick = (clientX: number) => {
    const left = box.current?.getBoundingClientRect().left ?? 0;
    const distance = (i: number) => Math.abs(x(points[i].date) - (clientX - left));
    setAt(points.reduce((best, _, i) => (distance(i) < distance(best) ? i : best), 0));
  };

  return (
    <figure className="min-w-0">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="truncate text-sm font-semibold text-ink">{name}</span>
        {rangeLabel(trend) ? <span className="shrink-0 text-xs text-muted-foreground" title="Normal or target range">{rangeLabel(trend)}</span> : null}
      </figcaption>
      <div className="mt-1 flex items-baseline gap-2">
        <span className={cn('font-display text-[2rem] font-light leading-none tabular-nums', off ? 'text-critical' : 'text-ink')}>{last.value}</span>
        {unit ? <span className="text-xs text-muted-foreground">{unit}</span> : null}
        {moved ? (
          <span className="inline-flex self-center text-ink-2" title={moved}>
            <Direction size={15} weight="bold" aria-label={moved} />
          </span>
        ) : null}
        {off ? <span className="rounded-full bg-critical-soft px-2 py-0.5 text-xs font-medium text-critical">{off}</span> : null}
        <span className="ml-auto text-xs text-muted-foreground">{shortDate(last.date)}</span>
      </div>
      <div
        ref={box}
        className="relative mt-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
        tabIndex={0}
        role="img"
        aria-label={summary}
        onPointerMove={(e) => pick(e.clientX)}
        onPointerDown={(e) => pick(e.clientX)}
        onPointerLeave={() => setAt(null)}
        onBlur={() => setAt(null)}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
          e.preventDefault();
          setAt((i) => Math.min(points.length - 1, Math.max(0, (i ?? points.length) + (e.key === 'ArrowLeft' ? -1 : 1))));
        }}
      >
        <svg width={width} height={HEIGHT} className="block max-w-full overflow-visible" aria-hidden>
          {low !== undefined || high !== undefined ? (
            <rect x={0} y={bandTop} width={width} height={Math.max(0, bandBottom - bandTop)} rx={4} className="fill-iris-soft" />
          ) : null}
          {points.length > 1 ? (
            <polyline points={points.map((p) => `${x(p.date)},${y(p.value)}`).join(' ')} fill="none" strokeWidth={1.75} strokeLinejoin="round" className="stroke-ink-2" />
          ) : null}
          {points.map((p, i) => (
            <circle
              key={p.date}
              cx={x(p.date)}
              cy={y(p.value)}
              r={i === points.length - 1 || i === at ? 4 : 2.75}
              strokeWidth={1.5}
              className={cn('stroke-card', outOfRange(p.value, trend) ? 'fill-critical' : 'fill-ink')}
            />
          ))}
        </svg>
        {hover ? (
          <span
            className="pointer-events-none absolute bottom-full z-10 mb-1 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs text-white shadow-float"
            style={{ left: Math.min(width - 56, Math.max(56, x(hover.date))) }}
          >
            <b className="font-semibold">{hover.value}</b> · {formatDate(hover.date)}
          </span>
        ) : null}
      </div>
    </figure>
  );
}
