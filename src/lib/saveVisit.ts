// Writes a finished visit to the record: the transcript, the diagnosis, the
// treatment and the note, then has the visit looked over for alerts.
import { supabaseDataService } from '@/lib/supabaseDataService';
import { toPlainText } from '@/lib/transcript';
import type { Encounter, RichContent, SoapNote } from '@/lib/types';

interface Rich { content: RichContent | null; saveContent: (content: RichContent) => Promise<void> }

/** The note as the record keeps it: "S: …", "O: …", "A: …", "P: …". */
export function soapText({ note, transcript, diagnosis, treatment }: { note: SoapNote | null; transcript: string; diagnosis: string; treatment: string }): string | undefined {
  if (note) {
    const part = (s: string | undefined, instead = '') => s?.trim() || instead || 'Not recorded';
    return `S: ${part(note.subjective)}\nO: ${part(note.objective)}\nA: ${part(note.assessment, diagnosis)}\nP: ${part(note.plan, treatment)}`;
  }
  if (!transcript && !diagnosis && !treatment) return undefined;
  return `S: ${transcript || 'See transcript'}\nO: Not recorded\nA: ${diagnosis || 'See diagnosis'}\nP: ${treatment || 'See treatment plan'}`;
}

/** Saves the visit. Returns how many alerts it raised. */
export async function saveVisit({ patientId, encounter, diagnosisRich, treatmentRich, note, ...text }: {
  patientId: string; encounter: Encounter; transcript: string; diagnosis: string; treatment: string; note: SoapNote | null;
  diagnosisRich: Rich; treatmentRich: Rich;
}): Promise<number> {
  const compositeId = `${patientId}_${encounter.encounterIdentifier}`;
  const transcript = text.transcript.trim();
  const diagnosis = toPlainText(text.diagnosis).trim();
  const treatment = toPlainText(text.treatment).trim();
  const soap = soapText({ note, transcript, diagnosis, treatment });

  await Promise.all([
    transcript && supabaseDataService.updateEncounterTranscript(patientId, compositeId, transcript),
    diagnosis && supabaseDataService.savePrimaryDiagnosis(patientId, encounter.encounterIdentifier, diagnosis),
    diagnosisRich.content && diagnosisRich.saveContent(diagnosisRich.content),
    treatment && supabaseDataService.updateEncounterTreatments(patientId, compositeId, [{ drug: treatment, status: 'prescribed', rationale: "Physician's assessment during consultation." }]),
    treatmentRich.content && treatmentRich.saveContent(treatmentRich.content),
    soap && supabaseDataService.updateEncounterSOAPNote(patientId, compositeId, soap),
  ]);

  // The visit is saved by now, whatever the look over it says
  try {
    const response = await fetch('/api/alerts/post-consultation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patientId, encounterId: encounter.id, trigger: 'consultation_save' }),
    });
    return response.ok ? (await response.json()).alertCount || 0 : 0;
  } catch (error) {
    console.error('Post-consultation analysis:', error);
    return 0;
  }
}
