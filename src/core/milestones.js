/**
 * Milestones / Jalons Domain Module — Pure functional logic for TimeTracker.
 * Supports reusable jalons attachable to entries & timers across three temporal phases:
 * - avant   (préparation / préalable)
 * - pendant (jalon intermédiaire en cours de session)
 * - apres   (bilan / clôture)
 */

import { addDays, parseTime, splitEntryByDay } from './time.js';
import { normalizeSearchText } from './ui-state.js';

export const MILESTONE_PHASES = Object.freeze({
  AVANT: 'avant',
  PENDANT: 'pendant',
  APRES: 'apres',
});

export const MILESTONE_PHASE_LIST = Object.freeze([
  MILESTONE_PHASES.AVANT,
  MILESTONE_PHASES.PENDANT,
  MILESTONE_PHASES.APRES,
]);

export const MILESTONE_PHASE_LABELS = Object.freeze({
  [MILESTONE_PHASES.AVANT]: 'Avant',
  [MILESTONE_PHASES.PENDANT]: 'Pendant',
  [MILESTONE_PHASES.APRES]: 'Après',
});

export const MILESTONE_PHASE_SHORT_LABELS = Object.freeze({
  [MILESTONE_PHASES.AVANT]: 'Av.',
  [MILESTONE_PHASES.PENDANT]: 'Pend.',
  [MILESTONE_PHASES.APRES]: 'Ap.',
});

export const MILESTONE_PHASE_ORDER = Object.freeze({
  [MILESTONE_PHASES.AVANT]: 0,
  [MILESTONE_PHASES.PENDANT]: 1,
  [MILESTONE_PHASES.APRES]: 2,
});

export const DEFAULT_MILESTONE_COLORS = Object.freeze([
  '#8C6D3F',
  '#3F7068',
  '#4A5A75',
  '#5C7A5E',
  '#9E5A47',
  '#6E6378',
  '#B5697A',
  '#5B7D87',
  '#948C7E',
]);

export const MAX_MILESTONES_PER_ENTRY = 24;

function makeId(prefix = 'ms') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function getEntryDurationSecs(entry) {
  if (!entry || typeof entry !== 'object') return 0;
  if (entry.durationSecs !== undefined && entry.durationSecs !== null) {
    const secs = Number(entry.durationSecs);
    if (Number.isFinite(secs) && secs >= 0) return Math.round(secs);
  }
  return Math.max(0, Number(entry.mins) || 0) * 60;
}

function formatMilestoneDuration(totalMinutes = 0, durationSecs = null) {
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

export function normalizeMilestonePhase(raw, fallback = null) {
  const cleaned = normalizeSearchText(raw);
  if (!cleaned) return fallback;
  if (cleaned === 'avant' || cleaned === 'before') return MILESTONE_PHASES.AVANT;
  if (cleaned === 'pendant' || cleaned === 'during') return MILESTONE_PHASES.PENDANT;
  if (cleaned === 'apres' || cleaned === 'after') return MILESTONE_PHASES.APRES;
  return fallback;
}

export function normalizeMilestoneColor(raw, index = 0) {
  if (typeof raw === 'string' && raw.trim() && raw.trim().length <= 50) {
    return raw.trim();
  }
  return DEFAULT_MILESTONE_COLORS[Math.abs(Number(index) || 0) % DEFAULT_MILESTONE_COLORS.length];
}

export function normalizeMilestone(raw, index = 0) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  const label = typeof raw.label === 'string' ? raw.label.trim() : '';
  if (!id || !label) return null;

  const defaultPhase = normalizeMilestonePhase(raw.defaultPhase, null);
  const createdAt = Number.isFinite(Number(raw.createdAt)) && Number(raw.createdAt) > 0
    ? Number(raw.createdAt)
    : null;
  const updatedAt = Number.isFinite(Number(raw.updatedAt)) && Number(raw.updatedAt) > 0
    ? Number(raw.updatedAt)
    : null;

  return {
    id: id.slice(0, 200),
    label: label.slice(0, 120),
    color: normalizeMilestoneColor(raw.color, index),
    ...(defaultPhase ? { defaultPhase } : {}),
    ...(createdAt ? { createdAt } : {}),
    ...(updatedAt ? { updatedAt } : {}),
  };
}

export function normalizeMilestonesList(rawList = []) {
  if (!Array.isArray(rawList)) return [];
  const byId = new Map();
  rawList.forEach((raw, idx) => {
    const norm = normalizeMilestone(raw, idx);
    if (!norm) return;
    const prev = byId.get(norm.id);
    if (!prev || (norm.updatedAt || 0) >= (prev.updatedAt || 0)) {
      byId.set(norm.id, norm);
    }
  });
  return [...byId.values()].sort((a, b) => a.label.localeCompare(b.label, 'fr', { sensitivity: 'base' }));
}

export function createMilestone({
  id = null,
  label = '',
  color = DEFAULT_MILESTONE_COLORS[0],
  defaultPhase = null,
  nowMs = Date.now(),
} = {}) {
  const cleanLabel = String(label || '').trim();
  if (!cleanLabel) throw new Error('Le nom du jalon est requis.');
  const safeNow = Number.isFinite(Number(nowMs)) && Number(nowMs) > 0 ? Number(nowMs) : Date.now();
  const safeId = typeof id === 'string' && id.trim() ? id.trim() : makeId('ms');
  const normPhase = normalizeMilestonePhase(defaultPhase, null);

  return {
    id: safeId.slice(0, 200),
    label: cleanLabel.slice(0, 120),
    color: normalizeMilestoneColor(color, 0),
    ...(normPhase ? { defaultPhase: normPhase } : {}),
    createdAt: safeNow,
    updatedAt: safeNow,
  };
}

export function findMilestoneByLabel(milestones = [], label = '') {
  const key = normalizeSearchText(label);
  if (!key || !Array.isArray(milestones)) return null;
  return milestones.find(m => m && normalizeSearchText(m.label) === key) || null;
}

export function ensureMilestoneByLabel(
  milestones = [],
  { label = '', color = null, defaultPhase = null, nowMs = Date.now() } = {}
) {
  const list = normalizeMilestonesList(milestones);
  const existing = findMilestoneByLabel(list, label);
  if (existing) {
    return {
      milestones: list,
      milestone: existing,
      created: false,
    };
  }
  const cleanLabel = String(label || '').trim();
  if (!cleanLabel) {
    throw new Error('Le nom du jalon est requis.');
  }
  const created = createMilestone({
    label: cleanLabel,
    color: color || DEFAULT_MILESTONE_COLORS[list.length % DEFAULT_MILESTONE_COLORS.length],
    defaultPhase,
    nowMs,
  });
  return {
    milestones: normalizeMilestonesList([...list, created]),
    milestone: created,
    created: true,
  };
}

export function upsertMilestoneInList(milestones = [], milestoneInput = {}, nowMs = Date.now()) {
  const list = normalizeMilestonesList(milestones);
  const safeNow = Number.isFinite(Number(nowMs)) && Number(nowMs) > 0 ? Number(nowMs) : Date.now();
  const existing = milestoneInput?.id ? list.find(m => m.id === milestoneInput.id) : null;
  const saved = createMilestone({
    id: existing?.id || milestoneInput?.id || null,
    label: milestoneInput?.label ?? existing?.label ?? '',
    color: milestoneInput?.color ?? existing?.color ?? DEFAULT_MILESTONE_COLORS[list.length % DEFAULT_MILESTONE_COLORS.length],
    defaultPhase: milestoneInput?.defaultPhase !== undefined ? milestoneInput.defaultPhase : (existing?.defaultPhase ?? null),
    nowMs: safeNow,
  });
  if (existing?.createdAt) {
    saved.createdAt = existing.createdAt;
  }
  const filtered = list.filter(m => m.id !== saved.id);
  return normalizeMilestonesList([...filtered, saved]);
}

export function deleteMilestoneFromList(milestones = [], milestoneId) {
  if (!milestoneId || !Array.isArray(milestones)) return normalizeMilestonesList(milestones);
  return normalizeMilestonesList(milestones.filter(m => m && m.id !== milestoneId));
}

export function isValidMilestone(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  if (typeof value.id !== 'string' || !value.id.trim() || value.id.length > 200) return false;
  if (typeof value.label !== 'string' || !value.label.trim() || value.label.length > 200) return false;
  if (value.color !== undefined && value.color !== null && (typeof value.color !== 'string' || value.color.length > 50)) {
    return false;
  }
  if (
    value.defaultPhase !== undefined
    && value.defaultPhase !== null
    && !MILESTONE_PHASE_LIST.includes(value.defaultPhase)
  ) {
    return false;
  }
  return true;
}

export function isValidEntryMilestoneAttachment(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
  const hasRefId = typeof item.milestoneId === 'string' && item.milestoneId.trim().length > 0 && item.milestoneId.length <= 200;
  const hasLabel = typeof item.label === 'string' && item.label.trim().length > 0 && item.label.length <= 200;
  if (!hasRefId && !hasLabel) return false;
  if (item.phase !== undefined && !MILESTONE_PHASE_LIST.includes(item.phase)) return false;
  if (item.atTime !== undefined && item.atTime !== null && (typeof item.atTime !== 'string' || item.atTime.length > 10)) {
    return false;
  }
  if (item.atMins !== undefined && item.atMins !== null && (!Number.isFinite(Number(item.atMins)) || Number(item.atMins) < 0)) {
    return false;
  }
  if (item.note !== undefined && item.note !== null && (typeof item.note !== 'string' || item.note.length > 500)) {
    return false;
  }
  return true;
}

export function isValidEntryMilestonesField(value) {
  if (value === undefined || value === null) return true;
  if (!Array.isArray(value) || value.length > 200) return false;
  return value.every(isValidEntryMilestoneAttachment);
}

function normalizeAtTime(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(trimmed) ? trimmed : '';
}

function sortEntryMilestones(list = []) {
  return [...list].sort((a, b) => {
    const pa = MILESTONE_PHASE_ORDER[a.phase] ?? 1;
    const pb = MILESTONE_PHASE_ORDER[b.phase] ?? 1;
    if (pa !== pb) return pa - pb;
    const ma = Number.isFinite(a.atMins) ? a.atMins : (a.atTime ? (parseTime(a.atTime) ?? Number.MAX_SAFE_INTEGER) : Number.MAX_SAFE_INTEGER);
    const mb = Number.isFinite(b.atMins) ? b.atMins : (b.atTime ? (parseTime(b.atTime) ?? Number.MAX_SAFE_INTEGER) : Number.MAX_SAFE_INTEGER);
    if (ma !== mb) return ma - mb;
    const ca = Number(a.createdAt) || 0;
    const cb = Number(b.createdAt) || 0;
    if (ca !== cb) return ca - cb;
    return String(a.id).localeCompare(String(b.id));
  });
}

/**
 * Normalizes an entry/timer `milestones` array into canonical `{ id, milestoneId, label?, phase, atTime?, atMins?, note?, createdAt? }`.
 */
export function normalizeEntryMilestones(rawMilestones = [], { defaultPhase = MILESTONE_PHASES.PENDANT } = {}) {
  if (!Array.isArray(rawMilestones) || rawMilestones.length === 0) return [];
  const fallbackPhase = normalizeMilestonePhase(defaultPhase, MILESTONE_PHASES.PENDANT);
  const seenIds = new Set();
  const seenKeys = new Set();
  const out = [];

  for (const raw of rawMilestones) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const milestoneId = typeof raw.milestoneId === 'string' ? raw.milestoneId.trim().slice(0, 200) : '';
    const label = typeof raw.label === 'string' ? raw.label.trim().slice(0, 120) : '';
    if (!milestoneId && !label) continue;

    const phase = normalizeMilestonePhase(raw.phase, fallbackPhase);
    const atTime = normalizeAtTime(raw.atTime);
    const rawAtMins = raw.atMins !== undefined && raw.atMins !== null && raw.atMins !== ''
      ? Number(raw.atMins)
      : null;
    const atMins = rawAtMins !== null && Number.isFinite(rawAtMins) && rawAtMins >= 0
      ? Math.round(rawAtMins)
      : null;
    const note = typeof raw.note === 'string' ? raw.note.trim().slice(0, 500) : '';
    const createdAt = Number.isFinite(Number(raw.createdAt)) && Number(raw.createdAt) > 0
      ? Number(raw.createdAt)
      : null;

    const dedupeKey = `${milestoneId || label.toLowerCase()}::${phase}::${atTime || ''}::${atMins ?? ''}::${note}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    let attId = typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim().slice(0, 200)
      : `${milestoneId || normalizeSearchText(label)}-${phase}-${out.length + 1}`;
    while (seenIds.has(attId)) {
      attId = `${attId}_${out.length + 1}`;
    }
    seenIds.add(attId);

    out.push({
      id: attId,
      milestoneId: milestoneId || `label:${normalizeSearchText(label)}`,
      ...(label ? { label } : {}),
      phase,
      ...(atTime ? { atTime } : {}),
      ...(atMins !== null ? { atMins } : {}),
      ...(note ? { note } : {}),
      ...(createdAt ? { createdAt } : {}),
    });
    if (out.length >= MAX_MILESTONES_PER_ENTRY) break;
  }

  return sortEntryMilestones(out);
}

export function addEntryMilestone(
  rawMilestones = [],
  { id = null, milestoneId = '', label = '', phase = MILESTONE_PHASES.PENDANT, atTime = '', atMins = null, note = '', nowMs = Date.now() } = {}
) {
  const cleanId = typeof milestoneId === 'string' ? milestoneId.trim() : '';
  const cleanLabel = typeof label === 'string' ? label.trim() : '';
  if (!cleanId && !cleanLabel) return normalizeEntryMilestones(rawMilestones);
  const current = normalizeEntryMilestones(rawMilestones);
  const nextAtt = {
    id: id || makeId('msa'),
    milestoneId: cleanId,
    ...(cleanLabel ? { label: cleanLabel } : {}),
    phase: normalizeMilestonePhase(phase, MILESTONE_PHASES.PENDANT),
    ...(atTime ? { atTime } : {}),
    ...(atMins !== null && atMins !== undefined ? { atMins } : {}),
    ...(note ? { note } : {}),
    createdAt: Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now(),
  };
  return normalizeEntryMilestones([...current, nextAtt]);
}

export function removeEntryMilestone(rawMilestones = [], attachmentIdOrMilestoneId, phase = null) {
  const current = normalizeEntryMilestones(rawMilestones);
  if (!attachmentIdOrMilestoneId) return current;
  const normPhase = phase ? normalizeMilestonePhase(phase, null) : null;
  return current.filter((att) => {
    if (att.id === attachmentIdOrMilestoneId) return false;
    if (att.milestoneId === attachmentIdOrMilestoneId) {
      return normPhase ? att.phase !== normPhase : false;
    }
    return true;
  });
}

export function toggleEntryMilestone(
  rawMilestones = [],
  milestoneId,
  phase = MILESTONE_PHASES.PENDANT,
  { label = '', atTime = '', atMins = null, note = '', nowMs = Date.now() } = {}
) {
  const cleanId = typeof milestoneId === 'string' ? milestoneId.trim() : '';
  if (!cleanId) return normalizeEntryMilestones(rawMilestones);
  const resolvedPhase = normalizeMilestonePhase(phase, MILESTONE_PHASES.PENDANT);
  const current = normalizeEntryMilestones(rawMilestones);
  const exists = current.some(att => att.milestoneId === cleanId && att.phase === resolvedPhase && !atTime && !note);
  if (exists) {
    return current.filter(att => !(att.milestoneId === cleanId && att.phase === resolvedPhase));
  }
  return addEntryMilestone(current, {
    milestoneId: cleanId,
    label,
    phase: resolvedPhase,
    atTime,
    atMins,
    note,
    nowMs,
  });
}

export function hasEntryMilestone(rawMilestones = [], milestoneId, phase = 'all') {
  const cleanId = typeof milestoneId === 'string' ? milestoneId.trim() : '';
  if (!cleanId) return false;
  const current = normalizeEntryMilestones(rawMilestones);
  const normPhase = phase === 'all' || phase === 'global' || !phase
    ? 'all'
    : normalizeMilestonePhase(phase, 'all');
  return current.some(att => att.milestoneId === cleanId && (normPhase === 'all' || att.phase === normPhase));
}

export function resolveEntryMilestoneItems(entryOrRefs, milestones = []) {
  const rawRefs = Array.isArray(entryOrRefs) ? entryOrRefs : entryOrRefs?.milestones;
  const refs = normalizeEntryMilestones(rawRefs);
  if (!refs.length) return [];
  const msMap = new Map(normalizeMilestonesList(milestones).map(m => [m.id, m]));
  return refs.map((ref) => {
    const def = msMap.get(ref.milestoneId) || null;
    const label = def?.label || ref.label || ref.milestoneId;
    return {
      id: ref.id,
      milestoneId: ref.milestoneId,
      phase: ref.phase,
      phaseLabel: MILESTONE_PHASE_LABELS[ref.phase] || 'Pendant',
      phaseShortLabel: MILESTONE_PHASE_SHORT_LABELS[ref.phase] || 'Pend.',
      label,
      color: def?.color || '#8C6D3F',
      atTime: ref.atTime || '',
      atMins: ref.atMins ?? null,
      note: ref.note || '',
      missing: !def,
    };
  });
}

export function formatEntryMilestonesSummary(entryOrRefs, milestones = []) {
  const resolved = resolveEntryMilestoneItems(entryOrRefs, milestones);
  if (!resolved.length) return '';
  return resolved.map((item) => {
    const extra = [item.phaseLabel, item.atTime || null].filter(Boolean).join(' · ');
    return `${item.label} [${extra}]`;
  }).join(', ');
}

export function entryMatchesMilestoneFilter(entry, milestoneFilter = 'all', phaseFilter = 'all') {
  const normMs = typeof milestoneFilter === 'string' && milestoneFilter.trim() ? milestoneFilter.trim() : 'all';
  const normPhase = phaseFilter === 'all' || phaseFilter === 'global' || !phaseFilter
    ? 'all'
    : normalizeMilestonePhase(phaseFilter, 'all');
  const refs = normalizeEntryMilestones(entry?.milestones);

  if (normMs === '__none__') {
    if (normPhase === 'all') return refs.length === 0;
    return !refs.some(ref => ref.phase === normPhase);
  }

  if (normMs === '__any__') {
    if (normPhase === 'all') return refs.length > 0;
    return refs.some(ref => ref.phase === normPhase);
  }

  if (normMs === 'all' || normMs === 'global') {
    if (normPhase === 'all') return true;
    return refs.some(ref => ref.phase === normPhase);
  }

  return refs.some(ref => ref.milestoneId === normMs && (normPhase === 'all' || ref.phase === normPhase));
}

export function filterEntriesByMilestone(entries = [], milestoneFilter = 'all', phaseFilter = 'all') {
  const list = Array.isArray(entries) ? entries : [];
  const normMs = typeof milestoneFilter === 'string' && milestoneFilter.trim() ? milestoneFilter.trim() : 'all';
  const normPhase = phaseFilter === 'all' || phaseFilter === 'global' || !phaseFilter
    ? 'all'
    : normalizeMilestonePhase(phaseFilter, 'all');
  if ((normMs === 'all' || normMs === 'global') && normPhase === 'all') {
    return list;
  }
  return list.filter(entry => entry && entryMatchesMilestoneFilter(entry, normMs, normPhase));
}

/**
 * Expands entries that contain N >= 1 jalons into N display rows (one per jalon),
 * ordered chronologically within each entry (`avant` -> `pendant` -> `apres`).
 * Entries without jalons are kept as single standard rows.
 */
export function expandEntriesByMilestones(entries = [], milestonesCatalog = []) {
  const list = Array.isArray(entries) ? entries : [];
  const out = [];

  for (const entry of list) {
    if (!entry) continue;
    const resolvedMilestones = resolveEntryMilestoneItems(entry, milestonesCatalog);
    if (resolvedMilestones.length === 0) {
      out.push({
        kind: 'entry',
        key: String(entry.id || `entry-${out.length}`),
        entry,
        parentEntry: entry,
        isMilestoneSplit: false,
      });
      continue;
    }

    const total = resolvedMilestones.length;
    resolvedMilestones.forEach((msItem, idx) => {
      out.push({
        kind: 'milestone',
        key: `${entry.id || out.length}::ms::${msItem.id || idx}`,
        entry,
        parentEntry: entry,
        milestoneAttachment: msItem,
        milestoneMeta: msItem,
        milestoneIndex: idx,
        milestoneTotal: total,
        isMilestoneSplit: true,
      });
    });
  }

  return out;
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
    [MILESTONE_PHASES.AVANT]: { count: 0, entryCount: 0, totalMins: 0, totalSecs: 0, formattedTotal: '0 min' },
    [MILESTONE_PHASES.PENDANT]: { count: 0, entryCount: 0, totalMins: 0, totalSecs: 0, formattedTotal: '0 min' },
    [MILESTONE_PHASES.APRES]: { count: 0, entryCount: 0, totalMins: 0, totalSecs: 0, formattedTotal: '0 min' },
  };
}

/**
 * Computes comprehensive per-milestone and per-phase (avant / pendant / après) statistics.
 */
export function computeMilestoneStatistics({
  entries = [],
  milestones = [],
  phaseFilter = 'all',
  period = null,
  refDate = null,
  customRange = null,
} = {}) {
  const safeMilestones = normalizeMilestonesList(milestones);
  const msMap = new Map(safeMilestones.map(m => [m.id, m]));
  const normPhaseFilter = phaseFilter === 'all' || phaseFilter === 'global' || !phaseFilter
    ? 'all'
    : normalizeMilestonePhase(phaseFilter, 'all');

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
  let milestoneSessions = 0;
  let milestoneMinutes = 0;
  let milestoneSeconds = 0;
  let totalAttachments = 0;

  const phaseTotals = makeEmptyPhaseStats();
  const statsByMs = new Map();

  for (const ms of safeMilestones) {
    statsByMs.set(ms.id, {
      id: ms.id,
      label: ms.label,
      color: ms.color,
      defaultPhase: ms.defaultPhase ?? null,
      missing: false,
      occurrenceCount: 0,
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

    const allRefs = normalizeEntryMilestones(entry.milestones);
    const filteredRefs = normPhaseFilter === 'all'
      ? allRefs
      : allRefs.filter(r => r.phase === normPhaseFilter);

    if (filteredRefs.length === 0) continue;

    milestoneSessions += 1;
    milestoneMinutes += mins;
    milestoneSeconds += secs;

    const seenMsForEntry = new Set();
    const seenPhasesGlobalForEntry = new Set();
    const seenMsPhaseForEntry = new Set();
    const actName = String(entry.activity || '').trim() || 'Activité';

    for (const ref of filteredRefs) {
      totalAttachments += 1;
      phaseTotals[ref.phase].count += 1;
      if (!seenPhasesGlobalForEntry.has(ref.phase)) {
        seenPhasesGlobalForEntry.add(ref.phase);
        phaseTotals[ref.phase].entryCount += 1;
        phaseTotals[ref.phase].totalMins += mins;
        phaseTotals[ref.phase].totalSecs += secs;
      }

      if (!statsByMs.has(ref.milestoneId)) {
        const known = msMap.get(ref.milestoneId);
        statsByMs.set(ref.milestoneId, {
          id: ref.milestoneId,
          label: known?.label || ref.label || ref.milestoneId,
          color: known?.color || '#8C6D3F',
          defaultPhase: known?.defaultPhase ?? null,
          missing: !known,
          occurrenceCount: 0,
          count: 0,
          totalMins: 0,
          totalSecs: 0,
          maxMins: 0,
          phases: makeEmptyPhaseStats(),
          activitiesMap: new Map(),
        });
      }

      const bucket = statsByMs.get(ref.milestoneId);
      bucket.occurrenceCount += 1;
      bucket.phases[ref.phase].count += 1;

      const msPhaseKey = `${ref.milestoneId}::${ref.phase}`;
      if (!seenMsPhaseForEntry.has(msPhaseKey)) {
        seenMsPhaseForEntry.add(msPhaseKey);
        bucket.phases[ref.phase].entryCount += 1;
        bucket.phases[ref.phase].totalMins += mins;
        bucket.phases[ref.phase].totalSecs += secs;
      }

      if (!seenMsForEntry.has(ref.milestoneId)) {
        seenMsForEntry.add(ref.milestoneId);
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

  for (const phase of MILESTONE_PHASE_LIST) {
    phaseTotals[phase].formattedTotal = formatMilestoneDuration(
      phaseTotals[phase].totalMins,
      phaseTotals[phase].totalSecs
    );
  }

  const allItems = [...statsByMs.values()].map((bucket) => {
    const avgMins = bucket.count > 0 ? Math.round(bucket.totalMins / bucket.count) : 0;
    const avgSecs = bucket.count > 0 ? Math.round(bucket.totalSecs / bucket.count) : 0;
    const pctRaw = totalSeconds > 0
      ? (bucket.totalSecs / totalSeconds) * 100
      : (totalMinutes > 0 ? (bucket.totalMins / totalMinutes) * 100 : 0);
    const percentage = Math.round(pctRaw * 10) / 10;

    const phases = {};
    for (const p of MILESTONE_PHASE_LIST) {
      const pb = bucket.phases[p];
      phases[p] = {
        ...pb,
        formattedTotal: formatMilestoneDuration(pb.totalMins, pb.totalSecs),
      };
    }

    const topActivities = [...bucket.activitiesMap.values()]
      .sort((a, b) => b.totalSecs - a.totalSecs || b.count - a.count)
      .slice(0, 3)
      .map(act => ({
        ...act,
        formattedTotal: formatMilestoneDuration(act.totalMins, act.totalSecs),
      }));

    return {
      id: bucket.id,
      label: bucket.label,
      color: bucket.color,
      defaultPhase: bucket.defaultPhase,
      missing: bucket.missing,
      occurrenceCount: bucket.occurrenceCount,
      count: bucket.count,
      totalMins: bucket.totalMins,
      totalSecs: bucket.totalSecs,
      avgMins,
      avgSecs,
      maxMins: bucket.maxMins,
      percentage,
      percentageFormatted: `${percentage.toFixed(1)}%`,
      formattedTotal: formatMilestoneDuration(bucket.totalMins, bucket.totalSecs),
      formattedAvg: formatMilestoneDuration(avgMins, avgSecs),
      formattedMax: formatMilestoneDuration(bucket.maxMins),
      phases,
      topActivities,
    };
  }).sort((a, b) => (
    b.occurrenceCount - a.occurrenceCount
    || b.totalSecs - a.totalSecs
    || b.count - a.count
    || a.label.localeCompare(b.label, 'fr', { sensitivity: 'base' })
  ));

  const items = allItems.filter(item => item.occurrenceCount > 0 || item.count > 0 || item.totalSecs > 0);

  return {
    phaseFilter: normPhaseFilter,
    totalSessions,
    totalMinutes,
    totalSeconds,
    formattedTotal: formatMilestoneDuration(totalMinutes, totalSeconds),
    milestoneSessions,
    milestoneMinutes,
    milestoneSeconds,
    formattedMilestoneTime: formatMilestoneDuration(milestoneMinutes, milestoneSeconds),
    totalAttachments,
    phaseTotals,
    items,
    allItems,
  };
}
