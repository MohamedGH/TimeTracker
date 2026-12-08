import { describe, it, expect, beforeEach } from 'vitest';
import {
  PERIODS,
  filterEntriesByTimeFilter,
  formatTimeFilterLabel,
  computeEvolutionSummary,
  buildCustomDashboardDataset,
} from '../src/core/statistics.js';
import {
  DASHBOARD_TIME_GRAINS,
  createDefaultDashboardConfig,
  addChartWidget,
  updateDashboardWidget,
} from '../src/core/dashboard-config.js';
import { renderCustomChart } from '../src/charts/custom-charts.js';
import { clearAllData } from '../src/core/storage.js';
import { createAppState } from '../src/app-state.js';
import { createUI } from '../src/ui.js';

describe('Time-of-day filtering, non-aggregated evolution, and KPI summary', () => {
  const categories = [
    { id: 'sport', label: 'Sport', color: '#8C6D3F', parentId: null },
    { id: 'travail', label: 'Travail', color: '#3F7068', parentId: null },
  ];

  const entries = [
    { id: 'r1', activity: 'Course', categoryId: 'sport', date: '2026-10-01', start: '08:00', end: '08:30', mins: 30 },
    { id: 'r2', activity: 'Course', categoryId: 'sport', date: '2026-10-01', start: '18:30', end: '19:30', mins: 60 },
    { id: 'r3', activity: 'Course', categoryId: 'sport', date: '2026-10-02', start: '08:15', end: '08:55', mins: 40 },
    { id: 'r4', activity: 'Course', categoryId: 'sport', date: '2026-10-03', start: '07:50', end: '08:40', mins: 50 },
    { id: 'r5', activity: 'Course', categoryId: 'sport', date: '2026-10-03', start: '08:45', end: '09:05', mins: 20 },
    { id: 'r6', activity: 'Code', categoryId: 'travail', date: '2026-10-03', start: '08:05', end: '10:05', mins: 120 },
    { id: 'r7', activity: 'Veille', categoryId: 'travail', date: '2026-10-03', start: '23:50', end: '23:55', mins: 5 },
    { id: 'r8', activity: 'Veille', categoryId: 'travail', date: '2026-10-04', start: '00:05', end: '00:15', mins: 10 },
  ];

  it('filters entries accurately by exact time ± tolerance, hour slot, band, and midnight wrap-around', () => {
    const around08 = filterEntriesByTimeFilter(entries, 'exact:08:00', 20);
    expect(around08.map(e => e.id)).toEqual(['r1', 'r3', 'r4', 'r6']);

    const exact08 = filterEntriesByTimeFilter(entries, 'exact:08:00', 0);
    expect(exact08.map(e => e.id)).toEqual(['r1']);

    const hour08 = filterEntriesByTimeFilter(entries, 'hour:08');
    expect(hour08.map(e => e.id)).toEqual(['r1', 'r3', 'r5', 'r6']);

    const evening = filterEntriesByTimeFilter(entries, 'evening');
    expect(evening.map(e => e.id)).toEqual(['r2', 'r7']);

    const midnightWrap = filterEntriesByTimeFilter(entries, 'exact:23:55', 15);
    expect(midnightWrap.map(e => e.id)).toEqual(['r7', 'r8']);

    expect(formatTimeFilterLabel('exact:08:00', 15)).toBe('À 08:00 (±15 min)');
    expect(formatTimeFilterLabel('exact:08:00', 0)).toBe('À 08:00 (exact)');
    expect(formatTimeFilterLabel('hour:08')).toBe('08h–09h');
  });

  it('builds non-aggregated (raw) session series vs aggregated daily series with evolution summary', () => {
    const rawDataset = buildCustomDashboardDataset({
      entries,
      categories,
      dataSource: 'daily',
      metric: 'minutes',
      period: PERIODS.CUSTOM,
      customRange: { start: '2026-10-01', end: '2026-10-03' },
      activityFilter: 'Course',
      timeFilter: 'exact:08:00',
      timeToleranceMins: 20,
      timeGrain: DASHBOARD_TIME_GRAINS.RAW,
      refDate: '2026-10-04',
    });

    expect(rawDataset.timeGrain).toBe('raw');
    expect(rawDataset.series.map(s => ({ date: s.date, start: s.start, mins: s.minutes }))).toEqual([
      { date: '2026-10-01', start: '08:00', mins: 30 },
      { date: '2026-10-02', start: '08:15', mins: 40 },
      { date: '2026-10-03', start: '07:50', mins: 50 },
    ]);
    expect(rawDataset.evolutionSummary).toMatchObject({
      sessionCount: 3,
      totalMinutes: 120,
      averageMinutes: 40,
      formattedAverage: '40 min',
      averageLabel: 'par session',
      evolutionDeltaMinutes: 20,
      evolutionDeltaPct: 66.7,
      trendDirection: 'up',
      formattedEvolution: '+20 min (+66.7%)',
    });
    expect(rawDataset.evolutionSummary.lastTime).toMatchObject({
      minutes: 50,
      formatted: '50 min',
      date: '2026-10-03',
      start: '07:50',
    });

    // When two sessions happen on the same day at 08h–09h: raw preserves both, day aggregates them
    const rawHour08 = buildCustomDashboardDataset({
      entries,
      categories,
      dataSource: 'daily',
      metric: 'minutes',
      period: PERIODS.ALL,
      activityFilter: 'Course',
      timeFilter: 'hour:08',
      timeGrain: 'raw',
      refDate: '2026-10-04',
    });
    expect(rawHour08.series.length).toBe(3); // r1 (30), r3 (40), r5 (20)
    expect(rawHour08.evolutionSummary.formattedAverage).toBe('30 min');
    expect(rawHour08.evolutionSummary.formattedEvolution).toBe('-10 min (-33.3%)');
    expect(rawHour08.evolutionSummary.trendDirection).toBe('down');
    expect(rawHour08.evolutionSummary.lastTime.formatted).toBe('20 min');

    const dayHour08 = buildCustomDashboardDataset({
      entries,
      categories,
      dataSource: 'daily',
      metric: 'minutes',
      period: PERIODS.CUSTOM,
      customRange: { start: '2026-10-01', end: '2026-10-03' },
      activityFilter: 'Course',
      timeFilter: 'hour:08',
      timeGrain: 'day',
      refDate: '2026-10-04',
    });
    expect(dayHour08.evolutionSummary.averageLabel).toBe('par jour actif');
    expect(dayHour08.evolutionSummary.formattedTotal).toBe('1 h 30');
  });

  it('renders evolution summary bar (Moyenne, Évolution, Dernier temps, Total) in custom chart host', () => {
    const dataset = buildCustomDashboardDataset({
      entries,
      categories,
      dataSource: 'daily',
      metric: 'minutes',
      period: PERIODS.ALL,
      activityFilter: 'Course',
      timeFilter: 'exact:08:00',
      timeToleranceMins: 20,
      timeGrain: 'raw',
      refDate: '2026-10-04',
    });
    const host = document.createElement('div');
    renderCustomChart(host, dataset, 'line');

    const bar = host.querySelector('[data-evolution-summary="true"]');
    expect(bar).toBeTruthy();
    expect(bar.querySelector('[data-evolution-metric="average"]').textContent).toContain('40 min');
    expect(bar.querySelector('[data-evolution-metric="evolution"]').textContent).toContain('+20 min');
    expect(bar.querySelector('[data-evolution-metric="last"]').textContent).toContain('50 min');
    expect(bar.querySelector('[data-evolution-metric="total"]').textContent).toContain('2 h');
  });

  it('handles flat, single-point, and sub-minute evolution summaries cleanly', () => {
    const single = computeEvolutionSummary(
      [{ id: 's1', date: '2026-10-01', start: '08:00', mins: 0, durationSecs: 45 }],
      { timeGrain: 'raw', metric: 'minutes' }
    );
    expect(single.formattedAverage).toBe('45 s');
    expect(single.formattedEvolution).toBe('—');
    expect(single.trendDirection).toBe('none');
    expect(single.lastTime.formatted).toBe('45 s');

    const flat = computeEvolutionSummary(
      [
        { id: 'f1', date: '2026-10-01', start: '08:00', mins: 25 },
        { id: 'f2', date: '2026-10-02', start: '08:00', mins: 25 },
      ],
      { timeGrain: 'raw', metric: 'minutes' }
    );
    expect(flat.trendDirection).toBe('flat');
    expect(flat.formattedEvolution).toBe('Stable (0 min)');
  });

  it('normalizes and updates widget timeGrain=raw and timeFilter settings in dashboard config', () => {
    let cfg = createDefaultDashboardConfig();
    cfg = addChartWidget(cfg, {
      dataSource: 'daily',
      chartType: 'line',
      timeGrain: 'raw',
      timeFilter: 'exact:08:30',
      timeToleranceMins: 15,
      activityFilter: 'Course',
    });
    const added = cfg.widgets.find(w => w.timeGrain === 'raw');
    expect(added).toBeTruthy();
    expect(added.timeFilter).toBe('exact:08:30');
    expect(added.timeToleranceMins).toBe(15);

    cfg = updateDashboardWidget(cfg, added.id, { timeFilter: 'hour:09', timeToleranceMins: 45 });
    const updated = cfg.widgets.find(w => w.id === added.id);
    expect(updated.timeFilter).toBe('hour:09');
    expect(updated.timeToleranceMins).toBe(45);
  });
});

describe('Dashboard Evolution UI Integration & Persistence', () => {
  beforeEach(async () => {
    await clearAllData();
    document.body.innerHTML = '';
    window.localStorage.setItem('time-analytics-consent', 'false');
    window.location.hash = '#dashboard';
  });

  it('lets user filter by period, activity, exact hour, switch between aggregated and non-aggregated, and view Moyenne/Évolution/Dernier temps', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    const app = await createAppState();
    app.state.entries = [
      { id: 'e1', activity: 'Footing', categoryId: 'sport', date: '2026-10-01', start: '08:00', end: '08:30', mins: 30, manual: false },
      { id: 'e2', activity: 'Footing', categoryId: 'sport', date: '2026-10-02', start: '08:10', end: '08:50', mins: 40, manual: false },
      { id: 'e3', activity: 'Footing', categoryId: 'sport', date: '2026-10-03', start: '08:05', end: '08:55', mins: 50, manual: false },
      { id: 'e4', activity: 'Footing', categoryId: 'sport', date: '2026-10-03', start: '19:00', end: '20:30', mins: 90, manual: false },
      { id: 'e5', activity: 'Lecture', categoryId: 'loisirs', date: '2026-10-03', start: '08:00', end: '09:00', mins: 60, manual: false },
    ];
    await app.persist();

    const ui = createUI({
      root,
      ...app,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    // Switch to custom period covering 2026-10-01 .. 2026-10-03
    root.querySelector('[data-behavior-target="dashboard-period-custom"]').click();
    await new Promise(r => setTimeout(r, 30));

    const startInput = root.querySelector('[data-behavior-target="dashboard-custom-start"]');
    const endInput = root.querySelector('[data-behavior-target="dashboard-custom-end"]');
    startInput.value = '2026-10-01';
    startInput.dispatchEvent(new Event('change'));
    endInput.value = '2026-10-03';
    endInput.dispatchEvent(new Event('change'));
    await new Promise(r => setTimeout(r, 30));

    // Filter globally by activity 'Footing'
    const actFilter = root.querySelector('[data-behavior-target="dashboard-activity-filter"]');
    actFilter.value = 'Footing';
    actFilter.dispatchEvent(new Event('change'));
    await new Promise(r => setTimeout(r, 30));

    // Filter globally by exact time 08:00 (±15 min)
    const timeFilterSelect = root.querySelector('[data-behavior-target="dashboard-time-filter"]');
    timeFilterSelect.value = 'exact';
    timeFilterSelect.dispatchEvent(new Event('change'));
    await new Promise(r => setTimeout(r, 30));

    const timeExactInput = root.querySelector('[data-behavior-target="dashboard-time-exact"]');
    const timeTolSelect = root.querySelector('[data-behavior-target="dashboard-time-tolerance"]');
    timeExactInput.value = '08:00';
    timeExactInput.dispatchEvent(new Event('change'));
    timeTolSelect.value = '15';
    timeTolSelect.dispatchEvent(new Event('change'));
    await new Promise(r => setTimeout(r, 30));

    // Switch w-daily to non-aggregated ('raw')
    const grainSelect = root.querySelector('[data-behavior-target="widget-grain-w-daily"]');
    expect(grainSelect).toBeTruthy();
    grainSelect.value = 'raw';
    grainSelect.dispatchEvent(new Event('change'));
    await new Promise(r => setTimeout(r, 40));

    const dailyCard = root.querySelector('[data-dashboard-widget-id="w-daily"]');
    const summaryBar = dailyCard.querySelector('[data-evolution-summary="true"]');
    expect(summaryBar).toBeTruthy();
    expect(summaryBar.querySelector('[data-evolution-metric="average"]').textContent).toContain('40 min');
    expect(summaryBar.querySelector('[data-evolution-metric="evolution"]').textContent).toContain('+20 min (+66.7%)');
    expect(summaryBar.querySelector('[data-evolution-metric="last"]').textContent).toContain('50 min');
    expect(summaryBar.querySelector('[data-evolution-metric="total"]').textContent).toContain('2 h');

    // Switch back to aggregated ('day') -> still calculates daily evolution cleanly
    const grainSelect2 = root.querySelector('[data-behavior-target="widget-grain-w-daily"]');
    grainSelect2.value = 'day';
    grainSelect2.dispatchEvent(new Event('change'));
    await new Promise(r => setTimeout(r, 40));

    const summaryDay = root.querySelector('[data-dashboard-widget-id="w-daily"] [data-evolution-summary="true"]');
    expect(summaryDay.querySelector('[data-evolution-metric="average"]').textContent).toContain('par jour actif');

    // Persist and verify reload retains time filter and tolerance
    await app.persist();
    ui.destroy();
    root.remove();

    const root2 = document.createElement('div');
    document.body.appendChild(root2);
    const app2 = await createAppState();
    const ui2 = createUI({
      root: root2,
      ...app2,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    expect(app2.state.uiState.dashboardTimeFilter).toBe('exact:08:00');
    expect(app2.state.uiState.dashboardTimeToleranceMins).toBe(15);
    expect(root2.querySelector('[data-behavior-target="dashboard-time-filter"]').value).toBe('exact');
    expect(root2.querySelector('[data-behavior-target="dashboard-time-exact"]').value).toBe('08:00');

    ui2.destroy();
    root2.remove();
  });
});
