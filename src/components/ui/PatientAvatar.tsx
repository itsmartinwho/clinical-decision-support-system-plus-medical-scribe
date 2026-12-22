import * as React from 'react';
import type { Patient } from '@/lib/types';
import { initials, patientName } from '@/lib/format';
import { cn } from '@/lib/utils';

// Initials on a soft tint chosen from the name, never a photo: the records are
// synthetic, and a stock face would pretend otherwise.
const TINTS = [
  'bg-[hsl(158_38%_88%)] text-[hsl(161_54%_22%)]',
  'bg-[hsl(200_30%_89%)] text-[hsl(205_40%_28%)]',
  'bg-[hsl(38_60%_89%)] text-[hsl(34_70%_26%)]',
  'bg-[hsl(12_50%_91%)] text-[hsl(10_50%_34%)]',
  'bg-[hsl(90_25%_87%)] text-[hsl(95_35%_24%)]',
];

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export default function PatientAvatar({ patient, size = 32, className }: { patient?: Partial<Patient> | null; size?: number; className?: string }) {
  const tint = TINTS[hash(patientName(patient)) % TINTS.length];
  return (
    <span
      aria-hidden
      className={cn('inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold tracking-wide', tint, className)}
      style={{ width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.34)) }}
    >
      {initials(patient)}
    </span>
  );
}
