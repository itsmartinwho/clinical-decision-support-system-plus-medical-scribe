'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import ContentSurface from '@/components/layout/ContentSurface';
import PageHeader from '@/components/layout/PageHeader';
import AlertDashboard from '@/components/alerts/AlertDashboard';

export default function AlertsScreenView() {
  const router = useRouter();
  return (
    <ContentSurface>
      <PageHeader title="Alerts" />
      <AlertDashboard
        onAlertAction={(_id, action, alert) => {
          // "Open chart" is a link and needs nothing here; an accepted stored alert goes to its chart.
          if (action === 'accept' && alert?.patientId) router.push(`/patients/${alert.patientId}`);
        }}
      />
    </ContentSurface>
  );
}
