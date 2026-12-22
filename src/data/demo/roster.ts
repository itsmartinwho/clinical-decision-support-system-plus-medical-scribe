// The rest of the sample day: four invented patients, so that Today and
// Patients look like a clinic and not one chart. Dorothy is in case.ts.
//
// Times are relative: `day` counts from today, `after` is minutes from
// Dorothy's visit (so the day always runs in the same order), and lab dates
// count days back.

import type { AlertKind, Medication, Problem } from '@/lib/types';

export interface RosterVisit {
  id: string;
  reason: string;
  /** Today, in minutes from Dorothy's visit. */
  after?: number;
  /** Another day: days from today (negative is past), at this time. */
  day?: number;
  at?: string;
  seen?: boolean;
  note?: string;
  transcript?: string;
  diagnoses?: Array<{ code: string; description: string }>;
  treatments?: Array<{ drug: string; status: string; rationale: string }>;
  unsigned?: boolean;
  /** A prior authorization still to be sent for this visit. */
  priorAuth?: string;
}

export interface RosterLab {
  name: string;
  unit: string;
  range: string;
  /** [days ago, value], oldest first. A visit on the same day holds the result. */
  points: Array<[number, number]>;
}

export interface RosterPatient {
  id: string;
  firstName: string;
  lastName: string;
  gender: 'male' | 'female';
  born: string;
  language: string;
  allergies: string[];
  problems: Problem[];
  medications: Medication[];
  labs: RosterLab[];
  visits: RosterVisit[];
  alerts: Array<{ id: string; severity: 'critical' | 'warning'; kind: AlertKind; title: string; detail: string; daysAgo: number }>;
}

export const ROSTER: RosterPatient[] = [
  {
    id: 'sample-walter', firstName: 'Walter', lastName: 'Hughes', gender: 'male', born: '1955-03-14', language: 'English',
    allergies: [],
    problems: [
      { name: 'Heart failure, reduced ejection fraction', code: 'I50.22', since: '2023' },
      { name: 'Chronic kidney disease, stage 3a', code: 'N18.31', since: '2024' },
      { name: 'Hypertension', code: 'I13.0', since: '2011' },
    ],
    medications: [
      { name: 'Spironolactone', dose: '25 mg daily', isNew: true, risk: true },
      { name: 'Lisinopril', dose: '20 mg daily' },
      { name: 'Bisoprolol', dose: '5 mg daily' },
      { name: 'Furosemide', dose: '40 mg daily' },
    ],
    labs: [
      { name: 'Potassium', unit: 'mmol/L', range: '3.5-5.0', points: [[240, 4.4], [43, 4.6], [1, 5.6]] },
      { name: 'eGFR', unit: 'mL/min', range: '>60', points: [[240, 54], [43, 52], [1, 47]] },
    ],
    visits: [
      {
        id: 'sample-walter-today', reason: 'Heart failure follow-up', after: 60,
      },
      {
        id: 'sample-walter-hf', reason: 'Heart failure review', day: -43, at: '10:15', seen: true,
        note: 'S: Breathless on two flights of stairs. No swelling, sleeps flat.\nO: BP 128/78, pulse 66. Chest clear. Potassium 4.6, eGFR 52.\nA: Heart failure, stable but still symptomatic.\nP: Add spironolactone 25 mg daily. Repeat potassium and kidney function in 6 weeks. Add dapagliflozin 10 mg daily once the insurer approves it.',
        diagnoses: [{ code: 'I50.22', description: 'Chronic systolic heart failure' }, { code: 'N18.31', description: 'Chronic kidney disease, stage 3a' }],
        treatments: [
          { drug: 'Spironolactone 25 mg daily', status: 'Started', rationale: 'Heart failure with reduced ejection fraction' },
          { drug: 'Dapagliflozin 10 mg daily', status: 'Awaiting prior authorization', rationale: 'Heart failure and kidney disease' },
        ],
        priorAuth: 'Dapagliflozin',
      },
    ],
    alerts: [
      { id: 'potassium', severity: 'critical', kind: 'lab', daysAgo: 1, title: 'Potassium 5.6', detail: 'Up from 4.6 since spironolactone was added, with lisinopril and kidney disease.' },
    ],
  },
  {
    id: 'sample-aisha', firstName: 'Aisha', lastName: 'Bello', gender: 'female', born: '1997-07-08', language: 'English',
    allergies: ['Penicillin (rash)'],
    problems: [
      { name: 'Asthma, moderate persistent', code: 'J45.40', since: '2009' },
      { name: 'Allergic rhinitis', code: 'J30.9', since: '2014' },
    ],
    medications: [
      { name: 'Budesonide-formoterol', dose: '160/4.5, 2 puffs twice a day' },
      { name: 'Albuterol inhaler', dose: '2 puffs when needed' },
      { name: 'Cetirizine', dose: '10 mg daily' },
    ],
    labs: [
      { name: 'Peak flow', unit: 'L/min', range: '>360', points: [[190, 440], [96, 430], [2, 340]] },
    ],
    visits: [
      { id: 'sample-aisha-today', reason: 'Cough and wheeze at night', after: 105 },
      {
        id: 'sample-aisha-review', reason: 'Asthma review', day: -96, at: '14:00', seen: true,
        note: 'S: Well. Albuterol about once a week. No night waking.\nO: Chest clear. Peak flow 430, best 450. Inhaler technique good.\nA: Asthma well controlled.\nP: Continue budesonide-formoterol. Review in 6 months.',
        diagnoses: [{ code: 'J45.40', description: 'Moderate persistent asthma, uncomplicated' }],
        treatments: [{ drug: 'Budesonide-formoterol 160/4.5, 2 puffs twice a day', status: 'Continued', rationale: 'Controller' }],
      },
    ],
    alerts: [
      { id: 'peakflow', severity: 'warning', kind: 'breathing', daysAgo: 2, title: 'Peak flow down to 340', detail: 'Below 80% of her best of 450, two days ago at home.' },
    ],
  },
  {
    id: 'sample-thomas', firstName: 'Thomas', lastName: 'Nguyen', gender: 'male', born: '1972-11-19', language: 'Vietnamese',
    allergies: [],
    problems: [
      { name: 'Hypertension', code: 'I10', since: '2020' },
      { name: 'High cholesterol', code: 'E78.5', since: '2025' },
      { name: 'Prediabetes', code: 'R73.03', since: '2025' },
    ],
    medications: [
      { name: 'Amlodipine', dose: '5 mg daily' },
      { name: 'Atorvastatin', dose: '20 mg nightly' },
    ],
    labs: [
      { name: 'LDL cholesterol', unit: 'mg/dL', range: '<100', points: [[365, 162], [183, 118], [6, 94]] },
      { name: 'HbA1c', unit: '%', range: '<5.7', points: [[365, 6.1], [183, 6.0], [6, 5.9]] },
    ],
    visits: [
      {
        id: 'sample-thomas-today', reason: 'Blood pressure and cholesterol', after: -90, seen: true, unsigned: true,
        note: 'S: Feels well. Takes both tablets. Walks most days.\nO: BP 128/82. LDL 94, from 162 a year ago. HbA1c 5.9%.\nA: Blood pressure and cholesterol at goal. Prediabetes stable.\nP: Continue amlodipine and atorvastatin. Repeat bloods in 12 months.',
        transcript: 'Clinician: Mr. Nguyen, your cholesterol has come down a lot. How are you getting on with the tablets?\nPatient: Fine. I take them at night, and I walk most days now.\nClinician: Any muscle aches?\nPatient: No, none.\nClinician: Then we keep both as they are and check the bloods again in a year.',
        diagnoses: [{ code: 'I10', description: 'Essential hypertension' }, { code: 'E78.5', description: 'Hyperlipidemia' }, { code: 'R73.03', description: 'Prediabetes' }],
        treatments: [
          { drug: 'Amlodipine 5 mg daily', status: 'Continued', rationale: 'Blood pressure at goal' },
          { drug: 'Atorvastatin 20 mg nightly', status: 'Continued', rationale: 'LDL at goal' },
        ],
      },
      {
        id: 'sample-thomas-start', reason: 'High cholesterol', day: -365, at: '09:30', seen: true,
        note: 'S: No symptoms.\nO: BP 134/86. LDL 162. HbA1c 6.1%.\nA: High cholesterol and prediabetes, with hypertension.\nP: Start atorvastatin 20 mg. Diet and exercise.',
        diagnoses: [{ code: 'E78.5', description: 'Hyperlipidemia' }, { code: 'R73.03', description: 'Prediabetes' }],
        treatments: [{ drug: 'Atorvastatin 20 mg nightly', status: 'Started', rationale: 'LDL 162' }],
      },
    ],
    alerts: [],
  },
  {
    id: 'sample-margaret', firstName: 'Margaret', lastName: 'Ellis', gender: 'female', born: '1959-01-27', language: 'English',
    allergies: ['Sulfa drugs (hives)'],
    problems: [
      { name: 'Hypothyroidism', code: 'E03.9', since: '2015' },
      { name: 'Osteoporosis', code: 'M81.0', since: '2026' },
    ],
    medications: [
      { name: 'Levothyroxine', dose: '75 mcg each morning' },
      { name: 'Calcium carbonate', dose: '600 mg each morning', isNew: true },
      { name: 'Alendronate', dose: '70 mg weekly' },
    ],
    labs: [
      { name: 'TSH', unit: 'mIU/L', range: '0.4-4.0', points: [[400, 2.3], [128, 2.1], [5, 7.8]] },
    ],
    visits: [
      { id: 'sample-margaret-next', reason: 'Tiredness, thyroid results', day: 2, at: '10:00' },
      {
        id: 'sample-margaret-bone', reason: 'Bone density results', day: -128, at: '11:45', seen: true,
        note: 'S: No falls or fractures.\nO: Bone density T-score -2.7 at the spine. TSH 2.1.\nA: Osteoporosis. Thyroid replacement adequate.\nP: Start alendronate 70 mg weekly and calcium carbonate 600 mg daily.',
        diagnoses: [{ code: 'M81.0', description: 'Age-related osteoporosis without fracture' }],
        treatments: [
          { drug: 'Alendronate 70 mg weekly', status: 'Started', rationale: 'Osteoporosis' },
          { drug: 'Calcium carbonate 600 mg daily', status: 'Started', rationale: 'Bone health' },
        ],
      },
    ],
    alerts: [
      { id: 'calcium', severity: 'warning', kind: 'interaction', daysAgo: 5, title: 'Calcium with levothyroxine', detail: 'TSH is 7.8 after calcium was added in the mornings. Take them 4 hours apart.' },
    ],
  },
];
