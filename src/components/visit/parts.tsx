'use client';
import * as React from 'react';
import { ArrowDown, ArrowUp, Bed, CaretDown, Flask, Pause, Play, Prohibit, Quotes, Heartbeat, Hand, Pill, ClockCounterClockwise } from '@phosphor-icons/react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { DemoCase, Evidence, FactKind, OrderAction } from '@/data/demo/case';
import { cn } from '@/lib/utils';

/** A card with a title, an icon, and room for its actions. Collapses if asked to. */
export function Panel({
  title, icon, actions, collapsible = false, defaultOpen = true, className, bodyClassName, children,
}: {
  title: string; icon?: React.ReactNode; actions?: React.ReactNode; collapsible?: boolean; defaultOpen?: boolean;
  className?: string; bodyClassName?: string; children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(defaultOpen);
  const id = React.useId();
  const heading = (
    <>
      {icon ? <span className="text-iris [&_svg]:size-5" aria-hidden>{icon}</span> : null}
      <span className="text-[1.0625rem] font-semibold tracking-[-0.005em] text-ink">{title}</span>
    </>
  );
  return (
    <section className={cn('rounded-[var(--radius-lg)] bg-card shadow-card ring-1 ring-hairline/70', className)}>
      <header className="flex min-h-[3.5rem] items-center justify-between gap-3 px-5">
        <h2>
          {collapsible ? (
            <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className="flex min-h-10 items-center gap-2.5">
              {heading}
              <CaretDown size={14} className={cn('text-muted-foreground transition-transform', !open && '-rotate-90')} aria-hidden />
            </button>
          ) : <span className="flex items-center gap-2.5">{heading}</span>}
        </h2>
        {actions ? <div className="-mr-2 flex items-center gap-0.5">{actions}</div> : null}
      </header>
      {open ? <div id={id} className={cn('px-5 pb-5', bodyClassName)}>{children}</div> : null}
    </section>
  );
}

export function IconButton({ label, children, className, ...rest }: { label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn('inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-well hover:text-ink disabled:opacity-40', className)}
      {...rest}
    >
      {children}
    </button>
  );
}

const SIGN: Record<OrderAction, { icon: typeof Play; verb: string; tone: string }> = {
  stop: { icon: Prohibit, verb: 'Stop', tone: 'bg-critical text-white' },
  hold: { icon: Pause, verb: 'Hold', tone: 'bg-flag-soft text-flag ring-1 ring-inset ring-flag-line' },
  start: { icon: Play, verb: 'Start', tone: 'bg-iris text-white' },
  admit: { icon: Bed, verb: 'Admit for', tone: 'bg-iris text-white' },
  lab: { icon: Flask, verb: 'Repeat', tone: 'bg-iris-soft text-iris ring-1 ring-inset ring-iris-line' },
};

/** "Stop glyburide", "Repeat INR in 24 hours". */
export function orderTitle(action: OrderAction, name: string): string {
  const plain = /^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name;
  return `${SIGN[action].verb} ${plain}`;
}

export function OrderSign({ action, size = 34 }: { action: OrderAction; size?: number }) {
  const { icon: Icon, tone } = SIGN[action];
  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center rounded-full', tone)} style={{ width: size, height: size }} aria-hidden>
      <Icon size={size * 0.5} weight="fill" />
    </span>
  );
}

export const KIND_ICON: Record<FactKind, typeof Play> = {
  symptom: Quotes, medication: Pill, history: ClockCounterClockwise, vital: Heartbeat, exam: Hand, lab: Flask,
};

/** Up or down, against the range or the last reading. */
export function Trend({ now, before, className }: { now: number; before?: number; className?: string }) {
  if (before === undefined || now === before) return null;
  const Icon = now > before ? ArrowUp : ArrowDown;
  return <Icon size={14} weight="bold" className={className} aria-label={now > before ? 'up' : 'down'} />;
}

/** The small mark at the end of a written line: opens what it is based on. */
export function Cite({ ids, demoCase, onOpenTurn }: { ids: string[]; demoCase: DemoCase; onOpenTurn: (turn: number) => void }) {
  const items = ids.map((id) => demoCase.evidence.find((e) => e.id === id)).filter((e): e is Evidence => !!e);
  if (!items.length) return null;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Where this comes from"
          title="Where this comes from"
          className="relative ml-1.5 inline-flex h-5 min-w-5 -translate-y-px items-center justify-center rounded-full bg-iris-soft px-1.5 align-middle text-xs font-semibold text-iris after:absolute after:-inset-2.5 hover:bg-iris hover:text-white"
        >
          {items.length}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 rounded-2xl p-2">
        <ul>
          {items.map((e) => {
            const Icon = KIND_ICON[e.kind];
            const body = (
              <>
                <Icon size={18} className="mt-0.5 shrink-0 text-iris" aria-hidden />
                <span className="min-w-0 flex-1 text-sm leading-snug">
                  {e.quote ? <q className="font-display text-base italic">{e.quote}</q> : <><b className="font-semibold">{e.label}</b> {e.value}</>}
                  {!e.quote && e.context ? <span className="block text-muted-foreground">{e.context}</span> : null}
                </span>
                {e.turn !== undefined ? <span className="shrink-0 pt-0.5 text-xs tabular-nums text-muted-foreground">{demoCase.clockOf(e.turn)}</span> : null}
              </>
            );
            return (
              <li key={e.id}>
                {e.turn !== undefined ? (
                  <button type="button" onClick={() => onOpenTurn(e.turn!)} title="Open in the transcript" className="flex w-full gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-well">{body}</button>
                ) : <span className="flex gap-3 px-3 py-2.5">{body}</span>}
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
