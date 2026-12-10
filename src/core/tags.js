/**
 * Tags / Étiquettes Domain Module — Pure functional logic for TimeTracker.
 * Supports reusable tags attachable to entries across three temporal phases:
 * - avant   (before starting)
 * - pendant (while running / paused)
 * - apres   (after completion / review)
 */

import { addDays, splitEntryByDay } from './time.js';

export const TAG_PHASES = Object.freeze({
  AVANT: 'avant',
  PENDANT: 'pendant',
  APRES: 'apres',
});

export const TAG_PHASE_LIST = Object.freeze([
  TAG_PHASES.AVANT,
  TAG_PHASES.PENDANT,
  TAG_PHASES.APRES,
]);

export const TAG_PHASE_LABELS = Object.freeze({
  [TAG_PHASES.AVANT]: 'Avant',
  [TAG_PHASES.PENDANT]: 'Pendant',
  [TAG_PHASES.APRES]: 'Après',
});

export const TAG_PHASE_SHORT_LABELS = Object.freeze({
  [TAG_PHASES.AVANT]: 'Av.',
  [TAG_PHASES.PENDANT]: 'Pend.',
  [TAG_PHASES.APRES]: 'Ap.',
});

export const DEFAULT_TAG_COLORS = Object.freeze([
  '#3F7068',
  '#4A5A75',
  '#8C6D3F',
  '#5C7A5E',
  '#9E5A47',
  '#6E6378',
  '#B5697A',
  '#5B7D87',
  '#948C7E',
]);

function normalizeSearch(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function getEntryDurationSecs(entry) {
  if (!entry || typeof entry !== 'object') return 0;
  if (entry.durationSecs !== undefined && entry.durationSecs !== null) {
    const secs = Number(entry.durationSecs);
    if (Number.isFinite(secs) && secs >= 0) return Math.round(secs);
  }
  return Math.max(0, Number(entry.mins) || 0) * 60;
}

function formatTagDuration(totalMinutes = 0, durationSecs = null) {
  const minutes = Math.max(0, Math.round(Number(totalMinutes) || 0));
  const rawSecs = durationSecs !== null && durationSecs !== undefined && Number.isFinite(Number(durationSecs))
    ? Math.max(0, Math.round(Number(durationSecs)))
    : null;
  if (minutes === 0 && rawSecs !== null && rawSecs > 0 && rawSecs < 60) {
    return `${rawSecs} s`;
  }
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (hours === 0) return `${rem} min`;
  if (rem === 0) return `${hours} h`;
  return `${hours} h ${String(rem).padStart(2, '0')}`;
}

export function normalizeTagPhase(raw, fallback = null) {
  const cleaned = normalizeSearch(raw);
  if (!cleaned) return fallback;
  if (cleaned === 'avant' || cleaned === 'before') return TAG_PHASES.AVANT;
  if (cleaned === 'pendant' || cleaned === 'during') return TAG_PHASES.PENDANT;
  if (cleaned === 'apres' || cleaned === 'after') return TAG_PHASES.APRES;
  return fallback;
}

export function normalizeTagColor(raw, index = 0) {
  if (typeof raw === 'string' && raw.trim() && raw.trim().length <= 50) {
    return raw.trim();
  }
  return DEFAULT_TAG_COLORS[Math.abs(Number(index) || 0) % DEFAULT_TAG_COLORS.length];
}

export function normalizeTag(raw, index = 0) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  const label = typeof raw.label === 'string' ? raw.label.trim() : '';
  if (!id || !label) return null;

  const defaultPhase = normalizeTagPhase(raw.defaultPhase, null);
  const createdAt = Number.isFinite(Number(raw.createdAt)) && Number(raw.createdAt) > 0
    ? Number(raw.createdAt)
    : null;
  const updatedAt = Number.isFinite(Number(raw.updatedAt)) && Number(raw.updatedAt) > 0
    ? Number(raw.updatedAt)
    : null;

  return {
    id: id.slice(0, 200),
    label: label.slice(0, 120),
    color: normalizeTagColor(raw.color, index),
    ...(defaultPhase ? { defaultPhase } : {}),
    ...(createdAt ? { createdAt } : {}),
    ...(updatedAt ? { updatedAt } : {}),
  };
}

export function normalizeTagsList(rawList = []) {
  if (!Array.isArray(rawList)) return [];
  const byId = new Map();
  rawList.forEach((raw, idx) => {
    const norm = normalizeTag(raw, idx);
    if (!norm) return;
    const prev = byId.get(norm.id);
    if (!prev || (norm.updatedAt || 0) >= (prev.updatedAt || 0)) {
      byId.set(norm.id, norm);
    }
  });
  return [...byId.values()].sort((a, b) => a.label.localeCompare(b.label, 'fr', { sensitivity: 'base' }));
}

export function createTag({
  id = null,
  label = '',
  color = DEFAULT_TAG_COLORS[0],
  defaultPhase = null,
  nowMs = Date.now(),
} = {}) {
  const cleanLabel = String(label || '').trim();
  if (!cleanLabel) throw new Error('Le nom de l’étiquette est requis.');
  const safeNow = Number.isFinite(Number(nowMs)) && Number(nowMs) > 0 ? Number(nowMs) : Date.now();
  const safeId = typeof id === 'string' && id.trim() ? id.trim() : crypto.randomUUID();
  const normPhase = normalizeTagPhase(defaultPhase, null);

  return {
    id: safeId.slice(0, 200),
    label: cleanLabel.slice(0, 120),
    color: normalizeTagColor(color, 0),
    ...(normPhase ? { defaultPhase: normPhase } : {}),
    createdAt: safeNow,
    updatedAt: safeNow,
  };
}

export function findTagByLabel(tags = [], label = '') {
  const key = normalizeSearch(label);
  if (!key || !Array.isArray(tags)) return null;
  return tags.find(t => t && normalizeSearch(t.label) === key) || null;
}

export function ensureTagByLabel(
  tags = [],
  { label = '', color = null, defaultPhase = null, nowMs = Date.now() } = {}
) {
  const cleanLabel = String(label || '').trim();
  if (!cleanLabel) throw new Error('Le nom de l’étiquette est requis.');
  const list = normalizeTagsList(tags);
  const existing = findTagByLabel(list, cleanLabel);
  if (existing) {
    return { tag: existing, tags: list, created: false };
  }
  const tag = createTag({
    label: cleanLabel,
    color: color || DEFAULT_TAG_COLORS[list.length % DEFAULT_TAG_COLORS.length],
    defaultPhase,
    nowMs,
  });
  return {
    tag,
    tags: normalizeTagsList([...list, tag]),
    created: true,
  };
}

export function upsertTagInList(tags = [], tagInput = {}, nowMs = Date.now()) {
  const list = normalizeTagsList(tags);
  const safeNow = Number.isFinite(Number(nowMs)) && Number(nowMs) > 0 ? Number(nowMs) : Date.now();
  const existing = tagInput?.id ? list.find(t => t.id === tagInput.id) : null;
  const saved = createTag({
    id: existing?.id || tagInput?.id || null,
    label: tagInput?.label ?? existing?.label ?? '',
    color: tagInput?.color ?? existing?.color ?? DEFAULT_TAG_COLORS[list.length % DEFAULT_TAG_COLORS.length],
    defaultPhase: tagInput?.defaultPhase !== undefined ? tagInput.defaultPhase : (existing?.defaultPhase ?? null),
    nowMs: safeNow,
  });
  if (existing?.createdAt) {
    saved.createdAt = existing.createdAt;
  }
  const filtered = list.filter(t => t.id !== saved.id);
  return normalizeTagsList([...filtered, saved]);
}

export function deleteTagFromList(tags = [], tagId) {
  if (!tagId || !Array.isArray(tags)) return normalizeTagsList(tags);
  return normalizeTagsList(tags.filter(t => t && t.id !== tagId));
}

export function isValidTag(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  if (typeof value.id !== 'string' || !value.id.trim() || value.id.length > 200) return false;
  if (typeof value.label !== 'string' || !value.label.trim() || value.label.length > 200) return false;
  if (value.color !== undefined && value.color !== null && (typeof value.color !== 'string' || value.color.length > 50)) {
    return false;
  }
  if (
    value.defaultPhase !== undefined
    && value.defaultPhase !== null
    && !TAG_PHASE_LIST.includes(value.defaultPhase)
  ) {
    return false;
  }
  return true;
}

export function isValidEntryTagRef(ref) {
  if (!ref || typeof ref !== 'object' || Array.isArray(ref)) return false;
  if (typeof ref.tagId !== 'string' || !ref.tagId.trim() || ref.tagId.length > 200) return false;
  if (!TAG_PHASE_LIST.includes(ref.phase)) return false;
  return true;
}

export function isValidEntryTagsField(value) {
  if (value === undefined || value === null) return true;
  if (!Array.isArray(value) || value.length > 200) return false;
  return value.every(item => (
    (typeof item === 'string' && item.trim().length > 0 && item.length <= 200)
    || isValidEntryTagRef(item)
  ));
}

/**
 * Normalizes an entry/timer `tags` reference array into deduplicated `{ tagId, phase }` records.
 */
export function normalizeEntryTagRefs(rawTags = [], { defaultPhase = TAG_PHASES.APRES } = {}) {
  if (!Array.isArray(rawTags) || rawTags.length === 0) return [];
  const fallbackPhase = normalizeTagPhase(defaultPhase, TAG_PHASES.APRES);
  const seen = new Set();
  const out = [];

  for (const raw of rawTags) {
    let tagId = '';
    let phase = fallbackPhase;
    if (typeof raw === 'string') {
      tagId = raw.trim();
    } else if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      tagId = typeof raw.tagId === 'string'
        ? raw.tagId.trim()
        : (typeof raw.id === 'string' ? raw.id.trim() : '');
      phase = normalizeTagPhase(raw.phase, fallbackPhase);
    }
    if (!tagId) continue;
    const dedupeKey = `${tagId}::${phase}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    out.push({ tagId: tagId.slice(0, 200), phase });
  }

  return out;
}

export function addEntryTagRef(rawTags = [], tagId, phase = TAG_PHASES.APRES) {
  const cleanId = typeof tagId === 'string' ? tagId.trim() : '';
  if (!cleanId) return normalizeEntryTagRefs(rawTags);
  const resolvedPhase = normalizeTagPhase(phase, TAG_PHASES.APRES);
  return normalizeEntryTagRefs([...normalizeEntryTagRefs(rawTags), { tagId: cleanId, phase: resolvedPhase }]);
}

export function removeEntryTagRef(rawTags = [], tagId, phase = null) {
  const cleanId = typeof tagId === 'string' ? tagId.trim() : '';
  const current = normalizeEntryTagRefs(rawTags);
  if (!cleanId) return current;
  if (!phase) {
    return current.filter(ref => ref.tagId !== cleanId);
  }
  const resolvedPhase = normalizeTagPhase(phase, null);
  return current.filter(ref => !(ref.tagId === cleanId && ref.phase === resolvedPhase));
}

export function toggleEntryTagRef(rawTags = [], tagId, phase = TAG_PHASES.APRES) {
  const cleanId = typeof tagId === 'string' ? tagId.trim() : '';
  if (!cleanId) return normalizeEntryTagRefs(rawTags);
  const resolvedPhase = normalizeTagPhase(phase, TAG_PHASES.APRES);
  const current = normalizeEntryTagRefs(rawTags);
  const exists = current.some(ref => ref.tagId === cleanId && ref.phase === resolvedPhase);
  if (exists) {
    return current.filter(ref => !(ref.tagId === cleanId && ref.phase === resolvedPhase));
  }
  return [...current, { tagId: cleanId, phase: resolvedPhase }];
}

export function hasEntryTagRef(rawTags = [], tagId, phase = 'all') {
  const cleanId = typeof tagId === 'string' ? tagId.trim() : '';
  if (!cleanId) return false;
  const current = normalizeEntryTagRefs(rawTags);
  const normPhase = phase === 'all' || phase === 'global' || !phase
    ? 'all'
    : normalizeTagPhase(phase, 'all');
  return current.some(ref => ref.tagId === cleanId && (normPhase === 'all' || ref.phase === normPhase));
}

export function resolveEntryTagItems(entryOrRefs, tags = []) {
  const rawRefs = Array.isArray(entryOrRefs) ? entryOrRefs : entryOrRefs?.tags;
  const refs = normalizeEntryTagRefs(rawRefs);
  if (!refs.length) return [];
  const tagMap = new Map(normalizeTagsList(tags).map(t => [t.id, t]));
  return refs.map((ref) => {
    const tag = tagMap.get(ref.tagId) || null;
    return {
      tagId: ref.tagId,
      phase: ref.phase,
      phaseLabel: TAG_PHASE_LABELS[ref.phase] || 'Après',
      phaseShortLabel: TAG_PHASE_SHORT_LABELS[ref.phase] || 'Ap.',
      label: tag ? tag.label : ref.tagId,
      color: tag?.color || '#948C7E',
      missing: !tag,
    };
  });
}

export function formatEntryTagsSummary(entryOrRefs, tags = []) {
  const resolved = resolveEntryTagItems(entryOrRefs, tags);
  if (!resolved.length) return '';
  return resolved.map(item => `${item.label} [${item.phaseLabel}]`).join(', ');
}

export function entryMatchesTagFilter(entry, tagFilter = 'all', phaseFilter = 'all') {
  const normTag = typeof tagFilter === 'string' && tagFilter.trim() ? tagFilter.trim() : 'all';
  const normPhase = phaseFilter === 'all' || phaseFilter === 'global' || !phaseFilter
    ? 'all'
    : normalizeTagPhase(phaseFilter, 'all');
  const refs = normalizeEntryTagRefs(entry?.tags);

  if (normTag === '__untagged__' || normTag === '__none__') {
    if (normPhase === 'all') return refs.length === 0;
    return !refs.some(ref => ref.phase === normPhase);
  }

  if (normTag === '__any__') {
    if (normPhase === 'all') return refs.length > 0;
    return refs.some(ref => ref.phase === normPhase);
  }

  if (normTag === 'all' || normTag === 'global') {
    if (normPhase === 'all') return true;
    return refs.some(ref => ref.phase === normPhase);
  }

  return refs.some(ref => ref.tagId === normTag && (normPhase === 'all' || ref.phase === normPhase));
}

export function filterEntriesByTag(entries = [], tagFilter = 'all', phaseFilter = 'all') {
  const list = Array.isArray(entries) ? entries : [];
  const normTag = typeof tagFilter === 'string' && tagFilter.trim() ? tagFilter.trim() : 'all';
  const normPhase = phaseFilter === 'all' || phaseFilter === 'global' || !phaseFilter
    ? 'all'
    : normalizeTagPhase(phaseFilter, 'all');
  if ((normTag === 'all' || normTag === 'global') && normPhase === 'all') {
    return list;
  }
  return list.filter(entry => entry && entryMatchesTagFilter(entry, normTag, normPhase));
}

function getStandalonePeriodBounds(period, refDate, customRange) {
  if (!period || period === 'all') return null;
  if (period === 'custom') {
    const start = typeof customRange?.start === 'string' && customRange.start ? customRange.start : null;
    const end = typeof customRange?.end === 'string' && customRange.end ? customRange.end : null;
    if (!start && !end) return null;
    if (start && end && start > end) return { min: end, max: start };
    return { min: start || '0000-01-01', max: end || '9999-12-31' };
  }
  if (period === 'today' || period === '1') {
    return { min: refDate, max: refDate };
  }
  if (period === 'month') {
    return { min: `${String(refDate).slice(0, 7)}-01`, max: refDate };
  }
  const days = Number(period) || 7;
  return { min: addDays(refDate, -(days - 1)), max: refDate };
}

function makeEmptyPhaseStats() {
  return {
    [TAG_PHASES.AVANT]: { count: 0, totalMins: 0, totalSecs: 0, formattedTotal: '0 min' },
    [TAG_PHASES.PENDANT]: { count: 0, totalMins: 0, totalSecs: 0, formattedTotal: '0 min' },
    [TAG_PHASES.APRES]: { count: 0, totalMins: 0, totalSecs: 0, formattedTotal: '0 min' },
  };
}

/**
 * Computes comprehensive per-tag and per-phase (avant / pendant / après) statistics.
 * Expects either already-scoped periodEntries or standalone entries + optional period filter.
 */
export function computeTagStatistics({
  entries = [],
  tags = [],
  phaseFilter = 'all',
  period = null,
  refDate = null,
  customRange = null,
} = {}) {
  const safeTags = normalizeTagsList(tags);
  const tagMap = new Map(safeTags.map(t => [t.id, t]));
  const normPhaseFilter = phaseFilter === 'all' || phaseFilter === 'global' || !phaseFilter
    ? 'all'
    : normalizeTagPhase(phaseFilter, 'all');

  let scopedEntries = Array.isArray(entries) ? entries.filter(Boolean) : [];
  if (period && refDate) {
    const bounds = getStandalonePeriodBounds(period, refDate, customRange);
    scopedEntries = scopedEntries.flatMap(splitEntryByDay).filter((e) => {
      if (!e?.date) return false;
      if (!bounds) return true;
      return (!bounds.min || e.date >= bounds.min) && (!bounds.max || e.date <= bounds.max);
    });
  }

  let totalSessions = 0;
  let totalMinutes = 0;
  let totalSeconds = 0;
  let taggedSessions = 0;
  let taggedMinutes = 0;
  let taggedSeconds = 0;
  let untaggedSessions = 0;
  let untaggedMinutes = 0;
  let untaggedSeconds = 0;

  const phaseTotals = makeEmptyPhaseStats();
  const statsByTag = new Map();

  for (const tag of safeTags) {
    statsByTag.set(tag.id, {
      id: tag.id,
      label: tag.label,
      color: tag.color,
      defaultPhase: tag.defaultPhase ?? null,
      missing: false,
      count: 0,
      totalMins: 0,
      totalSecs: 0,
      maxMins: 0,
      phases: makeEmptyPhaseStats(),
      activitiesMap: new Map(),
    });
  }

  for (const entry of scopedEntries) {
    const mins = Math.max(0, Number(entry.mins) || 0);
    const secs = getEntryDurationSecs(entry);
    totalSessions += 1;
    totalMinutes += mins;
    totalSeconds += secs;

    const allRefs = normalizeEntryTagRefs(entry.tags);
    const filteredRefs = normPhaseFilter === 'all'
      ? allRefs
      : allRefs.filter(r => r.phase === normPhaseFilter);

    if (filteredRefs.length === 0) {
      untaggedSessions += 1;
      untaggedMinutes += mins;
      untaggedSeconds += secs;
      continue;
    }

    taggedSessions += 1;
    taggedMinutes += mins;
    taggedSeconds += secs;

    const seenTagsForEntry = new Set();
    const seenPhasesGlobalForEntry = new Set();
    const seenTagPhaseForEntry = new Set();
    const actName = String(entry.activity || '').trim() || 'Activité';

    for (const ref of filteredRefs) {
      if (!seenPhasesGlobalForEntry.has(ref.phase)) {
        seenPhasesGlobalForEntry.add(ref.phase);
        phaseTotals[ref.phase].count += 1;
        phaseTotals[ref.phase].totalMins += mins;
        phaseTotals[ref.phase].totalSecs += secs;
      }

      if (!statsByTag.has(ref.tagId)) {
        const known = tagMap.get(ref.tagId);
        statsByTag.set(ref.tagId, {
          id: ref.tagId,
          label: known?.label || ref.tagId,
          color: known?.color || '#948C7E',
          defaultPhase: known?.defaultPhase ?? null,
          missing: !known,
          count: 0,
          totalMins: 0,
          totalSecs: 0,
          maxMins: 0,
          phases: makeEmptyPhaseStats(),
          activitiesMap: new Map(),
        });
      }

      const bucket = statsByTag.get(ref.tagId);
      const tagPhaseKey = `${ref.tagId}::${ref.phase}`;
      if (!seenTagPhaseForEntry.has(tagPhaseKey)) {
        seenTagPhaseForEntry.add(tagPhaseKey);
        bucket.phases[ref.phase].count += 1;
        bucket.phases[ref.phase].totalMins += mins;
        bucket.phases[ref.phase].totalSecs += secs;
      }

      // Count entry duration & session count once per tag even if attached across multiple phases
      if (!seenTagsForEntry.has(ref.tagId)) {
        seenTagsForEntry.add(ref.tagId);
        bucket.count += 1;
        bucket.totalMins += mins;
        bucket.totalSecs += secs;
        bucket.maxMins = Math.max(bucket.maxMins, mins);

        const actKey = actName.toLowerCase();
        const prevAct = bucket.activitiesMap.get(actKey) || { name: actName, count: 0, totalMins: 0, totalSecs: 0 };
        prevAct.count += 1;
        prevAct.totalMins += mins;
        prevAct.totalSecs += secs;
        bucket.activitiesMap.set(actKey, prevAct);
      }
    }
  }

  for (const phase of TAG_PHASE_LIST) {
    phaseTotals[phase].formattedTotal = formatTagDuration(
      phaseTotals[phase].totalMins,
      phaseTotals[phase].totalSecs
    );
  }

  const allItems = [...statsByTag.values()].map((bucket) => {
    const avgMins = bucket.count > 0 ? Math.round(bucket.totalMins / bucket.count) : 0;
    const avgSecs = bucket.count > 0 ? Math.round(bucket.totalSecs / bucket.count) : 0;
    const pctRaw = totalSeconds > 0
      ? (bucket.totalSecs / totalSeconds) * 100
      : (totalMinutes > 0 ? (bucket.totalMins / totalMinutes) * 100 : 0);
    const percentage = Math.round(pctRaw * 10) / 10;

    const phases = {};
    for (const p of TAG_PHASE_LIST) {
      const pb = bucket.phases[p];
      phases[p] = {
        ...pb,
        formattedTotal: formatTagDuration(pb.totalMins, pb.totalSecs),
      };
    }

    const topActivities = [...bucket.activitiesMap.values()]
      .sort((a, b) => b.totalSecs - a.totalSecs || b.count - a.count)
      .slice(0, 3)
      .map(act => ({
        ...act,
        formattedTotal: formatTagDuration(act.totalMins, act.totalSecs),
      }));

    return {
      id: bucket.id,
      label: bucket.label,
      color: bucket.color,
      defaultPhase: bucket.defaultPhase,
      missing: bucket.missing,
      count: bucket.count,
      totalMins: bucket.totalMins,
      totalSecs: bucket.totalSecs,
      avgMins,
      avgSecs,
      maxMins: bucket.maxMins,
      percentage,
      percentageFormatted: `${percentage.toFixed(1)}%`,
      formattedTotal: formatTagDuration(bucket.totalMins, bucket.totalSecs),
      formattedAvg: formatTagDuration(avgMins, avgSecs),
      formattedMax: formatTagDuration(bucket.maxMins),
      phases,
      topActivities,
    };
  }).sort((a, b) => (
    b.totalSecs - a.totalSecs
    || b.totalMins - a.totalMins
    || b.count - a.count
    || a.label.localeCompare(b.label, 'fr', { sensitivity: 'base' })
  ));

  const items = allItems.filter(item => item.count > 0 || item.totalSecs > 0 || item.totalMins > 0);
  const untaggedPctRaw = totalSeconds > 0
    ? (untaggedSeconds / totalSeconds) * 100
    : (totalMinutes > 0 ? (untaggedMinutes / totalMinutes) * 100 : 0);
  const untaggedPercentage = Math.round(untaggedPctRaw * 10) / 10;

  return {
    phaseFilter: normPhaseFilter,
    totalSessions,
    totalMinutes,
    totalSeconds,
    formattedTotal: formatTagDuration(totalMinutes, totalSeconds),
    taggedSessions,
    taggedMinutes,
    taggedSeconds,
    formattedTagged: formatTagDuration(taggedMinutes, taggedSeconds),
    untaggedSessions,
    untaggedMinutes,
    untaggedSeconds,
    untaggedPercentage,
    formattedUntagged: formatTagDuration(untaggedMinutes, untaggedSeconds),
    phaseTotals,
    items,
    allItems,
  };
}
