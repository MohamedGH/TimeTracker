import { createTimeEntry } from '../core/time-entry.js';
import { addDays, formatTime, parseTime } from '../core/time.js';
import { isDate, isTime } from '../core/validation.js';
import { resolveEntryGeoLocations } from '../core/geo/geo-location.js';
import { formatCategoryPath, getDescendants } from '../core/category-tree.js';
import { isAppObservationEntry } from '../core/entry-provenance.js';
import { normalizeSearchText } from '../core/ui-state.js';
import {
  entryMatchesTagFilter,
  formatEntryTagsSummary,
  normalizeEntryTagRefs,
} from '../core/tags.js';
import {
  entryMatchesMilestoneFilter,
  formatEntryMilestonesSummary,
  normalizeEntryMilestones,
} from '../core/milestones.js';
import { normalizeReferenceLinks } from '../core/reference-times.js';
import { ensureSavedActivity, findSavedActivityMatch } from './activity-actions.js';

function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `entry_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Parses YYYY-MM-DD + HH:MM into UTC epoch milliseconds for DST-safe clock arithmetic.
 */
export function parseUtcDateTimeMs(dateStr, timeStr) {
  if (!isDate(dateStr) || !isTime(timeStr)) return null;
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);
  return Date.UTC(year, month - 1, day, hour, minute, 0, 0);
}

/**
 * Formats UTC epoch milliseconds back to { date: 'YYYY-MM-DD', time: 'HH:MM' }.
 */
export function formatUtcDateTime(ms) {
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hour = String(d.getUTCHours()).padStart(2, '0');
  const minute = String(d.getUTCMinutes()).padStart(2, '0');
  return {
    date: `${year}-${month}-${day}`,
    time: `${hour}:${minute}`,
  };
}

/**
 * Resolves exact chronological start/end boundaries and duration for a recorded entry.
 */
export function resolveEntryTimeBounds(entry) {
  if (!entry || !isDate(entry.date) || !isTime(entry.start) || !isTime(entry.end)) {
    return { valid: false, totalMins: 0 };
  }

  const startDate = entry.date;
  const startTime = entry.start;
  const endTime = entry.end;
  const startClock = parseTime(startTime);
  const endClock = parseTime(endTime);

  let endDate = startDate;
  if (isDate(entry.endDate) && entry.endDate >= startDate) {
    endDate = entry.endDate;
    if (endDate === startDate && endClock < startClock) {
      endDate = addDays(startDate, 1);
    }
  } else if (endClock < startClock) {
    endDate = addDays(startDate, 1);
  }

  const startMs = parseUtcDateTimeMs(startDate, startTime);
  const endMs = parseUtcDateTimeMs(endDate, endTime);
  if (startMs === null || endMs === null || endMs <= startMs) {
    return {
      valid: false,
      startDate,
      startTime,
      endDate,
      endTime,
      startMs,
      endMs,
      totalMins: 0,
    };
  }

  const totalMins = Math.round((endMs - startMs) / 60000);
  return {
    valid: true,
    startDate,
    startTime,
    endDate,
    endTime,
    startMs,
    endMs,
    totalMins,
  };
}

/**
 * Returns the default midpoint split { splitDate, splitTime } for an entry.
 */
export function getDefaultSplitPoint(entry) {
  const bounds = resolveEntryTimeBounds(entry);
  if (!bounds.valid || bounds.totalMins < 2) {
    return {
      splitDate: entry?.date || '',
      splitTime: entry?.start || '',
    };
  }
  const halfMins = Math.max(1, Math.floor(bounds.totalMins / 2));
  const mid = formatUtcDateTime(bounds.startMs + halfMins * 60000);
  return {
    splitDate: mid.date,
    splitTime: mid.time,
  };
}

/**
 * Infers the split date when only splitTime is passed or checks explicit splitDate.
 */
export function inferSplitDate(entry, splitTime, explicitSplitDate = null) {
  if (explicitSplitDate && isDate(explicitSplitDate)) {
    return explicitSplitDate;
  }
  const bounds = resolveEntryTimeBounds(entry);
  if (!bounds.valid) return entry?.date || '';
  if (bounds.endDate > bounds.startDate && isTime(splitTime)) {
    const startClock = parseTime(bounds.startTime);
    const splitClock = parseTime(splitTime);
    if (splitClock < startClock) {
      return addDays(bounds.startDate, 1);
    }
  }
  return bounds.startDate;
}

/**
 * Validates parameters for splitting a recorded time entry into two sequential entries.
 * Pure function.
 */
export function validateEntrySplit(
  entry,
  { splitDate = null, splitTime = '', secondActivity = '', firstActivity = undefined } = {}
) {
  const bounds = resolveEntryTimeBounds(entry);
  if (!bounds.valid || bounds.totalMins < 2) {
    return {
      valid: false,
      error: 'Cette session est trop courte pour être coupée (minimum 2 minutes).',
    };
  }

  const cleanTime = String(splitTime || '').trim();
  if (!isTime(cleanTime)) {
    return {
      valid: false,
      error: 'Veuillez saisir une heure de fin valide (HH:MM).',
    };
  }

  const resolvedSplitDate = splitDate ? String(splitDate).trim() : inferSplitDate(entry, cleanTime, null);
  if (!isDate(resolvedSplitDate)) {
    return {
      valid: false,
      error: 'Veuillez saisir une date de fin valide.',
    };
  }

  const splitMs = parseUtcDateTimeMs(resolvedSplitDate, cleanTime);
  if (splitMs === null || splitMs <= bounds.startMs) {
    return {
      valid: false,
      error: 'La nouvelle date/heure de fin doit être postérieure au début de l’activité.',
    };
  }

  if (splitMs >= bounds.endMs) {
    return {
      valid: false,
      error: 'La nouvelle date/heure de fin doit être antérieure à la fin de l’activité.',
    };
  }

  const trimmedFirst = firstActivity !== undefined
    ? String(firstActivity || '').trim()
    : String(entry.activity || '').trim();
  if (!trimmedFirst) {
    return {
      valid: false,
      error: 'Le libellé de la 1ʳᵉ activité ne peut pas être vide.',
    };
  }

  const trimmedSecond = String(secondActivity || '').trim();
  if (!trimmedSecond) {
    return {
      valid: false,
      error: 'Veuillez saisir un libellé pour la 2ᵉ activité.',
    };
  }

  const part1Mins = Math.round((splitMs - bounds.startMs) / 60000);
  const part2Mins = Math.round((bounds.endMs - splitMs) / 60000);
  if (part1Mins < 1 || part2Mins < 1) {
    return {
      valid: false,
      error: 'Chaque partie doit durer au moins 1 minute.',
    };
  }

  return {
    valid: true,
    error: null,
    startDate: bounds.startDate,
    startTime: bounds.startTime,
    splitDate: resolvedSplitDate,
    splitTime: cleanTime,
    endDate: bounds.endDate,
    endTime: bounds.endTime,
    part1Mins,
    part2Mins,
    firstActivity: trimmedFirst,
    secondActivity: trimmedSecond,
  };
}

/**
 * Splits a recorded time entry into two sequential entries:
 * 1) Original activity [start .. splitTime]
 * 2) New activity [splitTime .. originalEnd]
 * Pure function: (stateSlice, splitPayload) -> nextStateSlice
 */
export function splitTimeEntryState(
  { entries = [], activities = [], activeTimer = null } = {},
  {
    entryId,
    splitDate = null,
    splitTime = '',
    secondActivity = '',
    secondCategoryId = undefined,
    firstActivity = undefined,
    firstCategoryId = undefined,
    createMissingActivity = true,
  } = {}
) {
  const safeEntries = Array.isArray(entries) ? entries : [];
  const safeActivities = Array.isArray(activities) ? activities : [];

  const targetIndex = safeEntries.findIndex(e => e?.id === entryId);
  if (targetIndex < 0) {
    throw new Error('Session introuvable.');
  }
  const target = safeEntries[targetIndex];

  const check = validateEntrySplit(target, {
    splitDate,
    splitTime,
    secondActivity,
    firstActivity,
  });
  if (!check.valid) {
    throw new Error(check.error);
  }

  const firstCatId = firstCategoryId !== undefined
    ? (firstCategoryId || null)
    : (target.categoryId ?? null);
  const secondCatId = secondCategoryId !== undefined
    ? (secondCategoryId || null)
    : (target.categoryId ?? null);

  const geo = resolveEntryGeoLocations(target);
  const firstActivityChanged = check.firstActivity.toLowerCase() !== String(target.activity || '').trim().toLowerCase();
  const savedFirst = firstActivityChanged
    ? findSavedActivityMatch(safeActivities, {
        label: check.firstActivity,
        categoryId: firstCatId,
      })
    : null;
  const savedSecond = findSavedActivityMatch(safeActivities, {
    label: check.secondActivity,
    categoryId: secondCatId,
  });

  const sharedMeta = {
    ...(typeof target.viaTimer === 'boolean' ? { viaTimer: target.viaTimer } : {}),
    ...(typeof target.isAsync === 'boolean' ? { isAsync: target.isAsync } : {}),
    ...(target.isAsync && target.parallelWith ? { parallelWith: target.parallelWith } : {}),
    ...(target.isAsync && target.parallelEntryId ? { parallelEntryId: target.parallelEntryId } : {}),
    ...(typeof target.appUsage === 'boolean' ? { appUsage: target.appUsage } : {}),
    ...(target.entryKind ? { entryKind: target.entryKind } : {}),
    ...(target.provenance ? { provenance: target.provenance } : {}),
  };

  const inheritedTags = normalizeEntryTagRefs(target.tags);
  const inheritedMilestones = normalizeEntryMilestones(target.milestones);
  const inheritedReferenceLinks = normalizeReferenceLinks(target.referenceLinks);
  const firstEntry = createTimeEntry({
    id: target.id,
    activity: check.firstActivity,
    categoryId: firstCatId,
    date: check.startDate,
    start: check.startTime,
    end: check.splitTime,
    ...(check.splitDate !== check.startDate || target.endDate ? { endDate: check.splitDate } : {}),
    mins: check.part1Mins,
    ...sharedMeta,
    ...(Array.isArray(target.navigationContext) && target.navigationContext.length
      ? { navigationContext: target.navigationContext }
      : {}),
    startLocation: geo.startLocation,
    endLocation: null,
    content: firstActivityChanged ? (savedFirst?.content || '') : target.content,
    startContent: firstActivityChanged ? (savedFirst?.startContent || '') : target.startContent,
    endContent: firstActivityChanged ? (savedFirst?.endContent || '') : target.endContent,
    tags: inheritedTags,
    milestones: inheritedMilestones,
    referenceLinks: inheritedReferenceLinks,
  });

  const secondEntry = createTimeEntry({
    id: generateId(),
    activity: check.secondActivity,
    categoryId: secondCatId,
    date: check.splitDate,
    start: check.splitTime,
    end: check.endTime,
    ...(check.endDate !== check.splitDate || target.endDate ? { endDate: check.endDate } : {}),
    mins: check.part2Mins,
    ...sharedMeta,
    startLocation: null,
    endLocation: geo.endLocation,
    content: savedSecond?.content || '',
    startContent: savedSecond?.startContent || '',
    endContent: savedSecond?.endContent || '',
    tags: inheritedTags,
    milestones: inheritedMilestones,
    referenceLinks: inheritedReferenceLinks,
  });

  const nextEntries = [
    ...safeEntries.slice(0, targetIndex),
    secondEntry,
    firstEntry,
    ...safeEntries.slice(targetIndex + 1),
  ];

  let nextActivities = safeActivities;
  let nextActiveTimer = activeTimer;
  let createdActivity = false;

  if (createMissingActivity) {
    if (firstActivityChanged) {
      const ensuredFirst = ensureSavedActivity(
        { activities: nextActivities, entries: nextEntries, activeTimer: nextActiveTimer },
        {
          label: firstEntry.activity,
          categoryId: firstEntry.categoryId,
          durationMins: firstEntry.mins,
        }
      );
      nextActivities = ensuredFirst.activities;
      nextActiveTimer = ensuredFirst.activeTimer;
      createdActivity = createdActivity || ensuredFirst.created;
    }

    const ensuredSecond = ensureSavedActivity(
      { activities: nextActivities, entries: nextEntries, activeTimer: nextActiveTimer },
      {
        label: secondEntry.activity,
        categoryId: secondEntry.categoryId,
        durationMins: secondEntry.mins,
      }
    );
    nextActivities = ensuredSecond.activities;
    nextActiveTimer = ensuredSecond.activeTimer;
    createdActivity = createdActivity || ensuredSecond.created;
  }

  return {
    entries: nextEntries,
    activities: nextActivities,
    activeTimer: nextActiveTimer,
    firstEntry,
    secondEntry,
    createdActivity,
  };
}

/**
 * Sorts valid recorded entries chronologically by resolved end timestamp (then start timestamp).
 * Pure function: (entries, options?) -> Array<{ entry, bounds }>
 */
export function sortEntriesChronologically(
  entries = [],
  { descending = false, excludeId = null, excludeAppUsage = false } = {}
) {
  const safeEntries = Array.isArray(entries) ? entries : [];
  const items = [];
  for (const entry of safeEntries) {
    if (!entry || (excludeId && entry.id === excludeId)) continue;
    if (excludeAppUsage && isAppObservationEntry(entry)) continue;
    const bounds = resolveEntryTimeBounds(entry);
    if (!bounds.valid) continue;
    items.push({ entry, bounds });
  }
  items.sort((a, b) => {
    const endDiff = a.bounds.endMs - b.bounds.endMs;
    if (endDiff !== 0) return descending ? -endDiff : endDiff;
    const startDiff = a.bounds.startMs - b.bounds.startMs;
    return descending ? -startDiff : startDiff;
  });
  return items;
}

/**
 * Returns the chronologically latest recorded entry and its resolved time bounds, or null if none.
 * Excludes automatic app-usage tracking entries (`appUsage: true`) by default.
 * Pure function: (entries, options?) -> { entry, bounds } | null
 */
export function getChronologicalLastEntry(
  entries = [],
  { excludeId = null, excludeAppUsage = true } = {}
) {
  const sorted = sortEntriesChronologically(entries, {
    descending: true,
    excludeId,
    excludeAppUsage,
  });
  return sorted[0] || null;
}

/**
 * Computes anchored { date, start, end } for manual entry creation/editing using a reference entry's
 * start time as the new end ('start-as-end') or end time as the new start ('end-as-start').
 * Pure function.
 */
export function applyEntryTimeAnchor({
  entry,
  anchorMode = 'end-as-start',
  currentDate = '',
  currentStart = '',
  currentEnd = '',
} = {}) {
  const bounds = resolveEntryTimeBounds(entry);
  if (!bounds.valid) return null;

  if (anchorMode === 'start-as-end') {
    const nextDate = bounds.startDate;
    const nextEnd = bounds.startTime;
    const endClock = parseTime(nextEnd);
    const startClock = isTime(currentStart) ? parseTime(currentStart) : null;
    const keepStart = currentDate === nextDate && startClock !== null && startClock < endClock;
    let nextStart;
    if (keepStart) {
      nextStart = currentStart;
    } else if (endClock > 0) {
      nextStart = formatTime(Math.max(0, endClock - 60));
    } else {
      nextStart = isTime(currentStart) ? currentStart : '00:00';
    }
    return {
      date: nextDate,
      start: nextStart,
      end: nextEnd,
      anchorMode: 'start-as-end',
      bounds,
    };
  }

  const nextDate = bounds.endDate;
  const nextStart = bounds.endTime;
  const startClock = parseTime(nextStart);
  const endClock = isTime(currentEnd) ? parseTime(currentEnd) : null;
  const keepEnd = currentDate === nextDate && endClock !== null && endClock > startClock;
  let nextEnd;
  if (keepEnd) {
    nextEnd = currentEnd;
  } else if (startClock < 23 * 60 + 59) {
    nextEnd = formatTime(Math.min(23 * 60 + 59, startClock + 60));
  } else {
    nextEnd = isTime(currentEnd) ? currentEnd : '23:59';
  }
  return {
    date: nextDate,
    start: nextStart,
    end: nextEnd,
    anchorMode: 'end-as-start',
    bounds,
  };
}

/**
 * Filters recorded entries by date range ('all' | 'today' | '7d'),
 * category subtree ('all' | '__uncategorized__' | categoryId), and accent-insensitive text query.
 * Pure function.
 */
export function filterEntriesForList({
  entries = [],
  categories = [],
  tags = [],
  milestones = [],
  dateFilter = 'all',
  categoryFilter = 'all',
  activityFilter = 'all',
  tagFilter = 'all',
  tagPhaseFilter = 'all',
  milestoneFilter = 'all',
  milestonePhaseFilter = 'all',
  searchQuery = '',
  todayDate = '',
  selectedDate = '',
  dateFrom = '',
  dateTo = '',
} = {}) {
  const safeEntries = Array.isArray(entries) ? entries : [];
  const safeCategories = Array.isArray(categories) ? categories : [];
  const refToday = isDate(todayDate) ? todayDate : new Date().toISOString().slice(0, 10);
  const cutoff7d = addDays(refToday, -6);
  const validDateFrom = isDate(dateFrom) ? dateFrom : '';
  const validDateTo = isDate(dateTo) ? dateTo : '';
  const rangeStart = validDateFrom && validDateTo && validDateFrom > validDateTo ? validDateTo : validDateFrom;
  const rangeEnd = validDateFrom && validDateTo && validDateFrom > validDateTo ? validDateFrom : validDateTo;

  let allowedCategoryIds = null;
  if (categoryFilter && categoryFilter !== 'all' && categoryFilter !== '__uncategorized__') {
    const descIds = getDescendants(safeCategories, categoryFilter).map(c => c.id);
    allowedCategoryIds = new Set([categoryFilter, ...descIds]);
  }

  const normalizedActivityFilter = (activityFilter && activityFilter !== 'all' && activityFilter !== 'global')
    ? normalizeSearchText(activityFilter)
    : '';
  const normalizedQuery = normalizeSearchText(searchQuery);

  return safeEntries.filter((entry) => {
    if (!entry || typeof entry !== 'object') return false;

    if (dateFilter === 'range') {
      if (!rangeStart && !rangeEnd) return false;
      const entryStartDate = isDate(entry.date) ? entry.date : '';
      const entryEndDate = isDate(entry.endDate) ? entry.endDate : entryStartDate;
      const effectiveStart = entryStartDate || entryEndDate;
      const effectiveEnd = entryEndDate || entryStartDate;
      const overlapsStart = !rangeStart || Boolean(effectiveEnd && effectiveEnd >= rangeStart);
      const overlapsEnd = !rangeEnd || Boolean(effectiveStart && effectiveStart <= rangeEnd);
      if (!overlapsStart || !overlapsEnd) return false;
    } else if (dateFilter === 'selected') {
      const matchesSelectedDate = Boolean(selectedDate) && (entry.date === selectedDate || entry.endDate === selectedDate);
      if (!matchesSelectedDate) return false;
    } else if (dateFilter === 'today') {
      const matchesToday = entry.date === refToday || (entry.endDate && entry.endDate === refToday);
      if (!matchesToday) return false;
    } else if (dateFilter === '7d') {
      const effectiveEnd = entry.endDate || entry.date || '';
      const matches7d = (entry.date && entry.date >= cutoff7d) || (effectiveEnd && effectiveEnd >= cutoff7d);
      if (!matches7d) return false;
    }

    if (categoryFilter === '__uncategorized__') {
      if (entry.categoryId) return false;
    } else if (allowedCategoryIds) {
      if (!entry.categoryId || !allowedCategoryIds.has(entry.categoryId)) return false;
    }

    if (normalizedActivityFilter) {
      if (normalizeSearchText(entry.activity) !== normalizedActivityFilter) return false;
    }

    if (!entryMatchesTagFilter(entry, tagFilter, tagPhaseFilter)) {
      return false;
    }

    if (!entryMatchesMilestoneFilter(entry, milestoneFilter, milestonePhaseFilter)) {
      return false;
    }

    if (normalizedQuery) {
      const catPath = entry.categoryId ? formatCategoryPath(safeCategories, entry.categoryId) : 'sans categorie';
      const tagsSummary = formatEntryTagsSummary(entry, tags);
      const milestonesSummary = formatEntryMilestonesSummary(entry, milestones);
      const haystack = normalizeSearchText([
        entry.activity,
        entry.date,
        entry.start,
        entry.end,
        entry.content,
        entry.startContent,
        entry.endContent,
        catPath,
        tagsSummary,
        milestonesSummary,
      ].filter(Boolean).join(' '));
      if (!haystack.includes(normalizedQuery)) return false;
    }

    return true;
  });
}

/**
 * Deletes a group of entries by ID, returning the remaining entries and the deleted items.
 * Pure function.
 */
export function deleteEntriesGroupState({ entries = [], entryIds = [] } = {}) {
  const safeEntries = Array.isArray(entries) ? entries : [];
  const idSet = new Set(Array.isArray(entryIds) ? entryIds.filter(Boolean) : []);
  if (idSet.size === 0) {
    return { nextEntries: safeEntries, deletedEntries: [] };
  }
  const deletedEntries = [];
  const nextEntries = [];
  for (const entry of safeEntries) {
    if (entry && idSet.has(entry.id)) {
      deletedEntries.push(entry);
    } else {
      nextEntries.push(entry);
    }
  }
  return { nextEntries, deletedEntries };
}

/**
 * Reassigns categoryId on a selected group of entries.
 * Pure function.
 */
export function updateEntriesGroupCategoryState({ entries = [], entryIds = [], categoryId = null } = {}) {
  const safeEntries = Array.isArray(entries) ? entries : [];
  const idSet = new Set(Array.isArray(entryIds) ? entryIds.filter(Boolean) : []);
  if (idSet.size === 0) {
    return { nextEntries: safeEntries, updatedCount: 0 };
  }
  const nextCatId = categoryId || null;
  let updatedCount = 0;
  const nextEntries = safeEntries.map((entry) => {
    if (!entry || !idSet.has(entry.id)) return entry;
    updatedCount += 1;
    return { ...entry, categoryId: nextCatId };
  });
  return { nextEntries, updatedCount };
}

/**
 * Estimates typical duration (in minutes) for an activity using previous recorded entries.
 * Prioritizes exact activity name matches; optionally falls back to same category history.
 * Pure function.
 */
export function estimateActivityDuration({
  entries = [],
  activities = [],
  activityName = '',
  categoryId = null,
  excludeId = null,
} = {}) {
  const safeEntries = Array.isArray(entries) ? entries : [];
  const safeActivities = Array.isArray(activities) ? activities : [];
  const normName = normalizeSearchText(activityName);

  const collectDurations = (predicate) => {
    const matched = [];
    for (const entry of safeEntries) {
      if (!entry || (excludeId && entry.id === excludeId)) continue;
      if (!predicate(entry)) continue;
      const bounds = resolveEntryTimeBounds(entry);
      const mins = bounds.valid && bounds.totalMins > 0
        ? bounds.totalMins
        : (Number.isFinite(Number(entry.mins)) && Number(entry.mins) > 0 ? Math.round(Number(entry.mins)) : 0);
      if (mins <= 0) continue;
      const sortMs = bounds.valid ? bounds.endMs : (parseUtcDateTimeMs(entry.date, entry.start || '00:00') || 0);
      matched.push({ mins, sortMs, activity: entry.activity || '' });
    }
    matched.sort((a, b) => b.sortMs - a.sortMs);
    return matched;
  };

  const summarizeMatches = (matched, source) => {
    if (!matched.length) return null;
    const durations = matched.map(m => m.mins);
    const sum = durations.reduce((acc, m) => acc + m, 0);
    const averageMins = Math.max(1, Math.round(sum / durations.length));

    const sortedVals = [...durations].sort((a, b) => a - b);
    const mid = Math.floor(sortedVals.length / 2);
    const medianMins = sortedVals.length % 2 === 1
      ? sortedVals[mid]
      : Math.max(1, Math.round((sortedVals[mid - 1] + sortedVals[mid]) / 2));

    // Recency-weighted mean (most recent sessions weigh more while smoothing outliers)
    let weightedSum = 0;
    let totalWeight = 0;
    matched.forEach((m, idx) => {
      const w = Math.pow(0.82, idx);
      weightedSum += m.mins * w;
      totalWeight += w;
    });
    const estimatedMins = Math.max(1, Math.round(weightedSum / Math.max(1e-6, totalWeight)));

    return {
      estimatedMins,
      averageMins,
      medianMins,
      lastMins: matched[0].mins,
      minMins: sortedVals[0],
      maxMins: sortedVals[sortedVals.length - 1],
      sampleCount: matched.length,
      source,
    };
  };

  if (normName) {
    const exactMatches = collectDurations(
      e => normalizeSearchText(e.activity) === normName
    );
    const exactSummary = summarizeMatches(exactMatches, 'activity');
    if (exactSummary) return exactSummary;

    const savedAct = safeActivities.find(
      a => normalizeSearchText(a?.label || a?.name || a?.activity) === normName
    );
    const savedTarget = Number(savedAct?.targetMins || savedAct?.estimatedMins || 0);
    if (Number.isFinite(savedTarget) && savedTarget > 0) {
      const mins = Math.round(savedTarget);
      return {
        estimatedMins: mins,
        averageMins: mins,
        medianMins: mins,
        lastMins: mins,
        minMins: mins,
        maxMins: mins,
        sampleCount: 1,
        source: 'activity-default',
      };
    }
  }

  if (categoryId) {
    const catMatches = collectDurations(e => e.categoryId === categoryId);
    const catSummary = summarizeMatches(catMatches, 'category');
    if (catSummary) return catSummary;
  }

  return {
    estimatedMins: null,
    averageMins: null,
    medianMins: null,
    lastMins: null,
    minMins: null,
    maxMins: null,
    sampleCount: 0,
    source: 'none',
  };
}

/**
 * Computes bidirectional manual entry schedule given a duration in minutes.
 * - anchorSide === 'start' (or auto when start date/time is present and end missing): calculates endDate & end.
 * - anchorSide === 'end' (or auto when end date/time is present and start missing): calculates date & start.
 * Pure function.
 */
export function computeEntryScheduleFromDuration({
  date = '',
  start = '',
  endDate = '',
  end = '',
  durationMins = 0,
  anchorSide = 'auto',
} = {}) {
  const mins = Math.round(Number(durationMins));
  if (!Number.isFinite(mins) || mins <= 0) return null;

  const hasStart = isDate(date) && isTime(start);
  const effectiveEndDate = isDate(endDate) ? endDate : (isDate(date) ? date : '');
  const hasEnd = isDate(effectiveEndDate) && isTime(end);

  let resolvedSide = anchorSide;
  if (resolvedSide !== 'start' && resolvedSide !== 'end') {
    if (hasEnd && !hasStart) resolvedSide = 'end';
    else if (hasStart) resolvedSide = 'start';
    else if (hasEnd) resolvedSide = 'end';
    else return null;
  }

  if (resolvedSide === 'end') {
    if (!hasEnd) return null;
    const endMs = parseUtcDateTimeMs(effectiveEndDate, end);
    if (endMs === null) return null;
    const startMs = endMs - mins * 60000;
    const startParts = formatUtcDateTime(startMs);
    return {
      date: startParts.date,
      start: startParts.time,
      endDate: effectiveEndDate,
      end,
      mins,
      calculatedSide: 'start',
    };
  }

  if (!hasStart) return null;
  const startMs = parseUtcDateTimeMs(date, start);
  if (startMs === null) return null;
  const endMs = startMs + mins * 60000;
  const endParts = formatUtcDateTime(endMs);
  return {
    date,
    start,
    endDate: endParts.date,
    end: endParts.time,
    mins,
    calculatedSide: 'end',
  };
}

/**
 * Collects candidate activities/sessions that can be marked as parallelized with a manual entry:
 * 1) Recorded sessions overlapping the entry's time window
 * 2) Active / paused / parallel running timers
 * 3) All distinct known activities from saved activities and recorded history
 * Pure function.
 */
export function collectParallelActivityCandidates({
  entries = [],
  activities = [],
  activeTimer = null,
  pausedTimers = [],
  activeAsyncTimers = [],
  date = '',
  start = '',
  endDate = '',
  end = '',
  excludeEntryId = null,
} = {}) {
  const safeEntries = Array.isArray(entries) ? entries : [];
  const safeActivities = Array.isArray(activities) ? activities : [];
  const targetBounds = resolveEntryTimeBounds({ date, start, endDate, end });

  const overlappingSessions = [];
  if (targetBounds.valid) {
    for (const entry of safeEntries) {
      if (!entry || (excludeEntryId && entry.id === excludeEntryId)) continue;
      if (isAppObservationEntry(entry)) continue;
      const actLabel = String(entry.activity || '').trim();
      if (!actLabel) continue;
      const b = resolveEntryTimeBounds(entry);
      if (!b.valid) continue;
      const overlapStart = Math.max(targetBounds.startMs, b.startMs);
      const overlapEnd = Math.min(targetBounds.endMs, b.endMs);
      if (overlapEnd > overlapStart) {
        const overlapMins = Math.max(1, Math.round((overlapEnd - overlapStart) / 60000));
        overlappingSessions.push({
          entryId: entry.id,
          label: actLabel,
          categoryId: entry.categoryId ?? null,
          date: b.startDate,
          start: b.startTime,
          end: b.endTime,
          overlapMins,
          isAsync: Boolean(entry.isAsync),
          startMs: b.startMs,
        });
      }
    }
    overlappingSessions.sort((a, b) => (
      b.overlapMins - a.overlapMins
      || b.startMs - a.startMs
    ));
  }

  const runningTimers = [];
  const pushTimer = (timer, kind) => {
    const lbl = String(timer?.activity || '').trim();
    if (!lbl) return;
    runningTimers.push({
      label: lbl,
      categoryId: timer.categoryId ?? timer.cat ?? null,
      kind,
      startTime: timer.startTime || '',
    });
  };
  if (activeTimer) pushTimer(activeTimer, 'active');
  for (const t of (Array.isArray(pausedTimers) ? pausedTimers : [])) {
    pushTimer(t, 'paused');
  }
  for (const t of (Array.isArray(activeAsyncTimers) ? activeAsyncTimers : [])) {
    pushTimer(t, 'async');
  }

  const knownSeen = new Set();
  const knownActivities = [];
  for (const act of safeActivities) {
    const lbl = String(act?.label || act?.name || act?.activity || '').trim();
    if (!lbl) continue;
    const key = normalizeSearchText(lbl);
    if (!key || knownSeen.has(key)) continue;
    knownSeen.add(key);
    knownActivities.push({
      label: lbl,
      categoryId: act.categoryId ?? act.cat ?? null,
      isSaved: true,
    });
  }
  for (const entry of safeEntries) {
    if (!entry || isAppObservationEntry(entry)) continue;
    const lbl = String(entry.activity || '').trim();
    if (!lbl) continue;
    const key = normalizeSearchText(lbl);
    if (!key || knownSeen.has(key)) continue;
    knownSeen.add(key);
    knownActivities.push({
      label: lbl,
      categoryId: entry.categoryId ?? null,
      isSaved: false,
    });
  }
  knownActivities.sort((a, b) => a.label.localeCompare(b.label, 'fr'));

  return {
    overlappingSessions,
    runningTimers,
    knownActivities,
  };
}



