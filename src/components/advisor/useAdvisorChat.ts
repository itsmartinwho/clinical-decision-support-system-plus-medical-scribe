'use client';

// The conversation: sending, streaming from /api/advisor, stopping, retrying,
// and playing the sample patient's scripted answers.

import { useCallback, useEffect, useRef, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type { ScriptedAnswer } from '@/data/demo/case';
import type { Patient } from '@/lib/types';
import type { Specialty } from '@/types/guidelines';
import { answerText, findScripted, matchScripted } from './scripted';
import { ANSWER_AT } from './scriptTimeline';
import type { AssistantMessageContent, ChatMessage } from './chat-types';
import { parser as smdParser, default_renderer as smdRenderer, parser_write as smdWrite, parser_end as smdEnd } from './streaming-markdown/smd';

export interface AskContext {
  patient: Patient | null;
  specialty: Specialty;
  think: boolean;
  papers: boolean;
  answers: ScriptedAnswer[];
  /** In the guided demo: scripted exchanges are never sent to the API. */
  demo: boolean;
}

// The stream is over when the server says [DONE]; this only catches a dead one.
// Long, because running a chart's code can be silent for a while.
const SILENCE_MS = 90_000;

function historyOf(messages: ChatMessage[], demo: boolean) {
  return messages.flatMap((m): Array<{ role: 'user' | 'assistant'; content: string }> => {
    if (demo && m.scripted) return [];
    if (typeof m.content === 'string') return [{ role: 'user', content: m.content }];
    const c = m.content;
    const text = c.scripted ? answerText(c.scripted.answer) : c.finalMarkdown;
    return text ? [{ role: 'assistant', content: text }] : [];
  });
}

export function useAdvisorChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  /** The live streaming-markdown DOM of the answer being written. */
  const roots = useRef<Record<string, HTMLDivElement>>({});
  /** Ends whatever is running: true keeps what has arrived, marked as stopped. */
  const halt = useRef<((stopped: boolean) => void) | null>(null);

  const patch = useCallback((id: string, change: (c: AssistantMessageContent) => AssistantMessageContent, streaming?: boolean) => {
    setMessages((all) => all.map((m) => (m.id === id
      ? { ...m, isStreaming: streaming ?? m.isStreaming, content: change(m.content as AssistantMessageContent) }
      : m)));
  }, []);

  const playScripted = useCallback((id: string) => {
    const start = performance.now();
    const at = (ms: number) => patch(id, (c) => ({ ...c, scripted: { ...c.scripted!, ms } }), ms < ANSWER_AT.end);
    const finish = () => { window.clearInterval(timer); halt.current = null; setBusy(false); };
    const timer = window.setInterval(() => {
      const ms = Math.min(ANSWER_AT.end, performance.now() - start);
      at(ms);
      if (ms >= ANSWER_AT.end) finish();
    }, 40);
    halt.current = (stopped) => {
      finish();
      if (stopped) patch(id, (c) => ({ ...c, stopped: true }), false);
    };
  }, [patch]);

  const stream = useCallback((id: string, apiUrl: string) => {
    const root = document.createElement('div');
    roots.current[id] = root;
    const parser = smdParser(smdRenderer(root));
    let markdown = '';
    let done = false;
    let silence: number | undefined;
    const source = new EventSource(apiUrl);

    const finish = (end: Partial<AssistantMessageContent> = {}) => {
      if (done) return;
      done = true;
      window.clearTimeout(silence);
      source.close();
      smdEnd(parser);
      delete roots.current[id];
      halt.current = null;
      patch(id, (c) => ({ ...c, isMarkdownStream: false, chartLoading: false, finalMarkdown: markdown, ...end }), false);
      setBusy(false);
    };
    const wait = () => {
      window.clearTimeout(silence);
      silence = window.setTimeout(() => finish(markdown ? {} : { failed: true }), SILENCE_MS);
    };
    halt.current = (stopped) => finish({ stopped });
    wait();

    source.onmessage = (event) => {
      if (event.data === '[DONE]') { finish(); return; }
      let data: any;
      try { data = JSON.parse(event.data); } catch { return; }
      wait();

      if (data.content && !data.type) {
        smdWrite(parser, data.content);
        markdown += data.content;
        // A change of state so that the view follows the text down.
        patch(id, (c) => ({ ...c }));
      } else if (data.type === 'tool_code_chunk') {
        patch(id, (c) => ({ ...c, toolCode: { language: data.language, content: (c.toolCode?.content ?? '') + data.content } }));
      } else if (data.type === 'code_interpreter_output') {
        patch(id, (c) => withCodeOutput(c, data.content));
      } else if (data.type === 'code_interpreter_code') {
        if (data.content?.includes('plt.') || data.content?.includes('matplotlib')) {
          patch(id, (c) => ({ ...c, chartLoading: true, toolCode: { language: 'python', content: data.content } }));
        }
      } else if (data.type === 'code_interpreter_image') {
        patch(id, (c) => ({ ...c, chartLoading: false, codeInterpreterImageId: data.file_id }));
      } else if (data.type === 'code_interpreter_image_id') {
        // A chart from the Responses API lives in a container.
        const image = data.container_id ? `${data.file_id}?container_id=${encodeURIComponent(data.container_id)}` : data.file_id;
        patch(id, (c) => ({ ...c, chartLoading: false, codeInterpreterImageId: image }));
      } else if (data.error) {
        console.error('Advisor:', data.error);
        finish({ failed: true });
      }
    };
    source.onerror = () => finish({ failed: true });
  }, [patch]);

  /** `followUp` marks a tap on a scripted answer's own suggestion, which stays scripted. */
  const send = useCallback((text: string, ctx: AskContext, { followUp = false, after = messages } = {}) => {
    const question = text.trim();
    if (!question || halt.current) return;
    const scripted = followUp ? findScripted(question, ctx.answers) : matchScripted(question, ctx.patient?.id, ctx.answers);
    const id = uuidv4();
    setMessages([
      ...after,
      { id: uuidv4(), role: 'user', content: question, scripted: !!scripted },
      { id, role: 'assistant', scripted: !!scripted, isStreaming: true, content: scripted ? { scripted: { answer: scripted, ms: 0 } } : { isMarkdownStream: true } },
    ]);
    setBusy(true);
    if (scripted) { playScripted(id); return; }

    const content = ctx.papers ? `${question}\n\nInclude recent peer-reviewed medical papers.` : question;
    const payload = {
      messages: [
        ...(ctx.patient ? [{ role: 'system', content: JSON.stringify({ patient: ctx.patient }) }] : []),
        ...historyOf(after, ctx.demo),
        { role: 'user', content },
      ],
    };
    let url = `/api/advisor?payload=${encodeURIComponent(JSON.stringify(payload))}&think=${ctx.think}`;
    if (ctx.patient?.id) url += `&patientId=${encodeURIComponent(ctx.patient.id)}`;
    if (ctx.specialty !== 'All') url += `&specialty=${encodeURIComponent(ctx.specialty)}`;
    stream(id, url);
  }, [messages, playScripted, stream]);

  /** Ask the same question again, in place of the answer that failed. */
  const retry = useCallback((assistantId: string, ctx: AskContext) => {
    const i = messages.findIndex((m) => m.id === assistantId);
    const question = messages[i - 1];
    if (!question || typeof question.content !== 'string') return;
    send(question.content, ctx, { after: messages.slice(0, i - 1) });
  }, [messages, send]);

  const stop = useCallback(() => halt.current?.(true), []);
  const reset = useCallback(() => { halt.current?.(false); setMessages([]); }, []);
  useEffect(() => () => halt.current?.(false), []);

  return { messages, busy, roots, send, retry, stop, reset };
}

/** Code Interpreter's output: a table when it is a JSON array of rows, text otherwise. */
function withCodeOutput(c: AssistantMessageContent, output: unknown): AssistantMessageContent {
  if (typeof output !== 'string') return c;
  if (output.trim().startsWith('[') && output.trim().endsWith(']')) {
    try {
      const rows = JSON.parse(output);
      if (Array.isArray(rows) && rows.length > 0 && typeof rows[0] === 'object') {
        const columns = Object.keys(rows[0]).map((key) => ({ accessorKey: key, header: key.charAt(0).toUpperCase() + key.slice(1) }));
        return { ...c, codeInterpreterTableData: { columns, data: rows }, codeInterpreterOutputFormat: 'json' };
      }
    } catch { /* not a table: shown as text */ }
  }
  return { ...c, codeInterpreterOutputText: (c.codeInterpreterOutputText ?? '') + output };
}
