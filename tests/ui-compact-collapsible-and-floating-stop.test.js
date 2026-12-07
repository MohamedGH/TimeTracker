import { describe, it, expect, beforeEach, vi } from 'vitest';
import { today } from '../src/core/time.js';
import { clearAllData } from '../src/core/storage.js';
import { createAppState } from '../src/app-state.js';
import { createUI } from '../src/ui.js';

describe('UI compact layout, collapsible defaults, top running chrono, and floating bar stop', () => {
  beforeEach(async () => {
    await clearAllData();
    document.body.innerHTML = '';
    window.location.hash = '';
  });

  it('places launched timerCard at top of #entry above searchCard and restores search-first order once finished', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const app = await createAppState();

    const ui = createUI({
      root,
      state: app.state,
      stateManager: app.stateManager,
      persist: app.persist,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    // Idle state: search card is first, idle timer card is collapsed by default
    await vi.waitFor(() => {
      const sections = [...root.querySelectorAll('main section')];
      expect(sections[0].querySelector('[data-behavior-target="activity-chrono-search"]')).toBeTruthy();
      const timerCard = root.querySelector('[data-timer-card="true"]');
      expect(timerCard).toBeTruthy();
      expect(timerCard.dataset.collapsed).toBe('true');
    });

    // Launch a new chrono from search
    const searchInput = root.querySelector('[data-behavior-target="activity-chrono-search"]');
    searchInput.value = 'Focus Deep';
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector('[data-behavior-target="search-launch-chrono-new"]').click();

    // Launched chrono moves to the very top above activitySearchCard
    await vi.waitFor(() => {
      expect(app.state.activeTimer?.activity).toBe('Focus Deep');
      const sections = [...root.querySelectorAll('main section')];
      expect(sections[0].dataset.timerCard).toBe('true');
      expect(sections[0].querySelector('.timer-active')).toBeTruthy();
      expect(sections[1].querySelector('[data-behavior-target="activity-chrono-search"]')).toBeTruthy();
    });

    // Stop the chrono -> no endContent prompt, so search card immediately returns to top
    root.querySelector('[data-behavior-target="timer-stop"]').click();
    await vi.waitFor(() => {
      expect(app.state.activeTimer).toBeNull();
      const sections = [...root.querySelectorAll('main section')];
      expect(sections[0].querySelector('[data-behavior-target="activity-chrono-search"]')).toBeTruthy();
    });

    ui.destroy();
    root.remove();
  });

  it('stops active and paused chronos immediately from the bottom floating bar and shows endContent modal off #entry', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const app = await createAppState();
    app.state.activities = [
      {
        id: 'act-dhikr',
        label: 'Lecture Soir',
        categoryId: 'autre',
        content: 'Texte principal',
        startContent: 'Doua début soir',
        endContent: 'Doua fin soir',
        useCount: 1,
      },
    ];
    app.state.activeTimer = {
      id: 'run-1',
      activity: 'Lecture Soir',
      categoryId: 'autre',
      date: today(),
      startTime: '20:00',
      startTs: Date.now() - 95_000,
      accumulatedActiveMs: 0,
      isPaused: false,
      content: 'Texte principal',
      startContent: 'Doua début soir',
      endContent: 'Doua fin soir',
    };
    app.state.pausedTimers = [
      {
        id: 'paused-1',
        activity: 'Tâche En Pause',
        categoryId: 'travail',
        date: today(),
        startTime: '18:00',
        startTs: Date.now() - 120_000,
        accumulatedActiveMs: 120_000,
        isPaused: true,
      },
    ];
    await app.persist();

    const ui = createUI({
      root,
      state: app.state,
      stateManager: app.stateManager,
      persist: app.persist,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    // Navigate off #entry to #dashboard so the floating bar renders
    root.querySelector('#nav-dashboard').click();
    await vi.waitFor(() => {
      expect(root.querySelector('.floating-timer-bar')).toBeTruthy();
      expect(root.querySelector('[data-behavior-target="floating-timer-stop"]')).toBeTruthy();
    });

    // Click Stop on floating bar (auto-resumes paused-1? paused-1 should stop active run-1 first)
    root.querySelector('[data-behavior-target="floating-timer-stop"]').click();

    await vi.waitFor(() => {
      expect(app.state.entries.some(e => e.activity === 'Lecture Soir')).toBe(true);
      const modal = root.querySelector('[data-timer-end-prompt-modal="true"]');
      expect(modal).toBeTruthy();
      expect(modal.textContent).toContain('Doua fin soir');
    });

    // Dismiss end prompt modal
    root.querySelector('[data-behavior-target="timer-end-prompt-modal-close"]').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-timer-end-prompt-modal="true"]')).toBeNull();
    });

    // If paused-1 was auto-resumed or still paused, floating bar allows stopping it cleanly too
    const stopBtn = root.querySelector('[data-behavior-target="floating-timer-stop"]')
      || root.querySelector('[data-behavior-target="floating-paused-stop"]');
    expect(stopBtn).toBeTruthy();
    stopBtn.click();

    await vi.waitFor(() => {
      expect(app.state.activeTimer).toBeNull();
      expect(app.state.pausedTimers.length).toBe(0);
      expect(root.querySelector('.floating-timer-bar')).toBeNull();
      expect(app.state.entries.some(e => e.activity === 'Tâche En Pause')).toBe(true);
    });

    ui.destroy();
    root.remove();
  });

  it('renders compact icon-only action buttons (Couper/Modifier/Supprimer) on entry rows and hides start/end content', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const app = await createAppState();
    app.state.entries = [
      {
        id: 'ent-compact-1',
        activity: 'Étude Tafsir',
        categoryId: 'travail',
        date: today(),
        start: '09:00',
        end: '10:00',
        mins: 60,
        content: 'Note permanente utile',
        startContent: 'Phrase de début cachée',
        endContent: 'Phrase de fin cachée',
      },
    ];
    await app.persist();

    const ui = createUI({
      root,
      state: app.state,
      stateManager: app.stateManager,
      persist: app.persist,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    root.querySelector('#nav-entries').click();
    await vi.waitFor(() => {
      const row = root.querySelector('.entry-row');
      expect(row).toBeTruthy();
      expect(row.textContent).toContain('Note permanente utile');
      expect(row.textContent).not.toContain('Phrase de début cachée');
      expect(row.textContent).not.toContain('Phrase de fin cachée');

      const splitBtn = row.querySelector('[data-behavior-target="entry-split"]');
      const editBtn = row.querySelector('[data-behavior-target="entry-edit"]');
      const delBtn = row.querySelector('[data-behavior-target="entry-delete"]');
      for (const [btn, label] of [
        [splitBtn, 'Couper'],
        [editBtn, 'Modifier'],
        [delBtn, 'Supprimer'],
      ]) {
        expect(btn).toBeTruthy();
        expect(btn.classList.contains('entry-icon-btn')).toBe(true);
        expect(btn.querySelector('svg')).toBeTruthy();
        expect(btn.getAttribute('aria-label')).toBe(label);
        expect(btn.textContent.trim()).toBe('');
      }
    });

    ui.destroy();
    root.remove();
  });

  it('starts collapsible cards and subpanels closed by default and opens them cleanly on toggle', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const app = await createAppState();
    app.state.entries = [
      { id: 'c1', activity: 'Dev', categoryId: 'travail', date: today(), start: '09:00', end: '10:00', mins: 60 },
    ];
    await app.persist();

    const ui = createUI({
      root,
      state: app.state,
      stateManager: app.stateManager,
      persist: app.persist,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    // On #entry: search subpanel, idle timer card, today summary card, and manual entry card + its subpanels start closed
    await vi.waitFor(() => {
      expect(root.querySelector('[data-timer-card="true"]')?.dataset.collapsed).toBe('true');
      expect(root.querySelector('[data-today-summary-card]')?.dataset.collapsed).toBe('true');
      const searchOpts = root.querySelector('[data-behavior-target="search-options-toggle"]')?.closest('details');
      expect(searchOpts?.open).toBe(false);
      const manualDetails = root.querySelector('[data-behavior-target="entry-manual-toggle"]')?.closest('section');
      expect(manualDetails?.dataset.collapsed).toBe('true');
      const advancedSub = root.querySelector('[data-behavior-target="entry-advanced-toggle"]')?.closest('details');
      expect(advancedSub?.open).toBe(false);
    });

    // Toggling search options keeps it open across rerenders
    root.querySelector('[data-behavior-target="search-options-toggle"]').click();
    expect(root.querySelector('[data-behavior-target="search-options-toggle"]').closest('details').open).toBe(true);

    // On #entries: filters subpanel starts closed while entries list stays visible directly
    root.querySelector('#nav-entries').click();
    await vi.waitFor(() => {
      expect(root.querySelector('.entry-row')).toBeTruthy();
      const filtersSub = root.querySelector('[data-behavior-target="entries-filters-toggle"]')?.closest('details');
      expect(filtersSub?.open).toBe(false);
    });

    ui.destroy();
    root.remove();
  });

  it('shows only one open card at a time on multi-card pages and renders others as compact icon + label tabs', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const app = await createAppState();
    app.state.entries = [
      { id: 's1', activity: 'Lecture', categoryId: 'loisirs', date: today(), start: '10:00', end: '10:30', mins: 30 },
    ];
    await app.persist();

    const ui = createUI({
      root,
      state: app.state,
      stateManager: app.stateManager,
      persist: app.persist,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    // 1. On #entry: exactly 1 open card (entry-search), 3 compact icon+text tabs
    const getOpenKeys = (deckSelector) => {
      const deck = root.querySelector(deckSelector);
      return [...deck.querySelectorAll(':scope > .collapsible-card')]
        .filter((el) => el.dataset.collapsed === 'false')
        .map((el) => el.dataset.collapsibleKey);
    };
    const getCompactTabs = (deckSelector) => {
      const deck = root.querySelector(deckSelector);
      return [...deck.querySelectorAll(':scope > .collapsible-card[data-collapsed="true"]')].map((el) => ({
        key: el.dataset.collapsibleKey,
        hasIcon: Boolean(el.querySelector('.collapsible-card-icon svg')),
        compactLabel: el.querySelector('.collapsible-card-compact-label')?.textContent || '',
      }));
    };

    expect(getOpenKeys('[data-single-card-deck="entry"]')).toEqual(['entry-search']);
    expect(getCompactTabs('[data-single-card-deck="entry"]')).toEqual([
      { key: 'entry-timer', hasIcon: true, compactLabel: 'Chrono' },
      { key: 'entry-today', hasIcon: true, compactLabel: 'Aujourd’hui' },
      { key: 'entry-manual', hasIcon: true, compactLabel: 'Saisie' },
    ]);

    // Opening manual entry collapses entry-search and keeps only 1 open card
    root.querySelector('[data-behavior-target="entry-manual-toggle"]').click();
    expect(getOpenKeys('[data-single-card-deck="entry"]')).toEqual(['entry-manual']);
    expect(getCompactTabs('[data-single-card-deck="entry"]').some((t) => t.key === 'entry-search' && t.hasIcon && t.compactLabel === 'Recherche')).toBe(true);

    // Opening today summary collapses entry-manual and opens only entry-today
    root.querySelector('[data-behavior-target="today-summary-toggle"]').click();
    expect(getOpenKeys('[data-single-card-deck="entry"]')).toEqual(['entry-today']);

    // Opening idle timer collapses entry-today
    root.querySelector('[data-behavior-target="timer-idle-toggle"]').click();
    expect(getOpenKeys('[data-single-card-deck="entry"]')).toEqual(['entry-timer']);

    // 2. On #categories: exactly 1 open card at a time, switching tabs collapses previous card
    root.querySelector('#nav-categories').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-single-card-deck="categories"]')).toBeTruthy();
    });
    expect(getOpenKeys('[data-single-card-deck="categories"]')).toEqual(['category-overview']);
    expect(getCompactTabs('[data-single-card-deck="categories"]')).toEqual([
      { key: 'category-visual-tree', hasIcon: true, compactLabel: 'Arbre' },
      { key: 'category-tree-list', hasIcon: true, compactLabel: 'Liste' },
    ]);

    root.querySelector('[data-behavior-target="category-visual-tree-toggle"]').click();
    expect(getOpenKeys('[data-single-card-deck="categories"]')).toEqual(['category-visual-tree']);

    root.querySelector('[data-behavior-target="category-list-card-toggle"]').click();
    expect(getOpenKeys('[data-single-card-deck="categories"]')).toEqual(['category-tree-list']);

    // 3. On #data: exactly 1 open card at a time
    window.location.hash = '#data';
    await vi.waitFor(() => {
      expect(root.querySelector('[data-single-card-deck="data"]')).toBeTruthy();
    });
    expect(getOpenKeys('[data-single-card-deck="data"]')).toEqual(['data-card']);
    expect(getCompactTabs('[data-single-card-deck="data"]')).toEqual([
      { key: 'trash-card', hasIcon: true, compactLabel: 'Corbeille' },
    ]);

    root.querySelector('[data-behavior-target="trash-card-toggle"]').click();
    expect(getOpenKeys('[data-single-card-deck="data"]')).toEqual(['trash-card']);
    expect(getCompactTabs('[data-single-card-deck="data"]')).toEqual([
      { key: 'data-card', hasIcon: true, compactLabel: 'Données' },
    ]);

    ui.destroy();
    root.remove();
  });

  it('shows only one open card at a time on multi-card pages and renders others as compact icon + label tabs', async () => {
    window.location.hash = '#entry';
    const root = document.createElement('div');
    document.body.appendChild(root);
    const app = await createAppState();
    app.state.entries = [
      { id: 's1', activity: 'Lecture', categoryId: 'loisirs', date: today(), start: '10:00', end: '10:30', mins: 30 },
    ];
    await app.persist();

    const ui = createUI({
      root,
      state: app.state,
      stateManager: app.stateManager,
      persist: app.persist,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    // 1. On #entry: exactly 1 open card (entry-search), 3 compact icon+text tabs
    const getOpenKeys = (deckSelector) => {
      const deck = root.querySelector(deckSelector);
      if (!deck) return [];
      return [...deck.querySelectorAll(':scope > .collapsible-card')]
        .filter((el) => el.dataset.collapsed === 'false')
        .map((el) => el.dataset.collapsibleKey);
    };
    const getCompactTabs = (deckSelector) => {
      const deck = root.querySelector(deckSelector);
      if (!deck) return [];
      return [...deck.querySelectorAll(':scope > .collapsible-card[data-collapsed="true"]')].map((el) => ({
        key: el.dataset.collapsibleKey,
        hasIcon: Boolean(el.querySelector('.collapsible-card-icon svg')),
        compactLabel: el.querySelector('.collapsible-card-compact-label')?.textContent || '',
      }));
    };

    expect(getOpenKeys('[data-single-card-deck="entry"]')).toEqual(['entry-search']);
    expect(getCompactTabs('[data-single-card-deck="entry"]')).toEqual([
      { key: 'entry-timer', hasIcon: true, compactLabel: 'Chrono' },
      { key: 'entry-today', hasIcon: true, compactLabel: 'Aujourd’hui' },
      { key: 'entry-manual', hasIcon: true, compactLabel: 'Saisie' },
    ]);

    // Opening manual entry collapses entry-search and keeps only 1 open card
    root.querySelector('[data-behavior-target="entry-manual-toggle"]').click();
    expect(getOpenKeys('[data-single-card-deck="entry"]')).toEqual(['entry-manual']);
    expect(getCompactTabs('[data-single-card-deck="entry"]').some((t) => t.key === 'entry-search' && t.hasIcon && t.compactLabel === 'Recherche')).toBe(true);

    // Opening today summary collapses entry-manual and opens only entry-today
    root.querySelector('[data-behavior-target="today-summary-toggle"]').click();
    expect(getOpenKeys('[data-single-card-deck="entry"]')).toEqual(['entry-today']);

    // Opening idle timer collapses entry-today
    root.querySelector('[data-behavior-target="timer-idle-toggle"]').click();
    expect(getOpenKeys('[data-single-card-deck="entry"]')).toEqual(['entry-timer']);

    // 2. On #categories: exactly 1 open card at a time, switching tabs collapses previous card
    root.querySelector('#nav-categories').click();
    await vi.waitFor(() => {
      expect(root.querySelector('[data-single-card-deck="categories"]')).toBeTruthy();
    });
    expect(getOpenKeys('[data-single-card-deck="categories"]')).toEqual(['category-overview']);
    expect(getCompactTabs('[data-single-card-deck="categories"]')).toEqual([
      { key: 'category-visual-tree', hasIcon: true, compactLabel: 'Arbre' },
      { key: 'category-tree-list', hasIcon: true, compactLabel: 'Liste' },
    ]);

    root.querySelector('[data-behavior-target="category-visual-tree-toggle"]').click();
    expect(getOpenKeys('[data-single-card-deck="categories"]')).toEqual(['category-visual-tree']);

    root.querySelector('[data-behavior-target="category-list-card-toggle"]').click();
    expect(getOpenKeys('[data-single-card-deck="categories"]')).toEqual(['category-tree-list']);

    // 3. On #data: exactly 1 open card at a time
    window.location.hash = '#data';
    await vi.waitFor(() => {
      expect(root.querySelector('[data-single-card-deck="data"]')).toBeTruthy();
    });
    expect(getOpenKeys('[data-single-card-deck="data"]')).toEqual(['data-card']);
    expect(getCompactTabs('[data-single-card-deck="data"]')).toEqual([
      { key: 'trash-card', hasIcon: true, compactLabel: 'Corbeille' },
    ]);

    root.querySelector('[data-behavior-target="trash-card-toggle"]').click();
    expect(getOpenKeys('[data-single-card-deck="data"]')).toEqual(['trash-card']);
    expect(getCompactTabs('[data-single-card-deck="data"]')).toEqual([
      { key: 'data-card', hasIcon: true, compactLabel: 'Données' },
    ]);

    ui.destroy();
    root.remove();
  });
});
