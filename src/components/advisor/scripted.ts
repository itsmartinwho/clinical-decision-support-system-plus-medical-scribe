// The sample patient's questions are answered from the case's own script, with
// no API key: here is what counts as one of them, and how the words are cut up.

import { DEMO_PATIENT_ID, type LabSeries, type ScriptedAnswer } from '@/data/demo/case';

const normalise = (s: string) =>
  s.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** The scripted answer for a question, matched ignoring case and punctuation. */
export function findScripted(question: string, answers: ScriptedAnswer[]): ScriptedAnswer | null {
  const q = normalise(question);
  return answers.find((a) => normalise(a.question) === q) ?? null;
}

/** As above, but only when the sample patient is the one attached. */
export function matchScripted(question: string, patientId: string | null | undefined, answers: ScriptedAnswer[]): ScriptedAnswer | null {
  return patientId === DEMO_PATIENT_ID ? findScripted(question, answers) : null;
}

export interface Word { text: string; bold: boolean }

/** "a **b c** d" as words, each with its trailing space and whether it is bold. */
export function words(markdown: string): Word[] {
  return markdown.split('**').flatMap((part, i) =>
    (part.match(/\s*\S+\s*/g) ?? []).map((text) => ({ text, bold: i % 2 === 1 })),
  );
}

/** The first two sentences carry the answer; the rest is the note under it. */
export function splitAnswer(markdown: string): [lead: Word[], rest: Word[]] {
  const all = words(markdown);
  let ends = 0;
  const cut = all.findIndex((w) => /\.\s*$/.test(w.text) && ++ends === 2);
  return cut < 0 ? [all, []] : [all.slice(0, cut + 1), all.slice(cut + 1)];
}

/** Whether a bold run is a reading outside its range: "4.2", "9.6%". */
export function isAbnormal(text: string, lab: LabSeries | undefined): boolean {
  if (!lab) return false;
  const value = Number(text.trim().replace(/[%.,;:]+$/, ''));
  if (!Number.isFinite(value)) return false;
  if (![...lab.points, lab.today].some((p) => p.value === value)) return false;
  return (lab.low !== undefined && value < lab.low) || (lab.high !== undefined && value > lab.high);
}

/** The answer as plain text, for the clipboard and the conversation's history. */
export function answerText(a: ScriptedAnswer): string {
  const table = a.table ? [a.table.columns, ...a.table.rows].map((r) => r.join('\t')).join('\n') : '';
  return [a.answer.replace(/\*\*/g, ''), table].filter(Boolean).join('\n\n');
}
