import { describe, expect, it } from 'vitest';
import { buildDemoCase, DEMO_PATIENT_ID, DEMO_VISIT_ID } from '@/data/demo/case';
import { buildOverlay } from '@/lib/demo/overlay';
import { isSampleEncounter, isSamplePatient } from '@/lib/demo/sample';

const now = new Date('2026-12-22T09:10:00');
const records = buildOverlay(now);
const [dorothy, ...others] = records;

describe('sample overlay', () => {
  it('holds nothing about Dorothy that contradicts the case', () => {
    const demo = buildDemoCase(now);
    const codes = dorothy.diagnoses.map((d) => d.code).concat(dorothy.patient.problems!.map((p) => p.code));
    expect(new Set(codes)).toEqual(new Set(['E11.65', 'I82.409', 'C92.01', 'Z51.81', 'Z79.01']));
    expect(JSON.stringify(dorothy)).not.toMatch(/lupus|M32|constipation|K59/i);
    expect(dorothy.patient.medications).toEqual(demo.medications);
    for (const series of demo.labs) {
      const values = dorothy.labResults.filter((l) => l.name === series.name).map((l) => l.value);
      // Today's results arrive after the visit.
      expect(values).toEqual(series.points.map((p) => p.value));
    }
  });

  it('has her visit of today still to come, and the rest in the past', () => {
    const today = dorothy.encounters.find((e) => e.id === DEMO_VISIT_ID)!;
    expect(new Date(today.scheduledStart) > now).toBe(true);
    expect(today.actualEnd).toBeUndefined();
    for (const e of dorothy.encounters.filter((x) => x.id !== DEMO_VISIT_ID)) {
      expect(new Date(e.actualEnd!) < now).toBe(true);
    }
  });

  it('keeps every series in date order, none in the future', () => {
    for (const { labResults } of records) {
      for (const name of new Set(labResults.map((l) => l.name))) {
        const dates = labResults.filter((l) => l.name === name).map((l) => l.dateTime!);
        expect(dates).toEqual([...dates].sort());
        expect(new Date(dates.at(-1)!) <= new Date(now.getTime() + 86_400_000 / 4)).toBe(true);
      }
    }
  });

  it('gives everyone a chart that opens', () => {
    expect(others).toHaveLength(4);
    for (const { patient, encounters, diagnoses, labResults } of records) {
      expect(isSamplePatient(patient.id)).toBe(true);
      expect(patient.problems!.length).toBeGreaterThanOrEqual(2);
      expect(patient.medications!.length).toBeGreaterThan(0);
      expect(labResults.length).toBeGreaterThan(0);
      expect(encounters.length).toBeGreaterThanOrEqual(2);
      const ids = new Set(encounters.map((e) => e.id));
      expect(ids.size).toBe(encounters.length);
      for (const e of encounters) {
        expect(isSampleEncounter(e.id)).toBe(true);
        expect(e.id).not.toContain('_'); // ids are joined to patient ids with one
        expect(e.patientId).toBe(patient.id);
      }
      for (const d of diagnoses) expect(ids.has(d.encounterId)).toBe(true);
      for (const l of labResults) if (l.encounterId) expect(ids.has(l.encounterId)).toBe(true);
    }
    expect(dorothy.patient.id).toBe(DEMO_PATIENT_ID);
  });

  it('keeps the day\'s list on the day, whatever the hour', () => {
    for (const hour of [0, 9, 22, 23]) {
      const now = new Date(2026, 4, 12, hour, 40);
      const times = buildOverlay(now)
        .flatMap((r) => r.encounters)
        .filter((e) => ['sample-walter-today', 'sample-aisha-today', 'sample-thomas-today'].includes(e.id));
      expect(times).toHaveLength(3);
      for (const e of times) expect(new Date(e.scheduledStart!).toDateString()).toBe(now.toDateString());
    }
  });
});
