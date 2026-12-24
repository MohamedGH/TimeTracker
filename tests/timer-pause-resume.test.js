import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  createTimerState,
  getTimerActiveMs,
  pauseTimerState,
  resumeTimerState,
  elapsedSeconds,
  elapsedMinutes,
  timerToEntry,
  resolveAdjustedTimerStart,
  resolveAdjustedTimerEnd,
  resolveLatestChronologicalTimerEnd,
  shiftActiveTimerEnd,
  setActiveTimerEndTime,
  normalizePauseHistory,
  resolveTimerPauseData,
  computePauseSummary,
  formatPauseTimestamp,
} from '../src/core/timer.js';
import { createStateManager } from '../src/core/state-manager.js';
import { DEFAULT_CATEGORIES } from '../src/core/model.js';
import { clearAllData } from '../src/core/storage.js';
import { createAppState } from '../src/app-state.js';
import { createUI } from '../src/ui.js';

describe('Pause & Resume Timer domain helpers', () => {
  it('excludes paused duration from elapsed seconds/minutes and timerToEntry', () => {
    const t0 = 1_700_000_000_000;
    const running = createTimerState({
      id: 't-a',
      activity: 'Deep Work',
      categoryId: 'travail',
      startTs: t0,
      startTime: '09:00',
      date: '2026-12-01',
    });

    // Run for 3 minutes (180s), then pause at t0 + 180_000
    const paused = pauseTimerState(running, t0 + 180_000);
    expect(paused.pausedAt).toBe(t0 + 180_000);
    expect(getTimerActiveMs(paused, t0 + 600_000)).toBe(180_000);
    expect(elapsedSeconds(paused, t0 + 600_000)).toBe(180);
    expect(elapsedMinutes(paused, t0 + 600_000)).toBe(3);

    // Resume after 10 minutes paused (at t0 + 780_000)
    const resumed = resumeTimerState(paused, t0 + 780_000);
    expect(resumed.pausedAt).toBeUndefined();
    expect(resumed.pausedMs).toBe(600_000);

    // Run another 2 minutes (120s -> total 300s = 5 min)
    const finalNow = t0 + 900_000;
    expect(elapsedSeconds(resumed, finalNow)).toBe(300);
    expect(elapsedMinutes(resumed, finalNow)).toBe(5);

    const entry = timerToEntry(resumed, '09:15', '2026-12-01', 'entry-1', null, finalNow);
    expect(entry.mins).toBe(5);
    expect(entry.activity).toBe('Deep Work');
  });
});

  it('shows an adjusted start and the latest resume time across multiple pauses', () => {
    const t0 = new Date(2026, 11, 1, 9, 0, 0, 0).getTime();
    const running = createTimerState({
      id: 't-adjusted-start',
      activity: 'Deep Work',
      categoryId: 'travail',
      startTs: t0,
      startTime: '09:00',
      date: '2026-12-01',
    });

    const firstPause = pauseTimerState(running, t0 + 15 * 60_000);
    const firstResume = resumeTimerState(firstPause, t0 + 30 * 60_000);
    const secondPause = pauseTimerState(firstResume, t0 + 50 * 60_000);
    const secondResume = resumeTimerState(secondPause, t0 + 60 * 60_000);
    const adjusted = resolveAdjustedTimerStart(secondResume);

    expect(adjusted.adjustedStartTs).toBe(t0 + 60 * 60_000);
    expect(adjusted.startTime).toBe('10:00');
    expect(adjusted.resumeTime).toBe('10:00');
    expect(adjusted.hasPause).toBe(true);
    expect(elapsedMinutes(secondResume, t0 + 70 * 60_000)).toBe(45);
  });

describe('Unpaused timer end adjustment and chronological continuation', () => {
  it('lets a timer with no pause history adjust its end and persists the adjusted timestamp', () => {
    const nowTs = new Date(2026, 11, 24, 12, 0, 0, 0).getTime();
    const startTs = new Date(2026, 11, 24, 9, 0, 0, 0).getTime();
    const running = createTimerState({
      id: 'unpaused-end-adjustment',
      activity: 'Travail',
      categoryId: 'travail',
      startTs,
      startTime: '09:00',
      date: '2026-12-24',
    });

    const shifted = shiftActiveTimerEnd(running, -60, nowTs);
    expect(shifted.adjustedEndTs).toBe(nowTs - 60_000);
    const resolved = resolveAdjustedTimerEnd(shifted, nowTs);
    expect(resolved.isAdjusted).toBe(true);
    expect(resolved.endTs).toBe(nowTs - 60_000);
    expect(resolved.activeMs).toBe(2 * 60 * 60_000 - 60_000);

    const exact = setActiveTimerEndTime(running, '11:30', nowTs);
    expect(exact.adjustedEndTs).toBe(new Date(2026, 11, 24, 11, 30, 0, 0).getTime());
    const entry = timerToEntry(exact, null, null, 'unpaused-adjusted-entry', null, nowTs);
    expect(entry.end).toBe('11:30');
    expect(entry.endDate).toBe('2026-12-24');
    expect(entry.startTs).toBe(startTs);
    expect(entry.endTs).toBe(exact.adjustedEndTs);
    expect(entry.durationSecs).toBe(150 * 60);
  });

  it('selects the latest timer end chronologically, including old records across midnight', () => {
    const nowTs = new Date(2026, 11, 24, 12, 0, 0, 0).getTime();
    const latestTs = new Date(2026, 11, 24, 11, 45, 0, 0).getTime();
    const earlierTs = new Date(2026, 11, 24, 10, 30, 0, 0).getTime();
    const midnightTs = new Date(2026, 11, 24, 0, 20, 0, 0).getTime();
    const result = resolveLatestChronologicalTimerEnd([
      { id: 'earlier', viaTimer: true, date: '2026-12-24', start: '10:00', end: '10:30', endDate: '2026-12-24' },
      { id: 'manual', viaTimer: false, date: '2026-12-24', start: '11:00', end: '11:59' },
      { id: 'latest', viaTimer: true, date: '2026-12-24', start: '11:00', end: '11:45', endDate: '2026-12-24' },
      { id: 'previous-day', viaTimer: true, date: '2026-12-23', start: '23:50', end: '00:20' },
    ], nowTs, { sameDayOnly: true });

    expect(result).toMatchObject({
      endTs: latestTs,
      date: '2026-12-24',
      startTime: '11:45',
      entryId: 'latest',
    });
    expect(result.endTs).toBeGreaterThan(earlierTs);
    expect(midnightTs).toBeLessThan(earlierTs);
  });

  it('reconstructs the exact end timestamp when the entry only stores start/end clocks', () => {
    const nowTs = new Date(2026, 11, 24, 12, 0, 0, 0).getTime();
    const expectedTs = new Date(2026, 11, 24, 0, 20, 0, 0).getTime();
    const result = resolveLatestChronologicalTimerEnd([
      { id: 'overnight', viaTimer: true, date: '2026-12-23', start: '23:50', end: '00:20' },
    ], nowTs);
    expect(result.endTs).toBe(expectedTs);
    expect(result.date).toBe('2026-12-24');
  });
});

describe('Pause history normalization and exact audit trail', () => {
  it('keeps exact pause intervals and dates across midnight and multiple resumptions', () => {
    const t0 = new Date(2026, 11, 1, 23, 50, 0, 0).getTime();
    const timer = createTimerState({
      id: 'midnight-pause',
      activity: 'Travail de nuit',
      categoryId: 'travail',
      startTs: t0,
      startTime: '23:50',
      date: '2026-12-01',
    });

    const firstPause = pauseTimerState(timer, t0 + 5 * 60_000);
    const firstResume = resumeTimerState(firstPause, t0 + 15 * 60_000);
    const secondPause = pauseTimerState(firstResume, t0 + 25 * 60_000);
    const secondResume = resumeTimerState(secondPause, t0 + 30 * 60_000);
    const summary = computePauseSummary(secondResume.pauseHistory, {
      pausedMs: secondResume.pausedMs,
      nowTs: t0 + 40 * 60_000,
    });

    expect(secondResume.pauseHistory).toEqual([
      { startTs: t0 + 5 * 60_000, endTs: t0 + 15 * 60_000 },
      { startTs: t0 + 25 * 60_000, endTs: t0 + 30 * 60_000 },
    ]);
    expect(secondResume.pausedMs).toBe(15 * 60_000);
    expect(summary.pauseCount).toBe(2);
    expect(summary.totalPausedMs).toBe(15 * 60_000);
    expect(summary.intervals[0].startDate).toBe('2026-12-01');
    expect(summary.intervals[0].endDate).toBe('2026-12-02');
    expect(formatPauseTimestamp(t0 + 5 * 60_000)).toBe('01/12/2026 23:55:00');
    expect(formatPauseTimestamp(t0 + 15 * 60_000)).toBe('02/12/2026 00:05:00');
  });

  it('makes repeated pause actions idempotent and restores a missing pausedAt from an open interval', () => {
    const t0 = 1_800_000_000_000;
    const running = createTimerState({
      id: 'pause-idempotent',
      activity: 'Analyse',
      categoryId: 'travail',
      startTs: t0,
      startTime: '10:00',
      date: '2027-01-15',
    });
    const paused = pauseTimerState(running, t0 + 60_000);
    const pausedAgain = pauseTimerState(paused, t0 + 90_000);
    expect(pausedAgain.pauseHistory).toHaveLength(1);
    expect(pausedAgain.pausedAt).toBe(t0 + 60_000);

    const legacyOpen = createTimerState({
      ...running,
      pausedAt: undefined,
      pauseHistory: [{ startTs: t0 + 120_000 }],
    });
    expect(legacyOpen.pausedAt).toBe(t0 + 120_000);
    const resumed = resumeTimerState(legacyOpen, t0 + 180_000);
    expect(resumed.pausedAt).toBeUndefined();
    expect(resumed.pausedMs).toBe(60_000);
    expect(resumed.pauseHistory[0].endTs).toBe(t0 + 180_000);
  });

  it('sorts pause intervals, closes missing boundaries and removes overlaps', () => {
    const normalized = normalizePauseHistory([
      { startTs: 300, endTs: 500 },
      { startTs: 100, endTs: 250 },
      { startTs: 200, endTs: 400 },
      { startTs: 600 },
      { startTs: 700, endTs: 800 },
    ]);
    expect(normalized).toEqual([
      { startTs: 100, endTs: 500 },
      { startTs: 600, endTs: 700 },
      { startTs: 700, endTs: 800 },
    ]);
    expect(resolveTimerPauseData({ pauseHistory: normalized }).pausedMs).toBe(600);
  });
});

describe('Pause history persistence on stop', () => {
  it('stores the complete pause history and cumulative pause duration when stopping a resumed timer', () => {
    const t0 = new Date(2026, 11, 1, 9, 0, 0, 0).getTime();
    const sm = createStateManager({
      initialState: {
        entries: [],
        activities: [],
        categories: [...DEFAULT_CATEGORIES],
        activeTimer: null,
        pausedTimers: [],
      },
      persistFn: () => Promise.resolve(),
    });

    sm.actions.startTimer({
      id: 'timer-with-pauses',
      activity: 'Rédaction',
      categoryId: 'travail',
      startTs: t0,
      startTime: '09:00',
      date: '2026-12-01',
    });
    sm.actions.pauseActiveTimer({ nowTs: t0 + 60_000 });
    sm.actions.resumePausedTimer({ timerId: 'timer-with-pauses', nowTs: t0 + 180_000 });
    sm.actions.pauseActiveTimer({ nowTs: t0 + 240_000 });
    sm.actions.resumePausedTimer({ timerId: 'timer-with-pauses', nowTs: t0 + 300_000 });
    sm.actions.stopTimer({ nowTs: t0 + 360_000 });

    const entry = sm.getState().entries[0];
    expect(entry.pauseHistory).toEqual([
      { startTs: t0 + 60_000, endTs: t0 + 180_000 },
      { startTs: t0 + 240_000, endTs: t0 + 300_000 },
    ]);
    expect(entry.pausedMs).toBe(180_000);
    expect(entry.mins).toBe(3);
    expect(entry.end).toBe('09:06');
    expect(entry.endDate).toBe('2026-12-01');
  });

  it('records the end of an ongoing pause when a paused timer is finished', () => {
    const t0 = new Date(2026, 11, 1, 23, 59, 0, 0).getTime();
    const sm = createStateManager({
      initialState: {
        entries: [],
        activities: [],
        categories: [...DEFAULT_CATEGORIES],
        activeTimer: null,
        pausedTimers: [],
      },
      persistFn: () => Promise.resolve(),
    });
    sm.actions.startTimer({
      id: 'timer-stopped-paused',
      activity: 'Lecture',
      categoryId: 'travail',
      startTs: t0,
      startTime: '23:59',
      date: '2026-12-01',
    });
    sm.actions.pauseActiveTimer({ nowTs: t0 + 60_000 });
    sm.actions.stopPausedTimer({ timerId: 'timer-stopped-paused', nowTs: t0 + 180_000 });

    const entry = sm.getState().entries[0];
    expect(entry.pauseHistory).toEqual([
      { startTs: t0 + 60_000, endTs: t0 + 180_000 },
    ]);
    expect(entry.pausedMs).toBe(120_000);
    expect(entry.mins).toBe(1);
    expect(entry.end).toBe('00:02');
    expect(entry.endDate).toBe('2026-12-02');
  });
});

describe('StateManager pause stack & auto-resume', () => {
  it('pauses active timer on START_TIMER(pauseCurrent), auto-resumes on STOP_TIMER and CANCEL_TIMER, and supports Undo/Redo', () => {
    const t0 = 1_700_000_000_000;
    const sm = createStateManager({
      initialState: {
        entries: [],
        activities: [],
        categories: [...DEFAULT_CATEGORIES],
        activeTimer: null,
        pausedTimers: [],
      },
      persistFn: () => Promise.resolve(),
    });

    // 1. Start A
    sm.actions.startTimer({
      id: 'timer-a',
      activity: 'Tâche A',
      categoryId: 'travail',
      startTs: t0,
      startTime: '09:00',
      date: '2026-12-01',
    });
    expect(sm.getState().activeTimer.activity).toBe('Tâche A');

    // 2. Start B with pauseCurrent: true -> A is pushed onto pausedTimers
    sm.actions.startTimer(
      {
        id: 'timer-b',
        activity: 'Urgence B',
        categoryId: 'autre',
        startTs: t0 + 120_000,
        startTime: '09:02',
        date: '2026-12-01',
      },
      { pauseCurrent: true }
    );

    expect(sm.getState().activeTimer.activity).toBe('Urgence B');
    expect(sm.getState().pausedTimers).toHaveLength(1);
    expect(sm.getState().pausedTimers[0].activity).toBe('Tâche A');
    expect(sm.getState().pausedTimers[0].pausedAt).toBe(t0 + 120_000);

    // 3. Stop B -> B is recorded and A auto-resumes!
    sm.actions.stopTimer({
      nowTs: t0 + 300_000,
      endTime: '09:05',
      endDate: '2026-12-01',
    });

    expect(sm.getState().entries).toHaveLength(1);
    expect(sm.getState().entries[0].activity).toBe('Urgence B');
    expect(sm.getState().entries[0].mins).toBe(3);
    expect(sm.getState().pausedTimers).toHaveLength(0);
    expect(sm.getState().activeTimer).toBeTruthy();
    expect(sm.getState().activeTimer.activity).toBe('Tâche A');
    expect(sm.getState().activeTimer.pausedAt).toBeUndefined();
    expect(sm.getState().activeTimer.pausedMs).toBe(180_000);

    // 4. Start C with pauseCurrent: true, then CANCEL C -> A auto-resumes again
    sm.actions.startTimer(
      {
        id: 'timer-c',
        activity: 'Interruption C',
        categoryId: 'autre',
        startTs: t0 + 360_000,
        startTime: '09:06',
        date: '2026-12-01',
      },
      { pauseCurrent: true }
    );
    expect(sm.getState().activeTimer.activity).toBe('Interruption C');
    expect(sm.getState().pausedTimers).toHaveLength(1);

    sm.actions.cancelTimer({ nowTs: t0 + 420_000 });
    expect(sm.getState().entries).toHaveLength(1); // C was cancelled, not recorded
    expect(sm.getState().pausedTimers).toHaveLength(0);
    expect(sm.getState().activeTimer.activity).toBe('Tâche A');

    // Undo cancel -> C is active and A is paused again
    sm.actions.undo();
    expect(sm.getState().activeTimer.activity).toBe('Interruption C');
    expect(sm.getState().pausedTimers).toHaveLength(1);
    expect(sm.getState().pausedTimers[0].activity).toBe('Tâche A');

    // Redo cancel -> A resumes
    sm.actions.redo();
    expect(sm.getState().activeTimer.activity).toBe('Tâche A');
    expect(sm.getState().pausedTimers).toHaveLength(0);
  });

  it('supports manual pause, manual swap-resume, stop paused, discard paused, and resuming after template completion', () => {
    const t0 = 1_700_000_000_000;
    const sm = createStateManager({
      initialState: {
        entries: [],
        activities: [],
        categories: [...DEFAULT_CATEGORIES],
        activeTimer: null,
        pausedTimers: [],
      },
      persistFn: () => Promise.resolve(),
    });

    sm.actions.startTimer({
      id: 't1',
      activity: 'Rédaction',
      categoryId: 'travail',
      startTs: t0,
      startTime: '10:00',
      date: '2026-12-01',
    });

    sm.actions.pauseActiveTimer({ nowTs: t0 + 60_000 });
    expect(sm.getState().activeTimer).toBeNull();
    expect(sm.getState().pausedTimers).toHaveLength(1);
    expect(sm.getState().pausedTimers[0].activity).toBe('Rédaction');

    // Start a template run while Rédaction is paused -> finishing template auto-resumes Rédaction
    const tpl = {
      id: 'tpl-call',
      name: 'Appel rapide',
      steps: [{ id: 's1', activity: 'Appel client', categoryId: 'travail', targetMins: 5 }],
    };
    sm.actions.startTemplateRun({ template: tpl, date: '2026-12-01', startTime: '10:05', startTs: t0 + 300_000 });
    expect(sm.getState().activeTimer.activity).toBe('Appel client');
    expect(sm.getState().pausedTimers).toHaveLength(1);

    sm.actions.advanceTemplateRun({ recordCurrent: true, date: '2026-12-01', startTime: '10:10', end: '10:10', nowTs: t0 + 600_000 });
    expect(sm.getState().activeTemplateRun).toBeNull();
    expect(sm.getState().activeTimer.activity).toBe('Rédaction');
    expect(sm.getState().pausedTimers).toHaveLength(0);

    // Pause again, start another timer, test stopPausedTimer and discardPausedTimer
    sm.actions.startTimer(
      { id: 't2', activity: 'Réunion', categoryId: 'travail', startTs: t0 + 700_000, startTime: '10:11', date: '2026-12-01' },
      { pauseCurrent: true }
    );
    sm.actions.pauseActiveTimer({ nowTs: t0 + 760_000 });
    expect(sm.getState().pausedTimers.map(t => t.activity)).toEqual(['Réunion', 'Rédaction']);

    sm.actions.stopPausedTimer({ timerId: 't1', endTime: '10:12', endDate: '2026-12-01', nowTs: t0 + 760_000 });
    expect(sm.getState().entries.some(e => e.activity === 'Rédaction')).toBe(true);
    expect(sm.getState().pausedTimers.map(t => t.activity)).toEqual(['Réunion']);

    sm.actions.discardPausedTimer('t2');
    expect(sm.getState().pausedTimers).toHaveLength(0);
  });
});

describe('UI integration: pause active timer when launching another & auto-resume on finish', () => {
  beforeEach(async () => {
    await clearAllData();
    document.body.innerHTML = '';
  });

  it('pauses running timer from Lancer un chrono par recherche, shows paused stack, and auto-resumes on stop', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const app = await createAppState();
    const ui = createUI({
      root,
      ...app,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    // 1. Start first timer "Code Backend" from Lancer un chrono par recherche
    const searchInput = root.querySelector('[data-behavior-target="activity-chrono-search"]');
    searchInput.value = 'Code Backend';
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector('[data-behavior-target="search-launch-chrono-new"]').click();

    await vi.waitFor(() => {
      expect(app.state.activeTimer?.activity).toBe('Code Backend');
      expect(root.querySelector('[data-behavior-target="timer-pause"]')).toBeTruthy();
      expect(root.querySelector('[data-behavior-target="search-mode-pause"]').disabled).toBe(false);
    });

    // 2. Switch search card to "⏸ Pause & lancer", type "Revue PR", and press Enter to pause & launch
    root.querySelector('[data-behavior-target="search-mode-pause"]').click();
    const searchInput2 = root.querySelector('[data-behavior-target="activity-chrono-search"]');
    searchInput2.value = 'Revue PR';
    searchInput2.dispatchEvent(new Event('input', { bubbles: true }));
    expect(root.querySelector('[data-behavior-target="search-pause-and-start-new"]')).toBeTruthy();
    searchInput2.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

    await vi.waitFor(() => {
      expect(app.state.activeTimer?.activity).toBe('Revue PR');
      expect(app.state.pausedTimers).toHaveLength(1);
      expect(app.state.pausedTimers[0].activity).toBe('Code Backend');
      const pausedSection = root.querySelector('[data-paused-timers-section="true"]');
      expect(pausedSection).toBeTruthy();
      expect(pausedSection.textContent).toContain('Code Backend');
      expect(pausedSection.textContent).toContain('Reprise auto à la fin');
    });

    // 3. Stop "Revue PR" -> "Code Backend" automatically resumes
    root.querySelector('[data-behavior-target="timer-stop"]').click();
    await vi.waitFor(() => {
      expect(app.state.entries.some(e => e.activity === 'Revue PR')).toBe(true);
      expect(app.state.pausedTimers).toHaveLength(0);
      expect(app.state.activeTimer?.activity).toBe('Code Backend');
      expect(root.querySelector('[data-paused-timers-section="true"]')).toBeNull();
    });
    const adjustedMeta = root.querySelector('[data-timer-start-meta="true"]');
    expect(adjustedMeta?.textContent).toContain('Début ajusté :');
    expect(adjustedMeta?.textContent).not.toContain('Reprise :');

    // 4. Pause "Code Backend" manually, verify floating bar shows paused state on another tab
    root.querySelector('[data-behavior-target="timer-pause"]').click();
    await vi.waitFor(() => {
      expect(app.state.activeTimer).toBeNull();
      expect(app.state.pausedTimers).toHaveLength(1);
    });

    root.querySelector('#nav-dashboard').click();
    await vi.waitFor(() => {
      const bar = root.querySelector('.floating-timer-bar');
      expect(bar).toBeTruthy();
      expect(bar.textContent).toContain('En pause ·');
      expect(bar.textContent).toContain('Code Backend');
      expect(bar.querySelector('[data-behavior-target="floating-paused-resume"]')).toBeTruthy();
    });

    // Resume directly from floating bar
    root.querySelector('[data-behavior-target="floating-paused-resume"]').click();
    await vi.waitFor(() => {
      expect(app.state.activeTimer?.activity).toBe('Code Backend');
      expect(app.state.pausedTimers).toHaveLength(0);
    });

    ui.destroy();
    root.remove();
  });
});


describe('UI integration: unpaused end adjustment and chronological next start', () => {
  beforeEach(async () => {
    await clearAllData();
    document.body.innerHTML = '';
  });

  it('saves the adjusted finish timestamp when an unpaused timer is stopped', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const app = await createAppState();
    const startTs = Date.now() - 30 * 60_000;
    const startDate = new Date(startTs);
    const date = `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, '0')}-${String(startDate.getDate()).padStart(2, '0')}`;
    const startTime = `${String(startDate.getHours()).padStart(2, '0')}:${String(startDate.getMinutes()).padStart(2, '0')}`;
    app.state.activeTimer = createTimerState({
      id: 'unpaused-ui-timer',
      activity: 'Chrono sans pause',
      categoryId: 'travail',
      startTs,
      startTime,
      date,
    });
    const ui = createUI({
      root,
      ...app,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    const adjustButton = root.querySelector('[data-end-shift-secs="-60"]');
    expect(adjustButton).toBeTruthy();
    expect(adjustButton.disabled).toBe(false);
    adjustButton.click();

    await vi.waitFor(() => {
      expect(Number(app.state.activeTimer?.adjustedEndTs)).toBeGreaterThan(startTs);
    });
    const expectedEndTs = app.state.activeTimer.adjustedEndTs;
    root.querySelector('[data-behavior-target="timer-stop"]').click();

    await vi.waitFor(() => {
      expect(app.state.entries.some(entry => entry.activity === 'Chrono sans pause')).toBe(true);
    });
    const entry = app.state.entries.find(item => item.activity === 'Chrono sans pause');
    expect(entry.endTs).toBe(expectedEndTs);
    expect(entry.end).toBe(new Date(expectedEndTs).toTimeString().slice(0, 5));

    ui.destroy();
    root.remove();
  });

  it('starts the next timer at the latest same-day timer end, not the newest array item', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const app = await createAppState();
    const nowTs = Date.now();
    const latestEndTs = nowTs - 60_000;
    const earlierEndTs = nowTs - 10 * 60_000;
    const latestDate = new Date(latestEndTs);
    const date = `${latestDate.getFullYear()}-${String(latestDate.getMonth() + 1).padStart(2, '0')}-${String(latestDate.getDate()).padStart(2, '0')}`;
    const formatClock = (ts) => {
      const d = new Date(ts);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    };
    app.state.entries = [
      {
        id: 'older-timer-entry',
        activity: 'Plus ancien',
        categoryId: 'travail',
        viaTimer: true,
        date,
        endDate: date,
        start: formatClock(earlierEndTs - 20 * 60_000),
        end: formatClock(earlierEndTs),
        startTs: earlierEndTs - 20 * 60_000,
        endTs: earlierEndTs,
        mins: 20,
      },
      {
        id: 'latest-timer-entry',
        activity: 'Dernier chrono',
        categoryId: 'travail',
        viaTimer: true,
        date,
        endDate: date,
        start: formatClock(latestEndTs - 15 * 60_000),
        end: formatClock(latestEndTs),
        startTs: latestEndTs - 15 * 60_000,
        endTs: latestEndTs,
        mins: 15,
      },
    ];
    const ui = createUI({
      root,
      ...app,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });
    const searchInput = root.querySelector('[data-behavior-target="activity-chrono-search"]');
    searchInput.value = 'Chrono suivant';
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector('[data-behavior-target="search-launch-chrono-new"]').click();

    await vi.waitFor(() => {
      expect(app.state.activeTimer?.activity).toBe('Chrono suivant');
    });
    expect(app.state.activeTimer.startTs).toBe(latestEndTs);
    expect(app.state.activeTimer.startTime).toBe(formatClock(latestEndTs));
    expect(app.state.activeTimer.date).toBe(date);

    ui.destroy();
    root.remove();
  });
});
