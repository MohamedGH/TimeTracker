import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createUI } from '../src/ui.js';
import { createAppState } from '../src/app-state.js';
import { today } from '../src/core/time.js';
import { normalizeUiState, mergeUiState } from '../src/core/ui-state.js';
import {
  sanitizeExportFilename,
  buildExportCsv,
  executeExport,
} from '../src/core/import-export.js';
import { resetBehaviorTracking } from '../src/core/behavior/index.js';

describe('Export destination & filename selection', () => {
  const originalShowSaveFilePicker = window.showSaveFilePicker;
  const originalShowDirectoryPicker = window.showDirectoryPicker;
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  beforeEach(() => {
    window.localStorage.clear();
    resetBehaviorTracking();
    window.location.hash = '#data';
    URL.createObjectURL = vi.fn(() => 'blob:mock-export');
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    window.showSaveFilePicker = originalShowSaveFilePicker;
    window.showDirectoryPicker = originalShowDirectoryPicker;
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    resetBehaviorTracking();
    vi.restoreAllMocks();
  });

  it('sanitizes filenames cleanly and aligns extensions with chosen format', () => {
    expect(sanitizeExportFilename('mon/export:2026*', 'json', '2026-11-28')).toBe('mon-export-2026-.json');
    expect(sanitizeExportFilename('sauvegarde.json', 'csv', '2026-11-28')).toBe('sauvegarde.csv');
    expect(sanitizeExportFilename('   ', 'json', '2026-11-28')).toBe('carnet-du-temps-2026-11-28.json');
  });

  it('builds RFC-4180 CSV with UTF-8 BOM and escaped values', () => {
    const csv = buildExportCsv({
      categories: [{ id: 'travail', label: 'Travail, Projet' }],
      entries: [
        {
          id: 'e1',
          date: '2026-11-28',
          start: '09:00',
          end: '10:30',
          mins: 90,
          activity: 'Revue "Alpha"',
          categoryId: 'travail',
          viaTimer: true,
          content: 'Ligne 1\nLigne 2',
        },
      ],
    });
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Date,Début,Fin,Durée (min),Activité,Catégorie,En parallèle,Source,Note');
    expect(csv).toContain('"Revue ""Alpha"""');
    expect(csv).toContain('"Travail, Projet"');
    expect(csv).toContain('"Ligne 1\nLigne 2"');
  });

  it('executes picker, abort, iframe security fallback, directory handle, and clipboard exports', async () => {
    const written = [];
    const writable = {
      write: vi.fn(async (data) => { written.push(data); }),
      close: vi.fn(async () => {}),
    };
    const showSaveFilePicker = vi.fn(async () => ({
      name: 'choisi.json',
      createWritable: async () => writable,
    }));

    const pickerRes = await executeExport({
      content: '{"ok":true}',
      filename: 'backup.json',
      destination: 'picker',
      win: { showSaveFilePicker },
    });
    expect(pickerRes).toMatchObject({ status: 'saved', destination: 'picker', filename: 'choisi.json' });
    expect(written).toEqual(['{"ok":true}']);

    // Cancel picker -> returns cancelled without triggering download
    const clickSpy = vi.fn();
    const abortPicker = vi.fn(async () => {
      const err = new Error('User cancelled');
      err.name = 'AbortError';
      throw err;
    });
    const cancelRes = await executeExport({
      content: '{"ok":true}',
      filename: 'backup.json',
      destination: 'picker',
      win: { showSaveFilePicker: abortPicker },
      doc: { createElement: () => ({ click: clickSpy }) },
    });
    expect(cancelRes.status).toBe('cancelled');
    expect(clickSpy).not.toHaveBeenCalled();

    // Blocked picker in cross-origin iframe -> falls back cleanly to browser download
    const secPicker = vi.fn(async () => {
      const err = new Error('Cross origin sub frames');
      err.name = 'SecurityError';
      throw err;
    });
    const createdLinks = [];
    const fallbackRes = await executeExport({
      content: '{"ok":true}',
      filename: 'backup.json',
      destination: 'picker',
      win: { showSaveFilePicker: secPicker },
      doc: {
        createElement: () => {
          const el = { click: clickSpy };
          createdLinks.push(el);
          return el;
        },
      },
      urlApi: { createObjectURL: () => 'blob:fb', revokeObjectURL: vi.fn() },
    });
    expect(fallbackRes).toMatchObject({
      status: 'saved',
      destination: 'download',
      fallbackFrom: 'picker',
      filename: 'backup.json',
    });
    expect(createdLinks[0].download).toBe('backup.json');
    expect(clickSpy).toHaveBeenCalledTimes(1);

    // Directory handle export
    const dirWrites = [];
    const dirHandle = {
      name: 'MesBackups',
      queryPermission: async () => 'granted',
      getFileHandle: vi.fn(async () => ({
        createWritable: async () => ({
          write: async (d) => dirWrites.push(d),
          close: async () => {},
        }),
      })),
    };
    const dirRes = await executeExport({
      content: '{"dir":1}',
      filename: 'dans-dossier.json',
      destination: 'directory',
      directoryHandle: dirHandle,
    });
    expect(dirRes).toMatchObject({
      status: 'saved',
      destination: 'directory',
      locationLabel: 'MesBackups/dans-dossier.json',
    });
    expect(dirWrites).toEqual(['{"dir":1}']);

    // Clipboard export
    const clipMock = vi.fn(async () => {});
    const clipRes = await executeExport({
      content: '{"clip":1}',
      filename: 'clip.json',
      destination: 'clipboard',
      nav: { clipboard: { writeText: clipMock } },
    });
    expect(clipRes.destination).toBe('clipboard');
    expect(clipMock).toHaveBeenCalledWith('{"clip":1}');
  });

  it('normalizes exportFormat and exportDestination in ui-state', () => {
    expect(normalizeUiState()).toMatchObject({ exportFormat: 'json', exportDestination: null });
    const merged = mergeUiState(undefined, { exportFormat: 'csv', exportDestination: 'directory' });
    expect(merged).toMatchObject({ exportFormat: 'csv', exportDestination: 'directory' });
  });

  it('opens export destination modal in UI, saves to chosen directory/picker, and persists format & destination preference', async () => {
    const dirFiles = new Map();
    const pickerFiles = new Map();

    window.showDirectoryPicker = vi.fn(async () => ({
      name: 'SauvegardesPerso',
      queryPermission: async () => 'granted',
      getFileHandle: async (fileName) => ({
        createWritable: async () => ({
          write: async (content) => { dirFiles.set(fileName, content); },
          close: async () => {},
        }),
      }),
    }));

    window.showSaveFilePicker = vi.fn(async ({ suggestedName }) => ({
      name: suggestedName,
      createWritable: async () => ({
        write: async (content) => { pickerFiles.set(suggestedName, content); },
        close: async () => {},
      }),
    }));

    const appState1 = await createAppState();
    appState1.state.entries = [
      { id: 'e1', activity: 'Focus Deep', categoryId: 'travail', date: today(), start: '09:00', end: '10:00', mins: 60 },
    ];
    appState1.state.tab = 'data';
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

    // 1. Open export modal
    root1.querySelector('[data-behavior-target="data-export"]').click();
    let form = root1.querySelector('[data-behavior-form="export-form"]');
    expect(form).toBeTruthy();

    // Pick a custom folder & rename file
    form.querySelector('[data-behavior-target="export-pick-directory"]').click();
    await vi.waitFor(() => {
      expect(form.querySelector('[data-export-destination-option="directory"] .export-destination-desc').textContent).toContain('SauvegardesPerso');
    });
    form.querySelector('[data-behavior-field="export-filename"]').value = 'backup-perso';
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await vi.waitFor(() => {
      expect(dirFiles.has('backup-perso.json')).toBe(true);
      expect(root1.querySelector('[data-behavior-form="export-form"]')).toBeFalsy();
    });
    expect(JSON.parse(dirFiles.get('backup-perso.json')).entries[0].activity).toBe('Focus Deep');
    expect(root1.querySelector('.data-last-export-note')?.textContent).toContain('SauvegardesPerso/backup-perso.json');

    // 2. Re-open, switch to CSV & native Save As picker
    root1.querySelector('[data-behavior-target="data-export"]').click();
    form = root1.querySelector('[data-behavior-form="export-form"]');
    const fmtSelect = form.querySelector('[data-behavior-field="export-format"]');
    fmtSelect.value = 'csv';
    fmtSelect.dispatchEvent(new Event('change', { bubbles: true }));
    expect(form.querySelector('[data-behavior-field="export-filename"]').value).toBe(`carnet-du-temps-${today()}.csv`);

    const pickerRadio = form.querySelector('input[type="radio"][value="picker"]');
    pickerRadio.checked = true;
    pickerRadio.dispatchEvent(new Event('change', { bubbles: true }));
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await vi.waitFor(() => {
      expect(pickerFiles.has(`carnet-du-temps-${today()}.csv`)).toBe(true);
    });
    await appState1.persist();

    ui1.destroy();
    root1.remove();

    // 3. Reload fresh app state -> exportFormat ('csv') and exportDestination ('picker') survive reload
    const appState2 = await createAppState();
    const root2 = document.createElement('div');
    document.body.appendChild(root2);
    appState2.state.tab = 'data';
    const ui2 = createUI({
      root: root2,
      state: appState2.state,
      stateManager: appState2.stateManager,
      persist: () => appState2.persist(),
      authClient: { isConfigured: () => true, signOut: vi.fn() },
    });

    root2.querySelector('[data-behavior-target="data-export"]').click();
    const form2 = root2.querySelector('[data-behavior-form="export-form"]');
    expect(form2.querySelector('[data-behavior-field="export-format"]').value).toBe('csv');
    expect(form2.querySelector('input[type="radio"][value="picker"]').checked).toBe(true);

    ui2.destroy();
    root2.remove();
  });
});
