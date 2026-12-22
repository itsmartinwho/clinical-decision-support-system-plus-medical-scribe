// "Who is this patient", from their records: the curated summary when there is
// one (Patient.problems and friends), otherwise what the visits hold. Nothing is
// made up: what is not recorded is left empty.

import { ageFrom, sexLabel } from './format';
import type { EncounterDetailsWrapper, LabResult, Medication, Patient, Problem } from './types';

export const patientLine = (p: Patient): string => {
  const age = ageFrom(p.dateOfBirth);
  return [age, p.gender ? sexLabel(p.gender) : null, p.language].filter((x) => x !== null && x !== undefined && x !== '').join(' · ');
};

const newestFirst = (visits: EncounterDetailsWrapper[]) =>
  [...visits].sort((a, b) => b.encounter.scheduledStart.localeCompare(a.encounter.scheduledStart));

export function problemsOf(patient: Patient, visits: EncounterDetailsWrapper[]): Problem[] {
  if (patient.problems) return patient.problems;
  const seen = new Map<string, Problem>();
  // Oldest last, so `since` ends up as the first time it was recorded.
  for (const { encounter, diagnoses } of newestFirst(visits)) {
    for (const d of diagnoses) {
      const name = d.description?.trim();
      if (!name) continue;
      seen.set(name.toLowerCase(), {
        name,
        code: d.code,
        since: encounter.scheduledStart ? encounter.scheduledStart.slice(0, 4) : undefined,
      });
    }
  }
  return [...seen.values()];
}

/** For a record without a medication list: the treatments of its visits, latest first. */
export function medicationsOf(patient: Patient, visits: EncounterDetailsWrapper[]): Medication[] {
  if (patient.medications) return patient.medications;
  const seen = new Map<string, Medication>();
  for (const { encounter } of newestFirst(visits)) {
    for (const t of encounter.treatments ?? []) {
      const name = t?.drug?.trim();
      if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), { name });
    }
  }
  return [...seen.values()];
}

export interface Trend {
  name: string;
  unit: string;
  low?: number;
  high?: number;
  points: Array<{ date: string; value: number }>;
}

/** "2-3", "3.5–5.0 mmol/L", "<7", ">60", "≤ 200". */
export function parseRange(range?: string): { low?: number; high?: number } {
  if (!range) return {};
  const between = range.match(/(-?\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)/);
  if (between) return { low: Number(between[1]), high: Number(between[2]) };
  const bound = range.match(/([<>≤≥])\s*=?\s*(\d+(?:\.\d+)?)/);
  if (!bound) return {};
  return bound[1] === '<' || bound[1] === '≤' ? { high: Number(bound[2]) } : { low: Number(bound[2]) };
}

export const outOfRange = (value: number, { low, high }: { low?: number; high?: number }): 'High' | 'Low' | null =>
  high !== undefined && value > high ? 'High' : low !== undefined && value < low ? 'Low' : null;

/** One series per numeric test, oldest first. Tests whose latest value is out of range come first. */
export function trendsOf(labs: LabResult[]): Trend[] {
  const byName = new Map<string, Trend>();
  const usable = labs.filter((l) => l.dateTime && String(l.value).trim() !== '' && Number.isFinite(Number(l.value)));
  // Tests keep the record's order; each one's points are put in date order below.
  for (const lab of usable) {
    const key = lab.name.trim().toLowerCase();
    const trend = byName.get(key) ?? { name: lab.name, unit: lab.units ?? '', points: [] };
    Object.assign(trend, parseRange(lab.referenceRange));
    trend.points.push({ date: lab.dateTime!, value: Number(lab.value) });
    byName.set(key, trend);
  }
  byName.forEach((t) => t.points.sort((a, b) => a.date.localeCompare(b.date)));
  const off = (t: Trend) => (outOfRange(t.points[t.points.length - 1].value, t) ? 0 : 1);
  return [...byName.values()].sort((a, b) => off(a) - off(b));
}
