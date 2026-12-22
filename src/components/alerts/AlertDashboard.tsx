'use client';

// Every open alert in one list, most urgent first: what, who, when, and its action.

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Check, CheckCircle, X } from '@phosphor-icons/react';
import { AlertType, AlertSeverity, type UnifiedAlert } from '@/types/alerts';
import { UnifiedAlertsService } from '@/lib/unifiedAlertsService';
import { supabaseDataService } from '@/lib/supabaseDataService';
import { isSamplePatient } from '@/lib/demo/sample';
import AlertKindIcon from './AlertKindIcon';
import { LoadingState } from '@/components/ui/states';
import { Button, buttonVariants } from '@/components/ui/button';
import { formatDate, patientName, severityTone } from '@/lib/format';
import type { AlertKind } from '@/lib/types';
import { cn } from '@/lib/utils';

interface AlertDashboardProps {
  patientId?: string;
  consultationId?: string;
  onAlertAction?: (alertId: string, action: string, alert?: UnifiedAlert) => void;
}

type Tone = 'critical' | 'flag' | 'info';

interface Row {
  id: string;
  patientId: string;
  patient: string;
  title: string;
  detail?: string;
  tone: Tone;
  kind?: AlertKind;
  date?: string;
  /** Set when the alert is a stored one, which can be accepted. */
  stored?: UnifiedAlert;
}

const GROUPS: Array<[Tone, string]> = [['critical', 'Urgent'], ['flag', 'Soon'], ['info', 'For information']];

const KIND_LABEL: Record<AlertKind, string> = {
  interaction: 'Medication', lab: 'Lab results', overdue: 'Overdue', history: 'History', breathing: 'Breathing',
};

const KIND_OF: Partial<Record<AlertType, AlertKind>> = {
  [AlertType.DRUG_INTERACTION]: 'interaction',
  [AlertType.ABNORMAL_VITAL]: 'lab',
  [AlertType.MISSING_LAB_RESULT]: 'overdue',
  [AlertType.COMORBIDITY]: 'history',
  [AlertType.COMORBIDITY_REMINDER]: 'history',
};

const TONE_OF: Record<AlertSeverity, Tone> = {
  [AlertSeverity.CRITICAL]: 'critical', [AlertSeverity.WARNING]: 'flag', [AlertSeverity.INFO]: 'info',
};

async function loadRows(service: UnifiedAlertsService, patientId?: string, encounterId?: string): Promise<Row[]> {
  await supabaseDataService.loadPatientData();
  const patients = supabaseDataService.getAllPatients().filter((p) => !patientId || p.id === patientId);
  const names = new Map(patients.map((p) => [p.id, patientName(p)]));
  const rows: Row[] = encounterId ? [] : patients.flatMap((p) =>
    (p.alerts ?? []).map((a): Row => ({
      id: a.id,
      patientId: p.id,
      patient: patientName(p),
      title: a.title ?? a.msg ?? 'Alert',
      detail: a.title ? a.msg : undefined,
      tone: severityTone(a.severity, a.likelihood),
      kind: a.kind,
      date: a.date ?? a.createdAt,
    })),
  );

  const result = await service.getAlerts(encounterId ? { encounterId } : patientId ? { patientId } : undefined)
    .catch(() => ({ alerts: [] as UnifiedAlert[] }));
  for (const alert of result.alerts) {
    // Stored alerts about sample patients would contradict the sample record.
    if (alert.status !== 'active' || alert.isRealTime || isSamplePatient(alert.patientId)) continue;
    const patient = names.get(alert.patientId) ?? supabaseDataService.getPatient(alert.patientId)?.name;
    if (!patient) continue;
    rows.push({
      id: alert.id, patientId: alert.patientId, patient, title: alert.title, detail: alert.message,
      tone: TONE_OF[alert.severity] ?? 'info', kind: KIND_OF[alert.alertType], date: alert.createdAt, stored: alert,
    });
  }
  return rows.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}

export const AlertDashboard: React.FC<AlertDashboardProps> = ({ patientId, consultationId, onAlertAction }) => {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [kind, setKind] = useState<AlertKind | 'all'>('all');
  const [service] = useState(() => new UnifiedAlertsService());

  useEffect(() => {
    let current = true;
    loadRows(service, patientId, consultationId).then((r) => current && setRows(r)).catch(() => current && setRows([]));
    return () => { current = false; };
  }, [service, patientId, consultationId]);

  const act = useCallback((row: Row, action: 'accept' | 'dismiss') => {
    setRows((prev) => prev?.filter((r) => r.id !== row.id) ?? prev);
    if (row.stored) {
      (action === 'accept' ? service.acceptAlert(row.id) : service.dismissAlert(row.id)).catch(() => {});
    } else {
      // Taken off this page's copy of the record.
      supabaseDataService.dismissPatientAlert(row.patientId, row.id);
    }
    onAlertAction?.(row.id, action, row.stored);
  }, [service, onAlertAction]);

  if (!rows) return <LoadingState />;

  const kinds = [...new Set(rows.flatMap((r) => r.kind ?? []))];
  const shown = rows.filter((r) => kind === 'all' || r.kind === kind);

  if (!rows.length) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-[var(--radius-lg)] bg-card px-6 py-14 shadow-card">
        <CheckCircle size={32} weight="fill" className="text-ok" aria-hidden />
        <p className="font-display text-2xl font-light text-ink">Nothing needs you</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {kinds.length > 1 ? (
        <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
          {(['all', ...kinds] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
              className={cn(
                'min-h-[2.5rem] rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/35',
                kind === k ? 'bg-ink text-white' : 'bg-card text-ink-2 shadow-card hover:bg-well',
              )}
            >
              {k === 'all' ? 'All' : KIND_LABEL[k]}
            </button>
          ))}
        </div>
      ) : null}

      {GROUPS.map(([tone, label]) => {
        const group = shown.filter((r) => r.tone === tone);
        if (!group.length) return null;
        return (
          <section key={tone} aria-label={label} className="rounded-[var(--radius-lg)] bg-card p-3 shadow-card sm:p-4">
            <h2 className={cn('px-2 pb-1 pt-1 text-[0.9375rem] font-semibold', tone === 'critical' ? 'text-critical' : tone === 'flag' ? 'text-flag' : 'text-iris')}>
              {label}
            </h2>
            <ul className="divide-y divide-hairline">
              {group.map((row) => (
                <li key={row.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-2 py-3">
                  <AlertKindIcon kind={row.kind} tone={row.tone} />
                  <div className="min-w-0 flex-1 basis-[12rem]">
                    <p className="text-[0.9375rem] font-semibold leading-snug text-ink">{row.title}</p>
                    <p className="text-[0.8125rem] text-ink-2">
                      <span className="font-medium">{row.patient}</span>
                      {row.date ? <span className="text-muted-foreground"> · {formatDate(row.date)}</span> : null}
                    </p>
                    {row.detail ? <p className="mt-0.5 text-[0.8125rem] leading-snug text-muted-foreground">{row.detail}</p> : null}
                  </div>
                  <div className="ml-auto flex items-center gap-1">
                    <Link
                      href={`/patients/${row.patientId}`}
                      className={buttonVariants({ variant: 'secondary', className: 'h-10' })}
                      onClick={() => onAlertAction?.(row.id, 'accept', row.stored)}
                    >
                      Open chart
                    </Link>
                    {row.stored ? (
                      <Button variant="ghost" size="icon" className="h-10 w-10" onClick={() => act(row, 'accept')} aria-label="Accept" title="Accept">
                        <Check size={18} />
                      </Button>
                    ) : null}
                    <Button variant="ghost" size="icon" className="h-10 w-10" onClick={() => act(row, 'dismiss')} aria-label={`Dismiss ${row.title}`} title="Dismiss">
                      <X size={18} />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
};

export default AlertDashboard;
