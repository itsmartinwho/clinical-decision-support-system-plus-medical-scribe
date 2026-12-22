import * as React from 'react';
import { cn } from '@/lib/utils';

export interface FactGroup { label: string; icon: React.ReactElement; items: { id: string; text: string; turn?: number }[] }

/**
 * What has been learned in the visit so far, written straight on the page's
 * ground: no card, no colour, nothing to press for. It is what the note will be
 * made of. Its place is its own, so nothing that arrives elsewhere moves it.
 * A column beside the transcript on a wide screen, one line above it on others.
 */
export default function Facts({ groups, onShowTurn, className }: { groups: FactGroup[]; onShowTurn: (turn: number) => void; className?: string }) {
  return (
    <dl aria-label="Heard in the visit" className={cn('flex gap-x-5 overflow-x-auto whitespace-nowrap pr-8 [scrollbar-width:none] [mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] xl:flex-col xl:gap-y-4 xl:overflow-y-auto xl:overflow-x-hidden xl:whitespace-normal xl:pb-8 xl:pr-0 xl:[mask-image:linear-gradient(to_bottom,#000_calc(100%-2.5rem),transparent)]', className)}>
      {groups.map((g) => (
        <div key={g.label} className={cn('flex shrink-0 items-center gap-2 transition-opacity duration-500 xl:block', !g.items.length && 'opacity-55 max-xl:hidden')}>
          <dt className="flex items-center gap-2 text-sm text-muted-foreground xl:mb-1.5">
            <span className="text-iris [&_svg]:size-[1.125rem]" aria-hidden>{g.icon}</span>
            <span className="max-xl:sr-only">{g.label}</span>
          </dt>
          <dd className="flex gap-x-3 xl:flex-col xl:gap-y-1 xl:pl-[1.625rem]">
            {g.items.map((it) => {
              const arrive = 'text-left text-[0.9375rem] leading-snug text-ink motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-right-10 motion-safe:duration-700';
              return it.turn === undefined ? (
                <span key={it.id} className={arrive}>{it.text}</span>
              ) : (
                <button key={it.id} type="button" title="Show in transcript" onClick={() => onShowTurn(it.turn!)} className={cn(arrive, 'decoration-iris-line underline-offset-4 hover:underline')}>{it.text}</button>
              );
            })}
          </dd>
        </div>
      ))}
    </dl>
  );
}
