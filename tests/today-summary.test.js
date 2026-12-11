import { describe, it, expect, beforeEach, vi } from 'vitest';
import { buildTodaySummary } from '../src/state/today-summary.js';
import { DEFAULT_CATEGORIES } from '../src/core/model.js';
import { today } from '../src/core/time.js';
import { clearAllData } from '../src/core/storage.js';
import { createAppState } from '../src/app-state.js';
import { createUI } from '../src/ui.js';

describe('buildTodaySummary pure aggregation helper', () => {
  it('aggregates today entries (including cross-midnight splits), category breakdown, timeline, and live timers', () => {
    const refDate = '2026-11-28';
    const nowTs = 1_700_000_600_000;
    const entries = [
      // Yesterday entry (should be excluded)
      { id: 'y1', activity: 'Ancienne tâche', categoryId: 'travail', date: '2026-11-27', start: '14:00', end: '15:00', mins: 60 },
      // Cross-midnight entry from yesterday 23:30 -> today 00:30 (30 mins belong to today)
      { id: 'cm1', activity: 'Lecture', categoryId: 'loisirs', date: '2026-11-27', start: '23:30', end: '00:30', mins: 60 },
      // Today entries
      { id: 't1', activity: 'Développement', categoryId: 'travail', date: refDate, start: '09:00', end: '10:30', mins: 90 },
      { id: 't2', activity: 'Développement', categoryId: 'travail', date: refDate, start: '11:00', end: '11:30', mins: 30 },
      { id: 't3', activity: 'Cuisine', categoryId: 'autre', date: refDate, start: '12:00', end: '12:20', mins: 20, isAsync: true },
    ];

    const summary = buildTodaySummary({
      entries,
      categories: DEFAULT_CATEGORIES,
      activeTimer: {
        activity: 'Développement',
        categoryId: 'travail',
        date: refDate,
        startTime: '14:00',
        startTs: nowTs - 120_000,
      },
      activeAsyncTimers: [
        {
          id: 'async-1',
          activity: 'Lave-linge',
          categoryId: 'autre',
          date: refDate,
          startTime: '13:50',
          startTs: nowTs - 600_000,
        },
      ],
      refDate,
      nowTs,
    });

    // 30 (cross-midnight Lecture) + 90 + 30 (Développement) + 20 (Cuisine) = 170 mins
    expect(summary.recordedMins).toBe(170);
    expect(summary.formattedRecorded).toBe('2 h 50');
    expect(summary.sessionCount).toBe(4);
    expect(summary.activityCount).toBe(3);
    expect(summary.liveCount).toBe(2);

    // Grouped activities sorted descending by mins
    expect(summary.activityGroups[0].name).toBe('Développement');
    expect(summary.activityGroups[0].mins).toBe(120);
    expect(summary.activityGroups[0].count).toBe(2);
    expect(summary.activityGroups[0].isLive).toBe(true);
    expect(summary.activityGroups[1].name).toBe('Lecture');
    expect(summary.activityGroups[1].mins).toBe(30);
    expect(summary.activityGroups[2].name).toBe('Cuisine');
    expect(summary.activityGroups[2].mins).toBe(20);

    // Category slices
    expect(summary.categorySlices[0].id).toBe('travail');
    expect(summary.categorySlices[0].mins).toBe(120);

    // Timeline sorted newest first
    expect(summary.timeline.map(item => item.activity)).toEqual([
      'Cuisine',
      'Développement',
      'Développement',
      'Lecture',
    ]);
    expect(summary.timeline[0].isAsync).toBe(true);
  });

  it('returns clean empty summary when there are no activities today', () => {
    const summary = buildTodaySummary({
      entries: [
        { id: 'old', activity: 'Hier', categoryId: 'travail', date: '2026-11-27', start: '10:00', end: '11:00', mins: 60 },
      ],
      categories: DEFAULT_CATEGORIES,
      refDate: '2026-11-28',
    });

    expect(summary.recordedMins).toBe(0);
    expect(summary.formattedRecorded).toBe('0 min');
    expect(summary.sessionCount).toBe(0);
    expect(summary.activityGroups).toEqual([]);
    expect(summary.timeline).toEqual([]);
    expect(summary.categorySlices).toEqual([]);
  });
});

describe('Today summary UI & quick navigation integration', () => {
  beforeEach(async () => {
    await clearAllData();
    document.body.innerHTML = '';
    window.location.hash = '';
  });

  it('renders today activities at a glance, toggles views, restarts activity, and filters Entries/Dashboard to today', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    const app = await createAppState();
    const todayStr = today();
    app.state.entries = [
      { id: 'e-today-1', activity: 'Code', categoryId: 'travail', date: todayStr, start: '09:00', end: '10:30', mins: 90 },
      { id: 'e-today-2', activity: 'Sport', categoryId: 'sport', date: todayStr, start: '12:00', end: '12:30', mins: 30 },
      { id: 'e-yesterday', activity: 'Archive hier', categoryId: 'autre', date: '2020-01-01', start: '10:00', end: '11:00', mins: 60 },
    ];

    const ui = createUI({
      root,
      state: app.state,
      stateManager: app.stateManager,
      persist: app.persist,
    });

    await vi.waitFor(() => {
      const card = root.querySelector('[data-today-summary-card]');
      expect(card).toBeTruthy();
      expect(card.dataset.collapsed).toBe('true');
      expect(root.querySelector('[data-today-total-duration]')?.textContent).toBe('2 h');
    });

    // Expand Activités du jour (collapsed by default)
    root.querySelector('[data-behavior-target="today-summary-toggle"]').click();
    await vi.waitFor(() => {
      const card = root.querySelector('[data-today-summary-card]');
      expect(card.dataset.collapsed).toBe('false');
      expect(card.textContent).toContain('Code');
      expect(card.textContent).toContain('Sport');
      expect(card.textContent).not.toContain('Archive hier');
    });

    // Switch to Chronologie view
    root.querySelector('[data-behavior-target="today-view-timeline"]').click();
    await vi.waitFor(() => {
      const timelineList = root.querySelector('[data-today-summary-list="timeline"]');
      expect(timelineList).toBeTruthy();
      expect(timelineList.textContent).toContain('12:00–12:30');
      expect(timelineList.textContent).toContain('09:00–10:30');
    });

    // Switch back to Par activité and restart "Code" in 1 click
    root.querySelector('[data-behavior-target="today-view-grouped"]').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-today-summary-list="grouped"]')).toBeTruthy();
    });
    const codeRow = root.querySelector('[data-today-activity-row="Code"]');
    expect(codeRow).toBeTruthy();
    codeRow.querySelector('[data-behavior-target="today-restart-activity"]').click();

    await vi.waitFor(() => {
      expect(app.state.activeTimer?.activity).toBe('Code');
      expect(root.querySelector('[data-today-live-strip]')?.textContent).toContain('Code');
    });

    // Jump to "Entrées du jour →" and verify today-only filter hides yesterday's entry
    root.querySelector('[data-behavior-target="today-open-entries"]').click();
    await vi.waitFor(() => {
      expect(app.state.tab).toBe('entries');
      expect(root.textContent).toContain('Total du jour : 2 h');
      expect(root.textContent).toContain('Code');
      expect(root.textContent).not.toContain('Archive hier');
    });

    // Jump back and test "Tableau du jour →"
    root.querySelector('#nav-entry').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="today-open-dashboard"]')).toBeTruthy();
    });
    root.querySelector('[data-behavior-target="today-open-dashboard"]').click();
    await vi.waitFor(() => {
      expect(app.state.tab).toBe('dashboard');
      expect(app.state.period).toBe('today');
      const dailyOverview = root.querySelector('.dashboard-today-overview');
      expect(dailyOverview).toBeTruthy();
      expect(dailyOverview.dataset.collapsed).toBe('false');
      expect(dailyOverview.textContent).toContain('Code');
      expect(dailyOverview.querySelector('[data-behavior-target="today-open-dashboard"]')).toBeNull();
    });

    ui.destroy();
    root.remove();
  });
});
