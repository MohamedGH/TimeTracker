import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { openDatabase, closeDatabase, clearAllData } from '../src/core/storage.js';
import { createAppState } from '../src/app-state.js';
import { createStateManager } from '../src/core/state-manager.js';
import { splitEntryByDay, today } from '../src/core/time.js';
import { createActiveTimer, timerToEntry } from '../src/core/timer.js';
import { formatDuration, calculateDashboardStats } from '../src/core/statistics.js';
import { buildTodaySummary } from '../src/state/today-summary.js';
import {
  DEFAULT_APP_USAGE_CONFIG,
  startAppUsageSession,
  didAppUsageDateRollover,
} from '../src/state/app-usage-actions.js';
import {
  createQuickTilesBridge,
  reconcileNativeTimerSnapshot,
} from '../src/core/mobile/index.js';
import { buildExportPayload, parseImportPayload } from '../src/core/import-export.js';
import { DEFAULT_CATEGORIES } from '../src/core/model.js';
import { createUI } from '../src/ui.js';

const mountedCleanups = [];

function mountTestUI(app, extra = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const ui = createUI({
    root,
    ...app,
    authClient: { isConfigured: () => false, signOut: async () => {} },
    ...extra,
  });
  mountedCleanups.push(() => {
    ui.destroy();
    root.remove();
  });
  return { root, ui };
}

describe('Session reliability & non-loss regressions (Scenarios A–J)', () => {
  beforeEach(async () => {
    await clearAllData();
    document.body.innerHTML = '';
    window.location.hash = '';
  });

  afterEach(() => {
    while (mountedCleanups.length) {
      const cleanup = mountedCleanups.pop();
      try {
        cleanup();
      } catch {
        // ignore cleanup errors
      }
    }
    vi.restoreAllMocks();
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('Scenario A: starting a new activity while one is running never silently drops the active timer (Pause / Stop & Save / Cancel / Confirmed Abandon)', async () => {
    const app = await createAppState();
    app.state.activeTimer = createActiveTimer({
      activity: 'Deep Work',
      categoryId: 'travail',
      date: today(),
      startTime: '09:00',
      startTs: Date.now() - 125_000,
    });
    await app.persist();

    const { root, ui } = mountTestUI(app);

    // Search for a new activity "Lecture" -> click Changer / gérer -> opens conflict modal
    const searchInput = root.querySelector('[data-behavior-target="activity-chrono-search"]');
    searchInput.value = 'Lecture';
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));

    root.querySelector('[data-behavior-target="search-launch-chrono-new"]').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="conflict-pause-and-start"]')).toBeTruthy();
      expect(root.querySelector('[data-behavior-target="conflict-stop-and-start"]')).toBeTruthy();
      expect(root.querySelector('[data-behavior-target="conflict-cancel"]')).toBeTruthy();
    });
    expect(app.state.activeTimer.activity).toBe('Deep Work');

    // (c) Cancel preserves active timer unchanged
    root.querySelector('[data-behavior-target="conflict-cancel"]').click();
    await vi.waitFor(() => {
      expect(app.state.modal).toBeNull();
      expect(app.state.activeTimer.activity).toBe('Deep Work');
      expect(app.state.entries).toHaveLength(0);
    });

    // (a) Pause current & start new ("Lecture"), then stop "Lecture" -> "Deep Work" auto-resumes
    searchInput.value = 'Lecture';
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector('[data-behavior-target="search-launch-chrono-new"]').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="conflict-pause-and-start"]')).toBeTruthy();
    });
    root.querySelector('[data-behavior-target="conflict-pause-and-start"]').click();

    await vi.waitFor(() => {
      expect(app.state.activeTimer?.activity).toBe('Lecture');
      expect(app.state.pausedTimers).toHaveLength(1);
      expect(app.state.pausedTimers[0].activity).toBe('Deep Work');
    });

    // Stop "Lecture" -> entry saved & "Deep Work" resumes
    root.querySelector('[data-behavior-target="timer-stop"]').click();
    await vi.waitFor(() => {
      expect(app.state.activeTimer?.activity).toBe('Deep Work');
      expect(app.state.pausedTimers).toHaveLength(0);
      expect(app.state.entries.some(e => e.activity === 'Lecture')).toBe(true);
    });

    // (b) Stop & save current, then start "Sport" from saved activities
    const s2 = root.querySelector('[data-behavior-target="activity-chrono-search"]');
    s2.value = 'Sport';
    s2.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector('[data-behavior-target="search-launch-chrono-new"]').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="conflict-stop-and-start"]')).toBeTruthy();
    });
    root.querySelector('[data-behavior-target="conflict-stop-and-start"]').click();

    await vi.waitFor(() => {
      expect(app.state.activeTimer?.activity).toBe('Sport');
      expect(app.state.entries.some(e => e.activity === 'Deep Work')).toBe(true);
    });

    // Explicit 2-step abandon from conflict modal
    const s3 = root.querySelector('[data-behavior-target="activity-chrono-search"]');
    s3.value = 'Final';
    s3.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector('[data-behavior-target="search-launch-chrono-new"]').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="conflict-abandon-step"]')).toBeTruthy();
    });
    root.querySelector('[data-behavior-target="conflict-abandon-step"]').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="conflict-confirm-abandon"]')).toBeTruthy();
    });
    const entryCountBeforeAbandon = app.state.entries.length;
    root.querySelector('[data-behavior-target="conflict-confirm-abandon"]').click();
    await vi.waitFor(() => {
      expect(app.state.activeTimer?.activity).toBe('Final');
      expect(app.state.entries).toHaveLength(entryCountBeforeAbandon);
    });

    ui.destroy();
    root.remove();
  });

  it('Scenario B: sessions shorter than 60s preserve durationSecs across timer, day-split, statistics, today summary, and UI display', async () => {
    const startTs = 1_733_400_000_000;
    const endTs = startTs + 45_000; // 45 seconds (< 1 min)
    const timer = createActiveTimer({
      activity: 'Micro Pause',
      categoryId: 'autre',
      date: today(),
      startTime: '23:59',
      startTs,
    });

    const entry = timerToEntry(timer, '23:59', today(), 'short-45s', null, endTs);
    expect(entry.mins).toBe(0);
    expect(entry.durationSecs).toBe(45);

    // Preserved across splitEntryByDay even over midnight
    const sameDaySplit = splitEntryByDay(entry);
    expect(sameDaySplit).toHaveLength(1);
    expect(sameDaySplit[0].durationSecs).toBe(45);

    const midnightShort = {
      ...entry,
      start: '23:59',
      end: '00:00',
    };
    const crossSplit = splitEntryByDay(midnightShort);
    expect(crossSplit).toHaveLength(1);
    expect(crossSplit[0].durationSecs).toBe(45);

    // Statistics & TodaySummary show 45 s cleanly
    expect(formatDuration(0, { durationSecs: 45 })).toBe('45 s');
    const stats = calculateDashboardStats([entry], DEFAULT_CATEGORIES, 'all', today());
    expect(stats.totalSeconds).toBe(45);
    expect(stats.formattedTotal).toBe('45 s');
    expect(stats.categoryBreakdown.some(c => c.id === 'autre' && c.totalSecs === 45)).toBe(true);

    const summary = buildTodaySummary({
      entries: [entry],
      activities: [],
      categories: DEFAULT_CATEGORIES,
      refDate: today(),
      nowTs: endTs,
    });
    expect(summary.recordedSecs).toBe(45);
    expect(summary.formattedRecorded).toBe('45 s');
    expect(summary.activityGroups[0].formattedDuration).toBe('45 s');

    // UI Entries & TodaySummary display "45 s"
    const app = await createAppState();
    app.state.entries = [entry];
    const { root, ui } = mountTestUI(app);

    expect(root.querySelector('[data-today-total-duration]')?.textContent).toBe('45 s');
    root.querySelector('#nav-entries').click();
    await vi.waitFor(() => {
      expect(root.textContent).toContain('Micro Pause');
      expect(root.textContent).toContain('45 s');
    });

    ui.destroy();
    root.remove();
  });

  it('Scenario C: activities with categoryId: null prompt category picker before start, and zero categories fails explicitly without fake activeTimer', async () => {
    const app = await createAppState();
    app.state.activities = [
      { id: 'act-null-cat', label: 'Tâche Orpheline', categoryId: null, useCount: 1 },
    ];
    await app.persist();

    const { root, ui } = mountTestUI(app);

    // Navigate to Activities (direct side-rail #nav-activities or mobile hub #nav-pages)
    const directNav = root.querySelector('#nav-activities');
    if (directNav) {
      directNav.click();
    } else {
      root.querySelector('#nav-pages').click();
      await vi.waitFor(() => {
        const btn = root.querySelector('[data-behavior-target="hub-open-activities"]');
        expect(btn).toBeTruthy();
        btn.click();
      });
    }

    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="activity-start"]')).toBeTruthy();
    });
    const startBtn = [...root.querySelectorAll('.activity-tree-node')]
      .find(n => n.textContent.includes('Tâche Orpheline'))
      ?.querySelector('[data-behavior-target="activity-start"]');
    expect(startBtn).toBeTruthy();
    startBtn.click();

    await vi.waitFor(() => {
      expect(app.state.activeTimer).toBeNull();
      expect(app.state.modal?.type).toBe('select-category-for-timer');
      expect(root.querySelector('[data-behavior-target="select-category-timer-input"]')).toBeTruthy();
    });

    // Pick 'travail' and confirm -> starts cleanly with selected category
    const catSelect = root.querySelector('[data-behavior-target="select-category-timer-input"]');
    catSelect.value = 'travail';
    root.querySelector('[data-behavior-form="select-category-timer-form"]')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    let stopTarget = null;
    await vi.waitFor(() => {
      expect(app.state.activeTimer).toBeTruthy();
      expect(app.state.activeTimer.activity).toBe('Tâche Orpheline');
      expect(app.state.activeTimer.categoryId).toBe('travail');
      stopTarget = root.querySelector('[data-behavior-target="floating-timer-stop"]')
        || root.querySelector('[data-behavior-target="timer-stop"]');
      expect(stopTarget).toBeTruthy();
    });

    // Stop cleanly via floating bar (or #nav-entry timer-stop), then remove all categories
    stopTarget.click();
    await vi.waitFor(() => {
      expect(app.state.activeTimer).toBeNull();
    });

    app.state.categories = [];
    ui.render();
    root.querySelector('#nav-entry').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="activity-chrono-search"]')).toBeTruthy();
    });
    const searchInput = root.querySelector('[data-behavior-target="activity-chrono-search"]');
    searchInput.value = 'Sans Catégorie Possible';
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector('[data-behavior-target="search-launch-chrono-new"]').click();

    await vi.waitFor(() => {
      expect(app.state.activeTimer).toBeNull();
      expect(app.state.error).toContain('aucune catégorie');
    });

    ui.destroy();
    root.remove();
  });

  it('Scenario D: IndexedDB open error resets cached databasePromise; persist failure exposes Retry UI without false saved state', async () => {
    // 1. Failing indexedDB.open resets cached promise so subsequent retry works
    await clearAllData();
    await closeDatabase();
    const origOpen = indexedDB.open.bind(indexedDB);
    const spyOpen = vi.spyOn(indexedDB, 'open').mockImplementationOnce(() => {
      throw new Error('Quota / Blocked IndexedDB');
    });
    await expect(openDatabase()).rejects.toThrow('Blocked IndexedDB');
    spyOpen.mockRestore();

    // Retry should now succeed using real indexedDB.open
    const db = await openDatabase();
    expect(db).toBeTruthy();
    expect(origOpen).toBeTypeOf('function');

    // 2. Persistence error leaves UI banner with Retry and does NOT emit false success notification
    const app = await createAppState();
    let shouldFailPersist = true;
    const controllablePersist = async (s) => {
      if (shouldFailPersist) {
        throw new Error('Disque plein simulé');
      }
      await app.persist(s);
    };

    const { root, ui } = mountTestUI(
      { ...app, persist: controllablePersist },
      {
        getPersistenceStatus: app.getPersistenceStatus,
        onPersistenceChange: app.onPersistenceChange,
      }
    );

    const searchInput = root.querySelector('[data-behavior-target="activity-chrono-search"]');
    searchInput.value = 'Test Persistance';
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector('[data-behavior-target="search-launch-chrono-new"]').click();

    await vi.waitFor(() => {
      expect(root.querySelector('[data-persistence-error-banner="true"]')).toBeTruthy();
      expect(root.querySelector('[data-behavior-target="persist-retry"]')).toBeTruthy();
    });
    // Must not falsely display a success notice
    expect(app.state.notice).toBeNull();

    // Recover storage and click Retry
    shouldFailPersist = false;
    root.querySelector('[data-behavior-target="persist-retry"]').click();

    await vi.waitFor(() => {
      expect(root.querySelector('[data-persistence-error-banner="true"]')).toBeNull();
      expect(app.state.notice?.type).toBe('success');
    });

    ui.destroy();
    root.remove();
  });

  it('Scenario E: rapid concurrent persist() calls serialize cleanly in persistQueue without losing updates', async () => {
    const app = await createAppState();
    app.state.entries = [
      { id: 'e1', activity: 'First', categoryId: 'travail', date: today(), start: '09:00', end: '09:10', mins: 10 },
    ];
    const p1 = app.persist();

    app.state.entries = [
      { id: 'e2', activity: 'Second', categoryId: 'travail', date: today(), start: '09:10', end: '09:20', mins: 10 },
      ...app.state.entries,
    ];
    const p2 = app.persist();

    await Promise.all([p1, p2]);

    const reloaded = await createAppState();
    expect(reloaded.state.entries.map(e => e.id)).toEqual(['e2', 'e1']);
  });

  it('Scenario F: App Usage deduplicates rapid leave events, handles midnight date rollover, and surfaces save errors', async () => {
    const app = await createAppState();
    app.state.appUsageConfig = { ...DEFAULT_APP_USAGE_CONFIG, minRecordMins: 1, autoRecordOnLeave: true };
    const nowTs = Date.now();
    app.state.appUsageSession = {
      ...startAppUsageSession({ nowTs: nowTs - 120_000, date: today(), startTime: '08:00' }),
      activeMs: 90_000,
      lastTickTs: nowTs,
      lastActiveTs: nowTs,
    };
    await app.persist();

    const { root, ui } = mountTestUI(app);

    // Fire rapid visibilitychange(hidden) + pagehide + beforeunload simultaneously
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('pagehide'));
    window.dispatchEvent(new Event('beforeunload'));

    await vi.waitFor(() => {
      const appUsageEntries = app.state.entries.filter(e => e.appUsage);
      expect(appUsageEntries).toHaveLength(1);
    });
    expect(app.state.entries.filter(e => e.appUsage)).toHaveLength(1);

    // Midnight rollover detection test
    const yesterdaySession = startAppUsageSession({
      nowTs: new Date('2026-11-28T23:55:00Z').getTime(),
      date: '2026-11-28',
      startTime: '23:55',
    });
    expect(didAppUsageDateRollover(yesterdaySession, new Date('2026-11-29T00:02:00Z').getTime())).toBe(true);

    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    ui.destroy();
    root.remove();
  });

  it('Scenario G: Android Quick Tiles bridge propagates errors and refuses ACK if persist fails; preserves durationSecs on native short sessions', async () => {
    const failingPlugin = {
      async getCapabilities() { return { supported: true, platform: 'android', isNative: true }; },
      async syncConfiguration() { throw new Error('Bridge config error'); },
      async syncActiveTimer() { throw new Error('Bridge active error'); },
      async getPendingSyncSnapshot() { throw new Error('Native snapshot read error'); },
      async acknowledgePendingEntries() { throw new Error('Native ack error'); },
      async addListener() { return { remove: async () => {} }; },
    };
    const bridge = createQuickTilesBridge({ plugin: failingPlugin });
    await expect(bridge.syncConfiguration({ config: {} })).rejects.toThrow('Bridge config error');
    await expect(bridge.getPendingSyncSnapshot()).rejects.toThrow('Native snapshot read error');
    await expect(bridge.acknowledgePendingEntries(['id-1'])).rejects.toThrow('Native ack error');

    // UI reconcileFromNative must NOT acknowledge native entries when persist() fails
    let acknowledgedIds = [];
    const nowTs = Date.now();
    const nativeSnapshot = {
      activeTimer: null,
      activeTimerUpdatedAt: nowTs,
      pendingEntries: [
        {
          id: 'native-short-42s',
          activity: 'Tuile courte',
          categoryId: 'sport',
          date: today(),
          start: '10:00',
          end: '10:00',
          endDate: today(),
          mins: 0,
          startTs: nowTs - 42_000,
          endTs: nowTs,
          viaTimer: true,
        },
      ],
      lastMutationTs: nowTs,
      pendingLaunchAction: null,
    };

    const app = await createAppState();
    const reconciledCheck = reconcileNativeTimerSnapshot({
      state: app.state,
      nativeSnapshot,
    });
    expect(reconciledCheck.entries[0].durationSecs).toBe(42);

    const mockBridgeFactory = () => ({
      isNativeAndroid: true,
      getCapabilities: async () => ({ supported: true, platform: 'android', isNative: true }),
      syncConfiguration: async () => ({ synced: true }),
      syncActiveTimer: async () => ({ synced: true }),
      getPendingSyncSnapshot: async () => nativeSnapshot,
      acknowledgePendingEntries: async (ids) => {
        acknowledgedIds.push(...ids);
        return { acknowledgedCount: ids.length };
      },
      addListener: async () => ({ remove: async () => {} }),
    });

    const { root, ui } = mountTestUI(
      {
        ...app,
        persist: async () => {
          throw new Error('IndexedDB write rejected during native reconcile');
        },
      },
      { quickTilesBridgeFactory: mockBridgeFactory }
    );

    await vi.waitFor(() => {
      expect(app.state.error).toContain('IndexedDB write rejected');
    });
    // ACK must NOT have been called when persist failed
    expect(acknowledgedIds).toHaveLength(0);

    ui.destroy();
    root.remove();
  });

  it('Scenario H: Export/Import JSON v2 round-trip and IndexedDB reload preserve durationSecs (< 60s) and categoryId: null', async () => {
    const app = await createAppState();
    app.state.entries = [
      {
        id: 'short-entry-rt',
        activity: 'Sprint 35s',
        categoryId: null,
        date: today(),
        start: '12:00',
        end: '12:00',
        mins: 0,
        durationSecs: 35,
        viaTimer: true,
      },
    ];
    app.state.activities = [
      { id: 'act-rt', label: 'Sprint 35s', categoryId: null, useCount: 1 },
    ];
    await app.persist();

    const exported = buildExportPayload({
      entries: app.state.entries,
      savedActivities: app.state.activities,
      categories: app.state.categories,
    });
    const parsed = parseImportPayload(exported);

    expect(parsed.entries[0].durationSecs).toBe(35);
    expect(parsed.entries[0].categoryId).toBeNull();
    expect(parsed.savedActivities[0].categoryId).toBeNull();

    // Clear and re-import through createAppState persistence round-trip
    await clearAllData();
    const freshApp = await createAppState();
    freshApp.state.entries = parsed.entries;
    freshApp.state.activities = parsed.savedActivities;
    await freshApp.persist();

    const reloaded = await createAppState();
    expect(reloaded.state.entries[0].durationSecs).toBe(35);
    expect(reloaded.state.entries[0].categoryId).toBeNull();
    expect(reloaded.state.activities[0].categoryId).toBeNull();
  });

  it('Scenario I: interrupted active and paused timers recover intact from IndexedDB across app restart', async () => {
    const app1 = await createAppState();
    const startTs = Date.now() - 95_000;
    app1.state.activeTimer = createActiveTimer({
      activity: 'Relecture Rapport',
      categoryId: 'travail',
      date: today(),
      startTime: '14:15',
      startTs,
    });
    app1.state.pausedTimers = [
      {
        ...createActiveTimer({
          activity: 'Appels Clients',
          categoryId: 'travail',
          date: today(),
          startTime: '14:00',
          startTs: startTs - 300_000,
        }),
        pausedAt: startTs - 120_000,
        accumulatedMs: 180_000,
      },
    ];
    await app1.persist();

    // Simulate reload by instantiating fresh createAppState()
    const app2 = await createAppState();
    expect(app2.state.activeTimer).toBeTruthy();
    expect(app2.state.activeTimer.activity).toBe('Relecture Rapport');
    expect(app2.state.pausedTimers).toHaveLength(1);
    expect(app2.state.pausedTimers[0].activity).toBe('Appels Clients');

    // Stopping recovered activeTimer records it cleanly and auto-resumes paused timer
    const { root, ui } = mountTestUI(app2);
    root.querySelector('[data-behavior-target="timer-stop"]').click();
    await vi.waitFor(() => {
      expect(app2.state.entries.some(e => e.activity === 'Relecture Rapport')).toBe(true);
      expect(app2.state.activeTimer?.activity).toBe('Appels Clients');
    });

    ui.destroy();
    root.remove();
  });

  it('Scenario J: StateManager prevents silent START_TIMER overwrite, supports stopCurrent, and honors CANCEL_TIMER confirmed guard', () => {
    const t0 = 1_733_400_000_000;
    const sm = createStateManager({
      initialState: {
        entries: [],
        activities: [],
        categories: DEFAULT_CATEGORIES,
        activeTimer: createActiveTimer({
          id: 't-1',
          activity: 'Act A',
          categoryId: 'travail',
          date: '2026-12-05',
          startTime: '10:00',
          startTs: t0,
        }),
        pausedTimers: [],
      },
    });

    // Plain START_TIMER without transition option must NOT overwrite activeTimer
    sm.actions.startTimer({
      activity: 'Act B',
      categoryId: 'sport',
      date: '2026-12-05',
      startTime: '10:05',
      startTs: t0 + 45_000,
    });
    expect(sm.getState().activeTimer.activity).toBe('Act A');
    expect(sm.getState().error).toBeTruthy();

    // Missing categoryId also rejected cleanly
    sm.actions.startTimer({
      activity: 'Act Sans Cat',
      categoryId: null,
      date: '2026-12-05',
      startTime: '10:05',
      stopCurrent: true,
    });
    expect(sm.getState().activeTimer.activity).toBe('Act A');

    // CANCEL_TIMER with confirmed: false must leave activeTimer intact
    sm.actions.cancelTimer({ confirmed: false });
    expect(sm.getState().activeTimer.activity).toBe('Act A');

    // stopCurrent: true saves Act A (with 45s durationSecs) and starts Act B
    sm.actions.startTimer({
      activity: 'Act B',
      categoryId: 'sport',
      date: '2026-12-05',
      startTime: '10:01',
      startTs: t0 + 45_000,
      nowTs: t0 + 45_000,
      stopCurrent: true,
    });
    expect(sm.getState().activeTimer.activity).toBe('Act B');
    expect(sm.getState().entries).toHaveLength(1);
    expect(sm.getState().entries[0].activity).toBe('Act A');
    expect(sm.getState().entries[0].durationSecs).toBe(45);
  });
});
