'use client';

// Who she is and what to do next; identifiers and demographics behind "Details".

import * as React from 'react';
import { CaretDown, ChatCircleDots, ClipboardText, PaperPlaneTilt, Play } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import PatientAvatar from '@/components/ui/PatientAvatar';
import { patientLine } from '@/lib/chartSummary';
import { formatDate, patientName } from '@/lib/format';
import type { Patient } from '@/lib/types';
import { cn } from '@/lib/utils';

export default function ChartHeader({ patient, onStart, onAsk, onPriorAuth, onReferral }: {
  patient: Patient; onStart: () => void; onAsk: () => void; onPriorAuth: () => void; onReferral: () => void;
}) {
  const [details, setDetails] = React.useState(false);
  const facts = ([
    ['Born', patient.dateOfBirth ? formatDate(patient.dateOfBirth) : undefined],
    ['Ethnicity', patient.ethnicity],
    ['Race', patient.race],
    ['Marital status', patient.maritalStatus],
    ['Patient ID', patient.id],
  ] as Array<[string, string | undefined]>).filter(([, value]) => value);

  return (
    <header className="mb-5">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <div className="flex min-w-0 items-center gap-4">
          <PatientAvatar patient={patient} size={56} />
          <div className="min-w-0">
            <h1 className="title-display text-[2.25rem] leading-tight sm:text-[2.75rem]">{patientName(patient)}</h1>
            <div className="flex flex-wrap items-center gap-x-3 text-[0.9375rem] text-ink-2">
              <span>{patientLine(patient)}</span>
              <button
                type="button"
                aria-expanded={details}
                onClick={() => setDetails(!details)}
                className="inline-flex min-h-[2.5rem] items-center gap-1 text-[0.8125rem] font-medium text-iris hover:underline"
              >
                Details
                <CaretDown size={12} className={cn('transition-transform motion-reduce:transition-none', details && 'rotate-180')} aria-hidden />
              </button>
            </div>
          </div>
        </div>
        <div className="flex gap-2 max-sm:w-full">
          <Button size="lg" iconLeft={<Play weight="fill" />} onClick={onStart} className="max-sm:flex-1">Start visit</Button>
          <Button size="lg" variant="secondary" iconLeft={<ChatCircleDots />} onClick={onAsk}>Ask</Button>
          <Button size="icon" variant="secondary" className="h-10 w-10" onClick={onPriorAuth} aria-label="Prior authorization" title="Prior authorization">
            <ClipboardText size={18} />
          </Button>
          <Button size="icon" variant="secondary" className="h-10 w-10" onClick={onReferral} aria-label="Referral" title="Referral">
            <PaperPlaneTilt size={18} />
          </Button>
        </div>
      </div>
      {details ? (
        <dl className="mt-3 flex flex-wrap gap-x-10 gap-y-3 rounded-[var(--radius-lg)] bg-card px-5 py-4 shadow-card">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className={cn('text-[0.9375rem] text-ink', label === 'Patient ID' && 'data-mono break-all text-sm')}>{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </header>
  );
}
