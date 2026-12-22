'use client';
import * as React from 'react';
import type { DemoCase } from '@/data/demo/case';
import { OrderSign, orderTitle } from '@/components/visit/parts';
import { cn } from '@/lib/utils';

// Why: every finding on the left runs, as a ribbon, into the diagnosis it
// supports, and every diagnosis into the orders that treat it. Point at
// anything and only its own path stays lit. What was ruled out is there too,
// as a thread that stops short.

const ROW = 38;
const RED = 'hsl(var(--red))';
const GREEN = 'hsl(var(--blue))';
const MINT = '#8fcdb4';

const cubic = (a: number, b: number, c: number, d: number, t: number) => { const m = 1 - t; return m * m * m * a + 3 * m * m * t * b + 3 * m * t * t * c + t * t * t * d; };

/** A band from (x0,y0) to (x1,y1) whose width eases from w0 to w1. `until` cuts it short. */
function band(x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, until = 1) {
  const n = 40;
  const at = (i: number) => {
    const t = (i / n) * until;
    const x = cubic(x0, (x0 + x1) / 2, (x0 + x1) / 2, x1, t);
    const y = cubic(y0, y0, y1, y1, t);
    return { x, y, w: w0 + (w1 - w0) * t * t * (3 - 2 * t) };
  };
  const pts = Array.from({ length: n + 1 }, (_, i) => at(i));
  const line = (o: number) => 'M' + pts.map((p) => `${p.x.toFixed(1)} ${(p.y + o * p.w).toFixed(2)}`).join('L');
  const area = (a: number, b: number) => `${line(a)}L${[...pts].reverse().map((p) => `${p.x.toFixed(1)} ${(p.y + b * p.w).toFixed(2)}`).join('L')}Z`;
  return { line, area, end: pts[n] };
}

function Silk({ id, x0, x1, b, tone }: { id: string; x0: number; x1: number; b: ReturnType<typeof band>; tone: 'red' | 'in' | 'out' }) {
  const edge = tone === 'red' ? RED : GREEN;
  const stops: [string, number, number][] = tone === 'red' ? [[RED, 0, 0.5], ['#e58a78', 0.45, 0.34], [RED, 1, 0.75]]
    : tone === 'in' ? [[MINT, 0, 0.55], ['#a9dbc6', 0.4, 0.36], [GREEN, 1, 0.58]]
    : [[GREEN, 0, 0.62], ['#7cc0a4', 0.55, 0.34], [GREEN, 1, 0.55]];
  return (
    <>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={x0} x2={x1} y1={0} y2={0}>
          {stops.map(([c, o, a]) => <stop key={o} offset={o} style={{ stopColor: c }} stopOpacity={a} />)}
        </linearGradient>
      </defs>
      <path d={b.area(-0.5, 0.5)} fill={`url(#${id})`} />
      <path d={b.area(-0.5, -0.05)} fill={`url(#${id})`} opacity={0.5} />
      <path d={b.area(-0.2, 0.12)} fill="#fff" opacity={0.2} />
      <path d={b.line(-0.5)} fill="none" style={{ stroke: edge }} strokeOpacity={0.4} strokeWidth={0.8} />
      <path d={b.line(0.5)} fill="none" style={{ stroke: edge }} strokeOpacity={0.22} strokeWidth={0.6} />
      <path d={b.line(-0.22)} fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={0.8} />
    </>
  );
}

export default function EvidenceMap({ demoCase, onOpenTurn }: { demoCase: DemoCase; onOpenTurn: (turn: number) => void }) {
  const box = React.useRef<HTMLDivElement>(null);
  const [width, setWidth] = React.useState(0);
  const [focus, setFocus] = React.useState<string | null>(null);
  const uid = React.useId().replace(/:/g, '');

  React.useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { diagnoses, alternatives, orders, evidence } = demoCase;

  /** What stays lit with this one. */
  const lit = React.useMemo(() => {
    if (!focus) return null;
    const on = new Set([focus]);
    diagnoses.forEach((d) => {
      const mine = orders.filter((o) => o.diagnosis === d.id);
      if (focus === d.id) { d.evidence.forEach((e) => on.add(e)); mine.forEach((o) => on.add(o.id)); }
      if (d.evidence.includes(focus)) { on.add(d.id); mine.filter((o) => o.evidence.includes(focus)).forEach((o) => on.add(o.id)); }
      mine.forEach((o) => { if (o.id === focus) { on.add(d.id); o.evidence.filter((e) => d.evidence.includes(e)).forEach((e) => on.add(e)); } });
    });
    alternatives.forEach((a) => {
      if (a.id === focus) a.evidence.forEach((e) => on.add(e));
      if (a.evidence.includes(focus)) on.add(a.id);
    });
    return on;
  }, [focus, diagnoses, alternatives, orders]);
  const dim = (...ids: string[]) => (lit && !ids.every((i) => lit.has(i)) ? 0.14 : 1);

  const handlers = (id: string) => ({
    onMouseEnter: () => setFocus(id), onMouseLeave: () => setFocus(null), onFocus: () => setFocus(id), onBlur: () => setFocus(null),
  });

  const wide = width >= 860;

  // Rows: the evidence for each diagnosis together, a gap between groups.
  // Platelets are the case against the alternatives, so they sit with those.
  const rows: { id: string; y: number }[] = [];
  const seen = new Set<string>();
  let y = 20;
  const groups = diagnoses.map((d) => {
    const top = y;
    const ids = [...d.evidence, ...(d.primary ? ['plt'] : [])].filter((e) => !seen.has(e));
    ids.forEach((id) => { seen.add(id); rows.push({ id, y }); y += ROW; });
    const bottom = y - ROW;
    y += 26;
    return { d, top, bottom };
  });
  const height = y;
  const rowY = (id: string) => rows.find((r) => r.id === id)?.y ?? 0;

  const leftW = Math.min(360, width * 0.27);
  const rightW = Math.min(300, width * 0.25);
  const x0 = leftW + 12;
  const x3 = width - rightW - 14;
  const nodeW = Math.min(230, width * 0.19);
  const x1 = x0 + (x3 - x0) * 0.5 - nodeW / 2;
  const x2 = x1 + nodeW;

  const nodes = groups.map(({ d, top, bottom }) => {
    const h = d.primary ? 132 : 72;
    const cy = d.primary ? top + h / 2 - 14 : (top + bottom) / 2;
    return { d, h, cy };
  });
  const altTop = nodes[0] ? nodes[0].cy + nodes[0].h / 2 + 22 : 0;

  // Orders spread evenly over their diagnosis's stretch of the page
  const orderRows = nodes.flatMap(({ d }, i) => {
    const mine = orders.filter((o) => o.diagnosis === d.id);
    const { top, bottom } = groups[i];
    const mid = (top + bottom) / 2;
    const step = Math.min(56, mine.length > 1 ? (bottom - top) / (mine.length - 1) : 0);
    return mine.map((o, k) => ({ o, y: mid + (k - (mine.length - 1) / 2) * step }));
  });

  return (
    <div ref={box}>
      {wide ? (
        <>
          <div className="relative mb-3 h-6 text-sm text-muted-foreground" aria-hidden>
            <span className="absolute left-0">Heard and measured</span>
            <span className="absolute text-center" style={{ left: x1, width: nodeW }}>Diagnosis</span>
            <span className="absolute" style={{ left: x3 + 14 }}>Order</span>
          </div>
          <div className="relative" style={{ height }}>
            <svg width={width} height={height} className="evidence-wipe absolute inset-0 overflow-visible" aria-hidden>
              {nodes.map(({ d, h, cy }) => {
                const inW = h / d.evidence.length;
                const mine = orderRows.filter((r) => r.o.diagnosis === d.id);
                const outW = h / Math.max(1, mine.length);
                return (
                  <g key={d.id}>
                    {d.evidence.map((e, i) => (
                      <g key={e} style={{ opacity: dim(e, d.id), transition: 'opacity .3s' }}>
                        <Silk id={`${uid}i${d.id}${e}`} x0={x0} x1={x1} tone={e === 'inr' ? 'red' : 'in'} b={band(x0, rowY(e), x1, cy - h / 2 + inW * (i + 0.5), 1.6, inW)} />
                      </g>
                    ))}
                    {mine.map(({ o, y: oy }, i) => (
                      <g key={o.id} style={{ opacity: dim(o.id, d.id), transition: 'opacity .3s' }}>
                        <Silk id={`${uid}o${o.id}`} x0={x2} x1={x3} tone="out" b={band(x2, cy - h / 2 + outW * (i + 0.5), x3, oy, outW, 2.4)} />
                      </g>
                    ))}
                    <g style={{ opacity: dim(d.id) }}>
                      <rect x={x1} y={cy - h / 2} width={nodeW} height={h} style={{ fill: d.primary ? 'hsl(var(--red-soft))' : 'hsl(var(--blue-soft))' }} fillOpacity={0.75} />
                      {[x1, x2].map((x) => <rect key={x} x={x - 1} y={cy - h / 2} width={2} height={h} rx={1} style={{ fill: d.primary ? RED : GREEN }} />)}
                    </g>
                  </g>
                );
              })}
              {alternatives.map((a, i) => {
                const ay = altTop + i * 26;
                // Only the ones the platelets speak against have a row to start from
                if (!a.evidence.includes('plt')) return null;
                const from = rowY('plt');
                const b = band(x0, from, x1, ay, 1.4, 5, 0.72 - i * 0.05);
                return (
                  <g key={a.id} style={{ opacity: lit && !lit.has(a.id) ? 0.14 : 1, transition: 'opacity .3s' }}>
                    <path d={b.area(-0.5, 0.5)} style={{ fill: 'hsl(var(--muted-ink))' }} fillOpacity={0.45} />
                    <path d={`M${b.end.x} ${b.end.y - 6}v12`} style={{ stroke: 'hsl(var(--ink))' }} strokeWidth={1.6} strokeLinecap="round" />
                  </g>
                );
              })}
            </svg>

            {rows.map(({ id, y: ry }) => {
              const e = evidence.find((x) => x.id === id);
              if (!e) return null;
              return (
                <button
                  key={id}
                  type="button"
                  {...handlers(id)}
                  onClick={() => { if (e.turn !== undefined) onOpenTurn(e.turn); }}
                  title={e.turn !== undefined ? 'Open in the transcript' : undefined}
                  className="absolute left-0 flex -translate-y-1/2 items-baseline justify-between gap-3 rounded-lg py-1.5 text-left transition-opacity"
                  style={{ top: ry, width: leftW, opacity: lit && !lit.has(id) ? 0.3 : 1 }}
                >
                  <span className="min-w-0 truncate">
                    <span className={cn('font-medium', id === 'inr' && 'font-semibold text-critical')}>{e.label}</span>
                    {e.context ? <span className="ml-2 text-sm text-muted-foreground">{e.context}</span> : null}
                  </span>
                  <span className={cn('shrink-0 tabular-nums', e.value && e.kind !== 'medication' ? 'font-semibold' : 'text-sm text-muted-foreground', id === 'inr' && 'text-lg text-critical')}>
                    {e.kind === 'medication' || !e.value ? (e.turn !== undefined ? demoCase.clockOf(e.turn) : '') : e.value}
                  </span>
                </button>
              );
            })}

            {nodes.map(({ d, h, cy }) => (
              <button key={d.id} type="button" {...handlers(d.id)} className="absolute flex flex-col items-center justify-center px-3 text-center transition-opacity" style={{ left: x1, top: cy - h / 2, width: nodeW, height: h, opacity: lit && !lit.has(d.id) ? 0.3 : 1 }}>
                {d.likelihood ? <span className="font-display text-[2.6rem] font-light leading-none text-critical">{d.likelihood}%</span> : null}
                <span className={cn('mt-1 text-[0.9375rem] font-semibold leading-tight', d.primary && 'text-critical')}>{d.plain}</span>
                <span className="data-mono mt-1 text-xs text-muted-foreground">{d.code}</span>
              </button>
            ))}
            {alternatives.map((a, i) => (
              <button key={a.id} type="button" {...handlers(a.id)} title={`Against: ${a.against.join(', ')}`} className="absolute flex h-[26px] -translate-y-1/2 items-center justify-between px-2 text-sm text-muted-foreground transition-opacity" style={{ left: x1, top: altTop + i * 26, width: nodeW, opacity: lit && !lit.has(a.id) ? 0.3 : 1 }}>
                <span>{a.name}</span><span className="tabular-nums">{a.likelihood}%</span>
              </button>
            ))}
            {orderRows.map(({ o, y: oy }) => (
              <button key={o.id} type="button" {...handlers(o.id)} className="absolute flex -translate-y-1/2 items-center gap-3 text-left transition-opacity" style={{ left: x3 + 14, top: oy, width: rightW, opacity: lit && !lit.has(o.id) ? 0.3 : 1 }}>
                <OrderSign action={o.action} size={32} />
                <span className="min-w-0 leading-tight"><b className="block font-semibold">{orderTitle(o.action, o.name)}</b><span className="block truncate text-sm text-muted-foreground">{o.detail}</span></span>
              </button>
            ))}
          </div>
        </>
      ) : width > 0 ? (
        <ol className="space-y-6">
          {diagnoses.map((d) => (
            <li key={d.id}>
              <ul className="space-y-2 border-b border-hairline pb-3">
                {d.evidence.map((id) => {
                  const e = evidence.find((x) => x.id === id);
                  return e ? <li key={id} className="flex justify-between gap-3"><span>{e.label}</span><span className="shrink-0 text-muted-foreground">{e.kind === 'lab' || e.kind === 'vital' ? e.value : ''}</span></li> : null;
                })}
              </ul>
              <p className={cn('py-3 font-display text-2xl font-light', d.primary && 'text-critical')}>{d.plain}{d.likelihood ? ` · ${d.likelihood}%` : ''}</p>
              <ul className="space-y-3">
                {orders.filter((o) => o.diagnosis === d.id).map((o) => (
                  <li key={o.id} className="flex items-center gap-3"><OrderSign action={o.action} size={32} /><span className="font-semibold">{orderTitle(o.action, o.name)}</span></li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
