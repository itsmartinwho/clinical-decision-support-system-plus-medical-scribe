import * as React from 'react';
import { Check, Minus, Warning, X } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';

const NUMBER = /^[<>≤≥]?\s*-?[\d,.]+\s*%?$/;

// A few words the scripted tables use get a small sign beside them.
const SIGNS: Record<string, { icon: typeof Check; tone: string }> = {
  Fits: { icon: Check, tone: 'text-ok' },
  Against: { icon: X, tone: 'text-critical' },
  'Does not explain': { icon: Minus, tone: 'text-ink-muted' },
  'In range': { icon: Check, tone: 'text-ok' },
  Above: { icon: Warning, tone: 'text-flag' },
};

export default function AnswerTable({ columns, rows, highlightRow, caption }: {
  columns: string[];
  rows: string[][];
  highlightRow?: number;
  caption?: string;
}) {
  const numeric = columns.map((_, c) => rows.length > 0 && rows.every((r) => !r[c] || NUMBER.test(r[c])));
  const cell = 'px-2 py-2 align-top first:pl-0 last:pr-0';
  return (
    <table className="w-full border-collapse text-[0.875rem] tabular-nums [overflow-wrap:anywhere]">
      {caption ? <caption className="sr-only">{caption}</caption> : null}
      <thead>
        <tr className="border-b border-hairline">
          {columns.map((name, c) => (
            <th key={name} scope="col" className={cn(cell, 'pt-0 text-left align-bottom text-[0.8125rem] font-medium text-ink-muted', numeric[c] && 'text-right')}>{name}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, r) => {
          const marked = r === highlightRow;
          return (
            <tr key={r} className={cn('border-b border-hairline/70 last:border-0', marked && 'font-semibold')}>
              {row.map((value, c) => {
                const sign = SIGNS[value];
                const Icon = marked && value === 'Above' ? Warning : sign?.icon;
                return (
                  <td key={c} className={cn(cell, numeric[c] && 'text-right', marked && value === 'Above' && 'text-critical')}>
                    {Icon ? (
                      <span className="inline-flex items-start gap-1.5 [overflow-wrap:normal]">
                        <Icon size={14} weight={marked ? 'fill' : 'bold'} className={cn('mt-[3px] shrink-0', marked && value === 'Above' ? 'text-critical' : sign!.tone)} aria-hidden />
                        {value}
                      </span>
                    ) : value}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
