// The sample data, as app records. Whatever was loaded (a database or the
// bundled fixture), these replace what it holds for the same patients, in
// memory only: see supabaseDataService.

import { buildDemoCase, DEMO_PATIENT_ID, DEMO_VISIT_ID } from '@/data/demo/case';
import { ROSTER, type RosterPatient, type RosterVisit } from '@/data/demo/roster';
import type { AlertKind, ComplexCaseAlert, Diagnosis, Encounter, LabResult, Patient } from '@/lib/types';

export interface SampleRecord {
  patient: Patient;
  encounters: Encounter[];
  diagnoses: Diagnosis[];
  labResults: LabResult[];
}

const DAY = 86_400_000;
const MINUTE = 60_000;

const flagFor = (value: number, low?: number, high?: number) =>
  high !== undefined && value > high ? 'H' : low !== undefined && value < low ? 'L' : undefined;

const rangeText = (low?: number, high?: number) =>
  low !== undefined && high !== undefined ? `${low}-${high}` : high !== undefined ? `<${high}` : low !== undefined ? `>${low}` : undefined;

/** `after` minutes from `anchor`, held inside today so that late at night nobody drops off the day's list. */
function sameDay(now: Date, anchor: Date, after: number): Date {
  const first = new Date(now).setHours(0, 5, 0, 0);
  // Later visits keep their order when they are pushed back from midnight.
  const last = new Date(now).setHours(21, 55, 0, 0) + Math.max(after, 0) * MINUTE;
  return new Date(Math.min(Math.max(anchor.getTime() + after * MINUTE, first), last));
}

/** Noon on the day `days` before now, so a date never slips across time zones. */
function dayAt(now: Date, days: number, time = '12:00'): Date {
  const d = new Date(now.getTime() - days * DAY);
  const [h, m] = time.split(':').map(Number);
  d.setHours(h, m, 0, 0);
  return d;
}

const encounter = (patientId: string, id: string, start: Date, minutes: number, reason: string, rest: Partial<Encounter> = {}): Encounter => ({
  id,
  encounterIdentifier: id,
  patientId,
  scheduledStart: start.toISOString(),
  scheduledEnd: new Date(start.getTime() + minutes * MINUTE).toISOString(),
  reasonDisplayText: reason,
  ...rest,
});

const seen = (start: Date, minutes: number): Partial<Encounter> => ({
  actualStart: start.toISOString(),
  actualEnd: new Date(start.getTime() + minutes * MINUTE).toISOString(),
});

function dorothy(now: Date): SampleRecord {
  const demo = buildDemoCase(now);
  const id = DEMO_PATIENT_ID;
  const lab = (labId: string) => demo.labs.find((l) => l.id === labId)!;
  // The dates of the case's own draws, which the past visits fall on.
  const inrDay = lab('inr').points.at(-1)!.date;
  const a1cDay = lab('a1c').points.at(-1)!.date;
  const on = (iso: string, time: string) => new Date(`${iso}T${time}:00`);
  const clotStart = dayAt(now, 380, '16:00');

  const past = [
    {
      at: on(inrDay, '09:20'), id: 'sample-dorothy-inr', reason: 'INR check', minutes: 15,
      note: `O: INR ${lab('inr').points.at(-1)!.value}, target 2.0-3.0.\nA: Anticoagulation in range.\nP: Continue warfarin 5 mg nightly.`,
      codes: [['Z51.81', 'Therapeutic drug level monitoring'], ['Z79.01', 'Long-term use of anticoagulants']],
      treatments: [['Warfarin 5 mg nightly', 'Continued', 'Deep vein thrombosis']],
    },
    {
      at: on(a1cDay, '11:00'), id: 'sample-dorothy-a1c', reason: 'Diabetes check', minutes: 30,
      note: 'O: HbA1c 8.1%, from 7.4%. Glucose 192. Creatinine 0.8. Hemoglobin 12.9, platelets 224.\nA: Type 2 diabetes, above goal.\nP: Continue metformin 1000 mg twice a day.',
      codes: [['E11.65', 'Type 2 diabetes with hyperglycemia']],
      treatments: [['Metformin 1000 mg twice a day', 'Continued', 'Type 2 diabetes']],
    },
    {
      at: clotStart, id: 'sample-dorothy-clot', reason: 'Blood clot in a deep vein', minutes: 45,
      note: 'A: Deep vein thrombosis.\nP: Start warfarin. INR target 2.0-3.0.',
      codes: [['I82.409', 'Acute deep vein thrombosis']],
      treatments: [['Warfarin 5 mg nightly', 'Started', 'Deep vein thrombosis']],
    },
    {
      at: new Date('1998-06-21T10:00:00'), id: 'sample-dorothy-leukemia', reason: 'Leukemia follow-up', minutes: 45,
      note: 'A: Acute myeloid leukemia, in complete remission.',
      codes: [['C92.01', 'Acute myeloid leukemia, in remission']],
      treatments: [],
    },
  ];

  const encounters = [
    encounter(id, DEMO_VISIT_ID, new Date(demo.visit.start), demo.visit.minutes, demo.visit.reason),
    ...past.map((v) => encounter(id, v.id, v.at, v.minutes, v.reason, {
      ...seen(v.at, v.minutes),
      soapNote: v.note,
      treatments: v.treatments.map(([drug, status, rationale]) => ({ drug, status, rationale })),
    })),
  ];

  const visitOn = new Map(past.map((v) => [v.at.toISOString().slice(0, 10), v.id]));
  const labResults = demo.labs.flatMap((series) =>
    series.points.map((p): LabResult => ({
      patientId: id,
      encounterId: visitOn.get(p.date) ?? '',
      name: series.name,
      value: p.value,
      units: series.unit,
      dateTime: `${p.date}T12:00:00.000Z`,
      referenceRange: rangeText(series.low, series.high),
      flag: flagFor(p.value, series.low, series.high),
    })),
  );

  // Before the visit, what the record itself already shows: the case's two
  // alerts that need nothing she says today.
  const kinds: Record<string, AlertKind> = { interaction: 'interaction', overdue: 'overdue' };
  const alerts: ComplexCaseAlert[] = demo.alerts
    .filter((a) => a.id in kinds)
    .map((a) => ({
      id: `sample-dorothy-${a.id}`, patientId: id, title: a.title, msg: a.detail, kind: kinds[a.id],
      severity: a.severity, date: `${inrDay > demo.glyburideStart ? inrDay : demo.glyburideStart}`,
    }));

  const codes: Record<string, string> = { 'Type 2 diabetes': 'E11.65', 'Deep vein thrombosis': 'I82.409', 'Leukemia (AML)': 'C92.01' };
  const p = demo.patient;
  return {
    patient: {
      id, name: p.name, firstName: p.firstName, lastName: p.lastName, gender: p.gender, dateOfBirth: p.dateOfBirth,
      language: p.language, race: p.race, ethnicity: p.ethnicity,
      allergies: [...p.allergies],
      problems: demo.problems.map((x) => ({ ...x, code: codes[x.name] })),
      medications: demo.medications.map((m) => ({ ...m })),
      alerts,
      nextAppointment: demo.visit.start,
      reason: demo.visit.reason,
    },
    encounters,
    diagnoses: past.flatMap((v) => v.codes.map(([code, description]) => ({ patientId: id, encounterId: v.id, code, description }))),
    labResults,
  };
}

function fromRoster(r: RosterPatient, now: Date, anchor: Date): SampleRecord {
  const startOf = (v: RosterVisit) =>
    v.after !== undefined ? sameDay(now, anchor, v.after) : dayAt(now, -(v.day ?? 0), v.at);
  const encounters = r.visits.map((v) => {
    const start = startOf(v);
    return encounter(r.id, v.id, start, 20, v.reason, {
      ...(v.seen ? seen(start, 20) : {}),
      soapNote: v.note,
      transcript: v.transcript,
      treatments: v.treatments?.map((t) => ({ ...t })),
      extra_data: v.unsigned || v.priorAuth ? { unsigned: v.unsigned, priorAuth: v.priorAuth } : undefined,
    });
  });

  const labResults = r.labs.flatMap((series) => {
    const [low, high] = series.range.startsWith('<')
      ? [undefined, Number(series.range.slice(1))]
      : series.range.startsWith('>')
        ? [Number(series.range.slice(1)), undefined]
        : series.range.split('-').map(Number);
    return series.points.map(([daysAgo, value]): LabResult => ({
      patientId: r.id,
      encounterId: r.visits.find((v) => v.seen && v.day === -daysAgo)?.id ?? '',
      name: series.name,
      value,
      units: series.unit,
      dateTime: dayAt(now, daysAgo).toISOString(),
      referenceRange: series.range,
      flag: flagFor(value, low, high),
    }));
  });

  const next = r.visits.find((v) => !v.seen);
  return {
    patient: {
      id: r.id, name: `${r.firstName} ${r.lastName}`, firstName: r.firstName, lastName: r.lastName,
      gender: r.gender, dateOfBirth: r.born, language: r.language,
      allergies: [...r.allergies],
      problems: r.problems.map((p) => ({ ...p })),
      medications: r.medications.map((m) => ({ ...m })),
      alerts: r.alerts.map((a): ComplexCaseAlert => ({
        id: `${r.id}-${a.id}`, patientId: r.id, title: a.title, msg: a.detail, kind: a.kind, severity: a.severity,
        date: dayAt(now, a.daysAgo).toISOString().slice(0, 10),
      })),
      nextAppointment: next ? startOf(next).toISOString() : undefined,
      reason: next?.reason,
    },
    encounters,
    diagnoses: r.visits.flatMap((v) => (v.diagnoses ?? []).map((d) => ({ ...d, patientId: r.id, encounterId: v.id }))),
    labResults,
  };
}

/** Dorothy first, then the rest of the roster. A fresh copy each call. */
export function buildOverlay(now: Date = new Date()): SampleRecord[] {
  const first = dorothy(now);
  const anchor = new Date(first.patient.nextAppointment!);
  return [first, ...ROSTER.map((r) => fromRoster(r, now, anchor))];
}
