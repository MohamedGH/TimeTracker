import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  assignAgendaOverlapLanes,
  buildDailyAgendaDataset,
  buildCustomDashboardDataset,
  PERIODS,
} from '../src/core/statistics.js';
import {
  DASHBOARD_CHART_TYPES,
  DASHBOARD_DATA_SOURCES,
  createDefaultDashboardConfig,
} from '../src/core/dashboard-config.js';
import { renderCustomChart } from '../src/charts/custom-charts.js';
import { DEFAULT_CATEGORIES } from '../src/core/model.js';
import { today } from '../src/core/time.js';
import { clearAllData } from '../src/core/storage.js';
import { createAppState } from '../src/app-state.js';
import { createUI } from '../src/ui.js';

describe('Daily Agenda dataset & overlap layout', () => {
  it('assigns parallel horizontal lanes only to overlapping blocks', () => {
    const laidOut = assignAgendaOverlapLanes([
      { id: 'morning', activity: 'Lecture', startMinutes: 8 * 60, endMinutes: 9 * 60, mins: 60 },
      { id: 'main', activity: 'Développement', startMinutes: 10 * 60, endMinutes: 12 * 60, mins: 120 },
      { id: 'async', activity: 'Lessive', startMinutes: 10 * 60 + 30, endMinutes: 11 * 60 + 15, mins: 45, isAsync: true },
      { id: 'evening', activity: 'Sport', startMinutes: 18 * 60, endMinutes: 19 * 60, mins: 60 },
    ]);

    const byId = new Map(laidOut.map(item => [item.id, item]));
    expect(byId.get('morning').laneCount).toBe(1);
    expect(byId.get('morning').laneIndex).toBe(0);

    expect(byId.get('main').laneCount).toBe(2);
    expect(byId.get('async').laneCount).toBe(2);
    expect(byId.get('main').laneIndex).not.toBe(byId.get('async').laneIndex);

    expect(byId.get('evening').laneCount).toBe(1);
    expect(byId.get('evening').laneIndex).toBe(0);
  });

  it('builds daily agenda dataset with cross-midnight splits, live timers, filters, and fullDay toggle', () => {
    const refDate = '2026-12-02';
    const nowTs = new Date(`${refDate}T14:30:00`).getTime();
    const entries = [
      { id: 'cross', activity: 'Veille tardive', categoryId: 'etude', date: '2026-12-01', start: '23:15', end: '00:45', mins: 90 },
      { id: 'e1', activity: 'Travail matin', categoryId: 'travail', date: refDate, start: '09:00', end: '11:00', mins: 120 },
      { id: 'e2', activity: 'Course', categoryId: 'sport', date: refDate, start: '12:15', end: '12:45', mins: 30, isAsync: true },
    ];

    const dsFocused = buildDailyAgendaDataset({
      entries,
      categories: DEFAULT_CATEGORIES,
      targetDate: refDate,
      period: PERIODS.DAYS_7,
      refDate,
      nowTs,
      activeTimer: {
        activity: 'Code',
        categoryId: 'travail',
        date: refDate,
        startTime: '14:00',
        startTs: nowTs - 30 * 60 * 1000,
      },
      fullDay: false,
    });

    expect(dsFocused.selectedDate).toBe(refDate);
    expect(dsFocused.sessionCount).toBe(3);
    expect(dsFocused.totalMinutes).toBe(195); // 45 + 120 + 30
    expect(dsFocused.liveCount).toBe(1);
    expect(dsFocused.items.map(i => i.activity)).toEqual(['Veille tardive', 'Travail matin', 'Course', 'Code']);
    expect(dsFocused.startHour).toBe(0);
    expect(dsFocused.endHour).toBeGreaterThanOrEqual(16);

    const dsFull = buildDailyAgendaDataset({
      entries,
      categories: DEFAULT_CATEGORIES,
      targetDate: refDate,
      period: PERIODS.DAYS_7,
      refDate,
      nowTs,
      fullDay: true,
    });
    expect(dsFull.startHour).toBe(0);
    expect(dsFull.endHour).toBe(24);

    // Filtering by category limits blocks to matching subtree
    const dsSport = buildCustomDashboardDataset({
      entries,
      categories: DEFAULT_CATEGORIES,
      dataSource: DASHBOARD_DATA_SOURCES.AGENDA,
      chartType: DASHBOARD_CHART_TYPES.AGENDA,
      period: PERIODS.DAYS_7,
      categoryFilter: 'sport',
      refDate,
    });
    expect(dsSport.items.map(i => i.activity)).toEqual(['Course']);
    expect(dsSport.totalMinutes).toBe(30);
  });

  it('includes Agenda de la journée in the default dashboard preset', () => {
    const config = createDefaultDashboardConfig();
    const agendaWidget = config.widgets.find(w => w.dataSource === 'agenda' && w.chartType === 'agenda');
    expect(agendaWidget).toBeTruthy();
    expect(agendaWidget.visible).toBe(true);
    expect(agendaWidget.period).toBe('today');
  });
});

describe('renderCustomChart agenda rendering & interactions', () => {
  it('renders hour grid, overlapping blocks, now line, and fires day/edit callbacks', () => {
    const container = document.createElement('div');
    const onDateChange = vi.fn();
    const onToggleFullDay = vi.fn();
    const onSelectEntry = vi.fn();

    const dataset = buildDailyAgendaDataset({
      entries: [
        { id: 'a1', activity: 'Réunion', categoryId: 'travail', date: '2026-12-02', start: '09:00', end: '10:30', mins: 90, notes: 'Point sprint' },
        { id: 'a2', activity: 'Lessive', categoryId: 'autre', date: '2026-12-02', start: '09:30', end: '10:00', mins: 30, isAsync: true },
      ],
      categories: DEFAULT_CATEGORIES,
      targetDate: '2026-12-02',
      period: PERIODS.TODAY,
      refDate: '2026-12-02',
      nowTs: new Date('2026-12-02T11:15:00').getTime(),
    });

    renderCustomChart(container, dataset, 'agenda', {
      showDateNav: true,
      onDateChange,
      onToggleFullDay,
      onSelectEntry,
    });

    expect(container.querySelector('[data-agenda-chart="true"]')).toBeTruthy();
    expect(container.querySelector('[data-agenda-now-line="true"]')).toBeTruthy();
    expect(container.querySelectorAll('.agenda-hour-label').length).toBeGreaterThanOrEqual(6);

    const blockA1 = container.querySelector('[data-agenda-event-id="a1"]');
    expect(blockA1).toBeTruthy();
    expect(blockA1.textContent).toContain('Réunion');
    expect(blockA1.textContent).toContain('09:00–10:30');
    blockA1.click();
    expect(onSelectEntry).toHaveBeenCalledWith('a1');

    container.querySelector('[data-behavior-target="agenda-prev-day"]').click();
    expect(onDateChange).toHaveBeenCalledWith('2026-12-01');

    container.querySelector('[data-behavior-target="agenda-toggle-fullday"]').click();
    expect(onToggleFullDay).toHaveBeenCalledWith(true);
  });

  it('renders empty state with jump-to-latest-day shortcut when selected day has no recordings', () => {
    const container = document.createElement('div');
    const onDateChange = vi.fn();

    const dataset = buildDailyAgendaDataset({
      entries: [
        { id: 'old1', activity: 'Lecture', categoryId: 'loisirs', date: '2026-12-01', start: '19:00', end: '20:00', mins: 60 },
      ],
      categories: DEFAULT_CATEGORIES,
      targetDate: '2026-12-02',
      period: PERIODS.DAYS_7,
      refDate: '2026-12-02',
    });

    renderCustomChart(container, dataset, 'agenda', {
      showDateNav: true,
      onDateChange,
    });

    const jumpBtn = container.querySelector('[data-behavior-target="agenda-jump-latest"]');
    expect(jumpBtn).toBeTruthy();
    jumpBtn.click();
    expect(onDateChange).toHaveBeenCalledWith('2026-12-01');
  });

  it('aligns multi-day columns inside .agenda-board with per-day durations and compact/detailed toggle', () => {
    const container = document.createElement('div');
    const dataset = buildDailyAgendaDataset({
      entries: [
        { id: 'd1', activity: 'Veille', categoryId: 'etude', date: '2026-12-01', start: '08:00', end: '09:30', mins: 90 },
        { id: 'd2', activity: 'Code', categoryId: 'travail', date: '2026-12-02', start: '10:00', end: '12:00', mins: 120 },
      ],
      categories: DEFAULT_CATEGORIES,
      period: PERIODS.DAYS_7,
      refDate: '2026-12-02',
      nowTs: new Date('2026-12-02T14:00:00').getTime(),
      fullDay: false,
    });

    renderCustomChart(container, dataset, 'agenda', { showDateNav: true });

    const board = container.querySelector('.agenda-board');
    expect(board).toBeTruthy();
    expect(board.style.getPropertyValue('--agenda-cols')).toBe('2');

    const colHeaders = [...container.querySelectorAll('.agenda-col-header')];
    expect(colHeaders).toHaveLength(2);
    expect(colHeaders[0].querySelector('.agenda-col-dur-label')?.textContent).toBe('1 h 30');
    expect(colHeaders[1].querySelector('.agenda-col-dur-label')?.textContent).toBe('2 h');

    const colTracks = [...container.querySelectorAll('.agenda-day-column')];
    expect(colTracks).toHaveLength(2);
    expect(dataset.startHour).toBe(7);
    expect(dataset.endHour).toBe(13);
    expect(container.querySelector('.agenda-grid').style.height).toBe(`${(dataset.endHour - dataset.startHour) * 52}px`);
    expect(container.querySelector('[data-behavior-target="agenda-toggle-fullday"]')?.textContent).toBe('00h–24h');

    // Full-day mode renders all 24 hours with tighter row height and offers Plage active switch
    const fullDayContainer = document.createElement('div');
    const fullDayDataset = buildDailyAgendaDataset({
      entries: [
        { id: 'd2', activity: 'Code', categoryId: 'travail', date: '2026-12-02', start: '10:00', end: '12:00', mins: 120 },
      ],
      categories: DEFAULT_CATEGORIES,
      period: PERIODS.TODAY,
      refDate: '2026-12-02',
      fullDay: true,
    });
    renderCustomChart(fullDayContainer, fullDayDataset, 'agenda', { showDateNav: false });
    expect(fullDayContainer.querySelector('.agenda-grid').style.height).toBe(`${24 * 32}px`);
    expect(fullDayContainer.querySelector('[data-behavior-target="agenda-toggle-fullday"]')?.textContent).toBe('Plage active');
    expect(fullDayContainer.querySelector('.agenda-event-inline-dur')?.textContent).toBe('2 h');
  });
});

describe('UI integration: Agenda view in Activités du jour & Dashboard', () => {
  beforeEach(async () => {
    await clearAllData();
    document.body.innerHTML = '';
    window.localStorage.setItem('time-analytics-consent', 'false');
    window.location.hash = '';
  });

  it('displays day agenda in Activités du jour (Agenda tab) and in Dashboard', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    const app = await createAppState();
    const todayStr = today();
    app.state.entries = [
      { id: 'td-1', activity: 'Deep Work', categoryId: 'travail', date: todayStr, start: '09:00', end: '11:00', mins: 120 },
      { id: 'td-2', activity: 'Sport MIDI', categoryId: 'sport', date: todayStr, start: '12:00', end: '12:45', mins: 45 },
    ];
    await app.persist();

    const ui = createUI({
      root,
      state: app.state,
      stateManager: app.stateManager,
      persist: app.persist,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    // 1. Expand Activités du jour (collapsed by default) and switch to Agenda tab
    const toggleBtn = root.querySelector('[data-behavior-target="today-summary-toggle"]');
    expect(toggleBtn).toBeTruthy();
    toggleBtn.click();
    const agendaTabBtn = root.querySelector('[data-behavior-target="today-view-agenda"]');
    expect(agendaTabBtn).toBeTruthy();
    agendaTabBtn.click();

    await vi.waitFor(() => {
      const agendaEl = root.querySelector('[data-today-summary-list="agenda"] [data-agenda-chart="true"]');
      expect(agendaEl).toBeTruthy();
      expect(agendaEl.querySelector('[data-agenda-event-id="td-1"]')).toBeTruthy();
      expect(agendaEl.querySelector('[data-agenda-event-id="td-2"]')).toBeTruthy();
      expect(agendaEl.textContent).toContain('09:00–11:00');
    });

    // Toggle 00h-24h inside today's agenda
    root.querySelector('[data-behavior-target="agenda-toggle-fullday"]').click();
    await vi.waitFor(() => {
      const hours = [...root.querySelectorAll('[data-agenda-hour]')].map(el => el.dataset.agendaHour);
      expect(hours).toHaveLength(24);
    });

    // 2. Navigate to Dashboard and verify built-in Agenda de la journée widget renders
    root.querySelector('#nav-dashboard').click();
    await vi.waitFor(() => {
      const widget = root.querySelector('[data-dashboard-widget-id="w-agenda"]');
      expect(widget).toBeTruthy();
      const dashAgenda = widget.querySelector('[data-agenda-chart="true"]');
      expect(dashAgenda).toBeTruthy();
      expect(dashAgenda.querySelector('[data-agenda-event-id="td-1"]')).toBeTruthy();
      expect(dashAgenda.querySelector('[data-agenda-event-id="td-2"]')).toBeTruthy();
    });

    // Click block in dashboard agenda -> opens edit form for that entry
    root.querySelector('[data-dashboard-widget-id="w-agenda"] [data-agenda-event-id="td-2"]').click();
    await vi.waitFor(() => {
      expect(app.state.tab).toBe('entry');
      expect(app.state.editingEntryId).toBe('td-2');
    });

    await app.persist();
    ui.destroy();
    root.remove();
  });

  it('renders horizontal Gantt chart in Activités du jour (Gantt tab) and in Dashboard w-gantt widget', async () => {
    const onSelectEntry = vi.fn();
    const multiDayDataset = buildDailyAgendaDataset({
      entries: [
        { id: 'g1', activity: 'Analyse', categoryId: 'travail', date: '2026-12-01', start: '09:00', end: '11:00', mins: 120 },
        { id: 'g2', activity: 'Sport', categoryId: 'sport', date: '2026-12-02', start: '18:00', end: '19:00', mins: 60 },
      ],
      categories: DEFAULT_CATEGORIES,
      period: PERIODS.DAYS_7,
      refDate: '2026-12-02',
      nowTs: new Date('2026-12-02T19:30:00').getTime(),
    });

    const ganttHost = document.createElement('div');
    renderCustomChart(ganttHost, multiDayDataset, 'gantt', {
      showDateNav: true,
      onSelectEntry,
    });

    expect(ganttHost.querySelector('[data-gantt-chart="true"]')).toBeTruthy();
    expect(ganttHost.querySelectorAll('[data-gantt-row]').length).toBe(2);
    const barG1 = ganttHost.querySelector('[data-gantt-bar-id="g1"]');
    expect(barG1).toBeTruthy();
    barG1.click();
    expect(onSelectEntry).toHaveBeenCalledWith('g1');

    // Toggle to 24h single-day mode inside multi-day Gantt
    const scopeBtn = ganttHost.querySelector('[data-behavior-target="gantt-toggle-scope"]');
    expect(scopeBtn).toBeTruthy();
    scopeBtn.click();
    expect(ganttHost.querySelectorAll('[data-gantt-hour]').length).toBe(24);
    expect(ganttHost.querySelector('[data-gantt-bar-id="g2"]')).toBeTruthy();

    // Full UI check: Gantt tab in Activités du jour + w-gantt in Dashboard
    const root = document.createElement('div');
    document.body.appendChild(root);

    const app = await createAppState();
    const todayStr = today();
    app.state.entries = [
      { id: 'gt-1', activity: 'Architecture', categoryId: 'travail', date: todayStr, start: '08:30', end: '10:30', mins: 120 },
      { id: 'gt-2', activity: 'Footing', categoryId: 'sport', date: todayStr, start: '12:00', end: '12:45', mins: 45 },
    ];
    await app.persist();

    const ui = createUI({
      root,
      state: app.state,
      stateManager: app.stateManager,
      persist: app.persist,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    const toggleBtn = root.querySelector('[data-behavior-target="today-summary-toggle"]');
    expect(toggleBtn).toBeTruthy();
    toggleBtn.click();
    const ganttTabBtn = root.querySelector('[data-behavior-target="today-view-gantt"]');
    expect(ganttTabBtn).toBeTruthy();
    ganttTabBtn.click();

    await vi.waitFor(() => {
      const ganttEl = root.querySelector('[data-today-summary-list="gantt"] [data-gantt-chart="true"]');
      expect(ganttEl).toBeTruthy();
      expect(ganttEl.querySelector('[data-gantt-bar-id="gt-1"]')).toBeTruthy();
      expect(ganttEl.querySelector('[data-gantt-bar-id="gt-2"]')).toBeTruthy();
    });

    root.querySelector('#nav-dashboard').click();
    await vi.waitFor(() => {
      const widget = root.querySelector('[data-dashboard-widget-id="w-gantt"]');
      expect(widget).toBeTruthy();
      expect(widget.querySelector('[data-gantt-chart="true"]')).toBeTruthy();
      expect(widget.querySelector('[data-gantt-bar-id="gt-1"]')).toBeTruthy();
    });

    ui.destroy();
    root.remove();
  });
});
