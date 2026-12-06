import { describe, it, expect, beforeEach, vi } from 'vitest';
import { collectParallelActivityCandidates, splitTimeEntryState } from '../src/state/entry-actions.js';
import {
  collectAllActivitiesDirectory,
  filterActivitiesDirectory,
} from '../src/state/activity-actions.js';
import { createTimeEntry, isTimeEntry } from '../src/core/time-entry.js';
import { DEFAULT_CATEGORIES, normalizeEntries } from '../src/core/model.js';
import { isTimeEntry as isValidatedTimeEntry } from '../src/core/validation.js';
import {
  mergeSyncPayloads,
  serializeSyncPayload,
  parseSyncPayload,
} from '../src/core/sync/crdt-merge.js';
import { buildExportCsv } from '../src/core/import-export.js';
import { clearAllData } from '../src/core/storage.js';
import { createAppState } from '../src/app-state.js';
import { createUI } from '../src/ui.js';
import { DEVICE_TYPES, WIDGET_PAGES, getNavigationProfile } from '../src/core/device-navigation.js';
import { today } from '../src/core/time.js';

describe('Manual parallel activity domain helpers & serialization', () => {
  it('collectParallelActivityCandidates prioritizes overlapping manual/timer sessions and includes active timers and known activities', () => {
    const entries = [
      { id: 'e-1', activity: 'Réunion équipe', categoryId: 'travail', date: '2026-12-01', start: '09:00', end: '10:30', mins: 90 },
      { id: 'e-2', activity: 'Veille techno', categoryId: 'etude', date: '2026-12-01', start: '09:45', end: '10:15', mins: 30 },
      { id: 'e-3', activity: 'Déjeuner', categoryId: 'autre', date: '2026-12-01', start: '12:00', end: '13:00', mins: 60 },
      {
        id: 'obs-1',
        activity: 'chrome.exe',
        categoryId: 'travail',
        date: '2026-12-01',
        start: '09:30',
        end: '10:00',
        mins: 30,
        entryKind: 'app_observation',
        origin: 'windows_app_tracker',
      },
    ];
    const activities = [
      { id: 'a-1', label: 'Podcast', categoryId: 'loisirs' },
    ];

    const res = collectParallelActivityCandidates({
      entries,
      activities,
      activeTimer: { activity: 'Sprint Dev', categoryId: 'travail', startTime: '10:00' },
      pausedTimers: [{ id: 'p-1', activity: 'Documentation', categoryId: 'travail', startTime: '08:30' }],
      activeAsyncTimers: [{ id: 'as-1', activity: 'Lessive', categoryId: 'autre', startTime: '09:50' }],
      date: '2026-12-01',
      start: '09:30',
      endDate: '2026-12-01',
      end: '10:30',
      excludeEntryId: 'e-self',
    });

    expect(res.overlappingSessions.map(s => s.entryId)).toEqual(['e-1', 'e-2']);
    expect(res.overlappingSessions[0].overlapMins).toBe(60);
    expect(res.overlappingSessions[1].overlapMins).toBe(30);
    expect(res.runningTimers.map(t => `${t.kind}:${t.label}`)).toEqual([
      'active:Sprint Dev',
      'paused:Documentation',
      'async:Lessive',
    ]);
    expect(res.knownActivities.map(a => a.label)).toEqual([
      'Déjeuner',
      'Podcast',
      'Réunion équipe',
      'Veille techno',
    ]);
  });

  it('preserves parallelWith and parallelEntryId across TimeEntry, normalizeEntries, validation, CRDT merge, splitTimeEntryState, and CSV export', () => {
    const entry = createTimeEntry({
      id: 'e-par-1',
      activity: 'Écoute Podcast',
      categoryId: 'loisirs',
      date: '2026-12-01',
      start: '08:00',
      end: '08:40',
      isAsync: true,
      parallelWith: 'Trajet vélo',
      parallelEntryId: 'e-bike-1',
    });

    expect(isTimeEntry(entry)).toBe(true);
    expect(isValidatedTimeEntry(entry)).toBe(true);
    expect(entry.isAsync).toBe(true);
    expect(entry.parallelWith).toBe('Trajet vélo');
    expect(entry.parallelEntryId).toBe('e-bike-1');

    // Standard non-parallel entry omits parallelWith / parallelEntryId even if passed
    const plain = createTimeEntry({
      id: 'e-plain',
      activity: 'Marche',
      date: '2026-12-01',
      start: '12:00',
      end: '12:30',
      isAsync: false,
      parallelWith: 'Dev',
      parallelEntryId: 'e-1',
    });
    expect(Boolean(plain.isAsync)).toBe(false);
    expect(plain.parallelWith).toBeUndefined();
    expect(plain.parallelEntryId).toBeUndefined();

    const normalized = normalizeEntries([entry], DEFAULT_CATEGORIES);
    expect(normalized[0].parallelWith).toBe('Trajet vélo');
    expect(normalized[0].parallelEntryId).toBe('e-bike-1');

    const split = splitTimeEntryState(
      { entries: [entry], activities: [], activeTimer: null },
      { entryId: 'e-par-1', splitTime: '08:20', secondActivity: 'Notes Podcast' }
    );
    expect(split.entries[0].isAsync).toBe(true);
    expect(split.entries[0].parallelWith).toBe('Trajet vélo');
    expect(split.entries[1].parallelWith).toBe('Trajet vélo');

    const serializedRemote = serializeSyncPayload({
      entries: [entry],
      activities: [],
      categories: DEFAULT_CATEGORIES,
    });
    const parsedRemote = parseSyncPayload(serializedRemote);
    const localPayload = parseSyncPayload(serializeSyncPayload({
      entries: [],
      activities: [],
      categories: DEFAULT_CATEGORIES,
    }));
    const merged = mergeSyncPayloads(localPayload, parsedRemote);
    expect(merged.entries[0].parallelWith).toBe('Trajet vélo');
    expect(merged.entries[0].parallelEntryId).toBe('e-bike-1');

    const csv = buildExportCsv({ entries: [entry], categories: DEFAULT_CATEGORIES });
    expect(csv).toContain('Oui (Trajet vélo)');
  });
});

describe('All-activities directory & filters pure helpers', () => {
  it('merges saved activities and historical entry-only activities and filters by category subtree, parallel mode, start/end content, origin, query, and sort', () => {
    const categories = [
      { id: 'travail', label: 'Travail', color: '#4A5A75', parentId: null },
      { id: 'travail-dev', label: 'Développement', color: '#586A89', parentId: 'travail' },
      { id: 'spirituel', label: 'Spirituel', color: '#5C7A5E', parentId: null },
    ];
    const activities = [
      {
        id: 'act-doha',
        label: 'Doha',
        categoryId: 'spirituel',
        content: 'Deux rakat calmes',
        startContent: 'Doua ouverture matin',
        endContent: 'Doua clôture apaisante',
        useCount: 3,
      },
      {
        id: 'act-code',
        label: 'Code Frontend',
        categoryId: 'travail-dev',
        useCount: 2,
      },
    ];
    const entries = [
      { id: 'e1', activity: 'Doha', categoryId: 'spirituel', date: '2026-12-01', start: '09:00', end: '09:15', mins: 15 },
      { id: 'e2', activity: 'Code Frontend', categoryId: 'travail-dev', date: '2026-12-02', start: '10:00', end: '12:00', mins: 120 },
      {
        id: 'e3',
        activity: 'Podcast historique',
        categoryId: 'travail',
        date: '2026-12-03',
        start: '13:00',
        end: '13:45',
        mins: 45,
        isAsync: true,
        parallelWith: 'Code Frontend',
        endContent: 'Noter idée clé',
      },
      {
        id: 'e4',
        activity: 'Course libre',
        categoryId: null,
        date: '2026-11-30',
        start: '18:00',
        end: '18:30',
        mins: 30,
      },
    ];

    const directory = collectAllActivitiesDirectory({ activities, entries, categories });
    expect(directory).toHaveLength(4);

    // Filter by parent category 'travail' includes subcategory 'travail-dev' + direct 'travail'
    const workItems = filterActivitiesDirectory(directory, {
      categoryFilter: 'travail',
      categories,
    });
    expect(workItems.map(i => i.label).sort()).toEqual(['Code Frontend', 'Podcast historique']);

    // Filter uncategorized
    const uncat = filterActivitiesDirectory(directory, { categoryFilter: '__uncategorized__', categories });
    expect(uncat.map(i => i.label)).toEqual(['Course libre']);

    // Filter parallel mode (picks up entry-level isAsync even for historical activities)
    const parallelOnly = filterActivitiesDirectory(directory, { modeFilter: 'parallel', categories });
    expect(parallelOnly.map(i => i.label)).toEqual(['Podcast historique']);

    // Filter by start/end content + query matching endContent
    const startEndMatches = filterActivitiesDirectory(directory, {
      contentFilter: 'with-start-end',
      query: 'apaisante',
      categories,
    });
    expect(startEndMatches.map(i => i.label)).toEqual(['Doha']);

    // Filter by origin 'history'
    const historyOnly = filterActivitiesDirectory(directory, { originFilter: 'history', categories });
    expect(historyOnly.map(i => i.label).sort()).toEqual(['Course libre', 'Podcast historique']);

    // Sort by duration descending
    const byDuration = filterActivitiesDirectory(directory, { sortBy: 'duration', categories });
    expect(byDuration.map(i => i.label)).toEqual([
      'Code Frontend',
      'Podcast historique',
      'Course libre',
      'Doha',
    ]);
  });
});

describe('UI integration: manual parallel entry, start/end texts in all lists, filterable activities page & dedicated app-usage page', () => {
  beforeEach(async () => {
    await clearAllData();
    document.body.innerHTML = '';
    window.localStorage.setItem('time-analytics-consent', 'false');
    window.location.hash = '#entry';
  });

  it('allows setting parallel mode & parallelized activity in Saisie manuelle and editing/clearing it', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    const app = await createAppState();
    const todayStr = today();
    app.state.entries = [
      {
        id: 'base-work-1',
        activity: 'Revue Architecture',
        categoryId: 'travail',
        date: todayStr,
        start: '09:00',
        end: '10:30',
        mins: 90,
      },
    ];
    app.state.activities = [
      { id: 'act-podcast', label: 'Podcast Veille', categoryId: 'etude', useCount: 1 },
    ];

    const ui = createUI({
      root,
      state: app.state,
      stateManager: app.stateManager,
      persist: app.persist,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    const form = root.querySelector('[data-behavior-form="entry-form"]');
    const actInput = form.querySelector('[data-behavior-field="activity"]');
    const dateInput = form.querySelector('[data-behavior-field="date"]');
    const startInput = form.querySelector('[data-behavior-field="start"]');
    const endInput = form.querySelector('[data-behavior-field="end"]');
    const parallelCb = form.querySelector('[data-behavior-field="entry-is-async"]');
    const parallelSelect = form.querySelector('[data-behavior-field="entry-parallel-with"]');

    expect(parallelSelect).toBeTruthy();
    expect(parallelSelect.dataset.categorySelector).toBe('false');
    expect(parallelSelect.style.display).not.toBe('none');
    expect(form.querySelector('[data-manual-parallel-details]').hidden).toBe(true);

    // Fill manual entry overlapping base-work-1
    actInput.value = 'Café Lecture';
    actInput.dispatchEvent(new Event('input', { bubbles: true }));
    dateInput.value = todayStr;
    dateInput.dispatchEvent(new Event('input', { bubbles: true }));
    startInput.value = '09:15';
    startInput.dispatchEvent(new Event('input', { bubbles: true }));
    endInput.value = '09:45';
    endInput.dispatchEvent(new Event('input', { bubbles: true }));

    // Enable parallel checkbox -> reveals selector containing overlapping session "Revue Architecture"
    parallelCb.checked = true;
    parallelCb.dispatchEvent(new Event('change', { bubbles: true }));
    expect(form.querySelector('[data-manual-parallel-details]').hidden).toBe(false);

    const optSession = [...parallelSelect.options].find(o => o.value === 'entry:base-work-1');
    expect(optSession).toBeTruthy();
    expect(optSession.textContent).toContain('Revue Architecture');
    parallelSelect.value = 'entry:base-work-1';
    parallelSelect.dispatchEvent(new Event('change', { bubbles: true }));
    expect(form.querySelector('[data-manual-parallel-hint]').textContent).toContain('Revue Architecture');

    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    let savedEntry;
    await vi.waitFor(() => {
      savedEntry = app.state.entries.find(e => e.activity === 'Café Lecture');
      expect(savedEntry).toBeTruthy();
      expect(savedEntry.isAsync).toBe(true);
      expect(savedEntry.parallelWith).toBe('Revue Architecture');
      expect(savedEntry.parallelEntryId).toBe('base-work-1');
    });

    // Today summary shows parallel partner in both grouped & timeline views once expanded
    root.querySelector('[data-behavior-target="today-summary-toggle"]').click();
    await vi.waitFor(() => {
      const todayCard = root.querySelector('[data-today-summary-card]');
      expect(todayCard.textContent).toContain('En parallèle (Revue Architecture)');
    });

    // Entries page shows "En parallèle (avec « Revue Architecture »)"
    root.querySelector('#nav-entries').click();
    await vi.waitFor(() => {
      expect(root.textContent).toContain('En parallèle (avec « Revue Architecture »)');
    });

    // Edit the entry, switch to custom parallelWith, verify saved, then toggle off parallel
    const editBtn = root.querySelector(`[data-behavior-target="entry-edit"]`);
    expect(editBtn).toBeTruthy();
    editBtn.click();

    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-form="entry-form"] [data-behavior-field="entry-is-async"]')).toBeTruthy();
    });
    const editForm = root.querySelector('[data-behavior-form="entry-form"]');
    expect(editForm.querySelector('[data-behavior-field="entry-is-async"]').checked).toBe(true);
    expect(editForm.querySelector('[data-behavior-field="entry-parallel-with"]').value).toBe('entry:base-work-1');

    const editParallelSelect = editForm.querySelector('[data-behavior-field="entry-parallel-with"]');
    editParallelSelect.value = '__custom__';
    editParallelSelect.dispatchEvent(new Event('change', { bubbles: true }));
    const customInput = editForm.querySelector('[data-behavior-field="entry-parallel-custom"]');
    expect(customInput.closest('[data-manual-parallel-details]')).toBeTruthy();
    customInput.value = 'Marche rapide';
    editForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await vi.waitFor(() => {
      const updated = app.state.entries.find(e => e.id === savedEntry.id);
      expect(updated.isAsync).toBe(true);
      expect(updated.parallelWith).toBe('Marche rapide');
      expect(updated.parallelEntryId).toBeUndefined();
    });

    await app.persist();
    ui.destroy();
    root.remove();
  });

  it('displays startContent and endContent in all activity lists and filters both saved & historical activities in #activities', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    const app = await createAppState();
    const todayStr = today();
    app.state.activities = [
      {
        id: 'act-doha',
        label: 'Prière Doha',
        categoryId: 'autre',
        content: 'Sourate Ad-Duha calme',
        startContent: 'Doua ouverture matin',
        endContent: 'Doua clôture matin',
        useCount: 2,
      },
      {
        id: 'act-code',
        label: 'Code API',
        categoryId: 'travail',
        useCount: 1,
      },
    ];
    app.state.entries = [
      {
        id: 'e-today-doha',
        activity: 'Prière Doha',
        categoryId: 'autre',
        date: todayStr,
        start: '08:00',
        end: '08:15',
        mins: 15,
      },
      {
        id: 'e-hist-only',
        activity: 'Lecture Audio',
        categoryId: 'etude',
        date: todayStr,
        start: '09:00',
        end: '09:40',
        mins: 40,
        isAsync: true,
        startContent: 'Mettre les écouteurs',
        endContent: 'Écrire une synthèse audio',
      },
    ];

    const ui = createUI({
      root,
      state: app.state,
      stateManager: app.stateManager,
      persist: app.persist,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    // 1. Expand TodaySummaryCard -> permanent content shown, startContent & endContent hidden in lists
    root.querySelector('[data-behavior-target="today-summary-toggle"]').click();
    await vi.waitFor(() => {
      const groupedCard = root.querySelector('[data-today-summary-list="grouped"]');
      expect(groupedCard).toBeTruthy();
      expect(groupedCard.textContent).toContain('Sourate Ad-Duha calme');
      expect(groupedCard.textContent).not.toContain('Doua ouverture matin');
      expect(groupedCard.textContent).not.toContain('Doua clôture matin');
      expect(groupedCard.textContent).not.toContain('Mettre les écouteurs');
      expect(groupedCard.textContent).not.toContain('Écrire une synthèse audio');
    });

    root.querySelector('[data-behavior-target="today-view-timeline"]').click();
    await vi.waitFor(() => {
      const timelineCard = root.querySelector('[data-today-summary-list="timeline"]');
      expect(timelineCard.textContent).toContain('Sourate Ad-Duha calme');
      expect(timelineCard.textContent).not.toContain('Doua ouverture matin');
      expect(timelineCard.textContent).not.toContain('Doua clôture matin');
    });

    // 2. Activity search card displays permanent content, not start/end texts
    const searchInput = root.querySelector('[data-behavior-target="activity-chrono-search"]');
    searchInput.value = 'doha';
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    expect(root.querySelector('[data-activity-chrono-search="true"]').textContent).toContain('Sourate Ad-Duha calme');
    expect(root.querySelector('[data-activity-chrono-search="true"]').textContent).not.toContain('Doua ouverture matin');
    expect(root.querySelector('[data-activity-chrono-search="true"]').textContent).not.toContain('Doua clôture matin');

    // Launch chrono for Prière Doha -> startContent shown on launched timerCard, endContent shown on stop
    root.querySelector('[data-behavior-target="search-launch-chrono"]').click();
    await vi.waitFor(() => {
      expect(app.state.activeTimer?.activity).toBe('Prière Doha');
      expect(root.querySelector('[data-timer-content-kind="start"]')?.textContent).toContain('Doua ouverture matin');
      expect(root.querySelector('[data-timer-content-kind="always"]')?.textContent).toContain('Sourate Ad-Duha calme');
    });

    root.querySelector('[data-behavior-target="timer-stop"]').click();
    await vi.waitFor(() => {
      expect(app.state.activeTimer).toBeNull();
      expect(root.querySelector('[data-timer-end-prompt]')?.textContent).toContain('Doua clôture matin');
    });

    // 3. Entries page displays permanent content and hides start/end texts in list rows
    root.querySelector('#nav-entries').click();
    await vi.waitFor(() => {
      expect(root.textContent).toContain('Sourate Ad-Duha calme');
      expect(root.textContent).not.toContain('Doua ouverture matin');
      expect(root.textContent).not.toContain('Doua clôture matin');
      expect(root.textContent).not.toContain('Écrire une synthèse audio');
    });

    // 4. Open All-Activities page via Today Summary "Activités →" shortcut
    root.querySelector('#nav-entry').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="today-open-activities"]')).toBeTruthy();
    });
    root.querySelector('[data-behavior-target="today-open-activities"]').click();

    await vi.waitFor(() => {
      expect(app.state.tab).toBe('activities');
      expect(root.querySelector('[data-activities-filters]')).toBeTruthy();
      expect(root.querySelector('[data-activities-history-section]')).toBeTruthy();
      expect(root.textContent).toContain('Lecture Audio');
      expect(root.textContent).toContain('Prière Doha');
      expect(root.textContent).not.toContain('Doua ouverture matin');
      expect(root.textContent).not.toContain('Doua clôture matin');
    });

    // All filter selects stay un-hijacked by category-selector
    for (const selTarget of [
      'activities-category-filter',
      'activities-mode-filter',
      'activities-content-filter',
      'activities-origin-filter',
      'activities-sort-select',
    ]) {
      const sel = root.querySelector(`[data-behavior-target="${selTarget}"]`);
      expect(sel).toBeTruthy();
      expect(sel.style.display).not.toBe('none');
    }

    // Apply mode filter: Parallel only -> hides non-parallel saved activities, keeps Lecture Audio
    const modeFilter = root.querySelector('[data-behavior-target="activities-mode-filter"]');
    modeFilter.value = 'parallel';
    modeFilter.dispatchEvent(new Event('change', { bubbles: true }));
    expect(root.textContent).toContain('Lecture Audio');
    expect(root.textContent).not.toContain('Code API');
    expect(root.querySelector('[data-activities-summary]').textContent).toContain('1 activité sur 3');

    // Reset filters
    root.querySelector('[data-behavior-target="activities-filter-reset"]').click();
    expect(root.textContent).toContain('Code API');
    expect(root.textContent).toContain('Lecture Audio');

    // Filter by start/end content + query matching endContent
    const contentFilter = root.querySelector('[data-behavior-target="activities-content-filter"]');
    contentFilter.value = 'with-start-end';
    contentFilter.dispatchEvent(new Event('change', { bubbles: true }));
    expect(root.textContent).toContain('Prière Doha');
    expect(root.textContent).toContain('Lecture Audio');
    expect(root.textContent).not.toContain('Code API');

    // Promote historical activity "Lecture Audio" into saved activities via "+ Enregistrer"
    const histRow = root.querySelector('[data-history-activity-key^="history::"]');
    expect(histRow).toBeTruthy();
    histRow.querySelector('[data-behavior-target="activity-save-from-history"]').click();

    await vi.waitFor(() => {
      expect(app.state.activities.some(a => a.label === 'Lecture Audio')).toBe(true);
    });

    ui.destroy();
    root.remove();
  });

  it('exposes Temps actif sur l’application in WIDGET_PAGES, desktop rail, and mobile #nav-pages hub while isolating it from #entry', async () => {
    expect(WIDGET_PAGES.some(p => p.id === 'app-usage')).toBe(true);

    const root = document.createElement('div');
    document.body.appendChild(root);
    const app = await createAppState();

    const ui = createUI({
      root,
      state: app.state,
      stateManager: app.stateManager,
      persist: app.persist,
      authClient: { isConfigured: () => false, signOut: async () => {} },
      deviceNavControllerFactory: () => ({
        getProfile: () => getNavigationProfile(DEVICE_TYPES.DESKTOP),
        refresh: vi.fn(),
        destroy: vi.fn(),
      }),
    });

    // Absent from #entry
    expect(root.querySelector('[data-app-usage-card]')).toBeNull();
    // Present in desktop rail
    const railBtn = root.querySelector('#nav-app-usage');
    expect(railBtn).toBeTruthy();
    railBtn.click();

    await vi.waitFor(() => {
      expect(app.state.tab).toBe('app-usage');
      expect(root.querySelector('[data-subpage-header="app-usage"]')).toBeTruthy();
      expect(root.querySelector('[data-app-usage-card]')).toBeTruthy();
    });

    ui.destroy();
    root.remove();
  });
});
