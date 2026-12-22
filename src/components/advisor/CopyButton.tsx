'use client';

import * as React from 'react';
import { Check, Copy } from '@phosphor-icons/react';

export default function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = React.useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch { /* clipboard blocked: nothing to say */ }
  };
  const label = copied ? 'Copied' : 'Copy answer';
  return (
    <button type="button" onClick={copy} aria-label={label} title={label} className="inline-flex h-10 w-10 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-card hover:text-ink">
      {copied ? <Check size={17} weight="bold" className="text-ok" /> : <Copy size={17} />}
    </button>
  );
}
