// Which records are the sample data laid over what is loaded (lib/demo/overlay).
// They live in memory only: nothing about them is ever written to a database.

import { DEMO_PATIENT_ID, DEMO_VISIT_ID } from '@/data/demo/case';

export const isSamplePatient = (patientId?: string | null): boolean =>
  !!patientId && (patientId === DEMO_PATIENT_ID || patientId.startsWith('sample-'));

/** Also visits created for a sample patient, whose ids start the same way. */
export const isSampleEncounter = (encounterId?: string | null): boolean =>
  !!encounterId && (encounterId === DEMO_VISIT_ID || encounterId.startsWith('sample-'));
