'use client';
import React, { useState } from 'react';
import ContentSurface from '@/components/layout/ContentSurface';
import PageHeader from '@/components/layout/PageHeader';
import { Card, CardHeader, CardContent, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getDataMode } from '@/lib/dataMode';
import { AI_MODEL_CONFIGS, AIModelType } from '@/types/ai-models';
import { TYPESAFE_SYSTEM_ONE_MODEL } from '@/lib/ai/gpt-models';

export default function SettingsScreenView() {
  const dataMode = getDataMode();
  const [confidenceThreshold, setConfidenceThreshold] = useState(0.8);

  return (
    <ContentSurface className="space-y-6">
      <PageHeader
        title="Clinical & Model Settings"
        meta="Alert sensitivity thresholds, data source connection, and clinical reasoning model routing."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Clinical Alert &amp; Data Preferences</CardTitle>
            <CardDescription>
              Configure consultation alert thresholds and active patient panel connection.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <div>
                <p className="font-medium text-ink">Active Patient Cohort</p>
                <p className="text-xs text-muted-foreground">
                  {dataMode?.source === 'supabase'
                    ? 'Connected to live clinical database'
                    : 'Local clinical reference panel'}
                </p>
              </div>
              <Badge variant={dataMode?.source === 'supabase' ? 'default' : 'secondary'}>
                {dataMode?.source === 'supabase' ? 'Live Database' : 'Reference Panel'}
              </Badge>
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <label htmlFor="confidence-slider" className="font-medium text-ink">
                  Real-Time Alert Confidence Threshold
                </label>
                <span className="font-mono text-xs font-medium text-ink tabular-nums">
                  {Math.round(confidenceThreshold * 100)}%
                </span>
              </div>
              <input
                id="confidence-slider"
                type="range"
                min={0.5}
                max={0.95}
                step={0.05}
                value={confidenceThreshold}
                onChange={(e) => setConfidenceThreshold(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <p className="text-xs text-muted-foreground">
                Alerts below this posterior confidence score are suppressed during active consultations to prevent alert fatigue.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Clinical Model Routing</CardTitle>
            <CardDescription>
              Reasoning models and rubric calibration used across consultation analysis and alert scoring.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {Object.values(AIModelType).map((modelKey) => {
              const cfg = AI_MODEL_CONFIGS[modelKey];
              return (
                <div
                  key={modelKey}
                  className="flex items-start justify-between gap-4 rounded-lg border border-hairline bg-well/40 p-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-ink">{cfg.displayName}</span>
                      <code className="rounded bg-card px-1.5 py-0.5 text-xs text-muted-foreground border border-hairline">
                        {cfg.name}
                      </code>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{cfg.description}</p>
                  </div>
                  <Badge variant="outline" className="shrink-0 tabular-nums">
                    {(cfg.maxTokens / 1000).toFixed(0)}k ctx
                  </Badge>
                </div>
              );
            })}

            <div className="flex items-start justify-between gap-4 rounded-lg border border-hairline bg-well/40 p-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-ink">TypeSafe System One</span>
                  <code className="rounded bg-card px-1.5 py-0.5 text-xs text-muted-foreground border border-hairline">
                    {TYPESAFE_SYSTEM_ONE_MODEL}
                  </code>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Optional sub-second rubric calibration (/v1/systemone) for alert actionability and false-positive filtering when TYPESAFE_API_KEY is set locally.
                </p>
              </div>
              <Badge variant="outline" className="shrink-0">
                Rubric Gate
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </ContentSurface>
  );
}
