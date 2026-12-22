'use client';

import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '@/components/ui/select';
import { ArrowLeft } from '@phosphor-icons/react';
import { supabaseDataService } from '@/lib/supabaseDataService';
import PatientPicker from '@/components/modals/PatientPicker';
import ReferralForm from '@/components/forms/ReferralForm';
import PriorAuthorizationForm from '@/components/forms/PriorAuthorizationForm';
import { encounterReason, formatDate } from '@/lib/format';
import { Patient, Encounter, Diagnosis, LabResult } from '@/lib/types';

interface FormCreationModalProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** 'referral' | 'priorAuth' */
  formType: 'referral' | 'priorAuth';
  /** If provided, skip patient selection step */
  patientId?: string;
  /** If provided (and patientId is provided), skip encounter selection step */
  encounterId?: string;
}

type Step = 'select' | 'form';

export default function FormCreationModal({
  open,
  onOpenChange,
  formType,
  patientId: preselectedPatientId,
  encounterId: preselectedEncounterId,
}: FormCreationModalProps) {
  /* -------------------- State -------------------- */
  const [step, setStep] = useState<Step>('select');
  const [allPatients, setAllPatients] = useState<Patient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [patientEncounters, setPatientEncounters] = useState<Encounter[]>([]);
  const [selectedEncounter, setSelectedEncounter] = useState<Encounter | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  /** The footer's place for the form's own download. */
  const [actionsSlot, setActionsSlot] = useState<HTMLElement | null>(null);

  /* -------------------- Effects -------------------- */
  useEffect(() => {
    if (!open) return;

    const init = async () => {
      try {
        setIsLoading(true);
        setError(null);
        // Ensure patient data loaded
        if (supabaseDataService.getAllPatients().length === 0) {
          await supabaseDataService.loadPatientData();
        }
        setAllPatients(supabaseDataService.getAllPatients());
        setIsLoading(false);

        // If props provided patientId, preselect
        if (preselectedPatientId) {
          const p = supabaseDataService.getPatient(preselectedPatientId);
          if (p) {
            setSelectedPatient(p);
            const encs = supabaseDataService.getPatientEncounters(p.id);
            setPatientEncounters(encs);
            // Preselect encounter if provided
            if (preselectedEncounterId) {
              const enc = encs.find((e) => e.id === preselectedEncounterId) || null;
              setSelectedEncounter(enc);
              setStep('form');
            } else if (encs.length === 1) {
              setSelectedEncounter(encs[0]);
              setStep('form');
            }
          }
        }
      } catch (err) {
        console.error('Error initializing form modal:', err);
        setError('The patients could not be loaded.');
        setIsLoading(false);
      }
    };

    init();
  }, [open, preselectedPatientId, preselectedEncounterId]);

  // Reset internal state when closed
  useEffect(() => {
    if (!open) {
      setStep('select');
      setSelectedPatient(null);
      setPatientEncounters([]);
      setSelectedEncounter(null);
      setError(null);
    }
  }, [open]);

  /* -------------------- Handlers -------------------- */
  const handlePatientSelect = (patient: Patient | null) => {
    setSelectedPatient(patient);
    setPatientEncounters(patient ? supabaseDataService.getPatientEncounters(patient.id) : []);
    setSelectedEncounter(null);
  };

  const handleContinueToForm = () => {
    if (selectedPatient && selectedEncounter) {
      setStep('form');
    }
  };

  const handleClose = () => {
    onOpenChange(false);
  };

  /* -------------------- Rendering Helpers -------------------- */
  const renderSelectionStep = () => {
    if (error) {
      return (
        <div role="alert" className="py-8 text-center">
          <p className="mb-4 text-critical">{error}</p>
          <Button onClick={() => window.location.reload()} variant="outline">Reload</Button>
        </div>
      );
    }
    const visits = [...patientEncounters].sort((a, b) => new Date(b.scheduledStart).getTime() - new Date(a.scheduledStart).getTime());

    return (
      <div className="space-y-5">
        <PatientPicker patients={allPatients} selected={selectedPatient} onSelect={handlePatientSelect} loading={isLoading} />
        {selectedPatient ? (
          <div>
            <label htmlFor="form-visit" className="mb-1.5 block text-sm font-medium text-ink-2">Visit</label>
            {visits.length ? (
              <Select value={selectedEncounter?.id || ''} onValueChange={(id) => setSelectedEncounter(visits.find((e) => e.id === id) || null)}>
                <SelectTrigger id="form-visit" className="h-11 w-full">
                  <SelectValue placeholder="Choose a visit" />
                </SelectTrigger>
                <SelectContent className="max-w-[calc(100vw-2rem)]">
                  {visits.map((enc) => (
                    <SelectItem key={enc.id} value={enc.id} className="min-h-10">
                      {formatDate(enc.scheduledStart)}, {encounterReason(enc)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : <p className="text-[0.9375rem] text-muted-foreground">No visits yet</p>}
          </div>
        ) : null}
      </div>
    );
  };

  const diagnoses: Diagnosis[] = selectedPatient && selectedEncounter ? supabaseDataService.getDiagnosesForEncounter(selectedPatient.id, selectedEncounter.id) : [];
  const labResults: LabResult[] = selectedPatient && selectedEncounter ? supabaseDataService.getLabResultsForEncounter(selectedPatient.id, selectedEncounter.id) : [];

  const renderFormStep = () => {
    if (!selectedPatient || !selectedEncounter) {
      return <p className="text-sm text-muted-foreground">Choose a patient and a visit first.</p>;
    }

    // Use clean encounter data (excluding rich content fields)
    const cleanEncounter = {
      ...selectedEncounter,
      // Explicitly exclude rich content fields - we want to use basic treatments and diagnosis
      diagnosis_rich_content: undefined,
      treatments_rich_content: undefined
    };

    return (
      <>
        {formType === 'priorAuth' ? (
          <PriorAuthorizationForm
            patient={selectedPatient}
            encounter={cleanEncounter}
            diagnoses={diagnoses}
            onSave={async () => {}}
            onGeneratePDF={async () => {}}
            actionsSlot={actionsSlot}
          />
        ) : (
          <ReferralForm
            patient={selectedPatient}
            encounter={cleanEncounter}
            diagnoses={diagnoses}
            labResults={labResults}
            onSave={async () => {}}
            onGeneratePDF={async () => {}}
            actionsSlot={actionsSlot}
          />
        )}
      </>
    );
  };

  /* -------------------- Render -------------------- */
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* The body scrolls between a title and actions that stay */}
      <DialogContent aria-describedby={undefined} className="flex max-w-[min(48rem,calc(100vw-1.5rem))] flex-col gap-0 overflow-hidden p-0 sm:min-w-0 sm:p-0">
        <DialogHeader className="shrink-0 px-5 pb-4 pt-5 sm:px-7 sm:pt-6">
          <DialogTitle>{formType === 'priorAuth' ? 'Prior authorization' : 'Referral'}</DialogTitle>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-1 sm:px-7">
          {step === 'select' ? renderSelectionStep() : renderFormStep()}
        </div>
        <DialogFooter className="shrink-0 flex-row items-center justify-end gap-2 border-t border-hairline px-5 py-3 sm:px-7">
          {step === 'form' ? (
            <>
              <Button variant="ghost" onClick={() => setStep('select')} className="-ml-3 mr-auto">
                <ArrowLeft size={17} aria-hidden />Back
              </Button>
              <Button variant="outline" onClick={handleClose}>Close</Button>
              <div ref={setActionsSlot} />
            </>
          ) : (
            <>
              <Button variant="ghost" onClick={handleClose}>Close</Button>
              <Button disabled={!selectedPatient || !selectedEncounter} onClick={handleContinueToForm}>Continue</Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
