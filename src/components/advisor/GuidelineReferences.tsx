'use client';

import React from 'react';
import { ArrowSquareOut, Medal, Shield, Dna, Pill } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';
import type { GuidelineReference } from './chat-types';

const SOURCES = {
  USPSTF: { name: 'USPSTF', icon: Medal },
  NICE: { name: 'NICE', icon: Shield },
  NCI_PDQ: { name: 'NCI', icon: Dna },
  RxNorm: { name: 'RxNorm', icon: Pill },
};

/** The guidelines an answer cites; each opens in the guideline window. */
export default function GuidelineReferences({ references, className, onReferenceClick }: {
  references: GuidelineReference[];
  className?: string;
  onReferenceClick?: (reference: GuidelineReference) => void;
}) {
  if (!references?.length) return null;

  const open = (reference: GuidelineReference) => {
    if (onReferenceClick) onReferenceClick(reference);
    else if (reference.url) window.open(reference.url, '_blank', 'noopener,noreferrer');
  };

  return (
    <ul aria-label="Guidelines cited" className={cn('divide-y divide-hairline rounded-[var(--radius-lg)] bg-card px-4 shadow-card', className)}>
      {references.map((reference) => {
        const { name, icon: Icon } = SOURCES[reference.source];
        return (
          <li key={reference.id}>
            <button type="button" onClick={() => open(reference)} title={reference.summary} className="group flex min-h-12 w-full items-center gap-3 py-2 text-left">
              <Icon size={18} className="shrink-0 text-iris" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-ink group-hover:underline">{reference.title}</span>
                <span className="block text-xs text-ink-muted">{[name, reference.grade && `Grade ${reference.grade}`, reference.specialty].filter(Boolean).join(' · ')}</span>
              </span>
              <ArrowSquareOut size={15} className="shrink-0 text-ink-muted" aria-hidden />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
