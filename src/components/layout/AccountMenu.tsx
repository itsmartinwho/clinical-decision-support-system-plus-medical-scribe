'use client';
import * as React from 'react';
import Link from 'next/link';
import { ChartLine, GearSix } from '@phosphor-icons/react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

// The clinician's menu: behind initials.
export default function AccountMenu({ side = 'bottom', align = 'end' }: { side?: 'top' | 'bottom' | 'right'; align?: 'start' | 'end' }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Account"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-iris-soft text-xs font-semibold text-iris ring-1 ring-iris-line transition-shadow hover:ring-iris/50"
        >
          MD
        </button>
      </PopoverTrigger>
      <PopoverContent side={side} align={align} className="w-52 p-1.5">
        <Link href="/analytics" className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm hover:bg-well">
          <ChartLine size={16} className="text-muted-foreground" /> Analytics
        </Link>
        <Link href="/settings" className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm hover:bg-well">
          <GearSix size={16} className="text-muted-foreground" /> Settings
        </Link>
      </PopoverContent>
    </Popover>
  );
}
