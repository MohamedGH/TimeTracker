import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createUI } from '../src/ui.js';
import { DEFAULT_CATEGORIES } from '../src/core/model.js';
import { DEVICE_TYPES, getNavigationProfile } from '../src/core/device-navigation.js';

function createState() {
  return {
    entries: [],
    activities: [],
    categories: DEFAULT_CATEGORIES.map(category => ({ ...category })),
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
  };
}

describe('command palette UI', () => {
  beforeEach(() => {
    window.localStorage.setItem('time-analytics-consent', 'false');
    window.location.hash = '#entry';
  });

  it('opens with Ctrl+K and navigates to the matching page', () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const state = createState();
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

    try {
      expect(root.querySelector('[data-command-palette-trigger]')).toBeTruthy();
      window.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'k',
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      }));
      expect(root.querySelector('[data-command-palette-dialog]')).toBeTruthy();

      const search = root.querySelector('.command-palette-input');
      search.value = 'ouvrir categories';
      search.dispatchEvent(new Event('input', { bubbles: true }));

      const result = root.querySelector('.command-palette-option');
      expect(result?.textContent).toContain('Ouvrir les catégories');
      result.click();

      expect(state.tab).toBe('categories');
      expect(root.querySelector('[data-command-palette-dialog]')).toBeNull();
    } finally {
      ui.destroy();
      root.remove();
    }
  });

  it('opens from the visible header action button on touch layouts', () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const state = createState();
    const ui = createUI({
      root,
      state,
      persist: vi.fn().mockResolvedValue(undefined),
      authClient: { isConfigured: () => true, signOut: vi.fn() },
      deviceNavControllerFactory: () => ({
        getProfile: () => getNavigationProfile(DEVICE_TYPES.MOBILE),
        destroy: vi.fn(),
      }),
    });

    try {
      root.querySelector('[data-command-palette-trigger]').click();
      expect(root.querySelector('[data-command-palette-dialog]')).toBeTruthy();
    } finally {
      ui.destroy();
      root.remove();
    }
  });
});
