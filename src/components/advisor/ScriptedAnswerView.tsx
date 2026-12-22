'use client';

// An answer about the sample patient: the sentence that answers, the trend,
// the figures, where they came from and what to ask next.

import * as React from 'react';
import { ArrowRight, ChatCircleText, Flask, ListChecks, Pill } from '@phosphor-icons/react';
import LabTrendChart from '@/components/charts/LabTrendChart';
import type { LabSeries, ScriptedAnswer } from '@/data/demo/case';
import { prefersReducedMotion } from '@/services/demo/demoTiming';
import { cn } from '@/lib/utils';
import AnswerTable from './AnswerTable';
import CopyButton from './CopyButton';
import MarkLoader from '@/components/brand/MarkLoader';
import { answerText, isAbnormal, splitAnswer, type Word } from './scripted';
import { answerFrame } from './scriptTimeline';

const SOURCE_ICON: Record<string, typeof Flask> = {
  'Lab results': Flask,
  'Medication list': Pill,
  "Today's visit": ChatCircleText,
  'Problem list': ListChecks,
};

const card = 'rise-in min-w-0 rounded-[var(--radius-lg)] bg-card p-4 shadow-card sm:p-5';

function Words({ words, shown, lab }: { words: Word[]; shown: number; lab?: LabSeries }) {
  return (
    <>
      {words.slice(0, Math.max(0, shown)).map((w, i) => (w.bold
        ? <strong key={i} className={cn('font-medium', isAbnormal(w.text, lab) && 'text-critical')}>{w.text}</strong>
        : <React.Fragment key={i}>{w.text}</React.Fragment>))}
    </>
  );
}

function monthsBetween(a: string, b: string) {
  return Math.max(1, Math.round((Date.parse(b) - Date.parse(a)) / (30.44 * 86_400_000)));
}

export default function ScriptedAnswerView({ answer, ms, labs, stopped, busy, onAsk }: {
  answer: ScriptedAnswer;
  ms: number;
  labs: LabSeries[];
  stopped?: boolean;
  busy: boolean;
  onAsk: (question: string) => void;
}) {
  const frame = answerFrame(ms, prefersReducedMotion());
  const lab = answer.chart ? labs.find((l) => l.id === answer.chart!.lab) : undefined;
  const [lead, rest] = React.useMemo(() => splitAnswer(answer.answer), [answer.answer]);
  const shown = Math.round(frame.text * (lead.length + rest.length));
  const points = lab ? [...lab.points, lab.today] : [];
  const chart = lab && frame.chart !== null;
  const table = answer.table && frame.table;

  if (frame.thinking) {
    return <p role="status" aria-label="Writing" className="flex h-8 items-center"><MarkLoader size={20} className="text-iris" /></p>;
  }

  return (
    <div className="space-y-4">
      <div aria-busy={!frame.done}>
        <p className="max-w-[44rem] font-display text-[1.3rem] font-light leading-[1.45] text-ink sm:text-[1.45rem]">
          <Words words={lead} shown={shown} lab={lab} />
        </p>
        {rest.length > 0 && shown > lead.length && (
          <p className="mt-2 max-w-[40rem] text-[0.9375rem] leading-relaxed text-ink-2">
            <Words words={rest} shown={shown - lead.length} lab={lab} />
          </p>
        )}
      </div>

      {(chart || table) && (
        // Side by side when there is room, so the whole answer is on one screen.
        <div className={cn('grid items-stretch gap-4', answer.chart && answer.table && 'xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]')}>
          {chart && (
            <figure className={cn(card, 'flex flex-col')}>
              <figcaption className="mb-3 flex items-baseline justify-between gap-3">
                <span className="text-[1.0625rem] font-semibold text-ink">{lab.name}</span>
                <span className="text-[0.8125rem] text-ink-muted">Last {monthsBetween(points[0].date, lab.today.date)} months</span>
              </figcaption>
              <LabTrendChart
                series={{ name: lab.name, unit: lab.unit, low: lab.low, high: lab.high, points }}
                mark={answer.chart!.mark}
                bandWord={lab.id === 'a1c' ? 'Goal' : 'Target'}
                progress={frame.chart!}
                height={200}
                className="mt-auto"
              />
            </figure>
          )}
          {table && (
            <div className={cn(card, !answer.chart && 'max-w-[40rem]')}>
              <AnswerTable {...answer.table!} caption={answer.question} />
            </div>
          )}
        </div>
      )}

      {stopped && !frame.done && <p className="text-[0.8125rem] text-ink-muted">Stopped</p>}

      {frame.extras && (
        <div className="rise-in space-y-3">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <ul aria-label="Sources" className="flex flex-wrap gap-1.5">
              {answer.sources.map((source) => {
                const Icon = SOURCE_ICON[source] ?? ListChecks;
                return (
                  <li key={source} className="inline-flex h-7 items-center gap-1.5 rounded-full border border-hairline bg-card/70 px-2.5 text-xs text-ink-2">
                    <Icon size={13} aria-hidden />{source}
                  </li>
                );
              })}
            </ul>
            <CopyButton text={answerText(answer)} />
          </div>
          <div className="flex flex-wrap gap-2">
            {answer.followUps.map((q) => (
              <button
                key={q}
                type="button"
                disabled={busy}
                onClick={() => onAsk(q)}
                className="inline-flex min-h-[2.5rem] items-center gap-2 rounded-full border border-iris-line bg-card px-4 py-1.5 text-left text-[0.875rem] font-medium text-iris transition-colors hover:bg-iris-soft disabled:opacity-50"
              >
                {q}
                <ArrowRight size={14} weight="bold" className="shrink-0" aria-hidden />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
