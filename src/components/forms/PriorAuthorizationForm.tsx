'use client';

import React, { useState, useEffect } from 'react';
import { DownloadAction, FieldLabel, FormSection, StillNeeded } from '@/components/forms/FormParts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import FHIRResourceSelector from '@/components/ui/FHIRResourceSelector';
import { EditableTextField } from '@/components/ui/editable';
import { PriorAuthService, PRIOR_AUTH_RESOURCE_TYPES } from '@/lib/forms/priorAuthService';
import { PDFGenerator } from '@/lib/forms/pdfGenerator';
import { Patient, Encounter, Diagnosis, PriorAuthFormData, FormValidationResult } from '@/lib/types';
import { toast } from '@/hooks/use-toast';

interface PriorAuthorizationFormProps {
  patient: Patient;
  encounter: Encounter;
  diagnoses: Diagnosis[];
  onSave: (data: PriorAuthFormData) => Promise<void>;
  onGeneratePDF: (data: PriorAuthFormData) => Promise<void>;
  /** Where the download goes: the dialog's footer. */
  actionsSlot?: HTMLElement | null;
}

export default function PriorAuthorizationForm({
  patient,
  encounter,
  diagnoses,
  onSave,
  onGeneratePDF,
  actionsSlot,
}: PriorAuthorizationFormProps) {
  const [formData, setFormData] = useState<PriorAuthFormData>(() =>
    PriorAuthService.autoPopulateForm(patient || {} as Patient, encounter || {} as Encounter, diagnoses || [])
  );
  
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  
  useEffect(() => {
    if (patient && encounter) {
      setFormData(PriorAuthService.autoPopulateForm(patient, encounter, diagnoses || []));
    }
  }, [patient, encounter, diagnoses]);

  // Validate on form data changes
  useEffect(() => {
    const validation = PriorAuthService.validateForm(formData);
    setErrors(validation.errors);
  }, [formData]);

  // Auto-populate when resource type changes
  useEffect(() => {
    if (patient && encounter) {
      const newFormData = PriorAuthService.autoPopulateForm(patient, encounter, diagnoses, formData.resourceType);
      // Only update fields that are currently empty to avoid overriding user input
      setFormData(prev => ({
        ...prev,
        resourceType: formData.resourceType, // Always update resource type
        // Only populate patient info if it's currently empty
        patientInformation: {
          name: prev.patientInformation.name || newFormData.patientInformation.name,
          dateOfBirth: prev.patientInformation.dateOfBirth || newFormData.patientInformation.dateOfBirth,
          gender: prev.patientInformation.gender || newFormData.patientInformation.gender,
          insuranceId: prev.patientInformation.insuranceId || newFormData.patientInformation.insuranceId,
          memberId: prev.patientInformation.memberId || newFormData.patientInformation.memberId,
        },
        // Provider info is typically left as manual input
        providerInformation: prev.providerInformation,
        // Only populate service request if diagnosis/service are currently empty
        serviceRequest: {
          diagnosis: prev.serviceRequest.diagnosis || newFormData.serviceRequest.diagnosis,
          diagnosisCode: prev.serviceRequest.diagnosisCode || newFormData.serviceRequest.diagnosisCode,
          requestedService: prev.serviceRequest.requestedService || newFormData.serviceRequest.requestedService,
          serviceCode: prev.serviceRequest.serviceCode || newFormData.serviceRequest.serviceCode,
          startDate: prev.serviceRequest.startDate || newFormData.serviceRequest.startDate,
          duration: prev.serviceRequest.duration || newFormData.serviceRequest.duration,
          frequency: prev.serviceRequest.frequency || newFormData.serviceRequest.frequency,
        },
        // Only populate clinical justification if empty
        clinicalJustification: prev.clinicalJustification || newFormData.clinicalJustification,
        authorizationNumber: prev.authorizationNumber || newFormData.authorizationNumber,
        urgencyLevel: prev.urgencyLevel || newFormData.urgencyLevel,
        supportingDocumentation: prev.supportingDocumentation || newFormData.supportingDocumentation,
      }));
    }
  }, [formData.resourceType, patient, encounter, diagnoses]);

  const handleInputChange = (section: keyof PriorAuthFormData, field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      [section]: {
        ...prev[section] as any,
        [field]: value
      }
    }));
  };

  const handleGeneratePDF = async () => {
    const validation = PriorAuthService.validateForm(formData);
    if (!validation.isValid) {
      toast({
        title: "Form Validation Failed",
        description: "Please fix the errors before downloading",
        variant: "destructive"
      });
      return;
    }

    setIsGeneratingPDF(true);
    try {
      // Prepare data for PDF generation using the same format as sections
      const pdfData = PriorAuthService.preparePDFData(formData);
      
      // Generate HTML file using PDFGenerator
      const blob = await PDFGenerator.generatePriorAuthPDF(pdfData);
      
      // Download the HTML file
      const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
      const filename = `prior_auth_${formData.patientInformation.name.replace(/\s+/g, '_')}_${timestamp}.html`;
      PDFGenerator.downloadBlob(blob, filename);
      
      toast({
        title: "Form Downloaded Successfully", 
        description: "Prior authorization form has been downloaded as HTML file",
        variant: "default"
      });
    } catch (error) {
      console.error('Download failed:', error);
      toast({
        title: "Download Failed",
        description: "Please try again or contact support",
        variant: "destructive"
      });
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const isFormValid = Object.keys(errors).length === 0;

  // Defensive null checks after hooks - return JSX with error message
  if (!patient || !encounter) {
    return (
      <div className="p-4 text-center text-muted-foreground">
        <p>Unable to load form data. Patient or encounter information is missing.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
        {/* FHIR Resource Type Selector */}
        <FHIRResourceSelector
          value={formData.resourceType}
          onValueChange={(value) => setFormData(prev => ({ ...prev, resourceType: value }))}
          resourceTypes={PRIOR_AUTH_RESOURCE_TYPES}
          placeholder="Select authorization type"
        />

        {/* Patient Information */}
        <FormSection title="Patient information">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel htmlFor="pa-patient-name">Patient name *</FieldLabel>
              <Input id="pa-patient-name"
                value={formData.patientInformation.name}
                onChange={(e) => handleInputChange('patientInformation', 'name', e.target.value)}
                placeholder="Enter patient name"
                className={errors.patientName ? "border-destructive" : ""}
              />
              {errors.patientName && (
                <p className="mt-1 text-sm text-critical">{errors.patientName}</p>
              )}
            </div>

            <div>
              <FieldLabel htmlFor="pa-date-of-birth">Date of birth *</FieldLabel>
              <Input id="pa-date-of-birth"
                type="date"
                value={formData.patientInformation.dateOfBirth}
                onChange={(e) => handleInputChange('patientInformation', 'dateOfBirth', e.target.value)}
                className={errors.dateOfBirth ? "border-destructive" : ""}
              />
              {errors.dateOfBirth && (
                <p className="mt-1 text-sm text-critical">{errors.dateOfBirth}</p>
              )}
            </div>

            <div>
              <FieldLabel htmlFor="pa-gender">Gender</FieldLabel>
              <Input id="pa-gender"
                value={formData.patientInformation.gender}
                onChange={(e) => handleInputChange('patientInformation', 'gender', e.target.value)}
                placeholder="Enter gender"
              />
            </div>

            <div>
              <FieldLabel htmlFor="pa-insurance-id">Insurance ID</FieldLabel>
              <Input id="pa-insurance-id"
                value={formData.patientInformation.insuranceId}
                onChange={(e) => handleInputChange('patientInformation', 'insuranceId', e.target.value)}
                placeholder="Enter insurance ID"
              />
            </div>
          </div>
        </FormSection>

        {/* Provider Information */}
        <FormSection title="Provider information">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel htmlFor="pa-provider-name" missing={!!errors.providerName}>Provider name</FieldLabel>
              <Input id="pa-provider-name"
                value={formData.providerInformation.name}
                onChange={(e) => handleInputChange('providerInformation', 'name', e.target.value)}
                placeholder="Enter provider name"
              />
              {errors.providerName && (
                <p className="mt-1 text-sm text-flag">{errors.providerName}</p>
              )}
            </div>

            <div>
              <FieldLabel htmlFor="pa-npi-number" missing={!!errors.providerNPI}>NPI number</FieldLabel>
              <Input id="pa-npi-number"
                value={formData.providerInformation.npi}
                onChange={(e) => handleInputChange('providerInformation', 'npi', e.target.value)}
                placeholder="Enter NPI number"
              />
              {errors.providerNPI && (
                <p className="mt-1 text-sm text-flag">{errors.providerNPI}</p>
              )}
            </div>

            <div>
              <FieldLabel htmlFor="pa-facility">Facility</FieldLabel>
              <Input id="pa-facility"
                value={formData.providerInformation.facility}
                onChange={(e) => handleInputChange('providerInformation', 'facility', e.target.value)}
                placeholder="Enter facility name"
              />
            </div>

            <div>
              <FieldLabel htmlFor="pa-contact-phone">Contact phone</FieldLabel>
              <Input id="pa-contact-phone"
                value={formData.providerInformation.contactPhone}
                onChange={(e) => handleInputChange('providerInformation', 'contactPhone', e.target.value)}
                placeholder="Enter contact phone"
              />
            </div>
          </div>
        </FormSection>

        {/* Service Request */}
        <FormSection title="Service request">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel>Diagnosis *</FieldLabel>
              <EditableTextField
                value={formData.serviceRequest.diagnosis}
                onSave={async (value) => Promise.resolve(handleInputChange('serviceRequest', 'diagnosis', value))}
                placeholder="Enter diagnosis"
                displayClassName={errors.diagnosis ? "text-destructive" : "text-sm"}
              />
              {errors.diagnosis && (
                <p className="mt-1 text-sm text-critical">{errors.diagnosis}</p>
              )}
            </div>

            <div>
              <FieldLabel htmlFor="pa-icd-10-code">ICD-10 code</FieldLabel>
              <Input id="pa-icd-10-code"
                value={formData.serviceRequest.diagnosisCode}
                onChange={(e) => handleInputChange('serviceRequest', 'diagnosisCode', e.target.value)}
                placeholder="Enter ICD-10 code"
              />
            </div>

            <div className="sm:col-span-2">
              <FieldLabel>Requested service/Medication *</FieldLabel>
              <EditableTextField
                value={formData.serviceRequest.requestedService}
                onSave={async (value) => Promise.resolve(handleInputChange('serviceRequest', 'requestedService', value))}
                placeholder="Enter requested service or medication"
                displayClassName={errors.requestedService ? "text-destructive" : "text-sm"}
              />
              {errors.requestedService && (
                <p className="mt-1 text-sm text-critical">{errors.requestedService}</p>
              )}
            </div>

            <div>
              <FieldLabel htmlFor="pa-service-code" missing={!!errors.serviceCode}>Service code</FieldLabel>
              <Input id="pa-service-code"
                value={formData.serviceRequest.serviceCode}
                onChange={(e) => handleInputChange('serviceRequest', 'serviceCode', e.target.value)}
                placeholder="Enter service code"
              />
              {errors.serviceCode && (
                <p className="mt-1 text-sm text-flag">{errors.serviceCode}</p>
              )}
            </div>

            <div>
              <FieldLabel>Urgency level</FieldLabel>
              <Select
                value={formData.urgencyLevel}
                onValueChange={(value) => setFormData(prev => ({ ...prev, urgencyLevel: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select urgency level" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="routine">Routine</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                  <SelectItem value="stat">STAT</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </FormSection>

        {/* Clinical Justification */}
        <FormSection title="Clinical justification">
          <div>
            <FieldLabel htmlFor="pa-clinical-justification">Clinical justification *</FieldLabel>
            <Textarea id="pa-clinical-justification"
              value={formData.clinicalJustification}
              onChange={(e) => setFormData(prev => ({ ...prev, clinicalJustification: e.target.value }))}
              placeholder="Enter clinical justification for prior authorization..."
              className={`min-h-[100px] ${errors.clinicalJustification ? "border-destructive" : ""}`}
            />
            {errors.clinicalJustification && (
              <p className="mt-1 text-sm text-critical">{errors.clinicalJustification}</p>
            )}
          </div>

          <div>
            <FieldLabel htmlFor="pa-authorization-number">Authorization number</FieldLabel>
            <Input id="pa-authorization-number"
              value={formData.authorizationNumber}
              onChange={(e) => setFormData(prev => ({ ...prev, authorizationNumber: e.target.value }))}
              placeholder="Enter authorization number (if available)"
            />
          </div>
        </FormSection>

        <StillNeeded errors={errors} />
        <DownloadAction slot={actionsSlot} disabled={!isFormValid} busy={isGeneratingPDF} onClick={handleGeneratePDF} />
    </div>
  );
} 