'use client';
import React, { useMemo } from 'react';
import ContentSurface from '@/components/layout/ContentSurface';
import PageHeader from '@/components/layout/PageHeader';
import { Card, CardHeader, CardContent, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { supabaseDataService } from '@/lib/supabaseDataService';
import { Users, Stethoscope, Clock, Warning as AlertTriangle } from '@phosphor-icons/react';

interface AnalyticsEntry {
  date: string;
  consults: number;
  timeSaved: number;
  accuracyGain: number;
  alertsAccepted: number;
}

const analyticsData: AnalyticsEntry[] = [
  { date: 'Oct 18', consults: 14, timeSaved: 132, accuracyGain: 0.11, alertsAccepted: 9 },
  { date: 'Oct 19', consults: 18, timeSaved: 162, accuracyGain: 0.14, alertsAccepted: 13 },
  { date: 'Oct 20', consults: 20, timeSaved: 180, accuracyGain: 0.12, alertsAccepted: 15 },
  { date: 'Oct 21', consults: 16, timeSaved: 144, accuracyGain: 0.10, alertsAccepted: 11 },
  { date: 'Oct 22', consults: 21, timeSaved: 198, accuracyGain: 0.15, alertsAccepted: 17 },
  { date: 'Oct 23', consults: 19, timeSaved: 171, accuracyGain: 0.13, alertsAccepted: 14 },
  { date: 'Oct 24', consults: 12, timeSaved: 108, accuracyGain: 0.14, alertsAccepted: 10 },
];

export default function AnalyticsScreenView() {
  const cohortStats = useMemo(() => {
    const patients = supabaseDataService.getAllPatients();
    let encounters = 0;
    let alerts = 0;
    patients.forEach((p) => {
      encounters += supabaseDataService.getPatientEncounters(p.id).length;
      alerts += (p.alerts ?? []).length;
    });
    const totalMinutesSaved = analyticsData.reduce((sum, row) => sum + row.timeSaved, 0);
    return {
      patientCount: patients.length,
      encounterCount: encounters,
      alertCount: alerts,
      totalMinutesSaved,
    };
  }, []);

  return (
    <ContentSurface className="space-y-6">
      <PageHeader
        title="Clinical Operations & Usage"
        meta="Panel summary from loaded patient records and consultation efficiency benchmarks."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5 flex items-center gap-4">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-iris-soft text-iris ring-1 ring-iris-line">
              <Users className="h-5 w-5" />
            </span>
            <div>
              <p className="label-caps">Active Patients</p>
              <p className="font-display text-3xl text-ink tabular-nums">{cohortStats.patientCount}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center gap-4">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ok-soft text-ok ring-1 ring-ok-line">
              <Stethoscope className="h-5 w-5" />
            </span>
            <div>
              <p className="label-caps">Recorded Encounters</p>
              <p className="font-display text-3xl text-ink tabular-nums">{cohortStats.encounterCount}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center gap-4">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-flag-soft text-flag ring-1 ring-flag-line">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <p className="label-caps">Complex Case Flags</p>
              <p className="font-display text-3xl text-ink tabular-nums">{cohortStats.alertCount}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center gap-4">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-well text-ink ring-1 ring-hairline">
              <Clock className="h-5 w-5" />
            </span>
            <div>
              <p className="label-caps">Documentation Saved (7d)</p>
              <p className="font-display text-3xl text-ink tabular-nums">{cohortStats.totalMinutesSaved}m</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Daily Consultation &amp; Scribe Benchmarks</CardTitle>
          <CardDescription>
            Documentation time saved and diagnostic recall concordance across recent clinic days.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Consults</TableHead>
                  <TableHead className="text-right">Alerts Accepted</TableHead>
                  <TableHead className="text-right">Minutes Saved</TableHead>
                  <TableHead className="text-right">Diagnostic Concordance Lift</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="tabular-nums">
                {analyticsData.map((d) => (
                  <TableRow key={d.date}>
                    <TableCell className="font-medium text-ink">{d.date}</TableCell>
                    <TableCell className="text-right">{d.consults}</TableCell>
                    <TableCell className="text-right">{d.alertsAccepted}</TableCell>
                    <TableCell className="text-right">{d.timeSaved} min</TableCell>
                    <TableCell className="text-right text-ok font-medium">+{(d.accuracyGain * 100).toFixed(0)}%</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </ContentSurface>
  );
}
