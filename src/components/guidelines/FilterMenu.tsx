'use client';
import * as React from 'react';
import { FunnelSimple } from '@phosphor-icons/react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export type Sort = 'suggested' | 'newest' | 'title';

export interface Filters {
  sources: string[];
  sort: Sort;
  favouritesOnly: boolean;
}

export const NO_FILTERS: Filters = { sources: [], sort: 'suggested', favouritesOnly: false };

const SORTS: [Sort, string][] = [['suggested', 'Suggested'], ['newest', 'Newest'], ['title', 'A to Z']];

function Choice({ type, checked, onChange, children }: { type: 'checkbox' | 'radio'; checked: boolean; onChange: () => void; children: React.ReactNode }) {
  return (
    <label className="flex min-h-10 cursor-pointer items-center gap-3 rounded-xl px-2 text-sm text-ink hover:bg-well">
      <input type={type} name={type === 'radio' ? 'guideline-sort' : undefined} checked={checked} onChange={onChange} className="size-4 accent-primary" />
      {children}
    </label>
  );
}

export default function FilterMenu({ filters, sources, onChange }: { filters: Filters; sources: string[]; onChange: (next: Filters) => void }) {
  const active = filters.sources.length + (filters.favouritesOnly ? 1 : 0) + (filters.sort !== 'suggested' ? 1 : 0);
  const toggle = (source: string) =>
    onChange({ ...filters, sources: filters.sources.includes(source) ? filters.sources.filter((s) => s !== source) : [...filters.sources, source] });

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="glass-pane inline-flex h-12 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium text-ink">
          <FunnelSimple size={18} aria-hidden />
          <span className="max-sm:sr-only">Filter</span>
          {active ? <span aria-label={`${active} active`} className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-iris px-1.5 text-xs font-semibold text-white">{active}</span> : null}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="max-h-[min(32rem,var(--radix-popover-content-available-height))] w-64 overflow-y-auto rounded-2xl p-3">
        <Choice type="checkbox" checked={filters.favouritesOnly} onChange={() => onChange({ ...filters, favouritesOnly: !filters.favouritesOnly })}>Favourites only</Choice>
        <fieldset className="mt-2 border-t border-hairline pt-2">
          <legend className="sr-only">Sources</legend>
          <p className="px-2 py-1 text-xs font-semibold text-muted-foreground" aria-hidden>Sources</p>
          {sources.map((s) => <Choice key={s} type="checkbox" checked={filters.sources.includes(s)} onChange={() => toggle(s)}>{s}</Choice>)}
        </fieldset>
        <fieldset className="mt-2 border-t border-hairline pt-2">
          <legend className="sr-only">Sort by</legend>
          <p className="px-2 py-1 text-xs font-semibold text-muted-foreground" aria-hidden>Sort by</p>
          {SORTS.map(([value, label]) => <Choice key={value} type="radio" checked={filters.sort === value} onChange={() => onChange({ ...filters, sort: value })}>{label}</Choice>)}
        </fieldset>
        <button type="button" disabled={!active} onClick={() => onChange(NO_FILTERS)} className={cn('mt-2 min-h-10 w-full rounded-xl text-sm font-medium text-iris hover:bg-well disabled:opacity-40')}>
          Clear filters
        </button>
      </PopoverContent>
    </Popover>
  );
}
