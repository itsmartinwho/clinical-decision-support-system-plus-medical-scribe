import { describe, expect, it } from 'vitest';
import { buildDemoCase, DEMO_PATIENT_ID } from '@/data/demo/case';
import { findScripted, isAbnormal, matchScripted, splitAnswer, words } from '@/components/advisor/scripted';
import { ANSWER_AT, answerFrame, DEMO_ASK_AT, demoAskFrame } from '@/components/advisor/scriptTimeline';
import { measuredRuns, unmeasured } from '@/components/charts/trendMath';
import { DEMO_TIMING } from '@/services/demo/demoTiming';

const demo = buildDemoCase(new Date('2026-05-04T10:00:00Z'));

describe('matching a scripted question', () => {
  it('ignores case, punctuation and extra space', () => {
    expect(matchScripted('  how has her inr moved since GLYBURIDE was started  ', DEMO_PATIENT_ID, demo.answers)?.id).toBe('inr');
    expect(matchScripted('Could this be her leukemia coming back', DEMO_PATIENT_ID, demo.answers)?.id).toBe('relapse');
  });

  it('answers only for the sample patient, and only its exact questions', () => {
    const q = demo.answers[0].question;
    expect(matchScripted(q, 'someone-else', demo.answers)).toBeNull();
    expect(matchScripted(q, null, demo.answers)).toBeNull();
    expect(matchScripted('How has her INR moved?', DEMO_PATIENT_ID, demo.answers)).toBeNull();
  });

  it('has a scripted answer for every follow-up it offers', () => {
    for (const q of demo.answers.flatMap((a) => a.followUps)) expect(findScripted(q, demo.answers)).not.toBeNull();
  });

  it('keeps every word and marks only an out-of-range reading', () => {
    const [inr] = demo.answers;
    const [lead, rest] = splitAnswer(inr.answer);
    expect([...lead, ...rest]).toEqual(words(inr.answer));
    const lab = demo.labs.find((l) => l.id === 'inr');
    expect(isAbnormal('4.2', lab)).toBe(true);
    expect(isAbnormal('2.7', lab)).toBe(false);
    expect(isAbnormal('unlikely ', lab)).toBe(false);
  });
});

describe("the demo step's timeline", () => {
  const question = demo.answers[0].question;

  it('types the question, then sends it', () => {
    expect(demoAskFrame(0, question)).toEqual({ typed: '', sent: false, answerMs: 0 });
    const middle = demoAskFrame(DEMO_ASK_AT.type + DEMO_ASK_AT.typeMs / 2, question);
    expect(question.startsWith(middle.typed)).toBe(true);
    expect(middle.typed.length).toBeGreaterThan(10);
    expect(demoAskFrame(DEMO_ASK_AT.send - 1, question).typed).toBe(question);
    expect(demoAskFrame(DEMO_ASK_AT.send, question)).toMatchObject({ typed: '', sent: true });
  });

  it('is complete by the end of the step', () => {
    const end = demoAskFrame(DEMO_TIMING.askMs, question);
    expect(answerFrame(end.answerMs)).toEqual({ thinking: false, text: 1, chart: 1, table: true, extras: true, done: true });
  });

  it('brings the parts in order', () => {
    expect(answerFrame(0)).toMatchObject({ thinking: true, text: 0, chart: null, table: false, extras: false });
    expect(answerFrame(ANSWER_AT.chart)).toMatchObject({ text: 1, chart: 0, table: false });
  });

  it('jumps rather than animates with reduced motion', () => {
    expect(answerFrame(ANSWER_AT.text, true).text).toBe(1);
    expect(answerFrame(ANSWER_AT.chart, true).chart).toBe(1);
  });
});

describe('the chart where nothing was measured', () => {
  it('breaks the line across the mark', () => {
    expect(unmeasured([0, 28, 63, 119, 180], 159)).toEqual([false, false, false, true]);
  });

  it('without a mark, breaks only a gap far longer than the others', () => {
    expect(unmeasured([0, 28, 63, 91, 200])).toEqual([false, false, false, true]);
    expect(unmeasured([0, 91, 183, 305])).toEqual([false, false, false]);
  });

  it('keeps every point, in runs', () => {
    expect(measuredRuns([1, 2, 3, 4], [false, true, false])).toEqual([[1, 2], [3, 4]]);
  });
});
