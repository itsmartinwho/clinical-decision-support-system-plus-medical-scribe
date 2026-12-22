'use client';

// Ask: a clinician's questions about a patient or a guideline, before or after
// a visit. In the guided demo's last step it asks one by itself.

import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import ContentSurface from '@/components/layout/ContentSurface';
import GuidelineModal from '@/components/guidelines/GuidelineModal';
import { useDemo } from '@/contexts/DemoContext';
import { DEMO_PATIENT_ID } from '@/data/demo/case';
import { prefersReducedMotion } from '@/services/demo/demoTiming';
import { supabaseDataService } from '@/lib/supabaseDataService';
import type { Patient } from '@/lib/types';
import type { Specialty } from '@/types/guidelines';
import Composer from '@/components/advisor/Composer';
import EmptyState from '@/components/advisor/EmptyState';
import Conversation from '@/components/advisor/Conversation';
import { useAdvisorChat, type AskContext } from '@/components/advisor/useAdvisorChat';
import { useGuidelineModal } from '@/components/advisor/useGuidelineModal';
import { useSpecialtySuggestion } from '@/components/advisor/useSpecialtySuggestion';
import { demoAskFrame } from '@/components/advisor/scriptTimeline';
import type { ChatMessage } from '@/components/advisor/chat-types';

export default function AdvisorView() {
  const { demoCase, step, elapsedMs, settled } = useDemo();
  const demo = step === 'ask';
  const playing = demo && !settled;
  const patientId = useSearchParams().get('patientId');
  const chat = useAdvisorChat();
  const guideline = useGuidelineModal();

  const [input, setInput] = React.useState('');
  const [patient, setPatient] = React.useState<Patient | null>(null);
  const [specialty, setSpecialty] = React.useState<Specialty>('All');
  const [papers, setPapers] = React.useState(false);
  const [think, setThink] = React.useState(false);
  const specialtyHint = useSpecialtySuggestion(specialty);

  // The demo and ?patientId= attach their patient on arrival.
  const attachId = demo ? DEMO_PATIENT_ID : patientId;
  React.useEffect(() => {
    if (!attachId) return;
    let stale = false;
    // The sample patient is known before the records load, so never flashes in late.
    if (attachId === DEMO_PATIENT_ID) setPatient(demoCase.patient as unknown as Patient);
    supabaseDataService.loadPatientData()
      .then(() => {
        const found = supabaseDataService.getPatient(attachId);
        if (!stale && found) setPatient(found);
      })
      .catch(() => { /* asked without a patient */ });
    return () => { stale = true; };
  }, [attachId, demoCase]);

  // Going into or out of the demo starts a clean conversation.
  const wasDemo = React.useRef(demo);
  const { reset } = chat;
  React.useEffect(() => {
    if (wasDemo.current === demo) return;
    wasDemo.current = demo;
    reset();
    setInput('');
  }, [demo, reset]);

  const attach = (next: Patient | null) => {
    setPatient(next);
    specialtyHint.suggestFor(next);
  };

  const context: AskContext = { patient, specialty, think, papers, demo, answers: demoCase.answers };
  const ask = (question: string, followUp = false) => {
    if (playing) return;
    chat.send(question, context, { followUp });
    setInput('');
  };

  // The demo's own exchange is drawn from its clock, not kept in state.
  const opening = demoCase.answers[0];
  const frame = demo ? demoAskFrame(elapsedMs, opening.question, prefersReducedMotion()) : null;
  const messages: ChatMessage[] = frame?.sent
    ? [
        { id: 'demo-question', role: 'user', content: opening.question, scripted: true },
        { id: 'demo-answer', role: 'assistant', scripted: true, isStreaming: playing, content: { scripted: { answer: opening, ms: frame.answerMs } } },
        ...chat.messages,
      ]
    : demo ? [] : chat.messages;
  const empty = messages.length === 0;

  const composer = (
    <Composer
      value={playing ? frame!.typed : input}
      onChange={setInput}
      onSend={() => ask(input)}
      onStop={chat.stop}
      busy={chat.busy}
      locked={playing}
      large={empty}
      patient={patient}
      onPatient={attach}
      specialty={specialty}
      onSpecialty={setSpecialty}
      suggestion={specialtyHint.suggestion}
      onSuggestion={(apply) => {
        if (apply && specialtyHint.suggestion) setSpecialty(specialtyHint.suggestion);
        specialtyHint.dismiss();
      }}
      papers={papers}
      onPapers={() => setPapers((v) => !v)}
      think={think}
      onThink={() => setThink((v) => !v)}
    />
  );

  return (
    <ContentSurface fullBleed>
      {empty ? (
        <div className="min-h-0 flex-1 overflow-y-auto pb-[var(--demo-bar,0rem)]">
          <EmptyState patient={patient} answers={demoCase.answers} composer={composer} locked={playing} onAsk={(q) => ask(q)} onPatient={attach} />
        </div>
      ) : (
        <>
          <h1 className="sr-only">Ask</h1>
          <Conversation
            messages={messages}
            labs={demoCase.labs}
            busy={chat.busy || playing}
            liveRoots={chat.roots.current}
            onAsk={(q) => ask(q, true)}
            onRetry={(id) => chat.retry(id, context)}
            onReference={guideline.open}
          />
          <div className="shrink-0 px-3 pb-[max(0.75rem,var(--demo-bar,0rem),env(safe-area-inset-bottom))] pt-1 sm:px-6">
            <div className="mx-auto w-full max-w-4xl">{composer}</div>
          </div>
        </>
      )}

      {guideline.data && (
        <GuidelineModal
          modalData={guideline.data}
          isOpen
          onClose={guideline.close}
          isBookmarked={guideline.bookmarked}
          onBookmarkToggle={guideline.toggleBookmark}
        />
      )}
    </ContentSurface>
  );
}
