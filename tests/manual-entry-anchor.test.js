import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createUI } from '../src/ui.js';
import { createAppState } from '../src/app-state.js';
import { today } from '../src/core/time.js';
import { normalizeUiState, mergeUiState } from '../src/core/ui-state.js';
import {
  sortEntriesChronologically,
  getChronologicalLastEntry,
  applyEntryTimeAnchor,
} from '../src/state/entry-actions.js';
import { resetBehaviorTracking } from '../src/core/behavior/index.js';

describe('Manual entry chronological anchoring & auto-chain option', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetBehaviorTracking();
    window.location.hash = '#entry';
  });

  afterEach(() => {
    resetBehaviorTracking();
    vi.restoreAllMocks();
  });

  it('finds the true chronological last entry regardless of array order and handles midnight crossings', () => {
    const entries = [
      { id: 'early-added-last', activity: 'Emails', categoryId: 'travail', date: '2026-11-28', start: '08:00', end: '09:00', mins: 60 },
      { id: 'latest', activity: 'Atelier', categoryId: 'travail', date: '2026-11-28', start: '14:00', end: '15:30', mins: 90 },
      { id: 'mid', activity: 'Déjeuner', categoryId: 'autre', date: '2026-11-28', start: '12:00', end: '13:00', mins: 60 },
      { id: 'overnight-prev', activity: 'Lecture', categoryId: 'autre', date: '2026-11-27', start: '23:00', end: '01:00', mins: 120 },
    ];

    const sortedDesc = sortEntriesChronologically(entries, { descending: true });
    expect(sortedDesc.map(x => x.entry.id)).toEqual([
      'latest',
      'mid',
      'early-added-last',
      'overnight-prev',
    ]);

    const last = getChronologicalLastEntry(entries);
    expect(last?.entry.id).toBe('latest');
    expect(last?.bounds.endDate).toBe('2026-11-28');
    expect(last?.bounds.endTime).toBe('15:30');
  });

  it('computes start-as-end and end-as-start anchors and supports gap-filling without invalid ranges', () => {
    const first = { id: 'e1', activity: 'Matin', date: '2026-11-28', start: '09:00', end: '10:30', mins: 90 };
    const second = { id: 'e2', activity: 'Après-midi', date: '2026-11-28', start: '12:00', end: '13:30', mins: 90 };

    // Anchor end of first as start
    const afterFirst = applyEntryTimeAnchor({
      entry: first,
      anchorMode: 'end-as-start',
      currentDate: '2026-11-28',
      currentStart: '08:00',
      currentEnd: '14:00',
    });
    expect(afterFirst).toMatchObject({
      date: '2026-11-28',
      start: '10:30',
      end: '14:00',
    });

    // Then anchor start of second as end -> fills the exact gap 10:30..12:00
    const gapFilled = applyEntryTimeAnchor({
      entry: second,
      anchorMode: 'start-as-end',
      currentDate: afterFirst.date,
      currentStart: afterFirst.start,
      currentEnd: afterFirst.end,
    });
    expect(gapFilled).toMatchObject({
      date: '2026-11-28',
      start: '10:30',
      end: '12:00',
    });

    // Using start-as-end when currentStart >= target start adjusts start automatically
    const beforeFirst = applyEntryTimeAnchor({
      entry: first,
      anchorMode: 'start-as-end',
      currentDate: '2026-11-28',
      currentStart: '11:00',
      currentEnd: '12:00',
    });
    expect(beforeFirst).toMatchObject({
      date: '2026-11-28',
      start: '08:00',
      end: '09:00',
    });
  });

  it('normalizes and merges manualAutoChainLastEnd in ui-state', () => {
    expect(normalizeUiState().manualAutoChainLastEnd).toBe(false);
    expect(normalizeUiState({ manualAutoChainLastEnd: true }).manualAutoChainLastEnd).toBe(true);
    const merged = mergeUiState(undefined, { manualAutoChainLastEnd: true });
    expect(merged.manualAutoChainLastEnd).toBe(true);
  });

  it('anchors start/end from chosen entries in UI, enables default chronological last-end start, and persists across reload', async () => {
    const d = today();
    const appState1 = await createAppState();
    // Deliberately store out of chronological order
    appState1.state.entries = [
      { id: 'e-morning', activity: 'Emails', categoryId: 'travail', date: d, start: '08:00', end: '09:00', mins: 60 },
      { id: 'e-afternoon', activity: 'Atelier', categoryId: 'travail', date: d, start: '14:00', end: '15:30', mins: 90 },
      { id: 'e-midday', activity: 'Focus', categoryId: 'travail', date: d, start: '11:00', end: '12:00', mins: 60 },
    ];
    await appState1.persist();

    const root1 = document.createElement('div');
    document.body.appendChild(root1);

    const ui1 = createUI({
      root: root1,
      state: appState1.state,
      stateManager: appState1.stateManager,
      persist: () => appState1.persist(),
      authClient: { isConfigured: () => true, signOut: vi.fn() },
    });

    // Switch to manual entry mode
    root1.querySelector('[data-behavior-target="entry-mode-manual"]').click();

    const anchorSelect = root1.querySelector('[data-behavior-field="manual-anchor-entry"]');
    expect(anchorSelect).toBeTruthy();
    // Default selected reference entry is the chronological last one ('e-afternoon', 14:00-15:30)
    expect(anchorSelect.value).toBe('e-afternoon');

    // Fill gap between Focus (11:00-12:00) end and Atelier (14:00-15:30) start
    anchorSelect.value = 'e-midday';
    anchorSelect.dispatchEvent(new Event('change', { bubbles: true }));
    expect(root1.querySelector('[data-behavior-target="manual-anchor-end-as-start"]').textContent).toContain('12:00');
    root1.querySelector('[data-behavior-target="manual-anchor-end-as-start"]').click();
    expect(root1.querySelector('form.entry-form [data-behavior-field="start"]').value).toBe('12:00');

    anchorSelect.value = 'e-afternoon';
    anchorSelect.dispatchEvent(new Event('change', { bubbles: true }));
    expect(root1.querySelector('[data-behavior-target="manual-anchor-start-as-end"]').textContent).toContain('14:00');
    root1.querySelector('[data-behavior-target="manual-anchor-start-as-end"]').click();

    const form1 = root1.querySelector('form.entry-form');
    expect(form1.querySelector('[data-behavior-field="start"]').value).toBe('12:00');
    expect(form1.querySelector('[data-behavior-field="end"]').value).toBe('14:00');
    form1.querySelector('[data-behavior-field="activity"]').value = 'Déjeuner & Synthèse';
    form1.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await vi.waitFor(() => {
      expect(appState1.state.entries.some(e => e.activity === 'Déjeuner & Synthèse' && e.start === '12:00' && e.end === '14:00' && e.mins === 120)).toBe(true);
    });

    // Enable the default auto-chain option -> sets start to chronological last end (15:30)
    const chainCheckbox = root1.querySelector('[data-behavior-field="manual-chain-last-end"]');
    expect(chainCheckbox.checked).toBe(false);
    chainCheckbox.checked = true;
    chainCheckbox.dispatchEvent(new Event('change', { bubbles: true }));

    expect(root1.querySelector('form.entry-form [data-behavior-field="start"]').value).toBe('15:30');
    expect(appState1.state.uiState.manualAutoChainLastEnd).toBe(true);
    await appState1.persist();

    ui1.destroy();
    root1.remove();

    // Reload fresh app state from storage: option remains checked & start defaults to 15:30
    const appState2 = await createAppState();
    const root2 = document.createElement('div');
    document.body.appendChild(root2);

    const ui2 = createUI({
      root: root2,
      state: appState2.state,
      stateManager: appState2.stateManager,
      persist: () => appState2.persist(),
      authClient: { isConfigured: () => true, signOut: vi.fn() },
    });

    const form2 = root2.querySelector('form.entry-form');
    expect(form2.querySelector('[data-behavior-field="manual-chain-last-end"]').checked).toBe(true);
    expect(form2.querySelector('[data-behavior-field="start"]').value).toBe('15:30');

    // Recording 15:30 -> 16:15 automatically advances next default start to 16:15
    form2.querySelector('[data-behavior-field="activity"]').value = 'Revue finale';
    form2.querySelector('[data-behavior-field="end"]').value = '16:15';
    form2.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await vi.waitFor(() => {
      expect(appState2.state.entries.some(e => e.activity === 'Revue finale' && e.start === '15:30' && e.end === '16:15')).toBe(true);
      expect(root2.querySelector('form.entry-form [data-behavior-field="start"]').value).toBe('16:15');
    });

    ui2.destroy();
    root2.remove();
  });

  it('ignores appUsage entries when resolving the chronological last entry in domain and UI chaining', async () => {
    const d = today();
    const mixedEntries = [
      { id: 'work-1', activity: 'Développement', categoryId: 'travail', date: d, start: '09:00', end: '11:00', mins: 120 },
      { id: 'app-usage-later', activity: 'Temps passé sur TimeTracker', categoryId: 'autre', date: d, start: '11:00', end: '18:30', mins: 450, appUsage: true },
    ];

    const last = getChronologicalLastEntry(mixedEntries);
    expect(last?.entry.id).toBe('work-1');
    expect(last?.bounds.endTime).toBe('11:00');

    const appState = await createAppState();
    appState.state.entries = mixedEntries;
    appState.state.uiState = mergeUiState(appState.state.uiState, { manualAutoChainLastEnd: true, entryFormMode: 'manual' });
    await appState.persist();

    const root = document.createElement('div');
    document.body.appendChild(root);
    const ui = createUI({
      root,
      state: appState.state,
      stateManager: appState.stateManager,
      persist: () => appState.persist(),
    });

    await vi.waitFor(() => {
      const form = root.querySelector('form.entry-form');
      expect(form).toBeTruthy();
      // Default start chains to 11:00 (Développement), ignoring the 18:30 appUsage entry
      expect(form.querySelector('[data-behavior-field="start"]').value).toBe('11:00');
      const anchorSelect = form.querySelector('[data-behavior-field="manual-anchor-entry"]');
      expect(anchorSelect.options.length).toBe(1);
      expect(anchorSelect.value).toBe('work-1');
    });

    ui.destroy();
    root.remove();
  });
});

