'use client';
import * as React from 'react';
import { Microphone, NotePencil, Pause, Play, ShieldCheck, Stop } from '@phosphor-icons/react';
import MarkLoader from '@/components/brand/MarkLoader';
import TranscriptView from '@/components/transcript/TranscriptView';
import AlertDeck, { alertMarks, type VisitAlert } from '@/components/visit/AlertDeck';
import Facts, { type FactGroup } from '@/components/visit/Facts';
import { cn } from '@/lib/utils';

// The visit while it is happening, in three layers. On the ground, what has
// been learned so far; on a card over it, what is being said; and over both,
// what the clinician has to know before the patient leaves. Each has a place of
// its own and none moves another. The guided demo and the real recording both
// draw this; they differ only in where the words come from.

export type { FactGroup, VisitAlert };

export interface LiveVisitProps {
  /** The patient's avatar, name and facts. */
  header: React.ReactNode;
  clock: string;
  recording: boolean;
  onTogglePause?: () => void;
  /** Given when nothing is being recorded: the clock gives way to a Record button. */
  onRecord?: () => void;
  /** The microphone and the transcription are being reached. */
  starting?: boolean;
  onFinish: () => void;
  finishing?: boolean;
  /** One line above the transcript, when something keeps the recording from working. */
  notice?: React.ReactNode;
  waveform?: React.ReactNode;
  transcript: string;
  /** Replaces the transcript, e.g. while it is being corrected by hand. */
  transcriptSlot?: React.ReactNode;
  transcriptActions?: React.ReactNode;
  emptyText?: string;
  alerts: VisitAlert[];
  handled?: Record<string, boolean>;
  /** What an alert's button says once pressed. */
  doneLabel?: string;
  onAlertAction?: (alert: VisitAlert) => void;
  onAlertDismiss?: (alert: VisitAlert) => void;
  /** An alert's turn was asked for, before the transcript scrolls to it. */
  onShowTurn?: (turn: number) => void;
  facts: FactGroup[];
}

export default function LiveVisit({
  header, clock, recording, onTogglePause, onRecord, starting, onFinish, finishing, notice, waveform, transcript, transcriptSlot, transcriptActions, emptyText,
  alerts, handled, doneLabel, onAlertAction, onAlertDismiss, onShowTurn, facts,
}: LiveVisitProps) {
  const [focusTurn, setFocusTurn] = React.useState<number | null>(null);
  const marks = React.useMemo(() => alertMarks(alerts), [alerts]);
  // Set again even when it is the same turn, so a second press scrolls back to it
  const showTurn = (turn: number) => { onShowTurn?.(turn); setFocusTurn(null); requestAnimationFrame(() => setFocusTurn(turn)); };

  // On a small screen the alerts lie over the foot of the transcript, which keeps its last lines clear of them
  const deck = React.useRef<HTMLElement>(null);
  const [deckHeight, setDeckHeight] = React.useState(0);
  React.useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() => setDeckHeight(deck.current?.offsetHeight ?? 0));
    watch.observe(deck.current!);
    return () => watch.disconnect();
  }, []);

  return (
    <div className="mx-auto flex h-full min-h-[33rem] w-full max-w-[1280px] flex-col px-4 pb-[calc(1rem+var(--demo-bar,0rem))] pt-3 sm:px-6 lg:px-10 lg:pt-1">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pb-4">
        {header}
        <div className={cn('glass-pane flex items-center gap-1 !rounded-full p-1 max-sm:w-full', !onRecord && 'pl-4')}>
          {onRecord ? (
            <button type="button" onClick={onRecord} className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-iris px-5 text-sm font-semibold text-white transition-transform hover:-translate-y-px max-sm:flex-1">
              <Microphone size={16} weight="fill" aria-hidden />Record
            </button>
          ) : starting ? (
            <span role="status" className="inline-flex h-10 flex-1 items-center gap-2.5 pr-3 text-sm text-muted-foreground"><MarkLoader size={18} className="text-iris" />Starting</span>
          ) : (
            <>
              <span className={cn('h-2 w-2 rounded-full', recording ? 'dot-live bg-critical' : 'bg-input')} aria-hidden />
              <span className="ml-1.5 min-w-[3.25rem] font-medium tabular-nums" role="timer" aria-label={recording ? 'Recording' : 'Paused'}>{clock}</span>
              <span className="mx-1 flex h-8 flex-1 items-center justify-center sm:w-28 sm:flex-none" aria-hidden>{waveform}</span>
              {onTogglePause ? (
                <button type="button" onClick={onTogglePause} aria-label={recording ? 'Pause' : 'Resume'} title={recording ? 'Pause' : 'Resume'} className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-ink/[0.06]">
                  {recording ? <Pause size={17} weight="fill" /> : <Play size={17} weight="fill" />}
                </button>
              ) : null}
            </>
          )}
          <button type="button" onClick={onFinish} disabled={finishing} className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-ink px-4 text-sm font-semibold text-white transition-transform hover:-translate-y-px disabled:opacity-35 max-sm:data-[wide=true]:flex-1" data-wide={!!onRecord}>
            {onRecord ? <><NotePencil size={16} weight="fill" aria-hidden />Write note</> : <><Stop size={14} weight="fill" aria-hidden />End visit</>}
          </button>
        </div>
      </div>

      {notice ? <div role="status" className="mb-4 rounded-2xl bg-flag-soft px-5 py-3 text-sm text-ink ring-1 ring-flag-line">{notice}</div> : null}

      <div className="relative grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-x-6 gap-y-3 lg:grid-cols-[minmax(0,1fr)_19.5rem] xl:grid-cols-[12.5rem_minmax(0,1fr)_19.5rem] xl:grid-rows-[minmax(0,1fr)]">
        <Facts groups={facts} onShowTurn={showTurn} className="min-h-7 lg:max-xl:col-span-2 xl:-mb-[var(--demo-bar,0rem)] xl:min-h-0 xl:pt-3" />

        <section aria-label="Transcript" className="flex min-h-0 flex-col rounded-[var(--radius-lg)] bg-card shadow-card ring-1 ring-hairline/70" style={{ '--deck': `${deckHeight}px` } as React.CSSProperties}>
          <header className="flex min-h-[3.25rem] items-center justify-between px-5 pt-1">
            <h2 className="text-[1.0625rem] font-semibold">Transcript</h2>
            {transcriptActions}
          </header>
          {transcriptSlot ?? <TranscriptView transcript={transcript} live={recording} marks={marks} focusTurn={focusTurn} emptyText={emptyText} className="flex-1 px-3 pb-3 max-lg:pb-[calc(var(--deck)+0.75rem)] lg:pr-10" />}
        </section>

        {/* Nearer than the transcript, and lying over its edge */}
        <aside ref={deck} aria-label="Alerts" aria-live="polite" className="z-10 max-lg:absolute max-lg:inset-x-2 max-lg:bottom-2 lg:-ml-14 lg:min-h-0 lg:self-start lg:pt-3">
          {alerts.length ? (
            <AlertDeck float alerts={alerts} handled={handled} doneLabel={doneLabel} onAction={onAlertAction} onDismiss={onAlertDismiss} onShowTurn={showTurn} />
          ) : (
            <p className="flex items-center gap-2 pl-[5.5rem] pt-1 text-sm text-muted-foreground max-lg:hidden"><ShieldCheck size={18} className="text-iris" aria-hidden />No alerts</p>
          )}
        </aside>
      </div>
    </div>
  );
}
