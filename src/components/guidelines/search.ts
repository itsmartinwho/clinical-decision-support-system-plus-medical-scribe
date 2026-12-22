import type { Guideline } from '@/services/guidelines/guidelineUIService';
import type { Specialty } from '@/types/guidelines';
import type { Filters } from './FilterMenu';

/** Every word typed must appear somewhere in the record. */
export function matches(g: Guideline, query: string): boolean {
  const text = [g.title, g.summary, g.detail, g.organization, g.specialty, g.keywords].join(' ').toLowerCase();
  return query.toLowerCase().split(/\s+/).every((word) => text.includes(word));
}

export function filterGuidelines(all: Guideline[], query: string, specialty: Specialty, filters: Filters, favourites: number[]): Guideline[] {
  const found = all.filter(
    (g) =>
      (specialty === 'All' || g.specialty === specialty) &&
      (!filters.sources.length || filters.sources.includes(g.organization)) &&
      (!filters.favouritesOnly || favourites.includes(g.id)) &&
      matches(g, query.trim()),
  );
  if (filters.sort === 'newest') found.sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
  if (filters.sort === 'title') found.sort((a, b) => a.title.localeCompare(b.title));
  return found;
}
