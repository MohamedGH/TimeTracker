/**
 * Reference Times Domain Module — Pure functional logic for marking entries as
 * reference benchmarks and linking/comparing one or multiple reference entries
 * across Avant / Pendant / Après phases.
 */

import { isAppObservationEntry } from './entry-provenance.js';
import { MINUTES_PER_DAY, formatTime, parseTime, today } from './time.js';
import { computePauseSummary, elapsedSeconds, resolveAdjustedTimerEnd } from './timer.js';
import { normalizeSearchText } from './ui-state.js';

export const REFERENCE_PHASES = Object.freeze(['avant', 'pendant', 'apres']);

export const REFERENCE_PHASE_LABELS = Object.freeze({
  avant: 'Avant',
  pendant: 'Pendant',
  apres: 'Après',
});

export const MAX_REFERENCE_LINKS = 30;

function makeRefId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ref_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function normalizeReferencePhase(raw, fallback = 'pendant') {
  const cleaned = normalizeSearchText(raw);
  if (!cleaned) return fallback;
  if (cleaned === 'avant' || cleaned === 'before') return 'avant';
  if (cleaned === 'pendant' || cleaned === 'during') return 'pendant';
  if (cleaned === 'apres' || cleaned === 'after') return 'apres';
  return fallback;
}

export function normalizeReferencePhases(raw = []) {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const allowed = new Set();
  for (const item of raw) {
    const p = normalizeReferencePhase(item, null);
    if (p) allowed.add(p);
  }
  return REFERENCE_PHASES.filter(p => allowed.has(p));
}

export function normalizeReferenceLinks(rawLinks = []) {
  if (!Array.isArray(rawLinks) || rawLinks.length === 0) return [];
  const seenKeys = new Set();
  const seenIds = new Set();
  const out = [];

  for (const raw of rawLinks) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const refEntryId = typeof raw.refEntryId === 'string'
      ? raw.refEntryId.trim().slice(0, 200)
      : (typeof raw.entryId === 'string' ? raw.entryId.trim().slice(0, 200) : '');
    if (!refEntryId) continue;
    const phase = normalizeReferencePhase(raw.phase, 'pendant');
    const note = typeof raw.note === 'string' ? raw.note.trim().slice(0, 300) : '';
    const dedupeKey = `${refEntryId}::${phase}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    let id = typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim().slice(0, 200)
      : `${refEntryId}::${phase}`;
    while (seenIds.has(id)) {
      id = `${id}_${out.length + 1}`;
    }
    seenIds.add(id);

    out.push({
      id,
      refEntryId,
      phase,
      ...(note ? { note } : {}),
    });
    if (out.length >= MAX_REFERENCE_LINKS) break;
  }

  return out;
}

export function isValidReferencePhasesField(value) {
  if (value === undefined || value === null) return true;
  if (!Array.isArray(value) || value.length > 10) return false;
  return value.every(p => REFERENCE_PHASES.includes(p));
}

export function isValidReferenceLinksField(value) {
  if (value === undefined || value === null) return true;
  if (!Array.isArray(value) || value.length > 50) return false;
  return value.every(item => (
    item
    && typeof item === 'object'
    && !Array.isArray(item)
    && typeof item.refEntryId === 'string'
    && item.refEntryId.trim().length > 0
    && item.refEntryId.length <= 200
    && (item.phase === undefined || REFERENCE_PHASES.includes(item.phase))
    && (item.note === undefined || item.note === null || (typeof item.note === 'string' && item.note.length <= 300))
  ));
}

export function addReferenceLink(rawLinks = [], { refEntryId, phase = 'pendant', note = '' } = {}) {
  const cleanRefId = typeof refEntryId === 'string' ? refEntryId.trim() : '';
  if (!cleanRefId) return normalizeReferenceLinks(rawLinks);
  const current = normalizeReferenceLinks(rawLinks);
  return normalizeReferenceLinks([
    ...current,
    {
      id: makeRefId(),
      refEntryId: cleanRefId,
      phase: normalizeReferencePhase(phase, 'pendant'),
      ...(note ? { note } : {}),
    },
  ]);
}

export function removeReferenceLink(rawLinks = [], linkIdOrRefEntryId, phase = null) {
  const current = normalizeReferenceLinks(rawLinks);
  if (!linkIdOrRefEntryId) return current;
  const normPhase = phase ? normalizeReferencePhase(phase, null) : null;
  return current.filter((link) => {
    if (link.id === linkIdOrRefEntryId) return false;
    if (link.refEntryId === linkIdOrRefEntryId) {
      return normPhase ? link.phase !== normPhase : false;
    }
    return true;
  });
}

export function collectAvailableReferenceEntries(
  entries = [],
  { activity = null, excludeId = null, preferSameActivity = true, limit = 50 } = {}
) {
  const list = Array.isArray(entries) ? entries : [];
  const normAct = activity ? normalizeSearchText(activity) : '';
  const candidates = [];

  for (const entry of list) {
    if (!entry || !entry.id || entry.id === excludeId) continue;
    if (isAppObservationEntry(entry)) continue;
    if (!entry.date || !entry.start || !entry.end) continue;
    const isRef = Boolean(entry.isReference);
    const sameAct = Boolean(normAct && normalizeSearchText(entry.activity) === normAct);
    candidates.push({
      entry,
      isReference: isRef,
      sameActivity: sameAct,
      referencePhases: normalizeReferencePhases(entry.referencePhases),
    });
  }

  candidates.sort((a, b) => {
    if (a.isReference !== b.isReference) return a.isReference ? -1 : 1;
    if (preferSameActivity && a.sameActivity !== b.sameActivity) return a.sameActivity ? -1 : 1;
    const keyA = `${a.entry.date || ''}T${a.entry.start || ''}`;
    const keyB = `${b.entry.date || ''}T${b.entry.start || ''}`;
    return keyB.localeCompare(keyA);
  });

  return candidates.slice(0, Math.max(1, limit));
}

function formatSimpleDuration(totalMinutes = 0, durationSecs = null) {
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

function formatDeltaClock(deltaMins, kind = 'clock') {
  const rounded = Math.round(Number(deltaMins) || 0);
  if (rounded === 0) {
    return kind === 'duration' ? 'Identique' : 'Même heure';
  }
  const absFmt = formatSimpleDuration(Math.abs(rounded));
  if (kind === 'duration') {
    return rounded > 0 ? `+${absFmt}` : `-${absFmt}`;
  }
  return rounded > 0 ? `${absFmt} plus tard` : `${absFmt} plus tôt`;
}

function resolveSnapshot(entryOrTimer, nowTs = Date.now(), refDate = today(), isTimer = false) {
  if (!entryOrTimer || typeof entryOrTimer !== 'object') return null;
  if (isTimer) {
    const startMins = parseTime(entryOrTimer.startTime);
    if (startMins === null) return null;
    const elapsedSecs = elapsedSeconds(entryOrTimer, nowTs);
    const adjusted = resolveAdjustedTimerEnd(entryOrTimer, nowTs);
    const endClock = adjusted.endTime || formatTime(startMins);
    const endMins = parseTime(endClock) ?? startMins;
    const unwrappedEndMins = endMins >= startMins ? endMins : endMins + MINUTES_PER_DAY;
    const mins = Math.round(elapsedSecs / 60);
    return {
      activity: String(entryOrTimer.activity || '').trim() || 'Activité',
      date: entryOrTimer.date || refDate,
      start: entryOrTimer.startTime,
      end: endClock,
      startMinutes: startMins,
      unwrappedEndMinutes: unwrappedEndMins,
      mins,
      durationSecs: elapsedSecs,
      formattedDuration: formatSimpleDuration(mins, elapsedSecs),
      isLive: true,
    };
  }

  const startMins = parseTime(entryOrTimer.start);
  const endMins = parseTime(entryOrTimer.end);
  if (startMins === null || endMins === null) return null;
  const unwrappedEndMins = endMins >= startMins ? endMins : endMins + MINUTES_PER_DAY;
  const mins = Math.max(0, Number(entryOrTimer.mins) || 0);
  const durationSecs = entryOrTimer.durationSecs !== undefined && entryOrTimer.durationSecs !== null
    ? Math.max(0, Math.round(Number(entryOrTimer.durationSecs)))
    : mins * 60;
  const pauseSummary = computePauseSummary(entryOrTimer.pauseHistory, { pausedMs: entryOrTimer.pausedMs });
  return {
    id: entryOrTimer.id,
    activity: String(entryOrTimer.activity || '').trim() || 'Activité',
    date: entryOrTimer.date || refDate,
    start: entryOrTimer.start,
    end: entryOrTimer.end,
    startMinutes: startMins,
    unwrappedEndMinutes: unwrappedEndMins,
    mins,
    durationSecs,
    formattedDuration: formatSimpleDuration(mins, durationSecs),
    pausedMs: pauseSummary.totalPausedMs,
    isLive: false,
  };
}

/**
 * Resolves and compares an active timer or entry against each mentioned reference entry
 * across Avant / Pendant / Après phases.
 */
export function compareWithReferenceLinks({
  targetEntry = null,
  activeTimer = null,
  entries = [],
  referenceLinks = null,
  refDate = today(),
  nowTs = Date.now(),
} = {}) {
  const sourceLinks = normalizeReferenceLinks(
    referenceLinks ?? targetEntry?.referenceLinks ?? activeTimer?.referenceLinks ?? []
  );
  const entryMap = new Map((Array.isArray(entries) ? entries : []).filter(e => e?.id).map(e => [e.id, e]));
  const targetSnap = targetEntry
    ? resolveSnapshot(targetEntry, nowTs, refDate, false)
    : (activeTimer ? resolveSnapshot(activeTimer, nowTs, refDate, true) : null);

  const byPhase = { avant: [], pendant: [], apres: [] };
  const items = [];

  for (const link of sourceLinks) {
    const refEntry = entryMap.get(link.refEntryId) || null;
    const refSnap = refEntry ? resolveSnapshot(refEntry, nowTs, refDate, false) : null;
    let startDeltaMins = null;
    let endDeltaMins = null;
    let durationDeltaSecs = null;
    let durationDeltaMins = null;
    let durationDeltaPct = null;
    let startLabel = '—';
    let endLabel = '—';
    let durationLabel = '—';

    if (targetSnap && refSnap) {
      startDeltaMins = targetSnap.startMinutes - refSnap.startMinutes;
      endDeltaMins = targetSnap.unwrappedEndMinutes - refSnap.unwrappedEndMinutes;
      durationDeltaSecs = targetSnap.durationSecs - refSnap.durationSecs;
      durationDeltaMins = Math.round(durationDeltaSecs / 60);
      durationDeltaPct = refSnap.durationSecs > 0
        ? Math.round((durationDeltaSecs / refSnap.durationSecs) * 100)
        : null;
      startLabel = formatDeltaClock(startDeltaMins, 'clock');
      endLabel = formatDeltaClock(endDeltaMins, 'clock');
      durationLabel = durationDeltaSecs === 0
        ? 'Identique'
        : `${durationDeltaSecs > 0 ? '+' : '-'}${formatSimpleDuration(Math.abs(durationDeltaMins), Math.abs(durationDeltaSecs))}${durationDeltaPct !== null ? ` (${durationDeltaSecs > 0 ? '+' : ''}${durationDeltaPct} %)` : ''}`;
    }

    const item = {
      id: link.id,
      refEntryId: link.refEntryId,
      phase: link.phase,
      phaseLabel: REFERENCE_PHASE_LABELS[link.phase] || 'Pendant',
      note: link.note || '',
      missing: !refEntry,
      refEntry,
      refSnapshot: refSnap,
      targetSnapshot: targetSnap,
      startDeltaMins,
      endDeltaMins,
      durationDeltaSecs,
      durationDeltaMins,
      durationDeltaPct,
      startLabel,
      endLabel,
      durationLabel,
      summaryText: refSnap && targetSnap
        ? `[${REFERENCE_PHASE_LABELS[link.phase]}] vs ${refSnap.activity} (${refSnap.date} ${refSnap.start}–${refSnap.end}) : début ${startLabel.toLowerCase()}, durée ${durationLabel}`
        : `[${REFERENCE_PHASE_LABELS[link.phase]}] Référence introuvable`,
    };
    items.push(item);
    byPhase[link.phase]?.push(item);
  }

  return {
    hasLinks: items.length > 0,
    isLive: Boolean(!targetEntry && activeTimer),
    targetSnapshot: targetSnap,
    items,
    byPhase,
  };
}
