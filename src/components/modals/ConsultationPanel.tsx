'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Microphone, Pill, Quotes } from '@phosphor-icons/react';
import FormCreationModal from '@/components/modals/FormCreationModal';
import TranscriptModeToggle from '@/components/transcript/TranscriptModeToggle';
import { DraggableModalWrapper, WorkspaceBar, WORKSPACE } from '@/components/ui/draggable-modal-wrapper';
import LeaveVisitDialog from '@/components/visit/LeaveVisitDialog';
import LiveVisit, { type FactGroup, type VisitAlert } from '@/components/visit/LiveVisit';
import TranscriptEditor from '@/components/visit/TranscriptEditor';
import VisitHeader from '@/components/visit/VisitHeader';
import VisitReview from '@/components/visit/VisitReview';
import Waveform from '@/components/visit/Waveform';
import { useRealTimeAlerts } from '@/hooks/useRealTimeAlerts';
import { useRichContentEditor } from '@/hooks/useRichContentEditor';
import { useToast } from '@/hooks/use-toast';
import { suggestTreatments, useVisitPlan } from '@/hooks/useVisitPlan';
import { appendSpeech, useVisitRecording, type RecordingProblem } from '@/hooks/useVisitRecording';
import { clearConsultationDraft, loadConsultationDraft, saveConsultationDraft, type ConsultationDraft } from '@/lib/consultationDraftStore';
import { patientName } from '@/lib/format';
import { supabaseDataService } from '@/lib/supabaseDataService';
import { formatClock, heardInTranscript, parseTranscript, toPlainText } from '@/lib/transcript';
import { saveVisit } from '@/lib/saveVisit';
import { toVisitAlert } from '@/lib/visitAlerts';
import type { UnifiedAlert } from '@/types/alerts';
import type { ModalDragAndMinimizeConfig } from '@/types/modal';
import type { Encounter, Patient } from '@/lib/types';

// A real visit, from the first word to the saved note. It draws what the
// guided demo draws: LiveVisit while it is happening, then VisitReview. The
// recording is in useVisitRecording and what is written from it in
// useVisitPlan; here are the visit itself, its alerts, its draft, and the
// ways in and out.

interface ConsultationPanelProps {
  isOpen: boolean;
  onClose: () => void;
  patient: Patient;
  onConsultationCreated?: (newEncounter: Encounter) => void;
  /** Runs under the modal manager, so it can be minimised and restored. */
  draggable?: boolean;
  allowDragging?: boolean;
  draggableConfig?: Partial<ModalDragAndMinimizeConfig>;
  selectedEncounter?: Encounter | null;
  /** Start recording as soon as the given visit opens. */
  autoStartTranscription?: boolean;
}

/** Fewer characters than this is nothing to write a note from. */
const MIN_TRANSCRIPT = 10;
/** And fewer than this, nothing to look for alerts in. */
const MIN_FOR_ALERTS = 20;
const AUTO_START_MS = 400;
const DRAFT_MS = 500;

const PROBLEMS: Record<Exclude<RecordingProblem, null>, string> = {
  service: 'Live transcription is not available. Type or paste what was said.',
  microphone: 'The microphone could not be used. Allow it and press Record, or type what was said.',
  interrupted: 'The recording stopped. Press Record to go on, or type the rest.',
};

/** Whether the New consultation form made this visit a moment ago: it opens the chart at it, to be recorded, with nothing in it yet. */
function justMade(visit: Encounter): boolean {
  const params = new URLSearchParams(window.location.search);
  return params.get('autoStartTranscription') === 'true' && params.get('encounterId') === visit.id && !visit.transcript && !visit.soapNote;
}

export default function ConsultationPanel({
  isOpen, onClose, patient, onConsultationCreated, draggable = false, allowDragging = false, draggableConfig,
  selectedEncounter, autoStartTranscription = false,
}: ConsultationPanelProps) {
  const { toast } = useToast();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [encounter, setEncounter] = useState<Encounter | null>(null);
  const [phase, setPhase] = useState<'live' | 'review'>('live');
  const [mode, setMode] = useState<'conversation' | 'edit'>('conversation');
  const [ending, setEnding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false); // the save or discard question
  const [letter, setLetter] = useState<'referral' | 'priorAuth' | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const openRef = useRef(isOpen);
  openRef.current = isOpen;

  // ---- The transcript ------------------------------------------------------
  // Kept in a ref too: words arrive between renders, and the note is written
  // from the last of them.
  const [transcript, setTranscriptState] = useState('');
  const transcriptRef = useRef('');
  const setTranscript = useCallback((next: string | ((prev: string) => string)) => {
    transcriptRef.current = typeof next === 'function' ? next(transcriptRef.current) : next;
    setTranscriptState(transcriptRef.current);
  }, []);
  const turns = useMemo(() => parseTranscript(transcript), [transcript]);

  const recording = useVisitRecording({
    enabled: isOpen,
    onSpeech: useCallback((speaker: number | null, words: string) => setTranscript((t) => appendSpeech(t, speaker, words)), [setTranscript]),
  });
  const active = recording.status !== 'idle';
  // Nothing to record with: open the page to type on
  useEffect(() => {
    if (recording.problem && !transcriptRef.current.trim()) setMode('edit');
  }, [recording.problem]);

  // ---- What is written from it ---------------------------------------------
  const plan = useVisitPlan();
  const diagnosisRich = useRichContentEditor({
    encounterId: encounter?.id || '', contentType: 'diagnosis',
    onError: useCallback((e: Error) => toast({ title: 'The diagnosis was not saved', description: e.message, variant: 'destructive' }), [toast]),
  });
  const treatmentRich = useRichContentEditor({
    encounterId: encounter?.id || '', contentType: 'treatments',
    onError: useCallback((e: Error) => toast({ title: 'The treatment was not saved', description: e.message, variant: 'destructive' }), [toast]),
  });

  // ---- The visit itself ----------------------------------------------------
  const visitRef = useRef<Encounter | null>(null);
  const madeHere = useRef(new Set<string>()); // visits this panel created, which it may also delete
  const creating = useRef(false);
  const autoStarted = useRef<string | null>(null);
  // Each visit has its own draft; under draftId alone is which visit was open last
  const draftId = draggableConfig?.id ?? `consultation-draft-${patient.id}`;

  // ---- Alerts --------------------------------------------------------------
  const [raised, setRaised] = useState<{ alert: UnifiedAlert; turns: number }[]>([]);
  const [handled, setHandled] = useState<Record<string, boolean>>({});
  const [dismissed, setDismissed] = useState<Record<string, boolean>>({});
  const [lastPass, setLastPass] = useState(false); // the visit is over, its last words still being checked

  const alerts = useRealTimeAlerts({
    enabled: false, // the session follows the visit, below
    patientId: patient.id,
    encounterId: encounter?.id,
    onAlert: useCallback((alert: UnifiedAlert) => setRaised((prev) => (
      prev.some((p) => p.alert.id === alert.id || (p.alert.title === alert.title && p.alert.message === alert.message))
        ? prev : [...prev, { alert, turns: parseTranscript(transcriptRef.current).length }]
    )), []),
    onError: useCallback(() => toast({ title: 'Alerts are not available', description: 'The recording and the note go on without them.', variant: 'destructive' }), [toast]),
  });
  const alertsRef = useRef(alerts);
  alertsRef.current = alerts;

  const watching = isOpen && !!encounter && (lastPass || (phase === 'live' && (recording.status === 'recording' || recording.status === 'paused' || transcript.trim().length >= MIN_FOR_ALERTS)));
  const encounterId = encounter?.id;
  useEffect(() => {
    if (!watching) return;
    void alertsRef.current.startSession().then(() => alertsRef.current.updateTranscript(transcriptRef.current));
    return () => { void alertsRef.current.endSession(); };
  }, [watching, encounterId]);
  useEffect(() => {
    if (watching) alertsRef.current.updateTranscript(transcript);
  }, [watching, transcript]);

  const visitAlerts = useMemo(
    () => raised.filter((r) => !dismissed[r.alert.id]).map((r) => toVisitAlert(r.alert, turns.slice(0, r.turns))),
    [raised, dismissed, turns],
  );
  const onAlertAction = (a: VisitAlert) => {
    if (a.advice) plan.addAdvice(a.advice);
    setHandled((h) => ({ ...h, [a.id]: true }));
  };
  const onAlertDismiss = (a: VisitAlert) => {
    setDismissed((d) => ({ ...d, [a.id]: true }));
    alerts.removeAlert(a.id);
  };

  const facts = useMemo<FactGroup[]>(() => {
    const { medications, redFlags } = heardInTranscript(transcript);
    return [
      { label: 'Symptoms', icon: <Quotes />, items: redFlags },
      { label: 'Medications', icon: <Pill />, items: medications },
    ];
  }, [transcript]);

  // ---- Opening and closing -------------------------------------------------
  const { reset: resetPlan } = plan;
  const { reset: resetRecording } = recording;
  const begin = useCallback((visit: Encounter | null, draft?: ConsultationDraft) => {
    visitRef.current = visit;
    setEncounter(visit);
    setTranscript(toPlainText(draft?.transcriptText || visit?.transcript || ''));
    resetPlan(draft);
    resetRecording();
    setPhase(draft?.soapNote || draft?.diagnosisText ? 'review' : 'live');
    setMode('conversation');
    setRaised([]);
    setHandled({});
    setDismissed({});
    setLastPass(false);
    setEnding(false);
    setAsking(false);
    setLetter(null);
  }, [resetPlan, resetRecording, setTranscript]);

  useEffect(() => {
    if (!isOpen) {
      begin(null);
      autoStarted.current = null;
      return;
    }
    const current = visitRef.current;
    // The visit made here comes back as the selected one: the same visit, not a new start
    if (selectedEncounter && current?.id === selectedEncounter.id) {
      visitRef.current = selectedEncounter;
      setEncounter(selectedEncounter);
      return;
    }
    if (!selectedEncounter && current) return;
    // A draft comes back only to its own visit: what was said in one never turns up in another
    if (selectedEncounter) {
      const draft = loadConsultationDraft(`${draftId}-${selectedEncounter.id}`);
      if (draft?.isNew || justMade(selectedEncounter)) madeHere.current.add(selectedEncounter.id);
      begin(selectedEncounter, draft);
      return;
    }
    // Unless that visit is gone (it was never stored): then the draft goes on in the new one
    const last = loadConsultationDraft(draftId);
    const lost = last?.isNew && last.encounterId && !supabaseDataService.getPatientEncounters(patient.id, true).some((e) => e.id === last.encounterId);
    begin(null, lost ? loadConsultationDraft(`${draftId}-${last.encounterId}`) : undefined);
    if (lost) clearConsultationDraft(`${draftId}-${last.encounterId}`);
  }, [isOpen, selectedEncounter, draftId, patient.id, begin]);

  const finalizeAndClose = useCallback(() => {
    draftRef.current = null;
    clearConsultationDraft(draftId);
    if (visitRef.current) clearConsultationDraft(`${draftId}-${visitRef.current.id}`);
    onClose();
  }, [draftId, onClose]);

  const createEncounter = useCallback(async () => {
    if (creating.current) return;
    creating.current = true;
    try {
      const created = await supabaseDataService.createNewEncounter(patient.id, {});
      madeHere.current.add(created.id);
      if (!openRef.current) {
        await supabaseDataService.permanentlyDeleteEncounter(patient.id, created.id); // closed before it was made
        return;
      }
      visitRef.current = created;
      setEncounter(created);
      onConsultationCreated?.(created);
    } catch (error) {
      toast({ title: 'The visit could not be started', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
      finalizeAndClose();
    } finally {
      creating.current = false;
    }
  }, [patient.id, onConsultationCreated, toast, finalizeAndClose]);

  useEffect(() => {
    if (isOpen && mounted && !selectedEncounter && !visitRef.current) void createEncounter();
  }, [isOpen, mounted, selectedEncounter, createEncounter]);

  // A new visit records from the start, once
  const { start } = recording;
  useEffect(() => {
    if (!isOpen || !encounterId || phase !== 'live' || autoStarted.current === encounterId) return;
    if (!madeHere.current.has(encounterId) && !(autoStartTranscription && selectedEncounter)) return;
    const timer = setTimeout(() => { autoStarted.current = encounterId; start(); }, AUTO_START_MS);
    return () => clearTimeout(timer);
  }, [isOpen, encounterId, phase, autoStartTranscription, selectedEncounter, start]);

  // ---- The draft: what is not saved yet survives a reload or another page ----
  const draftRef = useRef<ConsultationDraft | null>(null);
  const hasContent = !!(transcript.trim() || plan.diagnosis.trim() || plan.treatment.trim() || plan.note);
  const storeDraft = useCallback(() => {
    const draft = draftRef.current;
    if (!draft?.encounterId) return;
    saveConsultationDraft(draftId, { encounterId: draft.encounterId, isNew: draft.isNew });
    saveConsultationDraft(`${draftId}-${draft.encounterId}`, draft);
  }, [draftId]);
  useEffect(() => {
    if (!isOpen || !encounterId) return;
    draftRef.current = {
      transcriptText: transcript, diagnosisText: plan.diagnosis, treatmentText: plan.treatment,
      soapNote: plan.note, differentialDiagnoses: plan.differentials, encounterId, isNew: madeHere.current.has(encounterId),
    };
    const timer = setTimeout(storeDraft, DRAFT_MS);
    return () => clearTimeout(timer);
  }, [isOpen, storeDraft, encounterId, transcript, plan.diagnosis, plan.treatment, plan.note, plan.differentials]);
  useEffect(() => storeDraft, [storeDraft]);

  // ---- Ending the visit, saving it, leaving it -------------------------------
  const writeNote = () => void plan.write(patient.id, encounterId, transcriptRef.current);

  const endVisit = async () => {
    setEnding(true);
    await recording.finish();
    setEnding(false);
    if (!openRef.current) return;
    setMode('conversation');
    setPhase('review');
    // The last words may hold an alert too, so they are checked before the session ends
    setLastPass(true);
    alertsRef.current.updateTranscript(transcriptRef.current);
    void alertsRef.current.forceProcess().finally(() => setLastPass(false));
    writeNote();
  };

  const recordMore = () => { setPhase('live'); recording.start(); };

  const suggestTreatment = async () => {
    try {
      await treatmentRich.saveContent(await suggestTreatments({ patient, diagnosis: toPlainText(plan.diagnosis).trim(), treatment: toPlainText(plan.treatment).trim(), transcript }));
    } catch (error) {
      console.error('Treatment plan:', error);
      toast({ title: 'No treatment plan came back', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    }
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      if (active) await recording.finish();
      if (encounter) {
        const alertCount = await saveVisit({
          patientId: patient.id, encounter, transcript: transcriptRef.current,
          diagnosis: plan.diagnosis, treatment: plan.treatment, note: plan.note, diagnosisRich, treatmentRich,
        });
        toast({ title: 'Visit saved', description: alertCount ? `${alertCount} new ${alertCount === 1 ? 'alert' : 'alerts'} from the visit` : undefined });
      }
      finalizeAndClose();
    } catch (error) {
      console.error('Failed to save the visit:', error);
      toast({ title: 'The visit was not saved', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const discard = useCallback(async () => {
    recording.stop();
    const visit = visitRef.current;
    if (visit && madeHere.current.has(visit.id)) {
      try {
        await supabaseDataService.permanentlyDeleteEncounter(patient.id, visit.id);
      } catch (error) {
        console.error('Failed to delete the visit:', error);
        toast({ title: 'The visit was not deleted', variant: 'destructive' });
      }
    }
    finalizeAndClose();
    // recording.stop is stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording.stop, patient.id, finalizeAndClose, toast]);

  const requestClose = useCallback(() => {
    if (hasContent) setAsking(true);
    else void discard();
  }, [hasContent, discard]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      // Something open over the visit has used it, or the visit is minimised
      if (event.key !== 'Escape' || event.defaultPrevented || !rootRef.current) return;
      requestClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, requestClose]);

  // ---- Drawing it ------------------------------------------------------------
  const name = patientName(patient);
  const config = useMemo<ModalDragAndMinimizeConfig>(() => ({
    ...draggableConfig,
    id: draggableConfig?.id || `consultation-panel-${patient.id}`,
    title: name,
    persistent: draggableConfig?.persistent ?? true,
    icon: draggableConfig?.icon ?? Microphone,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the manager registers again whenever the object changes
  }), [draggableConfig?.id, draggableConfig?.persistent, patient.id, name]);

  if (!mounted || !isOpen) return null;

  const header = <VisitHeader patient={patient} encounter={encounter} />;
  const body = (
    <div ref={rootRef} className="h-full">
      {phase === 'live' ? (
        <LiveVisit
          header={header}
          clock={formatClock(recording.seconds)}
          recording={recording.status === 'recording'}
          starting={recording.status === 'starting' || !encounter}
          onRecord={encounter && !active ? recording.start : undefined}
          onTogglePause={recording.togglePause}
          onFinish={() => void endVisit()}
          finishing={ending || !encounter || transcript.trim().length < MIN_TRANSCRIPT}
          notice={recording.problem ? PROBLEMS[recording.problem] : undefined}
          waveform={<Waveform stream={recording.stream} moving={recording.status === 'recording'} />}
          transcript={transcript}
          transcriptSlot={mode === 'edit' && recording.status !== 'recording' ? <TranscriptEditor value={transcript} onChange={setTranscript} autoFocus /> : undefined}
          transcriptActions={recording.status !== 'recording' ? <TranscriptModeToggle mode={mode} onChange={setMode} /> : undefined}
          emptyText="Press Record, or type what was said."
          alerts={visitAlerts}
          handled={handled}
          doneLabel="Added to plan"
          onAlertAction={onAlertAction}
          onAlertDismiss={onAlertDismiss}
          onShowTurn={() => setMode('conversation')}
          facts={facts}
        />
      ) : (
        <VisitReview
          header={header}
          status={plan.status}
          note={plan.note}
          onNoteChange={plan.setSection}
          diagnosis={plan.diagnosis}
          onDiagnosisChange={plan.setDiagnosis}
          diagnosisRich={diagnosisRich}
          treatment={plan.treatment}
          onTreatmentChange={plan.setTreatment}
          treatmentRich={treatmentRich}
          onSuggestTreatment={suggestTreatment}
          differentials={plan.differentials}
          result={plan.result}
          outdated={plan.status === 'ready' && plan.writtenFrom.trim() !== transcript.trim()}
          onWriteAgain={writeNote}
          transcript={transcript}
          onTranscriptChange={setTranscript}
          onRecordMore={recordMore}
          alerts={visitAlerts}
          handled={handled}
          onAlertAction={onAlertAction}
          onAlertDismiss={onAlertDismiss}
          onLetter={setLetter}
          onSave={() => void save()}
          saving={saving}
        />
      )}
      <LeaveVisitDialog
        open={asking}
        recording={active}
        isNew={!!encounterId && madeHere.current.has(encounterId)}
        saving={saving}
        onStay={() => setAsking(false)}
        onDiscard={() => void discard()}
        onSave={() => void save()}
      />
      <FormCreationModal open={letter !== null} onOpenChange={(open) => { if (!open) setLetter(null); }} formType={letter ?? 'referral'} patientId={patient.id} encounterId={encounterId} />
    </div>
  );

  return createPortal(
    draggable ? (
      <DraggableModalWrapper config={config} onClose={requestClose} allowDragging={allowDragging} fill heading="Visit">{body}</DraggableModalWrapper>
    ) : (
      <div role="dialog" aria-modal="true" aria-labelledby={`${config.id}-title`} className={WORKSPACE} style={{ position: 'fixed', inset: 0, zIndex: 9000 }}>
        <WorkspaceBar id={config.id} title="Visit" onClose={requestClose} />
        <div className="min-h-0 flex-1 overflow-y-auto">{body}</div>
      </div>
    ),
    document.body,
  );
}
