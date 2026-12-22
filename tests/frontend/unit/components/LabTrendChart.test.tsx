import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import LabTrendChart from '@/components/charts/LabTrendChart';

const series = {
  name: 'INR', unit: '', low: 2, high: 3,
  points: [['2026-01-01', 2.4], ['2026-02-01', 2.6], ['2026-05-01', 4.2]].map(([date, value]) => ({ date: String(date), value: Number(value) })),
};
const mark = { date: '2026-04-10', label: 'Glyburide started' };

describe('LabTrendChart', () => {
  it.each([false, true])('dashes the stretch across the mark (compact: %s)', (compact) => {
    const { container } = render(<LabTrendChart series={series} mark={mark} compact={compact} progress={1} />);
    expect(container.querySelectorAll('[data-unmeasured]')).toHaveLength(1);
  });

  it('offers every result as a table', () => {
    const { getAllByRole } = render(<LabTrendChart series={series} progress={1} />);
    expect(getAllByRole('row')).toHaveLength(series.points.length + 1);
  });
});
