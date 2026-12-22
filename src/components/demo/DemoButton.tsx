'use client';
import { Play } from '@phosphor-icons/react';
import { useDemo } from '@/contexts/DemoContext';

/** In the header of every page, except while the demo itself is on: then its own controls are at the foot. */
export default function DemoButton() {
  const { startDemo, isDemoActive } = useDemo();
  if (isDemoActive) return null;
  return (
    <button
      type="button"
      onClick={startDemo}
      className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-iris pl-3.5 pr-4 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_hsl(var(--blue)/0.8)] transition-transform hover:-translate-y-px"
    >
      <Play size={14} weight="fill" aria-hidden />
      Demo
    </button>
  );
}
