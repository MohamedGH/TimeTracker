import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  FEATURE_TOOLTIPS,
  resolveTooltipText,
  attachTooltip,
  createFeatureInfoButton,
  createTooltipController,
} from '../src/core/tooltips.js';

describe('tooltips catalog & controller', () => {
  let root;
  let controller;

  beforeEach(() => {
    document.body.innerHTML = '';
    root = document.createElement('div');
    document.body.appendChild(root);
    controller = createTooltipController(root);
  });

  afterEach(() => {
    controller?.destroy();
    document.body.innerHTML = '';
  });

  it('resolves catalog keys and literal strings safely', () => {
    expect(resolveTooltipText('nav.entry')).toBe(FEATURE_TOOLTIPS['nav.entry']);
    expect(resolveTooltipText('Texte personnalisé')).toBe('Texte personnalisé');
    expect(resolveTooltipText('', 'Secours')).toBe('Secours');
  });

  it('attaches data-tooltip and aria-description via attachTooltip', () => {
    const btn = document.createElement('button');
    attachTooltip(btn, 'entries.distanceSpeed');
    expect(btn.dataset.tooltip).toBe(FEATURE_TOOLTIPS['entries.distanceSpeed']);
    expect(btn.getAttribute('aria-description')).toBe(FEATURE_TOOLTIPS['entries.distanceSpeed']);
  });

  it('shows tooltip on hover/focus and migrates legacy native title attributes', () => {
    const legacyBtn = document.createElement('button');
    legacyBtn.title = 'Action héritée';
    legacyBtn.textContent = 'Ok';
    root.appendChild(legacyBtn);

    legacyBtn.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    const tip = document.getElementById('tt-global-tooltip');
    expect(tip).toBeTruthy();
    expect(tip.hidden).toBe(false);
    expect(tip.textContent).toBe('Action héritée');
    expect(legacyBtn.getAttribute('title')).toBeNull();
    expect(legacyBtn.dataset.tooltip).toBe('Action héritée');
    expect(legacyBtn.getAttribute('aria-describedby')).toBe('tt-global-tooltip');

    legacyBtn.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
    expect(tip.hidden).toBe(true);
    expect(legacyBtn.getAttribute('aria-describedby')).toBeNull();
  });

  it('pins and toggles floating popover on click for feature info buttons and dismisses on Escape', () => {
    const infoBtn = createFeatureInfoButton('search.info', 'Aide recherche');
    root.appendChild(infoBtn);

    infoBtn.click();
    const tip = document.getElementById('tt-global-tooltip');
    expect(tip.hidden).toBe(false);
    expect(tip.classList.contains('is-pinned')).toBe(true);
    expect(tip.textContent).toBe(FEATURE_TOOLTIPS['search.info']);
    expect(infoBtn.getAttribute('aria-expanded')).toBe('true');

    // Clicking again closes the pinned popover
    infoBtn.click();
    expect(tip.hidden).toBe(true);
    expect(infoBtn.getAttribute('aria-expanded')).toBe('false');

    // Re-open and close with Escape
    infoBtn.click();
    expect(tip.hidden).toBe(false);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(tip.hidden).toBe(true);
  });
});
