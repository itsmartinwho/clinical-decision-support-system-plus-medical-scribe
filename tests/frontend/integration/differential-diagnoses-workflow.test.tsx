import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ConsultationPanel from '@/components/modals/ConsultationPanel';
import { supabaseDataService } from '@/lib/supabaseDataService';
import { clearConsultationDraft } from '@/lib/consultationDraftStore';
import type { Patient } from '@/lib/types';

// Render the portal in place
vi.mock('react-dom', async () => ({
  ...(await vi.importActual<typeof import('react-dom')>('react-dom')),
  createPortal: (children: React.ReactNode) => children,
}));

vi.mock('@/lib/supabaseDataService', () => ({
  supabaseDataService: {
    getPatientEncounters: vi.fn(() => []),
    createNewEncounter: vi.fn(async (patientId: string) => ({
      id: 'encounter-1',
      encounterIdentifier: 'encounter-1',
      patientId,
      scheduledStart: new Date().toISOString(),
      scheduledEnd: new Date().toISOString(),
    })),
    permanentlyDeleteEncounter: vi.fn(async () => {}),
    updateEncounterTranscript: vi.fn(async () => {}),
    savePrimaryDiagnosis: vi.fn(async () => {}),
    updateEncounterTreatments: vi.fn(async () => {}),
    updateEncounterSOAPNote: vi.fn(async () => {}),
  },
}));

vi.mock('@/hooks/useRichContentEditor', () => ({
  useRichContentEditor: () => ({ content: null, isLoading: false, saveContent: vi.fn() }),
}));

vi.mock('@/components/ui/rich-text-editor', () => ({
  RichTextEditor: ({ content, onContentChange, placeholder }: { content: string; onContentChange: (v: string) => void; placeholder: string }) => (
    <input placeholder={placeholder} value={content || ''} onChange={(e) => onContentChange(e.target.value)} />
  ),
}));

const mockPatient: Patient = {
  id: 'patient-1',
  firstName: 'John',
  lastName: 'Doe',
  gender: 'Male',
  dateOfBirth: '1980-01-01',
};

const mockDifferentialDiagnoses = [
  {
    name: 'Rheumatoid Arthritis',
    likelihood: 'High',
    likelihoodPercentage: 85,
    keyFactors: 'Joint pain, morning stiffness, positive RF',
    explanation: 'Patient presents with symmetric joint pain and positive rheumatoid factor',
    supportingEvidence: ['Positive rheumatoid factor', 'Symmetric joint involvement'],
    icdCodes: [{ code: 'M05.79', description: 'RA with RF, multiple sites' }]
  },
  {
    name: 'Osteoarthritis',
    likelihood: 'Medium',
    likelihoodPercentage: 60,
    keyFactors: 'Age-related joint wear',
    explanation: 'Degenerative joint disease',
    supportingEvidence: ['Age > 50', 'Joint space narrowing'],
    icdCodes: [{ code: 'M15.9', description: 'Polyosteoarthritis, unspecified' }]
  }
];

const mockFinalDiagnosis = {
  diagnosisName: 'Rheumatoid Arthritis',
  diagnosisCode: 'M05.79',
  confidence: 0.85,
  supportingEvidence: ['Positive RF', 'Symmetric involvement'],
  reasoningExplanation: 'Based on clinical presentation and lab results, RA is most likely',
  differentialDiagnoses: mockDifferentialDiagnoses,
  recommendedTests: ['Anti-CCP antibodies', 'ESR'],
  recommendedTreatments: ['Methotrexate 15mg weekly', 'Folic acid 5mg weekly'],
  clinicalTrialMatches: []
};

const TRANSCRIPT = 'Patient complains of joint pain and morning stiffness';
const NOTE = { subjective: 'Joint pain.', objective: 'Swollen hands.', assessment: 'Likely RA.', plan: 'Start methotrexate.' };

const ok = (body: unknown) => ({ ok: true, json: async () => body });
const failed = { ok: false, statusText: 'Internal Server Error', json: async () => ({}) };
const mockFetch = vi.fn();
/** Answers by address: the panel also asks for transcription and for alerts. */
const answer = (routes: Record<string, () => unknown>) =>
  mockFetch.mockImplementation(async (url: string) => (routes[url] ?? (() => failed))());

const DIFFERENTIALS = '/api/clinical-engine/differential-diagnoses';
const ENGINE = '/api/clinical-engine';

async function writeNote(onClose = vi.fn()) {
  render(<ConsultationPanel isOpen onClose={onClose} patient={mockPatient} />);
  // There is no speech service here, so the visit opens on the page to type on
  fireEvent.change(await screen.findByRole('textbox', { name: 'Transcript' }, { timeout: 4000 }), { target: { value: TRANSCRIPT } });
  fireEvent.click(screen.getByRole('button', { name: 'Write note' }));
  await screen.findByRole('tab', { name: 'Summary' });
}

describe('a visit, from its transcript to the record', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
    vi.stubGlobal('fetch', mockFetch);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('navigator', { ...navigator, mediaDevices: { getUserMedia: async () => ({ getTracks: () => [] }) } });
    vi.stubGlobal('MediaRecorder', class { state = 'inactive'; });
    for (const id of ['', '-encounter-1', '-booked']) clearConsultationDraft(`consultation-draft-patient-1${id}`);
  });

  it('writes the note, the diagnosis and what else it might be', async () => {
    answer({ [DIFFERENTIALS]: () => ok({ differentialDiagnoses: mockDifferentialDiagnoses }), [ENGINE]: () => ok({ diagnosticResult: mockFinalDiagnosis, soapNote: NOTE }) });
    await writeNote();

    expect(await screen.findByText('Joint pain.')).toBeInTheDocument();
    expect(screen.getByText('Rheumatoid Arthritis')).toBeInTheDocument();
    expect(screen.getByText('85%')).toBeInTheDocument();
    expect(screen.getByText('Methotrexate 15mg weekly')).toBeInTheDocument();

    expect(screen.queryByText('Osteoarthritis')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Less likely/ }));
    const other = screen.getByText('Osteoarthritis').closest('li')!;
    expect(within(other).getByText('60%')).toBeInTheDocument();
    expect(within(other).getByText('M15.9')).toBeInTheDocument();

    const request = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ patientId: 'patient-1', encounterId: 'encounter-1', transcript: TRANSCRIPT }) };
    expect(mockFetch).toHaveBeenCalledWith(DIFFERENTIALS, request);
    expect(mockFetch).toHaveBeenCalledWith(ENGINE, request);
  });

  it('shows the differentials while the rest is still being written', async () => {
    let finish = (_: unknown) => {};
    answer({ [DIFFERENTIALS]: () => ok({ differentialDiagnoses: mockDifferentialDiagnoses }), [ENGINE]: () => new Promise((resolve) => { finish = resolve; }) });
    await writeNote();

    expect(await screen.findByRole('button', { name: /Other possibilities/ })).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Writing the note' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save visit' })).toBeDisabled();

    finish(ok({ diagnosticResult: mockFinalDiagnosis }));
    expect(await screen.findByText('Rheumatoid Arthritis')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save visit' })).toBeEnabled();
  });

  it('can be tried again, or written by hand, when the engine fails', async () => {
    answer({});
    await writeNote();
    expect(await screen.findByText('The note could not be written.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit note' })).toBeInTheDocument();

    answer({ [DIFFERENTIALS]: () => ok({}), [ENGINE]: () => ok({ diagnosticResult: mockFinalDiagnosis, soapNote: NOTE }) });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Joint pain.')).toBeInTheDocument();
  });

  it('saves the note as edited', async () => {
    answer({ [DIFFERENTIALS]: () => ok({}), [ENGINE]: () => ok({ diagnosticResult: mockFinalDiagnosis, soapNote: NOTE }) });
    const onClose = vi.fn();
    await writeNote(onClose);
    await screen.findByText('Joint pain.');
    fireEvent.click(screen.getByRole('button', { name: 'Edit note' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Objective' }), { target: { value: 'Swollen wrists.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save visit' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(supabaseDataService.updateEncounterTranscript).toHaveBeenCalledWith('patient-1', 'patient-1_encounter-1', TRANSCRIPT);
    expect(supabaseDataService.savePrimaryDiagnosis).toHaveBeenCalledWith('patient-1', 'encounter-1', 'Rheumatoid Arthritis');
    expect(supabaseDataService.updateEncounterSOAPNote).toHaveBeenCalledWith('patient-1', 'patient-1_encounter-1', expect.stringContaining('O: Swollen wrists.'));
    expect(supabaseDataService.permanentlyDeleteEncounter).not.toHaveBeenCalled();
  });

  it('gives a draft back to its own visit, and to no other', () => {
    answer({});
    const visit = (id: string) => ({ id, encounterIdentifier: id, patientId: 'patient-1', scheduledStart: new Date().toISOString() }) as never;
    const open = (id: string) => render(<ConsultationPanel isOpen onClose={vi.fn()} patient={mockPatient} selectedEncounter={visit(id)} />);
    const first = open('booked');
    fireEvent.click(screen.getByRole('button', { name: /edit/i }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Transcript' }), { target: { value: TRANSCRIPT } });
    first.unmount();

    const other = open('encounter-1');
    expect(screen.queryByText(/joint pain/)).not.toBeInTheDocument();
    other.unmount();
    open('booked');
    expect(screen.getAllByText(/joint pain/).length).toBeGreaterThan(0);
  });

  it('asks before discarding, and deletes only a visit it made', async () => {
    answer({});
    const onClose = vi.fn();
    const { unmount } = render(<ConsultationPanel isOpen onClose={onClose} patient={mockPatient} />);
    fireEvent.change(await screen.findByRole('textbox', { name: 'Transcript' }, { timeout: 4000 }), { target: { value: TRANSCRIPT } });
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(await screen.findByRole('button', { name: 'Discard' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(supabaseDataService.permanentlyDeleteEncounter).toHaveBeenCalledWith('patient-1', 'encounter-1');
    unmount();

    vi.mocked(supabaseDataService.permanentlyDeleteEncounter).mockClear();
    onClose.mockClear();
    const booked = { id: 'booked', encounterIdentifier: 'booked', patientId: 'patient-1', scheduledStart: new Date().toISOString(), reasonDisplayText: 'Knee pain' };
    render(<ConsultationPanel isOpen onClose={onClose} patient={mockPatient} selectedEncounter={booked as never} />);
    expect(await screen.findByText('Knee pain')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(supabaseDataService.permanentlyDeleteEncounter).not.toHaveBeenCalled();
  });
});
