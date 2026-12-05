import { createTimeEntry } from '../core/time-entry.js';
import { ENTRY_KINDS } from '../core/entry-provenance.js';


export const MIN_INPUT_CONFIRM_MS = 5000;
export const MAX_INACTIVITY_ACCRUAL_MS = 5000;

export const DEFAULT_APP_USAGE_CONFIG = Object.freeze({
  enabled: true,
  autoRecordOnLeave: true,
  activity: 'Temps actif sur l’application',
  categoryId: 'autre',
  idleTimeoutSecs: 5,
  minInputSecs: 5,
  minRecordMins: 1,
});

function formatClockHHMM(ts = Date.now()) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatDateYYYYMMDD(ts = Date.now()) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function clampInt(value, min, max, fallback) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function normalizeAppUsageConfig(raw, categories = []) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const activity = typeof src.activity === 'string' && src.activity.trim()
    ? src.activity.trim()
    : DEFAULT_APP_USAGE_CONFIG.activity;

  const rawCategoryId = src.categoryId === undefined ? DEFAULT_APP_USAGE_CONFIG.categoryId : src.categoryId;
  const hasCategories = Array.isArray(categories) && categories.length > 0;
  let categoryId = rawCategoryId ?? null;
  if (hasCategories && categoryId && !categories.some(c => c.id === categoryId)) {
    categoryId = categories.some(c => c.id === DEFAULT_APP_USAGE_CONFIG.categoryId)
      ? DEFAULT_APP_USAGE_CONFIG.categoryId
      : categories[0]?.id ?? null;
  }

  return {
    enabled: src.enabled !== undefined ? Boolean(src.enabled) : DEFAULT_APP_USAGE_CONFIG.enabled,
    autoRecordOnLeave: src.autoRecordOnLeave !== undefined
      ? Boolean(src.autoRecordOnLeave)
      : DEFAULT_APP_USAGE_CONFIG.autoRecordOnLeave,
    activity,
    categoryId,
    idleTimeoutSecs: clampInt(src.idleTimeoutSecs, 5, 3600, DEFAULT_APP_USAGE_CONFIG.idleTimeoutSecs),
    minInputSecs: clampInt(src.minInputSecs, 1, 300, DEFAULT_APP_USAGE_CONFIG.minInputSecs),
    minRecordMins: clampInt(src.minRecordMins, 1, 60, DEFAULT_APP_USAGE_CONFIG.minRecordMins),
  };
}

export function normalizeAppUsageSession(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const startTs = Number(raw.startTs);
  if (!Number.isFinite(startTs) || startTs <= 0) return null;
  const lastTickTs = Number.isFinite(Number(raw.lastTickTs)) ? Number(raw.lastTickTs) : startTs;
  const lastActiveTs = Number.isFinite(Number(raw.lastActiveTs)) ? Number(raw.lastActiveTs) : startTs;
  const activeMs = Number.isFinite(Number(raw.activeMs)) ? Math.max(0, Number(raw.activeMs)) : 0;
  const inputStreakStartTs = Number.isFinite(Number(raw.inputStreakStartTs)) && Number(raw.inputStreakStartTs) > 0
    ? Number(raw.inputStreakStartTs)
    : null;
  const lastInputTs = Number.isFinite(Number(raw.lastInputTs)) && Number(raw.lastInputTs) > 0
    ? Number(raw.lastInputTs)
    : null;

  return {
    startTs,
    lastTickTs,
    lastActiveTs,
    activeMs,
    date: typeof raw.date === 'string' && raw.date ? raw.date : formatDateYYYYMMDD(startTs),
    startTime: typeof raw.startTime === 'string' && raw.startTime ? raw.startTime : formatClockHHMM(startTs),
    isPaused: Boolean(raw.isPaused),
    idlePaused: Boolean(raw.idlePaused),
    inputStreakStartTs,
    lastInputTs,
    inputConfirmed: Boolean(raw.inputConfirmed) && inputStreakStartTs !== null && lastInputTs !== null,
  };
}

export function startAppUsageSession({
  nowTs = Date.now(),
  date = formatDateYYYYMMDD(nowTs),
  startTime = formatClockHHMM(nowTs),
  isPaused = false,
} = {}) {
  return {
    startTs: nowTs,
    lastTickTs: nowTs,
    lastActiveTs: nowTs,
    activeMs: 0,
    date,
    startTime,
    isPaused: Boolean(isPaused),
    idlePaused: false,
    inputStreakStartTs: null,
    lastInputTs: null,
    inputConfirmed: false,
  };
}

export function recordAppUsageInteraction(
  session,
  nowTs = Date.now(),
  { idleTimeoutSecs = DEFAULT_APP_USAGE_CONFIG.idleTimeoutSecs, minInputSecs = DEFAULT_APP_USAGE_CONFIG.minInputSecs, minInputMs = undefined } = {}
) {
  const normalized = normalizeAppUsageSession(session) || startAppUsageSession({ nowTs });
  if (normalized.isPaused) {
    return {
      ...normalized,
      lastTickTs: nowTs,
      lastActiveTs: nowTs,
    };
  }

  const idleLimitMs = clampInt(idleTimeoutSecs, 5, 3600, DEFAULT_APP_USAGE_CONFIG.idleTimeoutSecs) * 1000;
  const maxStreakGapMs = Math.min(idleLimitMs, MAX_INACTIVITY_ACCRUAL_MS);
  const effectiveMinInputSecs = clampInt(minInputSecs, 1, 300, DEFAULT_APP_USAGE_CONFIG.minInputSecs);
  const requiredMs = Number.isFinite(Number(minInputMs))
    ? Math.max(0, Number(minInputMs))
    : effectiveMinInputSecs * 1000;
  const gapSinceLastInput = normalized.lastInputTs !== null ? Math.max(0, nowTs - normalized.lastInputTs) : Infinity;
  const streakExpired = normalized.idlePaused
    || normalized.inputStreakStartTs === null
    || normalized.lastInputTs === null
    || gapSinceLastInput > maxStreakGapMs;

  if (streakExpired) {
    const confirmed = requiredMs === 0;
    return {
      ...normalized,
      lastTickTs: nowTs,
      lastActiveTs: nowTs,
      idlePaused: false,
      inputStreakStartTs: nowTs,
      lastInputTs: nowTs,
      inputConfirmed: confirmed,
    };
  }

  const streakDuration = Math.max(0, nowTs - normalized.inputStreakStartTs);
  const becameConfirmed = !normalized.inputConfirmed && streakDuration >= requiredMs;

  return {
    ...normalized,
    // Anchor lastTickTs to nowTs on the transition into confirmed so prior unconfirmed passive wait is not credited
    lastTickTs: becameConfirmed ? nowTs : normalized.lastTickTs,
    lastActiveTs: nowTs,
    idlePaused: false,
    lastInputTs: nowTs,
    inputConfirmed: normalized.inputConfirmed || becameConfirmed,
  };
}

export function tickAppUsageSession(
  session,
  {
    nowTs = Date.now(),
    isVisible = true,
    idleTimeoutSecs = DEFAULT_APP_USAGE_CONFIG.idleTimeoutSecs,
  } = {}
) {
  const normalized = normalizeAppUsageSession(session) || startAppUsageSession({ nowTs });

  if (normalized.isPaused) {
    return {
      session: { ...normalized, lastTickTs: nowTs },
      becameIdle: false,
      activeMs: normalized.activeMs,
    };
  }

  if (!isVisible) {
    return {
      session: {
        ...normalized,
        lastTickTs: nowTs,
        inputStreakStartTs: null,
        lastInputTs: null,
        inputConfirmed: false,
      },
      becameIdle: false,
      activeMs: normalized.activeMs,
    };
  }

  const idleLimitMs = clampInt(idleTimeoutSecs, 5, 3600, DEFAULT_APP_USAGE_CONFIG.idleTimeoutSecs) * 1000;
  const accrualLimitMs = Math.min(idleLimitMs, MAX_INACTIVITY_ACCRUAL_MS);

  if (!normalized.inputConfirmed || normalized.lastInputTs === null) {
    const elapsedSinceInput = normalized.lastInputTs !== null ? Math.max(0, nowTs - normalized.lastInputTs) : 0;
    const streakTimedOut = normalized.lastInputTs !== null && elapsedSinceInput > accrualLimitMs;
    const elapsedSinceActive = Math.max(0, nowTs - normalized.lastActiveTs);
    const hasActivityReference = normalized.lastInputTs !== null || normalized.activeMs > 0;
    const shouldIdlePause = hasActivityReference && elapsedSinceActive > idleLimitMs;
    const becameIdle = shouldIdlePause && !normalized.idlePaused && normalized.activeMs > 0;

    return {
      session: {
        ...normalized,
        lastTickTs: nowTs,
        idlePaused: shouldIdlePause ? true : normalized.idlePaused,
        inputStreakStartTs: streakTimedOut ? null : normalized.inputStreakStartTs,
        lastInputTs: streakTimedOut ? null : normalized.lastInputTs,
        inputConfirmed: false,
      },
      becameIdle,
      activeMs: normalized.activeMs,
    };
  }

  const elapsedSinceInput = Math.max(0, nowTs - normalized.lastInputTs);

  if (elapsedSinceInput > accrualLimitMs) {
    // Stop accruing after 5s of inactivity relative to lastInputTs, then require fresh >= 5s continuous inputs
    const accrualDeadlineTs = normalized.lastInputTs + accrualLimitMs;
    const residualMs = Math.max(0, Math.min(accrualLimitMs, accrualDeadlineTs - normalized.lastTickTs));
    const nextActiveMs = normalized.activeMs + (normalized.idlePaused ? 0 : residualMs);
    const shouldIdlePause = elapsedSinceInput > idleLimitMs;
    return {
      session: {
        ...normalized,
        lastTickTs: nowTs,
        activeMs: nextActiveMs,
        idlePaused: shouldIdlePause ? true : normalized.idlePaused,
        inputStreakStartTs: null,
        lastInputTs: null,
        inputConfirmed: false,
      },
      becameIdle: shouldIdlePause && !normalized.idlePaused,
      activeMs: nextActiveMs,
    };
  }

  const rawDelta = Math.max(0, nowTs - normalized.lastTickTs);
  const safeDelta = Math.min(rawDelta, Math.max(idleLimitMs, 60_000));
  const nextActiveMs = normalized.activeMs + safeDelta;

  return {
    session: {
      ...normalized,
      lastTickTs: nowTs,
      activeMs: nextActiveMs,
      idlePaused: false,
    },
    becameIdle: false,
    activeMs: nextActiveMs,
  };
}

export function toggleAppUsageSessionPause(session, pause, nowTs = Date.now()) {
  const normalized = normalizeAppUsageSession(session) || startAppUsageSession({ nowTs });
  const nextPaused = typeof pause === 'boolean' ? pause : !normalized.isPaused;
  return {
    ...normalized,
    isPaused: nextPaused,
    idlePaused: false,
    lastTickTs: nowTs,
    lastActiveTs: nowTs,
    inputStreakStartTs: null,
    lastInputTs: null,
    inputConfirmed: false,
  };
}

export function flushAppUsageSessionToEntry(
  session,
  config = DEFAULT_APP_USAGE_CONFIG,
  {
    nowTs = Date.now(),
    endTime = formatClockHHMM(nowTs),
    endDate = formatDateYYYYMMDD(nowTs),
    entryId = crypto.randomUUID(),
    force = false,
  } = {}
) {
  const normalized = normalizeAppUsageSession(session);
  const cfg = normalizeAppUsageConfig(config);
  if (!normalized) {
    return {
      entry: null,
      durationMinutes: 0,
      nextSession: cfg.enabled ? startAppUsageSession({ nowTs }) : null,
      reason: 'empty',
    };
  }

  const activeMs = Math.max(0, normalized.activeMs);
  const minThresholdMs = Math.max(1, cfg.minRecordMins) * 60_000;

  if (!force && activeMs < minThresholdMs) {
    return {
      entry: null,
      durationMinutes: 0,
      nextSession: normalized,
      reason: 'below-threshold',
    };
  }

  if (force && activeMs < 1000) {
    return {
      entry: null,
      durationMinutes: 0,
      nextSession: normalized,
      reason: 'too-short',
    };
  }

  const roundedMins = Math.round(activeMs / 60_000);
  const durationMinutes = Math.max(1, roundedMins);
  const durationSecs = activeMs > 0 ? Math.max(1, Math.floor(activeMs / 1000)) : 0;
  const safeEndDate = endDate && endDate !== normalized.date ? endDate : undefined;

  const entry = createTimeEntry({
    id: entryId,
    activity: cfg.activity,
    categoryId: cfg.categoryId ?? null,
    date: normalized.date,
    start: normalized.startTime,
    end: endTime,
    ...(safeEndDate ? { endDate: safeEndDate } : {}),
    mins: durationMinutes,
    durationSecs,
    viaTimer: true,
    isAsync: true,
    appUsage: true,
    entryKind: ENTRY_KINDS.APP_OBSERVATION,
    provenance: {
      kind: ENTRY_KINDS.APP_OBSERVATION,
      source: 'app_usage',
      automatic: true,
    },
  });

  return {
    entry,
    durationMinutes,
    durationSecs,
    nextSession: cfg.enabled
      ? startAppUsageSession({ nowTs, isPaused: normalized.isPaused })
      : null,
    reason: 'recorded',
  };
}

export function didAppUsageDateRollover(session, nowTs = Date.now()) {
  const normalized = normalizeAppUsageSession(session);
  if (!normalized?.date) return false;
  return normalized.date !== formatDateYYYYMMDD(nowTs);
}

export function computeTodayAppUsageSeconds(entries = [], config = DEFAULT_APP_USAGE_CONFIG, session = null, todayDate = formatDateYYYYMMDD()) {
  const cfg = normalizeAppUsageConfig(config);
  const normalizedActivity = cfg.activity.toLowerCase();
  const recordedMins = (Array.isArray(entries) ? entries : []).reduce((sum, entry) => {
    if (!entry || entry.date !== todayDate) return sum;
    const matchesAppUsage = entry.appUsage === true
      || String(entry.activity || '').trim().toLowerCase() === normalizedActivity;
    if (!matchesAppUsage) return sum;
    return sum + (Number.isFinite(Number(entry.mins)) ? Math.max(0, Number(entry.mins)) : 0);
  }, 0);

  const liveSecs = session && session.date === todayDate
    ? Math.floor(Math.max(0, Number(session.activeMs) || 0) / 1000)
    : 0;

  return recordedMins * 60 + liveSecs;
}
