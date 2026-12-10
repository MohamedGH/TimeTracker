/**
 * Statistics & Aggregation Module — Pure functional domain logic for TimeTracker.
 * Calculates period metrics, recursive category breakdowns, and activity frequencies.
 */

import { addDays, formatTime, MINUTES_PER_DAY, parseTime, splitEntryByDay, today } from './time.js';
import { getDescendants } from './category-tree.js';
import { normalizeSearchText } from './ui-state.js';
import { isAppObservationEntry, partitionEntriesByKind } from './entry-provenance.js';
import { computePauseSummary, elapsedSeconds, resolveAdjustedTimerEnd } from './timer.js';
import { computeTagStatistics, filterEntriesByTag, TAG_PHASE_LIST, TAG_PHASE_SHORT_LABELS } from './tags.js';
import {
  computeMilestoneStatistics,
  filterEntriesByMilestone,
  MILESTONE_PHASE_LIST,
  MILESTONE_PHASE_SHORT_LABELS,
} from './milestones.js';


export const PERIODS = Object.freeze({
  TODAY: 'today',
  DAYS_7: '7',
  DAYS_14: '14',
  DAYS_30: '30',
  MONTH: 'month',
  DAYS_90: '90',
  ALL: 'all',
  CUSTOM: 'custom',
});

/**
 * Filters and normalizes entries within a specified date window.
 * Splits cross-midnight entries cleanly into their respective days.
 * Pure function: (entries, period, referenceDate, customRange) -> normalizedEntries
 */
export function filterEntriesByPeriod(
  entries = [],
  period = PERIODS.DAYS_7,
  refDate = today(),
  customRange = null
) {
  const effectiveRange = (customRange && typeof customRange === 'object' && customRange.customRange)
    ? customRange.customRange
    : customRange;
  const dateRange = getDateRangeForPeriod(period, refDate, effectiveRange);
  const splitted = entries.flatMap(splitEntryByDay);

  if (!dateRange) return splitted;

  return splitted.filter(entry => {
    if (!entry.date) return false;
    if (dateRange.min && entry.date < dateRange.min) return false;
    if (dateRange.max && entry.date > dateRange.max) return false;
    return true;
  });
}

/**
 * Calculates start and end YYYY-MM-DD for a given period.
 * Pure function: (period, referenceDate, customRange) -> { min: string, max: string } | null
 */
export function getDateRangeForPeriod(period, refDate = today(), customRange = null) {
  const effectiveRange = (customRange && typeof customRange === 'object' && customRange.customRange)
    ? customRange.customRange
    : customRange;
  const end = new Date(`${refDate}T12:00:00`);
  if (Number.isNaN(end.getTime())) return null;

  const max = refDate;

  if (period === PERIODS.CUSTOM) {
    const start = typeof effectiveRange?.start === 'string' && effectiveRange.start ? effectiveRange.start : null;
    const customEnd = typeof effectiveRange?.end === 'string' && effectiveRange.end ? effectiveRange.end : null;
    if (!start && !customEnd) return null;
    if (start && customEnd && start > customEnd) {
      return { min: customEnd, max: start };
    }
    return { min: start || '0000-01-01', max: customEnd || '9999-12-31' };
  }

  if (period === PERIODS.TODAY || period === '1') {
    return { min: max, max };
  }

  if (period === PERIODS.MONTH) {
    const min = `${refDate.slice(0, 7)}-01`;
    return { min, max };
  }

  if (period === PERIODS.ALL) {
    return null; // no date boundary
  }

  const days = Number(period) || 7;
  const start = new Date(end);
  start.setDate(start.getDate() - days + 1);
  const min = start.toISOString().slice(0, 10);

  return { min, max };
}

/**
 * Calculates the immediately preceding date range matching the span of `getDateRangeForPeriod`.
 * Returns null for unbounded periods ('all').
 */
export function getPreviousDateRangeForPeriod(period, refDate = today(), customRange = null) {
  const current = getDateRangeForPeriod(period, refDate, customRange);
  if (!current || !current.min || !current.max) return null;
  if (current.min === '0000-01-01' || current.max === '9999-12-31') return null;

  const startMs = new Date(`${current.min}T12:00:00`).getTime();
  const endMs = new Date(`${current.max}T12:00:00`).getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) return null;

  const daysSpan = Math.max(1, Math.round((endMs - startMs) / 86400000) + 1);
  const prevMax = addDays(current.min, -1);
  const prevMin = addDays(current.min, -daysSpan);
  return { min: prevMin, max: prevMax, daysSpan };
}

/**
 * Aggregates duration by category, rolling up sub-category minutes to their ancestors
 * in a single O(C + E) memoized pass with cycle protection.
 * Pure function: (entries, categories, options) -> CategoryAggregate[]
 */
export function aggregateCategoryBreakdown(entries = [], categories = [], { includeAppObservations = false } = {}) {
  const safeCategories = Array.isArray(categories) ? categories : [];
  const sourceEntries = includeAppObservations
    ? (Array.isArray(entries) ? entries : [])
    : partitionEntriesByKind(entries).primaryEntries;

  const directMinsMap = new Map();
  const directSecsMap = new Map();
  const directCountMap = new Map();
  const directMaxMap = new Map();

  for (const entry of sourceEntries) {
    const mins = Math.max(0, Number(entry.mins) || 0);
    const secs = getEntryDurationSeconds(entry);
    const catId = entry.categoryId || '__uncategorized__';
    directMinsMap.set(catId, (directMinsMap.get(catId) || 0) + mins);
    directSecsMap.set(catId, (directSecsMap.get(catId) || 0) + secs);
    directCountMap.set(catId, (directCountMap.get(catId) || 0) + 1);
    directMaxMap.set(catId, Math.max(directMaxMap.get(catId) || 0, mins));
  }

  let totalPeriodMins = 0;
  for (const mins of directMinsMap.values()) totalPeriodMins += mins;
  let totalPeriodSecs = 0;
  for (const secs of directSecsMap.values()) totalPeriodSecs += secs;

  const childrenMap = new Map();
  for (const cat of safeCategories) {
    if (!cat?.id || !cat.parentId || cat.parentId === cat.id) continue;
    if (!childrenMap.has(cat.parentId)) childrenMap.set(cat.parentId, []);
    childrenMap.get(cat.parentId).push(cat.id);
  }

  const rollupCache = new Map();
  const resolveRollup = (catId, ancestors = new Set()) => {
    if (rollupCache.has(catId)) return rollupCache.get(catId);
    if (ancestors.has(catId)) return { mins: 0, secs: 0, count: 0, max: 0 };

    ancestors.add(catId);
    let mins = directMinsMap.get(catId) || 0;
    let secs = directSecsMap.get(catId) || 0;
    let count = directCountMap.get(catId) || 0;
    let max = directMaxMap.get(catId) || 0;

    const childIds = childrenMap.get(catId) || [];
    for (const childId of childIds) {
      const childRollup = resolveRollup(childId, ancestors);
      mins += childRollup.mins;
      secs += childRollup.secs;
      count += childRollup.count;
      max = Math.max(max, childRollup.max);
    }
    ancestors.delete(catId);

    const out = { mins, secs, count, max };
    rollupCache.set(catId, out);
    return out;
  };

  const result = safeCategories.map(cat => {
    const agg = resolveRollup(cat.id);
    const directMins = directMinsMap.get(cat.id) || 0;
    const directSecs = directSecsMap.get(cat.id) || 0;
    const percentage = totalPeriodSecs > 0
      ? (agg.secs / totalPeriodSecs) * 100
      : (totalPeriodMins > 0 ? (agg.mins / totalPeriodMins) * 100 : 0);

    return {
      id: cat.id,
      label: cat.label,
      color: cat.color || '#948C7E',
      parentId: cat.parentId ?? null,
      directMins,
      directSecs,
      totalMins: agg.mins,
      totalSecs: agg.secs,
      count: agg.count,
      max: agg.max,
      percentage: Math.round(percentage * 10) / 10,
      percentageFormatted: `${(Math.round(percentage * 10) / 10).toFixed(1)}%`,
      formattedTotal: formatDuration(agg.mins, { durationSecs: agg.secs }),
      hasChildren: (childrenMap.get(cat.id)?.length || 0) > 0,
    };
  });

  // Include uncategorized if any exists
  const uncategorizedMins = directMinsMap.get('__uncategorized__') || 0;
  const uncategorizedSecs = directSecsMap.get('__uncategorized__') || 0;
  if (uncategorizedMins > 0 || uncategorizedSecs > 0) {
    const pct = totalPeriodSecs > 0
      ? (uncategorizedSecs / totalPeriodSecs) * 100
      : (totalPeriodMins > 0 ? (uncategorizedMins / totalPeriodMins) * 100 : 0);
    result.push({
      id: '__uncategorized__',
      label: 'Sans catégorie',
      color: '#B0B0B0',
      parentId: null,
      directMins: uncategorizedMins,
      directSecs: uncategorizedSecs,
      totalMins: uncategorizedMins,
      totalSecs: uncategorizedSecs,
      count: directCountMap.get('__uncategorized__') || 0,
      max: directMaxMap.get('__uncategorized__') || 0,
      percentage: Math.round(pct * 10) / 10,
      percentageFormatted: `${(Math.round(pct * 10) / 10).toFixed(1)}%`,
      formattedTotal: formatDuration(uncategorizedMins, { durationSecs: uncategorizedSecs }),
      hasChildren: false,
    });
  }

  return result
    .filter(c => c.totalMins > 0 || c.totalSecs > 0)
    .sort((a, b) => b.totalSecs - a.totalSecs || b.totalMins - a.totalMins);
}

/**
 * Aggregates top recurring activities by frequency and total time.
 * Pure function: (entries, categories, limit = 10) -> ActivityAggregate[]
 */
export function aggregateTopActivities(entries = [], categories = [], limit = 10) {
  const categoryMap = new Map(categories.map(c => [c.id, c]));
  const byActivity = new Map();

  for (const entry of entries) {
    const rawName = String(entry.activity || '').trim();
    if (!rawName) continue;
    const key = rawName.toLowerCase();
    const mins = Math.max(0, Number(entry.mins) || 0);
    const secs = getEntryDurationSeconds(entry);

    if (!byActivity.has(key)) {
      byActivity.set(key, {
        name: rawName,
        categoryId: entry.categoryId ?? null,
        count: 0,
        totalMins: 0,
        totalSecs: 0,
        maxMins: 0,
        recentDate: entry.date,
      });
    }

    const record = byActivity.get(key);
    record.count += 1;
    record.totalMins += mins;
    record.totalSecs += secs;
    record.maxMins = Math.max(record.maxMins || 0, mins);
    if (entry.date && (!record.recentDate || entry.date > record.recentDate)) {
      record.recentDate = entry.date;
      record.categoryId = entry.categoryId ?? record.categoryId;
    }
  }

  const totalPeriodMins = entries.reduce((s, e) => s + (Math.max(0, Number(e.mins) || 0)), 0);
  const totalPeriodSecs = entries.reduce((s, e) => s + getEntryDurationSeconds(e), 0);

  return [...byActivity.values()]
    .map(item => {
      const cat = item.categoryId ? categoryMap.get(item.categoryId) : null;
      const pct = totalPeriodSecs > 0
        ? (item.totalSecs / totalPeriodSecs) * 100
        : (totalPeriodMins > 0 ? (item.totalMins / totalPeriodMins) * 100 : 0);
      const avgMins = Math.round(item.totalMins / item.count);
      const avgSecs = Math.round(item.totalSecs / item.count);
      return {
        name: item.name,
        categoryId: item.categoryId,
        categoryLabel: cat ? cat.label : 'Sans catégorie',
        categoryColor: cat?.color || '#948C7E',
        count: item.count,
        totalMins: item.totalMins,
        totalSecs: item.totalSecs,
        maxMins: item.maxMins || 0,
        avgMins,
        avgSecs,
        percentage: Math.round(pct * 10) / 10,
        formattedTotal: formatDuration(item.totalMins, { durationSecs: item.totalSecs }),
        formattedAvg: formatDuration(avgMins, { durationSecs: avgSecs }),
        recentDate: item.recentDate,
      };
    })
    .sort((a, b) => b.totalSecs - a.totalSecs || b.totalMins - a.totalMins || b.count - a.count)
    .slice(0, limit);
}

/**
 * Filters entries belonging to a category or any of its descendant subcategories.
 * Pure function: (entries, categories, categoryId) -> entries[]
 */
export function filterEntriesByCategorySubtree(entries = [], categories = [], categoryId = 'all') {
  if (!categoryId || categoryId === 'all' || categoryId === 'global') {
    return entries;
  }
  if (categoryId === '__uncategorized__') {
    return entries.filter(e => !e.categoryId);
  }
  const allowedIds = new Set(getDescendants(categories, categoryId).map(d => d.id));
  allowedIds.add(categoryId);
  return entries.filter(e => allowedIds.has(e.categoryId));
}

export function filterEntriesByActivity(entries = [], activityFilter = 'all') {
  if (!activityFilter || activityFilter === 'all' || activityFilter === 'global') {
    return entries;
  }
  const target = normalizeSearchText(activityFilter);
  if (!target) return entries;
  return (Array.isArray(entries) ? entries : []).filter(
    e => e && normalizeSearchText(e.activity) === target
  );
}

const TIME_BAND_FILTERS = Object.freeze({
  night: { label: 'Nuit (00h–06h)', minMins: 0, maxMins: 360 },
  morning: { label: 'Matin (06h–12h)', minMins: 360, maxMins: 720 },
  afternoon: { label: 'Après-midi (12h–18h)', minMins: 720, maxMins: 1080 },
  evening: { label: 'Soir (18h–24h)', minMins: 1080, maxMins: 1440 },
});

export function normalizeTimeFilter(raw = 'all') {
  if (typeof raw !== 'string') return 'all';
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'all' || trimmed === 'global') return trimmed || 'all';
  if (TIME_BAND_FILTERS[trimmed]) return trimmed;
  if (/^hour:(?:[01]?\d|2[0-3])$/.test(trimmed)) {
    const h = Number(trimmed.slice(5));
    return `hour:${String(h).padStart(2, '0')}`;
  }
  if (/^(?:exact:)?([01]?\d|2[0-3]):[0-5]\d$/.test(trimmed)) {
    const timePart = trimmed.startsWith('exact:') ? trimmed.slice(6) : trimmed;
    const [hh, mm] = timePart.split(':');
    return `exact:${String(Number(hh)).padStart(2, '0')}:${mm}`;
  }
  if (/^range:([01]?\d|2[0-3]):[0-5]\d-([01]?\d|2[0-3]):[0-5]\d$/.test(trimmed)) {
    const body = trimmed.slice(6);
    const [a, b] = body.split('-');
    const [ah, am] = a.split(':');
    const [bh, bm] = b.split(':');
    return `range:${String(Number(ah)).padStart(2, '0')}:${am}-${String(Number(bh)).padStart(2, '0')}:${bm}`;
  }
  return 'all';
}

export function normalizeTimeToleranceMins(raw = 30) {
  if (raw === '' || raw === null || raw === undefined) return 30;
  const num = Number(raw);
  if (!Number.isFinite(num)) return 30;
  return Math.max(0, Math.min(360, Math.round(num)));
}

export function formatTimeFilterLabel(timeFilter = 'all', toleranceMins = 30) {
  const norm = normalizeTimeFilter(timeFilter);
  if (norm === 'all' || norm === 'global') return '';
  if (TIME_BAND_FILTERS[norm]) return TIME_BAND_FILTERS[norm].label;
  if (norm.startsWith('hour:')) {
    const h = norm.slice(5);
    const nextH = String((Number(h) + 1) % 24).padStart(2, '0');
    return `${h}h–${nextH}h`;
  }
  if (norm.startsWith('exact:')) {
    const hm = norm.slice(6);
    const tol = normalizeTimeToleranceMins(toleranceMins);
    return tol === 0 ? `À ${hm} (exact)` : `À ${hm} (±${tol} min)`;
  }
  if (norm.startsWith('range:')) {
    return norm.slice(6).replace('-', '–');
  }
  return '';
}

function resolveEntryStartMins(entry) {
  if (!entry || typeof entry !== 'object') return null;
  if (Number.isFinite(Number(entry.startMinutes))) {
    const m = Math.round(Number(entry.startMinutes)) % MINUTES_PER_DAY;
    return m < 0 ? m + MINUTES_PER_DAY : m;
  }
  const parsed = parseTime(entry.start);
  return parsed !== null ? parsed % MINUTES_PER_DAY : null;
}

/**
 * Filters entries by start time-of-day (time band, hour slot, exact time ± tolerance, or HH:MM-HH:MM range).
 * Pure function: (entries, timeFilter, toleranceMins) -> entries[]
 */
export function filterEntriesByTimeFilter(entries = [], timeFilter = 'all', toleranceMins = 30) {
  const list = Array.isArray(entries) ? entries : [];
  const norm = normalizeTimeFilter(timeFilter);
  if (norm === 'all' || norm === 'global') return list;

  const tol = normalizeTimeToleranceMins(toleranceMins);

  if (TIME_BAND_FILTERS[norm]) {
    const { minMins, maxMins } = TIME_BAND_FILTERS[norm];
    return list.filter((e) => {
      const s = resolveEntryStartMins(e);
      return s !== null && s >= minMins && s < maxMins;
    });
  }

  if (norm.startsWith('hour:')) {
    const targetHour = Number(norm.slice(5));
    return list.filter((e) => {
      const s = resolveEntryStartMins(e);
      return s !== null && Math.floor(s / 60) === targetHour;
    });
  }

  if (norm.startsWith('exact:')) {
    const targetMins = parseTime(norm.slice(6));
    if (targetMins === null) return list;
    return list.filter((e) => {
      const s = resolveEntryStartMins(e);
      if (s === null) return false;
      const diff = Math.abs(s - targetMins);
      const circularDiff = Math.min(diff, MINUTES_PER_DAY - diff);
      return circularDiff <= tol;
    });
  }

  if (norm.startsWith('range:')) {
    const [fromStr, toStr] = norm.slice(6).split('-');
    const fromMins = parseTime(fromStr);
    const toMins = parseTime(toStr);
    if (fromMins === null || toMins === null) return list;
    return list.filter((e) => {
      const s = resolveEntryStartMins(e);
      if (s === null) return false;
      return fromMins <= toMins
        ? (s >= fromMins && s <= toMins)
        : (s >= fromMins || s <= toMins);
    });
  }

  return list;
}

function compareEntriesChronological(a, b) {
  const da = String(a?.date || '');
  const db = String(b?.date || '');
  if (da !== db) return da.localeCompare(db);
  const sa = resolveEntryStartMins(a);
  const sb = resolveEntryStartMins(b);
  const na = sa === null ? 0 : sa;
  const nb = sb === null ? 0 : sb;
  if (na !== nb) return na - nb;
  return String(a?.id || '').localeCompare(String(b?.id || ''));
}

/**
 * Computes average, evolution (delta & %), and latest duration summary for an evolution series.
 * Pure function: (periodEntries, options) -> EvolutionSummary
 */
export function computeEvolutionSummary(
  periodEntries = [],
  { series = [], timeGrain = 'day', metric = 'minutes' } = {}
) {
  const sortedSessions = (Array.isArray(periodEntries) ? periodEntries : [])
    .filter(Boolean)
    .slice()
    .sort(compareEntriesChronological);

  const sessionCount = sortedSessions.length;
  const totalMinutes = sortedSessions.reduce((s, e) => s + Math.max(0, Number(e.mins) || 0), 0);
  const totalSeconds = sortedSessions.reduce((s, e) => s + getEntryDurationSeconds(e), 0);
  const formattedTotal = formatDuration(totalMinutes, { durationSecs: totalSeconds });

  const averageSessionMinutes = sessionCount > 0 ? Math.round(totalMinutes / sessionCount) : 0;
  const averageSessionSeconds = sessionCount > 0 ? Math.round(totalSeconds / sessionCount) : 0;
  const formattedAverageSession = sessionCount > 0
    ? formatDuration(averageSessionMinutes, { durationSecs: averageSessionSeconds })
    : '—';

  const toSessionSnapshot = (entry) => {
    if (!entry) return null;
    const mins = Math.max(0, Number(entry.mins) || 0);
    const secs = getEntryDurationSeconds(entry);
    return {
      id: entry.id || null,
      minutes: mins,
      secs,
      formatted: formatDuration(mins, { durationSecs: secs }),
      date: entry.date || '',
      shortDate: entry.date ? entry.date.slice(5).replace('-', '/') : '',
      start: entry.start || '',
      end: entry.end || '',
      activity: String(entry.activity || '').trim(),
    };
  };

  const firstTime = sessionCount > 0 ? toSessionSnapshot(sortedSessions[0]) : null;
  const lastTime = sessionCount > 0 ? toSessionSnapshot(sortedSessions[sessionCount - 1]) : null;

  const isBucketAggregated = timeGrain === 'day' || timeGrain === 'week' || timeGrain === 'month';
  const activeBuckets = (Array.isArray(series) ? series : []).filter(
    b => (Number(b?.count) || 0) > 0 || (Number(b?.minutes) || 0) > 0
  );

  let averageMinutes = averageSessionMinutes;
  let averageSeconds = averageSessionSeconds;
  let formattedAverage = formattedAverageSession;
  let averageLabel = 'par session';
  let averageCountValue = null;

  if (isBucketAggregated && activeBuckets.length > 0) {
    const bucketUnitLabel = timeGrain === 'week'
      ? 'par semaine active'
      : (timeGrain === 'month' ? 'par mois actif' : 'par jour actif');
    averageLabel = bucketUnitLabel;

    if (metric === 'count') {
      const avgCount = Math.round((sessionCount / activeBuckets.length) * 10) / 10;
      averageCountValue = avgCount;
      formattedAverage = `${avgCount} / ${timeGrain === 'week' ? 'sem.' : (timeGrain === 'month' ? 'mois' : 'j')}`;
    } else {
      const bucketSum = activeBuckets.reduce((s, b) => s + Math.max(0, Number(b.value) || 0), 0);
      averageMinutes = Math.round(bucketSum / activeBuckets.length);
      averageSeconds = activeBuckets.length === sessionCount ? averageSessionSeconds : averageMinutes * 60;
      formattedAverage = formatDuration(averageMinutes, { durationSecs: averageSeconds });
    }
  } else if (metric === 'count' && sessionCount > 0) {
    averageCountValue = 1;
    averageLabel = 'par session';
  }

  // Chronological comparison points for evolution delta
  let comparePoints = [];
  if (isBucketAggregated) {
    comparePoints = activeBuckets.map(b => ({
      val: metric === 'count' ? (Number(b.count) || 0) : (Number(b.value) || 0),
      secs: metric === 'count' ? 0 : (Number(b.value) || 0) * 60,
      label: b.label || b.fullLabel || '',
    }));
  } else {
    comparePoints = sortedSessions.map(e => ({
      val: metric === 'count' ? 1 : Math.max(0, Number(e.mins) || 0),
      secs: metric === 'count' ? 0 : getEntryDurationSeconds(e),
      label: `${e.date ? e.date.slice(5).replace('-', '/') : ''} ${e.start || ''}`.trim(),
    }));
  }

  let evolutionDeltaMinutes = null;
  let evolutionDeltaSeconds = null;
  let evolutionDeltaPct = null;
  let halfTrendDeltaMinutes = null;
  let trendDirection = 'none';
  let formattedEvolution = '—';

  if (comparePoints.length >= 2) {
    const firstPt = comparePoints[0];
    const lastPt = comparePoints[comparePoints.length - 1];

    if (metric === 'count' && isBucketAggregated) {
      const diffCount = Math.round((lastPt.val - firstPt.val) * 10) / 10;
      evolutionDeltaMinutes = diffCount;
      evolutionDeltaPct = firstPt.val > 0
        ? Math.round(((lastPt.val - firstPt.val) / firstPt.val) * 1000) / 10
        : null;
      trendDirection = diffCount > 0 ? 'up' : (diffCount < 0 ? 'down' : 'flat');
      const sign = diffCount > 0 ? '+' : '';
      const pctTxt = evolutionDeltaPct !== null && diffCount !== 0
        ? ` (${diffCount > 0 ? '+' : ''}${evolutionDeltaPct}%)`
        : '';
      formattedEvolution = diffCount === 0 ? 'Stable (0)' : `${sign}${diffCount} sess.${pctTxt}`;
    } else {
      const useSecondsPrecision = firstPt.secs < 120 || lastPt.secs < 120 || (firstPt.val === 0 && lastPt.val === 0);
      const diffSecs = lastPt.secs - firstPt.secs;
      const diffMins = Math.round(lastPt.val - firstPt.val);
      evolutionDeltaMinutes = diffMins;
      evolutionDeltaSeconds = diffSecs;
      const baseForPct = useSecondsPrecision ? firstPt.secs : firstPt.val;
      const diffForPct = useSecondsPrecision ? diffSecs : diffMins;
      evolutionDeltaPct = baseForPct > 0
        ? Math.round((diffForPct / baseForPct) * 1000) / 10
        : null;

      if (diffMins === 0 && (!useSecondsPrecision || diffSecs === 0)) {
        trendDirection = 'flat';
        formattedEvolution = useSecondsPrecision && firstPt.secs < 60 ? 'Stable (0 s)' : 'Stable (0 min)';
      } else {
        const isUp = diffMins !== 0 ? diffMins > 0 : diffSecs > 0;
        trendDirection = isUp ? 'up' : 'down';
        const sign = isUp ? '+' : '-';
        const absFmt = formatDuration(Math.abs(diffMins), { durationSecs: Math.abs(diffSecs) });
        const pctTxt = evolutionDeltaPct !== null
          ? ` (${isUp ? '+' : ''}${evolutionDeltaPct}%)`
          : '';
        formattedEvolution = `${sign}${absFmt}${pctTxt}`;
      }
    }

    if (comparePoints.length >= 4) {
      const mid = Math.floor(comparePoints.length / 2);
      const firstHalf = comparePoints.slice(0, mid);
      const secondHalf = comparePoints.slice(mid);
      const avg1 = firstHalf.reduce((s, p) => s + p.val, 0) / firstHalf.length;
      const avg2 = secondHalf.reduce((s, p) => s + p.val, 0) / secondHalf.length;
      halfTrendDeltaMinutes = Math.round(avg2 - avg1);
    }
  }

  let minMinutes = 0;
  let maxMinutes = 0;
  let minSeconds = 0;
  let maxSeconds = 0;
  if (sessionCount > 0) {
    minMinutes = Infinity;
    maxMinutes = -Infinity;
    minSeconds = Infinity;
    maxSeconds = -Infinity;
    for (const s of sortedSessions) {
      const m = Math.max(0, Number(s.mins) || 0);
      const sec = getEntryDurationSeconds(s);
      minMinutes = Math.min(minMinutes, m);
      maxMinutes = Math.max(maxMinutes, m);
      minSeconds = Math.min(minSeconds, sec);
      maxSeconds = Math.max(maxSeconds, sec);
    }
  }

  return {
    timeGrain,
    metric,
    sessionCount,
    activeBucketCount: activeBuckets.length,
    totalMinutes,
    totalSeconds,
    formattedTotal,
    averageMinutes,
    averageSeconds,
    averageCountValue,
    formattedAverage,
    averageLabel,
    averageSessionMinutes,
    averageSessionSeconds,
    formattedAverageSession,
    firstTime,
    lastTime,
    evolutionDeltaMinutes,
    evolutionDeltaSeconds,
    evolutionDeltaPct,
    halfTrendDeltaMinutes,
    trendDirection,
    formattedEvolution,
    minMinutes,
    maxMinutes,
    formattedMin: sessionCount > 0 ? formatDuration(minMinutes, { durationSecs: minSeconds }) : '—',
    formattedMax: sessionCount > 0 ? formatDuration(maxMinutes, { durationSecs: maxSeconds }) : '—',
  };
}

/**
 * Returns sorted unique canonical activity names across recorded entries and saved activities.
 */
export function collectAvailableActivities(entries = [], activities = []) {
  const byKey = new Map();
  for (const act of Array.isArray(activities) ? activities : []) {
    const label = String(act?.label || act?.name || act?.activity || '').trim();
    if (!label) continue;
    const key = normalizeSearchText(label);
    if (key && !byKey.has(key)) byKey.set(key, label);
  }
  for (const entry of Array.isArray(entries) ? entries : []) {
    const label = String(entry?.activity || '').trim();
    if (!label) continue;
    const key = normalizeSearchText(label);
    if (key && !byKey.has(key)) byKey.set(key, label);
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }));
}

/**
 * Calculates complete dashboard metrics answering all key user questions:
 * - Où ai-je passé mon temps ?
 * - Combien de temps aujourd'hui ?
 * - Quelles catégories prennent le plus de temps ?
 * - Quelles activités reviennent le plus souvent ?
 *
 * Pure function: (entries, categories, period, refDate, options) -> DashboardStats
 */
export function calculateDashboardStats(
  allEntries = [],
  categories = [],
  period = PERIODS.DAYS_7,
  refDate = today(),
  options = {}
) {
  const {
    customRange = null,
    categoryFilter = 'all',
    activityFilter = 'all',
    tagFilter = 'all',
    tagPhaseFilter = 'all',
    tags = [],
    milestoneFilter = 'all',
    milestonePhaseFilter = 'all',
    milestones = [],
    timeFilter = 'all',
    timeToleranceMins = 30,
    includeAppObservations = false,
  } = options || {};
  const catScoped = filterEntriesByCategorySubtree(allEntries, categories, categoryFilter);
  const actScoped = filterEntriesByActivity(catScoped, activityFilter);
  const tagScoped = filterEntriesByTag(actScoped, tagFilter, tagPhaseFilter);
  const milestoneScoped = filterEntriesByMilestone(tagScoped, milestoneFilter, milestonePhaseFilter);
  const scopedEntries = filterEntriesByTimeFilter(milestoneScoped, timeFilter, timeToleranceMins);
  const { primaryEntries: primaryScoped, observationEntries: observationScoped } = includeAppObservations
    ? { primaryEntries: scopedEntries, observationEntries: [] }
    : partitionEntriesByKind(scopedEntries);

  const currentRange = getDateRangeForPeriod(period, refDate, customRange);
  const prevRange = getPreviousDateRangeForPeriod(period, refDate, customRange);

  // Single-pass split across days for current period, today, and comparison previous period
  const allPrimarySplits = primaryScoped.flatMap(splitEntryByDay);
  const periodEntries = [];
  const todayEntries = [];
  const prevEntries = [];

  for (const entry of allPrimarySplits) {
    if (!entry?.date) continue;
    if (entry.date === refDate) todayEntries.push(entry);
    if (!currentRange || ((!currentRange.min || entry.date >= currentRange.min) && (!currentRange.max || entry.date <= currentRange.max))) {
      periodEntries.push(entry);
    }
    if (prevRange && entry.date >= prevRange.min && entry.date <= prevRange.max) {
      prevEntries.push(entry);
    }
  }

  const observationSplits = observationScoped.flatMap(splitEntryByDay).filter(entry => {
    if (!entry?.date) return false;
    if (!currentRange) return true;
    return (!currentRange.min || entry.date >= currentRange.min) && (!currentRange.max || entry.date <= currentRange.max);
  });
  const appObservationMinutes = observationSplits.reduce((sum, e) => sum + (Math.max(0, Number(e.mins) || 0)), 0);
  const appObservationCount = observationSplits.length;

  const totalMinutes = periodEntries.reduce((sum, e) => sum + (Math.max(0, Number(e.mins) || 0)), 0);
  const totalSeconds = periodEntries.reduce((sum, e) => sum + getEntryDurationSeconds(e), 0);
  const todayMinutes = todayEntries.reduce((sum, e) => sum + (Math.max(0, Number(e.mins) || 0)), 0);
  const todaySeconds = todayEntries.reduce((sum, e) => sum + getEntryDurationSeconds(e), 0);

  const activeDates = new Set(periodEntries.map(e => e.date).filter(Boolean));
  const activeDaysCount = activeDates.size;
  const dailyAverageMinutes = activeDaysCount > 0 ? Math.round(totalMinutes / activeDaysCount) : 0;
  const dailyAverageSeconds = activeDaysCount > 0 ? Math.round(totalSeconds / activeDaysCount) : 0;
  const averageSessionMinutes = periodEntries.length > 0 ? Math.round(totalMinutes / periodEntries.length) : 0;
  const averageSessionSeconds = periodEntries.length > 0 ? Math.round(totalSeconds / periodEntries.length) : 0;

  const periodDaysCount = currentRange && currentRange.min !== '0000-01-01' && currentRange.max !== '9999-12-31'
    ? Math.max(1, Math.round((new Date(`${currentRange.max}T12:00:00`).getTime() - new Date(`${currentRange.min}T12:00:00`).getTime()) / 86400000) + 1)
    : null;

  let previousTotalMinutes = null;
  let previousEntryCount = null;
  let deltaMinutes = null;
  let deltaPct = null;
  if (prevRange) {
    previousTotalMinutes = prevEntries.reduce((sum, e) => sum + (Math.max(0, Number(e.mins) || 0)), 0);
    previousEntryCount = prevEntries.length;
    deltaMinutes = totalMinutes - previousTotalMinutes;
    deltaPct = previousTotalMinutes > 0
      ? Math.round(((totalMinutes - previousTotalMinutes) / previousTotalMinutes) * 1000) / 10
      : null;
  }

  const categoryBreakdown = aggregateCategoryBreakdown(periodEntries, categories, { includeAppObservations: true });
  const rootCategoryBreakdown = categoryBreakdown.filter(c => !c.parentId);
  const topActivities = aggregateTopActivities(periodEntries, categories, 6);

  // Hourly distribution
  const byHour = Array.from({ length: 24 }, () => 0);
  for (const e of periodEntries) {
    const mins = Math.max(0, Number(e.mins) || 0);
    const hour = Number(String(e.start || '').slice(0, 2));
    if (Number.isInteger(hour) && hour >= 0 && hour < 24) {
      byHour[hour] += mins;
    }
  }

  // Daily totals
  const byDayMap = new Map();
  const byDaySecsMap = new Map();
  for (const e of periodEntries) {
    if (!e.date) continue;
    const mins = Math.max(0, Number(e.mins) || 0);
    const secs = getEntryDurationSeconds(e);
    byDayMap.set(e.date, (byDayMap.get(e.date) || 0) + mins);
    byDaySecsMap.set(e.date, (byDaySecsMap.get(e.date) || 0) + secs);
  }
  const dailyTrends = [...byDayMap.entries()]
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .map(([date, mins]) => {
      const secs = byDaySecsMap.get(date) || 0;
      return { date, mins, secs, formatted: formatDuration(mins, { durationSecs: secs }) };
    });

  const tagStats = computeTagStatistics({
    entries: periodEntries,
    tags,
    phaseFilter: tagPhaseFilter,
  });
  const milestoneStats = computeMilestoneStatistics({
    entries: periodEntries,
    milestones,
    phaseFilter: milestonePhaseFilter,
  });

  return {
    period,
    entryCount: periodEntries.length,
    totalMinutes,
    totalSeconds,
    formattedTotal: formatDuration(totalMinutes, { durationSecs: totalSeconds }),
    todayMinutes,
    todaySeconds,
    formattedToday: formatDuration(todayMinutes, { durationSecs: todaySeconds }),
    appObservationMinutes,
    appObservationCount,
    formattedAppObservation: formatDuration(appObservationMinutes),
    activeDaysCount,
    periodDaysCount,
    dailyAverageMinutes,
    dailyAverageSeconds,
    formattedDailyAverage: formatDuration(dailyAverageMinutes, { durationSecs: dailyAverageSeconds }),
    averageSessionMinutes,
    averageSessionSeconds,
    formattedAverageSession: formatDuration(averageSessionMinutes, { durationSecs: averageSessionSeconds }),
    previousTotalMinutes,
    previousEntryCount,
    deltaMinutes,
    deltaPct,
    categoryBreakdown,
    rootCategoryBreakdown,
    topCategories: rootCategoryBreakdown.slice(0, 5),
    topActivities,
    tagStats,
    milestoneStats,
    hourlyDistribution: byHour,
    dailyTrends,
  };
}

const WEEKDAY_LABELS = Object.freeze(['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']);
const MONDAY_FIRST_INDEXES = Object.freeze([1, 2, 3, 4, 5, 6, 0]);
const TIME_BANDS = Object.freeze([
  { id: 'night', label: 'Nuit (00-06h)', minHour: 0, maxHour: 6 },
  { id: 'morning', label: 'Matin (06-12h)', minHour: 6, maxHour: 12 },
  { id: 'afternoon', label: 'Après-midi (12-18h)', minHour: 12, maxHour: 18 },
  { id: 'evening', label: 'Soir (18-24h)', minHour: 18, maxHour: 24 },
]);

function formatMetricValue(value, metric) {
  if (metric === 'count') {
    const n = Math.round(value);
    return `${n} session${n > 1 ? 's' : ''}`;
  }
  return formatDuration(value);
}

function selectMetricValue(item, metric) {
  if (!item) return 0;
  if (metric === 'count') return item.count || 0;
  if (metric === 'avg') return item.count > 0 ? Math.round((item.minutes || 0) / item.count) : 0;
  if (metric === 'max') return item.max || item.maxMins || 0;
  return item.minutes || 0;
}

function buildRootResolver(categories = []) {
  const categoryMap = new Map(categories.map(c => [c.id, c]));
  return (catId) => {
    if (!catId) return { id: '__uncategorized__', label: 'Sans catégorie', color: '#948C7E' };
    let current = categoryMap.get(catId);
    if (!current) return { id: '__uncategorized__', label: 'Sans catégorie', color: '#948C7E' };
    const visited = new Set();
    while (current.parentId && !visited.has(current.id)) {
      visited.add(current.id);
      const parent = categoryMap.get(current.parentId);
      if (!parent) break;
      current = parent;
    }
    return { id: current.id, label: current.label, color: current.color || '#6E7F72' };
  };
}

function finalizeSeries(items = [], metric = 'minutes') {
  const totalValue = items.reduce((s, item) => s + Math.max(0, item.value || 0), 0);
  const totalMinutes = items.reduce((s, item) => s + Math.max(0, item.minutes || 0), 0);
  const totalCount = items.reduce((s, item) => s + Math.max(0, item.count || 0), 0);

  const series = items.map(item => {
    const value = Math.max(0, Number(item.value) || 0);
    const pct = totalValue > 0 ? (value / totalValue) * 100 : 0;
    return {
      ...item,
      value,
      formattedValue: formatMetricValue(value, metric),
      avgMinutes: item.count > 0 ? Math.round(item.minutes / item.count) : 0,
      formattedMinutes: formatDuration(item.minutes),
      formattedAvg: formatDuration(item.count > 0 ? Math.round(item.minutes / item.count) : 0),
      sharePct: Math.round(pct * 10) / 10,
      shareFormatted: `${(Math.round(pct * 10) / 10).toFixed(1)}%`,
    };
  });

  return {
    metric,
    unit: metric === 'count' ? 'sessions' : 'min',
    totalValue,
    totalMinutes,
    totalCount,
    formattedTotal: metric === 'avg'
      ? formatMetricValue(totalCount > 0 ? Math.round(totalMinutes / totalCount) : 0, 'avg')
      : formatMetricValue(totalValue, metric),
    empty: series.every(s => s.value === 0) || series.length === 0,
    series,
  };
}

/**
 * Builds a normalized dataset for any customizable dashboard chart widget.
 * Pure function: ({ entries, categories, dataSource, metric, period, customRange, categoryFilter, activityFilter, timeFilter, timeToleranceMins, timeGrain, refDate }) -> Dataset
 */
export function buildCustomDashboardDataset({
  entries = [],
  categories = [],
  tags = [],
  milestones = [],
  dataSource = 'daily',
  metric = 'minutes',
  period = PERIODS.DAYS_7,
  customRange = null,
  categoryFilter = 'global',
  activityFilter = 'global',
  tagFilter = 'global',
  tagPhaseFilter = 'global',
  milestoneFilter = 'global',
  milestonePhaseFilter = 'global',
  timeFilter = 'all',
  timeToleranceMins = 30,
  timeGrain = 'day',
  refDate = today(),
  includeAppObservations = false,
} = {}) {
  if (dataSource === 'agenda' || dataSource === 'gantt') {
    return buildDailyAgendaDataset({
      entries,
      categories,
      tags,
      milestones,
      period,
      customRange,
      categoryFilter,
      activityFilter,
      tagFilter,
      tagPhaseFilter,
      milestoneFilter,
      milestonePhaseFilter,
      timeFilter,
      timeToleranceMins,
      metric,
      refDate,
    });
  }

  const catFiltered = filterEntriesByCategorySubtree(entries, categories, categoryFilter);
  const actFiltered = filterEntriesByActivity(catFiltered, activityFilter);
  const tagFiltered = filterEntriesByTag(actFiltered, tagFilter, tagPhaseFilter);
  const milestoneFiltered = filterEntriesByMilestone(tagFiltered, milestoneFilter, milestonePhaseFilter);
  const primaryOnly = includeAppObservations ? milestoneFiltered : partitionEntriesByKind(milestoneFiltered).primaryEntries;
  const periodFiltered = filterEntriesByPeriod(
    primaryOnly,
    period,
    refDate,
    customRange
  );
  const periodEntries = filterEntriesByTimeFilter(periodFiltered, timeFilter, timeToleranceMins);

  const categoryMap = new Map(categories.map(c => [c.id, c]));
  const resolveRoot = buildRootResolver(categories);

  if (dataSource === 'daily') {
    if (timeGrain === 'raw') {
      const sortedSessions = [...periodEntries]
        .filter(e => e && e.date)
        .sort(compareEntriesChronological);

      const usedLabels = new Map();
      const seriesItems = [];
      const rows = [];

      sortedSessions.forEach((entry, idx) => {
        const mins = Math.max(0, Number(entry.mins) || 0);
        const secs = getEntryDurationSeconds(entry);
        const cat = entry.categoryId ? categoryMap.get(entry.categoryId) : null;
        const root = resolveRoot(entry.categoryId);
        const color = cat?.color || root.color || '#3F7068';
        const shortDate = entry.date ? entry.date.slice(5).replace('-', '/') : '';
        const timePart = entry.start || '';
        const baseLabel = timePart ? `${shortDate} ${timePart}` : shortDate;
        const seenCount = (usedLabels.get(baseLabel) || 0) + 1;
        usedLabels.set(baseLabel, seenCount);
        const uniqueLabel = seenCount > 1 ? `${baseLabel} ·${seenCount}` : baseLabel;

        const actName = String(entry.activity || '').trim() || 'Activité';
        const timeSpan = entry.start && entry.end ? `${entry.start}–${entry.end}` : (entry.start || '');
        const fullLabel = [entry.date, timeSpan, actName].filter(Boolean).join(' · ');

        const itemStats = { minutes: mins, count: 1, max: mins };
        const value = selectMetricValue(itemStats, metric);

        seriesItems.push({
          key: entry.id || `${entry.date}-${timePart || idx}-${idx}`,
          label: uniqueLabel,
          fullLabel,
          subLabel: `${actName}${cat?.label ? ` · ${cat.label}` : ''}`,
          color,
          date: entry.date,
          start: entry.start || '',
          end: entry.end || '',
          activity: actName,
          minutes: mins,
          secs,
          count: 1,
          max: mins,
          value,
        });

        rows.push({
          id: entry.id || `raw-${idx}`,
          date: entry.date,
          start: entry.start || '',
          end: entry.end || '',
          activity: actName,
          label: uniqueLabel,
          total: value,
          minutes: mins,
          secs,
          count: 1,
          max: mins,
          valuesByStack: { [root.id]: value },
        });
      });

      const finalized = finalizeSeries(seriesItems, metric);
      const evolutionSummary = computeEvolutionSummary(sortedSessions, {
        series: finalized.series,
        timeGrain: 'raw',
        metric,
      });

      return {
        dataSource,
        timeGrain: 'raw',
        ...finalized,
        stacks: [],
        rows,
        evolutionSummary,
      };
    }

    const byDay = new Map();
    const stackMeta = new Map();

    for (const entry of periodEntries) {
      if (!entry.date) continue;
      const mins = Math.max(0, Number(entry.mins) || 0);
      const root = resolveRoot(entry.categoryId);
      stackMeta.set(root.id, root);

      if (!byDay.has(entry.date)) {
        byDay.set(entry.date, {
          date: entry.date,
          minutes: 0,
          count: 0,
          max: 0,
          byStack: new Map(),
        });
      }
      const bucket = byDay.get(entry.date);
      bucket.minutes += mins;
      bucket.count += 1;
      bucket.max = Math.max(bucket.max || 0, mins);

      const prevStack = bucket.byStack.get(root.id) || { minutes: 0, count: 0, max: 0 };
      bucket.byStack.set(root.id, {
        minutes: prevStack.minutes + mins,
        count: prevStack.count + 1,
        max: Math.max(prevStack.max || 0, mins),
      });
    }

    const dateRange = getDateRangeForPeriod(period, refDate, customRange);
    if (dateRange && dateRange.min && dateRange.max) {
      const dStart = new Date(`${dateRange.min}T12:00:00`);
      const dEnd = new Date(`${dateRange.max}T12:00:00`);
      const diffDays = Math.round((dEnd.getTime() - dStart.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays >= 0 && diffDays <= 62) {
        const curr = new Date(dStart);
        while (curr <= dEnd) {
          const ymd = curr.toISOString().slice(0, 10);
          if (!byDay.has(ymd)) {
            byDay.set(ymd, {
              date: ymd,
              minutes: 0,
              count: 0,
              max: 0,
              byStack: new Map(),
            });
          }
          curr.setDate(curr.getDate() + 1);
        }
      }
    }

    const sortedDays = [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date));
    const stacks = [...stackMeta.values()];

    let processedDays = sortedDays;

    if (timeGrain === 'cumulative') {
      let cumMins = 0;
      let cumCount = 0;
      let cumMax = 0;
      const stackRunning = new Map();

      processedDays = sortedDays.map(day => {
        cumMins += day.minutes;
        cumCount += day.count;
        cumMax = Math.max(cumMax, day.max || 0);

        const cumByStack = new Map();
        for (const stack of stacks) {
          const prev = stackRunning.get(stack.id) || 0;
          const st = day.byStack.get(stack.id) || { minutes: 0, count: 0, max: 0 };
          const next = prev + st.minutes;
          stackRunning.set(stack.id, next);
          cumByStack.set(stack.id, { minutes: next, count: cumCount, max: cumMax });
        }

        return {
          date: day.date,
          label: day.date.slice(5).replace('-', '/'),
          minutes: cumMins,
          count: cumCount,
          max: cumMax,
          byStack: cumByStack,
        };
      });
    } else if (timeGrain === 'week') {
      const byWeek = new Map();
      for (const day of sortedDays) {
        const d = new Date(`${day.date}T12:00:00`);
        const dayOfWeek = d.getDay();
        const diff = (dayOfWeek === 0 ? -6 : 1) - dayOfWeek;
        d.setDate(d.getDate() + diff);
        const weekKey = d.toISOString().slice(0, 10);

        if (!byWeek.has(weekKey)) {
          byWeek.set(weekKey, {
            date: weekKey,
            label: `Sem. ${weekKey.slice(5).replace('-', '/')}`,
            minutes: 0,
            count: 0,
            max: 0,
            byStack: new Map(),
          });
        }
        const wBucket = byWeek.get(weekKey);
        wBucket.minutes += day.minutes;
        wBucket.count += day.count;
        wBucket.max = Math.max(wBucket.max, day.max || 0);

        for (const stack of stacks) {
          const st = day.byStack.get(stack.id) || { minutes: 0, count: 0, max: 0 };
          const prevSt = wBucket.byStack.get(stack.id) || { minutes: 0, count: 0, max: 0 };
          wBucket.byStack.set(stack.id, {
            minutes: prevSt.minutes + st.minutes,
            count: prevSt.count + st.count,
            max: Math.max(prevSt.max, st.max || 0),
          });
        }
      }
      processedDays = [...byWeek.values()].sort((a, b) => a.date.localeCompare(b.date));
    } else if (timeGrain === 'month') {
      const byMonth = new Map();
      for (const day of sortedDays) {
        const monthKey = day.date.slice(0, 7);
        if (!byMonth.has(monthKey)) {
          byMonth.set(monthKey, {
            date: `${monthKey}-01`,
            label: `${monthKey.slice(5)}/${monthKey.slice(0, 4)}`,
            minutes: 0,
            count: 0,
            max: 0,
            byStack: new Map(),
          });
        }
        const mBucket = byMonth.get(monthKey);
        mBucket.minutes += day.minutes;
        mBucket.count += day.count;
        mBucket.max = Math.max(mBucket.max, day.max || 0);

        for (const stack of stacks) {
          const st = day.byStack.get(stack.id) || { minutes: 0, count: 0, max: 0 };
          const prevSt = mBucket.byStack.get(stack.id) || { minutes: 0, count: 0, max: 0 };
          mBucket.byStack.set(stack.id, {
            minutes: prevSt.minutes + st.minutes,
            count: prevSt.count + st.count,
            max: Math.max(prevSt.max, st.max || 0),
          });
        }
      }
      processedDays = [...byMonth.values()].sort((a, b) => a.date.localeCompare(b.date));
    }

    const seriesItems = processedDays.map(day => {
      const value = selectMetricValue(day, metric);
      return {
        key: day.date,
        label: day.label || day.date.slice(5).replace('-', '/'),
        fullLabel: day.date,
        color: '#3F7068',
        minutes: day.minutes,
        count: day.count,
        max: day.max,
        value,
      };
    });

    const rows = processedDays.map(day => {
      const valuesByStack = {};
      for (const stack of stacks) {
        const st = day.byStack.get(stack.id) || { minutes: 0, count: 0, max: 0 };
        valuesByStack[stack.id] = selectMetricValue(st, metric);
      }
      return {
        date: day.date,
        label: day.label || day.date.slice(5).replace('-', '/'),
        total: selectMetricValue(day, metric),
        minutes: day.minutes,
        count: day.count,
        max: day.max,
        valuesByStack,
      };
    });

    const finalized = finalizeSeries(seriesItems, metric);
    const evolutionSummary = computeEvolutionSummary(periodEntries, {
      series: finalized.series,
      timeGrain,
      metric,
    });

    return {
      dataSource,
      timeGrain,
      ...finalized,
      stacks,
      rows,
      evolutionSummary,
    };
  }

  if (dataSource === 'categories') {
    const breakdown = aggregateCategoryBreakdown(periodEntries, categories)
      .filter(c => !c.parentId || c.id === '__uncategorized__');
    const items = breakdown.map(c => ({
      key: c.id,
      label: c.label,
      color: c.color,
      minutes: c.totalMins,
      count: c.count,
      max: c.max,
      value: selectMetricValue({ minutes: c.totalMins, count: c.count, max: c.max }, metric),
    }));
    items.sort((a, b) => b.value - a.value);
    return { dataSource, ...finalizeSeries(items, metric) };
  }

  if (dataSource === 'subcategories') {
    const directMap = new Map();
    for (const entry of periodEntries) {
      const mins = Math.max(0, Number(entry.mins) || 0);
      const id = entry.categoryId || '__uncategorized__';
      const prev = directMap.get(id) || { minutes: 0, count: 0, max: 0 };
      directMap.set(id, {
        minutes: prev.minutes + mins,
        count: prev.count + 1,
        max: Math.max(prev.max || 0, mins),
      });
    }
    const items = [...directMap.entries()].map(([id, agg]) => {
      const cat = id === '__uncategorized__' ? null : categoryMap.get(id);
      return {
        key: id,
        label: cat ? cat.label : 'Sans catégorie',
        color: cat?.color || '#948C7E',
        minutes: agg.minutes,
        count: agg.count,
        max: agg.max,
        value: selectMetricValue(agg, metric),
      };
    }).sort((a, b) => b.value - a.value);
    return { dataSource, ...finalizeSeries(items, metric) };
  }

  if (dataSource === 'activities') {
    const top = aggregateTopActivities(periodEntries, categories, 12);
    const items = top.map(act => ({
      key: act.name,
      label: act.name,
      subLabel: act.categoryLabel,
      color: act.categoryColor,
      minutes: act.totalMins,
      count: act.count,
      max: act.maxMins,
      value: selectMetricValue({ minutes: act.totalMins, count: act.count, max: act.maxMins }, metric),
    })).sort((a, b) => b.value - a.value);
    return { dataSource, ...finalizeSeries(items, metric) };
  }

  if (dataSource === 'tags') {
    const tagStats = computeTagStatistics({
      entries: periodEntries,
      tags,
      phaseFilter: tagPhaseFilter,
    });
    const items = tagStats.items.map((item) => {
      const phaseParts = TAG_PHASE_LIST
        .filter(p => (item.phases?.[p]?.count || 0) > 0)
        .map(p => `${TAG_PHASE_SHORT_LABELS[p]} ${item.phases[p].count}`);
      return {
        key: item.id,
        label: item.label,
        subLabel: phaseParts.join(' · '),
        color: item.color,
        minutes: item.totalMins,
        count: item.count,
        max: item.maxMins,
        phases: item.phases,
        topActivities: item.topActivities,
        value: selectMetricValue({ minutes: item.totalMins, count: item.count, max: item.maxMins }, metric),
      };
    });
    if (items.length === 0 && tagFilter === '__untagged__' && tagStats.untaggedSessions > 0) {
      items.push({
        key: '__untagged__',
        label: 'Sans étiquette',
        subLabel: '',
        color: '#948C7E',
        minutes: tagStats.untaggedMinutes,
        count: tagStats.untaggedSessions,
        max: tagStats.untaggedMinutes,
        value: selectMetricValue({ minutes: tagStats.untaggedMinutes, count: tagStats.untaggedSessions, max: tagStats.untaggedMinutes }, metric),
      });
    }
    items.sort((a, b) => b.value - a.value);
    return { dataSource, tagStats, ...finalizeSeries(items, metric) };
  }

  if (dataSource === 'milestones') {
    const milestoneStats = computeMilestoneStatistics({
      entries: periodEntries,
      milestones,
      phaseFilter: milestonePhaseFilter,
    });
    const items = milestoneStats.items.map((item) => {
      const phaseParts = MILESTONE_PHASE_LIST
        .filter(p => (item.phases?.[p]?.count || 0) > 0)
        .map(p => `${MILESTONE_PHASE_SHORT_LABELS[p]} ${item.phases[p].count}`);
      const occSuffix = item.occurrenceCount > item.count
        ? `${item.occurrenceCount} jalons`
        : `${item.count} sess.`;
      return {
        key: item.id,
        label: item.label,
        subLabel: [occSuffix, ...phaseParts].filter(Boolean).join(' · '),
        color: item.color,
        minutes: item.totalMins,
        count: metric === 'count' ? item.occurrenceCount : item.count,
        max: item.maxMins,
        occurrenceCount: item.occurrenceCount,
        phases: item.phases,
        topActivities: item.topActivities,
        value: selectMetricValue(
          {
            minutes: item.totalMins,
            count: item.occurrenceCount,
            max: item.maxMins,
          },
          metric
        ),
      };
    });
    items.sort((a, b) => b.value - a.value);
    return { dataSource, milestoneStats, ...finalizeSeries(items, metric) };
  }

  if (dataSource === 'hourly') {
    const buckets = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      minutes: 0,
      count: 0,
      max: 0,
    }));
    for (const entry of periodEntries) {
      const mins = Math.max(0, Number(entry.mins) || 0);
      const hour = Number(String(entry.start || '').slice(0, 2));
      if (Number.isInteger(hour) && hour >= 0 && hour < 24) {
        buckets[hour].minutes += mins;
        buckets[hour].count += 1;
        buckets[hour].max = Math.max(buckets[hour].max, mins);
      }
    }
    const items = buckets.map(b => ({
      key: String(b.hour),
      label: `${String(b.hour).padStart(2, '0')}h`,
      color: '#4A5A75',
      minutes: b.minutes,
      count: b.count,
      max: b.max,
      value: selectMetricValue(b, metric),
    }));
    return { dataSource, ...finalizeSeries(items, metric) };
  }

  if (dataSource === 'weekday') {
    const buckets = Array.from({ length: 7 }, (_, idx) => ({
      dayIdx: idx,
      minutes: 0,
      count: 0,
      max: 0,
    }));
    for (const entry of periodEntries) {
      if (!entry.date) continue;
      const d = new Date(`${entry.date}T12:00:00`);
      if (Number.isNaN(d.getTime())) continue;
      const idx = d.getDay();
      const mins = Math.max(0, Number(entry.mins) || 0);
      buckets[idx].minutes += mins;
      buckets[idx].count += 1;
      buckets[idx].max = Math.max(buckets[idx].max, mins);
    }
    const items = MONDAY_FIRST_INDEXES.map(dayIdx => {
      const b = buckets[dayIdx];
      return {
        key: String(dayIdx),
        label: WEEKDAY_LABELS[dayIdx],
        color: '#8C6D3F',
        minutes: b.minutes,
        count: b.count,
        max: b.max,
        value: selectMetricValue(b, metric),
      };
    });
    return { dataSource, ...finalizeSeries(items, metric) };
  }

  if (dataSource === 'heatmap') {
    const grid = Array.from({ length: 7 }, () =>
      TIME_BANDS.map(() => ({ minutes: 0, count: 0, max: 0 }))
    );

    for (const entry of periodEntries) {
      if (!entry.date) continue;
      const d = new Date(`${entry.date}T12:00:00`);
      if (Number.isNaN(d.getTime())) continue;
      const monIdx = MONDAY_FIRST_INDEXES.indexOf(d.getDay());
      const hour = Number(String(entry.start || '').slice(0, 2));
      const bandIdx = Number.isInteger(hour) && hour >= 0 && hour < 24
        ? TIME_BANDS.findIndex(b => hour >= b.minHour && hour < b.maxHour)
        : 1;
      const cell = grid[monIdx][Math.max(0, bandIdx)];
      const mins = Math.max(0, Number(entry.mins) || 0);
      cell.minutes += mins;
      cell.count += 1;
      cell.max = Math.max(cell.max, mins);
    }

    const rowLabels = MONDAY_FIRST_INDEXES.map(i => WEEKDAY_LABELS[i]);
    const colLabels = TIME_BANDS.map(b => b.label);
    const cells = [];
    const seriesItems = [];

    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < TIME_BANDS.length; c += 1) {
        const agg = grid[r][c];
        const value = selectMetricValue(agg, metric);
        const cell = {
          rowIdx: r,
          colIdx: c,
          rowLabel: rowLabels[r],
          colLabel: colLabels[c],
          minutes: agg.minutes,
          count: agg.count,
          max: agg.max,
          value,
          formattedValue: formatMetricValue(value, metric),
        };
        cells.push(cell);
        if (value > 0) {
          seriesItems.push({
            key: `${r}-${c}`,
            label: `${rowLabels[r]} · ${colLabels[c]}`,
            color: '#3F7068',
            minutes: agg.minutes,
            count: agg.count,
            max: agg.max,
            value,
          });
        }
      }
    }

    const maxValue = cells.reduce((m, c) => Math.max(m, c.value), 0);
    return {
      dataSource,
      ...finalizeSeries(seriesItems, metric),
      rowLabels,
      colLabels,
      cells,
      maxValue,
    };
  }

  if (dataSource === 'mode') {
    const timerAgg = { minutes: 0, count: 0, max: 0 };
    const manualAgg = { minutes: 0, count: 0, max: 0 };
    for (const entry of periodEntries) {
      const mins = Math.max(0, Number(entry.mins) || 0);
      const isTimer = entry.viaTimer === true || entry.manual === false;
      const target = isTimer ? timerAgg : manualAgg;
      target.minutes += mins;
      target.count += 1;
      target.max = Math.max(target.max, mins);
    }
    const items = [
      {
        id: 'chrono',
        key: 'chrono',
        label: 'Chronomètre',
        color: '#3F7068',
        minutes: timerAgg.minutes,
        count: timerAgg.count,
        max: timerAgg.max,
        value: selectMetricValue(timerAgg, metric),
      },
      {
        id: 'manual',
        key: 'manual',
        label: 'Saisie manuelle',
        color: '#8C6D3F',
        minutes: manualAgg.minutes,
        count: manualAgg.count,
        max: manualAgg.max,
        value: selectMetricValue(manualAgg, metric),
      },
    ].filter(item => item.count > 0 || item.minutes > 0);
    return { dataSource, ...finalizeSeries(items, metric) };
  }

  if (dataSource === 'durationBuckets') {
    const defs = [
      { key: 'lt15', label: '< 15 min', color: '#8B93A1', match: m => m < 15 },
      { key: '15_30', label: '15–30 min', color: '#5C7A5E', match: m => m >= 15 && m < 30 },
      { key: '30_60', label: '30–60 min', color: '#3F7068', match: m => m >= 30 && m < 60 },
      { key: '60_120', label: '1–2 h', color: '#8C6D3F', match: m => m >= 60 && m < 120 },
      { key: 'gt120', label: '> 2 h', color: '#4A5A75', match: m => m >= 120 },
    ];
    const aggs = defs.map(d => ({ ...d, minutes: 0, count: 0 }));
    for (const entry of periodEntries) {
      const mins = Math.max(0, Number(entry.mins) || 0);
      const bucket = aggs.find(b => b.match(mins)) || aggs[0];
      bucket.minutes += mins;
      bucket.count += 1;
    }
    const items = aggs.map(b => ({
      key: b.key,
      label: b.label,
      color: b.color,
      minutes: b.minutes,
      count: b.count,
      value: selectMetricValue(b, metric),
    }));
    return { dataSource, ...finalizeSeries(items, metric) };
  }

  if (dataSource === 'agenda' || dataSource === 'gantt') {
    return buildDailyAgendaDataset({
      entries,
      categories,
      tags,
      milestones,
      period,
      customRange,
      categoryFilter,
      activityFilter,
      tagFilter,
      tagPhaseFilter,
      milestoneFilter,
      milestonePhaseFilter,
      timeFilter,
      timeToleranceMins,
      metric,
      refDate,
    });
  }

  return { dataSource, ...finalizeSeries([], metric) };
}

function resolveAgendaCategoryMeta(categoryId, categoryMap) {
  if (!categoryId) {
    return { id: null, label: 'Sans catégorie', color: '#948C7E' };
  }
  const cat = categoryMap.get(categoryId);
  if (!cat) {
    return { id: categoryId, label: 'Sans catégorie', color: '#948C7E' };
  }
  return {
    id: cat.id,
    label: cat.label || 'Sans catégorie',
    color: cat.color || '#6E7F72',
  };
}

/**
 * Assigns non-overlapping horizontal lane indices for overlapping or parallel agenda blocks.
 */
export function assignAgendaOverlapLanes(items = []) {
  if (!Array.isArray(items) || items.length === 0) return [];

  const sorted = [...items]
    .map(item => {
      const startMinutes = Math.max(0, Math.min(MINUTES_PER_DAY - 1, Number(item.startMinutes) || 0));
      const rawEnd = Number(item.endMinutes);
      const endMinutes = Number.isFinite(rawEnd)
        ? Math.max(startMinutes, Math.min(MINUTES_PER_DAY, rawEnd))
        : Math.min(MINUTES_PER_DAY, startMinutes + Math.max(1, Number(item.mins) || 0));
      const visualEnd = Math.min(MINUTES_PER_DAY, Math.max(startMinutes + 15, endMinutes));
      return {
        ...item,
        startMinutes,
        endMinutes,
        _visualEnd: visualEnd,
      };
    })
    .sort((a, b) => (
      a.startMinutes - b.startMinutes
      || b._visualEnd - a._visualEnd
      || String(a.activity || '').localeCompare(String(b.activity || ''), 'fr')
    ));

  // Partition into connected overlapping clusters
  const clusters = [];
  let currentCluster = [];
  let clusterMaxEnd = -1;

  for (const item of sorted) {
    if (currentCluster.length === 0 || item.startMinutes < clusterMaxEnd) {
      currentCluster.push(item);
      clusterMaxEnd = Math.max(clusterMaxEnd, item._visualEnd);
    } else {
      clusters.push(currentCluster);
      currentCluster = [item];
      clusterMaxEnd = item._visualEnd;
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  const laidOut = [];
  for (const cluster of clusters) {
    const laneEnds = [];
    const placed = [];
    for (const item of cluster) {
      let laneIndex = laneEnds.findIndex(endMin => endMin <= item.startMinutes);
      if (laneIndex === -1) {
        laneIndex = laneEnds.length;
        laneEnds.push(item._visualEnd);
      } else {
        laneEnds[laneIndex] = item._visualEnd;
      }
      placed.push({ item, laneIndex });
    }
    const laneCount = Math.max(1, laneEnds.length);
    for (const entry of placed) {
      const { _visualEnd, ...cleanItem } = entry.item;
      laidOut.push({
        ...cleanItem,
        laneIndex: entry.laneIndex,
        laneCount,
      });
    }
  }

  return laidOut;
}

function formatAgendaDateLabel(ymd) {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return String(ymd || '');
  const [y, m, d] = ymd.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d, 12, 0, 0);
  if (Number.isNaN(dateObj.getTime())) return ymd;
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(dateObj);
  } catch {
    return ymd;
  }
}

function formatAgendaShortLabel(ymd) {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return String(ymd || '');
  const [y, m, d] = ymd.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d, 12, 0, 0);
  if (Number.isNaN(dateObj.getTime())) return ymd.slice(5).replace('-', '/');
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
    }).format(dateObj);
  } catch {
    return ymd.slice(5).replace('-', '/');
  }
}

function localDateYmd(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function buildPauseSegmentsForDate(
  pauseHistory = [],
  {
    pausedMs = null,
    dateStr = '',
    windowStartMin = 0,
    windowEndMin = MINUTES_PER_DAY,
    isOngoingPaused = false,
    nowTs = Date.now(),
    pausedAt = null,
  } = {}
) {
  const safeNow = isOngoingPaused ? (Number.isFinite(Number(nowTs)) ? Number(nowTs) : Date.now()) : null;
  const safePausedAt = isOngoingPaused && Number.isFinite(Number(pausedAt)) && Number(pausedAt) > 0
    ? Number(pausedAt)
    : null;
  const pauseSummary = computePauseSummary(pauseHistory, {
    pausedMs,
    nowTs: safeNow,
    pausedAt: safePausedAt,
  });

  const segments = [];
  if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dayStartMs = new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
    const dayEndMs = dayStartMs + 86_400_000;

    for (const iv of pauseSummary.intervals) {
      const ivEndTs = Number.isFinite(iv.endTs) ? iv.endTs : iv.startTs;
      const clippedStart = Math.max(dayStartMs, iv.startTs);
      const clippedEnd = Math.min(dayEndMs, ivEndTs);
      if (clippedEnd <= clippedStart) continue;
      const rawStartMin = (clippedStart - dayStartMs) / 60000;
      const rawEndMin = (clippedEnd - dayStartMs) / 60000;
      const startMinutes = Math.max(windowStartMin, rawStartMin);
      const endMinutes = Math.min(windowEndMin, rawEndMin);
      if (endMinutes <= startMinutes) continue;
      segments.push({
        startMinutes,
        endMinutes,
        start: iv.startTime,
        end: iv.endTime,
        durationMs: iv.durationMs,
        durationMins: iv.durationMins,
        durationSecs: iv.durationSecs,
        isOngoing: iv.isOngoing,
      });
    }

    // Fallback when timer is paused without an explicit pauseHistory record
    if (segments.length === 0 && isOngoingPaused && safePausedAt && safeNow && safeNow > safePausedAt) {
      const clippedStart = Math.max(dayStartMs, safePausedAt);
      const clippedEnd = Math.min(dayEndMs, safeNow);
      if (clippedEnd > clippedStart) {
        const startMinutes = Math.max(windowStartMin, (clippedStart - dayStartMs) / 60000);
        const endMinutes = Math.min(windowEndMin, (clippedEnd - dayStartMs) / 60000);
        if (endMinutes > startMinutes) {
          const durationMs = clippedEnd - clippedStart;
          segments.push({
            startMinutes,
            endMinutes,
            start: formatTime(Math.floor(startMinutes)),
            end: formatTime(Math.floor(endMinutes)),
            durationMs,
            durationMins: Math.floor(durationMs / 60000),
            durationSecs: Math.max(1, Math.floor(durationMs / 1000)),
            isOngoing: true,
          });
        }
      }
    }
  }

  const formattedPauseDuration = pauseSummary.totalPausedMs > 0
    ? formatDuration(pauseSummary.totalPausedMins, { durationSecs: pauseSummary.totalPausedSecs })
    : '';

  return {
    totalPausedMs: pauseSummary.totalPausedMs,
    totalPausedMins: pauseSummary.totalPausedMins,
    totalPausedSecs: pauseSummary.totalPausedSecs,
    pauseCount: pauseSummary.pauseCount,
    formattedPauseDuration,
    segments,
  };
}

/**
 * Builds an hourly day-agenda dataset for visualizing recordings like a calendar schedule.
 */
export function buildDailyAgendaDataset({
  entries = [],
  categories = [],
  tags = [],
  milestones = [],
  targetDate = null,
  period = PERIODS.TODAY,
  customRange = null,
  categoryFilter = 'global',
  activityFilter = 'global',
  tagFilter = 'global',
  tagPhaseFilter = 'global',
  milestoneFilter = 'global',
  milestonePhaseFilter = 'global',
  timeFilter = 'all',
  timeToleranceMins = 30,
  metric = 'minutes',
  activeTimer = null,
  activeAsyncTimers = [],
  pausedTimers = [],
  refDate = today(),
  nowTs = Date.now(),
  fullDay = false,
} = {}) {
  const categoryList = Array.isArray(categories) ? categories : [];
  const categoryMap = new Map(categoryList.map(c => [c.id, c]));
  const tagLabelMap = new Map((Array.isArray(tags) ? tags : []).filter(t => t?.id).map(t => [t.id, t.label]));
  const milestoneLabelMap = new Map((Array.isArray(milestones) ? milestones : []).filter(m => m?.id).map(m => [m.id, m.label]));

  const catFiltered = filterEntriesByCategorySubtree(entries, categoryList, categoryFilter);
  const actFiltered = filterEntriesByActivity(catFiltered, activityFilter);
  const tagFiltered = filterEntriesByTag(actFiltered, tagFilter, tagPhaseFilter);
  const milestoneFiltered = filterEntriesByMilestone(tagFiltered, milestoneFilter, milestonePhaseFilter);
  const periodFiltered = filterEntriesByPeriod(milestoneFiltered, period, refDate, customRange);
  const periodEntries = filterEntriesByTimeFilter(periodFiltered, timeFilter, timeToleranceMins);
  const dateRange = getDateRangeForPeriod(period, refDate, customRange);

  const safeNowTs = Number.isFinite(Number(nowTs)) ? Number(nowTs) : Date.now();
  const nowDateObj = new Date(safeNowTs);
  const liveNowMinutes = nowDateObj.getHours() * 60 + nowDateObj.getMinutes();

  const recordedKeySet = new Set(
    periodEntries
      .filter(seg => seg?.id && seg?.date)
      .map(seg => `${seg.id}::${seg.date}`)
  );

  const liveRawItems = [];
  const seenLiveIds = new Set();

  const pushLiveTimer = (timer, isAsync, { isPaused = false } = {}) => {
    if (!timer || !timer.activity) return;
    const candidate = {
      activity: String(timer.activity || '').trim() || 'Activité',
      categoryId: timer.categoryId ?? timer.cat ?? null,
      tags: Array.isArray(timer.tags) ? timer.tags : [],
      milestones: Array.isArray(timer.milestones) ? timer.milestones : [],
    };
    const liveKey = timer.id
      ? `id:${timer.id}`
      : `anon:${isPaused ? 'paused' : 'live'}:${candidate.activity.toLowerCase()}::${timer.date || ''}::${timer.startTime || ''}::${Number(timer.startTs) || ''}`;
    if (seenLiveIds.has(liveKey)) return;
    seenLiveIds.add(liveKey);

    if (
      filterEntriesByMilestone(
        filterEntriesByTag(
          filterEntriesByActivity(filterEntriesByCategorySubtree([candidate], categoryList, categoryFilter), activityFilter),
          tagFilter,
          tagPhaseFilter
        ),
        milestoneFilter,
        milestonePhaseFilter
      ).length === 0
    ) {
      return;
    }

    const startTsNum = Number(timer.startTs);
    let initialDate = typeof timer.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(timer.date)
      ? timer.date
      : null;
    let initialStartMins = parseTime(timer.startTime);

    if (Number.isFinite(startTsNum) && startTsNum > 0) {
      const sd = new Date(startTsNum);
      if (!initialDate) initialDate = localDateYmd(sd);
      if (initialStartMins === null) {
        initialStartMins = sd.getHours() * 60 + sd.getMinutes();
      }
    }

    if (!initialDate) initialDate = refDate;
    if (initialStartMins === null) return;

    const effectiveEndDate = initialDate <= refDate ? refDate : initialDate;
    const catMeta = resolveAgendaCategoryMeta(candidate.categoryId, categoryMap);
    const pausedAtNum = Number(timer.pausedAt);
    const activeBoundTs = isPaused && Number.isFinite(pausedAtNum) && pausedAtNum > 0
      ? Math.min(safeNowTs, pausedAtNum)
      : safeNowTs;
    const totalActiveMs = Number.isFinite(startTsNum) && startTsNum > 0
      ? Math.max(0, activeBoundTs - startTsNum - Math.max(0, Number(timer.pausedMs) || 0))
      : null;
    const totalElapsedMins = totalActiveMs !== null
      ? Math.max(0, Math.floor(totalActiveMs / 60000))
      : null;
    const totalElapsedSecs = totalActiveMs !== null && totalActiveMs > 0
      ? Math.max(1, Math.floor(totalActiveMs / 1000))
      : null;

    let cursorDate = initialDate;
    let guard = 0;
    while (cursorDate <= effectiveEndDate && guard < 14) {
      guard += 1;
      const sliceStart = cursorDate === initialDate ? initialStartMins : 0;
      const sliceEnd = cursorDate === refDate
        ? Math.max(sliceStart + 1, liveNowMinutes)
        : MINUTES_PER_DAY;
      const sliceMins = cursorDate === initialDate && cursorDate === refDate && totalElapsedMins !== null
        ? totalElapsedMins
        : Math.max(1, sliceEnd - sliceStart);
      const sliceSecs = cursorDate === initialDate && cursorDate === refDate && totalElapsedSecs !== null
        ? totalElapsedSecs
        : null;

      const withinRange = !dateRange
        || ((!dateRange.min || cursorDate >= dateRange.min) && (!dateRange.max || cursorDate <= dateRange.max));

      const baseId = timer.id || `${isPaused ? 'paused' : 'live'}-${isAsync ? 'async' : 'main'}-${initialDate}-${initialStartMins}`;
      const alreadyRecordedOnSlice = timer.id && recordedKeySet.has(`${timer.id}::${cursorDate}`);

      if (withinRange && !alreadyRecordedOnSlice) {
        const clampedEnd = Math.min(MINUTES_PER_DAY, sliceEnd);
        const pauseInfo = buildPauseSegmentsForDate(timer.pauseHistory, {
          pausedMs: timer.pausedMs,
          dateStr: cursorDate,
          windowStartMin: sliceStart,
          windowEndMin: clampedEnd,
          isOngoingPaused: isPaused,
          nowTs: safeNowTs,
          pausedAt: isPaused ? (pausedAtNum || safeNowTs) : null,
        });
        liveRawItems.push({
          id: cursorDate === initialDate ? baseId : `${baseId}::${cursorDate}`,
          baseTimerId: baseId,
          date: cursorDate,
          activity: candidate.activity,
          categoryId: catMeta.id,
          categoryLabel: catMeta.label,
          categoryColor: catMeta.color,
          start: cursorDate === initialDate ? (timer.startTime || formatTime(sliceStart)) : '00:00',
          end: sliceEnd >= MINUTES_PER_DAY ? '00:00' : formatTime(sliceEnd),
          startMinutes: sliceStart,
          endMinutes: clampedEnd,
          mins: sliceMins,
          ...(sliceSecs !== null ? { durationSecs: sliceSecs } : {}),
          formattedDuration: formatDuration(sliceMins, { durationSecs: sliceSecs }),
          pausedMs: pauseInfo.totalPausedMs,
          pauseCount: pauseInfo.pauseCount,
          formattedPauseDuration: pauseInfo.formattedPauseDuration,
          pauseSegments: pauseInfo.segments,
          isAsync: Boolean(isAsync || timer.isAsync),
          appUsage: false,
          isAppObservation: false,
          isLive: !isPaused,
          isPaused: Boolean(isPaused),
          isUncommitted: true,
          notes: typeof timer.content === 'string' ? timer.content.trim() : '',
          tags: Array.isArray(timer.tags)
            ? timer.tags.map(r => ({ ...r, label: tagLabelMap.get(r?.tagId) || r?.tagId || '' }))
            : [],
          milestones: Array.isArray(timer.milestones)
            ? timer.milestones.map(m => ({ ...m, label: milestoneLabelMap.get(m?.milestoneId) || m?.label || '' }))
            : [],
        });
      }

      if (cursorDate === effectiveEndDate) break;
      cursorDate = addDays(cursorDate, 1);
    }
  };

  if (activeTimer) {
    pushLiveTimer(activeTimer, false, { isPaused: Boolean(activeTimer.pausedAt) });
  }
  if (Array.isArray(pausedTimers)) {
    for (const pausedT of pausedTimers) {
      pushLiveTimer(pausedT, Boolean(pausedT?.isAsync), { isPaused: true });
    }
  }
  if (Array.isArray(activeAsyncTimers)) {
    for (const asyncT of activeAsyncTimers) {
      pushLiveTimer(asyncT, true, { isPaused: false });
    }
  }

  const byDateSummary = new Map();
  for (const seg of periodEntries) {
    if (!seg?.date) continue;
    const prev = byDateSummary.get(seg.date) || { date: seg.date, minutes: 0, count: 0, allCount: 0 };
    prev.allCount += 1;
    if (!isAppObservationEntry(seg)) {
      prev.minutes += Math.max(0, Number(seg.mins) || 0);
      prev.count += 1;
    }
    byDateSummary.set(seg.date, prev);
  }

  const availableDates = [...byDateSummary.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(d => ({
      date: d.date,
      minutes: d.minutes,
      count: d.count,
      formattedMinutes: formatDuration(d.minutes),
    }));

  let selectedDate = typeof targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(targetDate)
    ? targetDate
    : null;
  if (!selectedDate) {
    if (period === PERIODS.TODAY || period === '1') {
      selectedDate = refDate;
    } else if (byDateSummary.has(refDate)) {
      selectedDate = refDate;
    } else if (availableDates.length > 0) {
      selectedDate = availableDates[availableDates.length - 1].date;
    } else {
      selectedDate = refDate;
    }
  }

  const columnDatesSet = new Set(availableDates.map(d => d.date));
  for (const live of liveRawItems) {
    columnDatesSet.add(live.date);
  }
  const columnDates = [...columnDatesSet].sort((a, b) => a.localeCompare(b));

  const columns = columnDates.length > 0
    ? columnDates.map(dateStr => {
        const dayRecorded = periodEntries
          .filter(seg => seg.date === dateStr)
          .map(seg => {
            const startMins = Number.isFinite(seg.startMinutes) ? seg.startMinutes : parseTime(seg.start);
            const endMins = Number.isFinite(seg.endMinutes) ? seg.endMinutes : parseTime(seg.end);
            if (startMins === null || endMins === null) return null;
            const resolvedEndMins = endMins >= startMins ? endMins : MINUTES_PER_DAY;
            const rawMinsVal = Number(seg.mins);
            const mins = Math.max(0, Number.isFinite(rawMinsVal) ? rawMinsVal : (resolvedEndMins - startMins));
            const segSecs = getEntryDurationSeconds(seg);
            const catMeta = resolveAgendaCategoryMeta(seg.categoryId ?? seg.cat ?? null, categoryMap);
            const isObs = isAppObservationEntry(seg);
            const pauseInfo = buildPauseSegmentsForDate(seg.pauseHistory, {
              pausedMs: seg.pausedMs,
              dateStr,
              windowStartMin: startMins,
              windowEndMin: resolvedEndMins,
            });
            return {
              id: seg.id || `${dateStr}-${startMins}-${seg.activity || 'act'}`,
              date: dateStr,
              activity: String(seg.activity || '').trim() || 'Activité',
              categoryId: catMeta.id,
              categoryLabel: catMeta.label,
              categoryColor: catMeta.color,
              start: seg.start || formatTime(startMins),
              end: seg.end || formatTime(endMins === MINUTES_PER_DAY ? 0 : endMins),
              startMinutes: startMins,
              endMinutes: resolvedEndMins,
              mins,
              durationSecs: segSecs,
              formattedDuration: formatDuration(mins, { durationSecs: segSecs }),
              pausedMs: pauseInfo.totalPausedMs,
              pauseCount: pauseInfo.pauseCount,
              formattedPauseDuration: pauseInfo.formattedPauseDuration,
              pauseSegments: pauseInfo.segments,
              isAsync: Boolean(seg.isAsync),
              appUsage: Boolean(seg.appUsage),
              isAppObservation: isObs,
              isLive: false,
              isPaused: false,
              isUncommitted: false,
              notes: typeof seg.notes === 'string' ? seg.notes.trim() : '',
              tags: Array.isArray(seg.tags)
                ? seg.tags.map(r => ({ ...r, label: tagLabelMap.get(r?.tagId) || r?.tagId || '' }))
                : [],
              milestones: Array.isArray(seg.milestones)
                ? seg.milestones.map(m => ({ ...m, label: milestoneLabelMap.get(m?.milestoneId) || m?.label || '' }))
                : [],
            };
          })
          .filter(Boolean);
        const dayLive = liveRawItems.filter(l => l.date === dateStr);
        const primaryDayRecorded = dayRecorded.filter(s => !s.isAppObservation);
        const colTotalMins = primaryDayRecorded.reduce((acc, s) => acc + (Number(s.mins) || 0), 0);
        return {
          date: dateStr,
          label: formatAgendaDateLabel(dateStr),
          shortLabel: formatAgendaShortLabel(dateStr),
          totalMinutes: colTotalMins,
          formattedMinutes: formatDuration(colTotalMins),
          sessionCount: primaryDayRecorded.length,
          items: assignAgendaOverlapLanes([...dayRecorded, ...dayLive]),
        };
      })
    : [{
        date: selectedDate,
        label: formatAgendaDateLabel(selectedDate),
        shortLabel: formatAgendaShortLabel(selectedDate),
        totalMinutes: 0,
        formattedMinutes: formatDuration(0),
        sessionCount: 0,
        items: [],
      }];

  const selectedCol = columns.find(c => c.date === selectedDate) || { items: [], totalMinutes: 0, sessionCount: 0 };
  const items = selectedCol.items;

  let startHour = 0;
  let endHour = 24;
  if (!fullDay) {
    const visibleItems = columns.flatMap(col => col.items || []);
    if (visibleItems.length > 0) {
      let minStart = Infinity;
      let maxEnd = -Infinity;
      for (const it of visibleItems) {
        minStart = Math.min(minStart, Number(it.startMinutes) || 0);
        maxEnd = Math.max(maxEnd, Number(it.endMinutes) || Number(it.startMinutes) || 0);
      }
      if (selectedDate === refDate && visibleItems.some(it => it.isLive) && Number.isFinite(liveNowMinutes)) {
        maxEnd = Math.max(maxEnd, liveNowMinutes);
      }
      let sHour = Math.max(0, Math.floor(minStart / 60) - 1);
      let eHour = Math.min(24, Math.ceil((maxEnd + 60) / 60));
      if (eHour - sHour < 6) {
        const deficit = 6 - (eHour - sHour);
        const padAfter = Math.min(24 - eHour, Math.ceil(deficit / 2));
        eHour += padAfter;
        sHour = Math.max(0, sHour - (deficit - padAfter));
      }
      startHour = sHour;
      endHour = Math.max(sHour + 1, eHour);
    } else if (selectedDate === refDate && Number.isFinite(liveNowMinutes)) {
      const centerHour = Math.floor(liveNowMinutes / 60);
      startHour = Math.max(0, Math.min(16, centerHour - 3));
      endHour = Math.min(24, Math.max(startHour + 6, centerHour + 3));
    } else {
      startHour = 7;
      endHour = 21;
    }
  }

  const totalMinutes = periodEntries
    .filter(seg => seg.date === selectedDate && !isAppObservationEntry(seg))
    .reduce((acc, seg) => acc + (Number(seg.mins) || 0), 0);

  const periodTotalMinutes = periodEntries
    .filter(seg => !isAppObservationEntry(seg))
    .reduce((acc, seg) => acc + (Number(seg.mins) || 0), 0);

  const nowMinutes = selectedDate === refDate ? liveNowMinutes : null;

  const seriesItems = items
    .filter(item => !item.isLive && !item.isPaused && !item.isUncommitted && !item.isAppObservation)
    .map(item => ({
      key: item.id,
      label: `${item.start}–${item.end} · ${item.activity}`,
      fullLabel: `${item.activity} (${item.start}–${item.end})`,
      subLabel: item.categoryLabel,
      color: item.categoryColor,
      minutes: item.mins,
      count: 1,
      max: item.mins,
      value: metric === 'count' ? 1 : item.mins,
    }));

  return {
    dataSource: 'agenda',
    selectedDate,
    refDate,
    availableDates,
    columns,
    startHour,
    endHour,
    fullDay: Boolean(fullDay),
    nowMinutes,
    liveNowMinutes,
    totalMinutes,
    periodTotalMinutes,
    formattedPeriodTotal: formatDuration(periodTotalMinutes),
    sessionCount: items.filter(i => !i.isLive && !i.isPaused && !i.isUncommitted && !i.isAppObservation).length,
    periodSessionCount: periodEntries.filter(seg => !isAppObservationEntry(seg)).length,
    liveCount: items.filter(i => i.isLive).length,
    pausedCount: items.filter(i => i.isPaused).length,
    items,
    ...finalizeSeries(seriesItems, metric),
    empty: periodEntries.length === 0 && liveRawItems.length === 0,
    formattedTotal: formatDuration(totalMinutes),
  };
}

export function getEntryDurationSeconds(entry) {
  if (!entry || typeof entry !== 'object') return 0;
  if (entry.durationSecs !== undefined && entry.durationSecs !== null) {
    const secs = Number(entry.durationSecs);
    if (Number.isFinite(secs) && secs >= 0) return Math.round(secs);
  }
  return Math.max(0, Number(entry.mins) || 0) * 60;
}

/**
 * Formats minutes (and optional sub-minute durationSecs) into human-readable French format:
 * "3 h 45", "25 min", or "45 s" when < 1 min with recorded seconds.
 * Pure function: (number, { durationSecs }?) -> string
 */
export function formatDuration(totalMinutes = 0, options = null) {
  const minutes = Math.max(0, Math.round(Number(totalMinutes) || 0));
  const rawSecs = options && Number.isFinite(Number(options.durationSecs))
    ? Math.max(0, Math.round(Number(options.durationSecs)))
    : null;
  if (minutes === 0 && rawSecs !== null && rawSecs > 0) {
    if (rawSecs < 60) return `${rawSecs} s`;
  }
  const hours = Math.floor(minutes / 60);
  const remainingMins = minutes % 60;

  if (hours === 0) return `${remainingMins} min`;
  if (remainingMins === 0) return `${hours} h`;
  return `${hours} h ${String(remainingMins).padStart(2, '0')}`;
}

function formatClockShiftLabel(deltaMins, kind = 'clock') {
  const rounded = Math.round(Number(deltaMins) || 0);
  if (rounded === 0) {
    return kind === 'duration' ? 'Identique' : 'Même heure';
  }
  const absFormatted = formatDuration(Math.abs(rounded));
  if (kind === 'duration') {
    return rounded > 0 ? `+${absFormatted}` : `-${absFormatted}`;
  }
  return rounded > 0 ? `${absFormatted} plus tard` : `${absFormatted} plus tôt`;
}

function normalizeEntryForComparison(entry, categoryMap) {
  if (!entry || typeof entry !== 'object') return null;
  const startMinutes = parseTime(entry.start);
  const endMinutes = parseTime(entry.end);
  if (startMinutes === null || endMinutes === null || !entry.date) return null;
  const unwrappedEndMinutes = endMinutes >= startMinutes ? endMinutes : endMinutes + MINUTES_PER_DAY;
  const mins = Math.max(0, Number(entry.mins) || 0);
  const durationSecs = getEntryDurationSeconds(entry);
  const pauseSummary = computePauseSummary(entry.pauseHistory, { pausedMs: entry.pausedMs });
  const cat = entry.categoryId ? categoryMap.get(entry.categoryId) : null;
  return {
    id: entry.id || `${entry.date}-${entry.start}-${entry.activity || ''}`,
    activity: String(entry.activity || '').trim() || 'Activité',
    categoryId: entry.categoryId ?? null,
    categoryLabel: cat?.label || 'Sans catégorie',
    categoryColor: cat?.color || '#3F7068',
    date: entry.date,
    start: entry.start,
    end: entry.end,
    startMinutes,
    endMinutes,
    unwrappedEndMinutes,
    mins,
    durationSecs,
    formattedDuration: formatDuration(mins, { durationSecs }),
    pausedMs: pauseSummary.totalPausedMs,
    formattedPauseDuration: pauseSummary.totalPausedMs > 0
      ? formatDuration(pauseSummary.totalPausedMins, { durationSecs: pauseSummary.totalPausedSecs })
      : '',
  };
}

function computeMedianNumber(values = []) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

const COMPARE_AGGREGATION_LABELS = Object.freeze({
  avg: 'Moyenne',
  median: 'Médiane',
  last: 'Dernière',
});

/**
 * Compares a target session (or latest occurrence of an activity) against:
 * - 'yesterday': the closest occurrence of the same activity yesterday near the same hour
 * - 'periodAvg': aggregation (Moyenne | Médiane | Dernière) of start time, end time, and active duration over a selected period
 * Pure function.
 */
export function compareWithSimilarSessions({
  entries = [],
  categories = [],
  targetEntry = null,
  targetEntryId = null,
  activity = null,
  mode = 'yesterday',
  aggregation = 'avg',
  period = PERIODS.DAYS_30,
  customRange = null,
  refDate = today(),
  timeToleranceMins = 60,
  matchTimeWindow = true,
} = {}) {
  const categoryList = Array.isArray(categories) ? categories : [];
  const categoryMap = new Map(categoryList.map(c => [c.id, c]));
  const primaryEntries = partitionEntriesByKind(Array.isArray(entries) ? entries : []).primaryEntries;
  const resolvedAggregation = ['avg', 'median', 'last'].includes(aggregation) ? aggregation : 'avg';

  const normalizedAll = primaryEntries
    .map(e => normalizeEntryForComparison(e, categoryMap))
    .filter(Boolean)
    .sort((a, b) => b.date.localeCompare(a.date) || b.startMinutes - a.startMinutes);

  const availableActivities = [...new Set(normalizedAll.map(e => e.activity))].sort((a, b) => a.localeCompare(b, 'fr'));

  let resolvedTarget = null;
  if (targetEntry && typeof targetEntry === 'object') {
    resolvedTarget = normalizeEntryForComparison(targetEntry, categoryMap);
  } else if (targetEntryId) {
    resolvedTarget = normalizedAll.find(e => e.id === targetEntryId) || null;
  }

  const desiredActivityKey = activity && activity !== 'all'
    ? String(activity).trim().toLowerCase()
    : (resolvedTarget ? resolvedTarget.activity.toLowerCase() : null);

  const matchingActivityEntries = desiredActivityKey
    ? normalizedAll.filter(e => e.activity.toLowerCase() === desiredActivityKey)
    : normalizedAll;

  if (!resolvedTarget) {
    resolvedTarget = matchingActivityEntries.find(e => e.date === refDate)
      || matchingActivityEntries[0]
      || normalizedAll.find(e => e.date === refDate)
      || normalizedAll[0]
      || null;
  }

  const resolvedActivity = resolvedTarget?.activity || (activity && activity !== 'all' ? String(activity).trim() : null);
  const resolvedActivityKey = resolvedActivity ? resolvedActivity.toLowerCase() : null;
  const candidateEntries = resolvedActivityKey
    ? normalizedAll.filter(e => e.activity.toLowerCase() === resolvedActivityKey).slice(0, 30)
    : [];

  if (!resolvedTarget) {
    return {
      hasTarget: false,
      hasBaseline: false,
      mode: mode === 'periodAvg' ? 'periodAvg' : 'yesterday',
      aggregation: resolvedAggregation,
      aggregationLabel: COMPARE_AGGREGATION_LABELS[resolvedAggregation],
      activity: resolvedActivity,
      availableActivities,
      candidateEntries: [],
      target: null,
      baseline: null,
      deltas: null,
      summaryText: 'Enregistrez au moins une session pour comparer avec hier ou la moyenne.',
    };
  }

  const sameActivityPool = normalizedAll.filter(
    e => e.activity.toLowerCase() === resolvedTarget.activity.toLowerCase() && e.id !== resolvedTarget.id
  );

  const tolNum = timeToleranceMins === null || timeToleranceMins === undefined || timeToleranceMins === 'all'
    ? null
    : Math.max(0, Math.round(Number(timeToleranceMins) || 0));

  let baseline = null;
  let allHoursSampleCount = 0;

  if (mode === 'periodAvg') {
    const dateRange = getDateRangeForPeriod(period, refDate, customRange);
    const inPeriod = sameActivityPool.filter(e => {
      if (!dateRange) return true;
      if (dateRange.min && e.date < dateRange.min) return false;
      if (dateRange.max && e.date > dateRange.max) return false;
      return true;
    });
    allHoursSampleCount = inPeriod.length;

    const windowed = (matchTimeWindow && tolNum !== null)
      ? inPeriod.filter(e => Math.abs(e.startMinutes - resolvedTarget.startMinutes) <= tolNum)
      : inPeriod;
    const sample = windowed.length > 0 ? windowed : inPeriod;

    if (sample.length > 0) {
      let aggStartMins;
      let aggUnwrappedEndMins;
      let aggDurationSecs;
      let aggPausedMs;
      const withinWindowFlag = windowed.length > 0 || !matchTimeWindow || tolNum === null;
      const minSecs = Math.min(...sample.map(e => e.durationSecs));
      const maxSecs = Math.max(...sample.map(e => e.durationSecs));

      if (resolvedAggregation === 'last') {
        const latest = sample[0];
        aggStartMins = latest.startMinutes;
        aggUnwrappedEndMins = latest.unwrappedEndMinutes;
        aggDurationSecs = latest.durationSecs;
        aggPausedMs = latest.pausedMs;
      } else if (resolvedAggregation === 'median') {
        aggStartMins = Math.round(computeMedianNumber(sample.map(e => e.startMinutes)));
        aggUnwrappedEndMins = Math.round(computeMedianNumber(sample.map(e => e.unwrappedEndMinutes)));
        aggDurationSecs = Math.round(computeMedianNumber(sample.map(e => e.durationSecs)));
        aggPausedMs = Math.round(computeMedianNumber(sample.map(e => e.pausedMs)));
      } else {
        aggStartMins = Math.round(sample.reduce((s, e) => s + e.startMinutes, 0) / sample.length);
        aggUnwrappedEndMins = Math.round(sample.reduce((s, e) => s + e.unwrappedEndMinutes, 0) / sample.length);
        aggDurationSecs = Math.round(sample.reduce((s, e) => s + e.durationSecs, 0) / sample.length);
        aggPausedMs = Math.round(sample.reduce((s, e) => s + e.pausedMs, 0) / sample.length);
      }

      const aggMins = Math.round(aggDurationSecs / 60);
      const aggName = COMPARE_AGGREGATION_LABELS[resolvedAggregation];
      const baseLabel = resolvedAggregation === 'last'
        ? `Dernière (${sample[0].date}${withinWindowFlag && matchTimeWindow && tolNum !== null ? ` · ±${tolNum} min` : ''})`
        : (windowed.length > 0 && matchTimeWindow && tolNum !== null
            ? `${aggName} (${sample.length} sess. ±${tolNum} min)`
            : `${aggName} période (${sample.length} session${sample.length > 1 ? 's' : ''})`);

      baseline = {
        kind: 'periodAvg',
        aggregation: resolvedAggregation,
        aggregationLabel: aggName,
        label: baseLabel,
        sampleCount: sample.length,
        withinTimeWindow: withinWindowFlag,
        ...(resolvedAggregation === 'last' ? { date: sample[0].date, entryId: sample[0].id } : {}),
        start: formatTime(aggStartMins),
        end: formatTime(aggUnwrappedEndMins),
        startMinutes: aggStartMins,
        unwrappedEndMinutes: aggUnwrappedEndMins,
        mins: aggMins,
        durationSecs: aggDurationSecs,
        formattedDuration: formatDuration(aggMins, { durationSecs: aggDurationSecs }),
        formattedMinDuration: formatDuration(Math.round(minSecs / 60), { durationSecs: minSecs }),
        formattedMaxDuration: formatDuration(Math.round(maxSecs / 60), { durationSecs: maxSecs }),
        pausedMs: aggPausedMs,
        formattedPauseDuration: aggPausedMs > 0
          ? formatDuration(Math.floor(aggPausedMs / 60000), { durationSecs: Math.max(1, Math.floor(aggPausedMs / 1000)) })
          : '',
      };
    }
  } else {
    const yesterdayStr = addDays(resolvedTarget.date, -1);
    const yesterdayMatches = sameActivityPool
      .filter(e => e.date === yesterdayStr)
      .sort((a, b) =>
        Math.abs(a.startMinutes - resolvedTarget.startMinutes) - Math.abs(b.startMinutes - resolvedTarget.startMinutes)
      );
    allHoursSampleCount = yesterdayMatches.length;

    if (yesterdayMatches.length > 0) {
      const best = yesterdayMatches[0];
      const distMins = Math.abs(best.startMinutes - resolvedTarget.startMinutes);
      const withinTimeWindow = !matchTimeWindow || tolNum === null || distMins <= tolNum;
      baseline = {
        kind: 'yesterday',
        aggregation: 'yesterday',
        aggregationLabel: 'Hier',
        label: withinTimeWindow ? `Hier (${best.date})` : `Hier (${best.date} · autre heure)`,
        date: best.date,
        entryId: best.id,
        sampleCount: 1,
        withinTimeWindow,
        distanceFromTargetStartMins: distMins,
        start: best.start,
        end: best.end,
        startMinutes: best.startMinutes,
        unwrappedEndMinutes: best.unwrappedEndMinutes,
        mins: best.mins,
        durationSecs: best.durationSecs,
        formattedDuration: best.formattedDuration,
        pausedMs: best.pausedMs,
        formattedPauseDuration: best.formattedPauseDuration,
      };
    }
  }

  if (!baseline) {
    return {
      hasTarget: true,
      hasBaseline: false,
      mode: mode === 'periodAvg' ? 'periodAvg' : 'yesterday',
      aggregation: resolvedAggregation,
      aggregationLabel: COMPARE_AGGREGATION_LABELS[resolvedAggregation],
      activity: resolvedTarget.activity,
      availableActivities,
      candidateEntries,
      allHoursSampleCount,
      target: resolvedTarget,
      baseline: null,
      deltas: null,
      summaryText: mode === 'yesterday'
        ? `Aucune session « ${resolvedTarget.activity} » enregistrée hier (${addDays(resolvedTarget.date, -1)}).`
        : `Aucune autre session « ${resolvedTarget.activity} » trouvée sur cette période.`,
    };
  }

  const startDeltaMins = resolvedTarget.startMinutes - baseline.startMinutes;
  const endDeltaMins = resolvedTarget.unwrappedEndMinutes - baseline.unwrappedEndMinutes;
  const durationDeltaSecs = resolvedTarget.durationSecs - baseline.durationSecs;
  const durationDeltaMins = Math.round(durationDeltaSecs / 60);
  const durationDeltaPct = baseline.durationSecs > 0
    ? Math.round((durationDeltaSecs / baseline.durationSecs) * 100)
    : null;
  const pauseDeltaMs = resolvedTarget.pausedMs - baseline.pausedMs;

  const deltas = {
    startDeltaMins,
    startLabel: formatClockShiftLabel(startDeltaMins, 'clock'),
    endDeltaMins,
    endLabel: formatClockShiftLabel(endDeltaMins, 'clock'),
    durationDeltaSecs,
    durationDeltaMins,
    durationDeltaPct,
    durationLabel: durationDeltaSecs === 0
      ? 'Identique'
      : `${durationDeltaSecs > 0 ? '+' : '-'}${formatDuration(Math.abs(durationDeltaMins), { durationSecs: Math.abs(durationDeltaSecs) })}${durationDeltaPct !== null ? ` (${durationDeltaSecs > 0 ? '+' : ''}${durationDeltaPct} %)` : ''}`,
    pauseDeltaMs,
  };

  const summaryText = `${resolvedTarget.activity} (${resolvedTarget.date} · ${resolvedTarget.start}–${resolvedTarget.end}) vs ${baseline.label} : début ${deltas.startLabel.toLowerCase()}, fin ${deltas.endLabel.toLowerCase()}, durée ${deltas.durationLabel}.`;

  return {
    hasTarget: true,
    hasBaseline: true,
    mode: mode === 'periodAvg' ? 'periodAvg' : 'yesterday',
    aggregation: resolvedAggregation,
    aggregationLabel: COMPARE_AGGREGATION_LABELS[resolvedAggregation],
    activity: resolvedTarget.activity,
    availableActivities,
    candidateEntries,
    allHoursSampleCount,
    target: resolvedTarget,
    baseline,
    deltas,
    summaryText,
  };
}

/**
 * Automatically compares a completed entry or a live running timer against
 * yesterday at a similar hour, with fallback to the 30-day period average.
 * Pure function.
 */
export function buildAutomaticSessionComparison({
  entries = [],
  categories = [],
  targetEntry = null,
  activeTimer = null,
  refDate = today(),
  nowTs = Date.now(),
  timeToleranceMins = 60,
  matchTimeWindow = true,
  period = PERIODS.DAYS_30,
  preferredMode = null,
  aggregation = 'avg',
} = {}) {
  let effectiveTarget = targetEntry;
  let isLive = false;

  if (!effectiveTarget && activeTimer && typeof activeTimer === 'object') {
    isLive = true;
    const elapsedSecs = elapsedSeconds(activeTimer, nowTs);
    const adjustedEnd = resolveAdjustedTimerEnd(activeTimer, nowTs);
    const pauseSummary = computePauseSummary(activeTimer.pauseHistory, {
      pausedMs: activeTimer.pausedMs,
      nowTs,
      pausedAt: activeTimer.pausedAt,
    });
    effectiveTarget = {
      id: '__active_timer__',
      activity: activeTimer.activity,
      categoryId: activeTimer.categoryId ?? activeTimer.cat ?? null,
      date: activeTimer.date || refDate,
      start: activeTimer.startTime,
      end: adjustedEnd.endTime || formatTime(parseTime(activeTimer.startTime) ?? 0),
      mins: Math.round(elapsedSecs / 60),
      durationSecs: elapsedSecs,
      pausedMs: pauseSummary.totalPausedMs,
      pauseHistory: activeTimer.pauseHistory,
    };
  }

  if (!effectiveTarget) {
    return {
      hasTarget: false,
      hasComparison: false,
      isLive: false,
      primary: null,
      yesterday: null,
      periodAvg: null,
      baselineTitle: '',
      compactText: '',
    };
  }

  const resolvedTol = matchTimeWindow ? timeToleranceMins : null;

  const yesterday = compareWithSimilarSessions({
    entries,
    categories,
    targetEntry: effectiveTarget,
    mode: 'yesterday',
    refDate,
    timeToleranceMins: resolvedTol,
    matchTimeWindow,
  });

  const periodAvg = compareWithSimilarSessions({
    entries,
    categories,
    targetEntry: effectiveTarget,
    mode: 'periodAvg',
    aggregation,
    period,
    refDate,
    timeToleranceMins: resolvedTol,
    matchTimeWindow,
  });

  let primary = null;
  if (preferredMode === 'periodAvg' && periodAvg.hasBaseline) {
    primary = periodAvg;
  } else if (preferredMode === 'yesterday' && yesterday.hasBaseline) {
    primary = yesterday;
  } else if (yesterday.hasBaseline && yesterday.baseline?.withinTimeWindow) {
    primary = yesterday;
  } else if (periodAvg.hasBaseline && periodAvg.baseline?.withinTimeWindow) {
    primary = periodAvg;
  } else if (yesterday.hasBaseline) {
    primary = yesterday;
  } else if (periodAvg.hasBaseline) {
    primary = periodAvg;
  }

  if (!primary) {
    return {
      hasTarget: true,
      hasComparison: false,
      isLive,
      primary: null,
      yesterday,
      periodAvg,
      baselineTitle: '',
      compactText: '',
    };
  }

  const b = primary.baseline;
  const d = primary.deltas;
  const baselineTitle = primary.mode === 'yesterday'
    ? (b.withinTimeWindow ? `Hier (${b.start}–${b.end})` : `Hier (${b.start}–${b.end}, autre heure)`)
    : `${b.label} (${b.start}–${b.end})`;
  const compactText = isLive
    ? `vs ${baselineTitle} : début ${d.startLabel.toLowerCase()}, réf. ${b.formattedDuration}`
    : `vs ${baselineTitle} : début ${d.startLabel.toLowerCase()}, fin ${d.endLabel.toLowerCase()}, durée ${d.durationLabel}`;

  return {
    hasTarget: true,
    hasComparison: true,
    isLive,
    primary,
    yesterday,
    periodAvg,
    baselineTitle,
    compactText,
  };
}
