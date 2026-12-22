'use client';
import React from 'react';
import { Database, Play, Sparkle } from '@phosphor-icons/react';
import ContentSurface from '@/components/layout/ContentSurface';
import PageHeader from '@/components/layout/PageHeader';
import { useDemo } from '@/contexts/DemoContext';
import { getDataMode, resolveDataMode, type DataModeState } from '@/lib/dataMode';
import { AI_MODEL_CONFIGS, AI_MODEL_PRESETS } from '@/types/ai-models';

function Row({ icon, title, note, children }: { icon: React.ReactNode; title: string; note?: string; children: React.ReactNode }) {
  return (
    <li className="flex min-h-[4.5rem] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-iris-soft text-iris [&_svg]:size-5" aria-hidden>{icon}</span>
      <div className="min-w-0 flex-1">
        <h2 className="text-[0.9375rem] font-semibold text-ink">{title}</h2>
        {note ? <p className="text-[0.8125rem] text-muted-foreground">{note}</p> : null}
      </div>
      {children}
    </li>
  );
}

export default function SettingsScreenView() {
  const { startDemo } = useDemo();
  const [mode, setMode] = React.useState<DataModeState | null>(getDataMode);
  React.useEffect(() => { resolveDataMode().then(setMode); }, []);
  const live = mode?.source === 'supabase';

  return (
    <ContentSurface>
      <div className="max-w-[720px]">
        <PageHeader title="Settings" />
        <ul className="divide-y divide-hairline rounded-[var(--radius-lg)] bg-card shadow-card ring-1 ring-hairline/70">
          <Row icon={<Database />} title="Patient records" note={live ? 'Connected to your database' : 'Bundled demo data'}>
            {mode ? (
              <span title={mode.detail} className={`inline-flex h-7 items-center gap-2 rounded-full px-3 text-xs font-semibold ${live ? 'bg-ok-soft text-ok' : 'bg-well text-ink-2'}`}>
                <span className="size-1.5 rounded-full bg-current" aria-hidden />
                {live ? 'Live' : 'Demo'}
              </span>
            ) : null}
          </Row>
          <Row icon={<Sparkle />} title="AI model" note="Used by every AI feature">
            <span className="text-sm font-medium text-ink">{AI_MODEL_CONFIGS[AI_MODEL_PRESETS.REASONING].displayName}</span>
          </Row>
          <Row icon={<Play />} title="Guided demo" note="A sample visit and its note">
            <button type="button" onClick={startDemo} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-iris px-5 text-sm font-semibold text-white hover:opacity-90">
              <Play size={14} weight="fill" aria-hidden /> Start demo
            </button>
          </Row>
        </ul>
      </div>
    </ContentSurface>
  );
}
