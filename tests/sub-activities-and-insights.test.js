import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createUI } from '../src/ui.js';
import { createAppState } from '../src/app-state.js';
import { DEFAULT_CATEGORIES } from '../src/core/model.js';
import { today } from '../src/core/time.js';
import { WIDGET_PAGES } from '../src/core/device-navigation.js';
import { VALID_ROUTES } from '../src/core/route-manager.js';
import { createDefaultDashboardConfig } from '../src/core/dashboard-config.js';
import {
  computeActivityRollups,
  wouldActivityCreateCycle,
  deleteSavedActivityState,
  updateActivityAndEntries,
} from '../src/state/activity-actions.js';
import { buildTodaySummary } from '../src/state/today-summary.js';
import { buildCategoryActivityTree } from '../src/core/category-activity-tree-model.js';
import { resetBehaviorTracking } from '../src/core/behavior/index.js';

function createBaseState(overrides = {}) {
  return {
    entries: [],
    activities: [],
    categories: DEFAULT_CATEGORIES.map(c => ({ ...c })),
    activeTimer: null,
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

describe('Dedicated insights page in Pages & Outils + hierarchical sub-activities', () => {
  const originalInnerWidth = window.innerWidth;

  beforeEach(() => {
    window.localStorage.clear();
    resetBehaviorTracking();
    window.location.hash = '#entry';
  });

  afterEach(() => {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: originalInnerWidth,
    });
    resetBehaviorTracking();
    vi.restoreAllMocks();
  });

  it('registers insights as its own page in Pages & Outils and hides it from Dashboard by default', () => {
    expect(VALID_ROUTES).toContain('insights');
    expect(WIDGET_PAGES.some(p => p.id === 'insights')).toBe(true);

    const defaultDash = createDefaultDashboardConfig();
    const dashInsights = defaultDash.widgets.find(w => w.kind === 'insights');
    expect(dashInsights).toBeTruthy();
    expect(dashInsights.visible).toBe(false);

    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: 390,
    });

    const root = document.createElement('div');
    document.body.appendChild(root);
    window.location.hash = '#dashboard';

    const state = createBaseState({ tab: 'dashboard' });
    const ui = createUI({
      root,
      state,
      persist: vi.fn().mockResolvedValue(undefined),
      authClient: { isConfigured: () => true, signOut: vi.fn() },
    });

    expect(root.querySelector('[data-insights-card]')).toBeFalsy();

    root.querySelector('#nav-pages').click();
    expect(state.tab).toBe('pages');
    const tile = root.querySelector('[data-behavior-target="hub-open-insights"]');
    expect(tile).toBeTruthy();
    expect(tile.textContent).toContain('Observations & Suggestions personnalisées');

    tile.click();
    expect(state.tab).toBe('insights');
    expect(root.querySelector('[data-insights-card]')).toBeTruthy();
    expect(root.textContent).toContain('Observations & Suggestions personnalisées');

    ui.destroy();
    root.remove();
  });

  it('computes multi-level activity rollups, guards cycles, reparents on delete, and prevents double-counting', () => {
    const activities = [
      { id: 'p', label: 'Projet Alpha', categoryId: 'work' },
      { id: 'c1', label: 'Design UI', categoryId: 'work', parentId: 'p' },
      { id: 'c2', label: 'Backend', categoryId: 'work', parentId: 'p' },
      { id: 'gc1', label: 'Maquettes Figma', categoryId: 'work', parentId: 'c1' },
    ];
    const entries = [
      { id: 'e1', activity: 'Projet Alpha', categoryId: 'work', date: '2026-11-28', start: '09:00', end: '09:15', mins: 15 },
      { id: 'e2', activity: 'Design UI', categoryId: 'work', date: '2026-11-28', start: '09:15', end: '09:45', mins: 30 },
      { id: 'e3', activity: 'Maquettes Figma', categoryId: 'work', date: '2026-11-28', start: '10:00', end: '10:20', mins: 20 },
      { id: 'e4', activity: 'Backend', categoryId: 'work', date: '2026-11-28', start: '11:00', end: '11:45', mins: 45 },
    ];

    const rollups = computeActivityRollups({ activities, entries });
    expect(rollups.get('gc1').totalMins).toBe(20);
    expect(rollups.get('c1').directMins).toBe(30);
    expect(rollups.get('c1').subMins).toBe(20);
    expect(rollups.get('c1').totalMins).toBe(50);
    expect(rollups.get('p').directMins).toBe(15);
    expect(rollups.get('p').subMins).toBe(95);
    expect(rollups.get('p').totalMins).toBe(110);
    expect(rollups.get('p').childrenCount).toBe(2);
    expect(rollups.get('p').descendantsCount).toBe(3);

    // Cycle protection
    expect(wouldActivityCreateCycle(activities, 'p', 'gc1')).toBe(true);
    expect(wouldActivityCreateCycle(activities, 'p', 'p')).toBe(true);
    expect(wouldActivityCreateCycle(activities, 'c2', 'c1')).toBe(false);
    expect(() =>
      updateActivityAndEntries(
        { activities, entries, activeTimer: null },
        { activityId: 'p', oldLabel: 'Projet Alpha', oldCategoryId: 'work', newLabel: 'Projet Alpha', newCategoryId: 'work', newParentId: 'gc1' }
      )
    ).toThrow('Une activité ne peut pas être placée');

    // Reparenting on intermediate node deletion
    const afterDeleteC1 = deleteSavedActivityState(activities, 'c1');
    expect(afterDeleteC1.find(a => a.id === 'c1')).toBeUndefined();
    expect(afterDeleteC1.find(a => a.id === 'gc1').parentId).toBe('p');

    // Today summary rollups without double-counting recordedMins
    const todaySummary = buildTodaySummary({
      entries,
      activities,
      categories: DEFAULT_CATEGORIES,
      todayDate: '2026-11-28',
      nowMs: new Date('2026-11-28T12:00:00').getTime(),
    });
    expect(todaySummary.recordedMins).toBe(110);
    expect(todaySummary.parentRollups).toHaveLength(1);
    const pRollup = todaySummary.parentRollups.find(r => r.id === 'p');
    expect(pRollup.totalMins).toBe(110);
    expect(pRollup.formattedDuration).toBe('1 h 50');
    expect(pRollup.children).toHaveLength(3);

    // Category activity tree nests children and preserves exact category sum (110m)
    const tree = buildCategoryActivityTree({
      categories: DEFAULT_CATEGORIES,
      entries: entries.map(e => ({ ...e, categoryId: 'travail' })),
      activities: activities.map(a => ({ ...a, categoryId: 'travail' })),
    });
    const travailCat = tree.children.find(c => c.categoryId === 'travail');
    expect(travailCat.totalMins).toBe(110);
    const parentTreeNode = travailCat.children.find(a => a.label === 'Projet Alpha');
    expect(parentTreeNode).toBeTruthy();
    expect(parentTreeNode.totalMins).toBe(110);
    expect(parentTreeNode.children.filter(c => c.activityId)).toHaveLength(2);
    const designNode = parentTreeNode.children.find(c => c.label === 'Design UI');
    expect(designNode.totalMins).toBe(50);
    expect(designNode.children.some(c => c.label === 'Maquettes Figma')).toBe(true);
  });

  it('creates parent & sub-activities in UI, rolls up their durations, and persists hierarchy across reload', async () => {
    const appState1 = await createAppState();
    const root1 = document.createElement('div');
    document.body.appendChild(root1);
    window.location.hash = '#activities';
    appState1.state.tab = 'activities';

    const ui1 = createUI({
      root: root1,
      state: appState1.state,
      stateManager: appState1.stateManager,
      persist: () => appState1.persist(),
      authClient: { isConfigured: () => true, signOut: vi.fn() },
    });

    // 1. Create parent activity "Projet Alpha"
    root1.querySelector('[data-behavior-target="activity-add-open"]').click();
    let form = root1.querySelector('[data-behavior-form="activity-form"]');
    form.querySelector('[data-behavior-field="label"]').value = 'Projet Alpha';
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    let parentAct;
    await vi.waitFor(() => {
      parentAct = appState1.state.activities.find(a => a.label === 'Projet Alpha');
      expect(parentAct).toBeTruthy();
      expect(root1.querySelector(`[data-activity-node-id="${parentAct.id}"]`)).toBeTruthy();
    });

    // 2. Create two sub-activities using "+ Sous-activité"
    const parentNode = root1.querySelector(`[data-activity-node-id="${parentAct.id}"]`);
    parentNode.querySelector('[data-behavior-target="activity-add-sub"]').click();
    form = root1.querySelector('[data-behavior-form="activity-form"]');
    expect(form.querySelector('[data-behavior-field="activity-parent"]').value).toBe(parentAct.id);
    form.querySelector('[data-behavior-field="label"]').value = 'Design UI';
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await vi.waitFor(() => {
      const child1 = appState1.state.activities.find(a => a.label === 'Design UI' && a.parentId === parentAct.id);
      expect(child1).toBeTruthy();
      expect(root1.querySelector(`[data-activity-node-id="${child1.id}"]`)).toBeTruthy();
    });

    root1.querySelector(`[data-activity-node-id="${parentAct.id}"] [data-behavior-target="activity-add-sub"]`).click();
    form = root1.querySelector('[data-behavior-form="activity-form"]');
    form.querySelector('[data-behavior-field="label"]').value = 'Développement';
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await vi.waitFor(() => {
      const child2 = appState1.state.activities.find(a => a.label === 'Développement' && a.parentId === parentAct.id);
      expect(child2).toBeTruthy();
      expect(root1.querySelector(`[data-activity-node-id="${child2.id}"]`)).toBeTruthy();
    });

    // 3. Add time entries on parent (15m) and children (30m + 45m = 75m -> total 90m = 1 h 30)
    const d = today();
    appState1.state.entries = [
      { id: 'e-p', activity: 'Projet Alpha', categoryId: parentAct.categoryId, date: d, start: '08:00', end: '08:15', mins: 15 },
      { id: 'e-c1', activity: 'Design UI', categoryId: parentAct.categoryId, date: d, start: '09:00', end: '09:30', mins: 30 },
      { id: 'e-c2', activity: 'Développement', categoryId: parentAct.categoryId, date: d, start: '10:00', end: '10:45', mins: 45 },
    ];
    await appState1.persist();
    ui1.render();

    const parentTotalEl = root1.querySelector(`[data-activity-node-id="${parentAct.id}"] > .activity-tree-row .activity-rollup-time`);
    expect(parentTotalEl.dataset.activityTotalMins).toBe('90');
    expect(parentTotalEl.textContent).toBe('Total : 1 h 30');

    // Verify today summary rollup on Chrono & Saisie (#entry) does not double-count
    root1.querySelector('#nav-entry').click();
    expect(root1.querySelector('.today-summary-total')?.textContent).toBe('1 h 30');
    root1.querySelector('[data-behavior-target="today-summary-toggle"]').click();
    const rollupSubToggle = root1.querySelector('[data-behavior-target="today-parent-rollups-toggle"]');
    expect(rollupSubToggle).toBeTruthy();
    rollupSubToggle.click();
    const rollupEl = root1.querySelector('[data-today-parent-rollup="Projet Alpha"]');
    expect(rollupEl).toBeTruthy();
    expect(rollupEl.textContent).toContain('1 h 30');

    ui1.destroy();
    root1.remove();

    // 4. Reload fresh app state from storage and confirm parentId & rolled-up sum persist
    const appState2 = await createAppState();
    const root2 = document.createElement('div');
    document.body.appendChild(root2);
    window.location.hash = '#activities';
    appState2.state.tab = 'activities';

    const ui2 = createUI({
      root: root2,
      state: appState2.state,
      stateManager: appState2.stateManager,
      persist: () => appState2.persist(),
      authClient: { isConfigured: () => true, signOut: vi.fn() },
    });

    const reloadedParent = appState2.state.activities.find(a => a.label === 'Projet Alpha');
    const reloadedChildren = appState2.state.activities.filter(a => a.parentId === reloadedParent.id);
    expect(reloadedChildren).toHaveLength(2);
    const reloadedTotalEl = root2.querySelector(`[data-activity-node-id="${reloadedParent.id}"] > .activity-tree-row .activity-rollup-time`);
    expect(reloadedTotalEl.dataset.activityTotalMins).toBe('90');
    expect(reloadedTotalEl.textContent).toBe('Total : 1 h 30');

    ui2.destroy();
    root2.remove();
  });
});
