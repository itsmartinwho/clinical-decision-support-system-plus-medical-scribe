'use client';
import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { CalendarBlank, CaretLeft, Database, Plus } from '@phosphor-icons/react';
import { supabaseDataService } from "@/lib/supabaseDataService";
import type { Patient, Encounter, EncounterDetailsWrapper } from "@/lib/types";
import { useSearchParams, useRouter } from 'next/navigation';
import ConsolidatedConsultationTab from "@/components/patient-workspace-tabs/ConsolidatedConsultationTab";
import AllDataViewTab from "@/components/patient-workspace-tabs/AllDataViewTab";
import ChartHeader from "@/components/patient-workspace-tabs/ChartHeader";
import Snapshot from "@/components/patient-workspace-tabs/Snapshot";
import VisitList from "@/components/patient-workspace-tabs/VisitList";
import Fold from "@/components/patient-workspace-tabs/Fold";
import AlertKindIcon from "@/components/alerts/AlertKindIcon";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { severityTone } from "@/lib/format";
import { medicationsOf, problemsOf, trendsOf } from "@/lib/chartSummary";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { format } from "date-fns";
import { toast } from "@/hooks/use-toast";
import ContentSurface from "@/components/layout/ContentSurface";
import ConsultationPanel from '@/components/modals/ConsultationPanel';
import { loadConsultationDraft } from '@/lib/consultationDraftStore';
import DemoVisit from '@/components/visit/DemoVisit';
import { useDemo } from '@/contexts/DemoContext';
import { useModalManager } from '@/components/ui/modal-manager';
import FormCreationModal from '@/components/modals/FormCreationModal';

interface PatientWorkspaceProps {
  patient: Patient;
  initialTab: string;
  onBack: () => void;
}

export type DetailedPatientDataType = { patient: Patient; encounters: EncounterDetailsWrapper[] } | null;

export default function PatientWorkspaceViewModern({ patient: initialPatientStub, initialTab, onBack }: PatientWorkspaceProps) {
  const [activeTab, setActiveTab] = useState("consultation");
  const [patient, setPatient] = useState<Patient>(initialPatientStub);
  const [detailedPatientData, setDetailedPatientData] = useState<{ patient: Patient; encounters: EncounterDetailsWrapper[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeEncounterDetails, setActiveEncounterDetails] = useState<EncounterDetailsWrapper[]>([]);
  const [selectedEncounterForConsultation, setSelectedEncounterForConsultation] = useState<Encounter | null>(null);
  const [showConsultationPanel, setShowConsultationPanel] = useState(false);
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [encounterToDeleteId, setEncounterToDeleteId] = useState<string | null>(null);
  const [showPriorAuthModal, setShowPriorAuthModal] = useState(false);
  const [showReferralModal, setShowReferralModal] = useState(false);

  // The visit opened in the list. A link to a visit (?encounterId=) opens it.
  const [openVisitId, setOpenVisitId] = useState<string | null>(null);

  const router = useRouter();
  const searchParams = useSearchParams();

  const demo = useDemo();

  const isLoadingDataRef = useRef(false);
  const loadedPatientIdRef = useRef<string | null>(null);

  // Track previous consultation selection to restore on discard
  const previousEncounterRef = useRef<Encounter | null>(null);

  // Modal manager integration to detect consultation-panel restoration
  const { getModalState } = useModalManager();
  const consultationModalId = `consultation-panel-patient-${initialPatientStub.id}`;
  const pendingRestoredConsultModal = getModalState(consultationModalId);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    const encounterId = searchParams.get('encounterId');
    if (encounterId && activeEncounterDetails.length > 0) {
      const foundEncounter = activeEncounterDetails.find(ew => ew.encounter.id === encounterId)?.encounter;
      if (foundEncounter) {
        setSelectedEncounterForConsultation(foundEncounter);
        setOpenVisitId(foundEncounter.id);
        
        // Check if we should auto-start the consultation panel (for existing encounters)
        const autoStart = searchParams.get('autoStart');
        const autoStartTranscription = searchParams.get('autoStartTranscription');
        if (autoStart === 'true' || autoStartTranscription === 'true') {
          // Save current selection to restore if modal is discarded
          previousEncounterRef.current = foundEncounter;
          setShowConsultationPanel(true);
        }
        
        // For new consultations with autoStartTranscription, just set the encounter and let ConsultationTab handle it
        // The consultation tab will automatically start transcription based on the autoStartTranscription parameter
      }
    }
  }, [searchParams, activeEncounterDetails.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadPatientData = useCallback(async (force = false) => {
    if (!patient?.id) return;
    
    // Prevent multiple simultaneous loads of the same patient, unless forcing refresh
    if (isLoadingDataRef.current || (!force && loadedPatientIdRef.current === patient.id)) {
      return;
    }
    
    isLoadingDataRef.current = true;
    loadedPatientIdRef.current = patient.id;
    if (!force) setLoading(true);
    setError(null);
    
    try {
        const detailedData = await supabaseDataService.getPatientData(patient.id);
        if (!detailedData) {
          setError("This patient's record could not be loaded. The database may be unreachable, or there is no patient with this ID.");
        } else {
          setDetailedPatientData(detailedData);
          setPatient(detailedData.patient);
          
          const nonDeletedEncounters = (detailedData.encounters || []).filter(ew => !ew.encounter.isDeleted);
          setActiveEncounterDetails(nonDeletedEncounters);
          
          // Keep the selection, as the fresh copy of that visit; with none, take the first.
          setSelectedEncounterForConsultation((current) =>
            current
              ? nonDeletedEncounters.find((ew) => ew.encounter.id === current.id)?.encounter ?? current
              : nonDeletedEncounters[0]?.encounter ?? null,
          );
        }
    } catch (err: unknown) {
      console.error("Failed to load patient data", err);
      setError(err instanceof Error ? err.message : "Failed to load patient data");
    } finally {
      setLoading(false);
      isLoadingDataRef.current = false;
    }
  }, [patient?.id]);

  useEffect(() => {
    loadPatientData();
  }, [loadPatientData]);

  // Subscribe to data changes to refresh when consultation data is saved
  useEffect(() => {
    const handleDataChange = () => {
      if (patient?.id) {
        loadPatientData(true); // Force refresh
      }
    };

    const handleCustomDataChange = (event: CustomEvent) => {
      if (event.detail?.patientId === patient?.id) {
        loadPatientData(true); // Force refresh for the specific patient
      }
    };

    // Subscribe to changes
    supabaseDataService.subscribe(handleDataChange);
    
    // Also listen for custom events from the editable fields
    window.addEventListener('supabase-data-change', handleCustomDataChange as EventListener);

    // Cleanup subscription on unmount
    return () => {
      supabaseDataService.unsubscribe(handleDataChange);
      window.removeEventListener('supabase-data-change', handleCustomDataChange as EventListener);
    };
  }, [patient?.id, loadPatientData]);

  useEffect(() => {
    if (
      pendingRestoredConsultModal &&
      !pendingRestoredConsultModal.isMinimized &&
      !pendingRestoredConsultModal.isVisible &&
      !loading
    ) {
      // Back to the visit that was open, not to the first of the chart; one that was never stored starts again with its draft
      const open = loadConsultationDraft(consultationModalId);
      const visit = activeEncounterDetails.find((ew) => ew.encounter.id === open?.encounterId)?.encounter;
      if (visit || open?.isNew) setSelectedEncounterForConsultation(visit ?? null);
      setShowConsultationPanel(true);
    }
  }, [pendingRestoredConsultModal, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleDeleteEncounter = async () => {
    if (!encounterToDeleteId) return;
    
    try {
      const success = await supabaseDataService.markEncounterAsDeleted(patient.id, encounterToDeleteId);
      
      if (success) {
        setDetailedPatientData((prev) => {
          if (!prev) return prev;
          const updatedEncounters = prev.encounters.map(ew => 
            ew.encounter.id === encounterToDeleteId 
              ? { ...ew, encounter: { ...ew.encounter, isDeleted: true, deletedAt: new Date().toISOString() } }
              : ew
          );
          return { ...prev, encounters: updatedEncounters };
        });

        const nonDeletedEncounters = activeEncounterDetails.filter(ew => ew.encounter.id !== encounterToDeleteId);
        setActiveEncounterDetails(nonDeletedEncounters);
        
        if (selectedEncounterForConsultation?.id === encounterToDeleteId) {
          setSelectedEncounterForConsultation(nonDeletedEncounters.length > 0 ? nonDeletedEncounters[0].encounter : null);
        }
        
        toast({ title: "Success", description: "Encounter deleted successfully." });
      } else {
        toast({ title: "Error", description: "Failed to delete encounter. Please try again.", variant: "destructive" });
      }
    } catch (err: unknown) {
      console.error("Failed to delete encounter", err);
      toast({ title: "Error", description: `Failed to delete encounter: ${err instanceof Error ? err.message : "Unknown error"}`, variant: "destructive" });
    } finally {
      setShowDeleteConfirmation(false);
      setEncounterToDeleteId(null);
    }
  };

  const handleCancelDelete = () => {
    setEncounterToDeleteId(null);
    setShowDeleteConfirmation(false);
  };

  const handleConsultationCreated = (encounter: Encounter) => {
    const newEncounterWrapper: EncounterDetailsWrapper = { 
      encounter: encounter, 
      diagnoses: [], 
      labResults: [] 
    };

    setDetailedPatientData((prev) => {
      if (!prev || !prev.patient) return { patient: patient, encounters: [newEncounterWrapper] };
      const newEncountersList = [newEncounterWrapper, ...(prev.encounters || [])];
      return { ...prev, encounters: newEncountersList };
    });

    setSelectedEncounterForConsultation(encounter);
    setOpenVisitId(encounter.id);
    setActiveTab('consultation');
    
    // Navigate with autoStartTranscription=true to automatically start transcription
    const url = new URL(window.location.href);
    url.searchParams.delete('autoStart'); // Clear old autoStart parameter
    url.searchParams.set('encounterId', encounter.id);
    url.searchParams.set('tab', 'consultation');
    url.searchParams.set('autoStartTranscription', 'true'); // Add auto-start transcription
    window.history.replaceState({}, '', url.toString());
    
    // Keep the consultation panel open so the user can work within the modal
    // The modal will only close when the user explicitly closes it (Save / Discard / X)
  };

  const openDeleteConfirmation = (encounterId: string) => {
    setEncounterToDeleteId(encounterId);
    setShowDeleteConfirmation(true);
  };

  // Memoize draggableConfig objects to prevent infinite loops
  const regularConsultationConfig = useMemo(() => ({
    id: `consultation-panel-patient-${patient.id}`,
    title: "New Consultation",
    persistent: true
  }), [patient.id]);
  
  if (demo.step === 'visit' || demo.step === 'review') return <DemoVisit />;

  if (loading) {
    return <LoadingState />;
  }

  if (error || !patient) {
    return (
      <ContentSurface>
        <BackLink onBack={onBack} />
        <ErrorState message={error || 'Patient not found'} onRetry={() => loadPatientData(true)} />
      </ContentSurface>
    );
  }

  const visits = activeEncounterDetails
    .map((ew) => ew.encounter)
    .sort((a, b) => new Date(b.scheduledStart).getTime() - new Date(a.scheduledStart).getTime());
  const todays = visits.find((v) => !v.actualEnd && new Date(v.scheduledStart).toDateString() === new Date().toDateString());

  const openPanel = (visit: Encounter | null) => {
    // Keep the current selection to restore if the consultation is discarded.
    previousEncounterRef.current = selectedEncounterForConsultation;
    setSelectedEncounterForConsultation(visit);
    setShowConsultationPanel(true);
  };

  const startVisit = () => {
    if (patient.id === demo.demoCase.patient.id) demo.startDemo();
    else openPanel(todays ?? null);
  };

  const toggleVisit = (visit: Encounter) => {
    setSelectedEncounterForConsultation(visit);
    setOpenVisitId((open) => (open === visit.id ? null : visit.id));
  };

  const alerts = patient.alerts ?? [];

  return (
    <ContentSurface className="relative">
      <BackLink onBack={onBack} />

      <ChartHeader
        patient={patient}
        onStart={startVisit}
        onAsk={() => router.push(`/advisor?patientId=${patient.id}`)}
        onPriorAuth={() => setShowPriorAuthModal(true)}
        onReferral={() => setShowReferralModal(true)}
      />

      {alerts.length > 0 ? (
        <ul aria-label="Alerts" className="mb-4 grid gap-3 md:grid-cols-2">
          {alerts.map((alert) => (
            <li key={alert.id} className="flex items-center gap-3 rounded-[var(--radius-lg)] bg-card p-4 shadow-card only:md:col-span-2">
              <AlertKindIcon kind={alert.kind} tone={severityTone(alert.severity, alert.likelihood)} />
              <span className="min-w-0">
                {alert.title ? <span className="block text-[0.9375rem] font-semibold text-ink">{alert.title}</span> : null}
                <span className="block text-[0.8125rem] text-ink-2">{alert.msg}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      <Snapshot
        problems={problemsOf(patient, activeEncounterDetails)}
        medications={medicationsOf(patient, activeEncounterDetails)}
        allergies={patient.allergies}
        trends={trendsOf(supabaseDataService.getPatientLabResults(patient.id))}
      />

      <section aria-label="Visits" className="mt-4 rounded-[var(--radius-lg)] bg-card p-4 shadow-card sm:p-5">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-[1.05rem] font-semibold text-ink">
            <CalendarBlank size={18} className="text-iris" aria-hidden /> Visits
          </h2>
          <Button variant="ghost" size="sm" iconLeft={<Plus weight="bold" />} onClick={() => openPanel(null)}>
            New visit
          </Button>
        </div>
        <VisitList visits={visits} openId={openVisitId} onToggle={toggleVisit}>
          <ConsolidatedConsultationTab
            patient={patient}
            selectedEncounter={visits.find((v) => v.id === openVisitId) ?? null}
            allEncounters={activeEncounterDetails}
            onDeleteEncounter={openDeleteConfirmation}
            // While the panel is open it does the recording; not the list under it too.
            autoStartTranscription={!showConsultationPanel && searchParams.get('autoStartTranscription') === 'true'}
          />
        </VisitList>
      </section>

      <Fold title="All data" icon={Database} defaultOpen={activeTab === 'allData'} className="mt-4 border-t-0 px-1">
        <AllDataViewTab detailedPatientData={detailedPatientData} setDetailedPatientData={setDetailedPatientData} />
      </Fold>

      {/* Delete Confirmation Dialog */}
      {showDeleteConfirmation && encounterToDeleteId && (
        <AlertDialog open={showDeleteConfirmation} onOpenChange={setShowDeleteConfirmation}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Confirm Deletion</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete this encounter? This action cannot be undone immediately, but encounters can be restored by an admin.
                <br /> <br />
                Encounter Date: {format(activeEncounterDetails.find(ew => ew.encounter.id === encounterToDeleteId)?.encounter.scheduledStart || new Date(), 'PPP ppp')}
                <br />
                Reason: {activeEncounterDetails.find(ew => ew.encounter.id === encounterToDeleteId)?.encounter.reasonDisplayText || activeEncounterDetails.find(ew => ew.encounter.id === encounterToDeleteId)?.encounter.reasonCode || 'N/A'}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={handleCancelDelete}>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleDeleteEncounter} className={buttonVariants({ variant: "destructive" })}>Delete Encounter</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {/* The visit, live and after */}
      <ConsultationPanel
        isOpen={showConsultationPanel}
        onClose={() => {
          // Close modal and restore previous selection if discarded
          setShowConsultationPanel(false);
          setSelectedEncounterForConsultation(previousEncounterRef.current);
          previousEncounterRef.current = null;
          
          // Remove autoStartTranscription parameter from URL to prevent re-triggering
          const url = new URL(window.location.href);
          url.searchParams.delete('autoStartTranscription');
          window.history.replaceState({}, '', url.toString());
        }}
        patient={patient}
        onConsultationCreated={handleConsultationCreated}
        draggable={true}
        allowDragging={false}
        draggableConfig={regularConsultationConfig}
        selectedEncounter={selectedEncounterForConsultation}
        autoStartTranscription={searchParams.get('autoStartTranscription') === 'true'}
      />

      {/* Prior Authorization Modal */}
      <FormCreationModal
        open={showPriorAuthModal}
        onOpenChange={setShowPriorAuthModal}
        formType="priorAuth"
        patientId={patient?.id}
        encounterId={selectedEncounterForConsultation?.id}
      />

      {/* Referral Modal */}
      <FormCreationModal
        open={showReferralModal}
        onOpenChange={setShowReferralModal}
        formType="referral"
        patientId={patient?.id}
        encounterId={selectedEncounterForConsultation?.id}
      />
    </ContentSurface>
  );
}
function BackLink({ onBack }: { onBack: () => void }) {
  return (
    <button
      type="button"
      onClick={onBack}
      className="-ml-2 mb-2 inline-flex min-h-[2.5rem] items-center gap-1.5 rounded-lg px-2 text-[0.8125rem] font-medium text-muted-foreground transition-colors hover:text-ink"
    >
      <CaretLeft size={14} weight="bold" aria-hidden /> Patients
    </button>
  );
}
