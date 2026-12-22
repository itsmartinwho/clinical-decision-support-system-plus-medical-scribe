import { describe, expect, it } from 'vitest';
import { soapText } from '@/lib/saveVisit';

describe('soapText', () => {
  it('keeps the note as the clinician left it', () => {
    const note = { subjective: 'Bruising.', objective: 'Two bruises.', assessment: '', plan: 'Hold warfarin.' };
    expect(soapText({ note, transcript: 't', diagnosis: 'High INR', treatment: 'x' })).toBe('S: Bruising.\nO: Two bruises.\nA: High INR\nP: Hold warfarin.');
  });

  it('is made of the transcript, the diagnosis and the treatment when no note was written', () => {
    expect(soapText({ note: null, transcript: 'I bruise easily.', diagnosis: '', treatment: 'Hold warfarin' }))
      .toBe('S: I bruise easily.\nO: Not recorded\nA: See diagnosis\nP: Hold warfarin');
  });

  it('is nothing for an empty visit', () => {
    expect(soapText({ note: null, transcript: '', diagnosis: '', treatment: '' })).toBeUndefined();
  });
});
