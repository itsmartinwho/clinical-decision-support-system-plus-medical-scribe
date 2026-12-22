'use client';

import React, { useEffect, useState, forwardRef, useMemo } from 'react';
import { Dialog, DialogContent, DraggableDialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import PatientPicker from '@/components/modals/PatientPicker';
import { useRouter } from 'next/navigation';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { format } from 'date-fns';
import { Microphone } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';
import { supabaseDataService } from '@/lib/supabaseDataService';
import type { Encounter, Patient } from '@/lib/types';
import { ModalDragAndMinimizeConfig } from '@/types/modal';

interface Props {
  /** Controls open state from parent */
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onConsultationCreated?: (patient: Patient | null, newEncounter: Encounter | null) => void;
  /** Enable draggable functionality */
  draggable?: boolean;
  /** Allow dragging behavior (separate from modal functionality) */
  allowDragging?: boolean;
  /** Configuration for drag and minimize behavior */
  draggableConfig?: ModalDragAndMinimizeConfig;
}

const CONTROL = 'h-11 w-full rounded-xl border border-input bg-card px-3.5 text-base text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-[0.9375rem]';

/** A date field in the form's own look. */
const StyledDatePicker = forwardRef<DatePicker, React.ComponentProps<typeof DatePicker> & { id: string }>(({ id, ...props }, ref) => (
  <DatePicker ref={ref} {...props} id={id} className={CONTROL} wrapperClassName="w-full" popperClassName="z-[60]" showMonthDropdown showYearDropdown dropdownMode="select" autoComplete="off" />
));
StyledDatePicker.displayName = 'StyledDatePicker';

function Field({ id, label, required, error, children }: { id?: string; label: string; required?: boolean; error?: boolean; children: React.ReactNode }) {
  const Tag = id ? 'label' : 'p';
  return (
    <div className="min-w-0">
      <Tag {...(id ? { htmlFor: id } : {})} className="mb-1.5 block text-sm font-medium text-ink-2">
        {label}{required ? <span className="text-critical" aria-hidden> *</span> : null}
        {error ? <span role="alert" className="ml-2 text-critical">Required field</span> : null}
      </Tag>
      {children}
    </div>
  );
}

export default function NewConsultationModal({ open, onOpenChange, onConsultationCreated, draggable, allowDragging, draggableConfig }: Props) {
  const [tab, setTab] = useState<'existing' | 'new'>('existing');
  const router = useRouter();

  // Existing patients search
  const [allPatients, setAllPatients] = useState<Patient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);

  // New patient form
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState('');
  const [dob, setDob] = useState<Date | null>(null);

  // Shared fields
  const [reason, setReason] = useState('');
  const [scheduledDate, setScheduledDate] = useState<Date | null>(null);
  const [duration, setDuration] = useState<number | null>(null);

  // Validation
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  // Reset form when modal closes
  useEffect(() => {
    if (!open) {
      // Reset all form state
      setTab('existing');
      setSelectedPatient(null);
      setFirstName('');
      setLastName('');
      setGender('');
      setDob(null);
      setReason('');
      setScheduledDate(null);
      setDuration(null);
      setErrors({});
      setShake(false);
      setIsCreating(false);
    }
  }, [open]);

  useEffect(() => {
    const loadInitialData = async () => {
      if (open) { // Only run if modal is open
        try {
          if (supabaseDataService.getAllPatients().length === 0) {
            await supabaseDataService.loadPatientData();
          }
          setAllPatients(supabaseDataService.getAllPatients());
        } catch (e) {
          setLoadError(e instanceof Error ? e.message : String(e));
        }
        // Removed the creation logic from here, it's handled by handleCreate
      }
    };
    loadInitialData();
  }, [open]); // Only dependent on 'open'

  const handleCreate = async () => {
    // Prevent double-clicking
    if (isCreating) return;
    
    // reset errors
    const newErrors: Record<string, boolean> = {};
    if (tab === 'existing') {
      if (!selectedPatient) newErrors.selectedPatient = true;
    } else {
      if (!firstName.trim()) newErrors.firstName = true;
      if (!lastName.trim()) newErrors.lastName = true;
      if (!gender) newErrors.gender = true;
    }
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) {
      // trigger shake animation
      setShake(true);
      setTimeout(() => setShake(false), 600);
      return;
    }
    try {
      setIsCreating(true);
      setLoadError(null);
      let createdPatient: Patient | null = null;
      let createdEncounter: Encounter | null = null;

      if (tab === 'existing') {
        if (!selectedPatient) return;
        const enc = await supabaseDataService.createNewEncounter(selectedPatient.id, {
          reason: reason || undefined,
          scheduledStart: scheduledDate ? scheduledDate.toISOString() : undefined,
          duration: duration || undefined,
        });
        createdPatient = selectedPatient;
        createdEncounter = enc;
        
        // Close the modal FIRST to reset its state
        onOpenChange(false);
        
        // Navigate to the patient page with the new encounter and auto-start transcription
        router.push(`/patients/${selectedPatient.id}?tab=consultation&encounterId=${enc.id}&autoStartTranscription=true`);
        
        // Don't call onConsultationCreated after navigation to prevent double navigation
        return;
      } else {
        const { patient, encounter } = await supabaseDataService.createNewPatientWithEncounter(
          { firstName, lastName, gender, dateOfBirth: dob ? format(dob, 'yyyy-MM-dd') : undefined },
          { reason: reason || undefined, scheduledStart: scheduledDate ? scheduledDate.toISOString() : undefined, duration: duration || undefined }
        );
        createdPatient = patient;
        createdEncounter = encounter;
        
        // Close the modal FIRST to reset its state
        onOpenChange(false);
        
        // Navigate to the patient page with the new encounter and auto-start transcription
        router.push(`/patients/${patient.id}?tab=consultation&encounterId=${encounter.id}&autoStartTranscription=true`);
        
        // Don't call onConsultationCreated after navigation to prevent double navigation
        return;
      }
    } catch (e) {
      console.error('Failed to create consultation', e);
      setLoadError('The consultation could not be started. Try again.');
    } finally {
      setIsCreating(false);
    }
  };

  // Stable draggable config to prevent infinite loops
  const stableDraggableConfig = useMemo(() => {
    if (!draggable || !draggableConfig) return undefined;
    
    // Return a stable config object
    return {
      id: draggableConfig.id,
      title: draggableConfig.title || 'New consultation',
      icon: draggableConfig.icon,
      persistent: draggableConfig.persistent ?? false,
      defaultPosition: draggableConfig.defaultPosition,
    };
  }, [
    draggable, 
    draggableConfig?.id, 
    draggableConfig?.title, 
    draggableConfig?.persistent,
    draggableConfig?.icon,
    // Note: Not including defaultPosition since it can contain unstable window calculations
  ]);

  const visitFields = (reasonId: string) => (
    <>
      <Field id={reasonId} label="Reason for the visit">
        <Textarea id={reasonId} placeholder="Knee pain, follow-up..." value={reason} onChange={(e) => setReason(e.target.value)} rows={2} className="min-h-[4.5rem] rounded-xl px-3.5 text-base md:text-[0.9375rem]" />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field id={`${reasonId}-when`} label="Date and time">
          <StyledDatePicker
            id={`${reasonId}-when`}
            placeholderText="Now"
            selected={scheduledDate}
            onChange={(d: Date | null) => setScheduledDate(d)}
            showTimeSelect
            timeInputLabel="Time:"
            dateFormat="MM/dd/yyyy, h:mm aa"
            timeIntervals={1}
          />
        </Field>
        <Field id={`${reasonId}-duration`} label="Duration">
          <select id={`${reasonId}-duration`} value={duration || ''} onChange={(e) => setDuration(e.target.value ? parseInt(e.target.value) : null)} className={cn(CONTROL, !duration && 'text-muted-foreground')}>
            <option value="" disabled>Select duration</option>
            {Array.from({ length: 24 }, (_, i) => (i + 1) * 5).map((minutes) => <option key={minutes} value={minutes}>{minutes} min</option>)}
          </select>
        </Field>
      </div>
    </>
  );

  const body = (
    <>
      <DialogHeader className="shrink-0 px-5 pb-4 pt-5 sm:px-7 sm:pt-6">
        <DialogTitle>New consultation</DialogTitle>
        {loadError ? <p role="alert" className="text-sm text-critical">{loadError}</p> : null}
      </DialogHeader>
      <Tabs value={tab} onValueChange={(v) => setTab(v as 'existing' | 'new')} className="min-h-0 w-full flex-1 overflow-y-auto px-5 pb-6 sm:px-7">
        <TabsList className="mb-4 h-auto w-full !rounded-full">
          <TabsTrigger value="existing" className="h-10 flex-1 !rounded-full">Existing patient</TabsTrigger>
          <TabsTrigger value="new" className="h-10 flex-1 !rounded-full">New patient</TabsTrigger>
        </TabsList>

        <TabsContent value="existing" className="space-y-4">
          <Field label="Patient" required error={errors.selectedPatient}>
            <PatientPicker patients={allPatients} selected={selectedPatient} onSelect={setSelectedPatient} invalid={errors.selectedPatient} />
          </Field>
          {visitFields('consultReason')}
        </TabsContent>

        <TabsContent value="new" className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="newFirstName" label="First name" required error={errors.firstName}>
              <Input id="newFirstName" placeholder="First name" value={firstName} onChange={(e) => setFirstName(e.target.value)} className={CONTROL} />
            </Field>
            <Field id="newLastName" label="Last name" required error={errors.lastName}>
              <Input id="newLastName" placeholder="Last name" value={lastName} onChange={(e) => setLastName(e.target.value)} className={CONTROL} />
            </Field>
            <Field id="newGender" label="Gender" required error={errors.gender}>
              <select id="newGender" value={gender} onChange={(e) => setGender(e.target.value)} className={cn(CONTROL, !gender && 'text-muted-foreground')}>
                <option value="" disabled>Select gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </Field>
            <Field id="newDob" label="Date of birth">
              <StyledDatePicker id="newDob" placeholderText="dd/mm/yyyy" selected={dob} onChange={(d: Date | null) => setDob(d)} dateFormat="dd/MM/yyyy" maxDate={new Date()} />
            </Field>
          </div>
          {visitFields('consultReasonSm')}
        </TabsContent>
      </Tabs>

      <div className="flex shrink-0 justify-end gap-2 border-t border-hairline px-5 py-3 sm:px-7">
        <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button
          iconLeft={<Microphone weight="fill" />}
          onClick={handleCreate}
          onFocus={(e) => {
            // Focus moved here as the dialog closes must not press it
            if (!open) e.target.blur();
          }}
          disabled={isCreating}
        >
          {isCreating ? 'Starting' : 'Start consultation'}
        </Button>
      </div>
    </>
  );

  const shell = {
    'aria-describedby': undefined,
    onCloseAutoFocus: (e: Event) => e.preventDefault(),
    onOpenAutoFocus: (e: Event) => e.preventDefault(),
    className: cn('flex max-w-xl flex-col gap-0 overflow-hidden p-0 sm:min-w-0 sm:p-0', shake && 'animate-shake'),
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {draggable || stableDraggableConfig ? (
        <DraggableDialogContent {...shell} draggable={draggable && open} allowDragging={allowDragging} draggableConfig={stableDraggableConfig}>{body}</DraggableDialogContent>
      ) : <DialogContent {...shell}>{body}</DialogContent>}
    </Dialog>
  );
}
