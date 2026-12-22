import { describe, expect, it } from 'vitest';
import { formatClock, heardInTranscript, highlightClinical, parseTranscript } from '@/lib/transcript';

describe('parseTranscript', () => {
  it('reads the seed transcripts: named clinicians, patients with asides, paragraphs', () => {
    const turns = parseTranscript(
      'Clinician (Dr. Ibarra): Buenas tardes, Dorothy.\n\nPatient (interpretado del español): Desde hace tres días.\nTomo paracetamol.\n\nClinician (Dr. Ibarra): Entiendo.',
    );
    expect(turns.map((t) => [t.role, t.speaker])).toEqual([
      ['clinician', 'Dr. Ibarra'],
      ['patient', 'Patient'],
      ['clinician', 'Dr. Ibarra'],
    ]);
    expect(turns[1].aside).toBe('interpretado del español');
    expect(turns[1].text).toBe('Desde hace tres días. Tomo paracetamol.');
    expect(turns[1].at).toBeGreaterThan(0);
    expect(turns[2].at).toBeGreaterThan(turns[1].at);
  });

  it('reads live transcription and keeps bracketed sections as notes', () => {
    const turns = parseTranscript('Speaker 0: How are you?\nSpeaker 1: Dizzy.\n[Physical Examination]\nGeneral: Alert\nHEENT: Dry mucous membranes\nDr. Chen: We need labs.');
    expect(turns.map((t) => t.role)).toEqual(['speaker', 'speaker', 'note', 'clinician']);
    expect(turns[2].speaker).toBe('Physical Examination');
    expect(turns[2].text).toBe('General: Alert\nHEENT: Dry mucous membranes');
  });

  it('reads the HTML the transcript editor saves', () => {
    const turns = parseTranscript('<p>Speaker 0: Any allergies?</p><p>Speaker 1: Penicillin &amp; latex.</p>');
    expect(turns.map((t) => t.text)).toEqual(['Any allergies?', 'Penicillin & latex.']);
  });

  it('uses timestamps the transcript gives', () => {
    const turns = parseTranscript('[01:05] Patient: Since Monday.');
    expect(turns[0]).toMatchObject({ at: 65, estimated: false });
    expect(formatClock(65)).toBe('01:05');
  });
});

describe('highlightClinical', () => {
  it('marks measurements, medications and red flags without overlapping', () => {
    const spans = highlightClinical('BP 95/60, on warfarin and metformin 1000mg, nosebleed yesterday', { terms: ['INR'] });
    const marked = spans.filter((s) => s.kind !== 'text').map((s) => [s.kind, s.text]);
    expect(marked).toEqual([
      ['measure', '95/60'],
      ['flag', 'warfarin'],
      ['term', 'metformin'],
      ['measure', '1000mg'],
      ['flag', 'nosebleed'],
    ]);
    expect(spans.map((s) => s.text).join('')).toBe('BP 95/60, on warfarin and metformin 1000mg, nosebleed yesterday');
  });
});

describe('heardInTranscript', () => {
  const heard = (t: string) => {
    const { medications, redFlags } = heardInTranscript(t);
    return { medications: medications.map((m) => m.text), redFlags: redFlags.map((m) => m.text) };
  };

  it('lists each medication and red flag once, in the order they came up', () => {
    expect(heard('Speaker 0: How are you?\nSpeaker 1: I take warfarin and metformin. Two nosebleeds this week, and bruises.\nSpeaker 0: The warfarin, and Bruising?\nSpeaker 1: Yes.')).toEqual({
      medications: ['Warfarin', 'Metformin'],
      redFlags: ['Nosebleed', 'Bruising'],
    });
  });

  it('leaves out what the patient does not have', () => {
    expect(heard('Patient: No chest pain or shortness of breath.').redFlags).toEqual([]);
    expect(heard('Patient: Denies bleeding, bruising and syncope.').redFlags).toEqual([]);
    expect(heard('Patient: I haven’t had any bleeding.').redFlags).toEqual([]);
  });

  it('does not hide a symptom behind a no that is about something else', () => {
    expect(heard("Patient: No, I've had nosebleeds.").redFlags).toEqual(['Nosebleed']);
    expect(heard('Patient: No fever but some chest pain.').redFlags).toEqual(['Chest pain']);
    expect(heard("Patient: I don't know why I keep bruising.").redFlags).toEqual(['Bruising']);
    expect(heard('Patient: I have no appetite and chest pain.').redFlags).toEqual(['Chest pain']);
  });

  it('takes a question by its answer', () => {
    expect(heard('Doctor Lee: Any chest pain?').redFlags).toEqual([]);
    expect(heard('Doctor Lee: Any chest pain?\nPatient: No, none.').redFlags).toEqual([]);
    expect(heard('Doctor Lee: Any chest pain?\nPatient: Yes, on the stairs.').redFlags).toEqual(['Chest pain']);
    expect(heard('Doctor Lee: Still taking the aspirin?\nPatient: Every morning.').medications).toEqual(['Aspirin']);
    expect(heard('Doctor Lee: Still taking the aspirin?\nPatient: No.').medications).toEqual([]);
  });

  it('reads the editor’s HTML and an empty transcript', () => {
    expect(heard('<p>Speaker 1: I take lisinopril.</p>').medications).toEqual(['Lisinopril']);
    expect(heard('')).toEqual({ medications: [], redFlags: [] });
  });
});
