/**
 * Timer domain logic. No DOM access.
 */

import { normalizeLocation } from './geo/geo-location.js';

function cleanContent(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function createTimerState(timer = null) {
  if (!timer) return null;
  const startLocation = normalizeLocation(timer.startLocation ?? timer.location);
  const content = cleanContent(timer.content);
  const startContent = cleanContent(timer.startContent);
  const endContent = cleanContent(timer.endContent);
  const pausedMs = Number.isFinite(Number(timer.pausedMs)) && Number(timer.pausedMs) > 0
    ? Math.round(Number(timer.pausedMs))
    : 0;
  const pausedAt = Number.isFinite(Number(timer.pausedAt)) && Number(timer.pausedAt) > 0
    ? Number(timer.pausedAt)
    : null;
  const pauseHistory = Array.isArray(timer.pauseHistory)
    ? timer.pauseHistory.map(p => ({
        startTs: Number(p.startTs),
        ...(Number.isFinite(Number(p.endTs)) ? { endTs: Number(p.endTs) } : {}),
      })).filter(p => Number.isFinite(p.startTs))
    : [];
  const id = typeof timer.id === 'string' && timer.id.trim() ? timer.id.trim() : null;
  const pausedTemplateRun = timer.pausedTemplateRun && typeof timer.pausedTemplateRun === 'object'
    ? timer.pausedTemplateRun
    : null;
  const {
    location: _legacyLoc,
    content: _c,
    startContent: _sc,
    endContent: _ec,
    pausedMs: _pm,
    pausedAt: _pa,
    pausedTemplateRun: _ptr,
    pauseHistory: _ph,
    id: _id,
    ...rest
  } = timer;
  return {
    ...rest,
    ...(id ? { id } : {}),
    categoryId: timer.categoryId ?? timer.cat ?? null,
    ...(pausedMs > 0 ? { pausedMs } : {}),
    ...(pausedAt ? { pausedAt } : {}),
    ...(pauseHistory.length > 0 ? { pauseHistory } : {}),
    ...(pausedTemplateRun ? { pausedTemplateRun } : {}),
    ...(startLocation ? { startLocation } : {}),
    ...(content ? { content } : {}),
    ...(startContent ? { startContent } : {}),
    ...(endContent ? { endContent } : {}),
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
  pauseHistory = [],
  startLocation = null,
  location = null,
  content = '',
  startContent = '',
  endContent = '',
}) {
  const resolvedCategoryId = categoryId ?? cat;
  if (!activity || !resolvedCategoryId || !Number.isFinite(startTs) || !startTime || !date) {
    throw new Error('Timer invalide.');
  }
  const normalizedStart = normalizeLocation(startLocation ?? location);
  const cleanPermanentContent = cleanContent(content);
  const cleanStartContent = cleanContent(startContent);
  const cleanEndContent = cleanContent(endContent);
  const safePausedMs = Number.isFinite(Number(pausedMs)) && Number(pausedMs) > 0
    ? Math.round(Number(pausedMs))
    : 0;
  const safePausedAt = Number.isFinite(Number(pausedAt)) && Number(pausedAt) > 0
    ? Number(pausedAt)
    : null;
  const resolvedPauseHistory = Array.isArray(pauseHistory)
    ? pauseHistory.map(p => ({
        startTs: Number(p.startTs),
        ...(Number.isFinite(Number(p.endTs)) ? { endTs: Number(p.endTs) } : {}),
      })).filter(p => Number.isFinite(p.startTs))
    : [];
  const resolvedId = typeof id === 'string' && id.trim() ? id.trim() : crypto.randomUUID();
  return {
    id: resolvedId,
    activity,
    categoryId: resolvedCategoryId,
    cat: resolvedCategoryId,
    startTs,
    startTime,
    date,
    ...(safePausedMs > 0 ? { pausedMs: safePausedMs } : {}),
    ...(safePausedAt ? { pausedAt: safePausedAt } : {}),
    ...(resolvedPauseHistory.length > 0 ? { pauseHistory: resolvedPauseHistory } : {}),
    ...(normalizedStart ? { startLocation: normalizedStart } : {}),
    ...(cleanPermanentContent ? { content: cleanPermanentContent } : {}),
    ...(cleanStartContent ? { startContent: cleanStartContent } : {}),
    ...(cleanEndContent ? { endContent: cleanEndContent } : {}),
  };
}

export function getTimerActiveMs(timer, now = Date.now()) {
  if (!timer || !Number.isFinite(Number(timer.startTs))) return 0;
  const safeNow = Number.isFinite(Number(now)) ? Number(now) : Date.now();
  const pausedAt = Number(timer.pausedAt);
  const effectiveEnd = Number.isFinite(pausedAt) && pausedAt > 0
    ? Math.min(safeNow, pausedAt)
    : safeNow;
  const pausedMs = Math.max(0, Number(timer.pausedMs) || 0);
  return Math.max(0, effectiveEnd - Number(timer.startTs) - pausedMs);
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
  const alreadyPausedAt = Number(timer.pausedAt);
  const pausedAt = Number.isFinite(alreadyPausedAt) && alreadyPausedAt > 0
    ? alreadyPausedAt
    : safeNow;

  const existingHistory = Array.isArray(timer.pauseHistory) ? timer.pauseHistory : [];
  const hasOpenPause = existingHistory.length > 0 && !existingHistory[existingHistory.length - 1].endTs;
  const pauseHistory = hasOpenPause
    ? existingHistory
    : [...existingHistory, { startTs: pausedAt }];

  return createTimerState({
    ...timer,
    id: typeof timer.id === 'string' && timer.id.trim() ? timer.id.trim() : crypto.randomUUID(),
    pausedAt,
    pauseHistory,
  });
}

export function resumeTimerState(timer, nowTs = Date.now()) {
  if (!timer || !Number.isFinite(Number(timer.startTs))) return null;
  const safeNow = Number.isFinite(Number(nowTs)) ? Number(nowTs) : Date.now();
  const pausedAt = Number(timer.pausedAt);
  const extraPausedMs = Number.isFinite(pausedAt) && pausedAt > 0
    ? Math.max(0, safeNow - pausedAt)
    : 0;
  const totalPausedMs = Math.max(0, Number(timer.pausedMs) || 0) + extraPausedMs;

  const existingHistory = Array.isArray(timer.pauseHistory) ? timer.pauseHistory : [];
  const pauseHistory = existingHistory.map((p, idx) => {
    if (idx === existingHistory.length - 1 && !p.endTs) {
      return { ...p, endTs: safeNow };
    }
    return p;
  });

  const { pausedAt: _pa, pausedTemplateRun: _ptr, ...rest } = timer;
  return createTimerState({
    ...rest,
    id: typeof timer.id === 'string' && timer.id.trim() ? timer.id.trim() : crypto.randomUUID(),
    ...(totalPausedMs > 0 ? { pausedMs: totalPausedMs } : { pausedMs: 0 }),
    ...(pauseHistory.length > 0 ? { pauseHistory } : {}),
  });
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
  const effectiveEnd = Number.isFinite(pausedAt) && pausedAt > 0
    ? Math.min(safeNow, pausedAt)
    : safeNow;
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

export function timerToEntry(timer, endTime, endDate, id = crypto.randomUUID(), endLocation = null, nowTs = Date.now()) {
  if (!timer) throw new Error('Aucun timer actif.');
  const startLocation = normalizeLocation(timer.startLocation ?? timer.location);
  const normalizedEnd = normalizeLocation(endLocation);
  const content = cleanContent(timer.content);
  const startContent = cleanContent(timer.startContent);
  const endContent = cleanContent(timer.endContent);
  const activeMs = getTimerActiveMs(timer, nowTs);
  const mins = Math.max(0, Math.floor(activeMs / 60000));
  const durationSecs = activeMs > 0 ? Math.max(1, Math.floor(activeMs / 1000)) : 0;
  return {
    id,
    activity: timer.activity,
    categoryId: timer.categoryId ?? timer.cat ?? null,
    date: timer.date,
    start: timer.startTime,
    end: endTime,
    ...(endDate ? { endDate } : {}),
    mins,
    durationSecs,
    viaTimer: true,
    ...(startLocation ? { startLocation } : {}),
    ...(normalizedEnd ? { endLocation: normalizedEnd } : {}),
    ...(content ? { content } : {}),
    ...(startContent ? { startContent } : {}),
    ...(endContent ? { endContent } : {}),
  };
}

