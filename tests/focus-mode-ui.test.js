import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createUI } from '../src/ui.js';
import { createActiveTimer } from '../src/core/timer.js';
import { DEFAULT_CATEGORIES } from '../src/core/model.js';
import { DEVICE_TYPES, getNavigationProfile } from '../src/core/device-navigation.js';

function createState(withTimer = false) {
  const categories = DEFAULT_CATEGORIES.map(category => ({ ...category }));
  const now = Date.now();
  const start = new Date(now - 60_000);
  const date = [
    start.getFullYear(),
    String(start.getMonth() + 1).padStart(2, '0'),
    String(start.getDate()).padStart(2, '0'),
  ].join('-');
  const startTime = String(start.getHours()).padStart(2, '0') + ':' + String(start.getMinutes()).padStart(2, '0');

  return {
    entries: [],
    activities: [],
    categories,
    activeTimer: withTimer ? createActiveTimer({
      id: 'focus-test-timer',
      activity: 'Travail profond',
      categoryId: categories[0].id,
      startTs: now - 60_000,
      startTime,
      date,
    }) : null,
    pausedTimers: [],
    activeAsyncTimers: [],
    activeTemplateRun: null,
    authUser: null,
    tab: 'entry',
    period: '7',
    customStart: null,
    customEnd: null,
    editingEntryId: null,
    modal: null,
    error: null,
    notice: null,
  };
}

function mountFocusUi(withTimer = true) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const state = createState(withTimer);
  const ui = createUI({
    root,
    state,
    persist: vi.fn().mockResolvedValue(undefined),
    authClient: { isConfigured: () => true, signOut: vi.fn() },
    deviceNavControllerFactory: () => ({
      getProfile: () => getNavigationProfile(DEVICE_TYPES.DESKTOP),
      destroy: vi.fn(),
    }),
  });
  return { root, state, ui };
}

describe('focus mode UI', () => {
  beforeEach(() => {
    window.localStorage.setItem('time-analytics-consent', 'false');
    window.location.hash = '#entry';
  });

  it('opens the distraction-free view and keeps pause / resume working', async () => {
    const { root, state, ui } = mountFocusUi(true);
    try {
      root.querySelector('[data-focus-mode-open]').click();
      expect(root.dataset.focusMode).toBe('true');
      expect(root.querySelector('.focus-mode-activity').textContent).toBe('Travail profond');
      expect(root.querySelector('[data-focus-pause]')).toBeTruthy();
      expect(root.querySelector('nav.app-nav')).toBeNull();

      root.querySelector('[data-focus-pause]').click();
      await vi.waitFor(() => {
        expect(state.activeTimer).toBeNull();
        expect(root.querySelector('[data-focus-resume]')).toBeTruthy();
      });

      root.querySelector('[data-focus-resume]').click();
      await vi.waitFor(() => {
        expect(state.activeTimer?.activity).toBe('Travail profond');
        expect(root.querySelector('[data-focus-pause]')).toBeTruthy();
      });
    } finally {
      ui.destroy();
      root.remove();
    }
  });

  it('exits with Escape and restores the normal navigation shell', () => {
    const { root, ui } = mountFocusUi(true);
    try {
      root.querySelector('[data-focus-mode-open]').click();
      window.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      }));
      expect(root.dataset.focusMode).toBeUndefined();
      expect(root.querySelector('nav.app-nav')).toBeTruthy();
    } finally {
      ui.destroy();
      root.remove();
    }
  });
});
