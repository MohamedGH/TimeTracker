import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createUI } from '../src/ui.js';
import { createStateManager } from '../src/core/state-manager.js';
import { createActiveTimer } from '../src/core/timer.js';
import { today, addDays } from '../src/core/time.js';
import { DASHBOARD_WIDGET_KINDS } from '../src/core/dashboard-config.js';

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
    tags: [],
    milestones: [],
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

const flushAsync = () => new Promise(resolve => setTimeout(resolve, 20));

beforeEach(() => {
  window.localStorage.setItem('time-analytics-consent', 'false');
  window.location.hash = '#entry';
});

function mountUI(initialOverrides = {}) {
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
    geolocation: null,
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

describe('1. Tags & Jalons Avant/Pendant/Après creation, attachment, and auto-create workflows', () => {
  it('auto-creates tags & milestones in #entries inline drawer, active timer, and manual form', async () => {
    const refDate = today();
    const { root, state, ui } = mountUI({
      tab: 'entries',
      entries: [
        {
          id: 'e-target',
          activity: 'Développement',
          categoryId: 'informatique',
          date: refDate,
          start: '09:00',
          end: '10:00',
          mins: 60,
          durationSecs: 3600,
        },
      ],
    });
    await flushAsync();

    // Open inline attach drawer on entry row
    const attachBtn = root.querySelector('[data-entry-id="e-target"] [data-behavior-target="entry-attach-meta"]');
    expect(attachBtn).toBeTruthy();
    attachBtn.click();
    await flushAsync();

    const drawer = root.querySelector('[data-entry-quick-attach="e-target"]');
    expect(drawer).toBeTruthy();

    // Switch phase to Avant -> auto-create Tag & Jalon
    root.querySelector('[data-entry-quick-attach="e-target"] [data-behavior-target="picker-phase-avant"]').click();
    const tagInput = root.querySelector('[data-entry-quick-attach="e-target"] [data-behavior-target="picker-tag-input"]');
    tagInput.value = 'Matin calme';
    root.querySelector('[data-entry-quick-attach="e-target"] [data-behavior-target="picker-tag-add"]').click();
    await flushAsync();

    // After re-render, phase defaulted back to pendant -> re-select Avant for milestone
    root.querySelector('[data-entry-quick-attach="e-target"] [data-behavior-target="picker-phase-avant"]').click();
    const msInput = root.querySelector('[data-entry-quick-attach="e-target"] [data-behavior-target="picker-milestone-input"]');
    msInput.value = 'Préparation poste';
    root.querySelector('[data-entry-quick-attach="e-target"] [data-behavior-target="picker-milestone-add"]').click();
    await flushAsync();

    // Also switch to Après -> add another tag on same entry
    root.querySelector('[data-entry-quick-attach="e-target"] [data-behavior-target="picker-phase-apres"]').click();
    const tagInputAfter = root.querySelector('[data-entry-quick-attach="e-target"] [data-behavior-target="picker-tag-input"]');
    tagInputAfter.value = 'Clôture propre';
    root.querySelector('[data-entry-quick-attach="e-target"] [data-behavior-target="picker-tag-add"]').click();
    await flushAsync();

    expect(state.tags).toHaveLength(2);
    expect(state.milestones).toHaveLength(1);
    const updatedEntry = state.entries.find(e => e.id === 'e-target');
    expect(updatedEntry.tags).toHaveLength(2);
    expect(updatedEntry.tags.map(t => t.phase).sort()).toEqual(['apres', 'avant']);
    expect(updatedEntry.milestones).toHaveLength(1);
    expect(updatedEntry.milestones[0].phase).toBe('avant');

    // Manual form (#entry) supports attaching tags/jalons and submits them into created entry
    root.querySelector('#nav-entry').click();
    await flushAsync();

    root.querySelector('[data-behavior-target="entry-manual-toggle"]')?.click();
    await flushAsync();

    const form = root.querySelector('.entry-form');
    expect(form).toBeTruthy();
    const metaDetails = form.querySelector('.entry-meta-details');
    expect(metaDetails).toBeTruthy();
    metaDetails.open = true;

    form.querySelector('[data-behavior-target="picker-phase-pendant"]').click();
    const formMsBtn = form.querySelector(`[data-milestone-choice-id="${state.milestones[0].id}"]`);
    expect(formMsBtn).toBeTruthy();
    formMsBtn.click();
    await flushAsync();

    form.querySelector('[data-behavior-field="activity"]').value = 'Lecture technique';
    const timeInputs = form.querySelectorAll('input[type="time"]');
    timeInputs[0].value = '11:00';
    timeInputs[1].value = '11:45';
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await flushAsync();

    const createdManual = state.entries.find(e => e.activity === 'Lecture technique');
    expect(createdManual).toBeTruthy();
    expect(createdManual.milestones).toHaveLength(1);
    expect(createdManual.milestones[0].phase).toBe('pendant');

    ui.destroy();
  });
});

describe('2. Expand by milestones & Coalesce nearby similar entries in #entries and Today Chronologie', () => {
  it('splits multi-milestone entry into Avant -> Pendant -> Après rows and persists toggle', async () => {
    const refDate = today();
    const { root, state, ui } = mountUI({
      tab: 'entries',
      milestones: [
        { id: 'ms-av', label: 'Check avant', color: '#8C6D3F' },
        { id: 'ms-pen', label: 'Point milieu', color: '#3F7068' },
        { id: 'ms-ap', label: 'Bilan après', color: '#4A5A75' },
      ],
      entries: [
        {
          id: 'e-multi',
          activity: 'Sprint Dev',
          categoryId: 'informatique',
          date: refDate,
          start: '09:00',
          end: '11:00',
          mins: 120,
          durationSecs: 7200,
          milestones: [
            { id: 'a3', milestoneId: 'ms-ap', phase: 'apres', atTime: '11:00' },
            { id: 'a1', milestoneId: 'ms-av', phase: 'avant', atTime: '09:00' },
            { id: 'a2', milestoneId: 'ms-pen', phase: 'pendant', atTime: '10:00' },
          ],
        },
      ],
    });
    await flushAsync();

    // Default: 1 entry row
    expect(root.querySelectorAll('.entries-card .entry-row')).toHaveLength(1);

    // Enable "Afficher selon jalons"
    const splitToggle = root.querySelector('[data-behavior-target="entries-expand-milestones"]');
    expect(splitToggle).toBeTruthy();
    splitToggle.checked = true;
    splitToggle.dispatchEvent(new Event('change', { bubbles: true }));
    await flushAsync();

    expect(state.uiState.entriesExpandMilestones).toBe(true);
    const splitRows = [...root.querySelectorAll('.entries-card .entry-row.is-milestone-split')];
    expect(splitRows).toHaveLength(3);
    const badgeTexts = splitRows.map(r => r.querySelector('[data-entry-milestone-split-badge="true"]')?.textContent || '');
    expect(badgeTexts[0]).toContain('Jalon 1/3 · Avant : Check avant');
    expect(badgeTexts[1]).toContain('Jalon 2/3 · Pendant : Point milieu');
    expect(badgeTexts[2]).toContain('Jalon 3/3 · Après : Bilan après');

    // Also test in Today Chronologie
    root.querySelector('#nav-entry').click();
    await flushAsync();
    root.querySelector('[data-behavior-target="today-summary-toggle"]')?.click();
    await flushAsync();
    root.querySelector('[data-behavior-target="today-view-timeline"]')?.click();
    await flushAsync();

    const todaySplit = root.querySelector('[data-behavior-target="today-expand-milestones"]');
    expect(todaySplit).toBeTruthy();
    todaySplit.checked = true;
    todaySplit.dispatchEvent(new Event('change', { bubbles: true }));
    await flushAsync();

    expect(state.uiState.todayExpandMilestones).toBe(true);
    expect(root.querySelectorAll('.today-timeline-row.is-milestone-split')).toHaveLength(3);

    ui.destroy();
  });

  it('coalesces nearby similar entries, allows adjusting gap, expanding details, and group deletion', async () => {
    const refDate = today();
    const { root, state, ui } = mountUI({
      tab: 'entries',
      entries: [
        { id: 'c1', activity: 'Code', categoryId: 'informatique', date: refDate, start: '09:00', end: '09:30', mins: 30, durationSecs: 1800 },
        { id: 'c2', activity: 'Code', categoryId: 'informatique', date: refDate, start: '09:42', end: '10:00', mins: 18, durationSecs: 1080 }, // 12m gap
        { id: 'c3', activity: 'Code', categoryId: 'informatique', date: refDate, start: '10:25', end: '10:45', mins: 20, durationSecs: 1200 }, // 25m gap
      ],
    });
    await flushAsync();

    expect(root.querySelectorAll('.entries-card .entry-row')).toHaveLength(3);

    // Enable coalescing (default <= 15 min merges c1+c2 -> 2 rows)
    const coalToggle = root.querySelector('[data-behavior-target="entries-coalesce-toggle"]');
    coalToggle.checked = true;
    coalToggle.dispatchEvent(new Event('change', { bubbles: true }));
    await flushAsync();

    expect(state.uiState.entriesCoalesceSimilar).toBe(true);
    expect(root.querySelectorAll('.entries-card .entry-row')).toHaveLength(2);

    // Increase gap threshold to 30 min -> merges c1+c2+c3 -> 1 coalesced row
    const gapSel = root.querySelector('[data-behavior-target="entries-coalesce-gap"]');
    gapSel.value = '30';
    gapSel.dispatchEvent(new Event('change', { bubbles: true }));
    await flushAsync();

    expect(state.uiState.entriesCoalesceMaxGapMins).toBe(30);
    const mergedRows = root.querySelectorAll('.entries-card .entry-row.is-coalesced');
    expect(mergedRows).toHaveLength(1);
    expect(mergedRows[0].textContent).toContain('Regroupé : 3 sessions');

    // Expand coalesced children details
    mergedRows[0].querySelector('[data-behavior-target="entries-coalesce-expand"]').click();
    await flushAsync();
    expect(root.querySelectorAll('.entries-card .entry-coalesced-child-row')).toHaveLength(3);

    // Selecting & deleting coalesced row deletes all 3 underlying entries cleanly (verifying mergedEntryIds fix)
    const cb = root.querySelector('.entries-card .entry-row.is-coalesced input[data-behavior-field="entry-select"]');
    cb.checked = true;
    cb.dispatchEvent(new Event('change', { bubbles: true }));
    await flushAsync();
    expect(root.querySelector('.entries-bulk-bar')?.textContent).toContain('3 sélectionnées');

    root.querySelector('.entries-card .entry-row.is-coalesced [data-behavior-target="entry-delete"]').click();
    await flushAsync();
    expect(state.entries).toHaveLength(0);

    ui.destroy();
  });
});

describe('3. Reference times (1 or multiple) & Chrono configurable comparison', () => {
  it('marks an entry as reference, links multiple reference entries, and displays live deltas + chrono comparison config', async () => {
    const refDate = today();
    const yesterdayDate = addDays(refDate, -1);
    const twoDaysAgo = addDays(refDate, -2);
    const startTs = new Date(`${refDate}T09:10:00`).getTime();

    const { root, state, ui } = mountUI({
      tab: 'entry',
      activeTimer: createActiveTimer({
        activity: 'Développement',
        categoryId: 'informatique',
        date: refDate,
        startTime: '09:10',
        startTs,
      }),
      entries: [
        {
          id: 'ref-av',
          activity: 'Prépa',
          categoryId: 'informatique',
          date: yesterdayDate,
          start: '08:50',
          end: '09:05',
          mins: 15,
          durationSecs: 900,
          isReference: true,
          referencePhases: ['avant'],
        },
        {
          id: 'y-dev',
          activity: 'Développement',
          categoryId: 'informatique',
          date: yesterdayDate,
          start: '09:00',
          end: '09:45',
          mins: 45,
          durationSecs: 2700,
        },
        {
          id: 'd2-dev',
          activity: 'Développement',
          categoryId: 'informatique',
          date: twoDaysAgo,
          start: '09:00',
          end: '10:30',
          mins: 90,
          durationSecs: 5400,
        },
      ],
    });
    await flushAsync();

    // Chrono comparison box shows config selects & yesterday baseline by default
    const cmpBox = root.querySelector('[data-timer-auto-comparison="true"]');
    expect(cmpBox).toBeTruthy();
    expect(cmpBox.textContent).toContain('Hier');

    // Switch mode to periodAvg & aggregation to median -> updates uiState & baseline
    const modeSel = cmpBox.querySelector('[data-behavior-target="timer-compare-mode-select"]');
    modeSel.value = 'periodAvg';
    modeSel.dispatchEvent(new Event('change', { bubbles: true }));
    await flushAsync();

    const aggSel = root.querySelector('[data-behavior-target="timer-compare-agg-select"]');
    aggSel.value = 'median';
    aggSel.dispatchEvent(new Event('change', { bubbles: true }));
    await flushAsync();

    expect(state.uiState.timerCompareMode).toBe('periodAvg');
    expect(state.uiState.timerCompareAggregation).toBe('median');
    expect(root.querySelector('[data-timer-auto-comparison="true"]')?.textContent).toContain('Médiane');

    // Attach reference entry to running timer via inline picker drawer on timer card
    const toggleAttachBtn = root.querySelector('[data-behavior-target="timer-quick-attach-toggle"]');
    expect(toggleAttachBtn).toBeTruthy();
    toggleAttachBtn.click();
    await flushAsync();

    const refDrawer = root.querySelector('.timer-quick-attach-drawer');
    expect(refDrawer).toBeTruthy();

    const phaseSel = refDrawer.querySelector('[data-behavior-target="reference-link-phase-select"]');
    const entrySel = refDrawer.querySelector('[data-behavior-target="reference-link-entry-select"]');
    phaseSel.value = 'avant';
    entrySel.value = 'ref-av';
    refDrawer.querySelector('[data-behavior-target="reference-link-add"]').click();
    await flushAsync();

    expect(state.activeTimer.referenceLinks).toHaveLength(1);
    const refCmpList = root.querySelector('[data-reference-comparison-list="true"]');
    expect(refCmpList).toBeTruthy();
    expect(refCmpList.textContent).toContain('Prépa');

    // Toggle "Marquer comme temps de référence" on an entry in #entries
    root.querySelector('#nav-entries').click();
    await flushAsync();
    root.querySelector('[data-entry-id="y-dev"] [data-behavior-target="entry-attach-meta"]').click();
    await flushAsync();

    const markCb = root.querySelector('[data-entry-quick-attach="y-dev"] [data-behavior-target="entry-mark-reference"]');
    expect(markCb).toBeTruthy();
    markCb.checked = true;
    markCb.dispatchEvent(new Event('change', { bubbles: true }));
    await flushAsync();

    expect(state.entries.find(e => e.id === 'y-dev')?.isReference).toBe(true);

    ui.destroy();
  });
});

describe('4. Tags & Milestones views, Dashboard widgets & Strict layout regression guards', () => {
  it('renders #tags statistics filtered by Avant/Pendant/Après and renders w-tags + w-milestones dashboard widgets', async () => {
    const refDate = today();
    const { root, ui } = mountUI({
      tab: 'tags',
      tags: [{ id: 't1', label: 'Deep Work', color: '#3F7068' }],
      milestones: [{ id: 'm1', label: 'Relecture', color: '#8C6D3F' }],
      entries: [
        {
          id: 'e1',
          activity: 'Développement',
          categoryId: 'informatique',
          date: refDate,
          start: '09:00',
          end: '10:00',
          mins: 60,
          durationSecs: 3600,
          tags: [{ tagId: 't1', phase: 'pendant' }],
          milestones: [{ id: 'ma1', milestoneId: 'm1', phase: 'apres' }],
        },
      ],
      uiState: {
        dashboardConfig: {
          version: 1,
          globalPeriod: '7',
          globalCategoryFilter: 'all',
          globalActivityFilter: 'all',
          globalTagFilter: 'all',
          globalTagPhaseFilter: 'all',
          globalMilestoneFilter: 'all',
          globalMilestonePhaseFilter: 'all',
          globalTimeFilter: 'all',
          globalTimeToleranceMins: 30,
          widgets: [
            { id: 'w-tags', kind: DASHBOARD_WIDGET_KINDS.TAGS, title: 'Étiquettes (Avant / Pendant / Après)' },
            { id: 'w-milestones', kind: DASHBOARD_WIDGET_KINDS.MILESTONES, title: 'Jalons & Phases' },
          ],
        },
      },
    });
    await flushAsync();

    expect(root.querySelector('[data-tag-stat-id="t1"]')?.textContent).toContain('Deep Work');
    expect(root.querySelector('[data-milestone-stat-id="m1"]')?.textContent).toContain('Relecture');

    // Filter #tags view to "Avant" -> t1/m1 have 0 occurrences in Avant
    root.querySelector('[data-behavior-target="tags-phase-tab-avant"]').click();
    await flushAsync();
    expect(root.querySelector('[data-tag-stat-id="t1"]')?.textContent).toContain('0×');

    // Navigate to #dashboard and verify w-tags & w-milestones + layout constraints
    root.querySelector('#nav-dashboard').click();
    await flushAsync();

    expect(root.querySelector('[data-dashboard-widget-id="w-tags"]')?.textContent).toContain('Deep Work');
    expect(root.querySelector('[data-dashboard-widget-id="w-milestones"]')?.textContent).toContain('Relecture');

    // Layout guard: <h2 class="card-title"> MUST NOT be placed inside a flex header alongside controls/buttons
    const titles = [...root.querySelectorAll('h2.card-title')];
    expect(titles.length).toBeGreaterThan(0);
    for (const h2 of titles) {
      expect(h2.parentElement.classList.contains('card-header')).toBe(false);
      expect(h2.parentElement.classList.contains('dashboard-widget-header')).toBe(false);
    }

    ui.destroy();
  });

  it('shows "Contenu permanent" ONLY on #activities page and never in the manual entry form (#entry)', async () => {
    const { root, ui } = mountUI({ tab: 'entry' });
    await flushAsync();

    // On #entry: must NOT contain "Contenu permanent"
    expect(root.querySelector('.entry-form')?.textContent).not.toContain('Contenu permanent');

    // Navigate to #activities and open activity modal -> MUST contain "Contenu permanent"
    root.querySelector('#nav-activities').click();
    await flushAsync();
    root.querySelector('[data-behavior-target="activity-add-open"]').click();
    await flushAsync();

    const modalForm = root.querySelector('form[data-behavior-form="activity-form"]');
    expect(modalForm).toBeTruthy();
    expect(modalForm.textContent).toContain('Contenu permanent');

    ui.destroy();
  });
});
