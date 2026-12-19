import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  createDelayedStartFields,
  shiftActiveTimerStart,
  setActiveTimerStartTime,
  formatDelayLabel,
  createActiveTimer,
} from '../src/core/timer.js';
import {
  PERIODS,
  calculateDashboardStats,
  buildCustomDashboardDataset,
  filterEntriesByActivity,
  collectAvailableActivities,
} from '../src/core/statistics.js';
import {
  DASHBOARD_DATA_SOURCES,
  DASHBOARD_CHART_TYPES,
  DASHBOARD_METRICS,
} from '../src/core/dashboard-config.js';
import { createStateManager } from '../src/core/state-manager.js';
import { DEFAULT_CATEGORIES } from '../src/core/model.js';
import { clearAllData } from '../src/core/storage.js';
import { createAppState } from '../src/app-state.js';
import { createUI } from '../src/ui.js';
import { today } from '../src/core/time.js';

describe('Timer delay and start-time adjustment domain helpers', () => {
  it('creates retroactive start fields with clamped delay and formats labels clearly', () => {
    expect(formatDelayLabel(0)).toBe('Maintenant');
    expect(formatDelayLabel(30)).toBe('30 s');
    expect(formatDelayLabel(90)).toBe('1 min 30 s');
    expect(formatDelayLabel(300)).toBe('5 min');

    const nowTs = new Date(2026, 10, 28, 10, 15, 0).getTime();
    const zeroDelay = createDelayedStartFields({ nowTs, delaySecs: 0 });
    expect(zeroDelay.startTs).toBe(nowTs);
    expect(zeroDelay.date).toBe('2026-11-28');
    expect(zeroDelay.startTime).toBe('10:15');

    const delayed5m = createDelayedStartFields({ nowTs, delaySecs: 300 });
    expect(delayed5m.startTs).toBe(nowTs - 300_000);
    expect(delayed5m.startTime).toBe('10:10');
    expect(delayed5m.delaySecs).toBe(300);

    // Crossing midnight backward adjusts date properly
    const justAfterMidnight = new Date(2026, 10, 28, 0, 2, 0).getTime();
    const crossMidnight = createDelayedStartFields({ nowTs: justAfterMidnight, delaySecs: 600 });
    expect(crossMidnight.date).toBe('2026-11-27');
    expect(crossMidnight.startTime).toBe('23:52');
  });

  it('sets the exact start clock and clamps a future start to the effective current time', () => {
    const nowTs = new Date(2026, 10, 28, 14, 20, 45).getTime();
    const timer = createActiveTimer({
      activity: 'Deep Work',
      categoryId: 'travail',
      startTs: nowTs - 120_000,
      startTime: '14:18',
      date: '2026-11-28',
    });

    const exact = setActiveTimerStartTime(timer, '13:45', nowTs);
    expect(exact.startTs).toBe(new Date(2026, 10, 28, 13, 45, 0).getTime());
    expect(exact.date).toBe('2026-11-28');
    expect(exact.startTime).toBe('13:45');

    const future = setActiveTimerStartTime(timer, '15:00', nowTs);
    expect(future.startTs).toBe(nowTs);
    expect(future.startTime).toBe('14:20');
  });

  it('shifts active timer start backwards and caps forward shifts at nowTs', () => {
    const nowTs = new Date(2026, 10, 28, 14, 20, 0).getTime();
    const timer = createActiveTimer({
      activity: 'Deep Work',
      categoryId: 'travail',
      startTs: nowTs - 120_000,
      startTime: '14:18',
      date: '2026-11-28',
    });

    const earlier = shiftActiveTimerStart(timer, -180, nowTs);
    expect(earlier.startTs).toBe(nowTs - 300_000);
    expect(earlier.startTime).toBe('14:15');

    // Advancing past nowTs clamps to nowTs
    const clamped = shiftActiveTimerStart(earlier, 600, nowTs);
    expect(clamped.startTs).toBe(nowTs);
    expect(clamped.startTime).toBe('14:20');
  });
});

describe('StateManager CANCEL_TIMER & SHIFT_ACTIVE_TIMER_START', () => {
  it('cancels active timer without logging an entry, reverts template step state, and supports Undo', () => {
    const nowTs = new Date(2026, 10, 28, 9, 30, 0).getTime();
    const sm = createStateManager({
      initialState: {
        entries: [],
        activities: [],
        categories: DEFAULT_CATEGORIES,
        activeTimer: createActiveTimer({
          activity: 'Revue PR',
          categoryId: 'travail',
          startTs: nowTs - 90_000,
          startTime: '09:28',
          date: '2026-11-28',
        }),
        activeTemplateRun: {
          templateId: 'tpl-1',
          templateTitle: 'Routine matin',
          steps: [{ activity: 'Revue PR', categoryId: 'travail' }],
          currentStepIndex: 0,
          stepState: 'running',
        },
      },
    });

    sm.actions.shiftActiveTimerStart({ deltaSecs: -60, nowTs });
    expect(sm.getState().activeTimer.startTs).toBe(nowTs - 150_000);
    expect(sm.getState().activeTimer.startTime).toBe('09:27');

    sm.actions.cancelTimer();
    expect(sm.getState().activeTimer).toBeNull();
    expect(sm.getState().entries).toHaveLength(0);
    expect(sm.getState().activeTemplateRun.stepState).toBe('ready');

    sm.actions.undo();
    expect(sm.getState().activeTimer).toBeTruthy();
    expect(sm.getState().activeTimer.activity).toBe('Revue PR');
    expect(sm.getState().activeTemplateRun.stepState).toBe('running');
  });
});

describe('Category & activity filters + period delta stats', () => {
  it('filters dashboard stats and custom chart/table datasets by category and activity and computes delta vs previous period', () => {
    const refDate = '2026-11-28';
    const entries = [
      // Current 7-day window: 2026-11-22 .. 2026-11-28
      { id: '1', activity: 'Dev API', categoryId: 'travail', date: '2026-11-28', start: '09:00', end: '11:00', mins: 120 },
      { id: '2', activity: 'Design UI', categoryId: 'travail', date: '2026-11-27', start: '14:00', end: '15:00', mins: 60 },
      { id: '3', activity: 'Course', categoryId: 'sport', date: '2026-11-26', start: '18:00', end: '18:45', mins: 45 },
      // Previous 7-day window: 2026-11-15 .. 2026-11-21
      { id: '4', activity: 'Dev API', categoryId: 'travail', date: '2026-11-20', start: '09:00', end: '10:00', mins: 60 },
    ];

    expect(collectAvailableActivities(entries)).toEqual(['Course', 'Design UI', 'Dev API']);
    expect(filterEntriesByActivity(entries, 'Dev API')).toHaveLength(2);

    const statsAll = calculateDashboardStats(entries, DEFAULT_CATEGORIES, PERIODS.DAYS_7, refDate);
    expect(statsAll.totalMinutes).toBe(225);
    expect(statsAll.previousTotalMinutes).toBe(60);
    expect(statsAll.deltaMinutes).toBe(165);
    expect(statsAll.deltaPct).toBe(275);

    const statsDevApi = calculateDashboardStats(entries, DEFAULT_CATEGORIES, PERIODS.DAYS_7, refDate, {
      categoryFilter: 'travail',
      activityFilter: 'Dev API',
    });
    expect(statsDevApi.totalMinutes).toBe(120);
    expect(statsDevApi.previousTotalMinutes).toBe(60);
    expect(statsDevApi.deltaMinutes).toBe(60);
    expect(statsDevApi.deltaPct).toBe(100);
    expect(statsDevApi.topActivities[0].name).toBe('Dev API');

    const tableDataset = buildCustomDashboardDataset({
      entries,
      categories: DEFAULT_CATEGORIES,
      dataSource: DASHBOARD_DATA_SOURCES.ACTIVITIES,
      chartType: DASHBOARD_CHART_TYPES.TABLE,
      metric: DASHBOARD_METRICS.MINUTES,
      period: PERIODS.DAYS_7,
      refDate,
      categoryFilter: 'travail',
      activityFilter: 'Design UI',
    });
    expect(tableDataset.series).toHaveLength(1);
    expect(tableDataset.series[0].label).toBe('Design UI');
    expect(tableDataset.series[0].minutes).toBe(60);
  });
});

describe('UI integration: cancel timer, shared delay shortcuts, and dashboard/entries activity filters', () => {
  beforeEach(async () => {
    await clearAllData();
    document.body.innerHTML = '';
    window.location.hash = '';
  });

  it('syncs delay shortcuts between Chrono and Activities, launches delayed timers, adjusts start, and cancels cleanly', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    const app = await createAppState();
    app.stateManager.actions.addActivity({
      label: 'Lecture tech',
      categoryId: 'travail',
    });
    const uiStateRef = app.stateManager.getState();

    createUI({
      root,
      state: uiStateRef,
      stateManager: app.stateManager,
      persist: app.persist,
    });

    // Chrono tab starts with its delay bar
    await vi.waitFor(() => {
      expect(root.querySelector('[data-delay-bar]')).toBeTruthy();
    });

    // Navigate to Activities tab and click 1 min preset inside Saved Activities card
    root.querySelector('#nav-activities').click();
    await vi.waitFor(() => {
      expect(root.querySelector('.activities-list-host')).toBeTruthy();
      expect(root.querySelector('[data-delay-bar]')).toBeTruthy();
    });

    const activitiesCardEl = root.querySelector('.activities-list-host').closest('.card');
    expect(activitiesCardEl).toBeTruthy();
    const act1MinBtn = activitiesCardEl.querySelector('[data-behavior-target="timer-delay-preset"][data-delay-secs="60"]');
    expect(act1MinBtn).toBeTruthy();
    act1MinBtn.click();

    expect(uiStateRef.uiState.timerDelaySecs).toBe(60);
    expect(act1MinBtn.classList.contains('is-active')).toBe(true);
    expect(activitiesCardEl.querySelector('[data-delay-active-label]').textContent).toContain('-1 min');

    // Launch activity from Activities card with 1 min delay applied
    const launchBtn = activitiesCardEl.querySelector('[data-behavior-target="activity-start"]');
    expect(launchBtn).toBeTruthy();
    const beforeLaunch = Date.now();
    launchBtn.click();

    await vi.waitFor(() => {
      expect(uiStateRef.activeTimer).toBeTruthy();
    });

    // Navigate back to Chrono to adjust start and cancel
    root.querySelector('#nav-entry').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="timer-cancel"]')).toBeTruthy();
    });

    expect(uiStateRef.activeTimer.activity).toBe('Lecture tech');
    expect(beforeLaunch - uiStateRef.activeTimer.startTs).toBeGreaterThanOrEqual(55_000);

    // Exact start and end controls are available as soon as the chrono is launched.
    const startAdjustment = root.querySelector('[data-timer-adjustment="start"]');
    const endAdjustment = root.querySelector('[data-timer-adjustment="end"]');
    const exactStartInput = root.querySelector('[data-behavior-target="timer-start-time-input"]');
    const exactEndInput = root.querySelector('[data-behavior-target="timer-end-time-input"]');
    expect(startAdjustment).toBeTruthy();
    expect(endAdjustment).toBeTruthy();
    expect(exactStartInput?.value).toBe(uiStateRef.activeTimer.startTime);
    expect(exactEndInput).toBeTruthy();
    expect(startAdjustment.textContent).toContain('Heure exacte');
    expect(endAdjustment.textContent).toContain('Heure exacte');

    exactStartInput.value = '00:00';
    exactStartInput.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => {
      expect(uiStateRef.activeTimer.startTime).toBe('00:00');
    });

    // Adjust running timer start backwards by -1 min
    const prevStartTs = uiStateRef.activeTimer.startTs;
    const shiftMinus1Btn = root.querySelector('[data-behavior-target="timer-shift"][data-shift-secs="-60"]');
    expect(shiftMinus1Btn).toBeTruthy();
    shiftMinus1Btn.click();

    await vi.waitFor(() => {
      expect(uiStateRef.activeTimer.startTs).toBe(prevStartTs - 60_000);
    });

    // Cancel running timer without recording an entry -> requires explicit confirmation modal
    const cancelBtn = root.querySelector('[data-behavior-target="timer-cancel"]');
    cancelBtn.click();

    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="timer-abandon-confirm"]')).toBeTruthy();
      expect(uiStateRef.activeTimer).toBeTruthy();
    });
    root.querySelector('[data-behavior-target="timer-abandon-confirm"]').click();

    await vi.waitFor(() => {
      expect(uiStateRef.activeTimer).toBeNull();
      const chronoBar = root.querySelector('[data-delay-bar]');
      expect(chronoBar).toBeTruthy();
      expect(chronoBar.querySelector('[data-behavior-target="timer-delay-preset"][data-delay-secs="60"]')?.classList.contains('is-active')).toBe(true);
    });
    expect(uiStateRef.entries).toHaveLength(0);

    // Start via Lancer un chrono par recherche with 30s preset, navigate to Entries to verify floating-timer-cancel works
    const chrono30s = root.querySelector('[data-delay-bar] [data-behavior-target="timer-delay-preset"][data-delay-secs="30"]');
    chrono30s.click();
    expect(uiStateRef.uiState.timerDelaySecs).toBe(30);

    const searchInput = root.querySelector('[data-behavior-target="activity-chrono-search"]');
    searchInput.value = 'Rédaction';
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector('[data-behavior-target="search-launch-chrono-new"]').click();

    await vi.waitFor(() => {
      expect(uiStateRef.activeTimer).toBeTruthy();
      expect(uiStateRef.activeTimer.activity).toBe('Rédaction');
    });

    root.querySelector('#nav-entries').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="floating-timer-cancel"]')).toBeTruthy();
    });
    root.querySelector('[data-behavior-target="floating-timer-cancel"]').click();

    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="timer-abandon-confirm"]')).toBeTruthy();
      expect(uiStateRef.activeTimer).toBeTruthy();
    });
    root.querySelector('[data-behavior-target="timer-abandon-confirm"]').click();

    await vi.waitFor(() => {
      expect(uiStateRef.activeTimer).toBeNull();
    });
    expect(uiStateRef.entries).toHaveLength(0);
  });

  it('filters dashboard charts, tables, KPIs, and entries list by category and activity', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    const app = await createAppState();
    const d = today();
    app.stateManager.actions.upsertEntry({
      id: 'e-dev',
      activity: 'Dev Backend',
      categoryId: 'travail',
      date: d,
      start: '09:00',
      end: '10:30',
      mins: 90,
    });
    app.stateManager.actions.upsertEntry({
      id: 'e-meet',
      activity: 'Réunion équipe',
      categoryId: 'travail',
      date: d,
      start: '11:00',
      end: '11:30',
      mins: 30,
    });
    app.stateManager.actions.upsertEntry({
      id: 'e-sport',
      activity: 'Footing',
      categoryId: 'sport',
      date: d,
      start: '18:00',
      end: '18:45',
      mins: 45,
    });

    const uiStateRef = app.stateManager.getState();

    createUI({
      root,
      state: uiStateRef,
      stateManager: app.stateManager,
      persist: app.persist,
    });

    // Dashboard view: test global activity filter + KPI delta + table tfoot
    root.querySelector('#nav-dashboard').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="dashboard-activity-filter"]')).toBeTruthy();
    });

    const dashActSelect = root.querySelector('[data-behavior-target="dashboard-activity-filter"]');
    dashActSelect.value = 'Dev Backend';
    dashActSelect.dispatchEvent(new Event('change', { bubbles: true }));

    await vi.waitFor(() => {
      expect(uiStateRef.uiState.dashboardActivityFilter).toBe('Dev Backend');
      expect(root.querySelector('[data-dashboard-active-filters]')?.textContent).toContain('Activité · Dev Backend');
      const kpiText = root.querySelector('.dashboard-kpi-grid')?.textContent || '';
      expect(kpiText).toContain('1 h 30');
    });

    // Clear filters via active filters bar button
    root.querySelector('[data-behavior-target="dashboard-clear-filters"]').click();
    await vi.waitFor(() => {
      expect(uiStateRef.uiState.dashboardActivityFilter).toBe('all');
      expect(root.querySelector('[data-dashboard-active-filters]')).toBeNull();
    });

    // Add a Table widget filtered on activity "Footing" via modal
    root.querySelector('[data-behavior-target="dashboard-add-chart"]').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="widget-editor-activity"]')).toBeTruthy();
    });
    root.querySelector('[data-behavior-target="widget-editor-title"]').value = 'Tableau Footing';
    const srcSel = root.querySelector('[data-behavior-target="widget-editor-source"]');
    srcSel.value = DASHBOARD_DATA_SOURCES.ACTIVITIES;
    srcSel.dispatchEvent(new Event('change', { bubbles: true }));
    root.querySelector('[data-behavior-target="widget-editor-chart-type"]').value = DASHBOARD_CHART_TYPES.TABLE;
    root.querySelector('[data-behavior-target="widget-editor-activity"]').value = 'Footing';
    root.querySelector('[data-behavior-target="widget-editor-submit"]').click();

    await vi.waitFor(() => {
      const tableWrap = root.querySelector('.custom-chart-table');
      expect(tableWrap).toBeTruthy();
      expect(tableWrap.querySelector('tbody')?.textContent).toContain('Footing');
      expect(tableWrap.querySelector('tbody')?.textContent).not.toContain('Dev Backend');
      expect(tableWrap.querySelector('tfoot')?.textContent).toContain('Total (1)');
    });

    // Entries view: filter by activity
    root.querySelector('#nav-entries').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-field="entries-activity-filter"]')).toBeTruthy();
    });
    const entriesActSelect = root.querySelector('[data-behavior-field="entries-activity-filter"]');
    entriesActSelect.value = 'Réunion équipe';
    entriesActSelect.dispatchEvent(new Event('change', { bubbles: true }));

    await vi.waitFor(() => {
      const items = [...root.querySelectorAll('.entry-row')];
      expect(items).toHaveLength(1);
      expect(items[0].textContent).toContain('Réunion équipe');
    });
  });
});
