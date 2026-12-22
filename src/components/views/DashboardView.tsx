'use client';
// Today: who is next, what needs me, how do I start.
import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from 'next/navigation';
import {
  CaretRight, CheckCircle, ClipboardText, ClockCountdown, PaperPlaneTilt, PencilLine, Pill, Play,
  ShieldWarning, Sparkle, Stethoscope, Warning,
} from '@phosphor-icons/react';
import { Button, buttonVariants } from "@/components/ui/button";
import { supabaseDataService } from "@/lib/supabaseDataService";
import type { Patient, Encounter, ComplexCaseAlert } from "@/lib/types";
import NewConsultationModal from '../modals/NewConsultationModal';
import ContentSurface from '@/components/layout/ContentSurface';
import PatientAvatar from '@/components/ui/PatientAvatar';
import NotificationBell from '@/components/ui/NotificationBell';
import AlertSidePanel from '@/components/ui/AlertSidePanel';
import AlertKindIcon from '@/components/alerts/AlertKindIcon';
import Fold from '@/components/patient-workspace-tabs/Fold';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useModalManager } from "@/components/ui/modal-manager";
import FormCreationModal from '@/components/modals/FormCreationModal';
import { useDemo } from '@/contexts/DemoContext';
import { patientLine } from '@/lib/chartSummary';
import { encounterReason, encounterWhen, formatDate, formatTime, patientName, severityTone } from '@/lib/format';
import { cn } from '@/lib/utils';

type Entry = { patient: Patient; encounter: Encounter };

interface DashboardViewProps {
  onAlertClick: (patientId: string) => void;
  allAlerts: Array<ComplexCaseAlert & { patientName?: string }>;
}

/** Booked today, or close enough after midnight to be the same working day. */
const isToday = (e: Encounter, now: Date) => {
  const start = new Date(e.scheduledStart);
  return start.toDateString() === now.toDateString() || (start > now && start.getTime() - now.getTime() < 12 * 3_600_000);
};

const chartLink = ({ patient, encounter }: Entry) => `/patients/${patient.id}?tab=consultation&encounterId=${encounter.id}`;

export default function DashboardView({ onAlertClick, allAlerts }: DashboardViewProps) {
  const router = useRouter();
  const demo = useDemo();
  const [today, setToday] = useState<Entry[]>([]);
  const [recent, setRecent] = useState<Entry[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [isAlertPanelOpen, setIsAlertPanelOpen] = useState(false);
  const [showNewConsultModal, setShowNewConsultModal] = useState(false);
  const [form, setForm] = useState<{ type: 'priorAuth' | 'referral'; patientId?: string; encounterId?: string } | null>(null);

  // Reopen the New Consultation modal when it was restored from another page.
  const { getModalState } = useModalManager();
  const pendingRestoredDashboardModal = getModalState('new-consultation-dashboard');
  useEffect(() => {
    if (pendingRestoredDashboardModal && !pendingRestoredDashboardModal.isMinimized && !pendingRestoredDashboardModal.isVisible) {
      setShowNewConsultModal(true);
    }
  }, [pendingRestoredDashboardModal]);

  const load = useCallback(async (silent = false) => {
    if (!silent) setStatus('loading');
    setError(null);
    try {
      await supabaseDataService.loadPatientData();
      const now = new Date();
      const upcoming = supabaseDataService.getUpcomingConsultations() as Entry[];
      const past = supabaseDataService.getPastConsultations() as Entry[];
      setToday(
        [...upcoming, ...past]
          .filter((x) => isToday(x.encounter, now))
          .sort((a, b) => a.encounter.scheduledStart.localeCompare(b.encounter.scheduledStart)),
      );
      setRecent(past.filter((x) => !isToday(x.encounter, now)).slice(0, 6));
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

  const next = today.find((x) => !x.encounter.actualEnd);
  const rest = today.filter((x) => x !== next);
  const critical = allAlerts.some((a) => severityTone(a.severity, a.likelihood) === 'critical');
  const isDemoPatient = next?.patient.id === demo.demoCase.patient.id;

  const needs = [...today, ...recent].flatMap((entry) => {
    const { patient, encounter } = entry;
    const items = [];
    if (encounter.extra_data?.unsigned) {
      items.push({ key: `sign-${encounter.id}`, icon: PencilLine, tone: 'flag', title: 'Sign note', entry, onClick: undefined as undefined | (() => void) });
    }
    if (encounter.extra_data?.priorAuth) {
      items.push({
        key: `auth-${encounter.id}`, icon: ClipboardText, tone: 'flag', entry,
        title: `Prior authorization: ${String(encounter.extra_data.priorAuth).toLowerCase()}`,
        onClick: () => setForm({ type: 'priorAuth', patientId: patient.id, encounterId: encounter.id }),
      });
    }
    return items;
  });
  // Critical results in other patients of the day; the next patient's are on their card.
  const results = today
    .filter((x) => x.patient.id !== next?.patient.id)
    .flatMap((entry) =>
      (entry.patient.alerts ?? [])
        .filter((a) => severityTone(a.severity, a.likelihood) === 'critical')
        .map((a) => ({ key: a.id, icon: Warning, tone: 'critical', title: a.title ?? a.msg ?? 'Critical result', entry, onClick: undefined as undefined | (() => void) })),
    );
  const needsYou = [...results, ...needs];

  return (
    <ContentSurface>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h1 className="title-display text-[2.25rem] sm:text-[2.75rem]">
          Today
          <span className="ml-3 font-sans text-base tracking-normal text-muted-foreground">
            {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
          </span>
        </h1>
        <div className="flex items-start gap-2 sm:gap-4">
          <Action icon={Stethoscope} label="New visit" onClick={() => setShowNewConsultModal(true)} />
          <Action icon={ClipboardText} label="Prior auth" onClick={() => setForm({ type: 'priorAuth' })} />
          <Action icon={PaperPlaneTilt} label="Referral" onClick={() => setForm({ type: 'referral' })} />
          <NotificationBell count={allAlerts.length} critical={critical} onClick={() => setIsAlertPanelOpen(true)} />
        </div>
      </header>

      {status === 'loading' ? <LoadingState /> : null}
      {status === 'error' ? <ErrorState message={error} onRetry={() => load()} /> : null}

      {status === 'ready' ? (
        <div className="space-y-4">
          {next ? (
            <NextCard
              entry={next}
              onStart={() => (isDemoPatient ? demo.startDemo() : router.push(`${chartLink(next)}&autoStart=true`))}
            />
          ) : (
            <section className="flex items-center gap-3 rounded-[var(--radius-lg)] bg-card p-6 shadow-card">
              <CheckCircle size={24} weight="fill" className="text-ok" aria-hidden />
              <p className="font-display text-2xl font-light text-ink">No more visits today</p>
            </section>
          )}

          <div className={cn('grid grid-cols-1 gap-4', needsYou.length && rest.length && 'lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]')}>
            {rest.length ? (
              <section aria-label="Later today" className="self-start rounded-[var(--radius-lg)] bg-card p-3 shadow-card">
                <h2 className="px-2 pb-1 pt-2 text-[1.05rem] font-semibold text-ink">Schedule</h2>
                <ol>
                  {rest.map((entry) => {
                    const done = !!entry.encounter.actualEnd;
                    const alert = entry.patient.alerts?.[0];
                    return (
                      <li key={entry.encounter.id}>
                        <Link href={chartLink(entry)} className="flex min-h-[3.5rem] items-center gap-3 rounded-xl px-2 py-2 hover:bg-well focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/35">
                          <span className={cn('w-12 shrink-0 text-[0.9375rem] font-semibold tabular-nums', done ? 'text-muted-foreground' : 'text-ink')}>
                            {formatTime(entry.encounter.scheduledStart)}
                          </span>
                          <PatientAvatar patient={entry.patient} size={36} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[0.9375rem] font-medium text-ink">{patientName(entry.patient)}</span>
                            <span className="block truncate text-[0.8125rem] text-muted-foreground">{encounterReason(entry.encounter)}</span>
                          </span>
                          {alert ? (
                            <span title={alert.title ?? alert.msg}>
                              <AlertKindIcon kind={alert.kind} tone={severityTone(alert.severity, alert.likelihood)} size="sm" />
                            </span>
                          ) : null}
                          {done ? <CheckCircle size={18} className="shrink-0 text-ok" aria-label="Seen" /> : <CaretRight size={14} className="shrink-0 text-muted-foreground" aria-hidden />}
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ) : null}

            {needsYou.length ? (
              <section aria-label="Needs you" className="self-start rounded-[var(--radius-lg)] bg-card p-3 shadow-card">
                <h2 className="px-2 pb-1 pt-2 text-[1.05rem] font-semibold text-ink">Needs you</h2>
                <ul>
                  {needsYou.map(({ key, icon: Icon, tone, title, entry, onClick }) => {
                    const row = (
                      <>
                        <span className={cn('inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full', tone === 'critical' ? 'bg-critical-soft text-critical' : 'bg-flag-soft text-flag')}>
                          <Icon size={18} weight="bold" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[0.9375rem] font-medium leading-snug text-ink">{title}</span>
                          <span className="block truncate text-[0.8125rem] text-muted-foreground">{patientName(entry.patient)}</span>
                        </span>
                        <CaretRight size={14} className="shrink-0 text-muted-foreground" aria-hidden />
                      </>
                    );
                    const style = 'flex min-h-[3.5rem] w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-well focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/35';
                    return (
                      <li key={key}>
                        {onClick ? (
                          <button type="button" onClick={onClick} className={style}>{row}</button>
                        ) : (
                          <Link href={chartLink(entry)} className={style}>{row}</Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}
          </div>

          {recent.length ? (
            <Fold title="Recent visits" icon={ClockCountdown} className="border-t-0 px-2">
              <ul>
                {recent.map((entry) => (
                  <li key={entry.encounter.id}>
                    <Link href={chartLink(entry)} className="flex min-h-[3rem] items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/35">
                      <span className="w-24 shrink-0 text-[0.8125rem] tabular-nums text-muted-foreground">{formatDate(encounterWhen(entry.encounter))}</span>
                      <span className="min-w-0 flex-1 truncate text-[0.9375rem] text-ink">
                        <span className="font-medium">{patientName(entry.patient)}</span>
                        <span className="text-muted-foreground"> · {encounterReason(entry.encounter)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Fold>
          ) : null}
        </div>
      ) : null}

      <AlertSidePanel isOpen={isAlertPanelOpen} onClose={() => setIsAlertPanelOpen(false)} alerts={allAlerts} onAlertClick={onAlertClick} />
      <NewConsultationModal
        open={showNewConsultModal}
        onOpenChange={setShowNewConsultModal}
        draggable={false}
        allowDragging={false}
        draggableConfig={{ id: 'new-consultation-dashboard', title: 'Start New Consultation', persistent: false }}
      />
      {(['priorAuth', 'referral'] as const).map((type) => (
        <FormCreationModal
          key={type}
          open={form?.type === type}
          onOpenChange={(open) => { if (!open) setForm(null); }}
          formType={type}
          patientId={form?.patientId}
          encounterId={form?.encounterId}
        />
      ))}
    </ContentSurface>
  );
}

/** Up to three things worth knowing before walking in, each an icon and a few words. */
function factsFor(patient: Patient) {
  const meds = patient.medications ?? [];
  const facts = [
    ...meds.filter((m) => m.risk && !m.isNew).map((m) => ({ icon: Pill, text: m.name })),
    ...meds.filter((m) => m.isNew).map((m) => ({ icon: Sparkle, text: `New ${m.name.toLowerCase()}` })),
    // The interaction is already told by the medicines above.
    ...(patient.alerts ?? []).filter((a) => a.kind !== 'interaction' && a.title).map((a) => ({ icon: a.kind === 'overdue' ? ClockCountdown : Warning, text: a.title! })),
    ...(patient.allergies ?? []).map((a) => ({ icon: ShieldWarning, text: a })),
  ];
  return facts.slice(0, 3);
}

function NextCard({ entry, onStart }: { entry: Entry; onStart: () => void }) {
  const { patient, encounter } = entry;
  const facts = factsFor(patient);
  return (
    <section aria-label="Next patient" className="rounded-[var(--radius-lg)] bg-card p-6 shadow-card sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
        <div className="min-w-0">
          <p className="text-[0.9375rem] font-semibold text-iris">
            <span className="tabular-nums">{formatTime(encounter.scheduledStart)}</span>
            <span className="ml-2">{encounterReason(encounter)}</span>
          </p>
          <h2 className="mt-1 font-display text-[2.5rem] font-light leading-[1.1] text-ink sm:text-[3.5rem]">{patientName(patient)}</h2>
          <p className="mt-1 text-[0.9375rem] text-ink-2">{patientLine(patient)}</p>
          {facts.length ? (
            <ul className="mt-5 flex flex-wrap gap-2">
              {facts.map(({ icon: Icon, text }) => (
                <li key={text} className="inline-flex items-center gap-2 rounded-full bg-well px-3.5 py-2 text-sm font-medium text-ink">
                  <Icon size={17} className="text-flag" aria-hidden />
                  {text}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="flex items-center gap-3 max-sm:w-full max-sm:flex-col max-sm:items-stretch">
          <Link href={chartLink(entry)} className={buttonVariants({ variant: 'ghost', size: 'lg' })}>Open chart</Link>
          <Button size="lg" iconLeft={<Play weight="fill" />} onClick={onStart} className="h-14 px-8 text-base max-sm:order-first">
            Start visit
          </Button>
        </div>
      </div>
    </section>
  );
}

function Action({ icon: Icon, label, onClick }: { icon: React.ElementType; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="group flex min-w-[3.5rem] flex-col items-center gap-1 rounded-xl text-xs font-medium text-ink-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/35">
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-hairline bg-card shadow-card transition-colors group-hover:bg-well">
        <Icon size={19} aria-hidden />
      </span>
      {label}
    </button>
  );
}
