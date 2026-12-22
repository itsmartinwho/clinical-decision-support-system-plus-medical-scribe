'use client';
import * as React from 'react';
import { CaretDown, Check, FirstAidKit, GitBranch, ListChecks, Microphone, PaperPlaneTilt, PencilSimple, Quotes, Sparkle, Stethoscope } from '@phosphor-icons/react';
import MarkLoader from '@/components/brand/MarkLoader';
import TranscriptModeToggle from '@/components/transcript/TranscriptModeToggle';
import TranscriptView from '@/components/transcript/TranscriptView';
import { SOAPNotesPanel } from '@/components/soap/SOAPNotesPanel';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { RichTextEditor } from '@/components/ui/rich-text-editor';
import { RichTreatmentEditor } from '@/components/ui/rich-treatment-editor';
import AlertDeck, { alertMarks, type VisitAlert } from '@/components/visit/AlertDeck';
import TranscriptEditor from '@/components/visit/TranscriptEditor';
import { IconButton, OrderSign, Panel } from '@/components/visit/parts';
import { toPlainText } from '@/lib/transcript';
import type { OrderAction } from '@/data/demo/case';
import type { DiagnosticResult, DifferentialDiagnosis, RichContent, SoapNote } from '@/lib/types';
import type { PlanStatus } from '@/hooks/useVisitPlan';
import { cn } from '@/lib/utils';

// Right after a real visit: the same page the guided demo ends on, with what
// the clinical engine wrote and the clinician can change.

type Tab = 'summary' | 'why' | 'transcript';

/** Text written elsewhere and kept as rich content, with the way to save it. */
interface Rich { content: RichContent | null; isLoading: boolean; saveContent: (content: RichContent) => Promise<void> }

export interface VisitReviewProps {
  header: React.ReactNode;
  status: PlanStatus;
  note: SoapNote | null;
  onNoteChange: (section: 'subjective' | 'objective' | 'assessment' | 'plan', content: string) => void;
  diagnosis: string;
  onDiagnosisChange: (value: string) => void;
  diagnosisRich: Rich;
  treatment: string;
  onTreatmentChange: (value: string) => void;
  treatmentRich: Rich;
  onSuggestTreatment: () => Promise<void>;
  differentials: DifferentialDiagnosis[];
  result: DiagnosticResult | null;
  /** The transcript was changed after the note was written from it. */
  outdated: boolean;
  onWriteAgain: () => void;
  transcript: string;
  onTranscriptChange: (value: string) => void;
  onRecordMore: () => void;
  alerts: VisitAlert[];
  handled: Record<string, boolean>;
  onAlertAction: (alert: VisitAlert) => void;
  onAlertDismiss: (alert: VisitAlert) => void;
  onLetter: (kind: 'referral' | 'priorAuth') => void;
  onSave: () => void;
  saving: boolean;
}

export default function VisitReview(props: VisitReviewProps) {
  const { header, status, result, transcript, alerts, handled, onLetter, onSave, saving } = props;
  const [tab, setTab] = React.useState<Tab>('summary');
  const [focusTurn, setFocusTurn] = React.useState<number | null>(null);
  const [mode, setMode] = React.useState<'conversation' | 'edit'>('conversation');
  const writing = status === 'writing';
  const reasoned = !!(result?.reasoningExplanation || result?.supportingEvidence?.length || result?.recommendedTests?.length);
  const open = alerts.filter((a) => !handled[a.id] && a.severity !== 'info');

  const tabs = [
    { id: 'summary' as const, label: 'Summary', icon: ListChecks },
    ...(reasoned ? [{ id: 'why' as const, label: 'Reasoning', icon: GitBranch }] : []),
    { id: 'transcript' as const, label: 'Transcript', icon: Quotes },
  ];
  const go = (next: Tab) => { setTab(next); if (next !== 'transcript') setFocusTurn(null); };
  const openTurn = (turn: number) => { setMode('conversation'); setFocusTurn(turn); setTab('transcript'); };

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 pb-[calc(1.5rem+var(--demo-bar,0rem))] pt-3 sm:px-6 lg:px-10 lg:pt-1">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pb-4">
        {header}
        <div role="tablist" aria-label="Visit" className="glass-pane inline-flex !rounded-full p-1 max-xl:order-last max-xl:w-full">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              role="tab"
              type="button"
              id={`visit-tab-${id}`}
              aria-selected={tab === id}
              aria-controls="visit-tabpanel"
              onClick={() => go(id)}
              className={cn('inline-flex h-10 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium transition-colors max-xl:flex-1 max-sm:px-1.5', tab === id ? 'bg-ink text-white' : 'text-ink-2 hover:bg-ink/[0.05]')}
            >
              <Icon size={17} weight={tab === id ? 'fill' : 'regular'} aria-hidden />{label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 max-sm:w-full">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className="inline-flex h-11 items-center gap-2 rounded-full bg-card px-5 font-medium text-ink-2 ring-1 ring-hairline hover:text-ink">
                <PaperPlaneTilt size={17} aria-hidden />Letters
              </button>
            </DropdownMenuTrigger>
            {/* Over the visit, which stands above the page's own menus */}
            <DropdownMenuContent align="end" className="z-[10001] min-w-[12rem] rounded-2xl p-1.5">
              <DropdownMenuItem className="min-h-10 rounded-xl px-3" onSelect={() => onLetter('referral')}>Referral</DropdownMenuItem>
              <DropdownMenuItem className="min-h-10 rounded-xl px-3" onSelect={() => onLetter('priorAuth')}>Prior authorization</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <button
            type="button"
            disabled={writing || saving}
            onClick={onSave}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ink px-6 font-semibold text-white shadow-[0_14px_30px_-14px_hsl(var(--ink)/0.7)] transition-[transform,opacity] hover:-translate-y-px disabled:opacity-35 max-sm:flex-1"
          >
            {saving ? 'Saving' : 'Save visit'}
          </button>
        </div>
      </div>

      <div id="visit-tabpanel" role="tabpanel" aria-labelledby={`visit-tab-${tab}`}>
        {tab === 'summary' ? (
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)]">
            <SOAPNotesPanel
              soapNote={props.note}
              isGenerating={writing}
              onSoapNoteChange={props.onNoteChange}
              notice={status === 'failed' || (props.outdated && !writing) ? (
                <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl bg-flag-soft py-1.5 pl-4 pr-1.5 text-sm">
                  {status === 'failed' ? 'The note could not be written.' : 'The transcript has changed.'}
                  <button type="button" onClick={props.onWriteAgain} className="inline-flex h-10 items-center rounded-full px-3.5 font-semibold text-iris hover:bg-white/60">{status === 'failed' ? 'Try again' : 'Write the note again'}</button>
                </div>
              ) : null}
            />
            <div className="min-w-0 space-y-4 max-lg:order-first">
              {open.length ? (
                <section aria-label={open.length === 1 ? '1 alert to settle' : `${open.length} alerts to settle`}>
                  <AlertDeck alerts={open} doneLabel="Added to plan" onAction={props.onAlertAction} onDismiss={props.onAlertDismiss} onShowTurn={openTurn} />
                </section>
              ) : null}
              <DiagnosisCard {...props} writing={writing} onWhy={reasoned ? () => go('why') : undefined} />
              <TreatmentCard {...props} writing={writing} />
            </div>
          </div>
        ) : null}

        {tab === 'why' && result ? <Reasoning result={result} /> : null}

        {tab === 'transcript' ? (
          <section aria-label="Transcript" className="flex h-[calc(100svh-15rem-var(--demo-bar,0rem))] min-h-[20rem] flex-col rounded-[var(--radius-lg)] bg-card shadow-card ring-1 ring-hairline/70">
            <header className="flex min-h-[3.5rem] items-center justify-between gap-3 px-5">
              <h2 className="text-[1.0625rem] font-semibold">Transcript</h2>
              <div className="flex items-center gap-2">
                <button type="button" onClick={props.onRecordMore} disabled={writing} className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-sm font-semibold text-iris hover:bg-iris-soft disabled:opacity-40"><Microphone size={16} weight="fill" aria-hidden />Record more</button>
                <TranscriptModeToggle mode={mode} onChange={setMode} />
              </div>
            </header>
            {mode === 'edit' ? <TranscriptEditor value={transcript} onChange={props.onTranscriptChange} /> : (
              <TranscriptView transcript={transcript} focusTurn={focusTurn} marks={alertMarks(alerts)} emptyText="Nothing was recorded." className="flex-1 px-3 pb-3" />
            )}
          </section>
        ) : null}
      </div>
    </div>
  );
}

const Writing = ({ label }: { label: string }) => <span role="status" aria-label={label} className="px-3 text-iris"><MarkLoader size={18} /></span>;
const EditToggle = ({ what, on, onToggle }: { what: string; on: boolean; onToggle: () => void }) => (
  <IconButton label={on ? 'Done' : `Edit ${what}`} onClick={onToggle}>{on ? <Check size={18} weight="bold" /> : <PencilSimple size={18} />}</IconButton>
);

const chance = (d: DifferentialDiagnosis) => Math.round(d.likelihoodPercentage ?? d.probabilityDecimal ?? 0);
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** Lines typed or generated, as the paragraphs the rich editor starts from. */
const asParagraphs = (text: string) => (/<\w+[\s>]/.test(text) ? text : text.split('\n').filter(Boolean).map((l) => `<p>${l.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>`).join(''));

function DiagnosisCard({ diagnosis, onDiagnosisChange, diagnosisRich, differentials, result, writing, onWhy }: VisitReviewProps & { writing: boolean; onWhy?: () => void }) {
  const [editing, setEditing] = React.useState(false);
  const [name, ...rest] = toPlainText(diagnosis).split('\n').map((l) => l.trim()).filter(Boolean);
  const primary = name ? differentials.find((d) => same(d.name, name)) : undefined;
  const fromEngine = !!name && !!result && same(result.diagnosisName, name);
  const likely = primary ? chance(primary) : fromEngine && result.confidence ? Math.round(result.confidence * 100) : 0;
  const code = fromEngine ? result.diagnosisCode : primary?.icdCodes?.[0]?.code;
  const others = differentials.filter((d) => d !== primary).sort((a, b) => chance(b) - chance(a));
  // Shown open when they are all there is to go on
  const [opened, setOpened] = React.useState<boolean | null>(null);
  const open = opened ?? (!name && !writing);

  return (
    <Panel
      title="Diagnosis"
      icon={<Stethoscope />}
      actions={writing ? <Writing label="Working out the diagnosis" /> : (
        <>
          {onWhy ? <button type="button" onClick={onWhy} className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-iris hover:bg-iris-soft"><GitBranch size={16} aria-hidden />Reasoning</button> : null}
          {diagnosisRich.content ? null : <EditToggle what="diagnosis" on={editing} onToggle={() => setEditing((e) => !e)} />}
        </>
      )}
    >
      {diagnosisRich.content ? (
        <RichTreatmentEditor content={diagnosisRich.content} onSave={diagnosisRich.saveContent} label="" />
      ) : diagnosisRich.isLoading ? <Writing label="Loading" /> : editing ? (
        <RichTextEditor content={asParagraphs(diagnosis)} onContentChange={onDiagnosisChange} placeholder="Diagnosis" minHeight="5rem" className={EDITOR} />
      ) : name ? (
        <div className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-500">
          <div className="flex items-start justify-between gap-4">
            <p className={cn('min-w-0 font-display font-light tracking-[-0.02em] text-critical', name.length > 70 ? 'text-[1.375rem] leading-snug' : 'text-[2rem] leading-[1.08]')}>{name}</p>
            {likely ? <span className="shrink-0 text-right"><span className="font-display text-[2rem] font-light leading-[1.08] tabular-nums text-ink">{likely}%</span><span className="block text-sm text-muted-foreground">likely</span></span> : null}
          </div>
          {code ? <p className="data-mono mt-1.5 text-xs text-muted-foreground">{code}</p> : null}
          {rest.length ? <p className="mt-2 whitespace-pre-line text-[0.9375rem] leading-relaxed text-ink-2">{rest.join('\n')}</p> : null}
        </div>
      ) : writing ? <span className="block h-8 w-3/5 rounded-full bg-well motion-safe:animate-pulse" aria-hidden /> : (
        <button type="button" onClick={() => setEditing(true)} className="min-h-10 text-[0.9375rem] font-medium text-iris hover:underline">Write a diagnosis</button>
      )}

      {others.length ? (
        <>
          <button type="button" aria-expanded={open} onClick={() => setOpened(!open)} className="mt-3 flex min-h-10 w-full items-center gap-2 border-t border-hairline pt-1 text-sm font-medium text-muted-foreground hover:text-ink">
            {likely && others.every((d) => chance(d) <= likely) ? 'Less likely' : 'Other possibilities'} <span className="tabular-nums">{others.length}</span>
            <CaretDown size={13} className={cn('ml-auto transition-transform', open && 'rotate-180')} aria-hidden />
          </button>
          {open ? (
            <ul className="space-y-3 pt-1.5">
              {others.map((d) => (
                <li key={d.name} className="grid grid-cols-[1fr_auto] gap-x-3 text-sm">
                  <span className="font-medium">{d.name}{d.icdCodes?.[0] ? <span className="data-mono ml-2 text-xs font-normal text-muted-foreground" title={d.icdCodes[0].description}>{d.icdCodes[0].code}</span> : null}</span>
                  <span className="tabular-nums text-muted-foreground">{chance(d) ? `${chance(d)}%` : d.likelihood}</span>
                  <span className="text-muted-foreground">{d.keyFactors || d.explanation}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}
    </Panel>
  );
}

const EDITOR = 'rounded-xl border-hairline [&_.ProseMirror]:max-w-none [&_.ProseMirror]:!text-[0.9375rem] [&_.ProseMirror_p]:my-1';

const ACTIONS: [OrderAction, RegExp][] = [
  ['stop', /^(?:stop|discontinue|cease|avoid)\b/i],
  ['hold', /^(?:hold|pause|withhold)\b/i],
  ['admit', /^admit\b/i],
  ['lab', /^(?:order|repeat|check|recheck|measure|test|monitor|obtain|send|draw|schedule)\b|\b(?:blood count|panel|antibod(?:y|ies)|x-?ray|ultrasound|mri|ct scan|inr)\b/i],
];
/** What a line of the plan asks for, for its sign: anything unlabelled is something to give. */
const actionOf = (line: string): OrderAction => ACTIONS.find(([, re]) => re.test(line))?.[0] ?? 'start';

function TreatmentCard({ treatment, onTreatmentChange, treatmentRich, onSuggestTreatment, diagnosis, writing }: VisitReviewProps & { writing: boolean }) {
  const [editing, setEditing] = React.useState(false);
  const [suggesting, setSuggesting] = React.useState(false);
  const lines = toPlainText(treatment).split('\n').map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim()).filter(Boolean);
  const suggest = async () => { setSuggesting(true); await onSuggestTreatment(); setSuggesting(false); };

  return (
    <Panel
      title="Treatment"
      icon={<FirstAidKit />}
      bodyClassName={treatmentRich.content || editing ? undefined : 'px-2 pb-3'}
      actions={writing || suggesting ? <Writing label="Writing the treatment" /> : (
        <>
          {diagnosis.trim() ? <button type="button" onClick={() => void suggest()} title="Write a detailed plan from the guidelines" className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-iris hover:bg-iris-soft"><Sparkle size={16} aria-hidden />Detailed plan</button> : null}
          {treatmentRich.content ? null : <EditToggle what="treatment" on={editing} onToggle={() => setEditing((e) => !e)} />}
        </>
      )}
    >
      {treatmentRich.content ? (
        <RichTreatmentEditor content={treatmentRich.content} onSave={treatmentRich.saveContent} label="" />
      ) : treatmentRich.isLoading ? <Writing label="Loading" /> : editing ? (
        <RichTextEditor content={asParagraphs(treatment)} onContentChange={onTreatmentChange} placeholder="Treatment, one to a line" minHeight="8rem" className={EDITOR} />
      ) : lines.length ? (
        <ul>
          {lines.map((line, i) => {
            const [title, ...detail] = line.split(/ [-–] /);
            return (
              <li key={`${i}-${line}`} className="flex min-h-[2.875rem] items-start gap-3.5 px-3 py-1.5 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-500">
                <OrderSign action={actionOf(line)} />
                <span className="min-w-0 flex-1 self-center leading-snug">
                  <span className="block font-semibold">{title}</span>
                  {detail.length ? <span className="block text-sm text-muted-foreground">{detail.join(' - ')}</span> : null}
                </span>
              </li>
            );
          })}
        </ul>
      ) : writing ? <span className="mx-3 block h-4 w-2/5 rounded-full bg-well motion-safe:animate-pulse" aria-hidden /> : (
        <button type="button" onClick={() => setEditing(true)} className="min-h-10 px-3 text-[0.9375rem] font-medium text-iris hover:underline">Write a treatment</button>
      )}
    </Panel>
  );
}

function Reasoning({ result }: { result: DiagnosticResult }) {
  const list = (title: string, items?: string[]) => items?.length ? (
    <section>
      <h3 className="mb-2 text-sm font-semibold text-iris">{title}</h3>
      <ul className="space-y-1.5">{items.map((x) => <li key={x} className="flex gap-2.5 text-[0.9375rem] leading-relaxed text-ink-2"><Check size={16} weight="bold" className="mt-1 shrink-0 text-iris" aria-hidden />{x}</li>)}</ul>
    </section>
  ) : null;
  return (
    <section className="rounded-[var(--radius-lg)] bg-card p-5 shadow-card ring-1 ring-hairline/70 sm:p-7">
      <h2 className="font-display text-[1.75rem] font-light leading-tight tracking-[-0.015em]">Why {result.diagnosisName}</h2>
      {result.reasoningExplanation ? <p className="mt-3 max-w-[44rem] whitespace-pre-line leading-relaxed text-ink-2">{result.reasoningExplanation}</p> : null}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {list('What points to it', result.supportingEvidence)}
        {list('Tests to consider', result.recommendedTests)}
      </div>
    </section>
  );
}
