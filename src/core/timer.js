/**
 * Timer domain logic. No DOM access.
 */

import { normalizeLocation } from './geo/geo-location.js';
import { parseTime } from './time.js';
import { normalizeEntryTagRefs, TAG_PHASES } from './tags.js';
import { MILESTONE_PHASES, normalizeEntryMilestones } from './milestones.js';
import { normalizeReferenceLinks } from './reference-times.js';

function cleanContent(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function isPositiveTimestamp(value) {
  return Number.isFinite(Number(value)) && Number(value) > 0;
}

function sumClosedPauseMs(history = []) {
  return history.reduce((sum, interval) => (
    isPositiveTimestamp(interval.endTs)
      ? sum + Math.max(0, Number(interval.endTs) - Number(interval.startTs))
      : sum
  ), 0);
}

/**
 * Normalizes pause intervals into chronological, non-overlapping records.
 * An unfinished interval followed by another pause is closed at the next start.
 */
export function normalizePauseHistory(pauseHistory = [], { startTs = null } = {}) {
  const minStartTs = isPositiveTimestamp(startTs) ? Number(startTs) : 0;
  const candidates = (Array.isArray(pauseHistory) ? pauseHistory : [])
    .map((item) => {
      const start = Number(item?.startTs);
      const end = Number(item?.endTs);
      return {
        startTs: start,
        ...(isPositiveTimestamp(end) ? { endTs: end } : {}),
      };
    })
    .filter((item) => isPositiveTimestamp(item.startTs))
    .sort((a, b) => a.startTs - b.startTs);

  const normalized = [];
  for (const candidate of candidates) {
    let intervalStart = Math.max(minStartTs, candidate.startTs);
    const previous = normalized[normalized.length - 1];

    if (previous && !isPositiveTimestamp(previous.endTs)) {
      if (intervalStart <= previous.startTs) continue;
      previous.endTs = intervalStart;
    }

    const hasEnd = isPositiveTimestamp(candidate.endTs);
    const intervalEnd = hasEnd ? Math.max(intervalStart, candidate.endTs) : null;
    if (hasEnd && intervalEnd <= intervalStart) continue;

    // Overlapping imported/corrupted intervals represent one continuous pause.
    // Merge their union instead of counting the overlap twice or inventing
    // artificial pause/resume boundaries.
    if (previous && isPositiveTimestamp(previous.endTs) && intervalStart < previous.endTs) {
      if (intervalEnd !== null && intervalEnd > previous.endTs) {
        previous.endTs = intervalEnd;
      }
      continue;
    }

    normalized.push({
      startTs: intervalStart,
      ...(intervalEnd !== null ? { endTs: intervalEnd } : {}),
    });
  }
  return normalized;
}

/**
 * Reconciles exact intervals with the legacy cumulative pause fields.
 * Exact intervals are authoritative when available; pausedMs remains supported
 * for older records that stored only a cumulative duration.
 */
export function resolveTimerPauseData(timer = {}) {
  const startTs = Number(timer?.startTs);
  let pauseHistory = normalizePauseHistory(timer?.pauseHistory, { startTs });
  const declaredPausedAt = isPositiveTimestamp(timer?.pausedAt)
    ? Math.max(isPositiveTimestamp(startTs) ? startTs : 0, Number(timer.pausedAt))
    : null;

  if (declaredPausedAt !== null) {
    const last = pauseHistory[pauseHistory.length - 1];
    if (last && !isPositiveTimestamp(last.endTs)) {
      pauseHistory = normalizePauseHistory(
        [...pauseHistory.slice(0, -1), { startTs: declaredPausedAt }],
        { startTs }
      );
    } else {
      pauseHistory = normalizePauseHistory(
        [...pauseHistory, { startTs: declaredPausedAt }],
        { startTs }
      );
    }
  }

  const last = pauseHistory[pauseHistory.length - 1];
  const openPause = last && !isPositiveTimestamp(last.endTs) ? last : null;
  const storedPausedMs = Number.isFinite(Number(timer?.pausedMs))
    ? Math.max(0, Number(timer.pausedMs))
    : 0;
  const historyPausedMs = sumClosedPauseMs(pauseHistory);
  const hasCompletedHistory = pauseHistory.some(interval => isPositiveTimestamp(interval.endTs));
  // Once exact completed intervals exist, they are authoritative. Use the
  // cumulative legacy field only for records without any completed intervals.
  const reconciledPausedMs = hasCompletedHistory ? historyPausedMs : storedPausedMs;

  return {
    pauseHistory,
    pausedAt: openPause?.startTs ?? null,
    pausedMs: reconciledPausedMs,
    completedPausedMs: historyPausedMs,
  };
}

/** Close any currently open pause at a precise timestamp. */
export function finalizePauseHistory(timer = {}, endTs = Date.now()) {
  const safeEndTs = Number.isFinite(Number(endTs)) ? Number(endTs) : Date.now();
  const pauseData = resolveTimerPauseData(timer);
  return normalizePauseHistory(
    pauseData.pauseHistory.map((interval) => (
      isPositiveTimestamp(interval.endTs)
        ? interval
        : { ...interval, endTs: Math.max(interval.startTs, safeEndTs) }
    )),
    { startTs: timer?.startTs }
  );
}

/** Local, second-precision timestamp used in pause audit trails. */
export function formatPauseTimestamp(ts) {
  if (!isPositiveTimestamp(ts)) return '—';
  const date = new Date(Number(ts));
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const hour = String(date.getHours()).padStart(2, '0');
  const minute = String(date.getMinutes()).padStart(2, '0');
  const second = String(date.getSeconds()).padStart(2, '0');
  return `${day}/${month}/${year} ${hour}:${minute}:${second}`;
}

export function createTimerState(timer = null) {
  if (!timer) return null;
  const startLocation = normalizeLocation(timer.startLocation ?? timer.location);
  const content = cleanContent(timer.content);
  const startContent = cleanContent(timer.startContent);
  const endContent = cleanContent(timer.endContent);
  const pauseData = resolveTimerPauseData(timer);
  const { pausedMs, pausedAt, pauseHistory } = pauseData;
  const adjustedEndTs = isPositiveTimestamp(timer.adjustedEndTs)
    ? Number(timer.adjustedEndTs)
    : null;
  const id = typeof timer.id === 'string' && timer.id.trim() ? timer.id.trim() : null;
  const pausedTemplateRun = timer.pausedTemplateRun && typeof timer.pausedTemplateRun === 'object'
    ? timer.pausedTemplateRun
    : null;
  const tags = normalizeEntryTagRefs(timer.tags, { defaultPhase: TAG_PHASES.PENDANT });
  const milestones = normalizeEntryMilestones(timer.milestones, { defaultPhase: MILESTONE_PHASES.PENDANT });
  const referenceLinks = normalizeReferenceLinks(timer.referenceLinks);
  const {
    location: _legacyLoc,
    content: _c,
    startContent: _sc,
    endContent: _ec,
    pausedMs: _pm,
    pausedAt: _pa,
    adjustedEndTs: _ae,
    pausedTemplateRun: _ptr,
    pauseHistory: _ph,
    tags: _tags,
    milestones: _milestones,
    referenceLinks: _refLinks,
    id: _id,
    ...rest
  } = timer;
  return {
    ...rest,
    ...(id ? { id } : {}),
    categoryId: timer.categoryId ?? timer.cat ?? null,
    ...(pausedMs > 0 ? { pausedMs } : {}),
    ...(pausedAt ? { pausedAt } : {}),
    ...(adjustedEndTs ? { adjustedEndTs } : {}),
    ...(pauseHistory.length > 0 ? { pauseHistory } : {}),
    ...(pausedTemplateRun ? { pausedTemplateRun } : {}),
    ...(startLocation ? { startLocation } : {}),
    ...(content ? { content } : {}),
    ...(startContent ? { startContent } : {}),
    ...(endContent ? { endContent } : {}),
    ...(tags.length > 0 ? { tags } : {}),
    ...(milestones.length > 0 ? { milestones } : {}),
    ...(referenceLinks.length > 0 ? { referenceLinks } : {}),
  };
}

export function createActiveTimer({
  id = null,
  activity,
  categoryId,
  cat = categoryId,
  startTs = Date.now(),
  startTime,
  date,
  pausedMs = 0,
  pausedAt = null,
  adjustedEndTs = null,
  pauseHistory = [],
  startLocation = null,
  location = null,
  content = '',
  startContent = '',
  endContent = '',
  tags = [],
  milestones = [],
  referenceLinks = [],
  timerGroupId = null,
  processId = null,
  processName = null,
  processRunId = null,
  processStepId = null,
  processStepIndex = null,
}) {
  const resolvedCategoryId = categoryId ?? cat;
  if (!activity || !resolvedCategoryId || !Number.isFinite(startTs) || !startTime || !date) {
    throw new Error('Timer invalide.');
  }
  const normalizedStart = normalizeLocation(startLocation ?? location);
  const cleanPermanentContent = cleanContent(content);
  const cleanStartContent = cleanContent(startContent);
  const cleanEndContent = cleanContent(endContent);
  const resolvedTags = normalizeEntryTagRefs(tags, { defaultPhase: TAG_PHASES.AVANT });
  const resolvedMilestones = normalizeEntryMilestones(milestones, { defaultPhase: MILESTONE_PHASES.AVANT });
  const resolvedReferenceLinks = normalizeReferenceLinks(referenceLinks);
  const resolvedTimerGroupId = typeof timerGroupId === 'string' && timerGroupId.trim() ? timerGroupId.trim() : '';
  const resolvedProcessId = typeof processId === 'string' && processId.trim() ? processId.trim() : '';
  const resolvedProcessName = typeof processName === 'string' && processName.trim() ? processName.trim() : '';
  const resolvedProcessRunId = typeof processRunId === 'string' && processRunId.trim() ? processRunId.trim() : '';
  const resolvedProcessStepId = typeof processStepId === 'string' && processStepId.trim() ? processStepId.trim() : '';
  const parsedProcessStepIndex = Number(processStepIndex);
  const resolvedProcessStepIndex = Number.isInteger(parsedProcessStepIndex) && parsedProcessStepIndex >= 0 ? parsedProcessStepIndex : null;
  const safeAdjustedEndTs = isPositiveTimestamp(adjustedEndTs) ? Number(adjustedEndTs) : null;
  const pauseData = resolveTimerPauseData({ startTs, pausedMs, pausedAt, pauseHistory });
  const { pausedMs: safePausedMs, pausedAt: safePausedAt, pauseHistory: resolvedPauseHistory } = pauseData;
  const resolvedId = typeof id === 'string' && id.trim() ? id.trim() : crypto.randomUUID();
  return {
    id: resolvedId,
    activity,
    categoryId: resolvedCategoryId,
    cat: resolvedCategoryId,
    startTs,
    startTime,
    date,
    ...(resolvedTimerGroupId ? { timerGroupId: resolvedTimerGroupId } : {}),
    ...(safePausedMs > 0 ? { pausedMs: safePausedMs } : {}),
    ...(safePausedAt ? { pausedAt: safePausedAt } : {}),
    ...(safeAdjustedEndTs ? { adjustedEndTs: safeAdjustedEndTs } : {}),
    ...(resolvedPauseHistory.length > 0 ? { pauseHistory: resolvedPauseHistory } : {}),
    ...(normalizedStart ? { startLocation: normalizedStart } : {}),
    ...(cleanPermanentContent ? { content: cleanPermanentContent } : {}),
    ...(cleanStartContent ? { startContent: cleanStartContent } : {}),
    ...(cleanEndContent ? { endContent: cleanEndContent } : {}),
    ...(resolvedTags.length > 0 ? { tags: resolvedTags } : {}),
    ...(resolvedMilestones.length > 0 ? { milestones: resolvedMilestones } : {}),
    ...(resolvedReferenceLinks.length > 0 ? { referenceLinks: resolvedReferenceLinks } : {}),
    ...(resolvedProcessId ? { processId: resolvedProcessId } : {}),
    ...(resolvedProcessName ? { processName: resolvedProcessName } : {}),
    ...(resolvedProcessRunId ? { processRunId: resolvedProcessRunId } : {}),
    ...(resolvedProcessStepId ? { processStepId: resolvedProcessStepId } : {}),
    ...(resolvedProcessStepIndex !== null ? { processStepIndex: resolvedProcessStepIndex } : {}),
  };
}

export function getTimerActiveMs(timer, now = Date.now()) {
  if (!timer || !Number.isFinite(Number(timer.startTs))) return 0;
  const safeNow = Number.isFinite(Number(now)) ? Number(now) : Date.now();
  const pauseData = resolveTimerPauseData(timer);
  const adjustedEndTs = Number(timer.adjustedEndTs);
  let effectiveEnd = safeNow;
  if (pauseData.pausedAt !== null) effectiveEnd = Math.min(effectiveEnd, pauseData.pausedAt);
  if (isPositiveTimestamp(adjustedEndTs)) effectiveEnd = Math.min(effectiveEnd, adjustedEndTs);
  return Math.max(0, effectiveEnd - Number(timer.startTs) - pauseData.pausedMs);
}

export function elapsedMinutes(timer, now = Date.now()) {
  if (!timer) return 0;
  return Math.max(0, Math.floor(getTimerActiveMs(timer, now) / 60000));
}

export function elapsedSeconds(timer, now = Date.now()) {
  if (!timer) return 0;
  return Math.max(0, Math.floor(getTimerActiveMs(timer, now) / 1000));
}

export function pauseTimerState(timer, nowTs = Date.now()) {
  if (!timer || !Number.isFinite(Number(timer.startTs))) return null;
  const safeNow = Number.isFinite(Number(nowTs)) ? Number(nowTs) : Date.now();
  const pauseData = resolveTimerPauseData(timer);

  // Repeated pause actions are idempotent: keep the original pause timestamp.
  if (pauseData.pausedAt !== null) {
    return createTimerState({
      ...timer,
      pausedAt: pauseData.pausedAt,
      pausedMs: pauseData.pausedMs,
      pauseHistory: pauseData.pauseHistory,
    });
  }

  const lastCompleted = pauseData.pauseHistory[pauseData.pauseHistory.length - 1];
  const pauseStartTs = Math.max(
    Number(timer.startTs),
    safeNow,
    isPositiveTimestamp(lastCompleted?.endTs) ? Number(lastCompleted.endTs) : 0
  );
  const { adjustedEndTs: _ae, ...restTimer } = timer;
  return createTimerState({
    ...restTimer,
    id: typeof timer.id === 'string' && timer.id.trim() ? timer.id.trim() : crypto.randomUUID(),
    pausedMs: pauseData.pausedMs,
    pausedAt: pauseStartTs,
    pauseHistory: [...pauseData.pauseHistory, { startTs: pauseStartTs }],
  });
}

export function resumeTimerState(timer, nowTs = Date.now()) {
  if (!timer || !Number.isFinite(Number(timer.startTs))) return null;
  const safeNow = Number.isFinite(Number(nowTs)) ? Number(nowTs) : Date.now();
  const pauseData = resolveTimerPauseData(timer);
  const lastPause = pauseData.pauseHistory[pauseData.pauseHistory.length - 1];
  const hasOpenPause = lastPause && !isPositiveTimestamp(lastPause.endTs);

  // Resuming an already-running timer must not invent another pause interval.
  if (!hasOpenPause) return createTimerState(timer);

  const resumedAt = Math.max(lastPause.startTs, safeNow);
  const pauseHistory = finalizePauseHistory(timer, resumedAt);
  const completedPausedMs = sumClosedPauseMs(pauseHistory);
  const totalPausedMs = Math.max(pauseData.pausedMs, completedPausedMs);
  const { pausedAt: _pa, pausedTemplateRun: _ptr, adjustedEndTs: _ae, ...rest } = timer;
  return createTimerState({
    ...rest,
    id: typeof timer.id === 'string' && timer.id.trim() ? timer.id.trim() : crypto.randomUUID(),
    pausedMs: totalPausedMs,
    pauseHistory,
  });
}

export function resolveAdjustedTimerStart(timer) {
  const startTs = Number(timer?.startTs);
  if (!Number.isFinite(startTs) || startTs <= 0) return null;

  const pauseData = resolveTimerPauseData(timer);
  const latestCompletedPause = [...pauseData.pauseHistory].reverse().find(
    pause => isPositiveTimestamp(pause.endTs)
  );
  const resumeTs = latestCompletedPause ? Number(latestCompletedPause.endTs) : null;
  const adjustedStartTs = resumeTs ?? (startTs + pauseData.pausedMs);
  const adjustedStart = formatLocalDateAndClock(adjustedStartTs);
  const resume = resumeTs ? formatLocalDateAndClock(resumeTs) : null;
  const pauseStart = pauseData.pausedAt ? formatLocalDateAndClock(pauseData.pausedAt) : null;

  return {
    startTs,
    adjustedStartTs,
    date: adjustedStart.date,
    startTime: adjustedStart.startTime,
    resumeTs,
    resumeTime: resume?.startTime ?? null,
    pauseStartTs: pauseData.pausedAt,
    pauseStartTime: pauseStart?.startTime ?? null,
    hasPause: pauseData.pausedMs > 0 || pauseData.pauseHistory.length > 0,
  };
}

export function formatLocalDateAndClock(ts = Date.now()) {
  const safeTs = Number.isFinite(Number(ts)) ? Number(ts) : Date.now();
  const d = new Date(safeTs);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hour = String(d.getHours()).padStart(2, '0');
  const minute = String(d.getMinutes()).padStart(2, '0');
  return {
    date: `${year}-${month}-${day}`,
    startTime: `${hour}:${minute}`,
  };
}

export function formatDelayLabel(delaySecs = 0) {
  const secs = Math.max(0, Math.round(Number(delaySecs) || 0));
  if (secs <= 0) return 'Maintenant';
  if (secs < 60) return `${secs} s`;
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    if (remMins === 0 && rem === 0) return `${hrs} h`;
    if (rem === 0) return `${hrs} h ${String(remMins).padStart(2, '0')}`;
  }
  return rem === 0 ? `${mins} min` : `${mins} min ${rem} s`;
}

export function createDelayedStartFields({ nowTs = Date.now(), delaySecs = 0 } = {}) {
  const safeNow = Number.isFinite(Number(nowTs)) ? Number(nowTs) : Date.now();
  const clampedDelay = Math.max(0, Math.min(43200, Math.round(Number(delaySecs) || 0)));
  const startTs = safeNow - clampedDelay * 1000;
  const { date, startTime } = formatLocalDateAndClock(startTs);
  return {
    startTs,
    date,
    startTime,
    delaySecs: clampedDelay,
  };
}

export function shiftActiveTimerStart(timer, deltaSecs = 0, nowTs = Date.now()) {
  if (!timer || !Number.isFinite(Number(timer.startTs))) return null;
  const safeNow = Number.isFinite(Number(nowTs)) ? Number(nowTs) : Date.now();
  const shiftMs = Math.round(Number(deltaSecs) || 0) * 1000;
  if (shiftMs === 0) return createTimerState(timer);
  const pausedAt = Number(timer.pausedAt);
  const adjustedEndTs = Number(timer.adjustedEndTs);
  let effectiveEnd = safeNow;
  if (Number.isFinite(pausedAt) && pausedAt > 0) {
    effectiveEnd = Math.min(safeNow, pausedAt);
  } else if (Number.isFinite(adjustedEndTs) && adjustedEndTs > 0) {
    effectiveEnd = Math.min(safeNow, adjustedEndTs);
  }
  const pausedMs = Math.max(0, Number(timer.pausedMs) || 0);
  const maxStartTs = effectiveEnd - pausedMs;
  // deltaSecs < 0 moves start earlier (more elapsed); deltaSecs > 0 moves start later (capped at effectiveEnd - pausedMs)
  const nextStartTs = Math.min(maxStartTs, Number(timer.startTs) + shiftMs);
  const { date, startTime } = formatLocalDateAndClock(nextStartTs);
  return createTimerState({
    ...timer,
    startTs: nextStartTs,
    date,
    startTime,
  });
}

export function setActiveTimerStartTime(timer, hhmm, nowTs = Date.now()) {
  if (!timer || !Number.isFinite(Number(timer.startTs))) return null;
  const match = String(hhmm || '').trim().match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!match) return null;

  const safeNow = Number.isFinite(Number(nowTs)) ? Number(nowTs) : Date.now();
  const rawDate = String(timer.date || formatLocalDateAndClock(timer.startTs).date);
  const dateMatch = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dateMatch) return null;

  const [, yearText, monthText, dayText] = dateMatch;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const targetDate = new Date(year, month - 1, day, hours, minutes, 0, 0);
  if (
    targetDate.getFullYear() !== year
    || targetDate.getMonth() !== month - 1
    || targetDate.getDate() !== day
  ) {
    return null;
  }

  const pausedMs = Math.max(0, Number(timer.pausedMs) || 0);
  const pausedAt = Number(timer.pausedAt);
  const adjustedEndTs = Number(timer.adjustedEndTs);
  let effectiveEnd = safeNow;
  if (Number.isFinite(pausedAt) && pausedAt > 0) {
    effectiveEnd = Math.min(safeNow, pausedAt);
  } else if (Number.isFinite(adjustedEndTs) && adjustedEndTs > 0) {
    effectiveEnd = Math.min(safeNow, adjustedEndTs);
  }
  const maxStartTs = effectiveEnd - pausedMs;
  const nextStartTs = Math.min(targetDate.getTime(), maxStartTs);
  const { date, startTime } = formatLocalDateAndClock(nextStartTs);

  return createTimerState({
    ...timer,
    startTs: nextStartTs,
    date,
    startTime,
  });
}

function timestampFromLocalDateAndTime(dateValue, timeValue) {
  const dateMatch = String(dateValue || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const minutes = parseTime(timeValue);
  if (!dateMatch || minutes === null) return null;
  const [, yearText, monthText, dayText] = dateMatch;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const value = new Date(year, month - 1, day, Math.floor(minutes / 60), minutes % 60, 0, 0);
  if (value.getFullYear() !== year || value.getMonth() !== month - 1 || value.getDate() !== day) return null;
  return value.getTime();
}

/**
 * Finds the latest completed timer end chronologically, regardless of entry array order.
 * Older records without endTs are reconstructed from date/endDate + end clock, including midnight rollover.
 */
export function resolveLatestChronologicalTimerEnd(entries = [], nowTs = Date.now(), { sameDayOnly = false } = {}) {
  const safeNow = Number.isFinite(Number(nowTs)) ? Number(nowTs) : Date.now();
  const currentDate = formatLocalDateAndClock(safeNow).date;
  let latest = null;
  for (const entry of Array.isArray(entries) ? entries : []) {
    if (entry?.viaTimer !== true) continue;
    let endTs = Number(entry.endTs);
    if (!isPositiveTimestamp(endTs)) {
      let endDate = entry.endDate || entry.date;
      const startMinutes = parseTime(entry.start);
      const endMinutes = parseTime(entry.end);
      if (!entry.endDate && startMinutes !== null && endMinutes !== null && endMinutes < startMinutes) {
        const base = new Date(`${endDate}T12:00:00`);
        if (!Number.isNaN(base.getTime())) {
          base.setDate(base.getDate() + 1);
          endDate = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`;
        }
      }
      endTs = timestampFromLocalDateAndTime(endDate, entry.end);
    }
    if (!isPositiveTimestamp(endTs) || endTs > safeNow) continue;
    const clockInfo = formatLocalDateAndClock(endTs);
    if (sameDayOnly && clockInfo.date !== currentDate) continue;
    if (!latest || endTs > latest.endTs) {
      latest = { endTs, date: clockInfo.date, startTime: clockInfo.startTime, activity: String(entry.activity || ''), entryId: entry.id || null };
    }
  }
  return latest;
}
export function resolveAdjustedTimerEnd(timer, nowTs = Date.now(), explicitEndTs = null) {
  const safeNow = Number.isFinite(Number(nowTs)) ? Number(nowTs) : Date.now();
  if (!timer || !Number.isFinite(Number(timer.startTs))) {
    const clockInfo = formatLocalDateAndClock(safeNow);
    return {
      endTs: safeNow,
      endTime: clockInfo.startTime,
      endDate: clockInfo.date,
      activeMs: 0,
      durationMinutes: 0,
      durationSecs: 0,
      isAdjusted: false,
    };
  }
  const pauseData = resolveTimerPauseData(timer);
  const pausedMs = pauseData.pausedMs;
  const pausedAt = pauseData.pausedAt;
  const minEndTs = pauseData.pausedAt !== null ? pauseData.pausedAt : (Number(timer.startTs) + pausedMs);
  const hasExplicit = explicitEndTs !== null && explicitEndTs !== undefined && Number.isFinite(Number(explicitEndTs));
  const hasStored = Number.isFinite(Number(timer.adjustedEndTs)) && Number(timer.adjustedEndTs) > 0;
  const rawEndTs = hasExplicit
    ? Number(explicitEndTs)
    : (hasStored ? Number(timer.adjustedEndTs) : safeNow);
  const clampedEndTs = Math.max(minEndTs, Math.min(safeNow, rawEndTs));
  const effectiveActiveBound = pausedAt !== null
    ? Math.min(clampedEndTs, pausedAt)
    : clampedEndTs;
  const activeMs = Math.max(0, effectiveActiveBound - Number(timer.startTs) - pausedMs);
  const durationMinutes = Math.max(0, Math.floor(activeMs / 60000));
  const durationSecs = activeMs > 0 ? Math.max(1, Math.floor(activeMs / 1000)) : 0;
  const { date: endDate, startTime: endTime } = formatLocalDateAndClock(clampedEndTs);
  return {
    endTs: clampedEndTs,
    endTime,
    endDate,
    activeMs,
    durationMinutes,
    durationSecs,
    isAdjusted: hasExplicit || hasStored,
  };
}

export function shiftActiveTimerEnd(timer, deltaSecs = 0, nowTs = Date.now()) {
  if (!timer || !Number.isFinite(Number(timer.startTs))) return null;
  const safeNow = Number.isFinite(Number(nowTs)) ? Number(nowTs) : Date.now();
  if (deltaSecs === null) {
    const { adjustedEndTs: _removed, ...rest } = timer;
    return createTimerState(rest);
  }
  const shiftMs = Math.round(Number(deltaSecs) || 0) * 1000;
  const pauseData = resolveTimerPauseData(timer);
  const minEndTs = pauseData.pausedAt !== null
    ? pauseData.pausedAt
    : Number(timer.startTs) + pauseData.pausedMs;
  const baseEndTs = Number.isFinite(Number(timer.adjustedEndTs)) && Number(timer.adjustedEndTs) > 0
    ? Math.min(safeNow, Number(timer.adjustedEndTs))
    : safeNow;
  const nextEndTs = Math.max(minEndTs, Math.min(safeNow, baseEndTs + shiftMs));
  // If shifting forward back to within 5 seconds of live now, snap cleanly to live ("Maintenant")
  if (shiftMs > 0 && safeNow - nextEndTs < 5000) {
    const { adjustedEndTs: _removed, ...rest } = timer;
    return createTimerState(rest);
  }
  return createTimerState({
    ...timer,
    adjustedEndTs: nextEndTs,
  });
}

export function setActiveTimerEndTime(timer, hhmm, nowTs = Date.now()) {
  if (!timer || !Number.isFinite(Number(timer.startTs))) return null;
  const match = String(hhmm || '').trim().match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!match) return null;
  const safeNow = Number.isFinite(Number(nowTs)) ? Number(nowTs) : Date.now();
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  const refDateObj = new Date(safeNow);
  refDateObj.setHours(hours, mins, 0, 0);
  let targetTs = refDateObj.getTime();
  // If user enters a clock time earlier than startTs on a previous day rollover, leave bounded cleanly
  if (targetTs > safeNow) {
    targetTs = safeNow;
  }
  const pauseData = resolveTimerPauseData(timer);
  const minEndTs = pauseData.pausedAt !== null
    ? pauseData.pausedAt
    : Number(timer.startTs) + pauseData.pausedMs;
  if (targetTs < minEndTs) {
    targetTs = minEndTs;
  }
  if (Math.abs(safeNow - targetTs) < 1000) {
    const { adjustedEndTs: _removed, ...rest } = timer;
    return createTimerState(rest);
  }
  return createTimerState({
    ...timer,
    adjustedEndTs: targetTs,
  });
}

export function computePauseSummary(
  pauseHistory = [],
  { pausedMs = null, nowTs = null, pausedAt = null } = {}
) {
  const safeNow = nowTs !== null && nowTs !== undefined && Number.isFinite(Number(nowTs))
    ? Number(nowTs)
    : null;
  const pauseData = resolveTimerPauseData({ pauseHistory, pausedMs, pausedAt });
  const openPause = pauseData.pausedAt === null
    ? null
    : pauseData.pauseHistory.findLast(interval => !isPositiveTimestamp(interval.endTs));
  const ongoingPausedMs = openPause && safeNow !== null
    ? Math.max(0, safeNow - openPause.startTs)
    : 0;

  const intervals = pauseData.pauseHistory.map((item) => {
    const isOngoing = !isPositiveTimestamp(item.endTs);
    const effectiveEndTs = isOngoing
      ? (safeNow !== null ? Math.max(item.startTs, safeNow) : null)
      : Number(item.endTs);
    const durationMs = effectiveEndTs === null ? 0 : Math.max(0, effectiveEndTs - item.startTs);
    const startClock = formatLocalDateAndClock(item.startTs);
    const endClock = effectiveEndTs === null ? null : formatLocalDateAndClock(effectiveEndTs);
    return {
      startTs: item.startTs,
      endTs: effectiveEndTs,
      startDate: startClock.date,
      endDate: endClock?.date ?? null,
      startTime: startClock.startTime,
      endTime: isOngoing && safeNow === null ? '...' : (endClock?.startTime ?? '...'),
      isOngoing,
      durationMs,
      durationSecs: Math.floor(durationMs / 1000),
      durationMins: Math.floor(durationMs / 60000),
    };
  });

  const totalPausedMs = pauseData.pausedMs + ongoingPausedMs;
  const totalPausedSecs = Math.floor(totalPausedMs / 1000);
  const totalPausedMins = Math.floor(totalPausedMs / 60000);

  return {
    intervals,
    pauseCount: intervals.length || (totalPausedMs > 0 ? 1 : 0),
    totalPausedMs,
    totalPausedSecs,
    totalPausedMins,
  };
}

export function timerToEntry(timer, endTime = null, endDate = null, id = crypto.randomUUID(), endLocation = null, nowTs = Date.now()) {
  if (!timer) throw new Error('Aucun timer actif.');
  const safeNow = Number.isFinite(Number(nowTs)) ? Number(nowTs) : Date.now();
  const adjusted = resolveAdjustedTimerEnd(timer, safeNow);
  const finalEndTime = endTime || adjusted.endTime;
  const finalEndDate = endDate || adjusted.endDate;
  const effectiveNow = adjusted.isAdjusted ? adjusted.endTs : safeNow;
  const startLocation = normalizeLocation(timer.startLocation ?? timer.location);
  const normalizedEnd = normalizeLocation(endLocation);
  const content = cleanContent(timer.content);
  const startContent = cleanContent(timer.startContent);
  const endContent = cleanContent(timer.endContent);
  const resolvedTags = normalizeEntryTagRefs(timer.tags, { defaultPhase: TAG_PHASES.PENDANT });
  const resolvedMilestones = normalizeEntryMilestones(timer.milestones, { defaultPhase: MILESTONE_PHASES.PENDANT });
  const resolvedReferenceLinks = normalizeReferenceLinks(timer.referenceLinks);
  const activeMs = getTimerActiveMs(timer, effectiveNow);
  const mins = Math.max(0, Math.floor(activeMs / 60000));
  const durationSecs = activeMs > 0 ? Math.max(1, Math.floor(activeMs / 1000)) : 0;

  // Close any open pause if stopping from a paused timer state
  const closedHistory = finalizePauseHistory(timer, effectiveNow);
  const pauseSummary = computePauseSummary(closedHistory, {
    pausedMs: timer.pausedMs,
  });

  return {
    id,
    activity: timer.activity,
    categoryId: timer.categoryId ?? timer.cat ?? null,
    date: timer.date,
    start: timer.startTime,
    end: finalEndTime,
    startTs: Number(timer.startTs),
    endTs: adjusted.endTs,
    ...(finalEndDate ? { endDate: finalEndDate } : {}),
    mins,
    durationSecs,
    viaTimer: true,
    ...(typeof timer.timerGroupId === 'string' && timer.timerGroupId.trim() ? { timerGroupId: timer.timerGroupId.trim() } : {}),
    ...(closedHistory.length > 0 ? { pauseHistory: closedHistory } : {}),
    ...(pauseSummary.totalPausedMs > 0 ? { pausedMs: pauseSummary.totalPausedMs } : {}),
    ...(startLocation ? { startLocation } : {}),
    ...(normalizedEnd ? { endLocation: normalizedEnd } : {}),
    ...(content ? { content } : {}),
    ...(startContent ? { startContent } : {}),
    ...(endContent ? { endContent } : {}),
    ...(resolvedTags.length > 0 ? { tags: resolvedTags } : {}),
    ...(resolvedMilestones.length > 0 ? { milestones: resolvedMilestones } : {}),
    ...(resolvedReferenceLinks.length > 0 ? { referenceLinks: resolvedReferenceLinks } : {}),
  };
}

