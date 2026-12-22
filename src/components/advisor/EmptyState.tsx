'use client';

// Before the first question: what to ask about, the composer, a few questions
// to start from and, with no patient attached, today's patients.

import * as React from 'react';
import { ArrowUpRight, Drop, FirstAid, Heartbeat, Pill, Question, ShieldCheck, TrendUp } from '@phosphor-icons/react';
import PatientAvatar from '@/components/ui/PatientAvatar';
import { DEMO_PATIENT_ID, type ScriptedAnswer } from '@/data/demo/case';
import { patientName } from '@/lib/format';
import { supabaseDataService } from '@/lib/supabaseDataService';
import type { Patient } from '@/lib/types';

const ICONS: Record<string, typeof Drop> = { inr: Drop, relapse: Question, a1c: TrendUp };

const GENERAL = [
  { icon: ShieldCheck, question: 'Which cancer screenings are due for a 50-year-old woman?' },
  { icon: Pill, question: 'Which common drugs raise the INR in someone on warfarin?' },
  { icon: Heartbeat, question: 'What blood pressure target do guidelines give in type 2 diabetes?' },
  { icon: FirstAid, question: 'When should an adult with a high INR be admitted?' },
];

/** Today's and recent patients, soonest first, the sample patient leading. */
function useRecentPatients(): Patient[] {
  const [patients, setPatients] = React.useState<Patient[]>([]);
  React.useEffect(() => {
    supabaseDataService.loadPatientData().then(() => {
      const today = new Date().toDateString();
      const visits = [
        ...supabaseDataService.getUpcomingConsultations().filter((v) => new Date(v.encounter.scheduledStart).toDateString() === today),
        ...supabaseDataService.getPastConsultations(),
      ];
      const all = [supabaseDataService.getPatient(DEMO_PATIENT_ID), ...visits.map((v) => v.patient), ...supabaseDataService.getAllPatients()];
      const unique = new Map(all.filter((p): p is Patient => !!p).map((p) => [p.id, p]));
      setPatients([...unique.values()].slice(0, 4));
    }).catch(() => setPatients([]));
  }, []);
  return patients;
}

export default function EmptyState({ patient, answers, composer, locked, onAsk, onPatient }: {
  patient: Patient | null;
  /** The case's scripted questions, offered when its patient is attached. */
  answers: ScriptedAnswer[];
  composer: React.ReactNode;
  locked?: boolean;
  onAsk: (question: string) => void;
  onPatient: (patient: Patient) => void;
}) {
  const recent = useRecentPatients();
  const questions = patient?.id === DEMO_PATIENT_ID
    ? answers.map((a) => ({ icon: ICONS[a.id] ?? Question, question: a.question }))
    : GENERAL;

  return (
    <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col justify-center px-4 py-6 sm:px-6">
      <h1 className="rise-in text-center font-display text-[2rem] font-light leading-tight tracking-[-0.01em] text-ink sm:text-[2.6rem]">
        {patient ? <>Ask about <span className="whitespace-nowrap">{patientName(patient)}</span></> : 'Ask anything'}
      </h1>
      <div className="mt-6 sm:mt-8">{composer}</div>

      {!patient && recent.length > 0 && (
        <ul aria-label="Attach a patient" className="rise-in mt-4 flex flex-wrap justify-center gap-2">
          {recent.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => onPatient(p)} className="inline-flex h-10 items-center gap-2 rounded-full border border-hairline bg-card/70 pl-1.5 pr-3.5 text-[0.8125rem] font-medium text-ink transition-colors hover:bg-card">
                <PatientAvatar patient={p} size={28} />
                {patientName(p)}
              </button>
            </li>
          ))}
        </ul>
      )}

      <ul aria-label="Sample questions" className="rise-in mt-5 divide-y divide-hairline/80 px-1">
        {questions.map(({ icon: Icon, question }) => (
          <li key={question}>
            <button type="button" disabled={locked} onClick={() => onAsk(question)} className="group flex min-h-[3.25rem] w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-[0.9375rem] text-ink-2 transition-colors hover:bg-card hover:text-ink">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-iris-soft text-iris"><Icon size={16} aria-hidden /></span>
              <span className="min-w-0 flex-1">{question}</span>
              <ArrowUpRight size={15} className="shrink-0 text-ink-muted opacity-60 group-hover:opacity-100" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
