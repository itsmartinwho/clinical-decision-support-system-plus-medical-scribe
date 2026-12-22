'use client';
import * as React from 'react';
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';

/** Asked before a visit with something in it is closed. */
export default function LeaveVisitDialog({ open, recording, isNew, saving, onStay, onDiscard, onSave }: {
  open: boolean; recording: boolean;
  /** The visit was made here, so discarding it removes it altogether. */
  isNew: boolean;
  saving: boolean; onStay: () => void; onDiscard: () => void; onSave: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!next) onStay(); }}>
      <AlertDialogContent className="max-w-[min(28rem,calc(100vw-1.5rem))] rounded-[var(--radius-lg)] sm:rounded-[var(--radius-lg)]">
        <AlertDialogTitle className="font-display text-[1.625rem] font-light leading-tight tracking-[-0.015em]">
          {recording ? 'Stop recording and save?' : 'Save this visit?'}
        </AlertDialogTitle>
        <AlertDialogDescription className="text-[0.9375rem] text-ink-2">
          {isNew ? 'Discarding deletes the visit and its transcript.' : 'Discarding leaves the visit as it was.'}
        </AlertDialogDescription>
        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onStay} className="mr-auto">Keep going</Button>
          <Button variant="outline" onClick={onDiscard} disabled={saving} className="text-critical">Discard</Button>
          <Button onClick={onSave} disabled={saving}>{saving ? 'Saving' : 'Save visit'}</Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
