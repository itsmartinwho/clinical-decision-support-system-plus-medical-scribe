import { describe, expect, it } from 'vitest';
import { alertMarks, deckOrder, type VisitAlert } from '@/components/visit/AlertDeck';

const alert = (id: string, severity: VisitAlert['severity'], turn?: number): VisitAlert => ({ id, severity, title: id, turn });
const ids = (list: VisitAlert[]) => list.map((a) => a.id);
// In the order they were raised
const raised = [alert('glyburide', 'critical', 3), alert('bleeding', 'critical', 5), alert('labs', 'warning', 9), alert('vaccine', 'info')];

describe('deckOrder', () => {
  it('puts the newest of the gravest in front, and a later warning never covers it', () => {
    const { front, behind } = deckOrder(raised, {}, null);
    expect(front?.id).toBe('bleeding');
    expect(ids(behind)).toEqual(['glyburide', 'labs', 'vaccine']);
  });

  it('sends a handled alert to the back and brings the next forward', () => {
    const { front, behind } = deckOrder(raised, { bleeding: true }, null);
    expect(front?.id).toBe('glyburide');
    expect(ids(behind)).toEqual(['labs', 'vaccine', 'bleeding']);
  });

  it('shows the one that was picked, handled or not, and loses none', () => {
    const { front, behind } = deckOrder(raised, { bleeding: true }, 'bleeding');
    expect(front?.id).toBe('bleeding');
    expect(ids(behind)).toEqual(['glyburide', 'labs', 'vaccine']);
  });

  it('has nothing in front once every alert is handled, and keeps them all', () => {
    const { front, behind } = deckOrder(raised, Object.fromEntries(raised.map((a) => [a.id, true])), null);
    expect(front).toBeNull();
    expect(behind).toHaveLength(raised.length);
    expect(deckOrder([], {}, null)).toEqual({ front: null, behind: [] });
  });
});

describe('alertMarks', () => {
  it('marks the turn that raised each alert, and none for an alert without one', () => {
    expect(Object.keys(alertMarks(raised)).map(Number)).toEqual([3, 5, 9]);
  });
});
