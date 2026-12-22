import { describe, expect, it } from 'vitest';
import { filterEntriesForList } from '../src/state/entry-actions.js';

describe('activity history calendar day filter', () => {
  const entries = [
    { id: 'a', activity: 'Lecture', date: '2026-12-20', endDate: '2026-12-20', mins: 30 },
    { id: 'b', activity: 'Prière', date: '2026-12-21', endDate: '2026-12-21', mins: 15 },
    { id: 'c', activity: 'Trajet', date: '2026-12-20', endDate: '2026-12-21', mins: 45 },
  ];

  it('shows only sessions touching the selected calendar day', () => {
    const result = filterEntriesForList({
      entries,
      dateFilter: 'selected',
      selectedDate: '2026-12-21',
      todayDate: '2026-12-22',
    });

    expect(result.map(entry => entry.id)).toEqual(['b', 'c']);
  });

  it('returns no sessions when the selected date is empty', () => {
    const result = filterEntriesForList({
      entries,
      dateFilter: 'selected',
      selectedDate: '',
      todayDate: '2026-12-22',
    });

    expect(result).toEqual([]);
  });
});
