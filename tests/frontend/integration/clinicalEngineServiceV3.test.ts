import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ClinicalEngineServiceV3 } from '@/lib/clinicalEngineServiceV3';
import { supabaseDataService } from '@/lib/supabaseDataService';
import OpenAI from 'openai';

// Mock OpenAI
vi.mock('openai', () => {
  const mockOpenAI = {
    chat: {
      completions: {
        create: vi.fn(),
      },
    },
  };
  // @ts-ignore
  return { default: vi.fn(() => mockOpenAI) };
});

// Mock supabaseDataService
vi.mock('@/lib/supabaseDataService', () => ({
  supabaseDataService: {
    getPatientData: vi.fn(),
  },
}));

// Mock getSupabaseClient
vi.mock('@/lib/supabaseClient', () => {
  const clientSpies = {} as any;

  clientSpies.from = vi.fn(() => clientSpies);
  clientSpies.select = vi.fn(() => clientSpies);
  clientSpies.insert = vi.fn().mockResolvedValue({ data: null, error: null });
  clientSpies.update = vi.fn(() => clientSpies);
  clientSpies.delete = vi.fn(() => clientSpies);
  clientSpies.eq = vi.fn(() => clientSpies);
  clientSpies.in = vi.fn(() => clientSpies);
  clientSpies.or = vi.fn(() => clientSpies);
  clientSpies.order = vi.fn(() => clientSpies);
  clientSpies.range = vi.fn(() => clientSpies);
  clientSpies.single = vi.fn().mockResolvedValue({ data: { id: 'mock-patient-uuid' }, error: null });
  clientSpies.then = (resolve: any, reject: any) =>
    Promise.resolve({ data: [], error: null, count: 0 }).then(resolve, reject);

  return { getSupabaseClient: vi.fn(() => clientSpies) };
});


describe('ClinicalEngineServiceV3 Integration Tests', () => {
  let engine: ClinicalEngineServiceV3;
  let mockOpenAICreateCompletion: any;
  let supabaseSpies: any; 

  beforeEach(() => {
    vi.clearAllMocks();
    engine = new ClinicalEngineServiceV3(); 
    supabaseSpies = engine['supabase'];
    supabaseSpies.from.mockImplementation(() => supabaseSpies);
    supabaseSpies.select.mockImplementation(() => supabaseSpies);
    supabaseSpies.insert.mockResolvedValue({ data: null, error: null });
    supabaseSpies.update.mockImplementation(() => supabaseSpies);
    supabaseSpies.delete.mockImplementation(() => supabaseSpies);
    supabaseSpies.eq.mockImplementation(() => supabaseSpies);
    supabaseSpies.in.mockImplementation(() => supabaseSpies);
    supabaseSpies.or.mockImplementation(() => supabaseSpies);
    supabaseSpies.order.mockImplementation(() => supabaseSpies);
    supabaseSpies.range.mockImplementation(() => supabaseSpies);
    supabaseSpies.single
      .mockResolvedValueOnce({ data: { id: 'mock-patient-uuid' }, error: null })
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValue({ data: {}, error: null }); 

    const mockOpenAIInstance = new OpenAI() as any; 
    mockOpenAICreateCompletion = mockOpenAIInstance.chat.completions.create;

    (supabaseDataService.getPatientData as vi.Mock).mockResolvedValue({
      patient: { id: 'TEST_PATIENT_001', firstName: 'Test', lastName: 'Patient', dateOfBirth: '1980-01-01', gender: 'Other' },
      encounters: [{
        encounter: { id: 'TEST_ENC_001', encounterIdentifier: 'TEST_ENC_001', transcript: 'Initial patient transcript.' }
      }],
    });
    
    mockOpenAICreateCompletion.mockImplementation(async (params: any) => {
      const systemMsg = params.messages?.[0]?.content || '';
      const userMsg = params.messages?.[1]?.content || params.messages?.[0]?.content || '';

      if (systemMsg.includes("create differential diagnoses")) {
        return {
          choices: [{ message: { content: JSON.stringify([
            { name: "Common Cold", probabilityDecimal: 85, likelihood: "High", keyFactors: "Fever, cough" },
            { name: "Flu", probabilityDecimal: 60, likelihood: "Medium", keyFactors: "Fever, cough, fatigue" }
          ])}}],
        };
      }
      if (systemMsg.includes("Extract a concise medical condition description")) {
        return { choices: [{ message: { content: "Viral respiratory infection" } }] };
      }
      if (systemMsg.includes("Extract the most appropriate ICD-10 code")) {
        return { choices: [{ message: { content: "J06.9" } }] };
      }
      if (systemMsg.includes("Extract a reason code")) {
        return { choices: [{ message: { content: "99213" } }] };
      }
      if (systemMsg.includes("Extract human-readable text explaining the reason")) {
        return { choices: [{ message: { content: "Office visit for acute illness" } }] };
      }
      if (userMsg.includes("Please provide evidence-based treatment recommendations")) {
        return { choices: [{ message: { content: "Oseltamivir 75mg BID for 5 days per CDC guidelines." } }] };
      }
      if (userMsg.includes("Please provide a comprehensive treatment plan")) {
        return {
          choices: [{ message: { content: JSON.stringify({
            treatments: [
              {
                medication: "Oseltamivir",
                dosage: "75mg BID for 5 days",
                rationale: "Antiviral therapy"
              }
            ],
            clinicalTrialMatches: []
          })}}],
        };
      }
      if (userMsg.includes("Please provide your primary diagnosis")) {
        return {
          choices: [{ message: { content: JSON.stringify({
            diagnosisName: "Influenza",
            diagnosisCode: "J11.1",
            confidence: 0.9,
            supportingEvidence: ["Fever, cough, fatigue", "Positive flu test (mocked)"],
            recommendedTests: ["Rest"],
            recommendedTreatments: ["Oseltamivir 75mg BID for 5 days"],
            clinicalTrialMatches: []
          })}}],
        };
      }
      if (userMsg.includes("SUBJECTIVE information")) {
        return { choices: [{ message: { content: "Patient reports 3 days of fever, cough, and fatigue." } }] };
      }
      if (userMsg.includes("OBJECTIVE information")) {
        return { choices: [{ message: { content: "Clinical exam consistent with acute viral syndrome." } }] };
      }
      return { choices: [{ message: { content: "{}" }}] };
    });
  });

  it('should run diagnostic pipeline and return a valid diagnosis', async () => {
    const result = await engine.runDiagnosticPipeline(
      'TEST_PATIENT_001',
      'TEST_PATIENT_001_TEST_ENC_001',
      'Patient presents with fever, cough, and fatigue for 3 days. No recent travel. No known sick contacts.'
    );

    expect(result.requestId).toBeDefined();
    expect(result.patientId).toBe('TEST_PATIENT_001');
    expect(result.diagnosticResult.diagnosisName).not.toBe('Clinical evaluation pending');
    expect(result.diagnosticResult.diagnosisName).toBe('Influenza');
    expect(result.diagnosticResult.confidence).toBe(0.9);
    expect(result.diagnosticResult.recommendedTreatments).toContain('Oseltamivir 75mg BID for 5 days - Antiviral therapy');
    expect(result.soapNote).toBeDefined();
    expect(result.soapNote?.assessment).toContain('Common Cold');

    expect(mockOpenAICreateCompletion).toHaveBeenCalledWith(expect.objectContaining({ model: "gpt-6-astra" }));
    expect(mockOpenAICreateCompletion).toHaveBeenCalledWith(expect.objectContaining({
      model: "gpt-6-astra",
      messages: expect.arrayContaining([expect.objectContaining({ content: expect.stringContaining("Please provide your primary diagnosis.") })])
    }));
    
    expect(supabaseDataService.getPatientData).toHaveBeenCalledWith('TEST_PATIENT_001');

    // Check the calls to `from`
    expect(supabaseSpies.from.mock.calls).toEqual(
      expect.arrayContaining([
        ['encounters'], // From generateAdditionalFields -> updateEncounterFields
        ['patients'],   // From saveResults -> getPatientUuid
        ['conditions'], // From saveResults
        ['differential_diagnoses'], // From saveResults (for delete then insert)
      ])
    );
    // More specific count for encounters as it's called multiple times
    const encounterFromCalls = supabaseSpies.from.mock.calls.filter((call: string[]) => call[0] === 'encounters');
    expect(encounterFromCalls.length).toBe(3);
    
    // Check calls to specific action methods
    expect(supabaseSpies.insert).toHaveBeenCalledTimes(2); // conditions, differential_diagnoses
    expect(supabaseSpies.update).toHaveBeenCalledTimes(2); // encounters (once in generateAdditionalFields, once in saveResults)
    expect(supabaseSpies.delete).toHaveBeenCalledTimes(1); // differential_diagnoses
    expect(supabaseSpies.select).toHaveBeenCalled();      // from getPatientUuid
    expect(supabaseSpies.single).toHaveBeenCalled();      // from getPatientUuid
    expect(supabaseSpies.eq).toHaveBeenCalled();          // Used with update, delete, and select().single()
  });

  it('should return fallback diagnosis if LLM calls fail to produce parsable content', async () => {
    mockOpenAICreateCompletion.mockResolvedValue({ choices: [{ message: { content: "This is not JSON" }}] });

    const result = await engine.runDiagnosticPipeline(
      'TEST_PATIENT_002',
      'TEST_PATIENT_002_TEST_ENC_002',
      'Patient has headache.'
    );
    
    expect(result.diagnosticResult.diagnosisName).toBe('Clinical evaluation pending');
    expect(result.diagnosticResult.confidence).toBe(0.5);
  });
});
