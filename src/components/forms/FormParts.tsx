import * as React from 'react';
import { createPortal } from 'react-dom';
import { DownloadSimple, Warning } from '@phosphor-icons/react';
import MarkLoader from '@/components/brand/MarkLoader';
import { Button } from '@/components/ui/button';

// What the referral and the prior authorization share: their sections, their
// labels, what is still missing, and the download.

export function FormSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 border-t border-hairline pt-5 first:border-0 first:pt-0">
      <h3 className="text-[1.0625rem] font-semibold text-ink">{title}</h3>
      {children}
    </section>
  );
}

export function FieldLabel({ htmlFor, missing, children }: { htmlFor?: string; missing?: boolean; children: React.ReactNode }) {
  const Tag = htmlFor ? 'label' : 'p';
  return (
    <Tag {...(htmlFor ? { htmlFor } : {})} className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-ink-2">
      {children}
      {missing ? <Warning size={14} weight="fill" className="text-flag" aria-label="Missing" /> : null}
    </Tag>
  );
}

export function StillNeeded({ errors }: { errors: Record<string, string> }) {
  const missing = Object.values(errors);
  if (!missing.length) return null;
  return (
    <div role="status" className="rounded-2xl bg-flag-soft px-4 py-3 text-sm ring-1 ring-flag-line">
      <p className="flex items-center gap-2 font-semibold"><Warning size={17} weight="fill" className="text-flag" aria-hidden />Still needed</p>
      <ul className="mt-1 list-inside list-disc text-ink-2">{missing.map((m) => <li key={m}>{m}</li>)}</ul>
    </div>
  );
}

/** The download, in the dialog's own footer when it is given one, or at the end of the form. */
export function DownloadAction({ slot, disabled, busy, onClick }: { slot?: HTMLElement | null; disabled: boolean; busy: boolean; onClick: () => void }) {
  const button = (
    <Button onClick={onClick} disabled={disabled || busy} title={disabled ? 'Fill in what is still needed first' : undefined}>
      {busy ? <MarkLoader size={16} /> : <DownloadSimple size={17} aria-hidden />}Download
    </Button>
  );
  return slot ? createPortal(button, slot) : <div className="flex justify-end">{button}</div>;
}
