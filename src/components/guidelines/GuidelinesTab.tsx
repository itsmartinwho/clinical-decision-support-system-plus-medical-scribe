'use client';
import * as React from 'react';
import { Brain, Drop, FirstAid, Heartbeat, MagnifyingGlass, Microscope, Pill, SquaresFour, Stethoscope, Wind, X, type Icon } from '@phosphor-icons/react';
import PageHeader from '@/components/layout/PageHeader';
import { listGuidelines, specialtyName, type Guideline, toModalData } from '@/services/guidelines/guidelineUIService';
import { readFavourites, toggleFavourite } from '@/services/guidelines/favourites';
import type { Specialty } from '@/types/guidelines';
import { cn } from '@/lib/utils';
import FilterMenu, { NO_FILTERS, type Filters } from './FilterMenu';
import GuidelineModal from './GuidelineModal';
import GuidelineRow from './GuidelineRow';
import { filterGuidelines } from './search';

const ICONS: Partial<Record<Specialty, Icon>> = {
  All: SquaresFour,
  Cardiology: Heartbeat,
  Endocrinology: Drop,
  Pharmacology: Pill,
  Oncology: Microscope,
  Pulmonology: Wind,
  'Mental Health Conditions and Substance Abuse': Brain,
  'Primary Care': Stethoscope,
};
const ORDER = Object.keys(ICONS) as Specialty[];

export default function GuidelinesTab() {
  const [data, setData] = React.useState<Awaited<ReturnType<typeof listGuidelines>> | null>(null);
  const [query, setQuery] = React.useState('');
  const [specialty, setSpecialty] = React.useState<Specialty>('All');
  const [filters, setFilters] = React.useState<Filters>(NO_FILTERS);
  const [favourites, setFavourites] = React.useState<number[]>([]);
  const [open, setOpen] = React.useState<Guideline | null>(null);

  React.useEffect(() => {
    setFavourites(readFavourites());
    listGuidelines().then(setData);
  }, []);

  const all = data?.guidelines ?? [];
  const shown = filterGuidelines(all, query, specialty, filters, favourites);
  const present = new Set(all.map((g) => g.specialty));
  const chips: Specialty[] = [...ORDER.filter((s) => s === 'All' || present.has(s)), ...[...present].filter((s) => !ORDER.includes(s))];
  const sources = [...new Set(all.map((g) => g.organization))].sort();
  const narrowed = !!query || specialty !== 'All' || filters.favouritesOnly || filters.sources.length > 0;
  const star = (id: number) => setFavourites(toggleFavourite(id));
  const reset = () => { setQuery(''); setSpecialty('All'); setFilters(NO_FILTERS); };

  return (
    <div>
      <PageHeader title="Guidelines" />

      <div className="flex gap-2">
        <div className="glass-pane flex h-12 min-w-0 flex-1 items-center gap-3 rounded-full pl-4 pr-1 focus-within:ring-2 focus-within:ring-ring">
          <MagnifyingGlass size={18} className="shrink-0 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search guidelines"
            placeholder="Drug, condition or test"
            className="h-full min-w-0 flex-1 bg-transparent text-[0.9375rem] text-ink outline-none placeholder:text-muted-foreground focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <button type="button" aria-label="Clear search" title="Clear search" onClick={() => setQuery('')} className="inline-flex size-10 items-center justify-center rounded-full text-muted-foreground hover:text-ink">
              <X size={16} aria-hidden />
            </button>
          ) : null}
        </div>
        <FilterMenu filters={filters} sources={sources} onChange={setFilters} />
      </div>

      <div role="group" aria-label="Specialty" className="-mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:px-0.5">
        {chips.map((id) => {
          const ChipIcon = ICONS[id] ?? FirstAid;
          const on = id === specialty;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              onClick={() => setSpecialty(id)}
              className={cn('inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-medium transition-colors', on ? 'bg-ink text-white' : 'text-ink-2 hover:bg-card')}
            >
              <ChipIcon size={16} aria-hidden />
              {id === 'All' ? 'All' : specialtyName(id)}
            </button>
          );
        })}
      </div>

      <p role="status" className="mb-2 mt-4 px-1 text-[0.8125rem] text-muted-foreground" title={data?.bundled ? 'Bundled reference set, checked December 2026' : undefined}>
        {data ? `${shown.length} ${shown.length === 1 ? 'recommendation' : 'recommendations'}` : 'Loading'}
      </p>

      {shown.length ? (
        <ul className="divide-y divide-hairline overflow-hidden rounded-[var(--radius-lg)] bg-card shadow-card ring-1 ring-hairline/70">
          {shown.map((g) => (
            <GuidelineRow key={g.id} guideline={g} favourite={favourites.includes(g.id)} onOpen={() => setOpen(g)} onStar={() => star(g.id)} />
          ))}
        </ul>
      ) : data ? (
        <div className="rounded-[var(--radius-lg)] bg-card px-6 py-12 text-center shadow-card">
          <p className="text-[0.9375rem] text-ink">Nothing matches</p>
          {narrowed ? <button type="button" onClick={reset} className="mt-2 min-h-10 px-4 text-sm font-semibold text-iris">Show all</button> : null}
        </div>
      ) : null}

      {open ? (
        <GuidelineModal modalData={toModalData(open)} isOpen onClose={() => setOpen(null)} isBookmarked={favourites.includes(open.id)} onBookmarkToggle={() => star(open.id)} />
      ) : null}
    </div>
  );
}
