'use client';
import * as React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowSquareOut, Star, X } from '@phosphor-icons/react';
import { IconButton } from '@/components/visit/parts';
import { gradeLabel, plainText } from '@/services/guidelines/guidelineUIService';
import type { GuidelineModalData } from '@/types/guidelines';
import { cn } from '@/lib/utils';

export function GradeMark({ grade, className }: { grade: string; className?: string }) {
  return (
    <span className={cn('inline-flex h-6 items-center whitespace-nowrap rounded-full bg-iris-soft px-2.5 text-xs font-semibold text-iris', className)}>
      {gradeLabel(grade)}
    </span>
  );
}

export function FavouriteButton({ on, onToggle, className }: { on: boolean; onToggle: () => void; className?: string }) {
  return (
    <IconButton label={on ? 'Remove from favourites' : 'Add to favourites'} aria-pressed={on} onClick={onToggle} className={className}>
      <Star size={18} weight={on ? 'fill' : 'regular'} className={cn(on && 'text-flag')} aria-hidden />
    </IconButton>
  );
}

/** One recommendation in full, in a panel at the right. */
export default function GuidelineModal({ modalData, isOpen, onClose, isBookmarked, onBookmarkToggle }: {
  modalData: GuidelineModalData;
  isOpen: boolean;
  onClose: () => void;
  isBookmarked: boolean;
  onBookmarkToggle: () => void;
}) {
  const { organization, publication_date: published, grade, url } = modalData.metadata;
  // Opened from state rather than a trigger, so focus is handed back by hand.
  const opener = React.useRef<HTMLElement | null>(null);
  const [main, ...rest] = modalData.sections.map((s) => ({ ...s, content: plainText(s.content) })).filter((s) => s.content);

  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="glass-backdrop fixed inset-0 z-[10000] data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            opener.current = document.activeElement as HTMLElement | null;
            (event.currentTarget as HTMLElement).focus();
          }}
          onCloseAutoFocus={(event) => { event.preventDefault(); opener.current?.focus(); }}
          className="fixed right-0 top-0 z-[10001] flex w-full flex-col bg-card shadow-float outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-right-8 data-[state=open]:fade-in-0 motion-reduce:!animate-none sm:right-3 sm:top-3 sm:w-[32rem] sm:rounded-[var(--radius-lg)]"
          style={{ bottom: 'var(--demo-bar, 0px)' }}
        >
          <div className="flex min-h-[3.5rem] items-center justify-between gap-3 pl-6 pr-3 pt-2">
            <p className="text-[0.8125rem] text-muted-foreground">{[organization, published?.slice(0, 4)].filter(Boolean).join(' · ')}</p>
            <div className="flex items-center">
              <FavouriteButton on={isBookmarked} onToggle={onBookmarkToggle} />
              <Dialog.Close asChild>
                <IconButton label="Close"><X size={18} aria-hidden /></IconButton>
              </Dialog.Close>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
            <Dialog.Title className="font-display text-[1.75rem] font-light leading-tight text-ink">{modalData.title}</Dialog.Title>
            {grade ? <GradeMark grade={grade} className="mt-3" /> : null}
            {main ? <p className="mt-5 whitespace-pre-line text-[1.0625rem] font-medium leading-relaxed text-ink">{main.content}</p> : null}
            {rest.map((section) => (
              <p key={section.id} className="mt-4 whitespace-pre-line text-[0.9375rem] leading-relaxed text-ink-2">{section.content}</p>
            ))}
          </div>
          {url ? (
            <div className="border-t border-hairline px-6 py-4">
              <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-iris px-5 text-sm font-semibold text-white hover:opacity-90">
                Read at the source <ArrowSquareOut size={16} aria-hidden />
              </a>
            </div>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
