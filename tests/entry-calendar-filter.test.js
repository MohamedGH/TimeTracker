import { beforeEach, describe, expect, it, vi } from 'vitest';
import { filterEntriesForList } from '../src/state/entry-actions.js';
import { clearAllData } from '../src/core/storage.js';
import { createAppState } from '../src/app-state.js';
import { createUI } from '../src/ui.js';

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

  it('filters inclusively by a custom range and keeps sessions crossing midnight', () => {
    const result = filterEntriesForList({
      entries,
      dateFilter: 'range',
      dateFrom: '2026-12-21',
      dateTo: '2026-12-21',
      todayDate: '2026-12-22',
    });

    expect(result.map(entry => entry.id)).toEqual(['b', 'c']);
  });

  it('supports open-ended ranges and normalizes reversed bounds', () => {
    const fromOnly = filterEntriesForList({
      entries,
      dateFilter: 'range',
      dateFrom: '2026-12-21',
      todayDate: '2026-12-22',
    });
    const toOnly = filterEntriesForList({
      entries,
      dateFilter: 'range',
      dateTo: '2026-12-20',
      todayDate: '2026-12-22',
    });
    const reversed = filterEntriesForList({
      entries,
      dateFilter: 'range',
      dateFrom: '2026-12-21',
      dateTo: '2026-12-20',
      todayDate: '2026-12-22',
    });

    expect(fromOnly.map(entry => entry.id)).toEqual(['b', 'c']);
    expect(toOnly.map(entry => entry.id)).toEqual(['a', 'c']);
    expect(reversed.map(entry => entry.id)).toEqual(['a', 'b', 'c']);
  });

});

describe('activity history custom date range UI', () => {
  beforeEach(async () => {
    await clearAllData();
    document.body.innerHTML = '';
    window.location.hash = '';
  });

  it('filters visible history sessions by an inclusive date range', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const app = await createAppState();
    app.state.tab = 'entries';
    app.state.entries = [
      { id: 'old', activity: 'Ancienne activité', date: '2026-12-19', endDate: '2026-12-19', start: '08:00', end: '08:30', mins: 30 },
      { id: 'a', activity: 'Lecture', date: '2026-12-20', endDate: '2026-12-20', start: '09:00', end: '09:30', mins: 30 },
      { id: 'b', activity: 'Prière', date: '2026-12-21', endDate: '2026-12-21', start: '12:00', end: '12:15', mins: 15 },
      { id: 'c', activity: 'Trajet', date: '2026-12-20', endDate: '2026-12-21', start: '23:30', end: '00:15', mins: 45 },
    ];

    const ui = createUI({
      root,
      state: app.state,
      stateManager: app.stateManager,
      persist: app.persist,
    });

    const dateFrom = root.querySelector('[data-behavior-target="entries-date-range-start"]');
    const dateTo = root.querySelector('[data-behavior-target="entries-date-range-end"]');
    expect(dateFrom).toBeTruthy();
    expect(dateTo).toBeTruthy();

    dateFrom.value = '2026-12-21';
    dateFrom.dispatchEvent(new Event('change', { bubbles: true }));
    dateTo.value = '2026-12-21';
    dateTo.dispatchEvent(new Event('change', { bubbles: true }));

    await vi.waitFor(() => {
      const visibleIds = [...root.querySelectorAll('.entries-list-host [data-entry-id]')]
        .map(row => row.dataset.entryId);
      expect(visibleIds).toEqual(expect.arrayContaining(['b', 'c']));
      expect(visibleIds).not.toContain('a');
      expect(visibleIds).not.toContain('old');
    });

    ui.destroy();
    root.remove();
  });
});
