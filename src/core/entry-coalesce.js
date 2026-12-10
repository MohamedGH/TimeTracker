/**
 * Entry Coalescing Module — Pure functional grouping of closely spaced
 * consecutive occurrences of similar activities for cleaner timeline inspection.
 */

import { isAppObservationEntry } from './entry-provenance.js';
import { normalizeEntryTagRefs } from './tags.js';
import { normalizeEntryMilestones } from './milestones.js';
import { normalizeReferenceLinks } from './reference-times.js';
import { normalizeSearchText } from './ui-state.js';
import { resolveEntryTimeBounds } from '../state/entry-actions.js';

export const VALID_COALESCE_GAP_MINS = Object.freeze([5, 10, 15, 30, 60]);

export function normalizeCoalesceMaxGapMins(raw = 15) {
  if (raw === null || raw === undefined || raw === '') return 15;
  const num = Number(raw);
  if (!Number.isFinite(num)) return 15;
  return Math.max(0, Math.min(180, Math.round(num)));
}

function resolveItemSortBounds(entry) {
  const bounds = resolveEntryTimeBounds(entry);
  if (bounds.valid) return bounds;
  return {
    valid: false,
    startDate: entry?.date || '',
    startTime: entry?.start || '00:00',
    endDate: entry?.endDate || entry?.date || '',
    endTime: entry?.end || entry?.start || '00:00',
    startMs: 0,
    endMs: 0,
    totalMins: Math.max(0, Number(entry?.mins) || 0),
  };
}

function mergeGroupEntries(groupEntries = [], totalGapMins = 0, preserveOrder = 'desc') {
  if (groupEntries.length === 1) {
    const single = groupEntries[0];
    return {
      ...single,
      isCoalesced: false,
      mergedCount: 1,
      mergedEntries: [single],
      mergedEntryIds: single.id ? [single.id] : [],
      totalGapMins: 0,
    };
  }

  const orderedAsc = [...groupEntries].sort((a, b) => a._bounds.startMs - b._bounds.startMs);
  const first = orderedAsc[0];
  let latestEndEntry = orderedAsc[0];
  for (const item of orderedAsc) {
    if (item._bounds.endMs >= latestEndEntry._bounds.endMs) {
      latestEndEntry = item;
    }
  }

  let totalMins = 0;
  let totalSecs = 0;
  let hasAnySecs = false;
  let totalPausedMs = 0;
  const rawTags = [];
  const rawMilestones = [];
  const rawRefLinks = [];
  const notes = [];
  let hasReference = false;
  let allViaTimer = true;

  for (const item of orderedAsc) {
    const e = item.entry;
    const mins = Math.max(0, Number(e.mins) || 0);
    totalMins += mins;
    if (e.durationSecs !== undefined && e.durationSecs !== null && Number.isFinite(Number(e.durationSecs))) {
      totalSecs += Math.max(0, Math.round(Number(e.durationSecs)));
      hasAnySecs = true;
    } else {
      totalSecs += mins * 60;
    }
    totalPausedMs += Math.max(0, Number(e.pausedMs) || 0);
    if (Array.isArray(e.tags)) rawTags.push(...e.tags);
    if (Array.isArray(e.milestones)) rawMilestones.push(...e.milestones);
    if (Array.isArray(e.referenceLinks)) rawRefLinks.push(...e.referenceLinks);
    if (e.isReference) hasReference = true;
    if (e.viaTimer !== true) allViaTimer = false;
    const note = typeof e.content === 'string' ? e.content.trim() : '';
    if (note && !notes.includes(note)) notes.push(note);
  }

  const cleanEntries = (preserveOrder === 'asc' ? orderedAsc : [...orderedAsc].reverse()).map(i => i.entry);
  const firstEntry = first.entry;
  const lastEntry = latestEndEntry.entry;
  const mergedIds = cleanEntries.map(e => e.id).filter(Boolean);

  return {
    ...firstEntry,
    id: firstEntry.id,
    groupKey: `coalesced:${mergedIds.join('+')}`,
    activity: firstEntry.activity,
    categoryId: firstEntry.categoryId ?? null,
    date: first._bounds.startDate || firstEntry.date,
    start: first._bounds.startTime || firstEntry.start,
    end: latestEndEntry._bounds.endTime || lastEntry.end,
    ...(latestEndEntry._bounds.endDate && latestEndEntry._bounds.endDate !== (first._bounds.startDate || firstEntry.date)
      ? { endDate: latestEndEntry._bounds.endDate }
      : {}),
    mins: totalMins,
    ...(hasAnySecs ? { durationSecs: totalSecs } : {}),
    ...(totalPausedMs > 0 ? { pausedMs: totalPausedMs } : {}),
    ...(allViaTimer ? { viaTimer: true } : {}),
    tags: normalizeEntryTagRefs(rawTags),
    milestones: normalizeEntryMilestones(rawMilestones),
    referenceLinks: normalizeReferenceLinks(rawRefLinks),
    ...(hasReference ? { isReference: true } : {}),
    ...(notes.length > 0 ? { content: notes.join(' · ') } : {}),
    isCoalesced: true,
    mergedCount: cleanEntries.length,
    mergedEntries: cleanEntries,
    mergedEntryIds: mergedIds,
    totalGapMins: Math.max(0, Math.round(totalGapMins)),
    startLocation: firstEntry.startLocation ?? firstEntry.location ?? null,
    endLocation: lastEntry.endLocation ?? null,
  };
}

/**
 * Groups consecutive closely spaced entries sharing the same normalized activity (and category if enabled)
 * separated by a gap <= `maxGapMins` (with no unrelated intervening primary entry).
 */
export function coalesceNearbyEntries(
  entries = [],
  { maxGapMins = 15, matchCategory = true, preserveOrder = 'desc' } = {}
) {
  const list = Array.isArray(entries) ? entries.filter(Boolean) : [];
  if (list.length === 0) return [];

  const maxGap = normalizeCoalesceMaxGapMins(maxGapMins);
  const primarySequential = [];
  const passthrough = [];

  for (const entry of list) {
    const bounds = resolveItemSortBounds(entry);
    if (!bounds.valid || isAppObservationEntry(entry) || entry.isAsync) {
      passthrough.push({ entry, _bounds: bounds });
    } else {
      primarySequential.push({ entry, _bounds: bounds });
    }
  }

  primarySequential.sort((a, b) => (
    a._bounds.startMs - b._bounds.startMs
    || a._bounds.endMs - b._bounds.endMs
    || String(a.entry.id || '').localeCompare(String(b.entry.id || ''))
  ));

  const groups = [];
  let activeGroup = null;

  for (const item of primarySequential) {
    const normAct = normalizeSearchText(item.entry.activity);
    const catId = item.entry.categoryId ?? null;

    if (!activeGroup) {
      activeGroup = {
        normAct,
        catId,
        lastEndMs: item._bounds.endMs,
        totalGapMins: 0,
        items: [item],
      };
      continue;
    }

    const gapMins = Math.round((item._bounds.startMs - activeGroup.lastEndMs) / 60000);
    const sameActivity = Boolean(normAct) && normAct === activeGroup.normAct;
    const sameCategory = !matchCategory || catId === activeGroup.catId;

    if (sameActivity && sameCategory && gapMins >= -2 && gapMins <= maxGap) {
      activeGroup.items.push(item);
      activeGroup.totalGapMins += Math.max(0, gapMins);
      activeGroup.lastEndMs = Math.max(activeGroup.lastEndMs, item._bounds.endMs);
    } else {
      groups.push(activeGroup);
      activeGroup = {
        normAct,
        catId,
        lastEndMs: item._bounds.endMs,
        totalGapMins: 0,
        items: [item],
      };
    }
  }
  if (activeGroup) {
    groups.push(activeGroup);
  }

  const combined = [
    ...groups.map(g => {
      if (g.items.length === 1) {
        return {
          ...g.items[0].entry,
          isCoalesced: false,
          mergedCount: 1,
          mergedEntries: [g.items[0].entry],
          mergedEntryIds: g.items[0].entry.id ? [g.items[0].entry.id] : [],
          totalGapMins: 0,
          _sortStartMs: g.items[0]._bounds.startMs,
          _sortEndMs: g.items[0]._bounds.endMs,
        };
      }
      const merged = mergeGroupEntries(g.items, g.totalGapMins, preserveOrder);
      return {
        ...merged,
        _sortStartMs: g.items[0]._bounds.startMs,
        _sortEndMs: g.lastEndMs,
      };
    }),
    ...passthrough.map(item => ({
      ...item.entry,
      isCoalesced: false,
      mergedCount: 1,
      mergedEntries: [item.entry],
      mergedEntryIds: item.entry.id ? [item.entry.id] : [],
      totalGapMins: 0,
      _sortStartMs: item._bounds.startMs,
      _sortEndMs: item._bounds.endMs,
    })),
  ];

  combined.sort((a, b) => {
    const startDiff = (a._sortStartMs || 0) - (b._sortStartMs || 0);
    if (startDiff !== 0) return preserveOrder === 'asc' ? startDiff : -startDiff;
    const endDiff = (a._sortEndMs || 0) - (b._sortEndMs || 0);
    return preserveOrder === 'asc' ? endDiff : -endDiff;
  });

  return combined.map(({ _sortStartMs: _ss, _sortEndMs: _se, ...clean }) => clean);
}
