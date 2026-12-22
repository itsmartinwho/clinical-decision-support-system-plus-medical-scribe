import { Bell, ClockCountdown, ClockCounterClockwise, Flask, Pill, Wind } from '@phosphor-icons/react';
import type { AlertKind } from '@/lib/types';
import { cn } from '@/lib/utils';

const ICONS: Record<AlertKind, [React.ElementType, string]> = {
  interaction: [Pill, 'Medication'],
  lab: [Flask, 'Lab result'],
  overdue: [ClockCountdown, 'Overdue'],
  history: [ClockCounterClockwise, 'History'],
  breathing: [Wind, 'Breathing'],
};

export default function AlertKindIcon({ kind, tone, size = 'md' }: {
  kind?: AlertKind; tone: 'critical' | 'flag' | 'info'; size?: 'sm' | 'md';
}) {
  const [Icon, label] = (kind && ICONS[kind]) || [Bell, 'Alert'];
  return (
    <span
      title={label}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full',
        size === 'md' ? 'h-10 w-10' : 'h-7 w-7',
        tone === 'critical' ? 'bg-critical-soft text-critical' : tone === 'flag' ? 'bg-flag-soft text-flag' : 'bg-iris-soft text-iris',
      )}
    >
      <Icon size={size === 'md' ? 20 : 15} weight="bold" aria-label={label} />
    </span>
  );
}
