import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  DEFAULT_APP_USAGE_CONFIG,
  MIN_INPUT_CONFIRM_MS,
  normalizeAppUsageConfig,
  normalizeAppUsageSession,
  startAppUsageSession,
  recordAppUsageInteraction,
  tickAppUsageSession,
  toggleAppUsageSessionPause,
  flushAppUsageSessionToEntry,
  computeTodayAppUsageSeconds,
} from '../src/state/app-usage-actions.js';
import { createStateManager } from '../src/core/state-manager.js';
import { DEFAULT_CATEGORIES, normalizeEntries } from '../src/core/model.js';
import { isTimeEntry } from '../src/core/time-entry.js';
import { buildExportPayload, parseImportPayload } from '../src/core/import-export.js';
import { clearAllData } from '../src/core/storage.js';
import { createAppState } from '../src/app-state.js';
import { createUI } from '../src/ui.js';

describe('app-usage-actions pure domain helpers', () => {
  it('requires >= 5s of continuous user inputs and ignores passive ticks, hidden tabs, and idle periods', () => {
    const t0 = 1_700_000_000_000;
    let session = startAppUsageSession({
      nowTs: t0,
      date: '2026-11-28',
      startTime: '10:00',
    });

    // Passive ticks without user input accrue 0 ms
    const passiveTick = tickAppUsageSession(session, { nowTs: t0 + 10_000, isVisible: true, idleTimeoutSecs: 60 });
    expect(passiveTick.activeMs).toBe(0);
    expect(passiveTick.session.inputConfirmed).toBe(false);
    session = passiveTick.session;

    // Single input + another input 3s later (< 5s streak) is not yet confirmed
    session = recordAppUsageInteraction(session, t0 + 10_000, { idleTimeoutSecs: 60 });
    session = recordAppUsageInteraction(session, t0 + 13_000, { idleTimeoutSecs: 60 });
    expect(session.inputConfirmed).toBe(false);
    const unconfirmedTick = tickAppUsageSession(session, { nowTs: t0 + 14_000, isVisible: true, idleTimeoutSecs: 60 });
    expect(unconfirmedTick.activeMs).toBe(0);
    session = unconfirmedTick.session;

    // Input at t0 + 15_000 reaches MIN_INPUT_CONFIRM_MS (5s streak from t0 + 10_000)
    session = recordAppUsageInteraction(session, t0 + 10_000 + MIN_INPUT_CONFIRM_MS, { idleTimeoutSecs: 60 });
    expect(session.inputConfirmed).toBe(true);
    expect(session.lastTickTs).toBe(t0 + 15_000);

    // Next 10s tick credits exactly 10_000ms (does not retroactively pad the 5s ramp-up)
    const tick1 = tickAppUsageSession(session, { nowTs: t0 + 25_000, isVisible: true, idleTimeoutSecs: 60 });
    expect(tick1.activeMs).toBe(10_000);
    expect(tick1.becameIdle).toBe(false);
    session = tick1.session;

    // Tab hidden clears confirmation and credits no time
    const tickHidden = tickAppUsageSession(session, { nowTs: t0 + 55_000, isVisible: false, idleTimeoutSecs: 60 });
    expect(tickHidden.activeMs).toBe(10_000);
    expect(tickHidden.session.inputConfirmed).toBe(false);
    session = tickHidden.session;

    // Fresh >= 5s input streak after returning
    session = recordAppUsageInteraction(session, t0 + 55_000, { idleTimeoutSecs: 60 });
    session = recordAppUsageInteraction(session, t0 + 60_000, { idleTimeoutSecs: 60 });
    expect(session.inputConfirmed).toBe(true);

    // Idle for 90s (timeout = 60s -> idle deadline at t0 + 120_000) credits 60s and clears confirmation
    const tickIdle = tickAppUsageSession(session, { nowTs: t0 + 150_000, isVisible: true, idleTimeoutSecs: 60 });
    expect(tickIdle.becameIdle).toBe(true);
    expect(tickIdle.session.idlePaused).toBe(true);
    expect(tickIdle.session.inputConfirmed).toBe(false);
    expect(tickIdle.activeMs).toBe(70_000);

    // Subsequent ticks while idle do not add extra ms
    const tickStillIdle = tickAppUsageSession(tickIdle.session, { nowTs: t0 + 180_000, isVisible: true, idleTimeoutSecs: 60 });
    expect(tickStillIdle.becameIdle).toBe(false);
    expect(tickStillIdle.activeMs).toBe(70_000);

    // Waking up requires a fresh >= 5s input streak before time accrues
    let woke = recordAppUsageInteraction(tickStillIdle.session, t0 + 181_000, { idleTimeoutSecs: 60 });
    expect(woke.idlePaused).toBe(false);
    expect(woke.inputConfirmed).toBe(false);
    woke = recordAppUsageInteraction(woke, t0 + 186_000, { idleTimeoutSecs: 60 });
    expect(woke.inputConfirmed).toBe(true);
    const tickResumed = tickAppUsageSession(woke, { nowTs: t0 + 191_000, isVisible: true, idleTimeoutSecs: 60 });
    expect(tickResumed.activeMs).toBe(75_000);
  });

  it('pauses and resumes cleanly without accruing paused duration and requires fresh inputs on resume', () => {
    const t0 = 1_700_000_000_000;
    let session = startAppUsageSession({ nowTs: t0, date: '2026-11-28', startTime: '11:00' });
    session = recordAppUsageInteraction(session, t0);
    session = recordAppUsageInteraction(session, t0 + 5_000);
    session = tickAppUsageSession(session, { nowTs: t0 + 10_000, isVisible: true }).session;
    expect(session.activeMs).toBe(5_000);

    session = toggleAppUsageSessionPause(session, true, t0 + 10_000);
    expect(session.isPaused).toBe(true);
    expect(session.inputConfirmed).toBe(false);

    const tickPaused = tickAppUsageSession(session, { nowTs: t0 + 30_000, isVisible: true });
    expect(tickPaused.activeMs).toBe(5_000);

    let resumed = toggleAppUsageSessionPause(tickPaused.session, false, t0 + 30_000);
    expect(resumed.isPaused).toBe(false);
    expect(resumed.inputConfirmed).toBe(false);

    // Immediate tick without >= 5s inputs does not accrue
    resumed = tickAppUsageSession(resumed, { nowTs: t0 + 33_000, isVisible: true }).session;
    expect(resumed.activeMs).toBe(5_000);

    // Sustained inputs for 5s re-enable accrual
    resumed = recordAppUsageInteraction(resumed, t0 + 33_000);
    resumed = recordAppUsageInteraction(resumed, t0 + 38_000);
    const tickAfterResume = tickAppUsageSession(resumed, { nowTs: t0 + 43_000, isVisible: true });
    expect(tickAfterResume.activeMs).toBe(10_000);
  });

  it('enforces minimum threshold on automatic flush vs manual force commit', () => {
    const t0 = 1_700_000_000_000;
    const session20s = {
      ...startAppUsageSession({ nowTs: t0, date: '2026-11-28', startTime: '09:00' }),
      activeMs: 20_000,
    };

    const autoSkipped = flushAppUsageSessionToEntry(session20s, DEFAULT_APP_USAGE_CONFIG, {
      nowTs: t0 + 20_000,
      endTime: '09:01',
      endDate: '2026-11-28',
      force: false,
    });
    expect(autoSkipped.entry).toBeNull();
    expect(autoSkipped.reason).toBe('below-threshold');

    const manualForced = flushAppUsageSessionToEntry(session20s, DEFAULT_APP_USAGE_CONFIG, {
      nowTs: t0 + 20_000,
      endTime: '09:01',
      endDate: '2026-11-28',
      entryId: 'app-usage-1',
      force: true,
    });
    expect(manualForced.reason).toBe('recorded');
    expect(manualForced.durationMinutes).toBe(1);
    expect(isTimeEntry(manualForced.entry)).toBe(true);
    expect(manualForced.entry.appUsage).toBe(true);
    expect(manualForced.entry.isAsync).toBe(true);
    expect(manualForced.entry.viaTimer).toBe(true);
    expect(manualForced.nextSession.activeMs).toBe(0);

    const tooShort = flushAppUsageSessionToEntry(
      startAppUsageSession({ nowTs: t0, date: '2026-11-28', startTime: '09:00' }),
      DEFAULT_APP_USAGE_CONFIG,
      { force: true }
    );
    expect(tooShort.entry).toBeNull();
    expect(tooShort.reason).toBe('too-short');
  });

  it('computes total today seconds and normalizes configs safely', () => {
    expect(DEFAULT_APP_USAGE_CONFIG.idleTimeoutSecs).toBe(15);
    const cfg = normalizeAppUsageConfig({ activity: '  Pilotage app  ', categoryId: 'unknown-id', idleTimeoutSecs: 2 }, DEFAULT_CATEGORIES);
    expect(cfg.activity).toBe('Pilotage app');
    expect(cfg.categoryId).toBe('autre');
    expect(cfg.idleTimeoutSecs).toBe(5); // clamped min = 5s

    const entries = [
      { id: '1', activity: 'Pilotage app', categoryId: 'autre', date: '2026-11-28', start: '08:00', end: '08:05', mins: 5, appUsage: true },
      { id: '2', activity: 'Autre', categoryId: 'autre', date: '2026-11-27', start: '08:00', end: '08:10', mins: 10, appUsage: true },
    ];
    const session = { ...startAppUsageSession({ nowTs: 1_700_000_000_000, date: '2026-11-28', startTime: '09:00' }), activeMs: 42_500 };
    expect(computeTodayAppUsageSeconds(entries, cfg, session, '2026-11-28')).toBe(5 * 60 + 42);
    expect(normalizeAppUsageSession(null)).toBeNull();
  });
});

describe('StateManager & Import/Export support for appUsage entries', () => {
  it('supports configuring and committing app usage entries with Undo/Redo and import round-trip', () => {
    const t0 = 1_700_000_000_000;
    const sm = createStateManager({
      initialState: {
        entries: [],
        activities: [],
        categories: DEFAULT_CATEGORIES,
        appUsageConfig: { ...DEFAULT_APP_USAGE_CONFIG },
        appUsageSession: {
          ...startAppUsageSession({ nowTs: t0, date: '2026-11-28', startTime: '14:00' }),
          activeMs: 180_000,
        },
      },
    });

    sm.actions.setAppUsageConfig({ activity: 'Session TimeTracker', categoryId: 'travail' });
    expect(sm.getState().appUsageConfig.activity).toBe('Session TimeTracker');
    expect(sm.getState().appUsageConfig.categoryId).toBe('travail');

    sm.actions.commitAppUsageEntry({ nowTs: t0 + 180_000, endTime: '14:03', endDate: '2026-11-28', force: false });
    expect(sm.getState().entries).toHaveLength(1);
    const created = sm.getState().entries[0];
    expect(created.activity).toBe('Session TimeTracker');
    expect(created.categoryId).toBe('travail');
    expect(created.mins).toBe(3);
    expect(created.appUsage).toBe(true);
    expect(created.isAsync).toBe(true);
    expect(sm.getState().appUsageSession.activeMs).toBe(0);

    // Undo restores entries = []
    sm.actions.undo();
    expect(sm.getState().entries).toHaveLength(0);

    // Redo restores the committed entry
    sm.actions.redo();
    expect(sm.getState().entries).toHaveLength(1);
    expect(sm.getState().entries[0].appUsage).toBe(true);

    // Export -> Import -> normalizeEntries round-trip preserves appUsage: true
    const exported = buildExportPayload({
      entries: sm.getState().entries,
      activities: sm.getState().activities,
      categories: sm.getState().categories,
    });
    const imported = parseImportPayload(exported);
    const normalized = normalizeEntries(imported.entries, imported.categories);
    expect(normalized[0].appUsage).toBe(true);
    expect(normalized[0].isAsync).toBe(true);
  });
});

describe('App usage tracking UI integration', () => {
  beforeEach(async () => {
    await clearAllData();
    document.body.innerHTML = '';
    window.location.hash = '';
  });

  it('tracks active session, commits manually, configures settings, and auto-commits on leave', async () => {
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
      expect(root.querySelector('[data-app-usage-card]')).toBeTruthy();
    });

    // Passive open / single focus should wait for >= 5s of user inputs
    expect(app.state.appUsageSession.activeMs).toBe(0);
    expect(app.state.appUsageSession.inputConfirmed).toBe(false);
    expect(root.querySelector('[data-app-usage-status]')?.textContent).toContain('En attente d’inputs');

    // 1. Update settings via collapsible parameters form
    const detailsToggle = root.querySelector('[data-behavior-target="app-usage-config-toggle"]');
    detailsToggle.click();

    const actInput = root.querySelector('[data-behavior-target="app-usage-activity-input"]');
    const catSelect = root.querySelector('[data-behavior-target="app-usage-category-select"]');
    const idleSelect = root.querySelector('[data-behavior-target="app-usage-idle-select"]');
    actInput.value = 'Temps passé sur TimeTracker';
    catSelect.value = 'travail';
    idleSelect.value = '300';

    const configForm = root.querySelector('[data-behavior-form="app-usage-config-form"]');
    configForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await vi.waitFor(() => {
      expect(app.state.appUsageConfig.activity).toBe('Temps passé sur TimeTracker');
      expect(app.state.appUsageConfig.categoryId).toBe('travail');
      expect(app.state.appUsageConfig.idleTimeoutSecs).toBe(300);
      expect(root.querySelector('.app-usage-activity-name')?.textContent).toBe('Temps passé sur TimeTracker');
    });

    // 2. Simulate 2 minutes active and manually record
    app.state.appUsageSession = {
      ...app.state.appUsageSession,
      activeMs: 120_000,
    };
    ui.render();

    const commitBtn = root.querySelector('[data-behavior-target="app-usage-commit"]');
    expect(commitBtn.disabled).toBe(false);
    commitBtn.click();

    await vi.waitFor(() => {
      expect(app.state.entries).toHaveLength(1);
      expect(app.state.entries[0].activity).toBe('Temps passé sur TimeTracker');
      expect(app.state.entries[0].categoryId).toBe('travail');
      expect(app.state.entries[0].mins).toBe(2);
      expect(app.state.entries[0].appUsage).toBe(true);
      expect(app.state.entries[0].isAsync).toBe(true);
      expect(app.state.appUsageSession.activeMs).toBe(0);
    });

    // 3. Check today's total includes the committed 2 minutes (00:02:00)
    expect(root.querySelector('[data-app-usage-today]')?.textContent).toBe('00:02:00');

    // 4. Verify entry metadata shows "Temps actif app" in Entries view
    root.querySelector('#nav-entries').click();
    await vi.waitFor(() => {
      expect(root.textContent).toContain('Temps actif app');
    });

    // 5. Simulate 90 seconds active and trigger pagehide -> autoRecordOnLeave commits automatically
    app.state.appUsageSession = {
      ...app.state.appUsageSession,
      activeMs: 90_000,
      lastTickTs: Date.now(),
      lastActiveTs: Date.now(),
    };
    window.dispatchEvent(new Event('pagehide'));

    await vi.waitFor(() => {
      expect(app.state.entries).toHaveLength(2);
      expect(app.state.entries[0].appUsage).toBe(true);
      expect(app.state.entries[0].mins).toBe(2);
    });

    // 6. Toggle off app usage tracking
    root.querySelector('#nav-entry').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="app-usage-toggle"]')).toBeTruthy();
    });
    const toggleCb = root.querySelector('[data-behavior-target="app-usage-toggle"]');
    toggleCb.checked = false;
    toggleCb.dispatchEvent(new Event('change', { bubbles: true }));

    await vi.waitFor(() => {
      expect(app.state.appUsageConfig.enabled).toBe(false);
      expect(root.querySelector('.app-usage-toggle-text')?.textContent).toBe('Désactivé');
    });

    ui.destroy();
    root.remove();
  });
});
