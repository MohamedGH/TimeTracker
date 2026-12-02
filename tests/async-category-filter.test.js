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

    const asyncForm = root.querySelector('[data-behavior-form="async-launch-form"]');
    expect(asyncForm).toBeTruthy();

    const getDatalistValues = () =>
      [...asyncForm.querySelectorAll('datalist option')].map(opt => opt.value);
    const getChipLabels = () =>
      [...asyncForm.querySelectorAll('[data-behavior-target="async-activity-suggestion"]')].map(btn => btn.textContent);

    // 1. Default selected category ("Sport", first category): includes "Course à pied" (child cardio) & "Étirements" (sport), excludes "Compilation CI" & "Lessive"
    const catSelect = asyncForm.querySelector('select[data-behavior-field="category"]');
    expect(catSelect).toBeTruthy();
    expect(catSelect.value).toBe('sport');
    expect(getDatalistValues()).toEqual(['Course à pied', 'Étirements']);
    expect(getChipLabels()).toEqual(['Course à pied (30m)', 'Étirements']);

    // 2. Select "Travail" via the visible cascading category selector -> ONLY "Compilation CI"
    const visibleSelect = asyncForm.querySelector('select[data-category-selector-generated="1"]');
    expect(visibleSelect).toBeTruthy();
    visibleSelect.value = 'Travail';
    visibleSelect.dispatchEvent(new Event('change', { bubbles: true }));
    expect(catSelect.value).toBe('travail');
    expect(getDatalistValues()).toEqual(['Compilation CI']);
    expect(getChipLabels()).toEqual(['Compilation CI (15m)']);

    // 3. Select child category "Cardio" -> ONLY "Course à pied"
    catSelect.value = 'cardio';
    catSelect.dispatchEvent(new Event('change', { bubbles: true }));
    expect(getDatalistValues()).toEqual(['Course à pied']);
    expect(getChipLabels()).toEqual(['Course à pied (30m)']);

    // 4. Select "Maison" -> includes saved activity "Lessive" and entry-derived "Vaisselle", excludes others
    catSelect.value = 'maison';
    catSelect.dispatchEvent(new Event('change', { bubbles: true }));
    expect(getDatalistValues()).toEqual(['Lessive', 'Vaisselle']);

    // 5. Clicking the "Lessive (45m)" suggestion chip fills input + default target duration and launches cleanly
    const lessiveChip = [...asyncForm.querySelectorAll('[data-behavior-target="async-activity-suggestion"]')]
      .find(btn => btn.textContent.includes('Lessive'));
    expect(lessiveChip).toBeTruthy();
    lessiveChip.click();

    const actInput = asyncForm.querySelector('[data-behavior-target="async-launch-activity"]');
    const minsInput = asyncForm.querySelector('[data-behavior-target="async-launch-mins"]');
    expect(actInput.value).toBe('Lessive');
    expect(minsInput.value).toBe('45');

    asyncForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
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
