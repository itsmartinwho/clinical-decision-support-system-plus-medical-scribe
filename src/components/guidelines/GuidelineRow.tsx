import * as React from 'react';
import type { Guideline } from '@/services/guidelines/guidelineUIService';
import { FavouriteButton, GradeMark } from './GuidelineModal';

/** One line of the list: the recommendation itself, then who said it and how strongly. */
export default function GuidelineRow({ guideline: g, favourite, onOpen, onStar }: {
  guideline: Guideline;
  favourite: boolean;
  onOpen: () => void;
  onStar: () => void;
}) {
  return (
    <li className="group flex items-start gap-1 pr-2 transition-colors hover:bg-well/60 sm:pr-3">
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 py-3.5 pl-4 text-left focus-visible:-outline-offset-2 sm:grid sm:grid-cols-[minmax(0,1fr)_6.5rem_6.5rem] sm:items-center sm:gap-4 sm:pl-5">
        <span className="block min-w-0">
          <span className="block text-[0.9375rem] font-semibold text-ink">{g.title}</span>
          <span className="mt-0.5 block text-sm leading-snug text-ink-2">{g.summary}</span>
        </span>
        <span className="mt-2 inline-block text-[0.8125rem] tabular-nums text-muted-foreground sm:mt-0">
          {[g.organization, g.year].filter(Boolean).join(' · ')}
        </span>
        <span className="ml-3 inline-block sm:ml-0 sm:justify-self-end">{g.grade ? <GradeMark grade={g.grade} /> : null}</span>
      </button>
      <FavouriteButton on={favourite} onToggle={onStar} className="mt-2.5 self-start sm:mt-0 sm:self-center" />
    </li>
  );
}
