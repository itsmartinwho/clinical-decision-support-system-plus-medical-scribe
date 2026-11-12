// src/app/copilot/page.tsx
'use client'; // Required for useState and event handlers

import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Clock, 
  Warning as AlertTriangle, 
  TrendUp as TrendingUp, 
  Pulse as Activity, 
  Robot as Bot,
  TestTube,
  Stethoscope,
  CheckCircle
} from '@phosphor-icons/react';

// Legacy copilot components
import { checkForDrugInteractions, checkForMissingLabs } from '@/lib/copilotLogic';
import { CopilotAlert } from '@/types/copilot';
import { mockPatientData, mockDrugInteractions, mockLabRequirements } from '@/data/mockCopilotData';
import CopilotDisplay from '@/components/copilot/CopilotDisplay';

// New unified components
import RealTimeAlertManager from '@/components/alerts/RealTimeAlertManager';
import AlertDashboard from '@/components/alerts/AlertDashboard';
import { UnifiedAlertsService } from '@/lib/unifiedAlertsService';
import { UnifiedAlert } from '@/types/alerts';

// Lines the "Simulate Transcript Update" button adds to the consultation's
// transcript, one a press, so the real-time pass has something to read
const SAMPLE_TRANSCRIPT_LINES = [
  'Patient reports chest pain and shortness of breath. No previous cardiac history.',
  'She takes warfarin for atrial fibrillation and started ibuprofen last week for knee pain.',
  'Blood pressure today is 172 over 104, and she says the chest pain comes on when she climbs stairs.'
];

export default function CopilotPage() {
  // Legacy state for backward compatibility
  const [legacyAlerts, setLegacyAlerts] = useState<CopilotAlert[]>([]);
  const [legacyLoading, setLegacyLoading] = useState(false);
  const [newDrugName, setNewDrugName] = useState('');
  const [selectedLabContext, setSelectedLabContext] = useState('');

  // New unified system state
  const [isInConsultation, setIsInConsultation] = useState(false);
  const [consultationId, setConsultationId] = useState<string>('');
  const [patientId, setPatientId] = useState<string>('test-patient-123');
  const [alertHistory, setAlertHistory] = useState<UnifiedAlert[]>([]);
  const [transcript, setTranscript] = useState('');
  const sampleLineRef = useRef(0);
  const [alertsService] = useState(() => new UnifiedAlertsService());

  // Auto-start real-time processing when consultation begins
  useEffect(() => {
    if (isInConsultation && consultationId) {
      console.log('Auto-starting real-time processing for consultation:', consultationId);
      // Real-time processing will automatically start via RealTimeAlertManager
    }
  }, [isInConsultation, consultationId]);

  const startConsultation = () => {
    const newConsultationId = `consultation-${Date.now()}`;
    setTranscript('');
    sampleLineRef.current = 0;
    setConsultationId(newConsultationId);
    setIsInConsultation(true);
    console.log('Starting consultation:', newConsultationId);
  };

  const endConsultation = async () => {
    if (!consultationId) return;
    
    console.log('Ending consultation:', consultationId);
    
    // Trigger post-consultation analysis
    try {
      await alertsService.processPostConsultationAlerts(patientId, consultationId);
      console.log('Post-consultation analysis completed');
    } catch (error) {
      console.error('Error in post-consultation analysis:', error);
    }
    
    setIsInConsultation(false);
    // Keep consultationId for viewing results
  };

  const simulateTranscriptUpdate = () => {
    // In a real consultation the transcript comes from the scribe
    const line = SAMPLE_TRANSCRIPT_LINES[sampleLineRef.current % SAMPLE_TRANSCRIPT_LINES.length];
    sampleLineRef.current += 1;
    setTranscript(prev => (prev ? `${prev} ${line}` : line));
  };

  const handleNewAlert = (alert: UnifiedAlert) => {
    console.log('New real-time alert received:', alert.title);
    setAlertHistory(prev => [alert, ...prev]);
  };

  const handleAlertAction = (alertId: string, action: string) => {
    console.log(`Alert ${alertId} ${action}`);
    // Update alert status in database
    if (action === 'dismiss') {
      alertsService.dismissAlert(alertId);
    } else if (action === 'accept') {
      alertsService.acceptAlert(alertId);
    }
  };

  // Legacy copilot functionality for testing
  const handleCheckDrugInteractions = () => {
    const trimmedDrug = newDrugName.trim();
    if (!trimmedDrug) return;
    setLegacyLoading(true);
    try {
      const alerts = checkForDrugInteractions(
        mockPatientData.currentMedications,
        trimmedDrug,
        mockDrugInteractions
      );
      setLegacyAlerts(prev => [...prev, ...alerts]);
    } catch (error) {
      console.error('Drug interaction check failed:', error);
    } finally {
      setLegacyLoading(false);
    }
  };

  const handleCheckLabResults = () => {
    if (!selectedLabContext) return;
    setLegacyLoading(true);
    try {
      const alerts = checkForMissingLabs(
        mockPatientData.labResults,
        selectedLabContext,
        mockLabRequirements
      );
      setLegacyAlerts(prev => [...prev, ...alerts]);
    } catch (error) {
      console.error('Lab results check failed:', error);
    } finally {
      setLegacyLoading(false);
    }
  };

  const handleClearLegacyAlerts = () => {
    setLegacyAlerts([]);
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Page Header */}
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-ink flex items-center justify-center gap-2">
          <Bot className="h-8 w-8 text-info" />
          Tool C: Medical Co-pilot
        </h1>
        <p className="text-ink-2">
          Real-time assistance during consultations.
        </p>
      </div>

      {/* Patient Snapshot & Deterministic Check Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Patient Snapshot</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <span className="font-medium text-ink">Name: </span>
              <span className="text-ink-2">{mockPatientData.name}</span>
            </div>
            <div>
              <span className="font-medium text-ink">Active Medications:</span>
              <ul className="mt-1 list-disc list-inside text-ink-2">
                {mockPatientData.currentMedications.map((med) => (
                  <li key={med.id}>
                    {med.name} ({med.dosage})
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <span className="font-medium text-ink">Conditions:</span>
              <ul className="mt-1 list-disc list-inside text-ink-2">
                {mockPatientData.conditions.map((cond) => (
                  <li key={cond.id}>{cond.name}</li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Deterministic Rule Checks</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="drug-input">Check New Drug Interaction:</Label>
              <div className="flex gap-2">
                <Input
                  id="drug-input"
                  placeholder="Enter new drug name (e.g., Spironolactone)"
                  value={newDrugName}
                  onChange={(e) => setNewDrugName(e.target.value)}
                />
                <Button onClick={handleCheckDrugInteractions} disabled={legacyLoading} variant="outline">
                  Check Interactions
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="lab-context-select">Check Missing Labs for Context:</Label>
              <div className="flex gap-2">
                <Select value={selectedLabContext} onValueChange={setSelectedLabContext}>
                  <SelectTrigger id="lab-context-select" aria-label="Check Missing Labs for Context:">
                    <SelectValue placeholder="Select consultation context" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fatigue">Fatigue/General Checkup</SelectItem>
                    <SelectItem value="diabetes_management">Diabetes Management</SelectItem>
                    <SelectItem value="hypertension_check">Hypertension Check</SelectItem>
                  </SelectContent>
                </Select>
                <Button onClick={handleCheckLabResults} disabled={legacyLoading} variant="outline">
                  Check Missing Labs
                </Button>
              </div>
            </div>

            <div className="pt-1">
              <Button onClick={handleClearLegacyAlerts} variant="ghost" size="sm">
                Clear All Alerts
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <CopilotDisplay alerts={legacyAlerts} />

      {/* Consultation Control */}
      <Card className="border-2 border-dashed border-info/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Stethoscope className="h-5 w-5" />
            Consultation Simulation
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Activity className={`h-4 w-4 ${isInConsultation ? 'text-ok' : 'text-muted-foreground'}`} />
                <span className="font-medium">
                  Status: {isInConsultation ? 'In Consultation' : 'Not Started'}
                </span>
              </div>
              {consultationId && (
                <p className="text-sm text-muted-foreground">ID: {consultationId}</p>
              )}
              <p className="text-sm text-muted-foreground">Patient: {patientId}</p>
            </div>
            
            <div className="flex gap-2">
              {!isInConsultation ? (
                <Button onClick={startConsultation} className="bg-ok hover:bg-ok">
                  Start Consultation
                </Button>
              ) : (
                <>
                  <Button 
                    variant="outline" 
                    onClick={simulateTranscriptUpdate}
                    className="text-xs"
                  >
                    <TestTube className="h-3 w-3 mr-1" />
                    Simulate Transcript Update
                  </Button>
                  <Button 
                    onClick={endConsultation}
                    variant="destructive"
                  >
                    End Consultation
                  </Button>
                </>
              )}
            </div>
          </div>

          {isInConsultation && (
            <div className="p-3 bg-ok-soft border border-ok-line rounded-md">
              <div className="flex items-center gap-2 text-ok">
                <CheckCircle className="h-4 w-4" />
                <span className="text-sm font-medium">
                  Real-time alerts active - New transcript is checked every 10 seconds
                </span>
              </div>
            </div>
          )}

          {transcript && (
            <p className="text-sm text-ink-2">Transcript: {transcript}</p>
          )}
        </CardContent>
      </Card>

      {/* Alert Systems */}
      <Tabs defaultValue="realtime" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="realtime" className="flex items-center gap-1">
            <Activity className="h-3 w-3" />
            Real-time Alerts
          </TabsTrigger>
          <TabsTrigger value="dashboard" className="flex items-center gap-1">
            <TrendingUp className="h-3 w-3" />
            Alert Dashboard
          </TabsTrigger>
          <TabsTrigger value="legacy" className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            Legacy System
          </TabsTrigger>
          <TabsTrigger value="history" className="flex items-center gap-1">
            <AlertTriangle className="h-3 w-3" />
            Alert History
          </TabsTrigger>
        </TabsList>

        {/* Real-time Alerts Tab */}
        <TabsContent value="realtime" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-info" />
                Real-time Alert System
              </CardTitle>
              <p className="text-sm text-ink-2">
                {isInConsultation 
                  ? 'Active during consultation - Processing transcript changes automatically'
                  : 'Start a consultation to enable real-time alerts'
                }
              </p>
            </CardHeader>
            <CardContent>
              <RealTimeAlertManager
                isActive={isInConsultation}
                patientId={patientId}
                consultationId={consultationId || undefined}
                transcript={transcript}
                onAlert={handleNewAlert}
                maxToasts={3}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Alert Dashboard Tab */}
        <TabsContent value="dashboard" className="space-y-4">
          <AlertDashboard
            patientId={patientId}
            consultationId={consultationId || undefined}
            onAlertAction={handleAlertAction}
          />
        </TabsContent>

        {/* Legacy System Tab */}
        <TabsContent value="legacy" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-flag" />
                Legacy Copilot System
              </CardTitle>
              <p className="text-sm text-ink-2">
                Original copilot functionality for testing and comparison
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Button 
                  onClick={handleCheckDrugInteractions}
                  disabled={legacyLoading}
                  variant="outline"
                >
                  Check Drug Interactions
                </Button>
                <Button 
                  onClick={handleCheckLabResults}
                  disabled={legacyLoading}
                  variant="outline"
                >
                  Check Lab Results
                </Button>
              </div>

              {legacyAlerts.length > 0 && (
                <div className="space-y-2">
                  <h3 className="font-medium text-ink">Legacy Alerts:</h3>
                  {legacyAlerts.map((alert, index) => (
                    <div 
                      key={index}
                      className="p-3 border rounded-md bg-flag-soft border-flag-line"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-medium text-flag">{alert.type}</h4>
                          <p className="text-sm text-flag">{alert.message}</p>
                          {alert.suggestion && (
                            <p className="text-xs text-flag mt-1">
                              <strong>Suggestion:</strong> {alert.suggestion}
                            </p>
                          )}
                        </div>
                        <Badge variant="outline" className="text-xs">
                          {alert.severity}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Alert History Tab */}
        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-info" />
                Alert History ({alertHistory.length})
              </CardTitle>
              <p className="text-sm text-ink-2">
                Real-time alerts received during this session
              </p>
            </CardHeader>
            <CardContent>
              {alertHistory.length > 0 ? (
                <div className="space-y-2">
                  {alertHistory.map((alert) => (
                    <div 
                      key={alert.id}
                      className="p-3 border rounded-md bg-well/50"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h4 className="font-medium text-ink">{alert.title}</h4>
                          <p className="text-sm text-ink">{alert.message}</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {new Date(alert.createdAt).toLocaleTimeString()}
                          </p>
                        </div>
                        <Badge variant="outline" className="text-xs">
                          {alert.severity}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <AlertTriangle className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
                  <p>No alerts received yet</p>
                  <p className="text-sm">Start a consultation to see real-time alerts</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
