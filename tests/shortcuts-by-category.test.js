import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  collectCategoryShortcuts,
  filterShortcutGroups,
  searchLaunchableActivities,
  searchLaunchableTemplates,
  searchMatchingCategories,
  UNCATEGORIZED_SHORTCUT_KEY,
} from '../src/core/shortcuts-by-category.js';
import { createStateManager } from '../src/core/state-manager.js';
import { createUI } from '../src/ui.js';
import { DEFAULT_CATEGORIES } from '../src/core/model.js';

describe('shortcuts-by-category (pure functional module)', () => {
  const categories = [
    { id: 'travail', label: 'Travail', color: '#4A5A75', parentId: null },
    { id: 'dev', label: 'Développement', color: '#3F7068', parentId: 'travail' },
    { id: 'sport', label: 'Sport', color: '#5C7A5E', parentId: null },
    { id: 'loisirs', label: 'Loisirs', color: '#C98A3D', parentId: null },
  ];

  const activities = [
    { id: 'a1', label: 'Revue PR', categoryId: 'travail', useCount: 4 },
    { id: 'a2', label: 'Frontend', categoryId: 'dev', useCount: 6 },
    { id: 'a3', label: 'Yoga', categoryId: 'sport', useCount: 1 },
  ];

  const entries = [
    { id: 'e1', activity: 'Frontend', categoryId: 'dev', date: '2026-11-18', start: '09:00', end: '10:00', mins: 60 },
    { id: 'e2', activity: 'Frontend', categoryId: 'dev', date: '2026-11-17', start: '09:00', end: '10:00', mins: 60 },
    { id: 'e3', activity: 'Course', categoryId: 'sport', date: '2026-11-18', start: '18:00', end: '18:45', mins: 45 },
    { id: 'e4', activity: 'Course', categoryId: 'sport', date: '2026-11-17', start: '18:00', end: '18:45', mins: 45 },
    { id: 'e5', activity: 'Note rapide', categoryId: null, date: '2026-11-16', start: '20:00', end: '20:15', mins: 15 },
    { id: 'e6', activity: 'Archive supprimée', categoryId: 'deleted-cat', date: '2026-11-15', start: '12:00', end: '12:15', mins: 15 },
  ];

  it('returns empty structure when there are no entries or saved activities', () => {
    const res = collectCategoryShortcuts({ entries: [], activities: [], categories });
    expect(res).toEqual({ groups: [], totalShortcuts: 0, categoriesCount: 0 });
  });

  it('classifies unique shortcuts by exact category, sorts by score, and puts uncategorized last', () => {
    const { groups, totalShortcuts, categoriesCount } = collectCategoryShortcuts({
      entries,
      activities,
      categories,
    });

    expect(categoriesCount).toBe(4); // dev, sport, travail, uncategorized
    expect(totalShortcuts).toBe(6);

    // First group should be highest scoring categorized group (dev: Frontend 6×)
    expect(groups[0].categoryId).toBe('dev');
    expect(groups[0].pathLabel).toBe('Travail > Développement');
    expect(groups[0].shortcuts.map(s => s.name)).toEqual(['Frontend']);

    // Sport has Course (2×, recent) ranked before Yoga (1×)
    const sportGroup = groups.find(g => g.categoryId === 'sport');
    expect(sportGroup).toBeTruthy();
    expect(sportGroup.shortcuts.map(s => s.name)).toEqual(['Course', 'Yoga']);

    // Uncategorized (explicit null or deleted categoryId) placed last
    const lastGroup = groups.at(-1);
    expect(lastGroup.categoryId).toBeNull();
    expect(lastGroup.filterKey).toBe(UNCATEGORIZED_SHORTCUT_KEY);
    expect(lastGroup.shortcuts.map(s => s.name)).toContain('Note rapide');
    expect(lastGroup.shortcuts.map(s => s.name)).toContain('Archive supprimée');
  });

  it('merges activity shortcuts across case and accent variants and resolves the saved category', () => {
    const result = collectCategoryShortcuts({
      entries: [
        { id: 'accent-entry', activity: 'Ecriture', categoryId: null, date: '2026-12-10', start: '09:00', end: '09:30', mins: 30 },
      ],
      activities: [
        { id: 'saved-accent', label: 'ÉCRITURE', categoryId: 'travail', useCount: 1 },
      ],
      categories,
    });

    expect(result.totalShortcuts).toBe(1);
    expect(result.groups).toHaveLength(1);
    expect(result.groups[0].categoryId).toBe('travail');
    expect(result.groups[0].shortcuts).toHaveLength(1);
    expect(result.groups[0].shortcuts[0].name).toBe('Ecriture');
  });

  it('supports rolling subcategories up to root category when groupBy="root"', () => {
    const { groups } = collectCategoryShortcuts({
      entries,
      activities,
      categories,
      groupBy: 'root',
    });

    const travailGroup = groups.find(g => g.categoryId === 'travail');
    expect(travailGroup).toBeTruthy();
    expect(travailGroup.shortcuts.map(s => s.name)).toEqual(['Frontend', 'Revue PR']);
    expect(groups.some(g => g.categoryId === 'dev')).toBe(false);
  });

  it('filters shortcut groups cleanly and falls back to all if filter key does not exist', () => {
    const { groups } = collectCategoryShortcuts({ entries, activities, categories });
    expect(filterShortcutGroups(groups, 'all')).toHaveLength(groups.length);
    const onlySport = filterShortcutGroups(groups, 'sport');
    expect(onlySport).toHaveLength(1);
    expect(onlySport[0].categoryId).toBe('sport');

    expect(filterShortcutGroups(groups, 'nonexistent')).toHaveLength(groups.length);
  });

  it('caps per category and fairly across categories when exceeding maxTotal', () => {
    const manyActivities = [
      { id: '1', label: 'T1', categoryId: 'travail', useCount: 10 },
      { id: '2', label: 'T2', categoryId: 'travail', useCount: 9 },
      { id: '3', label: 'T3', categoryId: 'travail', useCount: 8 },
      { id: '4', label: 'S1', categoryId: 'sport', useCount: 7 },
      { id: '5', label: 'S2', categoryId: 'sport', useCount: 6 },
      { id: '6', label: 'L1', categoryId: 'loisirs', useCount: 5 },
    ];
    const res = collectCategoryShortcuts({
      entries: [],
      activities: manyActivities,
      categories,
      maxPerCategory: 2,
      maxTotal: 4,
    });
    expect(res.totalShortcuts).toBe(4);
    expect(res.groups).toHaveLength(3); // Every category kept at least 1 shortcut
  });
});

describe('Chrono search for templates and categories', () => {
  const categories = [
    { id: 'travel', label: 'Transport', color: '#8B93A1', parentId: null },
    { id: 'personal', label: 'Personnel', color: '#5C7A5E', parentId: null },
    { id: 'work', label: 'Travail', color: '#4A5A75', parentId: null },
  ];

  const templates = [
    {
      id: 'tpl-mosque',
      name: 'Aller à la mosquée',
      steps: [
        { id: 'walk', activity: 'Trajet à pied', categoryId: 'travel', targetMins: 15 },
        { id: 'pray', activity: 'Prière', categoryId: 'personal', targetMins: 20 },
      ],
      useCount: 3,
    },
  ];

  it('finds templates by their name, nested activity name, or any of their categories', () => {
    expect(searchLaunchableTemplates({ query: 'mosquee', templates, categories }))
      .toMatchObject([{ templateId: 'tpl-mosque', name: 'Aller à la mosquée', stepCount: 2 }]);
    expect(searchLaunchableTemplates({ query: 'pied', templates, categories })[0].templateId)
      .toBe('tpl-mosque');
    expect(searchLaunchableTemplates({ query: 'transport', templates, categories })[0].templateId)
      .toBe('tpl-mosque');
  });

  it('keeps templates visible when one of their possible steps belongs to the selected category', () => {
    expect(searchLaunchableTemplates({
      query: '',
      templates,
      categories,
      allowedCategoryIds: new Set(['travel']),
    }).map(item => item.templateId)).toEqual(['tpl-mosque']);
    expect(searchLaunchableTemplates({
      query: '',
      templates,
      categories,
      allowedCategoryIds: new Set(['work']),
    })).toEqual([]);
  });

  it('suggests categories by accent-insensitive hierarchical path', () => {
    const matches = searchMatchingCategories({ query: 'transp', categories });
    expect(matches.map(item => item.id)).toEqual(['travel']);
    expect(searchMatchingCategories({ query: 'TRAVAIL', categories })[0].pathLabel)
      .toBe('Travail');
    expect(searchMatchingCategories({ query: '', categories })).toEqual([]);
  });
});

describe('searchLaunchableActivities usage counts', () => {
  const categories = [
    { id: 'travail', label: 'Travail', color: '#4A5A75', parentId: null },
    { id: 'perso', label: 'Personnel', color: '#5C7A5E', parentId: null },
  ];

  it('counts every recorded entry once across dates, categories and tracking modes', () => {
    const activities = [
      { id: 'saved-revision', label: 'Révision', categoryId: 'travail', useCount: 12 },
    ];
    const entries = [
      { id: 'e1', activity: 'Révision', categoryId: 'travail', date: '2026-01-02', start: '09:00', end: '09:30', mins: 30, viaTimer: true },
      { id: 'e2', activity: 'REVISION', categoryId: 'travail', date: '2026-02-03', start: '10:00', end: '10:30', mins: 30, isAsync: true },
      { id: 'e3', activity: 'Révision', categoryId: 'perso', date: '2026-03-04', start: '11:00', end: '11:30', mins: 30, entryKind: 'app_observation', appUsage: true },
      { id: 'e4', activity: 'Révision', categoryId: null, date: '2026-04-05', start: '12:00', end: '12:30', mins: 30 },
      { id: 'other', activity: 'Autre', categoryId: 'travail', date: '2026-04-05', start: '13:00', end: '13:30', mins: 30 },
    ];

    const results = searchLaunchableActivities({
      query: 'revision',
      entries,
      activities,
      categories,
    });

    expect(results).toHaveLength(3);
    expect(new Set(results.map(item => item.count))).toEqual(new Set([4]));

    const workOnly = searchLaunchableActivities({
      query: 'revision',
      entries,
      activities,
      categories,
      allowedCategoryIds: new Set(['travail']),
    });
    expect(workOnly).toHaveLength(1);
    expect(workOnly[0].count).toBe(4);
  });

  it('does not present a catalogue useCount as a recorded session when no entry exists', () => {
    const results = searchLaunchableActivities({
      query: 'brouillon',
      entries: [],
      activities: [
        { id: 'saved-draft', label: 'Brouillon', categoryId: 'travail', useCount: 8 },
      ],
      categories,
    });

    expect(results).toHaveLength(1);
    expect(results[0].count).toBe(0);
  });

  it('counts unsaved activities from their complete history too', () => {
    const results = searchLaunchableActivities({
      query: 'marche',
      entries: [
        { id: 'm1', activity: 'Marche', categoryId: 'travail', date: '2026-01-01', mins: 20 },
        { id: 'm2', activity: 'MARCHE', categoryId: 'perso', date: '2026-01-02', mins: 25 },
      ],
      activities: [],
      categories,
    });

    expect(results).toHaveLength(2);
    expect(results.every(item => item.count === 2)).toBe(true);
  });
});

describe('stateManager shortcut category filter & UI integration', () => {
  beforeEach(() => {
    window.localStorage.setItem('time-analytics-consent', 'false');
    window.location.hash = '#entry';
  });

  it('updates shortcutCategoryFilter via stateManager reducer', () => {
    const sm = createStateManager();
    expect(sm.getState().shortcutCategoryFilter).toBe('all');
    sm.actions.setShortcutCategoryFilter('travail');
    expect(sm.getState().shortcutCategoryFilter).toBe('travail');
  });

  it('renders category-filtered 1-click shortcuts inside Lancer un chrono par recherche without redundant card', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    const state = {
      entries: [
        { id: 'e1', activity: 'Codage', categoryId: 'travail', date: '2026-11-18', start: '09:00', end: '10:00', mins: 60 },
        { id: 'e2', activity: 'Course', categoryId: 'sport', date: '2026-11-18', start: '18:00', end: '18:30', mins: 30 },
        { id: 'e3', activity: 'Codage', categoryId: null, date: '2026-11-17', start: '14:00', end: '14:20', mins: 20 },
      ],
      activities: [
        { id: 'a1', label: 'Réunion', categoryId: 'travail', useCount: 2 },
        { id: 'a2', label: 'Codage', categoryId: 'travail', useCount: 99 },
      ],
      categories: DEFAULT_CATEGORIES.map(c => ({ ...c })),
      activeTimer: null,
      authUser: null,
      tab: 'entry',
      period: '7',
      shortcutCategoryFilter: 'all',
      customStart: null,
      customEnd: null,
      editingEntryId: null,
      modal: null,
      error: null,
      notice: null,
    };

    const persist = vi.fn().mockResolvedValue(undefined);
    const ui = createUI({
      root,
      state,
      persist,
      authClient: { isConfigured: () => true, signOut: vi.fn() },
    });

    expect(root.querySelector('[data-shortcuts-by-category="true"]')).toBeNull();
    const searchCard = root.querySelector('[data-activity-chrono-search="true"]');
    expect(searchCard).toBeTruthy();

    const allChips = [...searchCard.querySelectorAll('[data-behavior-target="search-quick-chip"]')];
    const searchOptions = searchCard.querySelector('[data-behavior-target="search-options-toggle"]');
    const quickChipStrip = searchCard.querySelector('[data-search-quick-chips]');
    expect(searchOptions).toBeTruthy();
    expect(quickChipStrip).toBeTruthy();
    expect(searchOptions.contains(quickChipStrip)).toBe(false);
    expect(searchCard.querySelector('[data-behavior-target="search-mode-normal"]').closest('[data-behavior-target="search-options-toggle"]')).toBeNull();
    expect(allChips.map(c => c.dataset.activityName)).toEqual(
      expect.arrayContaining(['Réunion', 'Codage', 'Course'])
    );
    const codageChips = allChips.filter(c => c.dataset.activityName === 'Codage');
    expect(codageChips).toHaveLength(2);
    expect(codageChips.map(c => c.querySelector('.quick-chip-count')?.textContent))
      .toEqual(['2×', '2×']);

    // Filter to Sport only via unified category filter
    const catFilter = searchCard.querySelector('[data-behavior-target="search-category-filter"]');
    catFilter.value = 'sport';
    catFilter.dispatchEvent(new Event('change', { bubbles: true }));

    const filteredChips = [...searchCard.querySelectorAll('[data-behavior-target="search-quick-chip"]')];
    expect(filteredChips.map(c => c.dataset.activityName)).toEqual(['Course']);

    // Launch shortcut in 1 click
    filteredChips[0].click();

    await vi.waitFor(() => {
      expect(state.activeTimer).toBeTruthy();
    });
    expect(state.activeTimer.activity).toBe('Course');
    expect(state.activeTimer.categoryId).toBe('sport');

    ui.destroy();
    root.remove();
  });
});


describe('Chrono launcher unified search UI', () => {
  beforeEach(() => {
    window.localStorage.setItem('time-analytics-consent', 'false');
    window.location.hash = '#entry';
  });

  const baseState = () => ({
    entries: [
      { id: 'e1', activity: 'Course', categoryId: 'sport', date: '2026-12-19', start: '08:00', end: '08:30', mins: 30 },
      { id: 'e2', activity: 'Révision', categoryId: 'etude', date: '2026-12-19', start: '09:00', end: '09:30', mins: 30 },
    ],
    activities: [
      { id: 'a1', label: 'Course', categoryId: 'sport' },
      { id: 'a2', label: 'Révision', categoryId: 'etude' },
    ],
    categories: DEFAULT_CATEGORIES.map(category => ({ ...category })),
    activityTemplates: [{
      id: 'tpl-mosque-search',
      name: 'Aller à la mosquée',
      steps: [
        { id: 's1', activity: 'Trajet à pied', categoryId: 'transport', targetMins: 15 },
        { id: 's2', activity: 'Prière', categoryId: 'autre', targetMins: 20 },
      ],
      useCount: 2,
      updatedAt: 1000,
    }],
    activeTemplateRun: null,
    activeTimer: null,
    timerUpdatedAt: 0,
    quickTilesConfig: null,
    authUser: null,
    tab: 'entry',
    period: '7',
    shortcutCategoryFilter: 'all',
    customStart: null,
    customEnd: null,
    editingEntryId: null,
    modal: null,
    error: null,
    notice: null,
  });

  function mountSearchUi(overrides = {}) {
    const root = document.createElement('div');
    document.body.replaceChildren(root);
    const state = { ...baseState(), ...overrides };
    const persist = vi.fn().mockResolvedValue(undefined);
    const ui = createUI({
      root,
      state,
      persist,
      authClient: { isConfigured: () => false, signOut: vi.fn() },
    });
    return { root, state, ui };
  }

  it('shows saved templates immediately in the chrono search even when no activity history exists', () => {
    const { root, ui } = mountSearchUi({ entries: [], activities: [] });
    try {
      const searchCard = root.querySelector('[data-activity-chrono-search="true"]');
      expect(searchCard.querySelector('.activity-search-template-section-label').textContent)
        .toBe('Gabarits disponibles :');
      const templateRow = searchCard.querySelector('[data-activity-template-search-result="tpl-mosque-search"]');
      expect(templateRow).toBeTruthy();
      expect(templateRow.textContent).toContain('Gabarit réutilisable');
      expect(templateRow.querySelector('[data-behavior-target="search-launch-template"]')).toBeTruthy();
    } finally {
      ui.destroy();
      root.remove();
    }
  });

  it('finds a reusable template from the chrono search and launches its selected first step', async () => {
    const { root, state, ui } = mountSearchUi();
    const searchCard = root.querySelector('[data-activity-chrono-search="true"]');
    const input = searchCard.querySelector('[data-behavior-target="activity-chrono-search"]');
    expect(input).toBeTruthy();
    input.value = 'mosquée';
    input.dispatchEvent(new Event('input', { bubbles: true }));

    const templateRow = searchCard.querySelector('[data-activity-template-search-result="tpl-mosque-search"]');
    expect(templateRow).toBeTruthy();
    expect(templateRow.textContent).toContain('Gabarit réutilisable');
    templateRow.querySelector('[data-behavior-target="search-launch-template"]').click();

    const picker = root.querySelector('.template-start-picker-modal');
    expect(picker).toBeTruthy();
    picker.querySelector('[data-behavior-target="template-start-confirm"]').click();

    await vi.waitFor(() => {
      expect(state.activeTimer?.activity).toBe('Trajet à pied');
    });
    expect(state.activeTemplateRun?.steps.map(step => step.activity)).toEqual(['Trajet à pied', 'Prière']);
    ui.destroy();
    root.remove();
  });

  it('suggests matching categories and filters chrono results when the category is selected', () => {
    const { root, ui } = mountSearchUi();
    const searchCard = root.querySelector('[data-activity-chrono-search="true"]');
    const input = searchCard.querySelector('[data-behavior-target="activity-chrono-search"]');
    input.value = 'sport';
    input.dispatchEvent(new Event('input', { bubbles: true }));

    const categoryMatch = searchCard.querySelector('[data-behavior-target="search-category-match"][data-category-id="sport"]');
    expect(categoryMatch).toBeTruthy();
    categoryMatch.click();

    const categoryFilter = searchCard.querySelector('[data-behavior-target="search-category-filter"]');
    expect(categoryFilter.value).toBe('sport');
    const rows = [...searchCard.querySelectorAll('.activity-search-result-row:not(.is-create-new)')];
    expect(rows.some(row => row.textContent.includes('Course'))).toBe(true);
    expect(rows.some(row => row.textContent.includes('Révision'))).toBe(false);
    ui.destroy();
    root.remove();
  });
});


describe('distinct activity creation modes', () => {
  beforeEach(() => {
    window.localStorage.setItem('time-analytics-consent', 'false');
    window.location.hash = '#entry';
  });

  function mountCreateMode() {
    const root = document.createElement('div');
    document.body.replaceChildren(root);
    const state = {
      entries: [],
      activities: [
        { id: 'main-mosque', label: 'Aller à la mosquée', categoryId: 'autre' },
        { id: 'existing-child', label: 'Préparation', categoryId: 'autre', parentId: 'main-mosque' },
      ],
      categories: DEFAULT_CATEGORIES.map(category => ({ ...category })),
      activityTemplates: [],
      activeTemplateRun: null,
      activeTimer: null,
      authUser: null,
      tab: 'entry',
      period: '7',
      shortcutCategoryFilter: 'all',
      customStart: null,
      customEnd: null,
      modal: { type: 'activity-create-mode' },
      notice: null,
    };
    const ui = createUI({
      root,
      state,
      persist: vi.fn().mockResolvedValue(undefined),
      authClient: { isConfigured: () => false, signOut: vi.fn() },
    });
    return { root, state, ui };
  }

  it('offers two explicit creation modes and opens the main-activity form without a parent field', () => {
    const { root, ui } = mountCreateMode();
    try {
      expect(root.querySelector('[data-activity-create-mode="true"]')).toBeTruthy();
      root.querySelector('[data-behavior-target="create-main-activity"]').click();
      expect(root.querySelector('[aria-label="Créer une activité principale"]')).toBeTruthy();
      expect(root.querySelector('[data-behavior-field="activity-parent"]')).toBeNull();
    } finally {
      ui.destroy();
      root.remove();
    }
  });

  it('requires a top-level main activity when creating a subactivity', () => {
    const { root, ui } = mountCreateMode();
    try {
      root.querySelector('[data-behavior-target="create-sub-activity"]').click();
      expect(root.querySelector('[aria-label="Créer une sous-activité"]')).toBeTruthy();
      const parent = root.querySelector('[data-behavior-field="activity-parent"]');
      expect(parent).toBeTruthy();
      expect([...parent.options].map(option => option.value)).toContain('main-mosque');
      expect([...parent.options].map(option => option.value)).not.toContain('existing-child');
    } finally {
      ui.destroy();
      root.remove();
    }
  });
});
