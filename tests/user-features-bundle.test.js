import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createUI } from '../src/ui.js';
import { createStateManager } from '../src/core/state-manager.js';
import {
  createActiveTimer,
  shiftActiveTimerEnd,
  setActiveTimerEndTime,
  resolveAdjustedTimerEnd,
  pauseTimerState,
  timerToEntry,
} from '../src/core/timer.js';
import {
  buildDailyAgendaDataset,
  compareWithSimilarSessions,
  buildAutomaticSessionComparison,
} from '../src/core/statistics.js';
import { today, addDays } from '../src/core/time.js';
import { normalizeSavedActivity } from '../src/core/saved-activities.js';
import { activityToTemplate } from '../src/state/activity-actions.js';
import { renderCustomChart } from '../src/charts/custom-charts.js';

function createBaseState(overrides = {}) {
  return {
    entries: [],
    activities: [
      { id: 'act-1', label: 'Développement', categoryId: 'informatique', useCount: 2 },
      { id: 'act-2', label: 'Lecture', categoryId: 'autre', useCount: 1 },
    ],
    categories: [
      { id: 'informatique', label: 'Informatique', color: '#3F7068', parentId: null, builtin: true },
      { id: 'autre', label: 'Autre', color: '#948C7E', parentId: null, builtin: true },
    ],
    activityTemplates: [],
    activeTemplateRun: null,
    activeTimer: null,
    pausedTimers: [],
    timerUpdatedAt: 0,
    quickTilesConfig: null,
    geoTrackingEnabled: false,
    authUser: null,
    tab: 'entry',
    period: '7',
    customStart: null,
    customEnd: null,
    editingEntryId: null,
    modal: null,
    error: null,
    notice: null,
    ...overrides,
  };
}

const flushAsync = () => new Promise(resolve => setTimeout(resolve, 15));

beforeEach(() => {
  window.localStorage.setItem('time-analytics-consent', 'false');
  window.location.hash = '#entry';
});

function mountUI(initialOverrides = {}, { geolocation = null } = {}) {
  const initialTab = initialOverrides.tab || 'entry';
  window.location.hash = `#${initialTab}`;
  const root = document.createElement('div');
  document.body.replaceChildren(root);
  const persist = vi.fn().mockResolvedValue(undefined);
  const stateManager = createStateManager({
    initialState: createBaseState(initialOverrides),
    persistFn: persist,
  });
  const state = stateManager.getState();
  const ui = createUI({
    root,
    state,
    stateManager,
    persist,
    geolocation,
    mountMapFn: vi.fn().mockResolvedValue(null),
    quickTilesBridgeFactory: () => ({
      isNativeAndroid: false,
      getCapabilities: vi.fn().mockResolvedValue({ supported: false, platform: 'web', maxSlots: 6 }),
      getPendingSyncSnapshot: vi.fn().mockResolvedValue({}),
      syncConfiguration: vi.fn().mockResolvedValue(undefined),
      syncActiveTimer: vi.fn().mockResolvedValue(undefined),
      acknowledgePendingEntries: vi.fn().mockResolvedValue(undefined),
      addListener: vi.fn().mockResolvedValue({ remove: () => {} }),
    }),
  });
  return { root, state, stateManager, persist, ui };
}

describe('1. Timer end-time adjustment', () => {
  it('shifts and sets active timer end time while clamping to startTs + pausedMs and saving accurate entry duration', () => {
    const startTs = new Date(2026, 10, 23, 9, 0, 0).getTime();
    const nowTs = new Date(2026, 10, 23, 10, 0, 0).getTime(); // 60 mins later
    const timer = createActiveTimer({
      activity: 'Développement',
      categoryId: 'informatique',
      startTs,
      startTime: '09:00',
      date: '2026-11-23',
    });

    // Shift end back 10 mins -> 09:50 (50 mins active)
    const shifted = shiftActiveTimerEnd(timer, -600, nowTs);
    const resolved = resolveAdjustedTimerEnd(shifted, nowTs);
    expect(resolved.isAdjusted).toBe(true);
    expect(resolved.endTime).toBe('09:50');
    expect(resolved.durationMinutes).toBe(50);

    // Explicitly set exact clock time -> 09:35 (35 mins active)
    const clockSet = setActiveTimerEndTime(shifted, '09:35', nowTs);
    const entry = timerToEntry(clockSet, null, null, 'e-1', null, nowTs);
    expect(entry.start).toBe('09:00');
    expect(entry.end).toBe('09:35');
    expect(entry.mins).toBe(35);
    expect(entry.durationSecs).toBe(35 * 60);

    // Shifting beyond min (startTs) clamps to startTs
    const clampedBack = shiftActiveTimerEnd(timer, -7200, nowTs);
    const clampedResolved = resolveAdjustedTimerEnd(clampedBack, nowTs);
    expect(clampedResolved.durationMinutes).toBe(0);

    // Shifting back to live snaps to "Maintenant" (removes adjustedEndTs)
    const backToLive = shiftActiveTimerEnd(shifted, 600, nowTs);
    expect(backToLive.adjustedEndTs).toBeUndefined();
  });

  it('allows clicking -5 min end adjustment button in UI and stopping at adjusted end time', async () => {
    const nowTs = Date.now();
    const startTs = nowTs - 20 * 60 * 1000;
    const d = new Date(startTs);
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const startTime = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

    const { root, state, ui } = mountUI({
      activeTimer: createActiveTimer({
        activity: 'Développement',
        categoryId: 'informatique',
        startTs,
        startTime,
        date: dateStr,
      }),
    });

    const minus5EndBtn = root.querySelector('[data-behavior-target="timer-end-shift"][data-end-shift-secs="-300"]');
    expect(minus5EndBtn).toBeTruthy();
    minus5EndBtn.click();
    await flushAsync();

    expect(state.activeTimer.adjustedEndTs).toBeTruthy();
    const stopBtn = root.querySelector('[data-behavior-target="timer-stop"]');
    expect(stopBtn.textContent).toContain('Arrêter à ');

    stopBtn.click();
    await flushAsync();

    expect(state.activeTimer).toBeNull();
    expect(state.entries).toHaveLength(1);
    expect(state.entries[0].mins).toBeLessThanOrEqual(16);
    expect(state.entries[0].mins).toBeGreaterThanOrEqual(14);
    ui.destroy();
  });
});

describe('2. Dedicated GPS checkbox & hidden geo row when disabled', () => {
  it('hides timer-geo-toggle on #entry, renders it on #data, and hides live timer geoRow when disabled', async () => {
    const startTs = Date.now() - 5 * 60 * 1000;
    const { root, ui } = mountUI({
      geoTrackingEnabled: false,
      activeTimer: createActiveTimer({
        activity: 'Développement',
        categoryId: 'informatique',
        startTs,
        startTime: '09:00',
        date: today(),
      }),
    });

    // Neither geo opt-in toggle nor live timer geo status row should clutter #entry when disabled
    expect(root.querySelector('[data-behavior-target="timer-geo-toggle"]')).toBeNull();
    expect(root.querySelector('.timer-geo-row')).toBeNull();

    // Dedicated #data page has the opt-in checkbox
    root.querySelector('#nav-data').click();
    await flushAsync();
    expect(root.querySelector('[data-behavior-target="timer-geo-toggle"]')).toBeTruthy();

    ui.destroy();
  });

  it('shows live timer geoRow on #entry only when geoTrackingEnabled is true', () => {
    const { root, ui } = mountUI({
      geoTrackingEnabled: true,
      activeTimer: createActiveTimer({
        activity: 'Développement',
        categoryId: 'informatique',
        startTs: Date.now() - 5 * 60 * 1000,
        startTime: '09:00',
        date: today(),
      }),
    });

    expect(root.querySelector('[data-behavior-target="timer-geo-toggle"]')).toBeNull();
    expect(root.querySelector('.timer-geo-row')).toBeTruthy();
    ui.destroy();
  });
});

describe('3. Paused entries in Agenda & Gantt + pause durations in entries', () => {
  it('renders paused timers and proportional pause segments in Agenda and Gantt', () => {
    const dateStr = '2026-11-23';
    const baseMidnight = new Date(2026, 10, 23, 0, 0, 0).getTime();
    const minTs = m => baseMidnight + m * 60 * 1000;
    const nowTs = minTs(11 * 60); // 11:00

    const pausedTimer = pauseTimerState(
      createActiveTimer({
        id: 'paused-1',
        activity: 'Rédaction',
        categoryId: 'informatique',
        startTs: minTs(9 * 60), // 09:00
        startTime: '09:00',
        date: dateStr,
      }),
      minTs(9 * 60 + 30) // paused at 09:30 -> ongoing pause 09:30..11:00
    );

    const entryWithPause = {
      id: 'entry-paused',
      activity: 'Développement',
      categoryId: 'informatique',
      date: dateStr,
      start: '10:00',
      end: '11:00',
      mins: 45,
      durationSecs: 45 * 60,
      pausedMs: 15 * 60 * 1000,
      pauseHistory: [{ startTs: minTs(10 * 60 + 20), endTs: minTs(10 * 60 + 35) }],
    };

    const categories = [{ id: 'informatique', label: 'Informatique', color: '#3F7068' }];
    const dataset = buildDailyAgendaDataset({
      entries: [entryWithPause],
      categories,
      targetDate: dateStr,
      refDate: dateStr,
      pausedTimers: [pausedTimer],
      nowTs,
    });

    expect(dataset.pausedCount).toBe(1);
    const pausedItem = dataset.items.find(i => i.isPaused);
    expect(pausedItem).toBeTruthy();
    expect(pausedItem.pauseSegments.some(s => s.isOngoing)).toBe(true);

    const completedItem = dataset.items.find(i => i.id === 'entry-paused');
    expect(completedItem.pausedMs).toBe(15 * 60 * 1000);
    expect(completedItem.pauseSegments).toHaveLength(1);
    expect(completedItem.formattedPauseDuration).toBe('15 min');

    // Agenda rendering
    const agendaHost = document.createElement('div');
    renderCustomChart(agendaHost, dataset, 'agenda', { onSelectEntry: vi.fn() });
    expect(agendaHost.querySelector('[data-agenda-paused="true"]')).toBeTruthy();
    expect(agendaHost.querySelector('[data-agenda-pause-segment="true"]')).toBeTruthy();
    expect(agendaHost.textContent).toContain('⏸');

    // Gantt rendering
    const ganttHost = document.createElement('div');
    renderCustomChart(ganttHost, dataset, 'gantt', { onSelectEntry: vi.fn() });
    expect(ganttHost.querySelector('[data-gantt-paused="true"]')).toBeTruthy();
    expect(ganttHost.querySelector('[data-gantt-pause-segment="true"]')).toBeTruthy();
  });

  it('closes pauseHistory on stopping a paused timer and displays pause durations on #entries and #today', async () => {
    const startTs = new Date(2026, 10, 23, 9, 0, 0).getTime();
    const paused = pauseTimerState(
      createActiveTimer({
        activity: 'Lecture',
        categoryId: 'autre',
        startTs,
        startTime: '09:00',
        date: today(),
      }),
      startTs + 20 * 60 * 1000
    );
    const stopTs = startTs + 35 * 60 * 1000;
    const saved = timerToEntry(paused, '09:35', today(), 'stop-paused-id', null, stopTs);
    expect(saved.mins).toBe(20);
    expect(saved.pausedMs).toBe(15 * 60 * 1000);
    expect(saved.pauseHistory[0].endTs).toBe(stopTs);

    // Now render UI with an entry having pauseHistory & pausedMs
    const entryStart = new Date();
    entryStart.setHours(8, 0, 0, 0);
    const { root, ui } = mountUI({
      tab: 'entries',
      entries: [
        {
          id: 'e-pause-vis',
          activity: 'Développement',
          categoryId: 'informatique',
          date: today(),
          start: '08:00',
          end: '09:00',
          mins: 50,
          durationSecs: 3000,
          pausedMs: 10 * 60 * 1000,
          pauseHistory: [{ startTs: entryStart.getTime() + 30 * 60000, endTs: entryStart.getTime() + 40 * 60000 }],
        },
      ],
    });

    await flushAsync();
    expect(root.textContent).toContain('⏸ Pause : 10 min');

    root.querySelector('#nav-entry').click();
    await flushAsync();
    const todayToggleBtn = root.querySelector('.today-summary-toggle-btn');
    if (todayToggleBtn) {
      todayToggleBtn.click();
      await flushAsync();
    }
    expect(root.querySelector('.today-summary-card')?.textContent).toContain('⏸ Pause : 10 min');
    ui.destroy();
  });
});

describe('4. Compare with similar sessions (yesterday same hour & period average)', () => {
  it('computes start, end, and duration deltas against yesterday same time and period average', () => {
    const refDate = '2026-11-23';
    const yesterdayDate = addDays(refDate, -1); // 2026-11-22
    const twoDaysAgo = addDays(refDate, -2); // 2026-11-21
    const categories = [{ id: 'informatique', label: 'Informatique', color: '#3F7068' }];

    const entries = [
      { id: 't-today', activity: 'Développement', categoryId: 'informatique', date: refDate, start: '09:15', end: '10:30', mins: 75, durationSecs: 75 * 60 },
      { id: 'y-morning', activity: 'Développement', categoryId: 'informatique', date: yesterdayDate, start: '09:00', end: '10:00', mins: 60, durationSecs: 60 * 60 },
      { id: 'y-evening', activity: 'Développement', categoryId: 'informatique', date: yesterdayDate, start: '19:00', end: '19:30', mins: 30, durationSecs: 30 * 60 },
      { id: 'd2-morning', activity: 'Développement', categoryId: 'informatique', date: twoDaysAgo, start: '09:05', end: '10:05', mins: 60, durationSecs: 60 * 60 },
    ];

    const vsYesterday = compareWithSimilarSessions({
      entries,
      categories,
      activity: 'Développement',
      mode: 'yesterday',
      refDate,
      timeToleranceMins: 60,
    });
    expect(vsYesterday.hasTarget).toBe(true);
    expect(vsYesterday.hasBaseline).toBe(true);
    expect(vsYesterday.baseline.start).toBe('09:00');
    expect(vsYesterday.deltas.startDeltaMins).toBe(15);
    expect(vsYesterday.deltas.endDeltaMins).toBe(30);
    expect(vsYesterday.deltas.durationDeltaSecs).toBe(15 * 60);

    const vsAvg = compareWithSimilarSessions({
      entries,
      categories,
      activity: 'Développement',
      mode: 'periodAvg',
      period: '7',
      refDate,
      timeToleranceMins: 60,
    });
    expect(vsAvg.hasBaseline).toBe(true);
    expect(vsAvg.baseline.sampleCount).toBe(2); // matches y-morning (09:00) & d2-morning (09:05), ignores 19:00
    expect(vsAvg.baseline.mins).toBe(60);
    expect(vsAvg.deltas.durationDeltaSecs).toBe(15 * 60);
  });

  it('renders the comparison widget on Dashboard and lets user toggle between yesterday and period average', async () => {
    const refDate = today();
    const yesterdayDate = addDays(refDate, -1);
    const { root, ui } = mountUI({
      tab: 'dashboard',
      entries: [
        { id: 'c1', activity: 'Développement', categoryId: 'informatique', date: refDate, start: '09:10', end: '10:00', mins: 50, durationSecs: 3000 },
        { id: 'c2', activity: 'Développement', categoryId: 'informatique', date: yesterdayDate, start: '09:00', end: '09:40', mins: 40, durationSecs: 2400 },
      ],
    });

    await flushAsync();
    const widget = root.querySelector('[data-compare-widget="true"]');
    expect(widget).toBeTruthy();
    expect(widget.querySelector('[data-compare-metric="start"]')?.textContent).toContain('09:10');
    expect(widget.querySelector('[data-compare-metric="duration"]')?.textContent).toContain('+10 min');

    const avgBtn = widget.querySelector('[data-behavior-target="compare-mode-periodAvg"]');
    avgBtn.click();
    await flushAsync();

    const updatedWidget = root.querySelector('[data-compare-widget="true"]');
    expect(updatedWidget.querySelector('[data-behavior-field="compare-period"]')).toBeTruthy();
    expect(updatedWidget.querySelector('[data-compare-metric="start"]')?.textContent).toContain('Moyenne');
    ui.destroy();
  });

  it('automatically computes and displays comparison on active timer, Activités du jour, and today entries', async () => {
    const refDate = today();
    const yesterdayDate = addDays(refDate, -1);
    const twoDaysAgo = addDays(refDate, -2);
    const now = Date.now();
    const startDateObj = new Date(now - 20 * 60000);
    const startTimeStr = `${String(startDateObj.getHours()).padStart(2, '0')}:${String(startDateObj.getMinutes()).padStart(2, '0')}`;
    const yStartMins = Math.max(0, startDateObj.getHours() * 60 + startDateObj.getMinutes() - 10);
    const yStartStr = `${String(Math.floor(yStartMins / 60)).padStart(2, '0')}:${String(yStartMins % 60).padStart(2, '0')}`;
    const yEndMins = Math.min(23 * 60 + 59, yStartMins + 45);
    const yEndStr = `${String(Math.floor(yEndMins / 60)).padStart(2, '0')}:${String(yEndMins % 60).padStart(2, '0')}`;

    const entries = [
      { id: 'today-1', activity: 'Lecture', categoryId: 'autre', date: refDate, start: '08:15', end: '08:55', mins: 40, durationSecs: 2400 },
      { id: 'y-lecture', activity: 'Lecture', categoryId: 'autre', date: yesterdayDate, start: '08:00', end: '08:30', mins: 30, durationSecs: 1800 },
      { id: 'y-dev', activity: 'Développement', categoryId: 'informatique', date: yesterdayDate, start: yStartStr, end: yEndStr, mins: 45, durationSecs: 2700 },
      { id: 'd2-dev', activity: 'Développement', categoryId: 'informatique', date: twoDaysAgo, start: yStartStr, end: yEndStr, mins: 50, durationSecs: 3000 },
    ];

    const liveTimer = createActiveTimer({
      activity: 'Développement',
      categoryId: 'informatique',
      date: refDate,
      startTime: startTimeStr,
      startTs: now - 20 * 60000,
    });

    const autoCore = buildAutomaticSessionComparison({
      entries,
      categories: [{ id: 'informatique', label: 'Informatique' }, { id: 'autre', label: 'Autre' }],
      activeTimer: liveTimer,
      refDate,
      nowTs: now,
    });
    expect(autoCore.hasComparison).toBe(true);
    expect(autoCore.primary.mode).toBe('yesterday');
    expect(autoCore.baselineTitle).toContain('Hier');

    // 1. Running timer automatically shows comparison box & allows switching between Yesterday and 30d Avg
    const mounted = mountUI({
      tab: 'entry',
      entries,
      activeTimer: liveTimer,
    });
    await flushAsync();

    const timerCmp = mounted.root.querySelector('[data-timer-auto-comparison="true"]');
    expect(timerCmp).toBeTruthy();
    expect(timerCmp.textContent).toContain('Hier');
    expect(timerCmp.querySelector('[data-timer-auto-compare-duration="true"]')?.textContent).toContain('vs 45 min');

    const toggleAvgBtn = timerCmp.querySelector('[data-behavior-target="timer-compare-periodAvg"]');
    expect(toggleAvgBtn).toBeTruthy();
    toggleAvgBtn.click();
    await flushAsync();
    expect(mounted.root.querySelector('[data-timer-auto-comparison="true"]')?.textContent).toContain('Moyenne');

    // 2. Open Activités du jour -> shows automatic comparison in both grouped and timeline views
    const todayToggle = mounted.root.querySelector('[data-behavior-target="today-summary-toggle"]');
    expect(todayToggle).toBeTruthy();
    todayToggle.click();
    await flushAsync();

    const groupedCmp = mounted.root.querySelector('[data-entry-auto-comparison="true"]');
    expect(groupedCmp).toBeTruthy();
    expect(groupedCmp.textContent).toContain('Hier');

    mounted.root.querySelector('[data-behavior-target="today-view-timeline"]').click();
    await flushAsync();
    const timelineCmp = mounted.root.querySelector('[data-today-summary-list="timeline"] [data-entry-auto-comparison="true"]');
    expect(timelineCmp).toBeTruthy();
    expect(timelineCmp.textContent).toContain('début 15 min plus tard');
    expect(timelineCmp.textContent).toContain('+10 min');

    // 3. Entries tab -> today's entry rows also display automatic comparison line
    mounted.root.querySelector('#nav-entries').click();
    await flushAsync();
    const todayRowCmp = mounted.root.querySelector('[data-entry-id="today-1"] [data-entry-auto-comparison="true"]');
    expect(todayRowCmp).toBeTruthy();
    expect(todayRowCmp.textContent).toContain('Hier');
    const oldRowCmp = mounted.root.querySelector('[data-entry-id="y-lecture"] [data-entry-auto-comparison="true"]');
    expect(oldRowCmp).toBeNull();

    mounted.ui.destroy();
  });
});

describe('5. Activity as process template (ordered workflow steps)', () => {
  it('normalizes process steps on saved activities and builds an execution template', () => {
    const categories = [{ id: 'informatique', label: 'Informatique' }];
    const act = normalizeSavedActivity({
      id: 'proc-1',
      label: 'Routine Matin',
      categoryId: 'informatique',
      steps: [
        { id: 's1', activity: 'Revue mails', categoryId: 'informatique', targetMins: 10 },
        { id: 's2', activity: 'Planification', categoryId: 'informatique', targetMins: 5 },
      ],
    }, categories);
    expect(act.steps).toHaveLength(2);
    const tpl = activityToTemplate(act, categories);
    expect(tpl.steps).toHaveLength(2);
    expect(tpl.steps[0].activity).toBe('Revue mails');
    expect(tpl.steps[1].targetMins).toBe(5);
  });

  it('creates a process activity in the Activity modal and runs its sequential steps when started', async () => {
    const { root, state, ui } = mountUI({ tab: 'activities' });
    await flushAsync();

    // Open "Nouvelle activité" modal
    const newActBtn = root.querySelector('[data-behavior-target="activity-add-open"]');
    expect(newActBtn).toBeTruthy();
    newActBtn.click();
    await flushAsync();

    const modalForm = root.querySelector('form[data-behavior-form="activity-form"]');
    expect(modalForm).toBeTruthy();
    const nameInput = modalForm.querySelector('[data-behavior-field="label"]');
    nameInput.value = 'Déploiement';
    nameInput.dispatchEvent(new Event('input', { bubbles: true }));

    // Add 2 process steps
    modalForm.querySelector('[data-behavior-target="activity-add-step"]').click();
    modalForm.querySelector('[data-behavior-target="activity-add-step"]').click();

    const stepInputs = modalForm.querySelectorAll('[data-behavior-field="activity-step-name"]');
    expect(stepInputs).toHaveLength(2);
    stepInputs[0].value = 'Tests unitaires';
    stepInputs[0].dispatchEvent(new Event('input', { bubbles: true }));
    stepInputs[1].value = 'Mise en production';
    stepInputs[1].dispatchEvent(new Event('input', { bubbles: true }));

    modalForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await flushAsync();

    const created = state.activities.find(a => a.label === 'Déploiement');
    expect(created).toBeTruthy();
    expect(created.steps).toHaveLength(2);
    expect(root.textContent).toContain('Processus · 2 étapes');

    // Start the process activity -> launches activeTemplateRun on step 1
    const deployRow = root.querySelector(`[data-activity-node-id="${created.id}"]`);
    expect(deployRow).toBeTruthy();
    const deployStartBtn = deployRow.querySelector('[data-behavior-target="activity-start"]');
    expect(deployStartBtn).toBeTruthy();
    deployStartBtn.click();
    await flushAsync();

    expect(state.activeTemplateRun).toBeTruthy();
    expect(state.activeTemplateRun.currentIndex).toBe(0);
    expect(state.activeTimer.activity).toBe('Tests unitaires');

    // Navigate to #entry and advance to step 2 via template next-step button
    root.querySelector('#nav-entry').click();
    await flushAsync();
    const nextStepBtn = root.querySelector('[data-behavior-target="template-next-step"]');
    expect(nextStepBtn).toBeTruthy();
    nextStepBtn.click();
    await flushAsync();

    expect(state.activeTemplateRun.currentIndex).toBe(1);
    expect(state.activeTimer.activity).toBe('Mise en production');
    expect(state.entries.some(e => e.activity === 'Tests unitaires')).toBe(true);

    ui.destroy();
  });
});
