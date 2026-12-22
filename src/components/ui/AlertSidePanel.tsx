'use client';
import React, { useEffect } from 'react';
import { X } from '@phosphor-icons/react';
import type { ComplexCaseAlert } from "@/lib/types";
import AlertKindIcon from '@/components/alerts/AlertKindIcon';
import { severityTone } from '@/lib/format';
import { cn } from '@/lib/utils';

interface AlertSidePanelProps {
  isOpen: boolean;
  onClose: () => void;
  alerts: Array<ComplexCaseAlert & { patientName?: string }>;
  onAlertClick: (patientId: string) => void;
}

const RANK = { critical: 0, flag: 1, info: 2 } as const;

// Alerts across patients, most urgent first, in a sheet from the right.
export default function AlertSidePanel({ isOpen, onClose, alerts, onAlertClick }: AlertSidePanelProps) {
  const sorted = [...alerts].sort((a, b) => RANK[severityTone(a.severity, a.likelihood)] - RANK[severityTone(b.severity, b.likelihood)]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  return (
    <>
      <div className={cn('fixed inset-0 z-40 bg-ink/20 transition-opacity', isOpen ? 'opacity-100' : 'pointer-events-none opacity-0')} onClick={onClose} aria-hidden />
      <aside
        role="dialog"
        aria-label="Alerts"
        className={cn(
          'glass-pane fixed inset-y-2 right-2 z-50 flex w-[min(24rem,calc(100vw-1rem))] flex-col rounded-2xl shadow-float transition-[transform,visibility] duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none',
          isOpen ? 'visible translate-x-0' : 'invisible translate-x-[110%]',
        )}
      >
        <div className="flex items-center justify-between px-5 pb-2 pt-4">
          <h3 className="text-[1.05rem] font-semibold text-ink">Alerts</h3>
          <button type="button" onClick={onClose} className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:bg-well hover:text-ink" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <ul className="flex-1 space-y-2 overflow-y-auto px-3 pb-4">
          {sorted.map((alert) => (
            <li key={alert.id}>
              <button
                type="button"
                onClick={() => { onAlertClick(alert.patientId); onClose(); }}
                className="flex w-full items-center gap-3 rounded-xl bg-card p-3 text-left shadow-card transition-colors hover:bg-well"
              >
                <AlertKindIcon kind={alert.kind} tone={severityTone(alert.severity, alert.likelihood)} />
                <span className="min-w-0">
                  <span className="block text-[0.9375rem] font-medium leading-snug text-ink">{alert.title ?? alert.msg}</span>
                  <span className="block text-[0.8125rem] text-muted-foreground">{alert.patientName}</span>
                </span>
              </button>
            </li>
          ))}
          {sorted.length === 0 ? <li className="px-2 py-6 text-center text-sm text-muted-foreground">Nothing needs you</li> : null}
        </ul>
      </aside>
    </>
  );
}
