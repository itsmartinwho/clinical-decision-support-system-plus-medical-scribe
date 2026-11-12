'use client';

import React, { createContext, useContext, ReactNode } from 'react';
import { useDemoOrchestrator, UseDemoOrchestratorReturn } from '@/hooks/demo/useDemoOrchestrator';

const DemoContext = createContext<UseDemoOrchestratorReturn | undefined>(undefined);

interface DemoProviderProps {
  children: ReactNode;
}

export const DemoProvider = ({ children }: DemoProviderProps) => {
  const demoOrchestrator = useDemoOrchestrator();

  return (
    <DemoContext.Provider value={demoOrchestrator}>
      {children}
    </DemoContext.Provider>
  );
};

const fallbackDemoContext: UseDemoOrchestratorReturn = {
  hasDemoRun: true,
  isDemoModalOpen: false,
  isDemoActive: false,
  demoStage: 'introModal',
  demoPatient: null,
  animatedTranscript: '',
  diagnosisText: '',
  treatmentPlanText: '',
  startDemo: async () => {},
  skipDemo: () => {},
  exitDemo: () => {},
  exitDemoStayOnPage: () => {},
  advanceDemoStage: () => {},
  setDemoModalOpen: () => {},
};

export const useDemo = (): UseDemoOrchestratorReturn => {
  const context = useContext(DemoContext);
  if (context === undefined) {
    return fallbackDemoContext;
  }
  return context;
}; 