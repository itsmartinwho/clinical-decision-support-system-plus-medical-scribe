import { describe, expect, it } from 'vitest';
import { buildDemoCase } from '@/data/demo/case';

const c = buildDemoCase(new Date('2027-03-15T10:00:00Z'));
const ids = new Set(c.evidence.map((e) => e.id));

describe('the demo case', () => {
  it('cites only evidence that exists', () => {
    const cited = [
      ...Object.values(c.note).flat().flatMap((l) => l.evidence ?? []),
      ...c.alerts.flatMap((a) => a.evidence),
      ...c.diagnoses.flatMap((d) => d.evidence),
      ...c.alternatives.flatMap((a) => a.evidence),
      ...c.orders.flatMap((o) => o.evidence),
    ];
    expect(cited.filter((id) => !ids.has(id))).toEqual([]);
  });

  it('quotes her in her own words', () => {
    for (const e of c.evidence) if (e.quote) expect(c.turns[e.turn!].text).toContain(e.quote);
    for (const a of c.alerts) expect(c.turns[a.turn].text).toContain(a.phrase);
  });

  it('treats a diagnosis with every order, and shares out the likelihoods', () => {
    const dx = new Set(c.diagnoses.map((d) => d.id));
    expect(c.orders.every((o) => dx.has(o.diagnosis))).toBe(true);
    const total = c.diagnoses.reduce((n, d) => n + (d.likelihood ?? 0), 0) + c.alternatives.reduce((n, a) => n + a.likelihood, 0);
    expect(total).toBe(100);
  });

  it('repeats the same results in the note, the evidence and the answers', () => {
    const objective = c.noteText('objective');
    for (const lab of c.labs) {
      const shown = c.evidence.find((e) => e.id === lab.id)!.value!;
      expect(parseFloat(shown)).toBe(lab.today.value);
      expect(objective).toContain(String(lab.today.value));
      for (const p of lab.points) expect(p.date < lab.today.date).toBe(true);
    }
    expect(c.answers[0].table!.rows.map((r) => Number(r[1]))).toEqual([2.4, 2.6, 2.3, 2.7, 4.2]);
    // The new medicine comes between the last normal check and today's
    const inr = c.labs.find((l) => l.id === 'inr')!;
    expect(c.glyburideStart > inr.points[inr.points.length - 1].date).toBe(true);
  });

  it('keeps the visit and the results on the clinic\'s own today, late at night too', () => {
    const late = new Date(2027, 2, 15, 23, 50);
    const night = buildDemoCase(late);
    expect(new Date(night.visit.start).getDate()).toBe(15);
    expect(night.labs.every((l) => l.today.date === '2027-03-15')).toBe(true);
  });
});
