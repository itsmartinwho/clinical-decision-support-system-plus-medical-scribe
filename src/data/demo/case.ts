// The guided demo's one patient story, and the only place it is written.
// Everything the demo shows (the chart, the live visit, its alerts, the note,
// the diagnosis, the orders, the letters, the advisor's answers) reads from
// here, so no two screens can disagree. The patient is invented.
//
// Dates are counted back from today, so the visit is always today's.

import { formatClock, parseTranscript, type TranscriptTurn } from '@/lib/transcript';

export const DEMO_PATIENT_ID = '0681FA35-A794-4684-97BD-00B88370DB41';
export const DEMO_VISIT_ID = 'demo-visit-today';

export type FactKind = 'symptom' | 'medication' | 'history' | 'vital' | 'exam' | 'lab';

/** One thing that was said, measured or found. The note, the diagnoses and the orders all cite these by id. */
export interface Evidence {
  id: string;
  kind: FactKind;
  /** Short name: "INR", "Nosebleed". */
  label: string;
  /** Her own words, when it was said. */
  quote?: string;
  /** The reading, when it was measured. */
  value?: string;
  /** What to compare it with: "target 2.0–3.0", "was 12.9". */
  context?: string;
  abnormal?: boolean;
  /** The transcript turn it comes from; undefined for lab results. */
  turn?: number;
}

export interface NoteLine { text: string; evidence?: string[] }
export type NoteSection = 'subjective' | 'objective' | 'assessment' | 'plan';

export interface DemoAlert {
  id: string;
  severity: 'critical' | 'warning';
  title: string;
  /** One sentence. */
  detail: string;
  /** What to do about it, as a button's words. */
  action: string;
  /** The words in the transcript that raised it, and the turn they are in. */
  phrase: string;
  turn: number;
  evidence: string[];
}

export interface Diagnosis {
  id: string;
  /** In plain words: "Blood too thin". */
  plain: string;
  name: string;
  code: string;
  primary?: boolean;
  /** Percent, for the primary diagnosis. */
  likelihood?: number;
  evidence: string[];
}

export interface Alternative { id: string; name: string; likelihood: number; for: string[]; against: string[]; evidence: string[] }

export type OrderAction = 'stop' | 'hold' | 'start' | 'admit' | 'lab';
export interface Order {
  id: string;
  action: OrderAction;
  name: string;
  detail: string;
  /** The diagnosis it treats. */
  diagnosis: string;
  evidence: string[];
}

export interface LabPoint { date: string; value: number }
export interface LabSeries {
  id: string; name: string; unit: string;
  /** The normal or target range. */
  low?: number; high?: number;
  points: LabPoint[];
  /** Today's result, which arrives after the visit. */
  today: LabPoint;
}

export interface Medication { name: string; dose: string; since?: string; isNew?: boolean; risk?: boolean }

export interface ScriptedAnswer {
  id: string;
  question: string;
  /** The answer in a sentence or two. **Bold** marks what matters. */
  answer: string;
  chart?: { lab: string; mark?: { date: string; label: string } };
  table?: { columns: string[]; rows: string[][]; highlightRow?: number };
  /** Where it came from. */
  sources: string[];
  followUps: string[];
}

const TRANSCRIPT = `Dr. Chen: Good afternoon, Ms. Robinson. You're here for your diabetes follow-up. How have you been feeling?
Patient: Not great. My blood sugars have been all over the place, and I've been getting these dizzy spells, especially when I stand up.
Dr. Chen: What are you taking at the moment?
Patient: Metformin, 1000 mg twice a day. My family doctor just started me on glyburide about three weeks ago. Oh, and I'm also taking warfarin, because I had that blood clot last year.
Dr. Chen: Warfarin and glyburide together is something we need to be careful about. Any unusual bleeding or bruising?
Patient: Actually, yes. I had a nosebleed yesterday that took forever to stop, and I've been bruising really easily. Is that related?
Dr. Chen: It could be. When was your last INR check for the warfarin?
Patient: About two months ago, I think. My doctor said it was fine then.
Dr. Chen: And your last A1C and blood panel?
Patient: I haven't had any other blood work in probably four months.
Dr. Chen: Then we'll get labs today. Tell me more about the dizziness.
Patient: It's mostly when I get up. Sometimes I feel like I might faint. And I've been really thirsty lately, and urinating a lot more than usual.
Dr. Chen: Are you checking your sugar at home?
Patient: I was, but my meter broke last month.
Dr. Chen: Let me check your vital signs and examine you.
[Examination]
Blood pressure 95/60 sitting, 85/55 standing. Pulse 88. SpO2 98%.
Dry mouth. Many small bruises on both arms. Heart and lungs normal. No swelling.
Dr. Chen: I'm concerned about a few things. The two medicines together can raise your bleeding risk, and I think you're dehydrated. I'd like urgent labs: INR, blood count, sugar and kidney function.
Patient: Is it dangerous? I had leukemia when I was nineteen, and I can't help thinking about that.
Dr. Chen: I'll look at your blood counts for exactly that reason. For now, stop the glyburide, skip tonight's warfarin, and I'd like to keep you here for observation while we get this under control.
Patient: Okay. Thank you for explaining it.`;

const day = 86_400_000;

export interface DemoCase extends ReturnType<typeof buildDemoCase> {}

export function buildDemoCase(now: Date = new Date()) {
  // The clinic's own date, not UTC's: in the evening they differ
  const ago = (days: number) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  };
  const today = ago(0);
  const short = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

  const turns: TranscriptTurn[] = parseTranscript(TRANSCRIPT);
  const turnOf = (phrase: string): number => {
    const i = turns.findIndex((t) => t.text.includes(phrase));
    if (i < 0) throw new Error(`demo case: no turn says "${phrase}"`);
    return i;
  };
  const clockOf = (turn: number) => formatClock(turns[turn]?.at ?? 0);

  // Half past the hour, whichever is next: the visit is about to happen.
  const start = new Date(now);
  start.setMinutes(now.getMinutes() < 30 ? 30 : 60, 0, 0);
  // Late at night the next half hour is tomorrow, and the visit is today's
  if (start.getDate() !== now.getDate()) start.setTime(new Date(now).setHours(23, 30, 0, 0));
  const end = new Date(start.getTime() + 45 * 60_000);

  const born = '1978-10-02';
  const age = Math.floor((now.getTime() - new Date(`${born}T00:00:00Z`).getTime()) / (365.2425 * day));

  const patient = {
    id: DEMO_PATIENT_ID, name: 'Dorothy Robinson', firstName: 'Dorothy', lastName: 'Robinson',
    gender: 'female', dateOfBirth: born, age, language: 'Spanish',
    race: 'White', ethnicity: 'Hispanic or Latino', allergies: [] as string[],
  };

  const visit = {
    id: DEMO_VISIT_ID, start: start.toISOString(), end: end.toISOString(), minutes: 45,
    reason: 'Diabetes follow-up', clinician: 'Dr. Chen',
  };

  const glyburideStart = ago(21);

  const problems = [
    { name: 'Type 2 diabetes', since: '2019' },
    { name: 'Deep vein thrombosis', since: String(new Date(now.getTime() - 380 * day).getFullYear()), note: 'on warfarin' },
    { name: 'Leukemia (AML)', since: '1998', note: 'in remission' },
  ];

  const medications: Medication[] = [
    { name: 'Warfarin', dose: '5 mg nightly', risk: true },
    { name: 'Glyburide', dose: '5 mg daily', since: glyburideStart, isNew: true, risk: true },
    { name: 'Metformin', dose: '1000 mg twice a day' },
  ];

  const labs: LabSeries[] = [
    { id: 'inr', name: 'INR', unit: '', low: 2, high: 3, today: { date: today, value: 4.2 },
      points: [[180, 2.4], [152, 2.6], [117, 2.3], [61, 2.7]].map(([d, value]) => ({ date: ago(d), value })) },
    { id: 'a1c', name: 'HbA1c', unit: '%', high: 7, today: { date: today, value: 9.6 },
      points: [[305, 7.1], [214, 7.4], [122, 8.1]].map(([d, value]) => ({ date: ago(d), value })) },
    { id: 'hb', name: 'Hemoglobin', unit: 'g/dL', low: 12, high: 15.5, today: { date: today, value: 10.8 },
      points: [[305, 13.1], [122, 12.9]].map(([d, value]) => ({ date: ago(d), value })) },
    { id: 'creat', name: 'Creatinine', unit: 'mg/dL', low: 0.5, high: 1.1, today: { date: today, value: 1.3 },
      points: [[305, 0.8], [122, 0.8]].map(([d, value]) => ({ date: ago(d), value })) },
    { id: 'plt', name: 'Platelets', unit: '×10⁹/L', low: 150, high: 400, today: { date: today, value: 212 },
      points: [[305, 231], [122, 224]].map(([d, value]) => ({ date: ago(d), value })) },
    { id: 'glucose', name: 'Glucose', unit: 'mg/dL', low: 70, high: 180, today: { date: today, value: 318 },
      points: [[122, 192]].map(([d, value]) => ({ date: ago(d), value })) },
  ];

  const evidence: Evidence[] = [
    { id: 'dizzy', kind: 'symptom', label: 'Dizzy on standing', quote: 'these dizzy spells, especially when I stand up', turn: turnOf('dizzy spells') },
    { id: 'metformin', kind: 'medication', label: 'Metformin', value: '1000 mg twice a day', turn: turnOf('Metformin, 1000') },
    { id: 'glyburide', kind: 'medication', label: 'Glyburide, new', value: 'since 3 weeks', quote: 'just started me on glyburide about three weeks ago', abnormal: true, turn: turnOf('just started me on glyburide') },
    { id: 'warfarin', kind: 'medication', label: 'Warfarin', value: '5 mg nightly', quote: "I'm also taking warfarin", turn: turnOf("I'm also taking warfarin") },
    { id: 'clot', kind: 'history', label: 'Blood clot last year', quote: 'I had that blood clot last year', turn: turnOf('blood clot last year') },
    { id: 'nosebleed', kind: 'symptom', label: 'Nosebleed', quote: 'a nosebleed yesterday that took forever to stop', abnormal: true, turn: turnOf('nosebleed yesterday') },
    { id: 'overdue', kind: 'history', label: 'Last INR two months ago', quote: 'About two months ago, I think', turn: turnOf('About two months ago') },
    { id: 'nolabs', kind: 'history', label: 'No other labs in four months', quote: "I haven't had any other blood work in probably four months", turn: turnOf('any other blood work') },
    { id: 'thirst', kind: 'symptom', label: 'Thirst, frequent urination', quote: 'really thirsty lately, and urinating a lot more', turn: turnOf('really thirsty') },
    { id: 'bp', kind: 'vital', label: 'Blood pressure standing', value: '85/55', context: 'sitting 95/60', abnormal: true, turn: turnOf('Blood pressure 95/60') },
    { id: 'bruises', kind: 'exam', label: 'Bruises on both arms', abnormal: true, turn: turnOf('Blood pressure 95/60') },
    { id: 'drymouth', kind: 'exam', label: 'Dry mouth', turn: turnOf('Blood pressure 95/60') },
    { id: 'leukemia', kind: 'history', label: 'Leukemia, in remission since 1998', quote: 'I had leukemia when I was nineteen', turn: turnOf('leukemia when I was nineteen') },
    { id: 'inr', kind: 'lab', label: 'INR', value: '4.2', context: 'target 2.0–3.0', abnormal: true },
    { id: 'hb', kind: 'lab', label: 'Hemoglobin', value: '10.8', context: 'was 12.9', abnormal: true },
    { id: 'plt', kind: 'lab', label: 'Platelets', value: '212', context: 'normal' },
    { id: 'a1c', kind: 'lab', label: 'HbA1c', value: '9.6%', context: 'was 8.1%', abnormal: true },
    { id: 'glucose', kind: 'lab', label: 'Glucose', value: '318', context: 'normal up to 180', abnormal: true },
    { id: 'creat', kind: 'lab', label: 'Creatinine', value: '1.3', context: 'was 0.8', abnormal: true },
  ];

  const alerts: DemoAlert[] = [
    { id: 'interaction', severity: 'critical', title: 'Glyburide with warfarin',
      detail: 'Together they raise her bleeding risk. She started glyburide three weeks ago.',
      action: 'Stop glyburide', phrase: 'glyburide about three weeks ago', turn: turnOf('just started me on glyburide'), evidence: ['glyburide', 'warfarin'] },
    { id: 'bleeding', severity: 'critical', title: 'Bleeding while on warfarin',
      detail: 'A long nosebleed and easy bruising. Her INR may be too high.',
      action: 'Order INR now', phrase: 'nosebleed yesterday that took forever to stop', turn: turnOf('nosebleed yesterday'), evidence: ['nosebleed', 'warfarin'] },
    { id: 'overdue', severity: 'warning', title: 'Labs overdue',
      detail: 'On warfarin with no INR in two months, and no A1C or blood count in four.',
      action: 'Add to labs', phrase: "I haven't had any other blood work in probably four months", turn: turnOf('any other blood work'), evidence: ['overdue', 'nolabs'] },
  ];

  const diagnoses: Diagnosis[] = [
    { id: 'thin', primary: true, plain: 'Her blood is too thin', name: 'Warfarin over-anticoagulation with bleeding', code: 'D68.32', likelihood: 86,
      evidence: ['inr', 'glyburide', 'nosebleed', 'bruises', 'hb'] },
    { id: 'sugar', plain: 'High blood sugar', name: 'Type 2 diabetes with hyperglycemia', code: 'E11.65', evidence: ['a1c', 'glucose', 'thirst'] },
    { id: 'fluid', plain: 'Dehydrated, which makes her dizzy', name: 'Volume depletion', code: 'E86.9', evidence: ['dizzy', 'bp', 'drymouth', 'creat'] },
  ];

  const alternatives: Alternative[] = [
    { id: 'relapse', name: 'Leukemia relapse', likelihood: 7, for: ['AML, in remission since 1998', 'Bleeding, and hemoglobin is down'], against: ['Platelets are normal at 212'], evidence: ['leukemia', 'nosebleed', 'plt'] },
    { id: 'liver', name: 'Liver disease', likelihood: 4, for: ['Bleeding with a high INR'], against: ['INR was steady until glyburide was added'], evidence: ['inr', 'glyburide'] },
    { id: 'platelet', name: 'Platelet disorder', likelihood: 3, for: ['Nosebleed and bruises'], against: ['Normal platelet count', 'The INR already explains it'], evidence: ['nosebleed', 'plt'] },
  ];

  const orders: Order[] = [
    { id: 'stop-glyburide', action: 'stop', name: 'Glyburide', detail: 'Interacts with warfarin', diagnosis: 'thin', evidence: ['glyburide', 'inr'] },
    { id: 'hold-warfarin', action: 'hold', name: 'Warfarin tonight', detail: 'Restart once the INR is in range', diagnosis: 'thin', evidence: ['inr', 'nosebleed'] },
    { id: 'repeat-inr', action: 'lab', name: 'INR in 24 hours', detail: 'With a blood count', diagnosis: 'thin', evidence: ['inr', 'hb'] },
    { id: 'admit', action: 'admit', name: 'Observation', detail: 'Bleeding with a high INR', diagnosis: 'thin', evidence: ['inr', 'hb', 'nosebleed'] },
    { id: 'saline', action: 'start', name: 'IV normal saline', detail: '100 mL per hour', diagnosis: 'fluid', evidence: ['bp', 'dizzy', 'creat'] },
    { id: 'glargine', action: 'start', name: 'Insulin glargine', detail: '10 units nightly', diagnosis: 'sugar', evidence: ['a1c', 'glucose'] },
    { id: 'hold-metformin', action: 'hold', name: 'Metformin', detail: 'Until creatinine is back to 0.8', diagnosis: 'fluid', evidence: ['creat'] },
  ];
  const notNeeded = { name: 'Vitamin K and clotting factors', reason: 'Only for major bleeding' };

  const note: Record<NoteSection, NoteLine[]> = {
    subjective: [
      { text: `${age}-year-old woman here for a diabetes follow-up, with dizziness on standing.`, evidence: ['dizzy'] },
      { text: 'Glyburide was added three weeks ago to metformin and warfarin (blood clot last year).', evidence: ['glyburide', 'warfarin', 'clot'] },
      { text: 'Prolonged nosebleed yesterday, and easy bruising.', evidence: ['nosebleed'] },
      { text: 'Thirst and frequent urination. Home glucose meter broken for a month.', evidence: ['thirst'] },
      { text: 'Last INR two months ago; no other labs in four months.', evidence: ['overdue', 'nolabs'] },
      { text: 'Leukemia (AML), in remission since 1998.', evidence: ['leukemia'] },
    ],
    objective: [
      { text: 'BP 95/60 sitting, 85/55 standing. Pulse 88. SpO2 98%.', evidence: ['bp'] },
      { text: 'Dry mouth. Many small bruises on both arms. Heart and lungs normal. No edema.', evidence: ['bruises', 'drymouth'] },
      { text: 'INR 4.2 (target 2.0–3.0). Hemoglobin 10.8, from 12.9. Platelets 212.', evidence: ['inr', 'hb', 'plt'] },
      { text: 'Glucose 318, HbA1c 9.6%. Creatinine 1.3, from 0.8.', evidence: ['glucose', 'a1c', 'creat'] },
    ],
    assessment: [
      { text: 'Warfarin over-anticoagulation with bleeding, most likely from the glyburide interaction (D68.32).', evidence: ['inr', 'glyburide', 'nosebleed'] },
      { text: 'Type 2 diabetes with hyperglycemia (E11.65).', evidence: ['a1c', 'glucose'] },
      { text: 'Volume depletion, explaining the dizziness and the creatinine (E86.9).', evidence: ['bp', 'creat'] },
      { text: 'Leukemia relapse is unlikely: platelets are normal.', evidence: ['plt'] },
    ],
    plan: [
      { text: 'Stop glyburide. Hold warfarin tonight; repeat INR and blood count in 24 hours.', evidence: ['inr', 'glyburide'] },
      { text: 'Vitamin K and clotting factors only if bleeding becomes major.' },
      { text: 'Observation. IV normal saline 100 mL per hour.', evidence: ['bp'] },
      { text: 'Start insulin glargine 10 units nightly. Hold metformin until creatinine is back to baseline.', evidence: ['a1c', 'creat'] },
      { text: 'Replace the glucose meter before discharge. Hematology referral.' },
    ],
  };
  const noteText = (s: NoteSection) => note[s].map((l) => l.text).join('\n');

  const referral = {
    to: 'Hematology', urgency: 'Within one week',
    reason: 'Warfarin over-anticoagulation with bleeding, after glyburide was added.',
    question: 'When, and at what dose, should warfarin be restarted? Would a direct oral anticoagulant suit her better?',
    summary: [
      'INR 4.2 today; 2.3 to 2.7 over the four checks before.',
      'Hemoglobin 10.8, from 12.9. Platelets normal at 212.',
      'Deep vein thrombosis last year. AML in remission since 1998.',
    ],
  };

  const patientSummary = {
    es: {
      title: 'Su visita de hoy',
      lead: 'Su sangre está demasiado líquida. Por eso sangra y le salen moretones con facilidad.',
      do: ['No tome más gliburida.', 'No tome la warfarina esta noche.', 'Mañana repetiremos el análisis de sangre.', 'Empezará una insulina una vez al día, por la noche.'],
      warn: ['Un sangrado que no para en 10 minutos', 'Heces negras o con sangre', 'Un golpe en la cabeza o un dolor de cabeza muy fuerte'],
      warnTitle: 'Avise de inmediato si tiene',
    },
    en: {
      title: 'Your visit today',
      lead: 'Your blood is too thin. That is why you bleed and bruise easily.',
      do: ['Do not take any more glyburide.', 'Do not take warfarin tonight.', 'We will repeat the blood test tomorrow.', 'You will start an insulin once a day, at night.'],
      warn: ['Bleeding that does not stop within 10 minutes', 'Black or bloody stools', 'A blow to the head, or a very bad headache'],
      warnTitle: 'Tell us at once if you have',
    },
  };

  const inr = labs[0];
  const a1c = labs[1];
  const answers: ScriptedAnswer[] = [
    {
      id: 'inr', question: 'How has her INR moved since glyburide was started?',
      answer: 'It went from inside its target to **4.2**. Her four checks before were steady, between 2.3 and 2.7. No INR was drawn in the three weeks after glyburide was added, until today.',
      chart: { lab: 'inr', mark: { date: glyburideStart, label: 'Glyburide started' } },
      table: {
        columns: ['Date', 'INR', 'Target 2.0–3.0'],
        rows: [...inr.points, inr.today].map((p) => [short(p.date), p.value.toFixed(1), p.value > 3 ? 'Above' : 'In range']),
        highlightRow: inr.points.length,
      },
      sources: ['Lab results', 'Medication list'],
      followUps: ['Could this be her leukemia coming back?', 'Is her diabetes getting worse?'],
    },
    {
      id: 'relapse', question: 'Could this be her leukemia coming back?',
      answer: 'It is **unlikely (about 7%)**. A relapse usually lowers platelets, and hers are normal at 212. The high INR explains the bleeding by itself. A blood count in 24 hours will confirm it.',
      table: {
        columns: ['Finding', 'Relapse', 'Too much warfarin'],
        rows: [['Platelets 212', 'Against', 'Fits'], ['INR 4.2', 'Does not explain', 'Fits'], ['Hemoglobin 10.8', 'Fits', 'Fits'], ['Started 3 weeks ago', 'Does not explain', 'Fits']],
      },
      sources: ['Lab results', "Today's visit", 'Problem list'],
      followUps: ['How has her INR moved since glyburide was started?', 'Is her diabetes getting worse?'],
    },
    {
      id: 'a1c', question: 'Is her diabetes getting worse?',
      answer: 'Yes. Her HbA1c has risen at every check, from 7.1% to **9.6%** in ten months. Her home meter has been broken for a month, so there are no home readings.',
      chart: { lab: 'a1c' },
      table: {
        columns: ['Date', 'HbA1c', 'Goal under 7%'],
        rows: [...a1c.points, a1c.today].map((p) => [short(p.date), `${p.value.toFixed(1)}%`, 'Above']),
        highlightRow: a1c.points.length,
      },
      sources: ['Lab results', "Today's visit"],
      followUps: ['How has her INR moved since glyburide was started?', 'Could this be her leukemia coming back?'],
    },
  ];

  return {
    patient, visit, problems, medications, labs, evidence, alerts, diagnoses, alternatives, orders, notNeeded,
    note, noteText, referral, patientSummary, answers, glyburideStart,
    transcript: TRANSCRIPT, turns, clockOf,
  };
}
