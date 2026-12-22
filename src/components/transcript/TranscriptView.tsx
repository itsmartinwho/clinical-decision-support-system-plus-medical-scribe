'use client';
import * as React from 'react';
import { formatClock, highlightClinical, parseTranscript, TranscriptTurn, Span } from '@/lib/transcript';
import { Warning } from '@phosphor-icons/react';
import MarkLoader from '@/components/brand/MarkLoader';
import { cn } from '@/lib/utils';

// A transcript as a conversation: one turn per speaker, with when it was said,
// who said it, and the clinical terms in it lightly marked. While a
// consultation is live the newest turn stays in view, unless the reader has
// scrolled up to read something earlier.

export interface TranscriptViewProps {
  transcript: string | null | undefined;
  /** The consultation is being transcribed now. */
  live?: boolean;
  /** Clinical terms worth marking: the encounter's diagnoses, treatments, labs. */
  terms?: string[];
  /** Terms the chart's alerts are about, marked as flags. */
  flags?: string[];
  emptyText?: string;
  className?: string;
  /** Keep the newest turn in view as turns arrive (on by default while live). */
  followNewest?: boolean;
  /** Alerts raised by a turn, by the turn's index: marked beside it. */
  marks?: Record<number, { severity: 'critical' | 'warning'; title: string }>;
  /** Scroll this turn into view and light it: where a citation was clicked. */
  focusTurn?: number | null;
}

function Marked({ spans }: { spans: Span[] }) {
  return (
    <>
      {spans.map((s, i) => {
        if (s.kind === 'text') return <React.Fragment key={i}>{s.text}</React.Fragment>;
        if (s.kind === 'measure') return <span key={i} className="font-medium">{s.text}</span>;
        if (s.kind === 'term') return <mark key={i} className="bg-transparent font-medium text-iris">{s.text}</mark>;
        return <mark key={i} className="rounded-[4px] bg-flag-soft px-1 text-flag">{s.text}</mark>;
      })}
    </>
  );
}

export default function TranscriptView({
  transcript, live = false, terms, flags, emptyText = 'Transcription will appear here...', className, followNewest, marks, focusTurn = null,
}: TranscriptViewProps) {
  const turns = React.useMemo(() => parseTranscript(transcript), [transcript]);
  const scroller = React.useRef<HTMLDivElement>(null);
  const pinned = React.useRef(true);
  const follow = followNewest ?? live;

  // Only the reader scrolls up; on its way down to the newest turn the view is still following
  const lastTop = React.useRef(0);
  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const atEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
    pinned.current = atEnd || (pinned.current && el.scrollTop >= lastTop.current);
    lastTop.current = el.scrollTop;
  };

  // The room for it changes too, as alerts lie over its foot
  React.useEffect(() => {
    const el = scroller.current;
    if (!el || !follow || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() => { if (pinned.current) el.scrollTop = el.scrollHeight; });
    watch.observe(el);
    return () => watch.disconnect();
  }, [follow]);

  React.useEffect(() => {
    const el = scroller.current;
    if (!el || !follow || !pinned.current) return;
    const reduced = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ top: el.scrollHeight, behavior: reduced || el.scrollHeight - el.scrollTop - el.clientHeight < 40 ? 'auto' : 'smooth' });
  }, [turns.length, transcript, follow]);

  React.useEffect(() => {
    if (focusTurn === null) return;
    scroller.current?.querySelector(`[data-turn="${focusTurn}"]`)?.scrollIntoView({ block: 'center' });
  }, [focusTurn]);

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      <div
        ref={scroller}
        onScroll={onScroll}
        role="log"
        aria-live={live ? 'polite' : 'off'}
        aria-label="Transcript"
        className="min-h-0 flex-1 overflow-y-auto pr-1"
      >
        {turns.length === 0 ? (
          <div className="py-6 text-sm text-muted-foreground">
            {live ? <span role="status" aria-label="Listening"><MarkLoader size={22} className="text-iris" /></span> : emptyText}
          </div>
        ) : (
          <ol className="space-y-1">
            {turns.map((turn, i) => {
              const newest = live && i === turns.length - 1;
              const mark = marks?.[turn.index];
              const text = <Marked spans={highlightClinical(turn.text, { terms, flags })} />;
              return (
                <li
                  key={turn.index}
                  data-turn={turn.index}
                  className={cn(
                    'grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3 rounded-xl px-2 py-2 transition-colors duration-500',
                    turn.role === 'note' && 'my-2 bg-well',
                    focusTurn === turn.index && 'bg-iris-soft',
                    newest && 'motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-300',
                  )}
                >
                  <span className="flex flex-col items-start gap-1.5 pt-0.5">
                    <time className="text-xs tabular-nums text-muted-foreground">{formatClock(turn.at)}</time>
                    {mark ? (
                      <span title={mark.title} className={cn('motion-safe:animate-in motion-safe:zoom-in-50', mark.severity === 'critical' ? 'text-critical' : 'text-flag')}>
                        <Warning size={18} weight="fill" aria-label={mark.title} />
                      </span>
                    ) : null}
                  </span>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-x-2 text-[0.8125rem] font-semibold text-ink">
                      {turn.speaker}
                      {newest ? <span className="dot-live h-1.5 w-1.5 rounded-full bg-critical" aria-hidden /> : null}
                      {turn.aside ? <span className="font-normal text-muted-foreground">{turn.aside}</span> : null}
                    </p>
                    {turn.text ? (
                      <p className={cn('mt-0.5 whitespace-pre-line text-base leading-relaxed', turn.role === 'clinician' ? 'text-muted-foreground' : 'text-ink')}>{text}</p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}
