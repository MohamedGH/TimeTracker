import { describe, expect, it, beforeEach, vi } from 'vitest';
import { createUI } from '../src/ui.js';
import { DEFAULT_CATEGORIES } from '../src/core/model.js';
import { getValue, setValue, STORAGE_KEYS } from '../src/core/storage.js';
import { setConsentStatus } from '../src/core/analytics/consent.js';

describe('suggestion quality dashboard UI', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    setConsentStatus(false);
    window.location.hash = '#insights';
    await setValue(STORAGE_KEYS.suggestionFeedback, []);
  });

  it('renders local quality metrics and persists an explicit suggestion evaluation', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const categoryId = DEFAULT_CATEGORIES[0]?.id || null;
    const state = {
      entries: [
        { id: 'q1', activity: 'Lecture', categoryId, date: '2026-12-10', start: '08:00', end: '08:30', mins: 30 },
        { id: 'q2', activity: 'Lecture', categoryId, date: '2026-12-11', start: '08:00', end: '08:40', mins: 40 },
        { id: 'q3', activity: 'Lecture', categoryId, date: '2026-12-12', start: '08:00', end: '08:45', mins: 45 },
      ],
      activities: [],
      categories: DEFAULT_CATEGORIES.map(category => ({ ...category })),
      activeTimer: null,
      authUser: null,
      tab: 'insights',
      period: '7',
      shortcutCategoryFilter: 'all',
      customStart: null,
      customEnd: null,
      editingEntryId: null,
      modal: null,
      error: null,
      notice: null,
      uiState: { tab: 'insights' },
    };
    const ui = createUI({
      root,
      state,
      persist: vi.fn().mockResolvedValue(undefined),
      authClient: { isConfigured: () => false, signOut: vi.fn() },
    });

    await vi.waitFor(() => {
      expect(root.querySelector('.suggestion-quality-dashboard')).toBeTruthy();
      const feedbackButton = root.querySelector('.suggestion-feedback-button');
      expect(feedbackButton).toBeTruthy();
      expect(feedbackButton.disabled).toBe(false);
    });

    expect(root.querySelector('.suggestion-quality-stat__label')?.textContent).toBe('Suggestions évaluées');
    expect(root.querySelector('.habit-evolution-chart')).toBeTruthy();

    root.querySelector('.suggestion-feedback-button').click();

    await vi.waitFor(async () => {
      const records = await getValue(STORAGE_KEYS.suggestionFeedback, []);
      expect(records).toHaveLength(1);
      expect(records[0]).toMatchObject({
        source: 'personal',
        verdict: 'useful',
      });
      expect(['time_habit', 'frequent_activity']).toContain(records[0].kind);
      expect(JSON.stringify(records)).not.toContain('Lecture');
    });

    await vi.waitFor(() => {
      expect(root.textContent).toContain('Retour enregistré');
      expect(root.textContent).toContain('100 %');
    });

    const sourceFilter = root.querySelector('[aria-label="Filtrer les évaluations par source"]');
    const periodFilter = root.querySelector('[aria-label="Filtrer les retours sur une période"]');
    const habitsFilter = root.querySelector('[aria-label="Choisir la durée du graphique des habitudes"]');
    expect(sourceFilter).toBeTruthy();
    expect(periodFilter).toBeTruthy();
    expect(habitsFilter).toBeTruthy();

    sourceFilter.value = 'behavior';
    sourceFilter.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => {
      expect(root.querySelector('.suggestion-quality-stat__value')?.textContent).toBe('0');
    });

    sourceFilter.value = 'all';
    sourceFilter.dispatchEvent(new Event('change', { bubbles: true }));
    habitsFilter.value = '4';
    habitsFilter.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => {
      expect(root.querySelector('.habit-evolution-chart')?.style.gridTemplateColumns)
        .toBe('repeat(4, minmax(0, 1fr))');
      expect(root.textContent).toContain('4 semaines');
    });

    periodFilter.value = 'all';
    periodFilter.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => {
      expect(periodFilter.value).toBe('all');
    });

    ui.destroy();
    root.remove();
  });
  it('records a neutral deferral without counting it as a false positive', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const categoryId = DEFAULT_CATEGORIES[0]?.id || null;
    const state = {
      entries: [
        { id: 'defer-1', activity: 'Lecture', categoryId, date: '2026-12-10', start: '08:00', end: '08:30', mins: 30 },
        { id: 'defer-2', activity: 'Lecture', categoryId, date: '2026-12-11', start: '08:00', end: '08:40', mins: 40 },
        { id: 'defer-3', activity: 'Lecture', categoryId, date: '2026-12-12', start: '08:00', end: '08:45', mins: 45 },
      ],
      activities: [],
      categories: DEFAULT_CATEGORIES.map(category => ({ ...category })),
      activeTimer: null,
      authUser: null,
      tab: 'insights',
      period: '7',
      shortcutCategoryFilter: 'all',
      customStart: null,
      customEnd: null,
      editingEntryId: null,
      modal: null,
      error: null,
      notice: null,
      uiState: { tab: 'insights' },
    };
    const ui = createUI({
      root,
      state,
      persist: vi.fn().mockResolvedValue(undefined),
      authClient: { isConfigured: () => false, signOut: vi.fn() },
    });

    await vi.waitFor(() => {
      const deferButton = [...root.querySelectorAll('.suggestion-feedback-button')]
        .find(item => item.textContent === 'Pas maintenant');
      expect(deferButton).toBeTruthy();
      expect(deferButton.disabled).toBe(false);
    });

    const deferButton = [...root.querySelectorAll('.suggestion-feedback-button')]
      .find(item => item.textContent === 'Pas maintenant');
    deferButton.click();

    await vi.waitFor(async () => {
      const records = await getValue(STORAGE_KEYS.suggestionFeedback, []);
      expect(records).toHaveLength(1);
      expect(records[0].verdict).toBe('not_now');
      expect(root.textContent).toContain('1 suggestion(s) reportée(s)');
      expect(root.textContent).not.toContain('1 faux positif');
    });

    ui.destroy();
    root.remove();
  });

});
