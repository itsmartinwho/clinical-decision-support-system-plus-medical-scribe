'use client';

import * as React from 'react';
import { CaretDown } from '@phosphor-icons/react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';

/** A titled row that opens. The content stays mounted once opened, so edits survive closing it. */
export default function Fold({ title, icon: Icon, hint, defaultOpen = false, forceOpen = false, children, className }: {
  title: string; icon: React.ElementType; hint?: React.ReactNode; defaultOpen?: boolean; forceOpen?: boolean;
  children: React.ReactNode; className?: string;
}) {
  const [open, setOpen] = React.useState(defaultOpen);
  const [opened, setOpened] = React.useState(defaultOpen);
  const isOpen = open || forceOpen;
  React.useEffect(() => { if (isOpen) setOpened(true); }, [isOpen]);
  return (
    <Collapsible open={isOpen} onOpenChange={setOpen} className={cn('border-t border-hairline', className)}>
      <CollapsibleTrigger className="group flex min-h-[3rem] w-full items-center gap-3 py-2 text-left focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/35">
        <Icon size={18} className="shrink-0 text-iris" aria-hidden />
        <span className="text-[0.9375rem] font-semibold text-ink">{title}</span>
        {hint ? <span className="min-w-0 truncate text-[0.8125rem] text-muted-foreground">{hint}</span> : null}
        <CaretDown size={14} className={cn('ml-auto shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none', isOpen && 'rotate-180')} aria-hidden />
      </CollapsibleTrigger>
      <CollapsibleContent forceMount hidden={!isOpen} className="pb-5">
        {opened ? children : null}
      </CollapsibleContent>
    </Collapsible>
  );
}
