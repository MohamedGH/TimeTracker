import { describe, it, expect } from 'vitest';
import {
  MILESTONE_PHASES,
  ensureMilestoneByLabel,
  expandEntriesByMilestones,
  computeMilestoneStatistics,
} from '../src/core/milestones.js';
import { coalesceNearbyEntries } from '../src/core/entry-coalesce.js';
import {
  addReferenceLink,
  removeReferenceLink,
  collectAvailableReferenceEntries,
  compareWithReferenceLinks,
} from '../src/core/reference-times.js';
import { buildAutomaticSessionComparison } from '../src/core/statistics.js';
import { createActiveTimer } from '../src/core/timer.js';
import { addDays } from '../src/core/time.js';

describe('Milestones / Jalons domain logic', () => {
  it('auto-creates missing milestones and reuses existing ones accent-insensitively', () => {
    const first = ensureMilestoneByLabel([], {
      label: 'Préparation matériel',
      defaultPhase: MILESTONE_PHASES.AVANT,
      nowMs: 1000,
    });
    expect(first.created).toBe(true);
    expect(first.milestone.label).toBe('Préparation matériel');
    expect(first.milestone.defaultPhase).toBe('avant');
    expect(first.milestones).toHaveLength(1);

    const second = ensureMilestoneByLabel(first.milestones, {
      label: 'preparation materiel',
      defaultPhase: MILESTONE_PHASES.PENDANT,
      nowMs: 2000,
    });
    expect(second.created).toBe(false);
    expect(second.milestone.id).toBe(first.milestone.id);
    expect(second.milestones).toHaveLength(1);
  });

  it('expands entries by milestones in chronological phase order (avant -> pendant -> apres)', () => {
    const catalog = [
      { id: 'ms-av', label: 'Checklist', color: '#8C6D3F' },
      { id: 'ms-pen', label: 'Point étape', color: '#3F7068' },
      { id: 'ms-ap', label: 'Bilan final', color: '#4A5A75' },
    ];

    const entries = [
      {
        id: 'e-plain',
        activity: 'Lecture',
        date: '2026-11-23',
        start: '08:00',
        end: '08:30',
        mins: 30,
      },
      {
        id: 'e-ms',
        activity: 'Développement',
        date: '2026-11-23',
        start: '09:00',
        end: '11:00',
        mins: 120,
        // Deliberately unsorted phases
        milestones: [
          { id: 'a3', milestoneId: 'ms-ap', phase: 'apres', atTime: '11:00' },
          { id: 'a1', milestoneId: 'ms-av', phase: 'avant', atTime: '08:55' },
          { id: 'a2', milestoneId: 'ms-pen', phase: 'pendant', atTime: '10:00' },
        ],
      },
    ];

    const expanded = expandEntriesByMilestones(entries, catalog);
    expect(expanded).toHaveLength(4);

    expect(expanded[0]).toMatchObject({
      kind: 'entry',
      isMilestoneSplit: false,
    });
    expect(expanded[0].entry.id).toBe('e-plain');

    expect(expanded.slice(1).map(r => r.milestoneAttachment.phase)).toEqual([
      'avant',
      'pendant',
      'apres',
    ]);
    expect(expanded.slice(1).map(r => r.milestoneAttachment.label)).toEqual([
      'Checklist',
      'Point étape',
      'Bilan final',
    ]);
    expect(expanded[1].milestoneIndex).toBe(0);
    expect(expanded[1].milestoneTotal).toBe(3);
    expect(expanded[3].milestoneIndex).toBe(2);
    expect(expanded[3].isMilestoneSplit).toBe(true);
  });

  it('computes per-milestone and per-phase statistics with optional phase filter', () => {
    const milestones = [
      { id: 'ms-1', label: 'Brief', color: '#8C6D3F' },
      { id: 'ms-2', label: 'Revue', color: '#3F7068' },
    ];
    const entries = [
      {
        id: 'e-1',
        activity: 'Code',
        date: '2026-11-23',
        start: '09:00',
        end: '10:00',
        mins: 60,
        durationSecs: 3600,
        milestones: [
          { id: 'm1', milestoneId: 'ms-1', phase: 'avant' },
          { id: 'm2', milestoneId: 'ms-2', phase: 'apres' },
        ],
      },
      {
        id: 'e-2',
        activity: 'Architecture',
        date: '2026-11-23',
        start: '10:30',
        end: '11:00',
        mins: 30,
        durationSecs: 1800,
        milestones: [
          { id: 'm3', milestoneId: 'ms-1', phase: 'pendant' },
        ],
      },
      {
        id: 'e-3',
        activity: 'Veille',
        date: '2026-11-23',
        start: '12:00',
        end: '12:15',
        mins: 15,
        durationSecs: 900,
        milestones: [],
      },
    ];

    const statsAll = computeMilestoneStatistics({ entries, milestones });
    expect(statsAll.totalSessions).toBe(3);
    expect(statsAll.milestoneSessions).toBe(2);
    expect(statsAll.totalAttachments).toBe(3);
    expect(statsAll.phaseTotals.avant.count).toBe(1);
    expect(statsAll.phaseTotals.pendant.count).toBe(1);
    expect(statsAll.phaseTotals.apres.count).toBe(1);

    const ms1 = statsAll.items.find(i => i.id === 'ms-1');
    expect(ms1.occurrenceCount).toBe(2);
    expect(ms1.count).toBe(2);
    expect(ms1.totalMins).toBe(90);
    expect(ms1.phases.avant.count).toBe(1);
    expect(ms1.phases.pendant.count).toBe(1);

    const statsAvant = computeMilestoneStatistics({ entries, milestones, phaseFilter: 'avant' });
    expect(statsAvant.totalAttachments).toBe(1);
    expect(statsAvant.milestoneSessions).toBe(1);
    expect(statsAvant.items).toHaveLength(1);
    expect(statsAvant.items[0].id).toBe('ms-1');
  });
});

describe('Coalescing closely spaced similar entries', () => {
  it('merges consecutive similar entries within maxGapMins and stops on intervening activities or big gaps', () => {
    const entries = [
      { id: 'e1', activity: 'Code', categoryId: 'dev', date: '2026-11-23', start: '09:00', end: '09:30', mins: 30, durationSecs: 1800 },
      { id: 'e2', activity: 'code', categoryId: 'dev', date: '2026-11-23', start: '09:40', end: '10:00', mins: 20, durationSecs: 1200 },
      { id: 'e3', activity: 'Café', categoryId: 'pause', date: '2026-11-23', start: '10:05', end: '10:15', mins: 10, durationSecs: 600 },
      { id: 'e4', activity: 'Code', categoryId: 'dev', date: '2026-11-23', start: '10:20', end: '10:50', mins: 30, durationSecs: 1800 },
      { id: 'e5', activity: 'Code', categoryId: 'dev', date: '2026-11-23', start: '11:30', end: '12:00', mins: 30, durationSecs: 1800 }, // 40m gap > 15m
    ];

    const grouped = coalesceNearbyEntries(entries, { maxGapMins: 15, preserveOrder: 'asc' });
    // Expect: [e1+e2 merged], [e3], [e4], [e5] -> 4 rows
    expect(grouped).toHaveLength(4);

    const first = grouped[0];
    expect(first.isCoalesced).toBe(true);
    expect(first.mergedCount).toBe(2);
    expect(first.mergedEntryIds).toEqual(['e1', 'e2']);
    expect(first.start).toBe('09:00');
    expect(first.end).toBe('10:00');
    expect(first.mins).toBe(50);
    expect(first.totalGapMins).toBe(10);

    expect(grouped[1].id).toBe('e3');
    expect(grouped[1].isCoalesced).toBe(false);
    expect(grouped[2].id).toBe('e4');
    expect(grouped[3].id).toBe('e5');
  });

  it('keeps async entries and app observations out of sequential coalescing', () => {
    const entries = [
      { id: 'a1', activity: 'Build', categoryId: 'dev', date: '2026-11-23', start: '09:00', end: '09:10', mins: 10 },
      { id: 'async1', activity: 'Build', categoryId: 'dev', date: '2026-11-23', start: '09:12', end: '09:20', mins: 8, isAsync: true },
      { id: 'obs1', activity: 'Build', categoryId: 'dev', date: '2026-11-23', start: '09:15', end: '09:25', mins: 10, appUsage: true },
    ];

    const grouped = coalesceNearbyEntries(entries, { maxGapMins: 15, preserveOrder: 'asc' });
    expect(grouped).toHaveLength(3);
    expect(grouped.every(g => g.isCoalesced === false)).toBe(true);
  });
});

describe('Reference Times domain logic & delta comparisons', () => {
  it('adds, removes, and collects reference entries prioritizing marked benchmarks and same activity', () => {
    let links = [];
    links = addReferenceLink(links, { refEntryId: 'ref-a', phase: 'avant', note: 'Prépa' });
    links = addReferenceLink(links, { refEntryId: 'ref-b', phase: 'apres' });
    expect(links).toHaveLength(2);

    const trimmed = removeReferenceLink(links, 'ref-a', 'avant');
    expect(trimmed).toHaveLength(1);
    expect(trimmed[0].refEntryId).toBe('ref-b');

    const entries = [
      { id: 'other', activity: 'Sport', date: '2026-11-21', start: '08:00', end: '09:00', mins: 60 },
      { id: 'same-old', activity: 'Code', date: '2026-11-20', start: '09:00', end: '10:00', mins: 60 },
      { id: 'ref-marked', activity: 'Sport', date: '2026-11-22', start: '10:00', end: '11:00', mins: 60, isReference: true, referencePhases: ['pendant'] },
    ];
    const candidates = collectAvailableReferenceEntries(entries, { activity: 'Code', excludeId: 'cur' });
    expect(candidates[0].entry.id).toBe('ref-marked'); // marked reference prioritized
    expect(candidates[1].entry.id).toBe('same-old'); // same activity next
  });

  it('computes start/end/duration deltas for linked references on completed entries and live timers', () => {
    const entries = [
      { id: 'ref-av', activity: 'Setup', date: '2026-11-22', start: '08:50', end: '09:10', mins: 20, durationSecs: 1200, isReference: true },
      { id: 'ref-ap', activity: 'Clôture', date: '2026-11-22', start: '09:40', end: '10:25', mins: 45, durationSecs: 2700, isReference: true },
      {
        id: 'cur',
        activity: 'Atelier',
        date: '2026-11-23',
        start: '09:05',
        end: '09:50',
        mins: 45,
        durationSecs: 2700,
        referenceLinks: [
          { id: 'l1', refEntryId: 'ref-av', phase: 'avant' },
          { id: 'l2', refEntryId: 'ref-ap', phase: 'apres' },
        ],
      },
    ];

    const entryCmp = compareWithReferenceLinks({
      targetEntry: entries[2],
      entries,
      refDate: '2026-11-23',
    });
    expect(entryCmp.hasLinks).toBe(true);
    expect(entryCmp.isLive).toBe(false);
    expect(entryCmp.byPhase.avant[0].startDeltaMins).toBe(15); // 09:05 vs 08:50
    expect(entryCmp.byPhase.avant[0].durationDeltaMins).toBe(25); // 45 vs 20
    expect(entryCmp.byPhase.apres[0].durationDeltaSecs).toBe(0); // 45 vs 45 -> Identique
    expect(entryCmp.byPhase.apres[0].durationLabel).toBe('Identique');

    const startTs = new Date(2026, 10, 23, 9, 0, 0).getTime();
    const nowTs = startTs + 30 * 60 * 1000;
    const timer = createActiveTimer({
      activity: 'Atelier',
      categoryId: 'dev',
      startTs,
      startTime: '09:00',
      date: '2026-11-23',
      referenceLinks: [{ id: 'lt1', refEntryId: 'ref-av', phase: 'pendant' }],
    });
    const liveCmp = compareWithReferenceLinks({
      activeTimer: timer,
      entries,
      refDate: '2026-11-23',
      nowTs,
    });
    expect(liveCmp.isLive).toBe(true);
    expect(liveCmp.items[0].startDeltaMins).toBe(10); // 09:00 vs 08:50
    expect(liveCmp.items[0].durationDeltaMins).toBe(10); // 30 vs 20
  });
});

describe('Chrono automatic comparison aggregations (yesterday & periodAvg avg/median/last)', () => {
  it('supports yesterday mode and periodAvg with avg, median, last and time window filtering', () => {
    const refDate = '2026-11-23';
    const d1 = addDays(refDate, -1);
    const d2 = addDays(refDate, -2);
    const d3 = addDays(refDate, -3);

    const entries = [
      { id: 'y1', activity: 'Focus', date: d1, start: '09:05', end: '09:35', mins: 30, durationSecs: 1800 },
      { id: 'd2', activity: 'Focus', date: d2, start: '09:10', end: '10:10', mins: 60, durationSecs: 3600 },
      { id: 'd3', activity: 'Focus', date: d3, start: '09:15', end: '11:15', mins: 120, durationSecs: 7200 },
      { id: 'y-late', activity: 'Focus', date: d1, start: '20:00', end: '20:20', mins: 20, durationSecs: 1200 },
    ];

    const startTs = new Date(2026, 10, 23, 9, 10, 0).getTime();
    const nowTs = startTs + 25 * 60 * 1000;
    const activeTimer = createActiveTimer({
      activity: 'Focus',
      categoryId: 'dev',
      date: refDate,
      startTime: '09:10',
      startTs,
    });

    const yestCmp = buildAutomaticSessionComparison({
      entries,
      activeTimer,
      refDate,
      nowTs,
      preferredMode: 'yesterday',
      matchTimeWindow: true,
      timeToleranceMins: 30,
    });
    expect(yestCmp.hasComparison).toBe(true);
    expect(yestCmp.primary.mode).toBe('yesterday');
    expect(yestCmp.primary.baseline.mins).toBe(30); // picks 09:05 over 20:00

    const medianCmp = buildAutomaticSessionComparison({
      entries,
      activeTimer,
      refDate,
      nowTs,
      preferredMode: 'periodAvg',
      aggregation: 'median',
      period: '30',
      matchTimeWindow: true,
      timeToleranceMins: 30,
    });
    expect(medianCmp.primary.mode).toBe('periodAvg');
    expect(medianCmp.primary.baseline.aggregation).toBe('median');
    expect(medianCmp.primary.baseline.mins).toBe(60); // median of [30, 60, 120]

    const lastCmp = buildAutomaticSessionComparison({
      entries,
      activeTimer,
      refDate,
      nowTs,
      preferredMode: 'periodAvg',
      aggregation: 'last',
      period: '30',
      matchTimeWindow: true,
      timeToleranceMins: 30,
    });
    expect(lastCmp.primary.baseline.aggregation).toBe('last');
    expect(lastCmp.primary.baseline.mins).toBe(30); // latest in window is y1 (09:05 -> 30m)
  });
});
