// When each part of a scripted answer arrives, and the guided demo's last step.
// Pure functions of time: pausing holds the picture, and a finished step is
// simply complete.

export const ANSWER_AT = {
  text: 400,
  textMs: 1600,
  chart: 2000,
  chartMs: 1200,
  table: 3200,
  extras: 3800,
  end: 4400,
} as const;

export const DEMO_ASK_AT = { type: 250, typeMs: 1450, send: 2000 } as const;

export interface AnswerFrame {
  thinking: boolean;
  /** Share of the words written, 0 to 1. */
  text: number;
  /** How far the chart is drawn, or null before it appears. */
  chart: number | null;
  table: boolean;
  extras: boolean;
  done: boolean;
}

const share = (ms: number, from: number, length: number) => Math.min(1, Math.max(0, (ms - from) / length));

export function answerFrame(ms: number, reduced = false): AnswerFrame {
  return {
    thinking: ms < ANSWER_AT.text,
    text: reduced ? (ms >= ANSWER_AT.text ? 1 : 0) : share(ms, ANSWER_AT.text, ANSWER_AT.textMs),
    chart: ms < ANSWER_AT.chart ? null : reduced ? 1 : share(ms, ANSWER_AT.chart, ANSWER_AT.chartMs),
    table: ms >= ANSWER_AT.table,
    extras: ms >= ANSWER_AT.extras,
    done: ms >= ANSWER_AT.end,
  };
}

export interface DemoAskFrame {
  /** What is in the composer. */
  typed: string;
  sent: boolean;
  /** Time since sending, for answerFrame. */
  answerMs: number;
}

export function demoAskFrame(elapsedMs: number, question: string, reduced = false): DemoAskFrame {
  const sent = elapsedMs >= DEMO_ASK_AT.send;
  const typing = reduced ? (elapsedMs >= DEMO_ASK_AT.type ? 1 : 0) : share(elapsedMs, DEMO_ASK_AT.type, DEMO_ASK_AT.typeMs);
  return {
    typed: sent ? '' : question.slice(0, Math.round(typing * question.length)),
    sent,
    answerMs: Math.max(0, elapsedMs - DEMO_ASK_AT.send),
  };
}
