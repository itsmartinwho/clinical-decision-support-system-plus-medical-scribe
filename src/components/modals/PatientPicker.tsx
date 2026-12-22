'use client';
import * as React from 'react';
import { MagnifyingGlass, X } from '@phosphor-icons/react';
import MarkLoader from '@/components/brand/MarkLoader';
import PatientAvatar from '@/components/ui/PatientAvatar';
import { Input } from '@/components/ui/input';
import { IconButton } from '@/components/visit/parts';
import { ageFrom, patientName, sexLabel } from '@/lib/format';
import type { Patient } from '@/lib/types';
import { cn } from '@/lib/utils';

const facts = (p: Patient) => [ageFrom(p.dateOfBirth), p.gender ? sexLabel(p.gender).toLowerCase() : null].filter((x) => x !== null).join(', ');

/** Finds a patient by name or id. The one chosen takes the list's place. */
export default function PatientPicker({ patients, selected, onSelect, loading, invalid }: {
  patients: Patient[]; selected: Patient | null; onSelect: (patient: Patient | null) => void; loading?: boolean; invalid?: boolean;
}) {
  const [term, setTerm] = React.useState('');
  const query = term.trim().toLowerCase();
  const found = query
    ? patients.filter((p) => [p.name, `${p.firstName ?? ''} ${p.lastName ?? ''}`, p.id].some((x) => x?.toLowerCase().includes(query)))
    : patients;

  const row = (p: Patient) => (
    <>
      <PatientAvatar patient={p} size={36} />
      <span className="min-w-0 flex-1 truncate font-medium">{patientName(p)}</span>
      <span className="shrink-0 text-sm text-muted-foreground">{facts(p)}</span>
    </>
  );

  if (selected) {
    return (
      <div className="flex min-h-14 items-center gap-3 rounded-2xl bg-iris-soft py-1.5 pl-3 pr-1.5 ring-1 ring-iris-line">
        {row(selected)}
        <IconButton label="Choose another patient" title="Change" onClick={() => onSelect(null)}><X size={16} weight="bold" /></IconButton>
      </div>
    );
  }
  return (
    <div className={cn('overflow-hidden rounded-2xl bg-card ring-1', invalid ? 'ring-critical' : 'ring-hairline')}>
      <div className="relative border-b border-hairline">
        <MagnifyingGlass size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          aria-label="Search patients"
          placeholder="Search patient by name or ID..."
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          className="h-12 rounded-none border-0 bg-transparent pl-11 focus-visible:ring-inset focus-visible:ring-offset-0"
        />
      </div>
      <ul className="max-h-52 overflow-y-auto p-1.5">
        {loading ? <li role="status" aria-label="Loading patients" className="flex h-24 items-center justify-center text-iris"><MarkLoader size={24} /></li> : null}
        {found.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => onSelect(p)} className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2.5 text-left hover:bg-well">{row(p)}</button>
          </li>
        ))}
        {!loading && !found.length ? <li className="px-3 py-6 text-center text-sm text-muted-foreground">{query ? 'No patient by that name' : 'No patients yet'}</li> : null}
      </ul>
    </div>
  );
}
