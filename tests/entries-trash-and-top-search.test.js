import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppState } from '../src/app-state.js';
import { clearAllData } from '../src/core/storage.js';
import { DEFAULT_CATEGORIES } from '../src/core/model.js';
import { today } from '../src/core/time.js';
import {
  TRASH_ITEM_KINDS,
  createTrashRecord,
  filterTrashRecords,
  pushTrashRecords,
  removeTrashRecords,
  restoreTrashRecords,
} from '../src/core/trash-manager.js';
import {
  filterEntriesForList,
  deleteEntriesGroupState,
  updateEntriesGroupCategoryState,
} from '../src/state/entry-actions.js';
import { createUI } from '../src/ui.js';

describe('Pure helpers: entry filtering & group actions + trash filtering & batch actions', () => {
  const categories = [
    ...DEFAULT_CATEGORIES,
    { id: 'travail-dev', label: 'Dev', color: '#4d6f8c', parentId: 'travail' },
  ];

  const entries = [
    { id: 'e1', activity: 'Revue architecture', categoryId: 'travail-dev', date: '2026-11-29', start: '09:00', end: '10:00', mins: 60, content: 'Module sync' },
    { id: 'e2', activity: 'Course matinale', categoryId: 'sport', date: '2026-11-26', start: '07:00', end: '07:45', mins: 45, content: 'Parc' },
    { id: 'e3', activity: 'Note libre', categoryId: null, date: '2026-11-01', start: '18:00', end: '18:30', mins: 30, content: 'Réflexion' },
  ];

  it('filters entries by date range, category subtree / uncategorized, and accent-insensitive query', () => {
    expect(
      filterEntriesForList({ entries, categories, dateFilter: 'today', todayDate: '2026-11-29' }).map(e => e.id)
    ).toEqual(['e1']);

    expect(
      filterEntriesForList({ entries, categories, dateFilter: '7d', todayDate: '2026-11-29' }).map(e => e.id)
    ).toEqual(['e1', 'e2']);

    expect(
      filterEntriesForList({ entries, categories, categoryFilter: 'travail', todayDate: '2026-11-29' }).map(e => e.id)
    ).toEqual(['e1']);

    expect(
      filterEntriesForList({ entries, categories, categoryFilter: '__uncategorized__', todayDate: '2026-11-29' }).map(e => e.id)
    ).toEqual(['e3']);

    expect(
      filterEntriesForList({ entries, categories, searchQuery: 'reflexion', todayDate: '2026-11-29' }).map(e => e.id)
    ).toEqual(['e3']);
  });

  it('deletes and updates category for entry groups atomically', () => {
    const updated = updateEntriesGroupCategoryState({
      entries,
      entryIds: ['e2', 'e3'],
      categoryId: 'travail',
    });
    expect(updated.updatedCount).toBe(2);
    expect(updated.nextEntries.find(e => e.id === 'e2')?.categoryId).toBe('travail');
    expect(updated.nextEntries.find(e => e.id === 'e3')?.categoryId).toBe('travail');

    const deleted = deleteEntriesGroupState({
      entries: updated.nextEntries,
      entryIds: ['e1', 'e3'],
    });
    expect(deleted.deletedEntries.map(e => e.id)).toEqual(['e1', 'e3']);
    expect(deleted.nextEntries.map(e => e.id)).toEqual(['e2']);
  });

  it('filters, pushes, restores (categories first), and purges trash records in batch', () => {
    const baseNow = Date.now();
    const catRec = createTrashRecord({
      kind: TRASH_ITEM_KINDS.CATEGORY,
      item: { id: 'cat_custom', label: 'Projet Alpha', color: '#4d6f8c', parentId: null },
      deletedAt: baseNow - 3000,
      id: 't_cat',
    });
    const entryRec = createTrashRecord({
      kind: TRASH_ITEM_KINDS.ENTRY,
      item: { id: 'e_custom', activity: 'Réunion équipe', categoryId: 'cat_custom', date: '2026-11-29', start: '10:00', end: '11:00', mins: 60 },
      deletedAt: baseNow - 2000,
      id: 't_entry',
    });
    const actRec = createTrashRecord({
      kind: TRASH_ITEM_KINDS.ACTIVITY,
      item: { id: 'a_custom', label: 'Méditation', categoryId: 'autre' },
      deletedAt: baseNow - 1000,
      id: 't_act',
    });

    const trash = pushTrashRecords([], [catRec, entryRec, actRec], { nowMs: baseNow });
    expect(trash.length).toBe(3);

    expect(filterTrashRecords(trash, { kindFilter: TRASH_ITEM_KINDS.ENTRY }).map(r => r.id)).toEqual(['t_entry']);
    expect(filterTrashRecords(trash, { searchQuery: 'reunion' }).map(r => r.id)).toEqual(['t_entry']);
    expect(filterTrashRecords(trash, { searchQuery: 'meditation' }).map(r => r.id)).toEqual(['t_act']);

    const restored = restoreTrashRecords(
      {
        categories: [...DEFAULT_CATEGORIES],
        entries: [],
        activities: [],
        activityTemplates: [],
        deletedItems: trash,
      },
      ['t_entry', 't_cat']
    );
    expect(restored.restoredRecords.map(r => r.id)).toEqual(['t_cat', 't_entry']);
    expect(restored.nextState.categories.some(c => c.id === 'cat_custom')).toBe(true);
    expect(restored.nextState.entries[0]?.categoryId).toBe('cat_custom');
    expect(restored.nextState.deletedItems.map(r => r.id)).toEqual(['t_act']);

    const remaining = removeTrashRecords(restored.nextState.deletedItems, ['t_act']);
    expect(remaining).toEqual([]);
  });
});

describe('UI integration: top search card, toggleable today card, entries & trash filtering + batch actions', () => {
  beforeEach(async () => {
    await clearAllData();
    document.body.innerHTML = '';
    window.location.hash = '';
  });

  it('places activitySearchCard first on #entry and persists collapsible todaySummaryCard state', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    const app = await createAppState();
    const todayStr = today();
    app.state.entries = [
      { id: 'e-1', activity: 'Développement', categoryId: 'travail', date: todayStr, start: '09:00', end: '10:00', mins: 60 },
    ];

    const ui = createUI({
      root,
      state: app.state,
      stateManager: app.stateManager,
      persist: app.persist,
    });

    await vi.waitFor(() => {
      const firstSection = root.querySelector('main section');
      expect(firstSection).toBeTruthy();
      expect(firstSection.querySelector('[data-behavior-target="activity-chrono-search"]')).toBeTruthy();
      const todayCard = root.querySelector('[data-today-summary-card]');
      expect(todayCard.dataset.collapsed).toBe('true');
      expect(todayCard.textContent).not.toContain('Par activité');
    });

    // Expand today card
    const toggleBtn = root.querySelector('[data-behavior-target="today-summary-toggle"]');
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    toggleBtn.click();

    await vi.waitFor(() => {
      const todayCard = root.querySelector('[data-today-summary-card]');
      expect(todayCard.dataset.collapsed).toBe('false');
      expect(todayCard.querySelector('[data-behavior-target="today-summary-toggle"]').getAttribute('aria-expanded')).toBe('true');
      expect(todayCard.textContent).toContain('Développement');
      expect(app.state.uiState.todaySummaryCollapsed).toBe(false);
    });

    ui.destroy();
    root.remove();

    // Reload and confirm expanded state persisted
    const appReloaded = await createAppState();
    expect(appReloaded.state.uiState.todaySummaryCollapsed).toBe(false);

    const root2 = document.createElement('div');
    document.body.appendChild(root2);
    const ui2 = createUI({
      root: root2,
      state: appReloaded.state,
      stateManager: appReloaded.stateManager,
      persist: appReloaded.persist,
    });

    await vi.waitFor(() => {
      const todayCard = root2.querySelector('[data-today-summary-card]');
      expect(todayCard?.dataset.collapsed).toBe('false');
    });

    // Collapse again and confirm persisted state updates back to true
    root2.querySelector('[data-behavior-target="today-summary-toggle"]').click();
    await vi.waitFor(() => {
      expect(appReloaded.state.uiState.todaySummaryCollapsed).toBe(true);
      expect(root2.querySelector('[data-today-summary-card]')?.dataset.collapsed).toBe('true');
    });

    ui2.destroy();
    root2.remove();
  });

  it('filters entries without losing search focus and supports group category move & group delete with trash restore/purge', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    const app = await createAppState();
    const todayStr = today();
    app.state.entries = [
      { id: 'ent-1', activity: 'Sprint planning', categoryId: 'travail', date: todayStr, start: '09:00', end: '10:00', mins: 60 },
      { id: 'ent-2', activity: 'Sprint review', categoryId: 'travail', date: todayStr, start: '11:00', end: '12:00', mins: 60 },
      { id: 'ent-3', activity: 'Lecture', categoryId: 'autre', date: '2020-02-01', start: '14:00', end: '15:00', mins: 60 },
    ];

    const ui = createUI({
      root,
      state: app.state,
      stateManager: app.stateManager,
      persist: app.persist,
    });

    await vi.waitFor(() => {
      expect(root.querySelector('#nav-entries')).toBeTruthy();
    });
    root.querySelector('#nav-entries').click();

    await vi.waitFor(() => {
      expect(root.querySelectorAll('.entry-row').length).toBe(3);
    });

    // Search entries while maintaining focus on the search input
    const searchInput = root.querySelector('[data-behavior-field="entries-search"]');
    searchInput.focus();
    searchInput.value = 'Sprint';
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));

    expect(document.activeElement).toBe(searchInput);
    expect(root.querySelectorAll('.entry-row').length).toBe(2);

    // Select all visible ("Sprint planning" & "Sprint review") and move them to "sport"
    root.querySelector('[data-behavior-target="entries-select-all"]').click();
    const bulkBar = root.querySelector('[data-entries-bulk-bar]');
    expect(bulkBar).toBeTruthy();
    expect(bulkBar.textContent).toContain('2 sélectionnées');

    const bulkCatSelect = bulkBar.querySelector('[data-behavior-field="entries-bulk-category"]');
    bulkCatSelect.value = 'sport';
    bulkCatSelect.dispatchEvent(new Event('change', { bubbles: true }));
    bulkBar.querySelector('[data-behavior-target="entries-bulk-move"]').click();

    await vi.waitFor(() => {
      expect(app.state.entries.find(e => e.id === 'ent-1')?.categoryId).toBe('sport');
      expect(app.state.entries.find(e => e.id === 'ent-2')?.categoryId).toBe('sport');
    });

    // Reset entries filter, then filter by category "sport" and bulk-delete the 2 entries
    root.querySelector('[data-behavior-target="entries-filter-reset"]').click();
    expect(root.querySelectorAll('.entry-row').length).toBe(3);

    const catFilter = root.querySelector('[data-behavior-field="entries-category-filter"]');
    catFilter.value = 'sport';
    catFilter.dispatchEvent(new Event('change', { bubbles: true }));
    expect(root.querySelectorAll('.entry-row').length).toBe(2);

    root.querySelector('[data-behavior-target="entries-select-all"]').click();
    root.querySelector('[data-behavior-target="entries-bulk-delete"]').click();

    await vi.waitFor(() => {
      expect(app.state.entries.map(e => e.id)).toEqual(['ent-3']);
      expect(app.state.deletedItems.length).toBe(2);
    });

    // Navigate to #data (trashCard) and test filtering + batch restore & purge
    root.querySelector('#nav-data').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-trash-card]')).toBeTruthy();
      expect(root.querySelectorAll('.trash-row').length).toBe(2);
    });

    // Add a non-entry trash record to verify kind filtering
    app.state.deletedItems = pushTrashRecords(app.state.deletedItems, [
      createTrashRecord({
        kind: TRASH_ITEM_KINDS.ACTIVITY,
        item: { id: 'act-trash-1', label: 'Yoga', categoryId: 'sport' },
        deletedAt: Date.now() + 500,
      }),
    ]);
    root.querySelector('#nav-entries').click();
    root.querySelector('#nav-data').click();

    await vi.waitFor(() => {
      expect(root.querySelectorAll('.trash-row').length).toBe(3);
    });

    // Filter trash by kind = entry
    root.querySelector('[data-behavior-target="trash-filter-entry"]').click();
    expect(root.querySelectorAll('.trash-row').length).toBe(2);

    // Search within trash while preserving focus
    const trashSearch = root.querySelector('[data-behavior-field="trash-search"]');
    trashSearch.focus();
    trashSearch.value = 'review';
    trashSearch.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.activeElement).toBe(trashSearch);
    expect(root.querySelectorAll('.trash-row').length).toBe(1);

    // Clear search, select all visible entries in trash, and bulk-restore them
    trashSearch.value = '';
    trashSearch.dispatchEvent(new Event('input', { bubbles: true }));
    expect(root.querySelectorAll('.trash-row').length).toBe(2);

    root.querySelector('[data-behavior-target="trash-select-all"]').click();
    root.querySelector('[data-behavior-target="trash-bulk-restore"]').click();

    await vi.waitFor(() => {
      expect(app.state.entries.some(e => e.id === 'ent-1')).toBe(true);
      expect(app.state.entries.some(e => e.id === 'ent-2')).toBe(true);
      expect(app.state.deletedItems.length).toBe(1);
      expect(app.state.deletedItems[0].label).toBe('Yoga');
      expect(root.querySelectorAll('.trash-row').length).toBe(0);
    });

    // Switch back to all in trash and bulk-purge the remaining item
    root.querySelector('[data-behavior-target="trash-filter-all"]').click();
    await vi.waitFor(() => {
      expect(root.querySelectorAll('.trash-row').length).toBe(1);
    });
    root.querySelector('[data-behavior-target="trash-select-all"]').click();
    root.querySelector('[data-behavior-target="trash-bulk-purge"]').click();

    await vi.waitFor(() => {
      expect(app.state.deletedItems.length).toBe(0);
    });

    ui.destroy();
    root.remove();
  });
});
