'use client';
import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowsDownUp, CaretRight, ClipboardText, PaperPlaneTilt, Plus } from '@phosphor-icons/react';
import { supabaseDataService } from "@/lib/supabaseDataService";
import type { Patient, Encounter } from "@/lib/types";
import { Button } from "@/components/ui/button";
import NewConsultationModal from '../modals/NewConsultationModal';
import ContentSurface from '@/components/layout/ContentSurface';
import PatientAvatar from '@/components/ui/PatientAvatar';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useModalManager } from '@/components/ui/modal-manager';
import FormCreationModal from '@/components/modals/FormCreationModal';
import { encounterReason, encounterWhen, formatDate, formatTime, patientName, severityTone } from '@/lib/format';
import { cn } from '@/lib/utils';
import { patientLine } from '@/lib/chartSummary';
import AlertKindIcon from '@/components/alerts/AlertKindIcon';

interface PatientsListViewProps {
  onSelect: (patient: Patient) => void;
}

type Row = { patient: Patient; encounters: Encounter[] };
type Entry = { patient: Patient; encounter: Encounter };

export default function PatientsListView({ onSelect }: PatientsListViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [rows, setRows] = useState<Row[]>([]);
  const [upcoming, setUpcoming] = useState<Entry[]>([]);
  const [past, setPast] = useState<Entry[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<'next' | 'name'>('next');
  const [view, setView] = useState<'patients' | 'visits'>(searchParams?.get('view') === 'consultations' ? 'visits' : 'patients');
  const [showNewConsultModal, setShowNewConsultModal] = useState(false);
  const [showPriorAuthModal, setShowPriorAuthModal] = useState(false);
  const [showReferralModal, setShowReferralModal] = useState(false);

  const { getModalState } = useModalManager();
  const pendingRestoredPatientsModal = getModalState('new-consultation-patients');
  useEffect(() => {
    if (pendingRestoredPatientsModal && !pendingRestoredPatientsModal.isMinimized && !pendingRestoredPatientsModal.isVisible) {
      setShowNewConsultModal(true);
    }
  }, [pendingRestoredPatientsModal]);

  const load = useCallback(async (silent = false) => {
    if (!silent) setStatus('loading');
    setError(null);
    try {
      await supabaseDataService.loadPatientData();
      setRows(supabaseDataService.getAllPatients().map((patient) => ({
        patient,
        encounters: [...(supabaseDataService.getPatientEncounters(patient.id) || [])]
          .sort((a, b) => new Date(b.scheduledStart).getTime() - new Date(a.scheduledStart).getTime()),
      })));
      setUpcoming(supabaseDataService.getUpcomingConsultations() as Entry[]);
      setPast(supabaseDataService.getPastConsultations() as Entry[]);
      setStatus('ready');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    load();
    const refresh = () => { load(true); };
    supabaseDataService.subscribe(refresh);
    return () => supabaseDataService.unsubscribe(refresh);
  }, [load]);

  // Who is coming soonest first, then everyone else by name.
  const visible = useMemo(() => {
    const byName = (a: Row, b: Row) => patientName(a.patient).localeCompare(patientName(b.patient));
    if (sort === 'name') return [...rows].sort(byName);
    const next = new Map<string, string>();
    for (const { patient, encounter } of upcoming) {
      const seen = next.get(patient.id);
      if (!seen || encounter.scheduledStart < seen) next.set(patient.id, encounter.scheduledStart);
    }
    return rows
      .map((r) => ({ ...r, next: next.get(r.patient.id) }))
      .sort((a, b) => (a.next ?? '9999').localeCompare(b.next ?? '9999') || byName(a, b));
  }, [rows, upcoming, sort]);

  const openEncounter = (e: Entry) => router.push(`/patients/${e.patient.id}?tab=consultation&encounterId=${e.encounter.id}`);

  const chip = (on: boolean) => cn(
    'min-h-[2.5rem] rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/35',
    on ? 'bg-ink text-white' : 'bg-card text-ink-2 shadow-card hover:bg-well',
  );

  return (
    <ContentSurface>
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <h1 className="title-display text-[2.25rem] sm:text-[2.75rem]">Patients</h1>
        <div className="flex items-center gap-2">
          <Button size="lg" iconLeft={<Plus weight="bold" />} onClick={() => setShowNewConsultModal(true)}>New visit</Button>
          <Button variant="secondary" size="icon" className="h-10 w-10" aria-label="Prior authorization" title="Prior authorization" onClick={() => setShowPriorAuthModal(true)}><ClipboardText size={18} /></Button>
          <Button variant="secondary" size="icon" className="h-10 w-10" aria-label="Referral" title="Referral" onClick={() => setShowReferralModal(true)}><PaperPlaneTilt size={18} /></Button>
        </div>
      </header>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Show" className="flex gap-2">
          <button type="button" aria-pressed={view === 'patients'} className={chip(view === 'patients')} onClick={() => setView('patients')}>Everyone</button>
          <button type="button" aria-pressed={view === 'visits'} className={chip(view === 'visits')} onClick={() => setView('visits')}>Visits</button>
        </div>
        {view === 'patients' ? (
          <button
            type="button"
            onClick={() => setSort(sort === 'name' ? 'next' : 'name')}
            className="inline-flex min-h-[2.5rem] items-center gap-1.5 rounded-lg px-2 text-[0.8125rem] font-medium text-muted-foreground hover:text-ink"
          >
            <ArrowsDownUp size={14} aria-hidden />
            {sort === 'name' ? 'By name' : 'By next visit'}
          </button>
        ) : null}
      </div>

      {status === 'loading' ? <LoadingState /> : null}
      {status === 'error' ? <ErrorState message={error} onRetry={() => load()} /> : null}

      {status === 'ready' && view === 'patients' ? (
        <section className="rounded-[var(--radius-lg)] bg-card p-2 shadow-card" aria-label="Patients">
          {visible.length === 0 ? (
            <EmptyState title="No patients yet" />
          ) : (
            <ul className="divide-y divide-hairline">
              {visible.map(({ patient, encounters }) => {
                const alert = patient.alerts?.[0];
                const next = upcoming.find((u) => u.patient.id === patient.id)?.encounter;
                const last = encounters.find((e) => e.actualEnd) ?? encounters[0];
                const visit = next ?? last;
                const problems = (patient.problems ?? []).map((p) => p.name);
                return (
                  <li key={patient.id}>
                    <Link
                      href={`/patients/${patient.id}`}
                      onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); onSelect(patient); }}
                      className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 rounded-xl px-3 py-3 hover:bg-well focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/35 lg:grid-cols-[auto_minmax(0,1fr)_minmax(0,1.3fr)_10rem_auto]"
                    >
                      <PatientAvatar patient={patient} size={44} />
                      <span className="min-w-0">
                        <span className="block truncate font-display text-[1.25rem] leading-tight text-ink">{patientName(patient)}</span>
                        <span className="block truncate text-[0.8125rem] text-muted-foreground">{patientLine(patient)}</span>
                      </span>
                      <span className="hidden truncate text-sm text-ink-2 lg:block" title={problems.join(', ')}>{problems.slice(0, 2).join(' · ')}</span>
                      <span className="hidden text-[0.8125rem] leading-tight tabular-nums lg:block">
                        {visit ? (
                          <>
                            <span className={cn('block', next ? 'font-semibold text-iris' : 'text-muted-foreground')}>
                              {new Date(visit.scheduledStart).toDateString() === new Date().toDateString()
                                ? `Today ${formatTime(visit.scheduledStart)}`
                                : formatDate(visit.scheduledStart)}
                            </span>
                            <span className="block truncate text-muted-foreground">{encounterReason(visit)}</span>
                          </>
                        ) : null}
                      </span>
                      <span className="flex w-16 items-center justify-end gap-3">
                        {alert ? (
                          <span title={alert.title ?? alert.msg}>
                            <AlertKindIcon kind={alert.kind} tone={severityTone(alert.severity, alert.likelihood)} size="sm" />
                          </span>
                        ) : null}
                        <CaretRight size={14} className="text-muted-foreground" aria-hidden />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

      {status === 'ready' && view === 'visits' ? (
        <div className="space-y-4">
          <ConsultationList title="Upcoming" entries={upcoming} onOpen={openEncounter} />
          <ConsultationList title="Past" entries={past} onOpen={openEncounter} />
        </div>
      ) : null}

      <NewConsultationModal
        open={showNewConsultModal}
        onOpenChange={setShowNewConsultModal}
        onConsultationCreated={(patient, encounter) => {
          if (patient && encounter) onSelect(patient);
          else load(true);
        }}
        draggable={false}
        allowDragging={false}
        draggableConfig={{ id: 'new-consultation-patients', title: 'Start New Consultation', persistent: false }}
      />
      <FormCreationModal open={showPriorAuthModal} onOpenChange={setShowPriorAuthModal} formType="priorAuth" />
      <FormCreationModal open={showReferralModal} onOpenChange={setShowReferralModal} formType="referral" />
    </ContentSurface>
  );
}

function ConsultationList({ title, entries, onOpen }: { title: string; entries: Entry[]; onOpen: (e: Entry) => void }) {
  return (
    <section className="rounded-[var(--radius-lg)] bg-card p-2 shadow-card">
      <h2 className="px-3 pb-1 pt-3 text-[1.05rem] font-semibold text-ink">{title}</h2>
      {entries.length === 0 ? (
        <p className="px-3 py-6 text-sm text-muted-foreground">No visits</p>
      ) : (
        <ul className="divide-y divide-hairline">
          {entries.map((entry) => {
            const when = encounterWhen(entry.encounter);
            return (
              <li key={`${entry.patient.id}_${entry.encounter.id}`}>
                <button
                  type="button"
                  onClick={() => onOpen(entry)}
                  className="flex min-h-[3.5rem] w-full items-center gap-4 rounded-xl px-3 py-2 text-left hover:bg-well focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/35"
                >
                  <span className="w-24 shrink-0 text-[0.8125rem] leading-tight tabular-nums text-ink">
                    {formatDate(when)}
                    <span className="block text-muted-foreground">{formatTime(when)}</span>
                  </span>
                  <PatientAvatar patient={entry.patient} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.9375rem] font-medium text-ink">{patientName(entry.patient)}</span>
                    <span className="block truncate text-[0.8125rem] text-muted-foreground">{encounterReason(entry.encounter)}</span>
                  </span>
                  <CaretRight size={14} className="shrink-0 text-muted-foreground" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
