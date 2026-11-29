import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppState } from '../src/app-state.js';
import { clearAllData } from '../src/core/storage.js';
import { today } from '../src/core/time.js';
import { createTimeEntry } from '../src/core/time-entry.js';
import { resetBehaviorTracking } from '../src/core/behavior/index.js';
import {
  estimateActivityDuration,
  computeEntryScheduleFromDuration,
} from '../src/state/entry-actions.js';
import { createUI } from '../src/ui.js';

describe('Pure helpers: duration estimation & bidirectional manual schedule', () => {
  it('estimates duration from previous entries of the same activity, ignoring excludeId and falling back cleanly', () => {
    const entries = [
      { id: 'e1', activity: 'Revue de code', categoryId: 'travail', date: '2026-11-25', start: '09:00', end: '09:30', mins: 30 },
      { id: 'e2', activity: 'Revue de code', categoryId: 'travail', date: '2026-11-27', start: '10:00', end: '11:00', mins: 60 },
      { id: 'e3', activity: 'Revue de code', categoryId: 'travail', date: '2026-11-28', start: '14:00', end: '15:00', mins: 60 },
      { id: 'e4', activity: 'Sport', categoryId: 'sport', date: '2026-11-28', start: '18:00', end: '18:40', mins: 40 },
    ];

    const est = estimateActivityDuration({
      entries,
      activityName: 'revue de code',
      categoryId: 'travail',
      excludeId: 'e1',
    });
    expect(est.source).toBe('activity');
    expect(est.sampleCount).toBe(2);
    expect(est.estimatedMins).toBe(60);

    const catFallback = estimateActivityDuration({
      entries,
      activityName: 'Nouvelle tâche sport',
      categoryId: 'sport',
    });
    expect(catFallback.source).toBe('category');
    expect(catFallback.estimatedMins).toBe(40);

    const none = estimateActivityDuration({
      entries,
      activityName: 'Inconnue',
      categoryId: null,
    });
    expect(none.source).toBe('none');
    expect(none.estimatedMins).toBeNull();
  });

  it('computes end date/time from start + duration and start date/time from end - duration (including midnight crossings)', () => {
    const forward = computeEntryScheduleFromDuration({
      date: '2026-11-29',
      start: '23:30',
      durationMins: 90,
      anchorSide: 'start',
    });
    expect(forward).toEqual({
      date: '2026-11-29',
      start: '23:30',
      endDate: '2026-11-30',
      end: '01:00',
      mins: 90,
      calculatedSide: 'end',
    });

    const backward = computeEntryScheduleFromDuration({
      endDate: '2026-11-30',
      end: '00:30',
      durationMins: 60,
      anchorSide: 'end',
    });
    expect(backward).toEqual({
      date: '2026-11-29',
      start: '23:30',
      endDate: '2026-11-30',
      end: '00:30',
      mins: 60,
      calculatedSide: 'start',
    });

    const autoFromEnd = computeEntryScheduleFromDuration({
      date: '',
      start: '',
      endDate: '2026-11-29',
      end: '15:00',
      durationMins: 45,
      anchorSide: 'auto',
    });
    expect(autoFromEnd).toEqual({
      date: '2026-11-29',
      start: '14:15',
      endDate: '2026-11-29',
      end: '15:00',
      mins: 45,
      calculatedSide: 'start',
    });

    const multiDay = createTimeEntry({
      id: 'md1',
      activity: 'Garde',
      date: '2026-11-29',
      start: '23:00',
      endDate: '2026-11-30',
      end: '02:00',
    });
    expect(multiDay.mins).toBe(180);
  });
});

describe('UI integration: manual & estimated duration with start/end bidirectional calculation', () => {
  beforeEach(async () => {
    await clearAllData();
    resetBehaviorTracking();
    document.body.innerHTML = '';
    window.location.hash = '#entry';
  });

  afterEach(() => {
    resetBehaviorTracking();
    vi.restoreAllMocks();
  });

  it('supports manual duration calculating end from start and start from end (cross-midnight)', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    const app = await createAppState();
    const ui = createUI({
      root,
      state: app.state,
      stateManager: app.stateManager,
      persist: app.persist,
    });

    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="entry-mode-manual"]')).toBeTruthy();
    });
    root.querySelector('[data-behavior-target="entry-mode-manual"]').click();

    const form = root.querySelector('form.entry-form');
    const dateInput = form.querySelector('[data-behavior-field="date"]');
    const startInput = form.querySelector('[data-behavior-field="start"]');
    const endDateInput = form.querySelector('[data-behavior-field="end-date"]');
    const endInput = form.querySelector('[data-behavior-field="end"]');

    // Switch to manual duration mode and pick 90 min
    form.querySelector('[data-behavior-target="manual-duration-mode-manual"]').click();
    const minsInput = form.querySelector('[data-behavior-field="manual-duration-mins"]');
    minsInput.value = '90';
    minsInput.dispatchEvent(new Event('input', { bubbles: true }));

    // Edit start date/time -> computes end date/time across midnight
    dateInput.value = '2026-11-29';
    startInput.value = '23:30';
    startInput.dispatchEvent(new Event('input', { bubbles: true }));

    expect(endDateInput.value).toBe('2026-11-30');
    expect(endInput.value).toBe('01:00');

    // Now edit end date/time with 45 min preset -> switches calculation to start date/time!
    form.querySelector('[data-behavior-target="manual-duration-preset"][data-preset-mins="45"]').click();
    endDateInput.value = '2026-11-30';
    endDateInput.dispatchEvent(new Event('input', { bubbles: true }));
    endInput.value = '00:15';
    endInput.dispatchEvent(new Event('input', { bubbles: true }));

    expect(dateInput.value).toBe('2026-11-29');
    expect(startInput.value).toBe('23:30');

    form.querySelector('[data-behavior-field="activity"]').value = 'Maintenance nocturne';
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await vi.waitFor(() => {
      const saved = app.state.entries.find(e => e.activity === 'Maintenance nocturne');
      expect(saved).toBeTruthy();
      expect(saved.date).toBe('2026-11-29');
      expect(saved.start).toBe('23:30');
      expect(saved.endDate).toBe('2026-11-30');
      expect(saved.end).toBe('00:15');
      expect(saved.mins).toBe(45);
    });

    ui.destroy();
    root.remove();
  });

  it('uses estimated duration from previous entries and calculates start when end is specified', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    const d = today();
    const app = await createAppState();
    app.state.entries = [
      { id: 'hist-1', activity: 'Lecture technique', categoryId: 'travail', date: d, start: '08:00', end: '08:40', mins: 40 },
      { id: 'hist-2', activity: 'Lecture technique', categoryId: 'travail', date: d, start: '10:00', end: '10:40', mins: 40 },
    ];

    const ui = createUI({
      root,
      state: app.state,
      stateManager: app.stateManager,
      persist: app.persist,
    });

    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="entry-mode-manual"]')).toBeTruthy();
    });
    root.querySelector('[data-behavior-target="entry-mode-manual"]').click();

    const form = root.querySelector('form.entry-form');
    const activityInput = form.querySelector('[data-behavior-field="activity"]');
    const dateInput = form.querySelector('[data-behavior-field="date"]');
    const startInput = form.querySelector('[data-behavior-field="start"]');
    const endDateInput = form.querySelector('[data-behavior-field="end-date"]');
    const endInput = form.querySelector('[data-behavior-field="end"]');

    // Switch to estimated duration mode & type activity name
    form.querySelector('[data-behavior-target="manual-duration-mode-estimated"]').click();
    activityInput.value = 'Lecture technique';
    activityInput.dispatchEvent(new Event('input', { bubbles: true }));

    expect(form.querySelector('[data-manual-duration-summary]').textContent).toContain('40 min');
    expect(form.querySelector('[data-manual-duration-summary]').textContent).toContain('2 sessions');

    // Clear start and provide end date + time -> automatically computes start backwards (17:20)
    startInput.value = '';
    startInput.dispatchEvent(new Event('input', { bubbles: true }));
    endDateInput.value = d;
    endDateInput.dispatchEvent(new Event('input', { bubbles: true }));
    endInput.value = '18:00';
    endInput.dispatchEvent(new Event('input', { bubbles: true }));

    expect(dateInput.value).toBe(d);
    expect(startInput.value).toBe('17:20');

    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await vi.waitFor(() => {
      const created = app.state.entries.find(e => e.activity === 'Lecture technique' && e.end === '18:00');
      expect(created).toBeTruthy();
      expect(created.start).toBe('17:20');
      expect(created.mins).toBe(40);
    });

    ui.destroy();
    root.remove();
  });
});
