import { useCallback, useEffect, useRef, useState } from 'react';
import { toPlainText } from '@/lib/transcript';
import { ageFrom } from '@/lib/format';
import type { ConsultationDraft } from '@/lib/consultationDraftStore';
import type { DiagnosticResult, DifferentialDiagnosis, Patient, RichContent, SoapNote } from '@/lib/types';

// What the visit leaves behind: the note, the diagnosis with what else it
// might be, and the treatment. Written by the clinical engine from the
// transcript, then the clinician's to change.

const SYNC_MS = 500;
const EMPTY_NOTE: SoapNote = { subjective: '', objective: '', assessment: '', plan: '' };

export type PlanStatus = 'none' | 'writing' | 'ready' | 'failed';

const post = (url: string, body: unknown) =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

const withLines = (text: string, lines: string[]) => [text.trim(), ...lines.filter((l) => !text.includes(l))].filter(Boolean).join('\n');

export function useVisitPlan() {
  const [status, setStatus] = useState<PlanStatus>('none');
  const [note, setNote] = useState<SoapNote | null>(null);
  const [diagnosis, setDiagnosis] = useState('');
  const [treatment, setTreatmentText] = useState('');
  const [differentials, setDifferentials] = useState<DifferentialDiagnosis[]>([]);
  /** The engine's own answer, for its likelihood, code and reasoning. */
  const [result, setResult] = useState<DiagnosticResult | null>(null);
  /** The transcript the plan was written from. */
  const [writtenFrom, setWrittenFrom] = useState('');

  // The advice taken from alerts, so a plan written afterwards keeps it
  const adviceRef = useRef<string[]>([]);
  const syncRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runRef = useRef(0);

  // The note's plan and the treatment are one text in two places: either,
  // edited, is copied to the other once the typing rests.
  const sync = useCallback((fn: () => void) => {
    if (syncRef.current) clearTimeout(syncRef.current);
    syncRef.current = setTimeout(fn, SYNC_MS);
  }, []);
  useEffect(() => () => { if (syncRef.current) clearTimeout(syncRef.current); }, []);

  const setSection = useCallback((section: keyof SoapNote, content: string) => {
    setNote((prev) => ({ ...(prev ?? EMPTY_NOTE), [section]: content }));
    if (section === 'plan') sync(() => setTreatmentText(content));
  }, [sync]);

  const setTreatment = useCallback((content: string) => {
    setTreatmentText(content);
    sync(() => setNote((prev) => (prev ? { ...prev, plan: toPlainText(content).trim() } : prev)));
  }, [sync]);

  const addAdvice = useCallback((advice: string) => {
    adviceRef.current.push(advice);
    setTreatmentText((prev) => withLines(toPlainText(prev), [advice]));
    setNote((prev) => (prev ? { ...prev, plan: withLines(prev.plan, [advice]) } : prev));
  }, []);

  const reset = useCallback((draft?: ConsultationDraft) => {
    runRef.current += 1;
    if (syncRef.current) clearTimeout(syncRef.current);
    adviceRef.current = [];
    setNote(draft?.soapNote ?? null);
    setDiagnosis(draft?.diagnosisText ?? '');
    setTreatmentText(draft?.treatmentText ?? '');
    setDifferentials(draft?.differentialDiagnoses ?? []);
    setResult(null);
    const kept = !!(draft?.soapNote || draft?.diagnosisText);
    setWrittenFrom(kept ? draft?.transcriptText ?? '' : '');
    setStatus(kept ? 'ready' : 'none');
  }, []);

  /** Writes the plan from the transcript. False when it could not be. */
  const write = useCallback(async (patientId: string, encounterId: string | undefined, transcript: string): Promise<boolean> => {
    const run = ++runRef.current;
    const stale = () => run !== runRef.current;
    setStatus('writing');
    setWrittenFrom(transcript);
    try {
      const body = { patientId, encounterId, transcript };
      // The differentials come first, so there is something to read while the rest is written
      const first = await post('/api/clinical-engine/differential-diagnoses', body);
      if (first.ok) {
        const { differentialDiagnoses } = await first.json();
        if (stale()) return true;
        setDifferentials(differentialDiagnoses || []);
      }

      const response = await post('/api/clinical-engine', body);
      if (!response.ok) throw new Error(`API Error: ${response.statusText}`);
      const { diagnosticResult, soapNote } = await response.json();
      if (stale()) return true;

      if (diagnosticResult?.differentialDiagnoses) setDifferentials(diagnosticResult.differentialDiagnoses);
      setResult(diagnosticResult ?? null);
      setDiagnosis(diagnosticResult?.diagnosisName || '');
      setTreatmentText(withLines(diagnosticResult?.recommendedTreatments?.join('\n') || '', adviceRef.current));
      if (soapNote) setNote({ ...soapNote, plan: withLines(soapNote.plan ?? '', adviceRef.current) });
      setStatus('ready');
      return true;
    } catch (error) {
      if (stale()) return true;
      console.error('The visit plan was not written:', error);
      setStatus('failed');
      return false;
    }
  }, []);

  return { status, note, diagnosis, treatment, differentials, result, writtenFrom, setSection, setDiagnosis, setTreatment, addAdvice, reset, write };
}

/** The guidelines' treatment plan for a diagnosis, as rich content. Throws when there is none. */
export async function suggestTreatments({ patient, diagnosis, treatment, transcript }: { patient: Patient; diagnosis: string; treatment: string; transcript: string }): Promise<RichContent> {
  const response = await post('/api/clinical-engine/treatments', {
    patientData: {
      patient: { firstName: patient.firstName, lastName: patient.lastName, age: ageFrom(patient.dateOfBirth) ?? undefined, gender: patient.gender || 'unknown' },
      conditions: [],
      treatments: treatment ? [treatment] : [],
    },
    diagnosis: {
      diagnosisName: diagnosis,
      confidence: 0.9,
      supportingEvidence: ['Clinical assessment completed'],
      reasoningExplanation: 'Based on consultation findings',
    },
    transcript,
  });
  if (!response.ok) throw new Error(`API Error: ${response.statusText}`);
  const result = await response.json();
  if (!result.success || !result.treatments) throw new Error(result.error || 'No treatment plan came back.');
  const { decisionTree } = result.treatments;
  return {
    content_type: 'text/markdown',
    text_content: treatmentMarkdown(result.treatments),
    rich_elements: decisionTree ? [{ id: 'decision_tree_1', type: 'decision_tree', data: decisionTree, position: 1, editable: false }] : [],
    created_at: new Date().toISOString(),
    version: '1.0',
  };
}

/**
 * The engine's plan has no type of its own, so every field is optional here.
 * A list is its own paragraph: the renderer drops a line set directly above one,
 * and with it the name of the medicine.
 */
function treatmentMarkdown(plan: any): string {
  const list = (items: string[]) => items.map((item) => `- ${item}`).join('\n');
  const parts: string[] = [];
  if (plan.treatments?.length) {
    parts.push('### Medications');
    plan.treatments.forEach((t: Record<string, string>, i: number) => {
      parts.push(`**${t.medication || `Treatment ${i + 1}`}**`, list([
        `**Dosage:** ${t.dosage || 'As prescribed'}`,
        `**Duration:** ${t.duration || 'As needed'}`,
        `**Rationale:** ${t.rationale || 'Clinical indication'}`,
        ...(t.monitoring ? [`**Monitoring:** ${t.monitoring}`] : []),
        ...(t.guidelines_reference ? [`**Guidelines:** ${t.guidelines_reference}`] : []),
      ]));
    });
  }
  if (plan.nonPharmacologicalTreatments?.length) parts.push('### Other treatment', list(plan.nonPharmacologicalTreatments));
  if (plan.followUpPlan) {
    parts.push('### Follow-up', plan.followUpPlan.timeline || 'As clinically indicated');
    if (plan.followUpPlan.parameters?.length) parts.push('**Monitor**', list(plan.followUpPlan.parameters));
  }
  return parts.join('\n\n') + '\n';
}
