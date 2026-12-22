'use client';

import * as React from 'react';
import type { LabSeries } from '@/data/demo/case';
import AssistantMessage from './AssistantMessage';
import ScriptedAnswerView from './ScriptedAnswerView';
import type { ChatMessage, GuidelineReference } from './chat-types';

export default function Conversation({ messages, labs, busy, liveRoots, onAsk, onRetry, onReference }: {
  messages: ChatMessage[];
  labs: LabSeries[];
  busy: boolean;
  liveRoots: Record<string, HTMLDivElement>;
  onAsk: (question: string) => void;
  onRetry: (assistantId: string) => void;
  onReference: (reference: GuidelineReference) => void;
}) {
  const scroller = React.useRef<HTMLDivElement>(null);
  /** The reader has scrolled back up: leave them there. */
  const reading = React.useRef(false);
  const count = messages.length;
  React.useEffect(() => { reading.current = false; }, [count]);

  // Follow the answer down. A scripted answer is followed only until its
  // question reaches the top, so it is read from the beginning.
  React.useEffect(() => {
    const view = scroller.current;
    if (!view || reading.current) return;
    const questions = view.querySelectorAll<HTMLElement>('[data-question]');
    const question = questions[questions.length - 1];
    let top = view.scrollHeight - view.clientHeight;
    if (question && messages[messages.length - 1]?.scripted) {
      top = Math.min(top, view.scrollTop + question.getBoundingClientRect().top - view.getBoundingClientRect().top - 8);
    }
    view.scrollTop = top;
  }, [messages]);

  const release = () => { reading.current = true; };

  return (
    <div
      ref={scroller}
      className="min-h-0 flex-1 overflow-y-auto px-4 sm:px-6"
      onWheel={(e) => { if (e.deltaY < 0) release(); }}
      onTouchMove={release}
    >
      <div className="mx-auto w-full max-w-4xl space-y-6 pb-6 pt-4">
        {messages.map((m) => {
          if (typeof m.content === 'string') {
            return (
              <div key={m.id} data-question className="flex justify-end">
                <p className="rise-in max-w-[88%] whitespace-pre-wrap rounded-[1.25rem] rounded-br-md bg-ink px-4 py-2.5 text-[0.9375rem] text-white shadow-card sm:max-w-[75%]">{m.content}</p>
              </div>
            );
          }
          const scripted = m.content.scripted;
          return (
            <article key={m.id} aria-label="Answer">
              {scripted ? (
                <ScriptedAnswerView answer={scripted.answer} ms={scripted.ms} labs={labs} stopped={m.content.stopped} busy={busy} onAsk={onAsk} />
              ) : (
                <AssistantMessage content={m.content} streaming={m.isStreaming} liveRoot={liveRoots[m.id]} onReference={onReference} onRetry={() => onRetry(m.id)} />
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
