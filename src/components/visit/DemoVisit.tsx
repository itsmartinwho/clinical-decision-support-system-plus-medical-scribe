'use client';
import * as React from 'react';
import { ClockCounterClockwise, Heartbeat, Pill, Quotes, Translate } from '@phosphor-icons/react';
import { useDemo } from '@/contexts/DemoContext';
import LiveVisit, { type FactGroup } from '@/components/visit/LiveVisit';
import ReviewVisit from '@/components/visit/ReviewVisit';
import PatientAvatar from '@/components/ui/PatientAvatar';
import { DEMO_TIMING, planTranscript, prefersReducedMotion, transcriptAt } from '@/services/demo/demoTiming';
import { formatClock } from '@/lib/transcript';

// The guided visit, live and then in review, drawn at the demo's own clock.
export default function DemoVisit() {
  const { demoCase, step, elapsedMs, settled, paused, togglePause, goTo, next } = useDemo();
  const [handled, setHandled] = React.useState<Record<string, boolean>>({});
  const [dismissed, setDismissed] = React.useState<Record<string, boolean>>({});

  const plan = React.useMemo(() => planTranscript(demoCase.transcript.split('\n').filter(Boolean)), [demoCase]);
  const reduced = React.useMemo(() => prefersReducedMotion(), []);

  const { patient } = demoCase;
  const header = (
    <div className="flex min-w-0 items-center gap-3.5">
      <PatientAvatar patient={patient} size={48} />
      <div className="min-w-0">
        <h1 className="font-display text-[1.75rem] font-light leading-tight tracking-[-0.015em]">{patient.name}</h1>
        <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
          <span>{patient.age}, {patient.gender}</span>
          <span className="inline-flex items-center gap-1"><Translate size={15} aria-hidden />{patient.language}</span>
          <span>{demoCase.visit.reason}</span>
        </p>
      </div>
    </div>
  );

  if (step === 'review') return <ReviewVisit demoCase={demoCase} header={header} elapsedMs={settled ? Infinity : elapsedMs} onAsk={() => goTo('ask')} />;

  /** A turn has been said once its typing is done. */
  const said = (turn?: number) => turn !== undefined && plan.slots[turn] !== undefined && elapsedMs >= plan.slots[turn].start + plan.slots[turn].typeMs;
  const facts = demoCase.evidence.filter((e) => said(e.turn));
  const group = (label: string, icon: React.ReactElement, kinds: string[]): FactGroup => ({
    label, icon, items: facts.filter((e) => kinds.includes(e.kind)).map((e) => ({ id: e.id, text: e.kind === 'vital' && e.value ? `${e.label} ${e.value}` : e.label, turn: e.turn })),
  });
  // The recording's clock runs at the speech's pace, not the demo's
  const last = demoCase.turns[demoCase.turns.length - 1];
  const spoken = Math.min(1, elapsedMs / DEMO_TIMING.transcriptMs) * ((last?.at ?? 0) + 4);

  return (
    <LiveVisit
      header={header}
      clock={formatClock(spoken)}
      recording={!paused && !settled}
      onTogglePause={settled ? undefined : togglePause}
      onFinish={next}
      waveform={<Voices moving={!paused && !settled} />}
      transcript={transcriptAt(plan, elapsedMs, reduced).text}
      alerts={demoCase.alerts.filter((a) => said(a.turn) && !dismissed[a.id])}
      handled={handled}
      onAlertAction={(a) => setHandled((h) => ({ ...h, [a.id]: true }))}
      onAlertDismiss={(a) => setDismissed((d) => ({ ...d, [a.id]: true }))}
      facts={[
        group('Symptoms', <Quotes />, ['symptom']),
        group('Medications', <Pill />, ['medication']),
        group('History', <ClockCounterClockwise />, ['history']),
        group('Exam', <Heartbeat />, ['vital', 'exam']),
      ]}
    />
  );
}

/** Bars that move with the voices. */
function Voices({ moving }: { moving: boolean }) {
  return (
    <span className="flex h-6 items-center gap-[3px]">
      {Array.from({ length: 18 }, (_, i) => (
        <span
          key={i}
          className="wave-bar h-full w-[2.5px] rounded-full bg-iris"
          style={{ height: `${30 + 70 * Math.abs(Math.sin(i * 2.1 + 0.6))}%`, animationDelay: `${(i % 7) * -0.21}s`, animationPlayState: moving ? 'running' : 'paused', opacity: moving ? 0.85 : 0.35 }}
        />
      ))}
    </span>
  );
}
