import * as React from 'react';
import { Translate } from '@phosphor-icons/react';
import PatientAvatar from '@/components/ui/PatientAvatar';
import { ageFrom, patientName, sexLabel } from '@/lib/format';
import type { Encounter, Patient } from '@/lib/types';

/** Who the visit is with, and what for. */
export default function VisitHeader({ patient, encounter }: { patient: Patient; encounter?: Encounter | null }) {
  const age = ageFrom(patient.dateOfBirth);
  const who = [age, patient.gender ? sexLabel(patient.gender).toLowerCase() : null].filter((x) => x !== null).join(', ');
  const reason = encounter?.reasonDisplayText || encounter?.reasonCode;
  return (
    <div className="flex min-w-0 items-center gap-3.5">
      <PatientAvatar patient={patient} size={48} />
      <div className="min-w-0">
        <h1 className="font-display text-[1.75rem] font-light leading-tight tracking-[-0.015em]">{patientName(patient)}</h1>
        <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
          {who ? <span>{who}</span> : null}
          {patient.language && patient.language !== 'English' ? <span className="inline-flex items-center gap-1"><Translate size={15} aria-hidden />{patient.language}</span> : null}
          <span>{reason || 'New visit'}</span>
        </p>
      </div>
    </div>
  );
}
