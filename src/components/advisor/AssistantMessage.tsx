'use client';

// A written answer from the assistant: its Markdown, what its code produced,
// the guidelines it cites, and what to do if it failed.

import * as React from 'react';
import Image from 'next/image';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import DOMPurify from 'dompurify';
import { ArrowClockwise, WarningCircle } from '@phosphor-icons/react';
import MarkLoader from '@/components/brand/MarkLoader';
import { ChartRenderer } from './chart-renderer';
import GuidelineReferences from './GuidelineReferences';
import AnswerTable from './AnswerTable';
import CopyButton from './CopyButton';
import type { AssistantMessageContent, GuidelineReference } from './chat-types';
import styles from './answer.module.css';

/** A Python block that draws is run, and shown as its chart. */
const components = {
  pre: ({ node, children, ...props }: any) => {
    const code = React.isValidElement<{ className?: string; children?: React.ReactNode }>(children) ? children.props : null;
    const source = String(code?.children ?? '').replace(/\n$/, '');
    if (code?.className?.includes('language-python') && (source.includes('plt.') || source.includes('matplotlib'))) {
      return <ChartRenderer pythonCode={source} />;
    }
    return <pre {...props}>{children}</pre>;
  },
};

function GeneratedImage({ imageId }: { imageId: string }) {
  const [failed, setFailed] = React.useState(false);
  if (failed) return <p className="text-[0.8125rem] text-ink-muted">The chart could not be loaded.</p>;
  return (
    <div className="rounded-[var(--radius-lg)] bg-card p-3 shadow-card">
      <div className="relative aspect-video w-full">
        <Image src={`/api/advisor/image/${imageId}`} alt="Chart made by the assistant" fill style={{ objectFit: 'contain' }} onError={() => setFailed(true)} />
      </div>
    </div>
  );
}

/** The streaming parser writes into its own DOM node; this only hosts it. */
function LiveMarkdown({ root }: { root: HTMLDivElement }) {
  const host = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { host.current?.replaceChildren(root); }, [root]);
  return <div ref={host} className={styles.body} />;
}

export default function AssistantMessage({ content, streaming, liveRoot, onReference, onRetry }: {
  content: AssistantMessageContent;
  streaming?: boolean;
  liveRoot?: HTMLDivElement;
  onReference: (reference: GuidelineReference) => void;
  onRetry: () => void;
}) {
  const { finalMarkdown, codeInterpreterTableData: data, codeInterpreterOutputText: output, codeInterpreterImageId: image } = content;
  const waiting = streaming && !liveRoot?.textContent && !image && !data;

  return (
    <div className="space-y-3">
      {streaming && liveRoot ? <LiveMarkdown root={liveRoot} /> : null}
      {!streaming && finalMarkdown ? (
        <div className={styles.body}>
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>{DOMPurify.sanitize(finalMarkdown)}</ReactMarkdown>
        </div>
      ) : null}

      {data ? (
        <div className="rounded-[var(--radius-lg)] bg-card p-4 shadow-card">
          <AnswerTable columns={data.columns.map((c) => c.header)} rows={data.data.map((row) => data.columns.map((c) => String(row[c.accessorKey] ?? '')))} />
        </div>
      ) : output ? (
        <pre className="data-mono overflow-x-auto rounded-xl bg-well p-3 text-xs">{output}</pre>
      ) : null}
      {image ? <GeneratedImage imageId={image} /> : null}

      {waiting || (content.chartLoading && !image) ? (
        <p role="status" aria-label="Writing" className="flex h-8 items-center gap-2 text-[0.8125rem] text-ink-muted">
          <MarkLoader size={20} className="text-iris" />{content.heartbeatMessage}
        </p>
      ) : null}

      {content.guidelineReferences?.length ? (
        <GuidelineReferences references={content.guidelineReferences} onReferenceClick={onReference} />
      ) : null}

      {content.failed ? (
        <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[0.9375rem] text-ink-2">
          <WarningCircle size={20} className="text-flag" aria-hidden />
          <span>I couldn&apos;t answer that just now.</span>
          <button type="button" onClick={onRetry} className="inline-flex h-10 items-center gap-2 rounded-full border border-hairline bg-card px-4 text-sm font-semibold text-ink hover:bg-well">
            <ArrowClockwise size={15} weight="bold" aria-hidden />Retry
          </button>
        </div>
      ) : content.stopped ? (
        <p className="text-[0.8125rem] text-ink-muted">Stopped</p>
      ) : null}

      {!streaming && finalMarkdown ? <CopyButton text={finalMarkdown} /> : null}
    </div>
  );
}
