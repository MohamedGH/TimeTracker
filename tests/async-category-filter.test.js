import { describe, it, expect, vi, beforeEach } from 'vitest';
import { clearAllData } from '../src/core/storage.js';
import { createAppState } from '../src/app-state.js';
import { createUI } from '../src/ui.js';

describe('Parallel activity creation filtered by selected category', () => {
  beforeEach(async () => {
    await clearAllData();
    document.body.innerHTML = '';
    window.localStorage.setItem('time-analytics-consent', 'false');
  });

  it('filters datalist options and clickable quick-pick chips strictly by selected category and its subcategories', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    const app = await createAppState();
    // Seed parent + child categories and activities in distinct categories
    app.state.categories = [
      { id: 'sport', label: 'Sport', color: '#5C7A5E', parentId: null, builtin: false },
      { id: 'cardio', label: 'Cardio', color: '#7D9E7F', parentId: 'sport', builtin: false },
      { id: 'travail', label: 'Travail', color: '#8A6220', parentId: null, builtin: true },
      { id: 'maison', label: 'Maison', color: '#948C7E', parentId: null, builtin: false },
    ];
    app.state.activities = [
      { id: 'a1', label: 'Course à pied', categoryId: 'cardio', useCount: 4, isAsync: true, defaultTargetMins: 30 },
      { id: 'a2', label: 'Étirements', categoryId: 'sport', useCount: 2, isAsync: false, defaultTargetMins: null },
      { id: 'a3', label: 'Compilation CI', categoryId: 'travail', useCount: 6, isAsync: true, defaultTargetMins: 15 },
      { id: 'a4', label: 'Lessive', categoryId: 'maison', useCount: 5, isAsync: true, defaultTargetMins: 45 },
    ];
    app.state.entries = [
      { id: 'e1', activity: 'Vaisselle', categoryId: 'maison', date: '2026-12-01', start: '12:00', end: '12:10', mins: 10 },
    ];

    const ui = createUI({
      root,
      ...app,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    const searchCard = root.querySelector('[data-activity-chrono-search="true"]');
    expect(searchCard).toBeTruthy();
    // Redundant cards must be removed
    expect(root.querySelector('[data-async-timers-card="true"]')).toBeNull();
    expect(root.querySelector('[data-shortcuts-by-category="true"]')).toBeNull();

    // Switch unified control to Parallel mode
    searchCard.querySelector('[data-behavior-target="search-mode-parallel"]').click();

    const getDatalistValues = () =>
      [...searchCard.querySelectorAll('datalist option')].map(opt => opt.value);
    const getChipLabels = () =>
      [...searchCard.querySelectorAll('[data-behavior-target="search-quick-chip"]')].map(btn => btn.textContent);

    // 1. Default filter ("all"): lists all activities with parallel prioritized first
    const catFilter = searchCard.querySelector('[data-behavior-target="search-category-filter"]');
    expect(catFilter).toBeTruthy();
    expect(catFilter.value).toBe('all');

    // 2. Select "Sport" -> includes "Course à pied" (child cardio) & "Étirements" (sport), excludes "Compilation CI" & "Lessive"
    catFilter.value = 'sport';
    catFilter.dispatchEvent(new Event('change', { bubbles: true }));
    expect(getDatalistValues()).toEqual(['Course à pied', 'Étirements']);
    expect(getChipLabels().some(t => t.includes('Course à pied (30m)'))).toBe(true);
    expect(getChipLabels().some(t => t.includes('Étirements'))).toBe(true);
    expect(getChipLabels().some(t => t.includes('Lessive'))).toBe(false);

    // 3. Select "Travail" -> ONLY "Compilation CI"
    catFilter.value = 'travail';
    catFilter.dispatchEvent(new Event('change', { bubbles: true }));
    expect(getDatalistValues()).toEqual(['Compilation CI']);
    expect(getChipLabels().some(t => t.includes('Compilation CI (15m)'))).toBe(true);

    // 4. Select child category "Cardio" -> ONLY "Course à pied"
    catFilter.value = 'cardio';
    catFilter.dispatchEvent(new Event('change', { bubbles: true }));
    expect(getDatalistValues()).toEqual(['Course à pied']);

    // 5. Select "Maison" -> includes saved activity "Lessive" and entry-derived "Vaisselle", excludes others
    catFilter.value = 'maison';
    catFilter.dispatchEvent(new Event('change', { bubbles: true }));
    expect(getDatalistValues()).toEqual(['Lessive', 'Vaisselle']);

    // 6. Clicking the "Lessive (45m)" suggestion chip in parallel mode launches it immediately in parallel with default targetMins=45
    const lessiveChip = [...searchCard.querySelectorAll('[data-behavior-target="search-quick-chip"]')]
      .find(btn => btn.textContent.includes('Lessive'));
    expect(lessiveChip).toBeTruthy();
    lessiveChip.click();

    await vi.waitFor(() => {
      expect(app.state.activeAsyncTimers).toHaveLength(1);
      expect(app.state.activeAsyncTimers[0].activity).toBe('Lessive');
      expect(app.state.activeAsyncTimers[0].categoryId).toBe('maison');
      expect(app.state.activeAsyncTimers[0].targetMins).toBe(45);
    });

    ui.destroy();
    root.remove();
  });
});
