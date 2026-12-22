import { describe, expect, it } from 'vitest';
import { toVisitAlert, turnOfAlert } from '@/lib/visitAlerts';
import { parseTranscript } from '@/lib/transcript';
import { AlertSeverity, type UnifiedAlert } from '@/types/alerts';

const turns = parseTranscript([
  'Speaker 0: What are you taking?',
  'Speaker 1: Methotrexate every week for my hands.',
  'Speaker 0: Anything for the pain?',
  'Speaker 1: Paracetamol, with the methotrexate, most days.',
  'Speaker 0: And how do you sleep?',
  'Speaker 1: Badly. I wake up exhausted and stiff in the mornings.',
].join('\n'));

const alert = (over: Partial<UnifiedAlert>) => ({ id: 'a', severity: AlertSeverity.CRITICAL, title: '', message: '', ...over }) as UnifiedAlert;

describe('turnOfAlert', () => {
  it('finds the turn that names both drugs', () => {
    expect(turnOfAlert(alert({ title: 'Drug interaction', message: 'Methotrexate with paracetamol may harm the liver.' }), turns)).toBe(3);
  });
  it('finds quoted words', () => {
    expect(turnOfAlert(alert({ title: 'Fatigue', message: 'Patient said "I wake up exhausted".' }), turns)).toBe(5);
  });
  it('falls back on the rarer words, two of them at least', () => {
    expect(turnOfAlert(alert({ title: 'Morning stiffness', message: 'Stiff in the mornings, exhausted.' }), turns)).toBe(5);
    expect(turnOfAlert(alert({ title: 'Vaccines due', message: 'Influenza vaccine is overdue.' }), turns)).toBeUndefined();
  });
});

describe('toVisitAlert', () => {
  it('keeps the severity, and offers an action only when the alert suggests one', () => {
    expect(toVisitAlert(alert({ title: 'T', message: 'M', suggestion: 'Check ALT.' }), turns)).toMatchObject({ severity: 'critical', title: 'T', detail: 'M', advice: 'Check ALT.', action: 'Add to plan' });
    expect(toVisitAlert(alert({ severity: AlertSeverity.INFO, title: 'T' }), turns)).toMatchObject({ severity: 'info', action: undefined });
  });
});
