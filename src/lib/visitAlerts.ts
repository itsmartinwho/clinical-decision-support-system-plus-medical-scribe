// Turns an alert from the real-time service into what the visit shows: a short
// title, why, what can be done about it, and the turn of the transcript that
// raised it, when its own words can be found there.
import { AlertSeverity, type UnifiedAlert } from '@/types/alerts';
import type { VisitAlert } from '@/components/visit/AlertDeck';
import { clinicalTermsIn, type TranscriptTurn } from '@/lib/transcript';

const COMMON = new Set([
  'about', 'alert', 'after', 'before', 'being', 'check', 'clinical', 'combined', 'consider', 'could', 'current', 'detected', 'during',
  'increase', 'increased', 'mentioned', 'monitor', 'monitoring', 'patient', 'patients', 'possible', 'potential', 'presents', 'recommended',
  'reports', 'review', 'risk', 'should', 'taking', 'their', 'there', 'these', 'this', 'treatment', 'which', 'while', 'with', 'would',
]);

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]+/gu, ' ').replace(/\s+/g, ' ').trim();

/** The turn an alert is about: quoted words first, then its drugs and symptoms, then its rarer words. */
export function turnOfAlert(alert: UnifiedAlert, turns: TranscriptTurn[]): number | undefined {
  const written = [alert.title, alert.message, alert.suggestion, alert.sourceReasoning].filter(Boolean).join(' ');
  const said = turns.map((t) => plain(t.text));

  for (const [, quote] of written.matchAll(/["“]([^"”]{8,})["”]/g)) {
    const at = said.findIndex((t) => t.includes(plain(quote)));
    if (at >= 0) return turns[at].index;
  }

  const data = (alert.relatedData ?? {}) as Record<string, unknown>;
  const drugs = [data.drug1, data.drug2].filter((d): d is string => typeof d === 'string').map(plain);
  const terms = [...new Set([...drugs, ...clinicalTermsIn(`${alert.title} ${alert.message}`).map(plain)])].filter(Boolean);
  const words = [...new Set(plain(`${alert.title} ${alert.message}`).split(' '))].filter((w) => w.length > 4 && !COMMON.has(w));

  // The latest of the turns that say the most of it: an alert follows the
  // words that completed it.
  const best = (list: string[], atLeast: number) => {
    let score = 0;
    let turn: number | undefined;
    said.forEach((t, i) => {
      const n = list.filter((w) => t.includes(w)).length;
      if (n >= atLeast && n >= score) { score = n; turn = turns[i].index; }
    });
    return turn;
  };
  return best(terms, 1) ?? best(words, 2);
}

export function toVisitAlert(alert: UnifiedAlert, turns: TranscriptTurn[]): VisitAlert {
  return {
    id: alert.id,
    severity: alert.severity === AlertSeverity.CRITICAL ? 'critical' : alert.severity === AlertSeverity.WARNING ? 'warning' : 'info',
    title: alert.title,
    detail: alert.message || undefined,
    advice: alert.suggestion || undefined,
    action: alert.suggestion ? 'Add to plan' : undefined,
    turn: turnOfAlert(alert, turns),
  };
}
