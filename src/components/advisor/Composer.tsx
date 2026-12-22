'use client';

// Where a question is written: the attached patient, the words, and how to
// answer (specialty, papers, think), with dictation, send and stop.

import * as React from 'react';
import { ArrowUp, BookOpen, Microphone, Sparkle, Stethoscope, Stop, UserPlus, X } from '@phosphor-icons/react';
import PatientAvatar from '@/components/ui/PatientAvatar';
import { DropdownMenu, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { patientName } from '@/lib/format';
import type { Patient } from '@/lib/types';
import type { Specialty } from '@/types/guidelines';
import { cn } from '@/lib/utils';
import PatientSelectionDropdown from './PatientSelectionDropdown';
import SpecialtyDropdown from './SpecialtyDropdown';
import { useDictation } from './useDictation';

export interface ComposerProps {
  value: string;
  onChange: (value: string | ((previous: string) => string)) => void;
  onSend: () => void;
  onStop: () => void;
  busy: boolean;
  /** While the demo is typing: shown, not touchable. */
  locked?: boolean;
  large?: boolean;
  patient: Patient | null;
  onPatient: (patient: Patient | null) => void;
  specialty: Specialty;
  onSpecialty: (specialty: Specialty) => void;
  suggestion: Specialty | null;
  onSuggestion: (apply: boolean) => void;
  papers: boolean;
  onPapers: () => void;
  think: boolean;
  onThink: () => void;
}

const icon = 'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors';

function Toggle({ active, onClick, label, title, children }: { active: boolean; onClick: () => void; label: string; title: string; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} aria-label={label} title={title}
      className={cn('inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full px-3 text-[0.8125rem] font-medium transition-colors', active ? 'bg-iris text-white' : 'text-ink-2 hover:bg-well')}>
      {children}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

export default function Composer(props: ComposerProps) {
  const { value, onChange, onSend, onStop, busy, locked, large, patient, suggestion } = props;
  const area = React.useRef<HTMLTextAreaElement>(null);
  const dictation = useDictation((words) => onChange((previous) => previous + words));

  React.useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [value, large]);

  const attach = (label: React.ReactNode, className: string) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={className} aria-label="Attach a patient" title="Attach a patient">{label}</button>
      </DropdownMenuTrigger>
      <PatientSelectionDropdown onPatientSelect={props.onPatient} />
    </DropdownMenu>
  );

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); if (!busy) onSend(); }}
      className={cn('w-full rounded-[1.5rem] border border-hairline bg-card p-2 text-left shadow-float transition-shadow focus-within:ring-2 focus-within:ring-iris/30', locked && 'pointer-events-none')}
      // While the demo types, nothing here can be reached. (React 18 has no `inert` prop.)
      ref={(el) => { el?.toggleAttribute('inert', !!locked); }}
    >
      {/* Docked, the patient shares the question's line and leaves the answer more room. */}
      <div className={cn(!large && 'flex items-start gap-1')}>
      <div className={cn('flex min-h-[2.25rem] items-center gap-2 px-1', large ? 'flex-wrap' : 'mt-0.5 min-w-0 shrink-0 max-sm:max-w-[45%]')}>
        {patient ? (
          <span className="inline-flex h-9 max-w-full items-center gap-2 rounded-full bg-iris-soft pl-1 pr-0.5 text-[0.8125rem] font-medium text-ink">
            <PatientAvatar patient={patient} size={28} />
            <span className={cn('truncate', !large && 'max-sm:sr-only')}>{patientName(patient)}</span>
            <button type="button" onClick={() => props.onPatient(null)} aria-label={`Remove ${patientName(patient)}`} title="Remove patient" className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-2 hover:bg-card">
              <X size={13} weight="bold" />
            </button>
          </span>
        ) : attach(
          <><UserPlus size={16} aria-hidden /><span className={cn(!large && 'max-sm:sr-only')}>Patient</span></>,
          'inline-flex h-9 items-center gap-1.5 rounded-full border border-dashed border-input px-3 text-[0.8125rem] font-medium text-ink-2 hover:bg-well',
        )}
        {suggestion && (
          <span className="inline-flex h-9 items-center rounded-full border border-hairline text-[0.8125rem] text-ink-2">
            <button type="button" onClick={() => props.onSuggestion(true)} className="inline-flex h-full items-center gap-1.5 rounded-l-full pl-3 pr-1 hover:text-ink">
              <Stethoscope size={14} aria-hidden />Use {suggestion}
            </button>
            <button type="button" onClick={() => props.onSuggestion(false)} aria-label="Dismiss suggestion" className="inline-flex h-full w-8 items-center justify-center rounded-r-full hover:bg-well">
              <X size={12} />
            </button>
          </span>
        )}
      </div>

      <label htmlFor="advisor-input" className="sr-only">Your question</label>
      <textarea
        id="advisor-input"
        ref={area}
        rows={1}
        value={value}
        readOnly={locked}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (!busy) onSend(); }
        }}
        placeholder={patient ? `Ask about ${patient.firstName || patientName(patient)}` : 'Ask a clinical question'}
        className={cn('block min-w-0 flex-1 w-full resize-none border-0 bg-transparent px-2.5 py-2 text-base leading-6 text-ink outline-none placeholder:text-ink-muted', large && 'min-h-[4.5rem] text-[1.0625rem]')}
      />
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-0.5">
          <SpecialtyDropdown selectedSpecialty={props.specialty} onSpecialtyChange={props.onSpecialty} disabled={busy} />
          <Toggle active={props.papers} onClick={props.onPapers} label="Papers" title="Include recent research papers"><BookOpen size={17} aria-hidden /></Toggle>
          <Toggle active={props.think} onClick={props.onThink} label="Think" title="Reason longer, for harder questions"><Sparkle size={17} aria-hidden /></Toggle>
        </div>
        <div className="flex items-center gap-1">
          {patient ? attach(<UserPlus size={18} />, cn(icon, 'text-ink-2 hover:bg-well max-sm:hidden')) : null}
          {dictation.supported && (
            <button type="button" onClick={dictation.toggle} aria-pressed={dictation.on} aria-label={dictation.on ? 'Stop dictation' : 'Dictate'} title={dictation.on ? 'Stop dictation' : 'Dictate'}
              className={cn(icon, dictation.on ? 'dot-live bg-critical text-white' : 'text-ink-2 hover:bg-well')}>
              <Microphone size={18} weight={dictation.on ? 'fill' : 'regular'} />
            </button>
          )}
          {busy && !locked ? (
            <button type="button" onClick={onStop} aria-label="Stop" title="Stop" className={cn(icon, 'bg-ink text-white')}>
              <Stop size={16} weight="fill" />
            </button>
          ) : (
            <button type="submit" disabled={!value.trim()} aria-label="Send" title="Send" className={cn(icon, 'bg-iris text-white disabled:bg-well disabled:text-ink-muted')}>
              <ArrowUp size={18} weight="bold" />
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
