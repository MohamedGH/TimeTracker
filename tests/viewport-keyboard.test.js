import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  computeViewportKeyboardMetrics,
  positionFloatingDropdown,
  disableNativeDatalistPopup,
  installViewportKeyboardManager,
} from '../src/core/viewport-keyboard.js';
import { clearAllData } from '../src/core/storage.js';
import { createAppState } from '../src/app-state.js';
import { createUI } from '../src/ui.js';

describe('Viewport & Keyboard protection for select / autocomplete controls', () => {
  beforeEach(async () => {
    await clearAllData();
    document.body.innerHTML = '';
    document.documentElement.className = '';
    document.documentElement.style.cssText = '';
    window.localStorage.setItem('time-analytics-consent', 'false');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
    document.documentElement.className = '';
    document.documentElement.style.cssText = '';
  });

  it('computes keyboard inset from visualViewport shrink and detects open keyboard', () => {
    const closed = computeViewportKeyboardMetrics({
      innerHeight: 800,
      visualViewport: { height: 800, offsetTop: 0 },
    });
    expect(closed.keyboardInsetBottom).toBe(0);
    expect(closed.viewportKeyboardDetected).toBe(false);

    const open = computeViewportKeyboardMetrics({
      innerHeight: 800,
      visualViewport: { height: 470, offsetTop: 0 },
    });
    expect(open.keyboardInsetBottom).toBe(330);
    expect(open.viewportHeight).toBe(470);
    expect(open.viewportKeyboardDetected).toBe(true);
  });

  it('flips floating suggestion dropdown upward (.is-drop-up) and clamps height when keyboard leaves limited space below', () => {
    const anchor = document.createElement('div');
    const dropdown = document.createElement('div');
    anchor.getBoundingClientRect = () => ({ top: 380, bottom: 424, height: 44, left: 0, right: 300, width: 300 });

    // Virtual keyboard shrinks visible height to 460px -> only 28px below anchor, 372px above
    const placement = positionFloatingDropdown(anchor, dropdown, {
      preferredMaxHeight: 240,
      minBelowForDown: 140,
      margin: 8,
      innerHeight: 800,
      visualViewport: { height: 460, offsetTop: 0 },
    });

    expect(placement.dropUp).toBe(true);
    expect(dropdown.classList.contains('is-drop-up')).toBe(true);
    expect(placement.maxHeight).toBe(240);
    expect(dropdown.style.maxHeight).toBe('240px');

    // When plenty of room exists below, places downward and clamps to spaceBelow
    anchor.getBoundingClientRect = () => ({ top: 80, bottom: 124, height: 44, left: 0, right: 300, width: 300 });
    const downPlacement = positionFloatingDropdown(anchor, dropdown, {
      preferredMaxHeight: 240,
      minBelowForDown: 140,
      margin: 8,
      innerHeight: 800,
      visualViewport: { height: 320, offsetTop: 0 },
    });

    expect(downPlacement.dropUp).toBe(false);
    expect(dropdown.classList.contains('is-drop-up')).toBe(false);
    expect(downPlacement.maxHeight).toBe(188);
    expect(dropdown.style.maxHeight).toBe('188px');
  });

  it('detaches native list popup on search and entry inputs while keeping datalist options in DOM', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    const app = await createAppState();
    app.state.activities = [
      { id: 'a1', label: 'Lecture', categoryId: 'etude', useCount: 3 },
    ];
    const ui = createUI({
      root,
      ...app,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    const searchInput = root.querySelector('[data-behavior-target="activity-chrono-search"]');
    const entryActInput = root.querySelector('[data-behavior-form="entry-form"] [data-behavior-field="activity"]');

    expect(searchInput.hasAttribute('list')).toBe(false);
    expect(searchInput.getAttribute('autocomplete')).toBe('off');
    expect(entryActInput.hasAttribute('list')).toBe(false);
    expect(entryActInput.getAttribute('autocomplete')).toBe('off');
    expect(root.querySelectorAll('datalist option').length).toBeGreaterThanOrEqual(1);

    // Focusing an unrelated input closes any open .cat-tree-search-suggestions
    const staleWrap = document.createElement('div');
    const staleDropdown = document.createElement('div');
    staleDropdown.className = 'cat-tree-search-suggestions';
    staleDropdown.hidden = false;
    staleWrap.appendChild(staleDropdown);
    root.appendChild(staleWrap);

    searchInput.focus();
    expect(staleDropdown.hidden).toBe(true);

    ui.destroy();
    root.remove();
  });

  it('installViewportKeyboardManager toggles is-keyboard-open and cleans up on destroy', () => {
    const root = document.createElement('div');
    root.dataset.deviceType = 'mobile';
    const input = document.createElement('input');
    input.type = 'text';
    root.appendChild(input);
    document.body.appendChild(root);

    const ctrl = installViewportKeyboardManager({ root });
    input.focus();
    expect(document.documentElement.classList.contains('is-keyboard-open')).toBe(true);
    expect(root.classList.contains('is-keyboard-open')).toBe(true);

    ctrl.destroy();
    expect(document.documentElement.classList.contains('is-keyboard-open')).toBe(false);
    expect(root.classList.contains('is-keyboard-open')).toBe(false);

    const probe = document.createElement('input');
    probe.setAttribute('list', 'dummy');
    disableNativeDatalistPopup(probe);
    expect(probe.hasAttribute('list')).toBe(false);
  });
});
