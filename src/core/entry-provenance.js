/**
 * Entry Provenance & Navigation Context Helpers
 *
 * Explicit distinction between:
 *  1) Primary business/work entries (manual or timer sessions, including legitimate parallel `isAsync` activities)
 *  2) Automatic application observations (`appUsage: true`, TimeTracker-Windows telemetry, `entryKind: 'app_observation'`)
 *  3) Navigation / browser context metadata (`navigationContext`) attached to existing entries without creating duplicate durations.
 */

export const ENTRY_KINDS = Object.freeze({
  PRIMARY: 'primary',
  APP_OBSERVATION: 'app_observation',
});

const SAFE_CONTEXT_MAX_ITEMS = 100;
const MAX_META_STR_LEN = 512;
const MAX_URL_LEN = 2048;

function sanitizeText(value, maxLen = MAX_META_STR_LEN) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen) : trimmed;
}

export function sanitizeContextUrl(rawUrl) {
  const trimmed = sanitizeText(rawUrl, MAX_URL_LEN);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}

export function extractNavigationDomain(rawUrl) {
  const safeUrl = sanitizeContextUrl(rawUrl);
  if (!safeUrl) return '';
  try {
    return new URL(safeUrl).hostname || '';
  } catch {
    return '';
  }
}

/**
 * Returns true if the entry represents an automatic application observation
 * rather than user-confirmed primary work/activity time.
 *
 * IMPORTANT: `isAsync` is NEVER used to classify an entry as an app observation.
 * Real parallel user activities (e.g. cooking, laundry) keep `entryKind: 'primary'`.
 */
export function isAppObservationEntry(entry) {
  if (!entry || typeof entry !== 'object') return false;
  if (entry.entryKind === ENTRY_KINDS.APP_OBSERVATION) return true;
  if (entry.appUsage === true) return true;
  if (entry.provenance && typeof entry.provenance === 'object') {
    if (entry.provenance.kind === ENTRY_KINDS.APP_OBSERVATION) return true;
    const src = String(entry.provenance.source || '').trim().toLowerCase();
    if (src === 'timetracker-windows' || src === 'app_usage' || src === 'app-observation') {
      return true;
    }
  }
  return false;
}

export function resolveEntryKind(entry) {
  return isAppObservationEntry(entry) ? ENTRY_KINDS.APP_OBSERVATION : ENTRY_KINDS.PRIMARY;
}

export function isPrimaryWorkEntry(entry) {
  return Boolean(entry && typeof entry === 'object' && !isAppObservationEntry(entry));
}

export function partitionEntriesByKind(entries = []) {
  const primaryEntries = [];
  const observationEntries = [];
  for (const entry of Array.isArray(entries) ? entries : []) {
    if (!entry || typeof entry !== 'object') continue;
    if (isAppObservationEntry(entry)) {
      observationEntries.push(entry);
    } else {
      primaryEntries.push(entry);
    }
  }
  return { primaryEntries, observationEntries };
}

export function normalizeProvenance(raw, { defaultKind = null, defaultSource = null } = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    if (!defaultKind && !defaultSource) return undefined;
    return {
      ...(defaultKind ? { kind: defaultKind } : {}),
      ...(defaultSource ? { source: defaultSource } : {}),
    };
  }

  const kind = raw.kind === ENTRY_KINDS.APP_OBSERVATION
    ? ENTRY_KINDS.APP_OBSERVATION
    : raw.kind === ENTRY_KINDS.PRIMARY
      ? ENTRY_KINDS.PRIMARY
      : defaultKind;
  const source = sanitizeText(raw.source, 64) || defaultSource || '';
  const appName = sanitizeText(raw.appName, 128);
  const windowTitle = sanitizeText(raw.windowTitle, 256);
  const processName = sanitizeText(raw.processName, 128);
  const device = sanitizeText(raw.device, 128);
  const collector = sanitizeText(raw.collector, 128);
  const externalId = sanitizeText(raw.externalId, 256);
  const importedAt = sanitizeText(raw.importedAt, 64);

  const out = {
    ...(kind ? { kind } : {}),
    ...(source ? { source } : {}),
    ...(appName ? { appName } : {}),
    ...(windowTitle ? { windowTitle } : {}),
    ...(processName ? { processName } : {}),
    ...(device ? { device } : {}),
    ...(collector ? { collector } : {}),
    ...(externalId ? { externalId } : {}),
    ...(importedAt ? { importedAt } : {}),
    ...(typeof raw.automatic === 'boolean' ? { automatic: raw.automatic } : {}),
  };

  return Object.keys(out).length > 0 ? out : undefined;
}

export function normalizeNavigationContextItem(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const hasRawUrl = typeof raw.url === 'string' && raw.url.trim().length > 0;
  const url = sanitizeContextUrl(raw.url);
  if (hasRawUrl && !url) return null;
  const title = sanitizeText(raw.title, MAX_META_STR_LEN);
  const domain = sanitizeText(raw.domain, 255) || (url ? extractNavigationDomain(url) : '');
  const visitedAt = sanitizeText(raw.visitedAt, 64);
  const source = sanitizeText(raw.source, 64);
  const note = sanitizeText(raw.note, MAX_META_STR_LEN);

  if (!url && !title && !domain && !note) return null;

  return {
    ...(url ? { url } : {}),
    ...(title ? { title } : {}),
    ...(domain ? { domain } : {}),
    ...(visitedAt ? { visitedAt } : {}),
    ...(source ? { source } : {}),
    ...(note ? { note } : {}),
  };
}

export function normalizeNavigationContext(rawList) {
  if (!Array.isArray(rawList) || rawList.length === 0) return undefined;
  const out = [];
  const seen = new Set();
  for (const item of rawList) {
    if (out.length >= SAFE_CONTEXT_MAX_ITEMS) break;
    const normalized = normalizeNavigationContextItem(item);
    if (!normalized) continue;
    const dedupKey = `${normalized.url || ''}|${normalized.title || ''}|${normalized.visitedAt || ''}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    out.push(normalized);
  }
  return out.length > 0 ? out : undefined;
}

function resolveVisitTimestampMs(visit) {
  if (!visit || typeof visit !== 'object') return null;
  if (Number.isFinite(Number(visit.timestampMs))) return Number(visit.timestampMs);
  if (typeof visit.visitedAt === 'string' && visit.visitedAt.trim()) {
    const parsed = Date.parse(visit.visitedAt);
    if (Number.isFinite(parsed)) return parsed;
  }
  if (typeof visit.date === 'string' && typeof visit.time === 'string') {
    const parsed = Date.parse(`${visit.date}T${visit.time}:00`);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function resolveEntryLocalBoundsMs(entry) {
  if (!entry || !entry.date || !entry.start || !entry.end) return null;
  const startMs = Date.parse(`${entry.date}T${entry.start}:00`);
  const endDate = entry.endDate && entry.endDate >= entry.date ? entry.endDate : entry.date;
  let endMs = Date.parse(`${endDate}T${entry.end}:00`);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return null;
  if (endMs <= startMs && endDate === entry.date) {
    endMs += 24 * 60 * 60 * 1000;
  }
  return { startMs, endMs };
}

/**
 * Associates web/browser navigation visits as contextual metadata on existing primary entries,
 * without ever turning visits into standalone time entries or changing entry durations (`mins`).
 */
export function attachNavigationContextToEntries(entries = [], visits = []) {
  const safeEntries = Array.isArray(entries) ? entries : [];
  const safeVisits = Array.isArray(visits) ? visits : [];
  if (!safeEntries.length || !safeVisits.length) {
    return { entries: safeEntries, attachedCount: 0, unmatchedVisits: safeVisits };
  }

  const additionsByEntryIdx = new Map();
  const entryBounds = safeEntries.map((entry, idx) => ({
    idx,
    entry,
    primary: isPrimaryWorkEntry(entry),
    bounds: resolveEntryLocalBoundsMs(entry),
  }));

  const unmatchedVisits = [];
  let attachedCount = 0;

  for (const visit of safeVisits) {
    const ctxItem = normalizeNavigationContextItem(visit);
    if (!ctxItem) continue;

    let targetIdx = -1;
    if (visit?.entryId) {
      targetIdx = safeEntries.findIndex(e => e?.id === visit.entryId && isPrimaryWorkEntry(e));
    }

    if (targetIdx < 0) {
      const visitMs = resolveVisitTimestampMs(visit);
      if (visitMs !== null) {
        const match = entryBounds.find(
          item => item.primary && item.bounds && visitMs >= item.bounds.startMs && visitMs <= item.bounds.endMs
        );
        if (match) targetIdx = match.idx;
      }
    }

    if (targetIdx >= 0) {
      if (!additionsByEntryIdx.has(targetIdx)) additionsByEntryIdx.set(targetIdx, []);
      additionsByEntryIdx.get(targetIdx).push(ctxItem);
      attachedCount += 1;
    } else {
      unmatchedVisits.push(visit);
    }
  }

  const nextEntries = safeEntries.map((entry, idx) => {
    const extras = additionsByEntryIdx.get(idx);
    if (!extras || !extras.length) return entry;
    const merged = normalizeNavigationContext([...(entry.navigationContext || []), ...extras]);
    return merged ? { ...entry, navigationContext: merged } : entry;
  });

  return {
    entries: nextEntries,
    attachedCount,
    unmatchedVisits,
  };
}
