'use client';
import * as React from 'react';
import { Check, CopySimple } from '@phosphor-icons/react';
import { IconButton } from '@/components/visit/parts';

export default function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <IconButton
      label={copied ? 'Copied' : 'Copy'}
      onClick={() => { void navigator.clipboard?.writeText(text).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1600); }); }}
    >
      {copied ? <Check size={18} weight="bold" className="text-ok" /> : <CopySimple size={18} />}
    </IconButton>
  );
}
