'use client';
import * as React from 'react';
import { CaretDown, Check, FirstAidKit, Flask, GitBranch, Globe, ListChecks, NotePencil, PaperPlaneTilt, PencilSimple, Quotes, Sparkle, Stethoscope } from '@phosphor-icons/react';
import MarkLoader from '@/components/brand/MarkLoader';
import CopyButton from '@/components/visit/CopyButton';
import EvidenceMap from '@/components/visit/EvidenceMap';
import { Cite, IconButton, OrderSign, Panel, Trend, orderTitle } from '@/components/visit/parts';
import TranscriptView from '@/components/transcript/TranscriptView';
import type { DemoCase, LabSeries, NoteSection } from '@/data/demo/case';
import { cn } from '@/lib/utils';

// Right after the visit: what a clinician has to check and sign. The note,
// the diagnosis and the orders are the page, all of it in view; the reasoning,
// the transcript and the letters are one tab away.

type Tab = 'summary' | 'why' | 'transcript' | 'letters';
const TABS: { id: Tab; label: string; icon: typeof Check }[] = [
  { id: 'summary', label: 'Summary', icon: ListChecks },
  { id: 'why', label: 'Reasoning', icon: GitBranch },
  { id: 'transcript', label: 'Transcript', icon: Quotes },
  { id: 'letters', label: 'Letters', icon: PaperPlaneTilt },
];

const SECTIONS: { id: NoteSection; label: string }[] = [
  { id: 'subjective', label: 'Subjective' }, { id: 'objective', label: 'Objective' },
  { id: 'assessment', label: 'Assessment' }, { id: 'plan', label: 'Plan' },
];

/** When each part arrives, in ms from the end of the visit. */
const AT = { results: 200, note: 900, noteEnd: 3300, diagnosis: 3200, orders: 4100, ordersEnd: 5700 };

const reveal = (on: boolean) => cn('transition-[opacity,transform] duration-500', on ? 'opacity-100' : 'translate-y-1.5 opacity-0');

export interface ReviewVisitProps {
  demoCase: DemoCase;
  header: React.ReactNode;
  /** Time since the visit ended; Infinity shows everything at once. */
  elapsedMs: number;
  onAsk: () => void;
}

export default function ReviewVisit({ demoCase, header, elapsedMs, onAsk }: ReviewVisitProps) {
  const [tab, setTab] = React.useState<Tab>('summary');
  const [focusTurn, setFocusTurn] = React.useState<number | null>(null);
  const [picked, setPicked] = React.useState<Record<string, boolean>>(() => Object.fromEntries(demoCase.orders.map((o) => [o.id, true])));
  const [signedAt, setSignedAt] = React.useState<string | null>(null);
  const ready = elapsedMs >= AT.ordersEnd;
  const count = demoCase.orders.filter((o) => picked[o.id]).length;

  const openTurn = (turn: number) => { setFocusTurn(turn); setTab('transcript'); };

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 pb-[calc(1.5rem+var(--demo-bar,0rem))] pt-3 sm:px-6 lg:px-10 lg:pt-1">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pb-4">
        {header}
        <div role="tablist" aria-label="Visit" className="glass-pane inline-flex !rounded-full p-1 max-xl:order-last max-xl:w-full">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              role="tab"
              type="button"
              id={`visit-tab-${id}`}
              aria-selected={tab === id}
              aria-controls="visit-tabpanel"
              onClick={() => { setTab(id); if (id !== 'transcript') setFocusTurn(null); }}
              className={cn('inline-flex h-10 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium transition-colors max-xl:flex-1 max-sm:px-1.5', tab === id ? 'bg-ink text-white' : 'text-ink-2 hover:bg-ink/[0.05]')}
            >
              <Icon size={17} weight={tab === id ? 'fill' : 'regular'} className="hidden min-[1400px]:block" aria-hidden />{label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 max-sm:w-full">
          {signedAt ? (
            <>
              <span className="inline-flex h-11 items-center gap-2 rounded-full bg-iris-soft px-5 font-semibold text-iris ring-1 ring-iris-line motion-safe:animate-in motion-safe:zoom-in-95" role="status" title={`Signed at ${signedAt}`}><Check size={17} weight="bold" aria-hidden />Signed</span>
              <button type="button" onClick={onAsk} className="inline-flex h-11 items-center gap-2 rounded-full bg-iris px-5 font-semibold text-white"><Sparkle size={16} weight="fill" aria-hidden />Ask</button>
            </>
          ) : (
            <button
              type="button"
              disabled={!ready}
              onClick={() => setSignedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ink px-6 font-semibold text-white shadow-[0_14px_30px_-14px_hsl(var(--ink)/0.7)] transition-[transform,opacity] hover:-translate-y-px disabled:opacity-35 max-sm:w-full"
            >
              Sign note and {count} {count === 1 ? 'order' : 'orders'}
            </button>
          )}
        </div>
      </div>

      <div id="visit-tabpanel" role="tabpanel" aria-labelledby={`visit-tab-${tab}`}>
        {tab === 'summary' ? (
          <div className="space-y-4">
            <Results labs={demoCase.labs} elapsedMs={elapsedMs} />
            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)]">
              <Note demoCase={demoCase} elapsedMs={elapsedMs} onOpenTurn={openTurn} locked={!!signedAt} />
              <div className="space-y-4 max-lg:order-first">
                <DiagnosisCard demoCase={demoCase} shown={elapsedMs >= AT.diagnosis} onWhy={() => setTab('why')} />
                <Orders demoCase={demoCase} elapsedMs={elapsedMs} picked={picked} locked={!!signedAt} onToggle={(id) => setPicked((p) => ({ ...p, [id]: !p[id] }))} />
              </div>
            </div>
          </div>
        ) : null}
        {tab === 'why' ? (
          <section className="rounded-[var(--radius-lg)] bg-card/70 p-5 shadow-card ring-1 ring-hairline/70 sm:p-7">
            <h2 className="mb-6 font-display text-[1.75rem] font-light leading-tight tracking-[-0.015em]">From what we heard to what we ordered</h2>
            <EvidenceMap demoCase={demoCase} onOpenTurn={openTurn} />
          </section>
        ) : null}
        {tab === 'transcript' ? (
          <section className="rounded-[var(--radius-lg)] bg-card px-3 py-4 shadow-card ring-1 ring-hairline/70 sm:px-5">
            <TranscriptView
              transcript={demoCase.transcript}
              focusTurn={focusTurn}
              marks={Object.fromEntries(demoCase.alerts.map((a) => [a.turn, { severity: a.severity, title: a.title }]))}
              className="max-h-[calc(100svh-19rem)] min-h-[20rem]"
            />
          </section>
        ) : null}
        {tab === 'letters' ? <Letters demoCase={demoCase} /> : null}
      </div>
    </div>
  );
}

function Results({ labs, elapsedMs }: { labs: LabSeries[]; elapsedMs: number }) {
  return (
    <section aria-label="Results" className="glass-pane flex items-stretch overflow-x-auto">
      <h2 className="flex shrink-0 items-center gap-2.5 px-5 text-[1.0625rem] font-semibold max-lg:hidden"><Flask size={20} className="text-iris" aria-hidden />Results</h2>
      <ul className="grid flex-1 grid-cols-3 sm:grid-cols-6">
        {labs.map((lab, i) => {
          const before = lab.points[lab.points.length - 1]?.value;
          const now = lab.today.value;
          const off = (lab.high !== undefined && now > lab.high) || (lab.low !== undefined && now < lab.low);
          return (
            <li key={lab.id} className={cn('min-w-0 px-4 py-3.5', reveal(elapsedMs >= AT.results + i * 110))} title={before !== undefined ? `Last time ${before}${lab.unit ? ` ${lab.unit}` : ''}` : undefined}>
              <span className="block truncate text-sm text-muted-foreground">{lab.name}</span>
              <span className={cn('mt-0.5 flex items-center gap-1 text-[1.375rem] font-medium leading-tight tabular-nums tracking-[-0.01em]', off ? 'text-critical' : 'text-ink')}>
                {lab.id === 'a1c' ? `${now}%` : now}
                {off ? <Trend now={now} before={before} /> : <Check size={15} weight="bold" className="text-ok" aria-label="Normal" />}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Note({ demoCase, elapsedMs, onOpenTurn, locked }: { demoCase: DemoCase; elapsedMs: number; onOpenTurn: (t: number) => void; locked: boolean }) {
  const [edited, setEdited] = React.useState<Partial<Record<NoteSection, string>>>({});
  const [editing, setEditing] = React.useState(false);
  const total = SECTIONS.reduce((n, s) => n + demoCase.note[s.id].length, 0);
  const lines = Math.floor(((elapsedMs - AT.note) / (AT.noteEnd - AT.note)) * total);
  const writing = lines < total;
  const text = (s: NoteSection) => edited[s] ?? demoCase.noteText(s);
  let n = 0;

  return (
    <Panel
      title="Note"
      icon={<NotePencil />}
      actions={writing ? <span role="status" aria-label="Writing the note" className="px-3 text-iris"><MarkLoader size={18} /></span> : (
        <>
          <IconButton label={editing ? 'Done' : 'Edit'} disabled={locked} onClick={() => setEditing((e) => !e)}>{editing ? <Check size={18} weight="bold" /> : <PencilSimple size={18} />}</IconButton>
          <CopyButton text={SECTIONS.map((x) => `${x.label}\n${text(x.id)}`).join('\n\n')} />
        </>
      )}
    >
      <div className="space-y-5">
        {SECTIONS.map((s) => {
          const start = n;
          n += demoCase.note[s.id].length;
          return (
            <section key={s.id} className={reveal(lines > start)}>
              <h3 className="mb-1 text-sm font-semibold text-iris">{s.label}</h3>
              {editing ? (
                <textarea
                  aria-label={s.label}
                  value={text(s.id)}
                  rows={text(s.id).split('\n').length + 1}
                  onChange={(e) => setEdited((p) => ({ ...p, [s.id]: e.target.value }))}
                  className="w-full resize-y rounded-xl border border-hairline bg-well/50 px-3 py-2 text-[0.9375rem] leading-relaxed"
                />
              ) : edited[s.id] !== undefined ? (
                <p className="whitespace-pre-line leading-relaxed">{edited[s.id]}</p>
              ) : (
                <ul className="space-y-1">
                  {demoCase.note[s.id].map((line, i) => (
                    <li key={line.text} className={cn('text-[0.9375rem] leading-relaxed text-ink-2', reveal(lines > start + i))}>
                      {line.text}{line.evidence ? <Cite ids={line.evidence} demoCase={demoCase} onOpenTurn={onOpenTurn} /> : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </Panel>
  );
}

function DiagnosisCard({ demoCase, shown, onWhy }: { demoCase: DemoCase; shown: boolean; onWhy: () => void }) {
  const [open, setOpen] = React.useState(false);
  const primary = demoCase.diagnoses.find((d) => d.primary)!;
  const others = demoCase.diagnoses.filter((d) => !d.primary);
  return (
    <Panel
      title="Diagnosis"
      icon={<Stethoscope />}
      actions={<button type="button" onClick={onWhy} className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-iris hover:bg-iris-soft"><GitBranch size={16} aria-hidden />Reasoning</button>}
    >
      <div className={reveal(shown)}>
        <div className="flex items-start justify-between gap-4">
          <p className="font-display text-[2rem] font-light leading-[1.08] tracking-[-0.02em] text-critical">{primary.plain}</p>
          <span className="shrink-0 text-right"><span className="font-display text-[2rem] font-light leading-[1.08] tabular-nums text-ink">{primary.likelihood}%</span><span className="block text-sm text-muted-foreground">likely</span></span>
        </div>
        <p className="mt-1.5 text-muted-foreground">{primary.name} <span className="data-mono ml-1 text-xs">{primary.code}</span></p>
        <ul className="mt-4 border-t border-hairline">
          {others.map((d) => (
            <li key={d.id} className="flex items-baseline justify-between gap-3 border-b border-hairline py-2.5"><span className="font-medium">{d.plain}</span><span className="data-mono shrink-0 text-xs text-muted-foreground" title={d.name}>{d.code}</span></li>
          ))}
        </ul>
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="mt-1 flex min-h-10 w-full items-center gap-2 text-sm font-medium text-muted-foreground hover:text-ink">
          Less likely <span className="tabular-nums">{demoCase.alternatives.length}</span>
          <CaretDown size={13} className={cn('ml-auto transition-transform', open && 'rotate-180')} aria-hidden />
        </button>
        {open ? (
          <ul className="space-y-2.5 pt-1">
            {demoCase.alternatives.map((a) => (
              <li key={a.id} className="grid grid-cols-[1fr_auto] gap-x-3 text-sm"><span className="font-medium">{a.name}</span><span className="tabular-nums text-muted-foreground">{a.likelihood}%</span><span className="text-muted-foreground">{a.against[0]}</span></li>
            ))}
          </ul>
        ) : null}
      </div>
    </Panel>
  );
}

function Orders({ demoCase, elapsedMs, picked, locked, onToggle }: { demoCase: DemoCase; elapsedMs: number; picked: Record<string, boolean>; locked: boolean; onToggle: (id: string) => void }) {
  const step = (AT.ordersEnd - AT.orders) / demoCase.orders.length;
  return (
    <Panel title="Orders" icon={<FirstAidKit />} bodyClassName="px-2 pb-3">
      <ul>
        {demoCase.orders.map((o, i) => {
          const on = picked[o.id];
          return (
            <li key={o.id} className={reveal(elapsedMs >= AT.orders + i * step)}>
              <label className={cn('flex min-h-[2.875rem] cursor-pointer items-center gap-3.5 rounded-xl px-3 py-1 transition-colors hover:bg-well', locked && 'pointer-events-none')}>
                <OrderSign action={o.action} />
                <span className={cn('min-w-0 flex-1 leading-tight transition-opacity', !on && 'opacity-45')}>
                  <span className="block font-semibold">{orderTitle(o.action, o.name)}</span>
                  <span className="block text-sm text-muted-foreground">{o.detail}</span>
                </span>
                <input type="checkbox" checked={on} disabled={locked} onChange={() => onToggle(o.id)} aria-label={orderTitle(o.action, o.name)} className="peer sr-only" />
                <span className={cn('inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-iris peer-focus-visible:ring-offset-2', on ? 'bg-iris text-white' : 'ring-[1.5px] ring-inset ring-input text-transparent')} aria-hidden><Check size={15} weight="bold" /></span>
              </label>
            </li>
          );
        })}
      </ul>
      <p className={cn('px-3 pt-2 text-sm text-muted-foreground', reveal(elapsedMs >= AT.ordersEnd))}>{demoCase.notNeeded.name}: {demoCase.notNeeded.reason.toLowerCase()}</p>
    </Panel>
  );
}

function Letters({ demoCase }: { demoCase: DemoCase }) {
  const [lang, setLang] = React.useState<'es' | 'en'>('es');
  const { referral, patient, patientSummary } = demoCase;
  const s = patientSummary[lang];
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Panel title={`To ${referral.to.toLowerCase()}`} icon={<PaperPlaneTilt />} actions={<CopyButton text={[`To ${referral.to}. ${referral.urgency}.`, `${patient.name}, ${patient.age}`, referral.reason, ...referral.summary, referral.question].join('\n')} />}>
        <p className="font-display text-2xl font-light leading-snug">{referral.question}</p>
        <dl className="mt-5 grid grid-cols-[6rem_1fr] gap-y-3 text-[0.9375rem]">
          <dt className="text-muted-foreground">Patient</dt><dd className="font-medium">{patient.name}, {patient.age}</dd>
          <dt className="text-muted-foreground">Reason</dt><dd>{referral.reason}</dd>
          <dt className="text-muted-foreground">When</dt><dd>{referral.urgency}</dd>
          <dt className="text-muted-foreground">Findings</dt><dd><ul className="space-y-1.5">{referral.summary.map((l) => <li key={l}>{l}</li>)}</ul></dd>
        </dl>
      </Panel>
      <Panel
        title={`For ${patient.firstName}`}
        icon={<Globe />}
        actions={
          <span className="flex rounded-full bg-well p-0.5" role="group" aria-label="Language">
            {(['es', 'en'] as const).map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} className={cn('h-9 rounded-full px-3 text-sm font-medium', lang === l ? 'bg-card shadow-card' : 'text-muted-foreground')}>{l === 'es' ? 'Español' : 'English'}</button>)}
          </span>
        }
      >
        <div lang={lang}>
          <p className="font-display text-2xl font-light leading-snug">{s.lead}</p>
          <ul className="mt-5 space-y-3">{s.do.map((l) => <li key={l} className="flex gap-3"><Check size={18} weight="bold" className="mt-0.5 shrink-0 text-iris" aria-hidden />{l}</li>)}</ul>
          <div className="mt-6 rounded-2xl bg-critical-soft p-4">
            <p className="font-semibold text-critical">{s.warnTitle}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 marker:text-critical">{s.warn.map((l) => <li key={l}>{l}</li>)}</ul>
          </div>
        </div>
      </Panel>
    </div>
  );
}
