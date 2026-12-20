import { describe, it, expect, beforeEach, vi } from 'vitest';
import { normalizeSavedActivity } from '../src/core/saved-activities.js';
import { createTimeEntry, isTimeEntry } from '../src/core/time-entry.js';
import { createActiveTimer, timerToEntry } from '../src/core/timer.js';
import { appReducer, ACTION_TYPES } from '../src/core/state-manager.js';
import { DEFAULT_CATEGORIES } from '../src/core/model.js';
import { updateActivityAndEntries, upsertActivityContent, ensureSavedActivity } from '../src/state/activity-actions.js';
import { searchLaunchableActivities } from '../src/core/shortcuts-by-category.js';
import { clearAllData } from '../src/core/storage.js';
import { createAppState } from '../src/app-state.js';
import { createUI } from '../src/ui.js';

describe('activity content, startContent / endContent & searchLaunchableActivities', () => {
  it('preserves optional content, startContent and endContent across saved activities, timers, and entries', () => {
    const saved = normalizeSavedActivity({
      id: 'act-doha',
      label: 'Prière Doha',
      categoryId: 'autre',
      content: '  Sourate Ad-Duha + rappel  ',
      startContent: '  Doua à dire au début  ',
      endContent: '  Doua à dire à la fin  ',
    }, DEFAULT_CATEGORIES);
    expect(saved.content).toBe('Sourate Ad-Duha + rappel');
    expect(saved.startContent).toBe('Doua à dire au début');
    expect(saved.endContent).toBe('Doua à dire à la fin');

    const plainSaved = normalizeSavedActivity({ id: 'act-2', label: 'Marche', content: '   ', startContent: '   ' }, DEFAULT_CATEGORIES);
    expect(plainSaved.content).toBeUndefined();
    expect(plainSaved.startContent).toBeUndefined();

    const timer = createActiveTimer({
      activity: 'Prière Doha',
      categoryId: 'autre',
      date: '2026-11-26',
      startTime: '08:00',
      startTs: 1000,
      content: saved.content,
      startContent: saved.startContent,
      endContent: saved.endContent,
    });
    expect(timer.content).toBe('Sourate Ad-Duha + rappel');
    expect(timer.startContent).toBe('Doua à dire au début');
    expect(timer.endContent).toBe('Doua à dire à la fin');

    const entry = timerToEntry(timer, '08:20', '2026-11-26', 'e-doha');
    expect(isTimeEntry(entry)).toBe(true);
    expect(entry.content).toBe('Sourate Ad-Duha + rappel');
    expect(entry.startContent).toBe('Doua à dire au début');
    expect(entry.endContent).toBe('Doua à dire à la fin');

    const manual = createTimeEntry({
      activity: 'Lecture',
      date: '2026-11-26',
      start: '10:00',
      end: '10:30',
      content: ' Notes permanentes ',
      startContent: ' Intention ',
      endContent: ' Résumé ',
    });
    expect(manual.content).toBe('Notes permanentes');
    expect(manual.startContent).toBe('Intention');
    expect(manual.endContent).toBe('Résumé');
  });

  it('auto-resolves permanent and start/end content across START_TIMER, STOP_TIMER, RECONCILE_NATIVE_TIMER, and upsertActivityContent', () => {
    const initial = {
      entries: [],
      categories: [...DEFAULT_CATEGORIES],
      activities: [
        {
          id: 'act-1',
          label: 'Doha',
          categoryId: 'autre',
          useCount: 1,
          content: 'Checklist permanente Doha',
          startContent: 'Dire Bismillah',
          endContent: 'Dire Alhamdulillah',
        },
      ],
      activeTimer: null,
    };

    const started = appReducer(initial, {
      type: ACTION_TYPES.START_TIMER,
      payload: {
        activity: 'Doha',
        categoryId: 'autre',
        date: '2026-11-26',
        startTime: '09:00',
        startTs: Date.now() - 10 * 60000,
      },
    });
    expect(started.activeTimer.content).toBe('Checklist permanente Doha');
    expect(started.activeTimer.startContent).toBe('Dire Bismillah');
    expect(started.activeTimer.endContent).toBe('Dire Alhamdulillah');

    const edited = updateActivityAndEntries(started, {
      activityId: 'act-1',
      oldLabel: 'Doha',
      oldCategoryId: 'autre',
      newLabel: 'Doha Matin',
      newCategoryId: 'autre',
      content: 'Nouvelle checklist permanente',
      startContent: 'Nouvelle doua début',
      endContent: 'Nouvelle doua fin',
    });
    expect(edited.activities[0].content).toBe('Nouvelle checklist permanente');
    expect(edited.activities[0].startContent).toBe('Nouvelle doua début');
    expect(edited.activeTimer.activity).toBe('Doha Matin');
    expect(edited.activeTimer.content).toBe('Nouvelle checklist permanente');
    expect(edited.activeTimer.startContent).toBe('Nouvelle doua début');
    expect(edited.activeTimer.endContent).toBe('Nouvelle doua fin');

    const stopped = appReducer(edited, {
      type: ACTION_TYPES.STOP_TIMER,
      payload: { end: '09:10' },
    });
    expect(stopped.entries[0].content).toBe('Nouvelle checklist permanente');
    expect(stopped.entries[0].startContent).toBe('Nouvelle doua début');
    expect(stopped.entries[0].endContent).toBe('Nouvelle doua fin');

    const reconciled = appReducer(stopped, {
      type: ACTION_TYPES.RECONCILE_NATIVE_TIMER,
      payload: {
        activeTimer: {
          activity: 'Doha Matin',
          categoryId: 'autre',
          date: '2026-11-26',
          startTime: '10:00',
          startTs: Date.now(),
        },
      },
    });
    expect(reconciled.activeTimer.content).toBe('Nouvelle checklist permanente');
    expect(reconciled.activeTimer.startContent).toBe('Nouvelle doua début');
    expect(reconciled.activeTimer.endContent).toBe('Nouvelle doua fin');

    // upsertActivityContent creates saved activity when missing and syncs activeTimer
    const freshSlice = {
      activities: [],
      entries: [],
      activeTimer: createActiveTimer({
        activity: 'Méditation',
        categoryId: 'autre',
        date: '2026-11-26',
        startTime: '11:00',
        startTs: Date.now(),
      }),
    };
    const upserted = upsertActivityContent(freshSlice, {
      label: 'Méditation',
      categoryId: 'autre',
      content: 'Respiration 4-7-8',
    });
    expect(upserted.activities).toHaveLength(1);
    expect(upserted.activities[0].content).toBe('Respiration 4-7-8');
    expect(upserted.activeTimer.content).toBe('Respiration 4-7-8');
  });

  it('searches activities accent-insensitively by name, category path, or permanent/start/end content', () => {
    const categories = [
      { id: 'spirituel', label: 'Spirituel', color: '#5C7A5E', parentId: null },
      { id: 'travail', label: 'Travail', color: '#4A5A75', parentId: null },
    ];
    const activities = [
      {
        id: 'a1',
        label: 'Prière Doha',
        categoryId: 'spirituel',
        content: 'Réciter deux rakat sereinement',
        startContent: 'Doua ouverture à réciter',
        endContent: 'Doua clôture',
      },
      {
        id: 'a2',
        label: 'Revue Code',
        categoryId: 'travail',
      },
    ];
    const entries = [
      { id: 'e1', activity: 'Revue Code', categoryId: 'travail', date: '2026-11-25', start: '10:00', end: '10:30', mins: 30 },
    ];

    const byName = searchLaunchableActivities({ query: 'priere', entries, activities, categories });
    expect(byName).toHaveLength(1);
    expect(byName[0].name).toBe('Prière Doha');
    expect(byName[0].content).toBe('Réciter deux rakat sereinement');
    expect(byName[0].startContent).toBe('Doua ouverture à réciter');

    const byAlwaysContent = searchLaunchableActivities({ query: 'sereinement', entries, activities, categories });
    expect(byAlwaysContent).toHaveLength(1);
    expect(byAlwaysContent[0].name).toBe('Prière Doha');

    const byContent = searchLaunchableActivities({ query: 'cloture', entries, activities, categories });
    expect(byContent).toHaveLength(1);
    expect(byContent[0].name).toBe('Prière Doha');

    const byCategory = searchLaunchableActivities({ query: 'travail', entries, activities, categories });
    expect(byCategory.some(r => r.name === 'Revue Code')).toBe(true);
  });

  it('identifies saved sub-activities and their parent in chrono search results', () => {
    const categories = [{ id: 'work', label: 'Travail' }];
    const activities = [
      { id: 'parent-work', label: 'Projet', categoryId: 'work' },
      { id: 'child-work', label: 'Rédiger le rapport', categoryId: 'work', parentId: 'parent-work' },
    ];

    const results = searchLaunchableActivities({
      query: 'rapport',
      activities,
      categories,
    });

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      activityId: 'child-work',
      parentId: 'parent-work',
      parentName: 'Projet',
    });
  });

});

describe('UI activity content, permanent content & launch-from-search workflow', () => {
  beforeEach(async () => {
    await clearAllData();
    window.localStorage.setItem('time-analytics-consent', 'false');
    window.location.hash = '';
  });

  it('creates an activity with start/end content, launches chrono from search, and shows start/end prompts', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    const app = await createAppState();
    const ui = createUI({
      root,
      ...app,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    // 1. Navigate to Activities page and create a saved activity with startContent and endContent
    root.querySelector('#nav-activities')?.click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="activity-add-open"]')).toBeTruthy();
    });
    root.querySelector('[data-behavior-target="activity-add-open"]').click();

    const modalForm = root.querySelector('[data-behavior-form="activity-form"]');
    modalForm.querySelector('[data-behavior-field="label"]').value = 'Doha';
    modalForm.querySelector('[data-behavior-field="start-content"]').value = 'Doua de début : Bismillah';
    modalForm.querySelector('[data-behavior-field="end-content"]').value = 'Doua de fin : Alhamdulillah';
    modalForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await vi.waitFor(() => {
      const savedDoha = app.state.activities.find(a => a.label === 'Doha');
      expect(savedDoha).toBeTruthy();
      expect(savedDoha.startContent).toBe('Doua de début : Bismillah');
      expect(savedDoha.endContent).toBe('Doua de fin : Alhamdulillah');
    });

    // 2. Return to Entry page, search "Doha", and launch chronometer directly from search result
    root.querySelector('#nav-entry').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="activity-chrono-search"]')).toBeTruthy();
    });
    const searchInput = root.querySelector('[data-behavior-target="activity-chrono-search"]');
    searchInput.value = 'doha';
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));

    const launchBtn = root.querySelector('[data-behavior-target="search-launch-chrono"]');
    expect(launchBtn).toBeTruthy();
    launchBtn.click();

    // 3. Running timer displays start & end content blocks
    await vi.waitFor(() => {
      expect(app.state.activeTimer).toBeTruthy();
      expect(app.state.activeTimer.activity).toBe('Doha');
      expect(root.querySelector('[data-timer-content-kind="start"]')).toBeTruthy();
    });
    expect(root.querySelector('[data-timer-content-kind="start"]').textContent).toContain('Doua de début : Bismillah');
    expect(root.querySelector('[data-timer-content-kind="end"]').textContent).toContain('Doua de fin : Alhamdulillah');

    // 4. Stop timer -> endContent prompt card is shown cleanly and entry preserves content
    root.querySelector('[data-behavior-target="timer-stop"]').click();
    await vi.waitFor(() => {
      expect(app.state.activeTimer).toBeNull();
      expect(root.querySelector('[data-timer-end-prompt="true"]')).toBeTruthy();
    });

    expect(root.querySelector('[data-timer-end-prompt="true"]').textContent).toContain('Doua de fin : Alhamdulillah');
    expect(app.state.entries[0].startContent).toBe('Doua de début : Bismillah');
    expect(app.state.entries[0].endContent).toBe('Doua de fin : Alhamdulillah');

    // Dismissing end prompt hides it
    root.querySelector('[data-behavior-target="timer-end-prompt-dismiss"]').click();
    expect(root.querySelector('[data-timer-end-prompt="true"]')).toBeNull();

    ui.destroy();
    root.remove();
  });

  it('defines permanent content only from the Activities page and displays it automatically on current and future chronos', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    const app = await createAppState();
    const ui = createUI({
      root,
      ...app,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    // Start a plain chronometer for "Lecture Coran" from Lancer un chrono par recherche
    const search0 = root.querySelector('[data-behavior-target="activity-chrono-search"]');
    search0.value = 'Lecture Coran';
    search0.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector('[data-behavior-target="search-launch-chrono-new"]').click();

    await vi.waitFor(() => {
      expect(app.state.activeTimer?.activity).toBe('Lecture Coran');
    });
    // Running chronometer card must NOT expose defining permanent content outside Activities page
    expect(root.querySelector('[data-behavior-target="timer-edit-content"]')).toBeNull();
    expect(root.querySelector('[data-timer-content-kind="always"]')).toBeNull();

    // Navigate to Activities page and define permanent content on "Lecture Coran"
    root.querySelector('#nav-activities').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="activity-edit"]')).toBeTruthy();
    });
    const editBtn = [...root.querySelectorAll('.activity-tree-row')]
      .find(row => row.textContent.includes('Lecture Coran'))
      ?.querySelector('[data-behavior-target="activity-edit"]');
    expect(editBtn).toBeTruthy();
    editBtn.click();

    const modalForm = root.querySelector('[data-behavior-form="activity-form"]');
    expect(modalForm).toBeTruthy();
    const alwaysField = modalForm.querySelector('[data-behavior-field="always-content"]');
    expect(alwaysField).toBeTruthy();
    alwaysField.value = 'Lire 2 pages avec tajwid';
    modalForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await vi.waitFor(() => {
      expect(app.state.activities.some(a => a.label === 'Lecture Coran' && a.content === 'Lire 2 pages avec tajwid')).toBe(true);
    });

    // Return to Chrono/Entry page -> current running chronometer immediately displays permanent content
    root.querySelector('#nav-entry').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-timer-content-kind="always"]')).toBeTruthy();
      expect(root.querySelector('[data-timer-content-kind="always"]').textContent).toContain('Lire 2 pages avec tajwid');
    });

    // Stop the first chronometer
    root.querySelector('[data-behavior-target="timer-stop"]').click();
    await vi.waitFor(() => {
      expect(app.state.activeTimer).toBeNull();
      expect(root.querySelector('.timer-active')).toBeNull();
    });

    // Launch a fresh chronometer for the same activity from Search
    const searchInput = root.querySelector('[data-behavior-target="activity-chrono-search"]');
    searchInput.value = 'lecture';
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector('[data-behavior-target="search-launch-chrono"]').click();

    await vi.waitFor(() => {
      expect(app.state.activeTimer?.activity).toBe('Lecture Coran');
      expect(root.querySelector('[data-timer-content-kind="always"]')?.textContent).toContain('Lire 2 pages avec tajwid');
    });

    // Stop again and launch via 1-click quick chip in search card -> permanent content is STILL shown automatically
    root.querySelector('[data-behavior-target="timer-stop"]').click();
    await vi.waitFor(() => {
      expect(app.state.activeTimer).toBeNull();
      expect(root.querySelector('.timer-active')).toBeNull();
      expect(root.querySelector('[data-behavior-target="search-quick-chip"]')).toBeTruthy();
    });

    const shortcutBtn = [...root.querySelectorAll('[data-behavior-target="search-quick-chip"]')]
      .find(btn => btn.dataset.activityName === 'Lecture Coran');
    expect(shortcutBtn).toBeTruthy();
    shortcutBtn.click();

    await vi.waitFor(() => {
      expect(app.state.activeTimer?.activity).toBe('Lecture Coran');
      expect(root.querySelector('[data-timer-content-kind="always"]')?.textContent).toContain('Lire 2 pages avec tajwid');
    });

    // Stop cleanly so no async persist stays in flight into the next test
    root.querySelector('[data-behavior-target="timer-stop"]').click();
    await vi.waitFor(() => {
      expect(app.state.activeTimer).toBeNull();
      expect(root.querySelector('.timer-active')).toBeNull();
    });

    ui.destroy();
    root.remove();
  });

  it('hides permanent content definition outside Activities page while displaying associated content hints and chronometer blocks', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    const app = await createAppState();
    const ui = createUI({
      root,
      ...app,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    // Entry form must NOT expose defining permanent content
    const entryForm = root.querySelector('[data-behavior-form="entry-form"]');
    expect(entryForm.querySelector('[data-behavior-field="always-content"]')).toBeNull();
    expect(entryForm.querySelector('[data-behavior-field="remember-activity-content"]')).toBeNull();
    expect(root.querySelector('[data-behavior-target="timer-edit-content"]')).toBeNull();

    // Categories page activity modal must NOT expose permanent content either
    root.querySelector('#nav-categories')?.click();
    await vi.waitFor(() => {
      expect(app.state.tab).toBe('categories');
    });

    // Navigate to Activities page and create "Révision" with permanent content
    root.querySelector('#nav-activities').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-target="activity-add-open"]')).toBeTruthy();
    });
    root.querySelector('[data-behavior-target="activity-add-open"]').click();
    const actForm = root.querySelector('[data-behavior-form="activity-form"]');
    actForm.querySelector('[data-behavior-field="label"]').value = 'Révision';
    actForm.querySelector('[data-behavior-field="always-content"]').value = 'Relire les fiches clés';
    actForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await vi.waitFor(() => {
      expect(app.state.activities.some(a => a.label === 'Révision' && a.content === 'Relire les fiches clés')).toBe(true);
    });

    // Return to Entry page: typing the activity name shows read-only associated content hint and launching shows permanent block
    root.querySelector('#nav-entry').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-behavior-form="entry-form"]')).toBeTruthy();
    });
    const nextForm = root.querySelector('[data-behavior-form="entry-form"]');
    const nextActInput = nextForm.querySelector('[data-behavior-field="activity"]');
    nextActInput.value = 'Révision';
    nextActInput.dispatchEvent(new Event('input', { bubbles: true }));

    const hint = nextForm.querySelector('[data-entry-associated-content="true"]');
    expect(hint.hidden).toBe(false);
    expect(hint.textContent).toContain('Relire les fiches clés');

    const searchInput = root.querySelector('[data-behavior-target="activity-chrono-search"]');
    searchInput.value = 'Révision';
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector('[data-behavior-target="search-launch-chrono"]').click();

    await vi.waitFor(() => {
      expect(app.state.activeTimer?.activity).toBe('Révision');
      expect(root.querySelector('[data-timer-content-kind="always"]')?.textContent).toContain('Relire les fiches clés');
    });

    root.querySelector('[data-behavior-target="timer-stop"]').click();
    await vi.waitFor(() => {
      expect(app.state.activeTimer).toBeNull();
      expect(root.querySelector('.timer-active')).toBeNull();
    });

    ui.destroy();
    root.remove();
  });

  it('ensureSavedActivity creates missing activity without requiring content and avoids duplicates', () => {
    const first = ensureSavedActivity(
      { activities: [], entries: [], activeTimer: null },
      { label: 'Yoga', categoryId: 'sport', durationMins: 40 }
    );
    expect(first.created).toBe(true);
    expect(first.activities).toHaveLength(1);
    expect(first.activities[0].label).toBe('Yoga');
    expect(first.activities[0].categoryId).toBe('sport');
    expect(first.activities[0].avgDurationMins).toBe(40);

    const second = ensureSavedActivity(
      { activities: first.activities, entries: [], activeTimer: null },
      { label: 'yoga', categoryId: 'sport', content: 'Tapis + respiration' }
    );
    expect(second.created).toBe(false);
    expect(second.activities).toHaveLength(1);
    expect(second.activities[0].content).toBe('Tapis + respiration');
  });

  it('auto-creates missing activities when starting chrono, submitting manual session, or clicking + Créer in Nouvelle session', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    const app = await createAppState();
    const ui = createUI({
      root,
      ...app,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    // 1. Launching a non-existing activity from search auto-creates it
    const searchInputNew = root.querySelector('[data-behavior-target="activity-chrono-search"]');
    searchInputNew.value = 'Méditation matin';
    searchInputNew.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector('[data-behavior-target="search-launch-chrono-new"]').click();

    await vi.waitFor(() => {
      expect(app.state.activeTimer?.activity).toBe('Méditation matin');
      expect(app.state.activities.some(a => a.label === 'Méditation matin')).toBe(true);
      expect(root.querySelector('[data-behavior-target="timer-stop"]')).toBeTruthy();
    });

    root.querySelector('[data-behavior-target="timer-stop"]').click();
    await vi.waitFor(() => {
      expect(app.state.activeTimer).toBeNull();
      expect(root.querySelector('.timer-active')).toBeNull();
    });

    // 2. Typing the now-existing activity in manual entry hides the new-activity notice
    const formAfterStop = root.querySelector('[data-behavior-form="entry-form"]');
    const inputAfterStop = formAfterStop.querySelector('[data-behavior-field="activity"]');
    inputAfterStop.value = 'Méditation matin';
    inputAfterStop.dispatchEvent(new Event('input', { bubbles: true }));
    expect(formAfterStop.querySelector('[data-entry-new-activity="true"]').hidden).toBe(true);

    // 3. Clicking + Créer in manual entry creates immediately without clearing form inputs
    const manualForm = root.querySelector('[data-behavior-form="entry-form"]');
    const manualAct = manualForm.querySelector('[data-behavior-field="activity"]');
    manualAct.value = 'Gainage';
    manualAct.dispatchEvent(new Event('input', { bubbles: true }));
    manualForm.querySelector('[data-behavior-field="start"]').value = '08:00';
    manualForm.querySelector('[data-behavior-field="end"]').value = '08:30';

    expect(manualForm.querySelector('[data-entry-new-activity="true"]').hidden).toBe(false);
    manualForm.querySelector('[data-behavior-target="entry-create-activity"]').click();

    await vi.waitFor(() => {
      expect(app.state.activities.some(a => a.label === 'Gainage')).toBe(true);
      expect(manualForm.querySelector('[data-entry-new-activity="true"]').hidden).toBe(true);
    });
    expect(manualForm.querySelector('[data-behavior-field="start"]').value).toBe('08:00');

    // 4. Submitting a manual session for a new activity auto-creates it (and respects unchecking opt-out)
    manualAct.value = 'Natation';
    manualAct.dispatchEvent(new Event('input', { bubbles: true }));
    manualForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await vi.waitFor(() => {
      expect(app.state.entries.some(e => e.activity === 'Natation')).toBe(true);
      expect(app.state.activities.some(a => a.label === 'Natation')).toBe(true);
      expect(root.textContent).toContain('Natation');
    });

    // 5. Unchecking create-missing-activity skips creating a saved activity for a one-off session
    const nextManualForm = root.querySelector('[data-behavior-form="entry-form"]');
    const nextAct = nextManualForm.querySelector('[data-behavior-field="activity"]');
    nextAct.value = 'Course ponctuelle';
    nextAct.dispatchEvent(new Event('input', { bubbles: true }));
    nextManualForm.querySelector('[data-behavior-field="create-missing-activity"]').checked = false;
    nextManualForm.querySelector('[data-behavior-field="start"]').value = '09:00';
    nextManualForm.querySelector('[data-behavior-field="end"]').value = '09:30';
    nextManualForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await vi.waitFor(() => {
      expect(app.state.entries.some(e => e.activity === 'Course ponctuelle')).toBe(true);
      expect(root.textContent).toContain('Course ponctuelle');
    });
    expect(app.state.activities.some(a => a.label === 'Course ponctuelle')).toBe(false);

    ui.destroy();
    root.remove();
  });

  it('unifies normal, pause-and-start, and parallel launches in Lancer un chrono par recherche without redundant cards', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    const app = await createAppState();
    const ui = createUI({
      root,
      ...app,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    // Redundant cards and entry-card timer toggles must be absent
    expect(root.querySelector('[data-async-timers-card="true"]')).toBeNull();
    expect(root.querySelector('[data-shortcuts-by-category="true"]')).toBeNull();
    expect(root.querySelector('[data-behavior-target="entry-mode-timer"]')).toBeNull();
    expect(root.querySelector('[data-behavior-target="entry-mode-manual"]')).toBeNull();
    expect(root.querySelector('[data-behavior-target="timer-start"]')).toBeNull();
    expect(root.querySelector('[data-behavior-target="entry-save"]')).toBeTruthy();

    const searchCard = root.querySelector('[data-activity-chrono-search="true"]');
    expect(searchCard).toBeTruthy();

    // 1. Select category "sport" and launch a new normal timer -> inherits "sport"
    const catSelect = searchCard.querySelector('[data-behavior-target="search-category-filter"]');
    catSelect.value = 'sport';
    catSelect.dispatchEvent(new Event('change', { bubbles: true }));

    const searchInput = searchCard.querySelector('[data-behavior-target="activity-chrono-search"]');
    searchInput.value = 'Natation libre';
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    searchInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

    await vi.waitFor(() => {
      expect(app.state.activeTimer?.activity).toBe('Natation libre');
      expect(app.state.activeTimer?.categoryId).toBe('sport');
      const pauseBtn = root.querySelector('[data-behavior-target="search-mode-pause"]');
      expect(pauseBtn?.disabled).toBe(false);
    });

    // 2. Switch to "⏸ Pause & lancer" and launch "Étude ciblée" via Enter -> pauses "Natation libre"
    const card2 = root.querySelector('[data-activity-chrono-search="true"]');
    card2.querySelector('[data-behavior-target="search-mode-pause"]').click();
    const cat2 = card2.querySelector('[data-behavior-target="search-category-filter"]');
    cat2.value = 'etude';
    cat2.dispatchEvent(new Event('change', { bubbles: true }));
    const input2 = card2.querySelector('[data-behavior-target="activity-chrono-search"]');
    input2.value = 'Étude ciblée';
    input2.dispatchEvent(new Event('input', { bubbles: true }));
    input2.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

    await vi.waitFor(() => {
      expect(app.state.activeTimer?.activity).toBe('Étude ciblée');
      expect(app.state.activeTimer?.categoryId).toBe('etude');
      expect(app.state.pausedTimers.map(t => t.activity)).toEqual(['Natation libre']);
      expect(root.querySelector('[data-paused-timers-section="true"]')).toBeTruthy();
    });

    // 3. Switch to "⏳ En parallèle", set 20m preset, launch "Cuisine" -> runs in parallel inside Chronomètre card
    const card3 = root.querySelector('[data-activity-chrono-search="true"]');
    card3.querySelector('[data-behavior-target="search-mode-parallel"]').click();
    const preset20 = [...card3.querySelectorAll('[data-behavior-target="search-async-preset"]')]
      .find(b => b.dataset.presetMins === '20');
    preset20.click();
    const input3 = card3.querySelector('[data-behavior-target="activity-chrono-search"]');
    input3.value = 'Cuisine';
    input3.dispatchEvent(new Event('input', { bubbles: true }));
    input3.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

    await vi.waitFor(() => {
      expect(app.state.activeTimer?.activity).toBe('Étude ciblée');
      expect(app.state.activeAsyncTimers).toHaveLength(1);
      expect(app.state.activeAsyncTimers[0].activity).toBe('Cuisine');
      expect(app.state.activeAsyncTimers[0].targetMins).toBe(20);
      expect(root.querySelector('[data-timer-async-section="true"] [data-async-timers-list]')).toBeTruthy();
    });

    ui.destroy();
    root.remove();
  });
});
