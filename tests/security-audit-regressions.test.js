import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getDescendants, validateCategoryTree } from '../src/core/category-tree.js';
import { validateImportData } from '../src/core/validation.js';
import { buildExportCsv, escapeCsvCell, parseImportPayload } from '../src/core/import-export.js';
import {
  chunkSyncPayload,
  createChunkReassembler,
  createP2PSyncManager,
  decodeSignalToken,
  encodeSignalToken,
} from '../src/core/sync/p2p-sync.js';
import { mergeSyncPayloads, parseSyncPayload } from '../src/core/sync/crdt-merge.js';
import { DriveConflictError, syncWithGoogleDrive } from '../src/core/sync/drive-sync.js';
import {
  STORAGE_KEYS,
  appendBehaviorEvent,
  clearAllData,
  countBehaviorEvents,
  getValue,
  setValue,
} from '../src/core/storage.js';
import { performCompleteLocalDataReset } from '../src/core/data-reset.js';
import { getSessionId, getUserId } from '../src/core/behavior/ids.js';
import { getBehaviorTracking, initBehaviorTracking, resetBehaviorTracking } from '../src/core/behavior/index.js';
import { createAppState } from '../src/app-state.js';
import { createUI } from '../src/ui.js';
import { DEFAULT_CATEGORIES } from '../src/core/model.js';
import {
  PERIODS,
  aggregateCategoryBreakdown,
  buildDailyAgendaDataset,
  calculateDashboardStats,
} from '../src/core/statistics.js';
import { buildTodaySummary } from '../src/state/today-summary.js';
import { splitTimeEntryState } from '../src/state/entry-actions.js';
import { attachNavigationContextToEntries } from '../src/core/entry-provenance.js';
import { renderCustomChart } from '../src/charts/custom-charts.js';

function createFakeRtcPair() {
  const peers = [];
  class FakePeerConnection {
    constructor() {
      this.iceGatheringState = 'complete';
      this.localDescription = null;
      this.remoteDescription = null;
      this.ondatachannel = null;
      this._channel = null;
      this._partner = null;
      peers.push(this);
      if (peers.length === 2) {
        peers[0]._partner = peers[1];
        peers[1]._partner = peers[0];
      }
    }
    createDataChannel(label) {
      this._channel = {
        label,
        readyState: 'connecting',
        onopen: null,
        onmessage: null,
        onclose: null,
        onerror: null,
        send: (msg) => {
          this._partner?._channel?.onmessage?.({ data: msg });
        },
        close: () => {
          this._channel.readyState = 'closed';
        },
      };
      return this._channel;
    }
    async createOffer() {
      return { type: 'offer', sdp: 'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\n' };
    }
    async createAnswer() {
      return { type: 'answer', sdp: 'v=0\r\no=- 3 4 IN IP4 127.0.0.1\r\n' };
    }
    async setLocalDescription(desc) {
      this.localDescription = desc;
    }
    async setRemoteDescription(desc) {
      this.remoteDescription = desc;
      if (desc.type === 'answer' && this._partner) {
        const remoteDc = {
          label: 'timetracker-sync',
          readyState: 'open',
          onopen: null,
          onmessage: null,
          onclose: null,
          onerror: null,
          send: (msg) => {
            this._channel?.onmessage?.({ data: msg });
          },
          close: () => {
            remoteDc.readyState = 'closed';
          },
        };
        this._partner._channel = remoteDc;
        this._partner.ondatachannel?.({ channel: remoteDc });
        remoteDc.onopen?.();
        this._channel.readyState = 'open';
        this._channel.onopen?.();
      }
    }
    close() {}
  }
  return () => new FakePeerConnection();
}

describe('Security & Functional Audit Regressions', () => {
  beforeEach(async () => {
    resetBehaviorTracking();
    await clearAllData();
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.location.hash = '';
    document.body.innerHTML = '';
  });

  describe('B. Import & Category/Template Tree Validation', () => {
    it('prevents infinite loops in getDescendants() and rejects cyclic category trees', () => {
      const cyclic = [
        { id: 'c1', label: 'A', color: '#111111', parentId: 'c2' },
        { id: 'c2', label: 'B', color: '#222222', parentId: 'c1' },
        { id: 'c3', label: 'C', color: '#333333', parentId: 'c2' },
      ];

      const desc = getDescendants(cyclic, 'c1');
      expect(desc.map(c => c.id).sort()).toEqual(['c2', 'c3']);
      expect(validateCategoryTree(cyclic)).toBe(false);
      expect(validateCategoryTree([
        { id: 'orphan', label: 'Orphan', color: '#111111', parentId: 'missing-parent' },
      ])).toBe(false);
      expect(() => validateImportData({
        categories: [
          { id: 'orphan', label: 'Orphan', color: '#111111', parentId: 'missing-parent' },
        ],
        entries: [],
        savedActivities: [],
      })).toThrow(/hiérarchie|cyclique/i);
    });

    it('rejects malformed, duplicate-ID, out-of-range, cyclic-template, and prototype-polluted imports', () => {
      expect(() => parseImportPayload(JSON.stringify({
        categories: [
          { id: 'dup', label: 'One', color: '#000000', parentId: null },
          { id: 'dup', label: 'Two', color: '#111111', parentId: null },
        ],
      }))).toThrow(/dupliqué/i);

      expect(() => parseImportPayload(JSON.stringify({
        categories: [
          { id: 'a', label: 'A', color: '#000000', parentId: 'b' },
          { id: 'b', label: 'B', color: '#111111', parentId: 'a' },
        ],
      }))).toThrow(/cyclique|cycle/i);

      expect(() => parseImportPayload(JSON.stringify({
        entries: [{ id: 'e1', activity: 'Bad', categoryId: null, date: '2026-12-01', start: '09:00', end: '10:00', mins: -5 }],
      }))).toThrow(/invalide/i);

      expect(() => validateImportData({
        entries: [{ id: 'e1', activity: 'Inf', categoryId: null, date: '2026-12-01', start: '09:00', end: '10:00', mins: Number.POSITIVE_INFINITY }],
        savedActivities: [],
        categories: [],
      })).toThrow(/invalide/i);

      expect(() => parseImportPayload('{"entries":[],"savedActivities":[],"categories":[],"__proto__":{"polluted":true}}'))
        .toThrow(/non sécurisée/i);

      expect(() => parseImportPayload(JSON.stringify({
        entries: [],
        savedActivities: [],
        categories: DEFAULT_CATEGORIES,
        activityTemplates: [
          { id: 't1', name: 'T1', steps: [{ activity: 'T2', templateId: 't2' }] },
          { id: 't2', name: 'T2', steps: [{ activity: 'T1', templateId: 't1' }] },
        ],
      }))).toThrow(/cycle/i);
    });
  });

  describe('C. P2P Sync Reassembler & Payload Hardening', () => {
    it('rejects malformed, mismatched-total, oversized, concurrent-overflow, expired, and poisoned chunks safely', () => {
      const onPayload = vi.fn();
      const onError = vi.fn();
      let nowMs = 1_000_000;
      const reassembler = createChunkReassembler(onPayload, {
        maxTransferBytes: 256,
        maxChunks: 4,
        maxConcurrentTransfers: 2,
        transferTtlMs: 1000,
        nowFn: () => nowMs,
        onError,
      });

      // Invalid frames never crash
      expect(reassembler('not-json')).toBe(false);
      expect(reassembler(JSON.stringify({ kind: 'sync-chunk', transferId: 'bad', index: -1, total: 2, data: 'x' }))).toBe(false);
      expect(reassembler(JSON.stringify({ kind: 'sync-chunk', transferId: 'bad2', index: 0, total: 10, data: 'x' }))).toBe(false);
      expect(reassembler(JSON.stringify({ kind: 'sync-chunk', transferId: 'bad3', index: 0, total: 1, data: 'y'.repeat(300) }))).toBe(false);

      // Mismatched total rejected
      expect(reassembler(JSON.stringify({ kind: 'sync-chunk', transferId: 'mix', index: 0, total: 2, data: '{"a":' }))).toBe(true);
      expect(reassembler(JSON.stringify({ kind: 'sync-chunk', transferId: 'mix', index: 1, total: 3, data: '1}' }))).toBe(false);
      expect(reassembler.getPendingCount()).toBe(0);

      // Concurrent cap rejects additional simultaneous transfers cleanly, and expires stale transfers after TTL
      expect(reassembler(JSON.stringify({ kind: 'sync-chunk', transferId: 'c1', index: 0, total: 2, data: '{"x":' }))).toBe(true);
      expect(reassembler(JSON.stringify({ kind: 'sync-chunk', transferId: 'c2', index: 0, total: 2, data: '{"y":' }))).toBe(true);
      expect(reassembler(JSON.stringify({ kind: 'sync-chunk', transferId: 'c3', index: 0, total: 2, data: '{"z":' }))).toBe(false);
      expect(reassembler.getPendingCount()).toBe(2);

      nowMs += 2000;
      expect(reassembler(JSON.stringify({ kind: 'sync-chunk', transferId: 'c4', index: 0, total: 2, data: '{"w":' }))).toBe(true);
      expect(reassembler.getPendingCount()).toBe(1);
      reassembler.clear();
      expect(reassembler.getPendingCount()).toBe(0);

      // Completed poisoned payload (prototype pollution) is rejected before delivery
      const poisoned = '{"__proto__":{"x":1},"entries":[]}';
      const chunks = chunkSyncPayload({ entries: [], categories: DEFAULT_CATEGORIES }, 64, 'safe-check');
      expect(chunks.length).toBeGreaterThan(0);
      expect(reassembler(JSON.stringify({ kind: 'sync-chunk', transferId: 'poison', index: 0, total: 1, data: poisoned }))).toBe(false);
      expect(onPayload).not.toHaveBeenCalled();
      expect(onError).toHaveBeenCalled();

      // Oversized signaling token rejected
      const okToken = encodeSignalToken({ type: 'offer', sdp: 'v=0\r\n' });
      expect(decodeSignalToken(okToken).type).toBe('offer');
      expect(() => decodeSignalToken(`TT1:${'A'.repeat(70000)}`)).toThrow(/volumineux/i);
    });
  });

  describe('D. CSV Formula Injection Protection', () => {
    it('escapes formula triggers (=, +, -, @, tab, CR, spaced =) cleanly while preserving CSV formatting', () => {
      expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
      expect(escapeCsvCell('+1+1')).toBe("'+1+1");
      expect(escapeCsvCell('-cmd|"/C calc"!A0')).toBe('"\'-cmd|""/C calc""!A0"');
      expect(escapeCsvCell('@SUM(1,2)')).toBe('"\'@SUM(1,2)"');
      expect(escapeCsvCell('\t=2+2')).toBe("'\t=2+2");
      expect(escapeCsvCell('\r=2+2')).toBe('"\'\r=2+2"');
      expect(escapeCsvCell('  =HYPERLINK("http://evil")')).toBe('"\'  =HYPERLINK(""http://evil"")"');

      const csv = buildExportCsv({
        categories: DEFAULT_CATEGORIES,
        entries: [
          {
            id: 'csv-1',
            date: '2026-12-01',
            start: '09:00',
            end: '10:00',
            mins: 60,
            activity: '=CMD()',
            categoryId: 'travail',
            content: '+malicious',
          },
        ],
      });
      expect(csv).toContain("'=CMD()");
      expect(csv).toContain("'+malicious");
      expect(csv.startsWith('\uFEFFDate,')).toBe(true);
    });
  });

  describe('E. Complete Local Data Reset (IndexedDB kv + behavior-events + identifiers + UI clearData)', () => {
    it('wipes kv, behavior-events, sync tombstones, and behavior identifiers without deleting unrelated external localStorage', async () => {
      window.localStorage.setItem('external-unrelated-key', 'keep-me');
      window.localStorage.setItem('time-analytics-consent', 'true');

      initBehaviorTracking({ root: document.body, patternDetectionIntervalMs: 0 });
      const uid = getUserId();
      const sid = getSessionId();
      await appendBehaviorEvent({
        id: 'ev-1',
        type: 'click',
        timestamp: Date.now(),
        userId: uid,
        sessionId: sid,
      });
      await setValue(STORAGE_KEYS.entries, [
        { id: 'e-old', activity: 'Old', categoryId: 'travail', date: '2026-12-01', start: '09:00', end: '10:00', mins: 60 },
      ]);
      expect(await countBehaviorEvents()).toBe(1);

      const app = await createAppState();
      const prevDeviceId = app.getSyncMeta().deviceId;
      const authSignOut = vi.fn().mockResolvedValue(undefined);

      await performCompleteLocalDataReset({
        authClient: { signOut: authSignOut },
        resetSyncState: app.resetSyncState,
      });

      expect(authSignOut).toHaveBeenCalledTimes(1);
      expect(getBehaviorTracking()).toBeNull();
      expect(await countBehaviorEvents()).toBe(0);
      expect(await getValue(STORAGE_KEYS.entries, null)).toBeNull();
      expect(window.localStorage.getItem('time-tracker:behavior-user-id')).toBeNull();
      expect(window.sessionStorage.getItem('time-tracker:behavior-session-id')).toBeNull();
      expect(window.localStorage.getItem('external-unrelated-key')).toBe('keep-me');
      expect(app.getSyncMeta().deviceId).not.toBe(prevDeviceId);
    });

    it('clears all stores and resets UI state cleanly when clearData button is clicked', async () => {
      const root = document.createElement('div');
      document.body.appendChild(root);
      const app = await createAppState();
      app.state.entries = [
        { id: 'e-ui-1', activity: 'Dev', categoryId: 'travail', date: '2026-12-01', start: '09:00', end: '10:00', mins: 60 },
      ];
      app.state.activityTemplates = [
        { id: 'tpl-ui-1', name: 'Routine', steps: [{ activity: 'Dev', categoryId: 'travail' }] },
      ];
      await app.persist();

      await appendBehaviorEvent({
        id: 'ev-ui-1',
        type: 'click',
        timestamp: Date.now(),
        userId: getUserId(),
        sessionId: getSessionId(),
      });
      expect(await countBehaviorEvents()).toBe(1);

      const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
      const ui = createUI({
        root,
        state: app.state,
        stateManager: app.stateManager,
        persist: app.persist,
        resetSyncState: app.resetSyncState,
        authClient: { isConfigured: () => false, signOut: async () => {} },
      });

      root.querySelector('#nav-data')?.click();
      await vi.waitFor(() => {
        expect(root.querySelector('[data-behavior-target="data-clear"]')).toBeTruthy();
      });
      root.querySelector('[data-behavior-target="data-clear"]').click();

      await vi.waitFor(async () => {
        expect(app.state.entries).toHaveLength(0);
        expect(app.state.activityTemplates).toHaveLength(0);
        expect(await countBehaviorEvents()).toBe(0);
        const persistedTombstones = await getValue(STORAGE_KEYS.syncTombstones, {});
        expect(persistedTombstones.entries || {}).toEqual({});
      });

      confirmSpy.mockRestore();
      ui.destroy();
    });
  });

  describe('3A. Agenda Active Timers, Cross-Midnight & Plage active', () => {
    it('splits activeTimer across midnight, handles parallel activeAsyncTimers without double counting, and centers Plage active', () => {
      const refDate = '2026-12-02';
      const nowTs = new Date(`${refDate}T09:30:00`).getTime();
      const crossStartTs = new Date('2026-12-01T23:15:00').getTime();
      const asyncStartTs = new Date(`${refDate}T08:45:00`).getTime();

      const dataset = buildDailyAgendaDataset({
        entries: [
          { id: 'already-done', activity: 'Déjà sauvé', categoryId: 'travail', date: refDate, start: '07:30', end: '08:00', mins: 30 },
        ],
        categories: DEFAULT_CATEGORIES,
        period: PERIODS.DAYS_7,
        refDate,
        nowTs,
        activeTimer: {
          id: 'live-main',
          activity: 'Veille de nuit',
          categoryId: 'etude',
          date: '2026-12-01',
          startTime: '23:15',
          startTs: crossStartTs,
        },
        activeAsyncTimers: [
          {
            id: 'live-async-1',
            activity: 'Lessive',
            categoryId: 'autre',
            date: refDate,
            startTime: '08:45',
            startTs: asyncStartTs,
            isAsync: true,
          },
          // Duplicate entry that must NOT be double counted
          {
            id: 'live-main',
            activity: 'Veille de nuit',
            categoryId: 'etude',
            date: '2026-12-01',
            startTime: '23:15',
            startTs: crossStartTs,
          },
        ],
        fullDay: false,
      });

      // Two day columns created from midnight-crossing active timer
      expect(dataset.columns.map(c => c.date)).toEqual(['2026-12-01', '2026-12-02']);
      const dec1Items = dataset.columns[0].items;
      expect(dec1Items).toHaveLength(1);
      expect(dec1Items[0].start).toBe('23:15');
      expect(dec1Items[0].end).toBe('00:00');
      expect(dec1Items[0].isLive).toBe(true);

      const dec2Live = dataset.items.filter(i => i.isLive);
      expect(dec2Live.map(i => i.activity).sort()).toEqual(['Lessive', 'Veille de nuit']);
      expect(dataset.liveCount).toBe(2);
      expect(dataset.sessionCount).toBe(1);
      // Recorded minutes don't double-count live timers
      expect(dataset.totalMinutes).toBe(30);

      // Plage active centers focused window when entries fall within midday hours
      const afternoonDs = buildDailyAgendaDataset({
        entries: [
          { id: 'mid-1', activity: 'Sprint', categoryId: 'travail', date: refDate, start: '13:00', end: '15:00', mins: 120 },
        ],
        categories: DEFAULT_CATEGORIES,
        period: PERIODS.TODAY,
        refDate,
        nowTs: new Date(`${refDate}T16:00:00`).getTime(),
        fullDay: false,
      });
      expect(afternoonDs.startHour).toBe(11);
      expect(afternoonDs.endHour).toBe(17);

      const host = document.createElement('div');
      renderCustomChart(host, afternoonDs, 'agenda');
      expect(host.querySelectorAll('[data-agenda-hour]')).toHaveLength(6);
      expect(host.querySelector('[data-behavior-target="agenda-toggle-fullday"]')?.textContent).toBe('00h–24h');
    });
  });

  describe('3B. Templates Sync across CRDT, Drive & P2P', () => {
    it('preserves and converges activity templates across CRDT merge, Google Drive sync, and P2P WebRTC', async () => {
      const tplLocal = {
        id: 'tpl-1',
        name: 'Routine Matin',
        steps: [{ id: 's1', activity: 'Lecture', categoryId: 'etude', targetMins: 25 }],
        updatedAt: 500,
      };
      const tplRemote = {
        id: 'tpl-2',
        name: 'Routine Soir',
        steps: [{ id: 's2', activity: 'Bilan', categoryId: 'travail', targetMins: 15 }],
        updatedAt: 900,
      };

      const crdtMerged = mergeSyncPayloads(
        { entries: [], activities: [], categories: DEFAULT_CATEGORIES, templates: [tplLocal] },
        { entries: [], activities: [], categories: DEFAULT_CATEGORIES, templates: [tplRemote] }
      );
      expect(crdtMerged.templates.map(t => t.id)).toEqual(['tpl-2', 'tpl-1']);
      expect(parseSyncPayload(JSON.stringify({ entries: [], categories: DEFAULT_CATEGORIES, templates: [tplLocal] })).templates).toHaveLength(1);

      // Drive sync round-trip including templates
      const authClient = { ensureAccessToken: vi.fn().mockResolvedValue('tok-tpl') };
      const remoteBody = JSON.stringify({
        version: 1,
        deviceId: 'remote',
        entries: [],
        activities: [],
        categories: DEFAULT_CATEGORIES,
        templates: [tplRemote],
        tombstones: {},
      });
      const fetchImpl = vi.fn()
        .mockResolvedValueOnce({ ok: true, json: async () => ({ files: [{ id: 'f-tpl', name: 'timetracker-sync.json' }] }) })
        .mockResolvedValueOnce({ ok: true, headers: new Headers({ etag: '"v1"' }), text: async () => remoteBody })
        .mockResolvedValueOnce({ ok: true, headers: new Headers({ etag: '"v2"' }), json: async () => ({ id: 'f-tpl' }) });

      let localTemplates = [tplLocal];
      const driveRes = await syncWithGoogleDrive({
        authClient,
        fetchImpl,
        getLocalPayload: () => ({
          deviceId: 'local',
          entries: [],
          activities: [],
          categories: DEFAULT_CATEGORIES,
          templates: localTemplates,
          tombstones: {},
        }),
        applyMergedPayload: async (merged) => {
          localTemplates = merged.templates;
        },
      });
      expect(driveRes.counts.templates).toBe(2);
      expect(localTemplates.map(t => t.id)).toEqual(['tpl-2', 'tpl-1']);

      // P2P sync round-trip including templates
      const rtcFactory = createFakeRtcPair();
      let stateA = { deviceId: 'A', entries: [], activities: [], categories: DEFAULT_CATEGORIES, templates: [tplLocal], tombstones: {} };
      let stateB = { deviceId: 'B', entries: [], activities: [], categories: DEFAULT_CATEGORIES, templates: [tplRemote], tombstones: {} };
      const peerA = createP2PSyncManager({
        rtcFactory,
        getLocalPayload: () => stateA,
        applyMergedPayload: async (m) => { stateA = { ...stateA, ...m }; },
      });
      const peerB = createP2PSyncManager({
        rtcFactory,
        getLocalPayload: () => stateB,
        applyMergedPayload: async (m) => { stateB = { ...stateB, ...m }; },
      });
      const offer = await peerA.createOffer();
      const answer = await peerB.acceptOfferAndCreateAnswer(offer);
      await peerA.acceptAnswer(answer);
      await new Promise(r => setTimeout(r, 20));
      expect(stateA.templates.map(t => t.id)).toEqual(['tpl-2', 'tpl-1']);
      expect(stateB.templates.map(t => t.id)).toEqual(['tpl-2', 'tpl-1']);
      peerA.disconnect();
      peerB.disconnect();
    });
  });

  describe('3C. Double-Counting Prevention, Provenance & Navigation Context Preservation', () => {
    it('excludes automatic Windows/app observations from totals while keeping primary parallel isAsync work and browser context intact', () => {
      const refDate = '2026-12-02';
      const primaryEntry = {
        id: 'work-1',
        activity: 'Développement',
        categoryId: 'travail',
        date: refDate,
        start: '09:00',
        end: '11:00',
        mins: 120,
        entryKind: 'primary',
        provenance: { kind: 'primary', source: 'manual' },
      };
      const parallelEntry = {
        id: 'async-1',
        activity: 'Lessive',
        categoryId: 'autre',
        date: refDate,
        start: '09:30',
        end: '10:00',
        mins: 30,
        isAsync: true,
        entryKind: 'primary',
      };
      const windowsObs = {
        id: 'win-1',
        activity: 'VS Code',
        categoryId: 'travail',
        date: refDate,
        start: '09:05',
        end: '10:55',
        mins: 110,
        entryKind: 'app_observation',
        provenance: { kind: 'app_observation', source: 'timetracker-windows', appName: 'Code.exe', automatic: true },
      };
      const browserAppUsage = {
        id: 'app-use-1',
        activity: 'TimeTracker Web',
        categoryId: 'travail',
        date: refDate,
        start: '10:00',
        end: '10:20',
        mins: 20,
        appUsage: true,
      };

      // Attach browser navigation visits to primaryEntry without inflating minutes
      const attached = attachNavigationContextToEntries(
        [primaryEntry, parallelEntry, windowsObs, browserAppUsage],
        [
          {
            url: 'https://developer.mozilla.org/fr/docs/Web/API/IndexedDB_API',
            title: 'IndexedDB API',
            visitedAt: `${refDate}T09:40:00`,
          },
          {
            url: 'javascript:alert(1)',
            title: 'XSS Blocked',
            visitedAt: `${refDate}T09:45:00`,
          },
        ]
      );
      expect(attached.attachedCount).toBe(1);
      const updatedPrimary = attached.entries.find(e => e.id === 'work-1');
      expect(updatedPrimary.mins).toBe(120);
      expect(updatedPrimary.navigationContext).toHaveLength(1);
      expect(updatedPrimary.navigationContext[0].domain).toBe('developer.mozilla.org');

      const entries = attached.entries;
      const stats = calculateDashboardStats(entries, DEFAULT_CATEGORIES, PERIODS.TODAY, null, refDate);
      expect(stats.totalMinutes).toBe(150); // 120 + 30 (excludes 110 + 20 observations)
      expect(stats.appObservationMinutes).toBe(130);

      const summary = buildTodaySummary({ entries, categories: DEFAULT_CATEGORIES, refDate });
      expect(summary.recordedMins).toBe(150);
      expect(summary.observationMins).toBe(130);

      // Split preserves provenance & navigationContext on split fragments
      const splitRes = splitTimeEntryState(
        { entries, activities: [] },
        { entryId: 'work-1', splitTime: '10:00', secondActivity: 'Revue PR', createMissingActivity: false }
      );
      expect(splitRes.firstEntry.entryKind).toBe('primary');
      expect(splitRes.firstEntry.provenance).toEqual({ kind: 'primary', source: 'manual' });
      expect(splitRes.firstEntry.navigationContext).toHaveLength(1);
      expect(splitRes.secondEntry.provenance).toEqual({ kind: 'primary', source: 'manual' });
    });

    it('preserves provenance, appUsage, isAsync, and navigationContext when editing an entry in the UI', async () => {
      const root = document.createElement('div');
      document.body.appendChild(root);
      const app = await createAppState();
      app.state.entries = [
        {
          id: 'edit-prov-1',
          activity: 'Audit Sécu',
          categoryId: 'travail',
          date: '2026-12-02',
          start: '14:00',
          end: '15:00',
          mins: 60,
          isAsync: true,
          viaTimer: true,
          entryKind: 'primary',
          provenance: { kind: 'primary', source: 'timer' },
          navigationContext: [
            { url: 'https://vitest.dev/guide/', title: 'Vitest Guide', domain: 'vitest.dev' },
          ],
        },
      ];
      app.state.editingEntryId = 'edit-prov-1';
      await app.persist();

      const ui = createUI({
        root,
        state: app.state,
        stateManager: app.stateManager,
        persist: app.persist,
        authClient: { isConfigured: () => false, signOut: async () => {} },
      });

      const form = root.querySelector('.entry-form');
      expect(form).toBeTruthy();
      expect(form.textContent).toContain('Vitest Guide');

      const activityInput = form.querySelector('[data-behavior-field="activity"]');
      activityInput.value = 'Audit Sécu (Finalisé)';
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

      await vi.waitFor(() => {
        expect(app.state.editingEntryId).toBeNull();
      });

      const saved = app.state.entries.find(e => e.id === 'edit-prov-1');
      expect(saved.activity).toBe('Audit Sécu (Finalisé)');
      expect(saved.isAsync).toBe(true);
      expect(saved.viaTimer).toBe(true);
      expect(saved.entryKind).toBe('primary');
      expect(saved.provenance).toEqual({ kind: 'primary', source: 'timer' });
      expect(saved.navigationContext).toEqual([
        { url: 'https://vitest.dev/guide/', title: 'Vitest Guide', domain: 'vitest.dev' },
      ]);

      ui.destroy();
    });
  });

  describe('3D & 4. Google Drive Optimistic Concurrency Control & Deep Tree Rollup', () => {
    it('retries with CRDT re-merge when PATCH receives HTTP 412 ETag conflict and succeeds without overwriting remote edits', async () => {
      const authClient = { ensureAccessToken: vi.fn().mockResolvedValue('tok-occ') };
      const remoteV1 = JSON.stringify({
        version: 1,
        deviceId: 'phone',
        entries: [{ id: 'e-r1', activity: 'Remote1', categoryId: 'travail', date: '2026-12-02', start: '08:00', end: '09:00', mins: 60, updatedAt: 100 }],
        activities: [],
        categories: DEFAULT_CATEGORIES,
        templates: [],
        tombstones: {},
      });
      const remoteV2 = JSON.stringify({
        version: 1,
        deviceId: 'phone',
        entries: [
          { id: 'e-r1', activity: 'Remote1', categoryId: 'travail', date: '2026-12-02', start: '08:00', end: '09:00', mins: 60, updatedAt: 100 },
          { id: 'e-r2', activity: 'Remote2', categoryId: 'sport', date: '2026-12-02', start: '18:00', end: '18:30', mins: 30, updatedAt: 300 },
        ],
        activities: [],
        categories: DEFAULT_CATEGORIES,
        templates: [],
        tombstones: {},
      });

      const fetchImpl = vi.fn()
        // Initial find
        .mockResolvedValueOnce({ ok: true, json: async () => ({ files: [{ id: 'f-occ', name: 'timetracker-sync.json' }] }) })
        // Attempt 1 download -> ETag v1
        .mockResolvedValueOnce({ ok: true, headers: new Headers({ etag: '"etag-v1"' }), text: async () => remoteV1 })
        // Attempt 1 PATCH (If-Match: "etag-v1") -> 412 conflict!
        .mockResolvedValueOnce({ ok: false, status: 412 })
        // Attempt 2 find -> gets updated metadata
        .mockResolvedValueOnce({ ok: true, json: async () => ({ files: [{ id: 'f-occ', name: 'timetracker-sync.json' }] }) })
        // Attempt 2 download -> ETag v2 with e-r2 included
        .mockResolvedValueOnce({ ok: true, headers: new Headers({ etag: '"etag-v2"' }), text: async () => remoteV2 })
        // Attempt 2 PATCH (If-Match: "etag-v2") -> 200 OK
        .mockResolvedValueOnce({ ok: true, headers: new Headers({ etag: '"etag-v3"' }), json: async () => ({ id: 'f-occ' }) });

      let finalMerged = null;
      const res = await syncWithGoogleDrive({
        authClient,
        fetchImpl,
        getLocalPayload: () => ({
          deviceId: 'desktop',
          entries: [{ id: 'e-l1', activity: 'Local1', categoryId: 'travail', date: '2026-12-02', start: '10:00', end: '11:00', mins: 60, updatedAt: 200 }],
          activities: [],
          categories: DEFAULT_CATEGORIES,
          templates: [],
          tombstones: {},
        }),
        applyMergedPayload: async (merged) => { finalMerged = merged; },
      });

      expect(res.hadRemote).toBe(true);
      expect(res.etag).toBe('"etag-v3"');
      expect(finalMerged.entries.map(e => e.id).sort()).toEqual(['e-l1', 'e-r1', 'e-r2']);
      expect(fetchImpl).toHaveBeenNthCalledWith(
        3,
        expect.any(String),
        expect.objectContaining({
          method: 'PATCH',
          headers: expect.objectContaining({ 'If-Match': '"etag-v1"' }),
        })
      );
      expect(fetchImpl).toHaveBeenNthCalledWith(
        6,
        expect.any(String),
        expect.objectContaining({
          method: 'PATCH',
          headers: expect.objectContaining({ 'If-Match': '"etag-v2"' }),
        })
      );

      // Exhausted retries throws DriveConflictError
      const alwaysConflictFetch = vi.fn()
        .mockResolvedValue({ ok: true, headers: new Headers({ etag: '"v1"' }), json: async () => ({ files: [{ id: 'f-occ' }] }), text: async () => remoteV1 });
      alwaysConflictFetch
        .mockResolvedValueOnce({ ok: true, json: async () => ({ files: [{ id: 'f-occ' }] }) })
        .mockResolvedValueOnce({ ok: true, headers: new Headers({ etag: '"v1"' }), text: async () => remoteV1 })
        .mockResolvedValueOnce({ ok: false, status: 412 })
        .mockResolvedValueOnce({ ok: true, json: async () => ({ files: [{ id: 'f-occ' }] }) })
        .mockResolvedValueOnce({ ok: true, headers: new Headers({ etag: '"v1"' }), text: async () => remoteV1 })
        .mockResolvedValueOnce({ ok: false, status: 412 });

      await expect(syncWithGoogleDrive({
        authClient,
        fetchImpl: alwaysConflictFetch,
        maxConflictRetries: 1,
        getLocalPayload: () => ({ deviceId: 'd', entries: [], activities: [], categories: DEFAULT_CATEGORIES, templates: [] }),
        applyMergedPayload: async () => {},
      })).rejects.toThrow(DriveConflictError);
    });

    it('computes deep nested category rollups accurately without redundant O(N^2) ancestor traversals', () => {
      const categories = [
        { id: 'root', label: 'Root', color: '#111111', parentId: null },
        { id: 'lvl1', label: 'Level 1', color: '#222222', parentId: 'root' },
        { id: 'lvl2', label: 'Level 2', color: '#333333', parentId: 'lvl1' },
        { id: 'lvl3', label: 'Level 3', color: '#444444', parentId: 'lvl2' },
      ];
      const entries = [
        { id: 'x1', activity: 'A', categoryId: 'root', date: '2026-12-02', start: '09:00', end: '09:30', mins: 30 },
        { id: 'x2', activity: 'B', categoryId: 'lvl3', date: '2026-12-02', start: '10:00', end: '11:00', mins: 60 },
        { id: 'x-obs', activity: 'Obs', categoryId: 'lvl3', date: '2026-12-02', start: '10:10', end: '10:40', mins: 30, entryKind: 'app_observation' },
      ];

      const agg = aggregateCategoryBreakdown(entries, categories);
      const byCat = new Map(agg.map(c => [c.id, c]));
      expect(byCat.get('root')).toMatchObject({ directMins: 30, totalMins: 90 });
      expect(byCat.get('lvl1')).toMatchObject({ directMins: 0, totalMins: 60 });
      expect(byCat.get('lvl3')).toMatchObject({ directMins: 60, totalMins: 60 });
    });
  });
});
