'use client';
import * as React from 'react';
import { ArrowRight, Check, ClipboardText, Microphone, Pause, Play, Sparkle, X } from '@phosphor-icons/react';
import { DEMO_STEPS, STEP_MS, useDemo, type DemoStep } from '@/contexts/DemoContext';
import { cn } from '@/lib/utils';

const LABEL: Record<DemoStep, { label: string; icon: typeof Microphone }> = {
  visit: { label: 'Visit', icon: Microphone },
  review: { label: 'Review', icon: ClipboardText },
  ask: { label: 'Ask', icon: Sparkle },
};

// The demo's controls: where you are in it, pause, on to the next step, out.
// Fixed over every screen while the demo runs; the page leaves it room
// (--demo-bar, set on <html>).
export default function DemoBar() {
  const { step, elapsedMs, settled, paused, togglePause, goTo, next, exitDemo } = useDemo();

  React.useEffect(() => {
    document.documentElement.style.setProperty('--demo-bar', step ? '5.5rem' : '0rem');
    return () => { document.documentElement.style.setProperty('--demo-bar', '0rem'); };
  }, [step]);

  if (!step) return null;
  const at = DEMO_STEPS.indexOf(step);
  const last = at === DEMO_STEPS.length - 1;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[10030] flex justify-center px-3">
      <div role="region" aria-label="Demo" className="pointer-events-auto flex items-center gap-1 rounded-full bg-ink p-1.5 text-white shadow-float">
        <button
          type="button"
          onClick={togglePause}
          disabled={settled}
          aria-label={paused ? 'Play' : 'Pause'}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-white/10 disabled:opacity-30"
        >
          {paused ? <Play size={17} weight="fill" /> : <Pause size={17} weight="fill" />}
        </button>
        <ol className="flex items-center">
          {DEMO_STEPS.map((s, i) => {
            const { label, icon: Icon } = LABEL[s];
            const current = s === step;
            const share = i < at ? 1 : current ? Math.min(1, elapsedMs / STEP_MS[s]) : 0;
            return (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => goTo(s)}
                  aria-current={current ? 'step' : undefined}
                  className={cn('relative flex h-10 items-center gap-2 rounded-full px-3 text-sm font-medium transition-colors sm:px-4', current ? 'bg-white/[0.14]' : 'text-white/70 hover:text-white')}
                >
                  {i < at ? <Check size={16} weight="bold" aria-hidden /> : <Icon size={16} weight={current ? 'fill' : 'regular'} aria-hidden />}
                  <span className={cn(!current && 'max-sm:sr-only')}>{label}</span>
                  {current && !settled ? (
                    <span className="absolute inset-x-4 bottom-1 h-[2px] overflow-hidden rounded-full bg-white/15" aria-hidden>
                      <span className="block h-full origin-left bg-[#9fe0c3]" style={{ transform: `scaleX(${share})` }} />
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ol>
        <button type="button" onClick={next} className="ml-1 inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-ink transition-transform hover:-translate-y-px">
          {last ? 'Done' : 'Next'}
          {last ? null : <ArrowRight size={15} weight="bold" aria-hidden />}
        </button>
        <button type="button" onClick={exitDemo} aria-label="Leave the demo" className={cn('inline-flex h-10 w-10 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white', last && 'max-sm:hidden')}>
          <X size={16} weight="bold" />
        </button>
      </div>
    </div>
  );
}
