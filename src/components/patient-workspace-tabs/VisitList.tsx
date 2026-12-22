'use client';

// Visits as a timeline, newest first. One opens at a time, in place.

import * as React from 'react';
import { CaretDown, PencilLine } from '@phosphor-icons/react';
import { formatDate, formatTime, encounterReason } from '@/lib/format';
import type { Encounter } from '@/lib/types';
import { cn } from '@/lib/utils';

const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();

export default function VisitList({ visits, openId, onToggle, children }: {
  visits: Encounter[];
  openId: string | null;
  onToggle: (visit: Encounter) => void;
  /** What the open visit shows. */
  children: React.ReactNode;
}) {
  const [all, setAll] = React.useState(false);
  const openIndex = visits.findIndex((v) => v.id === openId);
  const shown = all || openIndex >= 5 ? visits : visits.slice(0, 5);

  if (!visits.length) return <p className="py-2 text-sm text-muted-foreground">No visits yet</p>;

  return (
    <>
      <ol>
        {shown.map((visit, i) => {
          const open = visit.id === openId;
          const today = isToday(visit.scheduledStart);
          const ahead = !visit.actualEnd && new Date(visit.scheduledStart) > new Date();
          return (
            <li key={visit.id} className="relative pl-6">
              <span className={cn('absolute left-[3px] top-[1.3rem] h-2.5 w-2.5 rounded-full border-2', today || ahead ? 'border-iris bg-iris' : 'border-iris-line bg-card')} aria-hidden />
              {i < shown.length - 1 ? <span className="absolute -bottom-[1.3rem] left-[7.5px] top-[2rem] w-px bg-hairline" aria-hidden /> : null}
              <button
                type="button"
                aria-expanded={open}
                onClick={() => onToggle(visit)}
                className="flex min-h-[3.25rem] w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-well/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/35"
              >
                <span className="w-[6.5rem] shrink-0 text-[0.8125rem] tabular-nums text-muted-foreground max-sm:w-[4.75rem]">
                  {today ? <b className="font-semibold text-iris">Today {formatTime(visit.scheduledStart)}</b> : formatDate(visit.scheduledStart)}
                </span>
                <span className="min-w-0 flex-1 text-[0.9375rem] font-medium text-ink">{encounterReason(visit)}</span>
                {visit.extra_data?.unsigned ? <PencilLine size={17} className="shrink-0 text-flag" aria-label="Note not signed" /> : null}
                <CaretDown size={14} className={cn('shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none', open && 'rotate-180')} aria-hidden />
              </button>
              {open ? <div className="pb-4 pl-2 pt-1">{children}</div> : null}
            </li>
          );
        })}
      </ol>
      {visits.length > 5 && openIndex < 5 ? (
        <button type="button" onClick={() => setAll(!all)} className="mt-1 min-h-[2.5rem] pl-8 text-sm font-medium text-iris hover:underline">
          {all ? 'Show fewer' : `Show all ${visits.length} visits`}
        </button>
      ) : null}
    </>
  );
}
