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
  const { location: _legacyLoc, content: _c, startContent: _sc, endContent: _ec, ...rest } = timer;
  return {
    ...rest,
    categoryId: timer.categoryId ?? timer.cat ?? null,
    ...(startLocation ? { startLocation } : {}),
    ...(content ? { content } : {}),
    ...(startContent ? { startContent } : {}),
    ...(endContent ? { endContent } : {}),
  };
}

export function createActiveTimer({
  activity,
  categoryId,
  cat = categoryId,
  startTs = Date.now(),
  startTime,
  date,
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
  return {
    activity,
    categoryId: resolvedCategoryId,
    cat: resolvedCategoryId,
    startTs,
    startTime,
    date,
    ...(normalizedStart ? { startLocation: normalizedStart } : {}),
    ...(cleanPermanentContent ? { content: cleanPermanentContent } : {}),
    ...(cleanStartContent ? { startContent: cleanStartContent } : {}),
    ...(cleanEndContent ? { endContent: cleanEndContent } : {}),
  };
}

export function elapsedMinutes(timer, now = Date.now()) {
  if (!timer) return 0;
  return Math.max(0, Math.floor((now - timer.startTs) / 60000));
}

export function elapsedSeconds(timer, now = Date.now()) {
  if (!timer) return 0;
  return Math.max(0, Math.floor((now - timer.startTs) / 1000));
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
  // deltaSecs < 0 moves start earlier (more elapsed); deltaSecs > 0 moves start later (capped at nowTs)
  const nextStartTs = Math.min(safeNow, Number(timer.startTs) + shiftMs);
  const { date, startTime } = formatLocalDateAndClock(nextStartTs);
  return createTimerState({
    ...timer,
    startTs: nextStartTs,
    date,
    startTime,
  });
}

export function timerToEntry(timer, endTime, endDate, id = crypto.randomUUID(), endLocation = null) {
  if (!timer) throw new Error('Aucun timer actif.');
  const startLocation = normalizeLocation(timer.startLocation ?? timer.location);
  const normalizedEnd = normalizeLocation(endLocation);
  const content = cleanContent(timer.content);
  const startContent = cleanContent(timer.startContent);
  const endContent = cleanContent(timer.endContent);
  return {
    id,
    activity: timer.activity,
    categoryId: timer.categoryId ?? timer.cat ?? null,
    date: timer.date,
    start: timer.startTime,
    end: endTime,
    ...(endDate ? { endDate } : {}),
    mins: elapsedMinutes(timer),
    viaTimer: true,
    ...(startLocation ? { startLocation } : {}),
    ...(normalizedEnd ? { endLocation: normalizedEnd } : {}),
    ...(content ? { content } : {}),
    ...(startContent ? { startContent } : {}),
    ...(endContent ? { endContent } : {}),
  };
}

