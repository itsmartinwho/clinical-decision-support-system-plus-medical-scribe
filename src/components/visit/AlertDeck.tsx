'use client';
import * as React from 'react';
import { MotionConfig, motion } from 'framer-motion';
import { Check, Info, Quotes, Warning, X } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';

export interface VisitAlert {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  detail?: string;
  /** What to do about it; what the action adds to the plan. */
  advice?: string;
  /** The button's words: "Order INR now". */
  action?: string;
  /** The transcript turn that raised it. */
  turn?: number;
}

const TONE = {
  critical: { ring: 'ring-critical-line', text: 'text-critical', solid: 'bg-critical', word: 'Critical' },
  warning: { ring: 'ring-flag-line', text: 'text-flag', solid: 'bg-flag', word: 'Warning' },
  info: { ring: 'ring-iris-line', text: 'text-iris', solid: 'bg-iris', word: 'Note' },
};

const RANK = { critical: 0, warning: 1, info: 2 };

/** The one to read first: the gravest still open, the newest of those, unless another was picked. Then the other open ones, then the settled. */
export function deckOrder(alerts: VisitAlert[], handled: Record<string, boolean>, picked: string | null): { front: VisitAlert | null; behind: VisitAlert[] } {
  const newest = [...alerts].reverse().sort((a, b) => RANK[a.severity] - RANK[b.severity]);
  const open = newest.filter((a) => !handled[a.id]);
  const front = newest.find((a) => a.id === picked) ?? open[0] ?? null;
  return { front, behind: [...open, ...newest.filter((a) => handled[a.id])].filter((a) => a !== front) };
}

/**
 * The assistant's alerts, as a hand of cards over the page: one in front, the
 * others behind it with their titles showing. An alert that arrives, is
 * settled or is picked changes places in the hand and moves nothing else.
 * With `float`, on a small screen the hand is held from below.
 */
export default function AlertDeck({
  alerts, handled = {}, doneLabel = 'Ordered', float = false, onAction, onDismiss, onShowTurn,
}: {
  alerts: VisitAlert[]; handled?: Record<string, boolean>; doneLabel?: string; float?: boolean;
  onAction?: (alert: VisitAlert) => void; onDismiss?: (alert: VisitAlert) => void; onShowTurn: (turn: number) => void;
}) {
  const [picked, setPicked] = React.useState<string | null>(null);
  // A new alert puts the hand back in order, whatever was being read
  React.useEffect(() => setPicked(null), [alerts.length]);
  const { front, behind } = deckOrder(alerts, handled, picked);
  const cards = front ? [front, ...behind] : behind;

  return (
    <MotionConfig reducedMotion="user" transition={{ type: 'spring', stiffness: 320, damping: 34 }}>
      <ul className={cn('flex flex-col', float && 'max-lg:flex-col-reverse')}>
        {cards.map((a, i) => {
          const tone = TONE[a.severity];
          const Icon = a.severity === 'info' ? Info : Warning;
          const done = handled[a.id];
          const inFront = a === front;
          const depth = front ? i : i + 1;
          return (
            <motion.li
              key={a.id}
              layout
              initial={{ opacity: 0, scale: 1.08, y: -14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className={cn(
                'relative rounded-[var(--radius-lg)] ring-1',
                inFront ? cn('bg-card shadow-lift', tone.ring) : 'shadow-card ring-hairline',
                !inFront && i > 0 && (float ? 'max-lg:-mb-4 lg:-mt-4' : '-mt-4'),
              )}
              // Further back: narrower, and closer to the colour of the page
              style={{ zIndex: 20 - i, marginInline: inFront ? 0 : Math.min(3, depth) * 10, ...(inFront ? {} : { background: `color-mix(in srgb, white ${86 - Math.min(3, depth) * 14}%, hsl(var(--blue-line)))` }) }}
            >
              {inFront ? (
                <motion.div layout="position" className="flex gap-3.5 p-5 max-lg:p-4">
                  <Icon size={30} weight="fill" className={cn('shrink-0', tone.text)} aria-label={tone.word} />
                  <div className="min-w-0 flex-1">
                    <h3 className="pr-8 text-[1.125rem] font-semibold leading-[1.875rem] text-ink">{a.title}</h3>
                    {a.detail ? <p className={cn('mt-1 text-[0.9375rem] leading-snug text-ink-2', float && 'max-lg:hidden')}>{a.detail}</p> : null}
                    {a.advice ? <p className={cn('mt-1.5 text-[0.9375rem] font-medium leading-snug text-ink', float && 'max-lg:hidden')}>{a.advice}</p> : null}
                    {a.action || a.turn !== undefined ? (
                      <div className="mt-3.5 flex flex-wrap items-center gap-1 max-lg:mt-2 [&>button]:whitespace-nowrap">
                        {a.action ? (
                          <button type="button" disabled={done} title={a.advice} onClick={() => { onAction?.(a); setPicked(null); }} className={cn('inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-transform', done ? 'bg-iris-soft text-iris' : `${tone.solid} text-white hover:-translate-y-px`)}>
                            {done ? <Check size={15} weight="bold" aria-hidden /> : null}{done ? doneLabel : a.action}
                          </button>
                        ) : null}
                        {a.turn !== undefined ? (
                          <button type="button" onClick={() => onShowTurn(a.turn!)} title="Show in transcript" className="inline-flex h-10 items-center rounded-full px-3 text-sm font-medium text-ink-2 hover:bg-ink/[0.05]">
                            {float ? <Quotes size={18} className="lg:hidden" aria-hidden /> : null}
                            <span className={cn(float && 'max-lg:sr-only')}>Show in transcript</span>
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </motion.div>
              ) : (
                <motion.div layout="position">
                  <button
                    type="button"
                    onClick={() => setPicked(a.id)}
                    className={cn('flex w-full items-center gap-2.5 px-4 text-left', i === 0 ? 'py-2.5' : float ? 'max-lg:pb-6 max-lg:pt-2 lg:pb-2.5 lg:pt-[1.625rem]' : 'pb-2.5 pt-[1.625rem]')}
                  >
                    {done ? <Check size={18} weight="bold" className="shrink-0 text-iris" aria-label={doneLabel} /> : <Icon size={18} weight="fill" className={cn('shrink-0', tone.text)} aria-label={tone.word} />}
                    <span className={cn('min-w-0 flex-1 truncate text-[0.9375rem] leading-6', done ? 'text-ink-2' : 'font-medium text-ink')}>{a.title}</span>
                    {done ? <span className="shrink-0 text-sm text-iris" aria-hidden>{doneLabel}</span> : null}
                  </button>
                </motion.div>
              )}
              {inFront && onDismiss ? (
                <button type="button" onClick={() => onDismiss(a)} aria-label={`Dismiss: ${a.title}`} title="Dismiss" className="absolute right-2.5 top-2.5 inline-flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:bg-well hover:text-ink"><X size={15} weight="bold" /></button>
              ) : null}
            </motion.li>
          );
        })}
      </ul>
    </MotionConfig>
  );
}

/** The turns to mark in the transcript, for the alerts that need attention. */
export function alertMarks(alerts: VisitAlert[]): Record<number, { severity: 'critical' | 'warning'; title: string }> {
  const marks: Record<number, { severity: 'critical' | 'warning'; title: string }> = {};
  for (const a of alerts) {
    if (a.turn === undefined || a.severity === 'info' || (marks[a.turn]?.severity === 'critical')) continue;
    marks[a.turn] = { severity: a.severity, title: a.title };
  }
  return marks;
}
