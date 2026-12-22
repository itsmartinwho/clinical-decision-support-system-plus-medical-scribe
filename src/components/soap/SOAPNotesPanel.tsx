'use client';
import * as React from 'react';
import { Check, NotePencil, PencilSimple } from '@phosphor-icons/react';
import MarkLoader from '@/components/brand/MarkLoader';
import CopyButton from '@/components/visit/CopyButton';
import { IconButton, Panel } from '@/components/visit/parts';
import type { SoapNote } from '@/lib/types';

type Section = 'subjective' | 'objective' | 'assessment' | 'plan';
const SECTIONS: { id: Section; label: string }[] = [
  { id: 'subjective', label: 'Subjective' }, { id: 'objective', label: 'Objective' },
  { id: 'assessment', label: 'Assessment' }, { id: 'plan', label: 'Plan' },
];

interface SOAPNotesPanelProps {
  soapNote?: SoapNote | null;
  isGenerating?: boolean;
  onSoapNoteChange: (section: Section, content: string) => void;
  /** One line over the note: it could not be written, or is out of date. */
  notice?: React.ReactNode;
  className?: string;
}

/** The visit's note, in its four sections: read, copied, and edited in place. */
export function SOAPNotesPanel({ soapNote, isGenerating = false, onSoapNoteChange, notice, className }: SOAPNotesPanelProps) {
  // The note as it stood when editing began, for Escape to go back to
  const [before, setBefore] = React.useState<Record<Section, string> | null>(null);
  const editing = before !== null && !isGenerating;
  const text = (s: Section) => soapNote?.[s] ?? '';
  const written = SECTIONS.some((s) => text(s.id).trim());

  const edit = () => setBefore({ subjective: text('subjective'), objective: text('objective'), assessment: text('assessment'), plan: text('plan') });
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      setBefore(null);
    } else if (e.key === 'Escape' && before) {
      e.preventDefault(); // the visit itself closes on Escape
      SECTIONS.forEach((s) => { if (before[s.id] !== text(s.id)) onSoapNoteChange(s.id, before[s.id]); });
      setBefore(null);
    }
  };

  return (
    <Panel
      title="Note"
      icon={<NotePencil />}
      className={className}
      actions={isGenerating ? <span role="status" aria-label="Writing the note" className="px-3 text-iris"><MarkLoader size={18} /></span> : (
        <>
          <IconButton label={editing ? 'Done' : 'Edit note'} onClick={() => (editing ? setBefore(null) : edit())}>{editing ? <Check size={18} weight="bold" /> : <PencilSimple size={18} />}</IconButton>
          {written ? <CopyButton text={SECTIONS.filter((s) => text(s.id).trim()).map((s) => `${s.label}\n${text(s.id)}`).join('\n\n')} /> : null}
        </>
      )}
    >
      {notice}
      <div className="space-y-5">
        {SECTIONS.map((s, i) => (
          <section key={s.id}>
            <h3 className="mb-1 text-sm font-semibold text-iris">{s.label}</h3>
            {editing ? (
              <textarea
                aria-label={s.label}
                autoFocus={i === 0}
                value={text(s.id)}
                rows={Math.max(2, text(s.id).split('\n').reduce((n, line) => n + 1 + Math.floor(line.length / 72), 0) + 1)}
                onChange={(e) => onSoapNoteChange(s.id, e.target.value)}
                onKeyDown={onKeyDown}
                className="w-full resize-y rounded-xl border border-hairline bg-well/50 px-3 py-2 text-[0.9375rem] leading-relaxed"
              />
            ) : text(s.id).trim() ? (
              <p className="whitespace-pre-line text-[0.9375rem] leading-relaxed text-ink-2 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-500">{text(s.id)}</p>
            ) : isGenerating ? (
              <span className="block h-4 w-3/5 rounded-full bg-well motion-safe:animate-pulse" aria-hidden />
            ) : (
              <p className="text-[0.9375rem] text-muted-foreground">Empty</p>
            )}
          </section>
        ))}
      </div>
    </Panel>
  );
}
