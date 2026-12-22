'use client';
import * as React from 'react';
import { Play } from '@phosphor-icons/react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import DemoReel from '@/components/demo/DemoReel';
import { useDemo } from '@/contexts/DemoContext';
import { PRODUCT_NAME } from '@/lib/brand';

/** Offered once, on a first visit. The Demo button in the header starts it any time. */
export default function DemoIntro() {
  const { isIntroOpen, demoCase, startDemo, closeIntro } = useDemo();
  return (
    <Dialog open={isIntroOpen} onOpenChange={(open) => { if (!open) closeIntro(); }}>
      <DialogContent aria-describedby={undefined} className="intro-dialog !outline-none max-w-[42rem] gap-0 overflow-hidden p-0 sm:min-w-0 sm:p-0" onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus({ preventScroll: true }); }}>
        <DemoReel demoCase={demoCase} />
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-5 px-6 py-5 max-sm:flex-col max-sm:text-center sm:px-7">
          <DialogTitle className="text-[1.375rem] leading-tight sm:text-[1.625rem]">See {PRODUCT_NAME} in action</DialogTitle>
          <div className="flex gap-1.5">
            <Button variant="ghost" size="lg" onClick={closeIntro}>Skip</Button>
            <Button size="lg" onClick={startDemo} iconLeft={<Play weight="fill" />}>Start demo</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
