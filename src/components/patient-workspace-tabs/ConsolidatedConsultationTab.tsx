'use client';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { Patient, Encounter, EncounterDetailsWrapper } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { ArrowsOutSimple, CalendarBlank, CircleNotch, ClipboardText, Flask, Microphone, NotePencil, PaperPlaneTilt, PencilLine, Pill, Play as PlayIcon, Stethoscope, Stop as StopIcon, Trash } from '@phosphor-icons/react';
import { useDifferentialDiagnoses } from '@/hooks/useDifferentialDiagnoses';
import DifferentialDiagnosesList from '@/components/diagnosis/DifferentialDiagnosesList';
import { 
  EditableTextField, 
  EditableDateTimeField, 
  EditableTable, 
  SOAPNoteEditor, 
  TranscriptEditorModal 
} from '@/components/ui/editable';
import { RichTreatmentEditor } from '@/components/ui/rich-treatment-editor';
import { useRichContentEditor } from '@/hooks/useRichContentEditor';
import Fold from './Fold';
import PriorAuthorizationForm from '@/components/forms/PriorAuthorizationForm';
import ReferralForm from '@/components/forms/ReferralForm';
import { useEditableEncounterFields } from '@/hooks/useEditableEncounterFields';
import { useUnsavedChangesWarning } from '@/hooks/useUnsavedChangesWarning';
import { toast } from '@/hooks/use-toast';

import { supabaseDataService } from '@/lib/supabaseDataService';
import { RichTextEditor, type RichTextEditorRef } from '@/components/ui/rich-text-editor';
import { AudioWaveform } from '@/components/ui/AudioWaveform';
import { openDeepgramSocket, TranscriptionUnavailableError } from '@/lib/deepgram';
import TranscriptView from '@/components/transcript/TranscriptView';
import TranscriptModeToggle from '@/components/transcript/TranscriptModeToggle';

interface ConsolidatedConsultationTabProps {
  patient: Patient | null;
  selectedEncounter: Encounter | null;
  allEncounters: EncounterDetailsWrapper[] | null;
  onDeleteEncounter: (encounterId: string) => void;
  autoStartTranscription?: boolean;
}

export default function ConsolidatedConsultationTab({ 
  patient, 
  selectedEncounter, 
  allEncounters, 
  onDeleteEncounter,
  autoStartTranscription = false
}: ConsolidatedConsultationTabProps) {
  const [showTranscriptModal, setShowTranscriptModal] = useState(false);

  // Initialize editable fields hook
  const { updateField, updateFields, isSaving } = useEditableEncounterFields({
    patientId: patient?.id || '',
    encounterId: selectedEncounter?.id || '',
    onSuccess: (updatedEncounter) => {
      toast({
        title: "Success",
        description: "Field updated successfully",
      });
      // Force a re-render by updating the page timestamp
      window.dispatchEvent(new CustomEvent('encounter-field-updated', { 
        detail: { 
          patientId: patient?.id, 
          encounterId: selectedEncounter?.id,
          updatedEncounter 
        } 
      }));
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: `Failed to update field: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  // Set up unsaved changes warning
  useUnsavedChangesWarning({ when: isSaving });

  // Rich content hooks for diagnosis and treatment
  const diagnosisRichContent = useRichContentEditor({
    encounterId: selectedEncounter?.id || '',
    contentType: 'diagnosis',
    onError: (error) => {
      console.error('Diagnosis rich content error:', error);
      toast({ 
        title: "Error loading diagnosis", 
        description: error.message, 
        variant: "destructive" 
      });
    }
  });

  const treatmentRichContent = useRichContentEditor({
    encounterId: selectedEncounter?.id || '',
    contentType: 'treatments',
    onError: (error) => {
      console.error('Treatment rich content error:', error);
      toast({ 
        title: "Error loading treatment", 
        description: error.message, 
        variant: "destructive" 
      });
    }
  });

  // Transcription state and functionality
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [transcriptText, setTranscriptText] = useState('');
  const [transcriptMode, setTranscriptMode] = useState<'conversation' | 'edit'>('conversation');
  const [lastSavedTranscript, setLastSavedTranscript] = useState('');
  
  // Refs for transcription functionality
  const socketRef = useRef<WebSocket | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const originalStreamRef = useRef<MediaStream | null>(null);
  const autoStartSessionRef = useRef(false);
  const richTextEditorRef = useRef<RichTextEditorRef>(null);

  // Call hooks before any early returns to follow Rules of Hooks
  // Fixed: Use the database encounter ID (UUID) for differential diagnoses
  const {
    differentialDiagnoses,
    isLoading: isLoadingDifferentials,
    error: differentialDiagnosesError,
    addDifferentialDiagnosis,
    updateDifferentialDiagnosis,
    deleteDifferentialDiagnosis,
  } = useDifferentialDiagnoses({
    patientId: patient?.id || '',
    encounterId: selectedEncounter?.id || '', // Use the UUID, not encounterIdentifier
    autoLoad: true,
  });

  // Load existing transcript text from the encounter
  useEffect(() => {
    if (selectedEncounter?.transcript) {
      setTranscriptText(selectedEncounter.transcript);
      setLastSavedTranscript(selectedEncounter.transcript);
    } else {
      setTranscriptText('');
      setLastSavedTranscript('');
    }
  }, [selectedEncounter?.id, selectedEncounter?.transcript]);

  // Clean up audio resources
  const cleanupAllAudioResources = useCallback(() => {
    console.log('[ConsolidatedConsultationTab] Cleaning up audio resources');
    
    // Close WebSocket
    if (socketRef.current) {
      socketRef.current.close();
      socketRef.current = null;
    }
    
    // Stop MediaRecorder
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current = null;
    }
    
    // Stop all audio tracks from original stream
    if (originalStreamRef.current) {
      originalStreamRef.current.getTracks().forEach(track => track.stop());
      originalStreamRef.current = null;
    }
    
    // Clear audio stream ref
    audioStreamRef.current = null;
    
    // Reset states
    setIsTranscribing(false);
    setIsPaused(false);
  }, []);

  // Start transcription functionality
  const startTranscription = useCallback(async () => {
    console.log('[ConsolidatedConsultationTab] Starting transcription');
    
    if (isTranscribing) {
      console.log('[ConsolidatedConsultationTab] Already transcribing, ignoring start request');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      originalStreamRef.current = stream;
      audioStreamRef.current = stream;
      mediaRecorderRef.current = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      
      // Enhanced Deepgram WebSocket URL with better silence handling and speech detection
      const wsUrl = 'wss://api.deepgram.com/v1/listen?' + new URLSearchParams({
        model: 'nova-3-medical',
        punctuate: 'true',
        interim_results: 'true',
        smart_format: 'true',
        diarize: 'true',
        utterance_end_ms: '3000',
        endpointing: 'false',
        vad_events: 'true'
      }).toString();
      
      const ws = await openDeepgramSocket(wsUrl);
      socketRef.current = ws;

      // KeepAlive mechanism to prevent connection timeouts during silence
      let keepAliveInterval: NodeJS.Timeout | null = null;

      ws.onopen = () => {
        console.log('[ConsolidatedConsultationTab] WebSocket opened successfully');
        
        // Start KeepAlive messages every 5 seconds to prevent 10-second timeout
        keepAliveInterval = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "KeepAlive" }));
            console.log('[ConsolidatedConsultationTab] Sent KeepAlive message');
          }
        }, 5000);

        mediaRecorderRef.current?.addEventListener('dataavailable', event => {
          if (event.data.size > 0 && ws.readyState === WebSocket.OPEN) ws.send(event.data);
        });
        mediaRecorderRef.current?.start(250);
        setIsTranscribing(true);
        setIsPaused(false);
        console.log('[ConsolidatedConsultationTab] Transcription started');
      };

      ws.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);
          
          // Handle UtteranceEnd events
          if (data.type === 'UtteranceEnd') {
            console.log('[ConsolidatedConsultationTab] Received UtteranceEnd event', data);
            return;
          }

          // Handle speech events
          if (data.type === 'SpeechStarted') {
            console.log('[ConsolidatedConsultationTab] Speech detected');
            return;
          }

          // Handle transcription results
          if (data && data.channel && data.is_final && data.channel.alternatives[0]?.transcript) {
            const chunk = data.channel.alternatives[0].transcript.trim();
            if (chunk) {
              const speaker = data.channel.alternatives[0]?.words?.[0]?.speaker ?? null;
              
              setTranscriptText(prevText => {
                let textToAdd = chunk;
                
                // Add speaker label if available and appropriate
                if (speaker !== null && speaker !== undefined) {
                  const lines = prevText.split('\n');
                  const lastLine = lines[lines.length - 1] || '';
                  
                  // Add speaker label if starting fresh or speaker changed
                  if (!lastLine.includes('Speaker ') || !lastLine.startsWith(`Speaker ${speaker}:`)) {
                    textToAdd = (prevText ? '\n' : '') + `Speaker ${speaker}: ` + chunk;
                  } else {
                    textToAdd = ' ' + chunk;
                  }
                } else {
                  // No speaker info, just add appropriate spacing
                  textToAdd = (prevText ? ' ' : '') + chunk;
                }
                
                const updatedText = prevText + textToAdd;
                
                // Auto-scroll to bottom after content update
                setTimeout(() => {
                  if (richTextEditorRef.current?.editor) {
                    richTextEditorRef.current.editor.commands.focus('end');
                  }
                }, 100);
                
                return updatedText;
              });
            }
          }
        } catch (error) {
          console.warn('[ConsolidatedConsultationTab] Error processing WebSocket message:', error);
        }
      };

      ws.onclose = (event) => {
        console.log('[ConsolidatedConsultationTab] WebSocket closed:', event.code, event.reason);
        
        // Clear KeepAlive interval
        if (keepAliveInterval) {
          clearInterval(keepAliveInterval);
          keepAliveInterval = null;
        }

        // Only attempt reconnection if the transcription is still supposed to be active
        if (isTranscribing && !isPaused && event.code !== 1000 && event.code !== 1001) {
          console.log('[ConsolidatedConsultationTab] Connection lost unexpectedly, attempting reconnection...');
          
          setTimeout(() => {
            if (isTranscribing && !isPaused) {
              console.log('[ConsolidatedConsultationTab] Attempting automatic reconnection...');
              startTranscription();
            }
          }, 2000);
        } else {
          cleanupAllAudioResources();
        }
      };
      
      ws.onerror = (error) => {
        console.error('[ConsolidatedConsultationTab] WebSocket error:', error);
        
        if (keepAliveInterval) {
          clearInterval(keepAliveInterval);
          keepAliveInterval = null;
        }

        toast({ title: "Error", description: "Transcription service error.", variant: "destructive" });
        cleanupAllAudioResources();
      };
    } catch (err) {
      cleanupAllAudioResources();
      if (err instanceof TranscriptionUnavailableError) {
        toast({ title: "Error", description: err.message, variant: "destructive" });
      } else {
        toast({ title: "Microphone Error", description: "Could not access microphone.", variant: "destructive" });
      }
    }
  }, [isTranscribing, isPaused, cleanupAllAudioResources]);

  // Pause transcription
  const pauseTranscription = useCallback(() => {
    console.log('[ConsolidatedConsultationTab] Pausing transcription');
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.pause();
      setIsPaused(true);
    }
  }, []);

  // Resume transcription
  const resumeTranscription = useCallback(() => {
    console.log('[ConsolidatedConsultationTab] Resuming transcription');
    if (mediaRecorderRef.current?.state === 'paused') {
      mediaRecorderRef.current.resume();
      setIsPaused(false);
      setIsTranscribing(true);
    }
  }, []);

  // Stop transcription and save
  const stopTranscriptionAndSave = useCallback(async () => {
    console.log('[ConsolidatedConsultationTab] Stopping transcription and saving');
    cleanupAllAudioResources();
    
    // Save transcript to database
    if (transcriptText !== lastSavedTranscript) {
      try {
        await updateField('transcript', transcriptText);
        setLastSavedTranscript(transcriptText);
        toast({ title: "Success", description: "Transcript saved successfully", variant: "default" });
      } catch (error) {
        console.error('Error saving transcript:', error);
        toast({ title: "Error", description: "Failed to save transcript", variant: "destructive" });
      }
    }
  }, [transcriptText, lastSavedTranscript, updateField, cleanupAllAudioResources]);

  // Auto-start transcription effect
  useEffect(() => {
    if (autoStartTranscription && selectedEncounter && !isTranscribing && !autoStartSessionRef.current) {
      console.log('[ConsolidatedConsultationTab] Auto-starting transcription for encounter:', selectedEncounter.id);
      autoStartSessionRef.current = true;
      
      const timer = setTimeout(() => {
        startTranscription();
      }, 1000);
      
      return () => clearTimeout(timer);
    }
  }, [autoStartTranscription, selectedEncounter, isTranscribing, startTranscription]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupAllAudioResources();
    };
  }, [cleanupAllAudioResources]);

  if (!patient || !selectedEncounter) return null;

  const encounterDetails = allEncounters?.find(ew => ew.encounter.id === selectedEncounter.id);
  const { diagnoses = [], labResults = [] } = encounterDetails || {};
  const treatments = selectedEncounter.treatments || [];
  const unsigned = !!selectedEncounter.extra_data?.unsigned;
  const count = (n: number, one: string, many = `${one}s`) => (n ? `${n} ${n === 1 ? one : many}` : 'None');

  return (
    <div>
      {unsigned ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-flag-soft px-4 py-2.5">
          <span className="flex items-center gap-2 text-sm font-medium text-flag">
            <PencilLine size={17} aria-hidden /> Note not signed
          </span>
          <Button size="sm" onClick={() => supabaseDataService.signNote(patient.id, selectedEncounter.id)}>
            Sign note
          </Button>
        </div>
      ) : null}

      <Fold title="Note" icon={NotePencil} defaultOpen hint={selectedEncounter.soapNote ? null : 'Empty'}>
        <SOAPNoteEditor
          soapNote={selectedEncounter.soapNote || ''}
          onSave={(value) => updateField('soapNote', value)}
        />
      </Fold>

      <Fold title="Diagnoses" icon={Stethoscope} hint={diagnoses.map((d) => d.description).join(', ') || 'None'}>
        {diagnosisRichContent.content ? (
          <RichTreatmentEditor
            content={diagnosisRichContent.content}
            onSave={diagnosisRichContent.saveContent}
            isDemo={false}
            label="Clinical Diagnosis"
          />
        ) : diagnosisRichContent.isLoading ? (
          <Loading what="diagnosis" />
        ) : (
          <ul className="space-y-2">
            {diagnoses.map((dx, index) => (
              <li key={`${index}-${dx.code}`} className="flex items-baseline justify-between gap-3 text-[0.9375rem] text-ink">
                {dx.description || 'No description'}
                {dx.code ? <span className="data-mono shrink-0 text-xs text-muted-foreground">{dx.code}</span> : null}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-5">
          {differentialDiagnosesError ? (
            <p className="mb-3 rounded-md bg-critical-soft p-3 text-sm text-critical">
              Could not load differential diagnoses: {differentialDiagnosesError}
            </p>
          ) : null}
          <DifferentialDiagnosesList
            diagnoses={differentialDiagnoses || []}
            isLoading={isLoadingDifferentials}
            isEditable={true}
            onAddDiagnosis={addDifferentialDiagnosis}
            onSaveDiagnosis={(diagnosis, index) => updateDifferentialDiagnosis(index, diagnosis)}
            onDeleteDiagnosis={deleteDifferentialDiagnosis}
            className="w-full"
          />
        </div>
      </Fold>

      <Fold title="Treatments" icon={Pill} hint={count(treatments.length, 'treatment')}>
        {treatmentRichContent.content ? (
          <RichTreatmentEditor
            content={treatmentRichContent.content}
            onSave={treatmentRichContent.saveContent}
            isDemo={false}
            label="Treatment Plans"
          />
        ) : treatmentRichContent.isLoading ? (
          <Loading what="treatment plan" />
        ) : (
          <EditableTable
            label=""
            className="border-0 bg-transparent shadow-none [&>div]:px-0 [&>div]:pt-0"
            treatments={treatments}
            onSave={(value) => updateField('treatments', value)}
          />
        )}
      </Fold>

      <Fold title="Labs" icon={Flask} hint={count(labResults.length, 'result')}>
        {labResults.length ? (
          <ul className="divide-y divide-hairline">
            {labResults.map((lab, i) => (
              <li key={`${lab.name}-${i}`} className="flex flex-wrap items-baseline gap-x-3 py-2 text-[0.9375rem]">
                <span className="min-w-0 flex-1 text-ink">{lab.name}</span>
                <span className="font-semibold tabular-nums text-ink">{lab.value} {lab.units}</span>
                {lab.referenceRange ? <span className="text-[0.8125rem] text-muted-foreground">{lab.referenceRange}</span> : null}
                {lab.flag ? <span className="rounded-full bg-critical-soft px-2 py-0.5 text-xs font-medium text-critical">{lab.flag === 'H' ? 'High' : lab.flag === 'L' ? 'Low' : lab.flag}</span> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No results from this visit</p>
        )}
      </Fold>

      {/* A conversation to read, or text to edit */}
      <Fold
        title="Transcript"
        icon={Microphone}
        hint={isTranscribing ? 'Recording' : transcriptText ? null : 'Empty'}
        forceOpen={isTranscribing || autoStartTranscription}
      >
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Button
            variant={isTranscribing ? "destructive" : "secondary"}
            size="sm"
            onClick={isTranscribing ? stopTranscriptionAndSave : startTranscription}
            disabled={isPaused}
            iconLeft={isTranscribing ? <StopIcon /> : <PlayIcon />}
          >
            {isTranscribing ? 'Stop and save' : 'Record'}
          </Button>
          {!isTranscribing && transcriptText ? (
            <>
              <TranscriptModeToggle mode={transcriptMode} onChange={setTranscriptMode} />
              <Button variant="ghost" size="icon" onClick={() => setShowTranscriptModal(true)} aria-label="Full transcript" title="Full transcript">
                <ArrowsOutSimple />
              </Button>
            </>
          ) : null}
        </div>
        <div className="relative">
          {isTranscribing || (transcriptMode === 'conversation' && transcriptText) ? (
            <TranscriptView
              className="max-h-[32rem]"
              transcript={transcriptText}
              live={isTranscribing}
              followNewest={isTranscribing}
              terms={[
                ...diagnoses.map((d) => d.description || ''),
                ...(treatments as any[]).map((t) => t?.treatment_name || t?.drug || ''),
              ]}
            />
          ) : (
            <RichTextEditor
              ref={richTextEditorRef}
              content={transcriptText}
              onContentChange={(content) => setTranscriptText(content)}
              placeholder="Record, or type here"
              disabled={isTranscribing}
              showToolbar={!isTranscribing}
              minHeight="140px"
            />
          )}
          {isTranscribing ? (
            <div className="mt-3 flex justify-center">
              <AudioWaveform
                isRecording={isTranscribing}
                isPaused={isPaused}
                mediaStream={audioStreamRef.current}
                onPause={pauseTranscription}
                onResume={resumeTranscription}
                onStop={stopTranscriptionAndSave}
              />
            </div>
          ) : null}
        </div>
      </Fold>

      <Fold title="Prior authorization" icon={ClipboardText}>
        <PriorAuthorizationForm
          patient={patient}
          encounter={selectedEncounter}
          diagnoses={diagnoses}
          onSave={async (formData) => {
            try {
              const response = await fetch('/api/forms/prior-auth', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'save', formData })
              });
              
              if (!response.ok) throw new Error('Failed to save form');
              
              const result = await response.json();
              if (!result.success) throw new Error(result.message || 'Save failed');
              
              // Update the encounter with relevant form data
              await updateField('priorAuthJustification', formData.clinicalJustification);
              
            } catch (error) {
              console.error('Error saving prior auth form:', error);
              throw error;
            }
          }}
          onGeneratePDF={async (formData) => {
            try {
              const response = await fetch('/api/forms/prior-auth', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'generate-pdf', formData })
              });
              
              if (!response.ok) throw new Error('Failed to generate PDF');
              
              const result = await response.json();
              if (!result.success) throw new Error(result.message || 'PDF generation failed');
              
              // Download the PDF data
              if (result.pdfData) {
                const binaryString = atob(result.pdfData);
                const bytes = new Uint8Array(binaryString.length);
                for (let i = 0; i < binaryString.length; i++) {
                  bytes[i] = binaryString.charCodeAt(i);
                }
                const blob = new Blob([bytes], { type: result.mimeType || 'text/html' });
                
                // Import PDFGenerator for download function
                const { PDFGenerator } = await import('@/lib/forms/pdfGenerator');
                PDFGenerator.downloadBlob(blob, result.filename || 'prior_authorization.html');
              }
              
            } catch (error) {
              console.error('Error generating prior auth PDF:', error);
              throw error;
            }
          }}
        />
      </Fold>

      {/* Referral */}
      <Fold title="Referral" icon={PaperPlaneTilt}>
        <ReferralForm
          patient={patient}
          encounter={selectedEncounter}
          diagnoses={diagnoses}
          labResults={labResults}
          onSave={async (formData) => {
            try {
              const response = await fetch('/api/forms/referral', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'save', formData })
              });
              
              if (!response.ok) throw new Error('Failed to save form');
              
              const result = await response.json();
              if (!result.success) throw new Error(result.message || 'Save failed');
              
            } catch (error) {
              console.error('Error saving referral form:', error);
              throw error;
            }
          }}
          onGeneratePDF={async (formData) => {
            try {
              const response = await fetch('/api/forms/referral', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'generate-pdf', formData })
              });
              
              if (!response.ok) throw new Error('Failed to generate PDF');
              
              const result = await response.json();
              if (!result.success) throw new Error(result.message || 'PDF generation failed');
              
              // Download the PDF data
              if (result.pdfData) {
                const binaryString = atob(result.pdfData);
                const bytes = new Uint8Array(binaryString.length);
                for (let i = 0; i < binaryString.length; i++) {
                  bytes[i] = binaryString.charCodeAt(i);
                }
                const blob = new Blob([bytes], { type: result.mimeType || 'text/html' });
                
                // Import PDFGenerator for download function
                const { PDFGenerator } = await import('@/lib/forms/pdfGenerator');
                PDFGenerator.downloadBlob(blob, result.filename || 'referral.html');
              }
              
            } catch (error) {
              console.error('Error generating referral PDF:', error);
              throw error;
            }
          }}
        />
      </Fold>

      <Fold title="Visit details" icon={CalendarBlank}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Field label="Reason">
            <EditableTextField
              value={selectedEncounter.reasonDisplayText || selectedEncounter.reasonCode || ''}
              onSave={(value) => updateField('reasonDisplayText', value)}
              placeholder="Reason for the visit"
              multiline
              displayClassName="text-sm"
            />
          </Field>
          <Field label="Insurance">
            <EditableTextField
              value={selectedEncounter.insuranceStatus || ''}
              onSave={(value) => updateField('insuranceStatus', value)}
              placeholder="Insurance status"
              displayClassName="text-sm"
            />
          </Field>
          {([
            ['Scheduled start', 'scheduledStart'],
            ['Scheduled end', 'scheduledEnd'],
            ['Actual start', 'actualStart'],
            ['Actual end', 'actualEnd'],
          ] as const).map(([label, key]) => (
            <Field key={key} label={label}>
              <EditableDateTimeField
                value={selectedEncounter[key] || ''}
                onSave={(value) => updateField(key, value)}
                displayClassName="text-sm"
              />
            </Field>
          ))}
        </dl>
        <p className="data-mono mt-4 break-all text-xs text-muted-foreground">{selectedEncounter.encounterIdentifier}</p>
        <Button
          variant="ghost"
          size="sm"
          className="mt-3 text-critical hover:bg-critical-soft hover:text-critical"
          onClick={() => onDeleteEncounter(selectedEncounter.id)}
          iconLeft={<Trash />}
        >
          Delete visit
        </Button>
      </Fold>

      {showTranscriptModal && (
        <TranscriptEditorModal
          isOpen={showTranscriptModal}
          onClose={() => setShowTranscriptModal(false)}
          transcript={selectedEncounter.transcript || ''}
          onSave={(value) => updateField('transcript', value)}
          patientName={patient.name || 'Patient'}
        />
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="mb-1 text-xs text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Loading({ what }: { what: string }) {
  return (
    <p className="flex items-center gap-2 py-3 text-sm text-muted-foreground">
      <CircleNotch className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden /> Loading {what}
    </p>
  );
}
