'use client';

import { useState } from 'react';
import { SpecialtySuggestionService } from '@/services/guidelines/specialtySuggestionService';
import type { Patient } from '@/lib/types';
import type { Specialty } from '@/types/guidelines';

/** A specialty to narrow to, offered when a patient is attached by hand. */
export function useSpecialtySuggestion(selected: Specialty) {
  const [suggestion, setSuggestion] = useState<Specialty | null>(null);

  const suggestFor = async (patient: Patient | null) => {
    setSuggestion(null);
    if (!patient) return;
    try {
      const next = await SpecialtySuggestionService.suggestSpecialtyFromPatient(patient);
      if (next !== 'All' && next !== selected) setSuggestion(next);
    } catch (error) {
      console.error('Error getting specialty suggestion:', error);
    }
  };

  return { suggestion: suggestion === selected ? null : suggestion, suggestFor, dismiss: () => setSuggestion(null) };
}
