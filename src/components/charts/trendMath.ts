// The arithmetic behind LabTrendChart: the value axis, the curve and the labels.

export interface XY { x: number; y: number }

/** A few round numbers inside [min, max]. */
export function niceTicks(min: number, max: number, count = 3): number[] {
  const span = max - min;
  if (!(span > 0)) return [min];
  const rough = span / count;
  const mag = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= rough) ?? 10 * mag;
  const ticks: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-6; v += step) ticks.push(Number(v.toFixed(6)));
  return ticks;
}

/** The value axis: the readings and the band, with room to breathe. */
export function valueDomain(values: number[], low?: number, high?: number): [number, number] {
  const all = [...values, ...(low === undefined ? [] : [low]), ...(high === undefined ? [] : [high])];
  let min = Math.min(...all);
  let max = Math.max(...all);
  const span = max - min || Math.abs(max) || 1;
  // A one-sided range still needs a band you can see.
  if (low === undefined && high !== undefined) min = Math.min(min, high - span * 0.3);
  if (high === undefined && low !== undefined) max = Math.max(max, low + span * 0.3);
  const pad = (max - min || span) * 0.14;
  return [min - pad, max + pad];
}

/** A smooth path that never overshoots a reading (monotone cubic, Fritsch-Carlson). */
export function smoothPath(p: XY[]): string {
  if (p.length === 0) return '';
  if (p.length === 1) return `M${p[0].x},${p[0].y}`;
  const slope = p.slice(1).map((b, i) => (b.y - p[i].y) / (b.x - p[i].x || 1));
  const m = p.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === p.length - 1) return slope[i - 1];
    return slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2;
  });
  slope.forEach((s, i) => {
    if (s === 0) { m[i] = 0; m[i + 1] = 0; return; }
    const h = Math.hypot(m[i] / s, m[i + 1] / s);
    if (h > 3) { m[i] = (3 / h) * m[i]; m[i + 1] = (3 / h) * m[i + 1]; }
  });
  return p.slice(1).reduce((d, b, i) => {
    const a = p[i];
    const dx = (b.x - a.x) / 3;
    return `${d}C${a.x + dx},${a.y + m[i] * dx} ${b.x - dx},${b.y - m[i + 1] * dx} ${b.x},${b.y}`;
  }, `M${p[0].x},${p[0].y}`);
}

/** Which points get a date under them: the last, then back to the first without crowding. */
export function spacedLabels(xs: number[], gap: number): number[] {
  const n = xs.length;
  if (n === 0) return [];
  const kept = [n - 1];
  if (n > 1 && xs[n - 1] - xs[0] >= gap) kept.push(0);
  for (let i = n - 2; i > 0; i--) if (kept.every((k) => Math.abs(xs[k] - xs[i]) >= gap)) kept.push(i);
  return kept.sort((a, b) => a - b);
}

/**
 * Which stretches (from point i to i + 1) say nothing was measured in between:
 * the one that spans the mark, or without a mark any gap far longer than usual.
 */
export function unmeasured(times: number[], mark?: number): boolean[] {
  const gaps = times.slice(1).map((t, i) => t - times[i]);
  if (mark !== undefined) return gaps.map((_, i) => mark > times[i] && mark <= times[i + 1]);
  return gaps.map((gap, i) => {
    const others = gaps.filter((_, j) => j !== i).sort((a, b) => a - b);
    return others.length > 0 && gap > 2 * others[Math.floor(others.length / 2)];
  });
}

/** The points split where a stretch is unmeasured: each run is one curve. */
export function measuredRuns<T>(points: T[], breaks: boolean[]): T[][] {
  return points.reduce<T[][]>((runs, p, i) => {
    if (i === 0 || breaks[i - 1]) runs.push([p]);
    else runs[runs.length - 1].push(p);
    return runs;
  }, []);
}

export const decimalsOf = (values: number[]): number =>
  Math.min(2, Math.max(0, ...values.map((v) => (String(v).split('.')[1] ?? '').length)));
