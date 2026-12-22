'use client';

import React, { useEffect, useState } from 'react';
import { MagnifyingGlass } from '@phosphor-icons/react';
import type { Patient } from '@/lib/types';
import { supabaseDataService } from '@/lib/supabaseDataService';
import { patientName } from '@/lib/format';
import PatientAvatar from '@/components/ui/PatientAvatar';
import { DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';

/** The menu of patients to attach, searchable by name. */
export default function PatientSelectionDropdown({ onPatientSelect }: { onPatientSelect: (patient: Patient) => void }) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [term, setTerm] = useState('');
  const focusSearch = React.useCallback((el: HTMLInputElement | null) => {
    // The menu takes focus as it opens; hand it to the search, except on
    // touch, where that would raise the keyboard over the list.
    if (el && window.matchMedia?.('(pointer: fine)').matches) window.setTimeout(() => el.focus(), 0);
  }, []);

  useEffect(() => {
    supabaseDataService.loadPatientData()
      .then(() => setPatients(supabaseDataService.getAllPatients()))
      .catch(() => setPatients([])); // the list shows its empty state
  }, []);

  const found = patients.filter((p) => `${patientName(p)} ${p.id}`.toLowerCase().includes(term.toLowerCase()));

  return (
    <DropdownMenuContent className="w-72 rounded-2xl p-1.5" align="start">
      <label className="mb-1 flex h-10 items-center gap-2 rounded-xl bg-well px-3">
        <MagnifyingGlass size={15} className="text-ink-muted" aria-hidden />
        <input
          ref={focusSearch}
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          // The menu's own type-ahead would take the keys.
          onKeyDown={(e) => { if (e.key !== 'Escape' && e.key !== 'ArrowDown') e.stopPropagation(); }}
          placeholder="Find a patient"
          aria-label="Find a patient"
          className="min-w-0 flex-1 bg-transparent text-sm outline-none"
        />
      </label>
      <div className="max-h-60 overflow-y-auto">
        {found.map((p) => (
          <DropdownMenuItem key={p.id} onSelect={() => onPatientSelect(p)} className="min-h-10 cursor-pointer gap-2.5 rounded-xl px-2 text-sm">
            <PatientAvatar patient={p} size={28} />
            <span className="truncate">{patientName(p)}</span>
          </DropdownMenuItem>
        ))}
        {found.length === 0 && <p className="px-3 py-2 text-sm text-ink-muted">No patient found</p>}
      </div>
    </DropdownMenuContent>
  );
}
