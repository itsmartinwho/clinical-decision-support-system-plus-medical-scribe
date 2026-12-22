'use client';

// The guided demo: one visit told in three steps, each a real screen of the
// app with the case in src/data/demo/case.ts on it.
//
//   visit   the consultation, live: transcript, alerts
//   review  the note, the diagnosis and the orders to sign
//   ask     the advisor answering a question about her
//
// The step is in the address (?demo=visit), so a step can be linked to, and
// the back button works. This holds the step and its clock; the screens read
// `elapsedMs` and draw themselves at that moment.

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { buildDemoCase, DEMO_PATIENT_ID, type DemoCase } from '@/data/demo/case';
import { DEMO_TIMING } from '@/services/demo/demoTiming';

export type DemoStep = 'visit' | 'review' | 'ask';
export const DEMO_STEPS: readonly DemoStep[] = ['visit', 'review', 'ask'];

const PATHS: Record<DemoStep, string> = {
  visit: `/patients/${DEMO_PATIENT_ID}?demo=visit`,
  review: `/patients/${DEMO_PATIENT_ID}?demo=review`,
  ask: '/advisor?demo=ask',
};

/** How long each step's own animation runs. Past it, the step is simply there. */
export const STEP_MS: Record<DemoStep, number> = {
  visit: DEMO_TIMING.transcriptMs + DEMO_TIMING.planBeatMs,
  review: DEMO_TIMING.reviewMs,
  ask: DEMO_TIMING.askMs,
};

const SEEN_KEY = 'hasDemoRun_v5';

export interface DemoState {
  demoCase: DemoCase;
  /** The step on screen, or null when the demo is not running. */
  step: DemoStep | null;
  isDemoActive: boolean;
  /** Time into this step. Stops at the step's length. */
  elapsedMs: number;
  /** The step has finished playing. */
  settled: boolean;
  paused: boolean;
  isIntroOpen: boolean;
  startDemo: () => void;
  goTo: (step: DemoStep) => void;
  /** To the next step; from the last one, out of the demo. */
  next: () => void;
  togglePause: () => void;
  exitDemo: () => void;
  closeIntro: () => void;
}

const DemoContext = React.createContext<DemoState | undefined>(undefined);

const readStep = (value: string | null): DemoStep | null => (DEMO_STEPS.includes(value as DemoStep) ? (value as DemoStep) : null);

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const step = readStep(params.get('demo'));

  const [demoCase] = React.useState(() => buildDemoCase());
  const [elapsedMs, setElapsed] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const [isIntroOpen, setIntroOpen] = React.useState(false);
  /** Steps already played through: coming back to one shows it finished. */
  const played = React.useRef(new Set<DemoStep>());

  const markSeen = React.useCallback(() => {
    try { localStorage.setItem(SEEN_KEY, 'true'); } catch { /* storage blocked */ }
    setIntroOpen(false);
  }, []);

  // A first visit to the front page is offered the demo, once.
  React.useEffect(() => {
    if (pathname !== '/' || step) return;
    try { if (localStorage.getItem(SEEN_KEY) !== 'true') setIntroOpen(true); } catch { /* storage blocked */ }
  }, [pathname, step]);

  const goTo = React.useCallback((s: DemoStep) => { router.push(PATHS[s]); }, [router]);

  // Each step has its own clock, started when the step arrives. Laid out so
  // the state for a new step is right on its first render, not one late.
  const [clockStep, setClockStep] = React.useState<DemoStep | null>(null);
  if (clockStep !== step) {
    setClockStep(step);
    setPaused(false);
    setElapsed(step && played.current.has(step) ? STEP_MS[step] : 0);
  }

  React.useEffect(() => {
    if (!step || paused) return;
    const total = STEP_MS[step];
    let last = performance.now();
    const timer = window.setInterval(() => {
      const t = performance.now();
      const delta = t - last;
      last = t;
      setElapsed((ms) => {
        const at = Math.min(total, ms + delta);
        if (at >= total) { played.current.add(step); window.clearInterval(timer); }
        return at;
      });
    }, DEMO_TIMING.frameMs);
    return () => window.clearInterval(timer);
  }, [step, paused]);

  const settled = !!step && elapsedMs >= STEP_MS[step];

  // The visit ends by itself: the review is what a clinician sees next.
  React.useEffect(() => {
    if (step === 'visit' && settled && clockStep === 'visit' && !autoAdvanced.current) {
      autoAdvanced.current = true;
      router.replace(PATHS.review);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, settled]);
  const autoAdvanced = React.useRef(false);

  const startDemo = React.useCallback(() => {
    markSeen();
    played.current.clear();
    autoAdvanced.current = false;
    setElapsed(0);
    setPaused(false);
    router.push(PATHS.visit);
  }, [markSeen, router]);

  const exitDemo = React.useCallback(() => {
    markSeen();
    router.push('/');
  }, [markSeen, router]);

  const next = React.useCallback(() => {
    if (!step) return;
    played.current.add(step);
    if (step === 'visit') autoAdvanced.current = true;
    const to = DEMO_STEPS[DEMO_STEPS.indexOf(step) + 1];
    if (to) goTo(to); else exitDemo();
  }, [step, goTo, exitDemo]);

  const value = React.useMemo<DemoState>(() => ({
    demoCase, step, isDemoActive: step !== null, elapsedMs, settled, paused, isIntroOpen,
    startDemo, goTo, next, exitDemo, closeIntro: markSeen, togglePause: () => setPaused((p) => !p),
  }), [demoCase, step, elapsedMs, settled, paused, isIntroOpen, startDemo, goTo, next, exitDemo, markSeen]);

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

const noop = () => {};
let idle: DemoState | null = null;

/** Outside the provider (tests, stories) the demo is simply not running. */
export function useDemo(): DemoState {
  const context = React.useContext(DemoContext);
  if (context) return context;
  idle ??= {
    demoCase: buildDemoCase(), step: null, isDemoActive: false, elapsedMs: 0, settled: false, paused: false, isIntroOpen: false,
    startDemo: noop, goTo: noop, next: noop, togglePause: noop, exitDemo: noop, closeIntro: noop,
  };
  return idle;
}
