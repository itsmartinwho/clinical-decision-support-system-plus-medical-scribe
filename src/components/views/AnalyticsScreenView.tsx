'use client';
import React, { useMemo } from 'react';
import Link from 'next/link';
import { BellSimple, CalendarCheck, CalendarDots, Users } from '@phosphor-icons/react';
import ContentSurface from '@/components/layout/ContentSurface';
import PageHeader from '@/components/layout/PageHeader';
import AlertKindIcon from '@/components/alerts/AlertKindIcon';
import { supabaseDataService } from '@/lib/supabaseDataService';
import type { AlertKind } from '@/lib/types';

const KINDS: [AlertKind | undefined, string][] = [
  ['interaction', 'Medication'], ['lab', 'Lab result'], ['overdue', 'Overdue'], ['history', 'History'], ['breathing', 'Breathing'], [undefined, 'Other'],
];

const CARD = 'rounded-[var(--radius-lg)] bg-card shadow-card ring-1 ring-hairline/70';

/** The last six months, oldest first, with the visits that started in each. */
function byMonth(dates: string[], now = new Date()) {
  return Array.from({ length: 6 }, (_, i) => {
    const month = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const count = dates.filter((d) => {
      const at = new Date(d);
      return at.getFullYear() === month.getFullYear() && at.getMonth() === month.getMonth();
    }).length;
    return { key: month.toISOString(), short: month.toLocaleDateString('en-US', { month: 'short' }), long: month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }), count };
  });
}

/** Counts from the loaded records, and nothing else. */
export default function AnalyticsScreenView() {
  const stats = useMemo(() => {
    const patients = supabaseDataService.getAllPatients();
    const past = supabaseDataService.getPastConsultations();
    const alerts = patients.flatMap((p) => p.alerts ?? []);
    return {
      patients: patients.length,
      past: past.length,
      upcoming: supabaseDataService.getUpcomingConsultations().length,
      alerts: alerts.length,
      months: byMonth(past.map((v) => v.encounter.scheduledStart)),
      kinds: KINDS.map(([kind, label]) => ({ kind, label, count: alerts.filter((a) => a.kind === kind).length })).filter((k) => k.count),
    };
  }, []);

  const figures = [
    { label: 'Patients', value: stats.patients, icon: Users, href: '/patients' },
    { label: 'Past visits', value: stats.past, icon: CalendarCheck, href: '/' },
    { label: 'Upcoming visits', value: stats.upcoming, icon: CalendarDots, href: '/' },
    { label: 'Chart alerts', value: stats.alerts, icon: BellSimple, href: '/alerts' },
  ];
  const most = Math.max(1, ...stats.months.map((m) => m.count));
  const inRange = stats.months.reduce((sum, m) => sum + m.count, 0);

  return (
    <ContentSurface>
      <div>
        <PageHeader title="Analytics" />

        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {figures.map(({ label, value, icon: Icon, href }) => (
            <li key={label}>
              <Link href={href} className={`${CARD} block p-5 transition-shadow hover:shadow-float`}>
                <span className="flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
                  <Icon size={16} className="text-iris" aria-hidden /> {label}
                </span>
                <span className="mt-2 block font-display text-[2.75rem] font-light leading-none tabular-nums text-ink">{value}</span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-3 grid gap-3 lg:grid-cols-[3fr_2fr]">
          <section className={`${CARD} p-5`}>
            <h2 className="text-[1.0625rem] font-semibold text-ink">Visits, last six months</h2>
            {inRange ? (
              <ol className="mt-4 grid h-44 grid-cols-6 items-end gap-3">
                {stats.months.map((m) => (
                  <li key={m.key} title={`${m.long}: ${m.count}`} className="flex h-full flex-col items-center justify-end gap-1.5">
                    <span className="text-[0.8125rem] tabular-nums text-ink-2">{m.count}</span>
                    <span className="w-full max-w-10 rounded-t-md bg-iris/80" style={{ height: `${(m.count / most) * 70}%`, minHeight: m.count ? 4 : 1 }} aria-hidden />
                    <span className="text-xs text-muted-foreground">{m.short}</span>
                  </li>
                ))}
              </ol>
            ) : <p className="mt-3 text-sm text-muted-foreground">No visits in this period</p>}
          </section>

          <section className={`${CARD} p-5`}>
            <h2 className="text-[1.0625rem] font-semibold text-ink">Chart alerts by kind</h2>
            {stats.kinds.length ? (
              <ul className="mt-3 divide-y divide-hairline">
                {stats.kinds.map((k) => (
                  <li key={k.label} className="flex min-h-11 items-center gap-3">
                    <AlertKindIcon kind={k.kind} tone="info" size="sm" />
                    <span className="flex-1 text-sm text-ink">{k.label}</span>
                    <span className="text-sm font-semibold tabular-nums text-ink">{k.count}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-muted-foreground">No alerts</p>}
          </section>
        </div>
      </div>
    </ContentSurface>
  );
}
