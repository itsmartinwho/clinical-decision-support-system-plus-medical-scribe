'use client';

// Who this patient is, on one screen: problems, medications, allergies, trends.

import * as React from 'react';
import { CheckCircle, ClockCounterClockwise, FirstAidKit, Pill, ShieldWarning, Warning } from '@phosphor-icons/react';
import TrendChart from './TrendChart';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import type { Trend } from '@/lib/chartSummary';
import { formatDate } from '@/lib/format';
import type { Medication, Problem } from '@/lib/types';
import { cn } from '@/lib/utils';

export function Card({ title, icon: Icon, children, className }: {
  title: string; icon: React.ElementType; children: React.ReactNode; className?: string;
}) {
  return (
    <section className={cn('rounded-[var(--radius-lg)] bg-card p-5 shadow-card', className)}>
      <h2 className="mb-3 flex items-center gap-2 text-[1.05rem] font-semibold text-ink">
        <Icon size={18} className="text-iris" aria-hidden />
        {title}
      </h2>
      {children}
    </section>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => <p className="text-sm text-muted-foreground">{children}</p>;

/** Long lists stop at six, with the rest behind one button. */
function Short<T>({ items, render, limit = 6 }: { items: T[]; render: (item: T, i: number) => React.ReactNode; limit?: number }) {
  const [all, setAll] = React.useState(false);
  return (
    <>
      <ul className="space-y-2.5">{(all ? items : items.slice(0, limit)).map(render)}</ul>
      {items.length > limit ? (
        <button type="button" onClick={() => setAll(!all)} className="mt-2 min-h-[2.5rem] text-sm font-medium text-iris hover:underline">
          {all ? 'Show fewer' : `Show all ${items.length}`}
        </button>
      ) : null}
    </>
  );
}

function Mark({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} aria-label={label} className="inline-flex shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60">
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export default function Snapshot({ problems, medications, allergies, trends }: {
  problems: Problem[]; medications: Medication[]; allergies?: string[]; trends: Trend[];
}) {
  return (
    <TooltipProvider delayDuration={150}>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.2fr)_minmax(0,0.7fr)]">
        <Card title="Problems" icon={FirstAidKit}>
          {problems.length ? (
            <Short
              items={problems}
              render={(p) => (
                <li key={p.name} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 text-[0.9375rem] leading-snug text-ink" title={p.code}>
                    {p.name}
                    {p.note ? <span className="text-muted-foreground">, {p.note}</span> : null}
                  </span>
                  {p.since ? <span className="shrink-0 text-[0.8125rem] tabular-nums text-muted-foreground" title="Since">{p.since}</span> : null}
                </li>
              )}
            />
          ) : <Empty>None recorded</Empty>}
        </Card>

        <Card title="Medications" icon={Pill}>
          {medications.length ? (
            <Short
              items={medications}
              render={(m) => (
                <li key={m.name} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug text-ink">
                    <span className="font-medium">{m.name}</span>
                    {m.dose ? <span className="text-muted-foreground"> {m.dose}</span> : null}
                  </span>
                  {m.isNew ? (
                    <Mark label={m.since ? `New, since ${formatDate(m.since)}` : 'Recently added'}>
                      <span className="inline-flex items-center gap-1 rounded-full bg-iris-soft px-2 py-0.5 text-xs font-medium text-iris">
                        <ClockCounterClockwise size={12} aria-hidden /> New
                      </span>
                    </Mark>
                  ) : null}
                  {m.risk ? (
                    <Mark label="High risk: needs monitoring">
                      <Warning size={17} weight="fill" className="text-flag" aria-hidden />
                    </Mark>
                  ) : null}
                </li>
              )}
            />
          ) : <Empty>None recorded</Empty>}
        </Card>

        <Card title="Allergies" icon={ShieldWarning} className="md:col-span-2 lg:col-span-1">
          {allergies === undefined ? <Empty>Not recorded</Empty> : allergies.length === 0 ? (
            <p className="flex items-center gap-2 text-[0.9375rem] text-ink">
              <CheckCircle size={17} weight="fill" className="text-ok" aria-hidden /> None known
            </p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {allergies.map((a) => (
                <li key={a} className="rounded-full bg-critical-soft px-3 py-1 text-sm font-medium text-critical">{a}</li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {trends.length ? <Trends trends={trends} /> : null}
    </TooltipProvider>
  );
}

function Trends({ trends }: { trends: Trend[] }) {
  const [all, setAll] = React.useState(false);
  const shown = all ? trends : trends.slice(0, 6);
  return (
    <section aria-label="Lab trends" className="mt-4 rounded-[var(--radius-lg)] bg-card p-5 shadow-card">
      <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((t) => <TrendChart key={t.name} trend={t} />)}
      </div>
      {trends.length > 6 ? (
        <button type="button" onClick={() => setAll(!all)} className="mt-3 min-h-[2.5rem] text-sm font-medium text-iris hover:underline">
          {all ? 'Show fewer' : `Show all ${trends.length} tests`}
        </button>
      ) : null}
    </section>
  );
}
