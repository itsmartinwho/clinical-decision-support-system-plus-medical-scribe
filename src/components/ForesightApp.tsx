'use client';
import React, { useState, useEffect, useRef, useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";

import { Users, CaretLeft as ChevronLeft } from '@phosphor-icons/react';
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";

import { supabaseDataService } from "@/lib/supabaseDataService";
import type { Patient, ComplexCaseAlert } from "@/lib/types";

import DashboardView from "@/components/views/DashboardView";
import PatientsListView from "@/components/views/PatientsListView";
import PatientWorkspaceViewModern from "@/components/views/PatientWorkspaceViewModern";
import AlertsScreenView from "@/components/views/AlertsScreenView";
import AlertDashboard from "@/components/alerts/AlertDashboard";
import ContentSurface from '@/components/layout/ContentSurface';
import AnalyticsScreenView from "@/components/views/AnalyticsScreenView";
import SettingsScreenView from "@/components/views/SettingsScreenView";
import { ErrorState, LoadingState } from '@/components/ui/states';
import PageHeader from '@/components/layout/PageHeader';
import { useDemo } from "@/contexts/DemoContext";

function ForesightApp() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathSegments = pathname.split('/');
  const activeView = pathSegments[1] || "dashboard";
  const patientIdFromPath = activeView === "patients" ? pathSegments[2] : undefined;

  const [activePatient, setActivePatient] = useState<Patient | null>(null);
  const [selectedPatientTab, setSelectedPatientTab] = useState<string>("consultation");
  const [complexCaseAlerts, setComplexCaseAlerts] = useState<Array<ComplexCaseAlert & { patientName?: string }>>([]);
  const [isAppLoading, setIsAppLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (patientIdFromPath && patientIdFromPath !== activePatient?.id) {
      supabaseDataService.loadPatientData()
        .then(() => setActivePatient(supabaseDataService.getPatient(patientIdFromPath) ?? null))
        .catch(() => setActivePatient(null)); // the workspace shows its own error
    } else if (!patientIdFromPath && activeView === "patients") {
      setActivePatient(null);
    }
  }, [patientIdFromPath, activeView, activePatient?.id]);

  useEffect(() => {
    const queryTab = searchParams.get('tab');
    if (patientIdFromPath && queryTab) {
      if (queryTab !== selectedPatientTab) { 
          setSelectedPatientTab(queryTab);
      }
    }
  }, [patientIdFromPath, searchParams, selectedPatientTab]);

  const loadInitialData = useCallback(async () => {
    setIsAppLoading(true);
    setLoadError(null);
    try {
      await supabaseDataService.loadPatientData();
      const collectedAlerts: Array<ComplexCaseAlert & { patientName?: string }> = [];
      supabaseDataService.getAllPatients().forEach(p => {
        (p.alerts ?? []).forEach(alert => {
          collectedAlerts.push({ ...alert, patientName: p.name || p.id });
        });
      });
      setComplexCaseAlerts(collectedAlerts);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : String(error));
    } finally {
      setIsAppLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const handleAlertClick = (patientId: string) => {
    router.push(`/patients/${patientId}?tab=diagnosis`);
  };



  const handlePatientSelect = (patient: Patient) => {
    setSelectedPatientTab("consultation");
    router.push(`/patients/${patient.id}`);
  };
  
  const handlePatientWorkspaceBack = () => {
    router.push("/patients");
  };

  if (isAppLoading) {
    return <LoadingState />;
  }

  if (loadError) {
    return (
      <ContentSurface>
        <ErrorState message={loadError} onRetry={loadInitialData} />
      </ContentSurface>
    );
  }

  let currentView;
  switch (activeView) {
    case "dashboard":
      currentView = <DashboardView onAlertClick={handleAlertClick} allAlerts={complexCaseAlerts} />;
      break;
    case "patients":
      if (patientIdFromPath) {
        currentView = (
          <PatientWorkspaceViewModern
            key={patientIdFromPath}
            patient={{ id: patientIdFromPath } as Patient}
            initialTab={selectedPatientTab}
            onBack={handlePatientWorkspaceBack}
          />
        );
      } else {
        currentView = <PatientsListView onSelect={handlePatientSelect} />;
      }
      break;
    case "alerts":
      currentView = (
        <ContentSurface>
          <PageHeader title="Post Consultation Alerts" />
          <AlertDashboard 
            onAlertAction={(alertId, action, alert) => {
              if (action === 'accept') {
                toast.success(alert?.title ? `Accepted: ${alert.title}` : 'Alert accepted');
                const targetPatient =
                  alert?.patientId && alert.patientId !== 'demo-patient'
                    ? alert.patientId
                    : supabaseDataService.getAllPatients()[0]?.id;
                if (targetPatient) {
                  router.push(`/patients/${targetPatient}?tab=diagnosis`);
                }
              } else {
                toast(alert?.title ? `Dismissed: ${alert.title}` : 'Alert dismissed');
              }
            }}
          />
        </ContentSurface>
      );
      break;
    case "analytics":
      currentView = <AnalyticsScreenView />;
      break;
    case "settings":
      currentView = <SettingsScreenView />;
      break;
    default:
      currentView = <DashboardView onAlertClick={handleAlertClick} allAlerts={complexCaseAlerts} />;
  }

  return (
    <>
      <DemoDebugComponent />
      {currentView}
    </>
  );
}

// Expose demo reset helpers on window without noisy console spam
function DemoDebugComponent() {
  useDemo();

  useEffect(() => {
    if (typeof window !== 'undefined' && !Object.prototype.hasOwnProperty.call(window, 'resetDemo')) {
      (window as any).resetDemo = function () {
        try {
          localStorage.removeItem('hasDemoRun_v3');
          window.location.reload();
        } catch (error) {
          console.error('Error resetting demo:', error);
        }
      };

      (window as any).forceShowDemo = function () {
        try {
          localStorage.clear();
          window.location.reload();
        } catch (error) {
          console.error('Error forcing demo:', error);
        }
      };
    }
  }, []);

  return null;
}

export default ForesightApp;