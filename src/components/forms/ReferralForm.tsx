'use client';

import React, { useState, useEffect } from 'react';
import { DownloadAction, FieldLabel, FormSection, StillNeeded } from '@/components/forms/FormParts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Plus, X } from '@phosphor-icons/react';
import FHIRResourceSelector from '@/components/ui/FHIRResourceSelector';
import { EditableTextField } from '@/components/ui/editable';
import { ReferralService, REFERRAL_RESOURCE_TYPES, SPECIALTY_TYPES } from '@/lib/forms/referralService';
import { PDFGenerator } from '@/lib/forms/pdfGenerator';
import { Patient, Encounter, Diagnosis, LabResult, ReferralFormData, FormValidationResult } from '@/lib/types';
import { toast } from '@/hooks/use-toast';

interface ReferralFormProps {
  patient: Patient;
  encounter: Encounter;
  diagnoses: Diagnosis[];
  labResults?: LabResult[];
  onSave: (data: ReferralFormData) => Promise<void>;
  onGeneratePDF: (data: ReferralFormData) => Promise<void>;
  /** Where the download goes: the dialog's footer. */
  actionsSlot?: HTMLElement | null;
}

export default function ReferralForm({
  patient,
  encounter,
  diagnoses,
  labResults = [],
  onSave,
  onGeneratePDF,
  actionsSlot,
}: ReferralFormProps) {
  const [formData, setFormData] = useState<ReferralFormData>(() =>
    ReferralService.autoPopulateForm(patient || {} as Patient, encounter || {} as Encounter, diagnoses || [], labResults)
  );
  
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  
  useEffect(() => {
    if (patient && encounter) {
      setFormData(ReferralService.autoPopulateForm(patient, encounter, diagnoses || [], labResults));
    }
  }, [patient, encounter, diagnoses, labResults]);

  // Validate on form data changes
  useEffect(() => {
    const validation = ReferralService.validateForm(formData);
    setErrors(validation.errors);
  }, [formData]);

  const handleInputChange = (section: keyof ReferralFormData, field: string, value: any) => {
    if (section === 'requestedEvaluation') {
      setFormData(prev => ({ ...prev, requestedEvaluation: value }));
    } else if (section === 'additionalNotes') {
      setFormData(prev => ({ ...prev, additionalNotes: value }));
    } else {
      setFormData(prev => ({
        ...prev,
        [section]: {
          ...prev[section] as any,
          [field]: value
        }
      }));
    }
  };

  const handleGeneratePDF = async () => {
    const validation = ReferralService.validateForm(formData);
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
      const pdfData = ReferralService.preparePDFData(formData);
      
      // Generate HTML file using PDFGenerator
      const blob = await PDFGenerator.generateReferralPDF(pdfData);
      
      // Download the HTML file
      const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
      const filename = `referral_${formData.patientInformation.name.replace(/\s+/g, '_')}_${timestamp}.html`;
      PDFGenerator.downloadBlob(blob, filename);
      
      toast({
        title: "Form Downloaded Successfully", 
        description: "Referral form has been downloaded as HTML file",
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

  const addRequestedEvaluation = () => {
    const updatedEvaluations = [...formData.requestedEvaluation, ''];
    handleInputChange('requestedEvaluation', '', updatedEvaluations);
  };

  const removeRequestedEvaluation = (index: number) => {
    const updatedEvaluations = formData.requestedEvaluation.filter((_, i) => i !== index);
    handleInputChange('requestedEvaluation', '', updatedEvaluations);
  };

  const updateRequestedEvaluation = (index: number, value: string) => {
    const updatedEvaluations = [...formData.requestedEvaluation];
    updatedEvaluations[index] = value;
    handleInputChange('requestedEvaluation', '', updatedEvaluations);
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
          resourceTypes={REFERRAL_RESOURCE_TYPES}
          placeholder="Select referral type"
        />

        {/* Patient Information */}
        <FormSection title="Patient information">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel htmlFor="ref-patient-name">Patient name *</FieldLabel>
              <Input id="ref-patient-name"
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
              <FieldLabel htmlFor="ref-date-of-birth">Date of birth *</FieldLabel>
              <Input id="ref-date-of-birth"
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
              <FieldLabel htmlFor="ref-gender">Gender</FieldLabel>
              <Input id="ref-gender"
                value={formData.patientInformation.gender}
                onChange={(e) => handleInputChange('patientInformation', 'gender', e.target.value)}
                placeholder="Enter gender"
              />
            </div>

            <div>
              <FieldLabel htmlFor="ref-contact-phone">Contact phone</FieldLabel>
              <Input id="ref-contact-phone"
                value={formData.patientInformation.contactPhone}
                onChange={(e) => handleInputChange('patientInformation', 'contactPhone', e.target.value)}
                placeholder="Enter contact phone"
              />
            </div>

            <div>
              <FieldLabel htmlFor="ref-insurance">Insurance</FieldLabel>
              <Input id="ref-insurance"
                value={formData.patientInformation.insurance}
                onChange={(e) => handleInputChange('patientInformation', 'insurance', e.target.value)}
                placeholder="Enter insurance information"
              />
            </div>

            <div>
              <FieldLabel htmlFor="ref-address">Address</FieldLabel>
              <Input id="ref-address"
                value={formData.patientInformation.address}
                onChange={(e) => handleInputChange('patientInformation', 'address', e.target.value)}
                placeholder="Enter patient address"
              />
            </div>
          </div>
        </FormSection>

        {/* Referring Provider Information */}
        <FormSection title="Referring provider information">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel htmlFor="ref-provider-name" missing={!!errors.providerName}>Provider name</FieldLabel>
              <Input id="ref-provider-name"
                value={formData.referringProvider.name}
                onChange={(e) => handleInputChange('referringProvider', 'name', e.target.value)}
                placeholder="Enter provider name"
              />
              {errors.providerName && (
                <p className="mt-1 text-sm text-flag">{errors.providerName}</p>
              )}
            </div>

            <div>
              <FieldLabel htmlFor="ref-npi-number" missing={!!errors.providerNPI}>NPI number</FieldLabel>
              <Input id="ref-npi-number"
                value={formData.referringProvider.npi}
                onChange={(e) => handleInputChange('referringProvider', 'npi', e.target.value)}
                placeholder="Enter NPI number"
              />
              {errors.providerNPI && (
                <p className="mt-1 text-sm text-flag">{errors.providerNPI}</p>
              )}
            </div>

            <div>
              <FieldLabel htmlFor="ref-facility">Facility</FieldLabel>
              <Input id="ref-facility"
                value={formData.referringProvider.facility}
                onChange={(e) => handleInputChange('referringProvider', 'facility', e.target.value)}
                placeholder="Enter facility name"
              />
            </div>

            <div>
              <FieldLabel htmlFor="ref-contact-phone-2">Contact phone</FieldLabel>
              <Input id="ref-contact-phone-2"
                value={formData.referringProvider.contactPhone}
                onChange={(e) => handleInputChange('referringProvider', 'contactPhone', e.target.value)}
                placeholder="Enter contact phone"
              />
            </div>

            <div>
              <FieldLabel htmlFor="ref-contact-email">Contact email</FieldLabel>
              <Input id="ref-contact-email"
                value={formData.referringProvider.contactEmail}
                onChange={(e) => handleInputChange('referringProvider', 'contactEmail', e.target.value)}
                placeholder="Enter contact email"
              />
            </div>
          </div>
        </FormSection>

        {/* Specialist Information */}
        <FormSection title="Specialist information">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel>Specialty type *</FieldLabel>
              <Select
                value={formData.specialist.type}
                onValueChange={(value) => handleInputChange('specialist', 'type', value)}
              >
                <SelectTrigger className={errors.specialtyType ? "border-destructive" : ""}>
                  <SelectValue placeholder="Select specialty" />
                </SelectTrigger>
                <SelectContent>
                  {SPECIALTY_TYPES.map((specialty) => (
                    <SelectItem key={specialty} value={specialty}>
                      {specialty}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.specialtyType && (
                <p className="mt-1 text-sm text-critical">{errors.specialtyType}</p>
              )}
            </div>

            <div>
              <FieldLabel htmlFor="ref-preferred-facility" missing={!!errors.specialistFacility}>Preferred facility</FieldLabel>
              <Input id="ref-preferred-facility"
                value={formData.specialist.facility}
                onChange={(e) => handleInputChange('specialist', 'facility', e.target.value)}
                placeholder="Enter preferred facility"
              />
              {errors.specialistFacility && (
                <p className="mt-1 text-sm text-flag">{errors.specialistFacility}</p>
              )}
            </div>

            <div>
              <FieldLabel htmlFor="ref-preferred-provider">Preferred provider</FieldLabel>
              <Input id="ref-preferred-provider"
                value={formData.specialist.preferredProvider}
                onChange={(e) => handleInputChange('specialist', 'preferredProvider', e.target.value)}
                placeholder="Enter preferred provider name"
              />
            </div>
          </div>
        </FormSection>

        {/* Referral Reason */}
        <FormSection title="Referral reason">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel>Primary diagnosis *</FieldLabel>
              <EditableTextField
                value={formData.referralReason.diagnosis}
                onSave={async (value) => Promise.resolve(handleInputChange('referralReason', 'diagnosis', value))}
                placeholder="Enter primary diagnosis"
                displayClassName={errors.diagnosis ? "text-destructive" : "text-sm"}
              />
              {errors.diagnosis && (
                <p className="mt-1 text-sm text-critical">{errors.diagnosis}</p>
              )}
            </div>

            <div>
              <FieldLabel htmlFor="ref-icd-10-code">ICD-10 code</FieldLabel>
              <Input id="ref-icd-10-code"
                value={formData.referralReason.diagnosisCode}
                onChange={(e) => handleInputChange('referralReason', 'diagnosisCode', e.target.value)}
                placeholder="Enter ICD-10 code"
              />
            </div>

            <div className="sm:col-span-2">
              <FieldLabel>Reason for referral *</FieldLabel>
              <EditableTextField
                value={formData.referralReason.reasonForReferral}
                onSave={async (value) => Promise.resolve(handleInputChange('referralReason', 'reasonForReferral', value))}
                placeholder="Enter detailed reason for referral..."
                multiline
                displayClassName={errors.reasonForReferral ? "text-destructive" : "text-sm"}
              />
              {errors.reasonForReferral && (
                <p className="mt-1 text-sm text-critical">{errors.reasonForReferral}</p>
              )}
            </div>

            <div>
              <FieldLabel>Urgency level</FieldLabel>
              <Select
                value={formData.referralReason.urgency}
                onValueChange={(value) => handleInputChange('referralReason', 'urgency', value)}
              >
                <SelectTrigger>
                  <SelectValue />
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

        {/* Clinical Information */}
        <FormSection title="Clinical information">
          
          <div>
            <FieldLabel missing={!!errors.clinicalHistory}>History of present illness</FieldLabel>
            <EditableTextField
              value={formData.clinicalInformation.historyOfPresentIllness}
              onSave={async (value) => Promise.resolve(handleInputChange('clinicalInformation', 'historyOfPresentIllness', value))}
              placeholder="Enter history of present illness..."
              multiline
              displayClassName="text-sm"
            />
            {errors.clinicalHistory && (
              <p className="mt-1 text-sm text-flag">{errors.clinicalHistory}</p>
            )}
          </div>

          {/* Current Medications */}
          <div>
            <FieldLabel>Current medications</FieldLabel>
            <div className="flex flex-wrap gap-2 min-h-8">
              {formData.clinicalInformation.currentMedications.map((medication, index) => (
                <Badge key={index} variant="outline" className="text-sm">
                  {medication}
                </Badge>
              ))}
              {formData.clinicalInformation.currentMedications.length === 0 && (
                <span className="text-sm text-muted-foreground ">No current medications</span>
              )}
            </div>
          </div>

          {/* Allergies */}
          <div>
            <FieldLabel>Allergies</FieldLabel>
            <div className="flex flex-wrap gap-2 min-h-8">
              {formData.clinicalInformation.allergies.map((allergy, index) => (
                <Badge key={index} variant="destructive" className="text-sm">
                  {allergy}
                </Badge>
              ))}
              {formData.clinicalInformation.allergies.length === 0 && (
                <span className="text-sm text-muted-foreground ">No known allergies</span>
              )}
            </div>
          </div>
        </FormSection>

        {/* Requested Evaluation */}
        <FormSection title="Requested evaluation">
          <div className="space-y-2">
            {formData.requestedEvaluation.map((evaluation, index) => (
              <div key={index} className="flex gap-2 items-center">
                <Input
                  value={evaluation}
                  onChange={(e) => updateRequestedEvaluation(index, e.target.value)}
                  placeholder="Enter requested evaluation"
                  className="flex-1"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => removeRequestedEvaluation(index)}
                  aria-label="Remove evaluation"
                  title="Remove"
                  className="h-10 w-10 p-0"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button
              variant="outline"
              size="sm"
              onClick={addRequestedEvaluation}
              className="flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              Add evaluation
            </Button>
          </div>
        </FormSection>

        {/* Additional Notes */}
        <div>
          <FieldLabel>Additional notes</FieldLabel>
          <EditableTextField
            value={formData.additionalNotes}
            onSave={async (value) => Promise.resolve(handleInputChange('additionalNotes', '', value))}
            placeholder="Enter any additional notes for the specialist..."
            multiline
            displayClassName="text-sm"
          />
        </div>
        <StillNeeded errors={errors} />
        <DownloadAction slot={actionsSlot} disabled={!isFormValid} busy={isGeneratingPDF} onClick={handleGeneratePDF} />
    </div>
  );
} 