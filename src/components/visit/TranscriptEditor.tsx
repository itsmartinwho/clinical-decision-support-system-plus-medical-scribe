import * as React from 'react';

/** The transcript as plain text: typed, pasted, or corrected by hand. */
export default function TranscriptEditor({ value, onChange, autoFocus }: { value: string; onChange: (value: string) => void; autoFocus?: boolean }) {
  return (
    <div className="flex min-h-0 flex-1 px-3 pb-3">
      <textarea
        aria-label="Transcript"
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={'Doctor: What brings you in?\nPatient: …'}
        className="min-h-0 w-full flex-1 resize-none rounded-xl bg-well/50 px-4 py-3 text-base leading-relaxed ring-1 ring-inset ring-hairline placeholder:text-muted-foreground"
      />
    </div>
  );
}
