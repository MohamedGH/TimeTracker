import { durationBetween, parseTime } from './time.js';
import { isValidCoordinates, normalizeLocation } from './geo/geo-location.js';

function computeDurationWithEndDate(date, start, endDate, end) {
  if (
    typeof date === 'string'
    && typeof endDate === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(date)
    && /^\d{4}-\d{2}-\d{2}$/.test(endDate)
    && endDate >= date
  ) {
    const startMins = parseTime(start);
    const endMins = parseTime(end);
    if (startMins !== null && endMins !== null) {
      const [sy, sm, sd] = date.split('-').map(Number);
      const [ey, em, ed] = endDate.split('-').map(Number);
      const startMs = Date.UTC(sy, sm - 1, sd, Math.floor(startMins / 60), startMins % 60);
      const endMs = Date.UTC(ey, em - 1, ed, Math.floor(endMins / 60), endMins % 60);
      if (endMs > startMs) {
        return Math.round((endMs - startMs) / 60000);
      }
      if (endDate === date) {
        return durationBetween(start, end);
      }
      return 0;
    }
  }
  return durationBetween(start, end);
}

/**
 * Canonical TimeEntry domain factory.
 * Categories are identified exclusively by categoryId, regardless of depth.
 * Supports optional `startLocation` and `endLocation` (and migrates legacy `location`
 * to `startLocation` when `startLocation` is absent).
 */
export function createTimeEntry({
  id,
  activity = '',
  categoryId = null,
  date,
  start,
  end,
  endDate,
  mins,
  viaTimer,
  isAsync,
  appUsage,
  startLocation,
  endLocation,
  location,
  content,
  startContent,
  endContent,
} = {}) {
  const duration = Number.isFinite(mins)
    ? Math.max(0, mins)
    : computeDurationWithEndDate(date, start, endDate, end);
  const resolvedStartLoc = normalizeLocation(startLocation ?? location);
  const resolvedEndLoc = normalizeLocation(endLocation);
  const resolvedContent = typeof content === 'string' ? content.trim() : '';
  const resolvedStartContent = typeof startContent === 'string' ? startContent.trim() : '';
  const resolvedEndContent = typeof endContent === 'string' ? endContent.trim() : '';

  return {
    id,
    activity: String(activity).trim(),
    categoryId: categoryId ?? null,
    date,
    start,
    end,
    ...(endDate ? { endDate } : {}),
    mins: duration,
    ...(typeof viaTimer === 'boolean' ? { viaTimer } : {}),
    ...(isAsync === true ? { isAsync: true } : {}),
    ...(appUsage === true ? { appUsage: true } : {}),
    ...(resolvedStartLoc ? { startLocation: resolvedStartLoc } : {}),
    ...(resolvedEndLoc ? { endLocation: resolvedEndLoc } : {}),
    ...(resolvedContent ? { content: resolvedContent } : {}),
    ...(resolvedStartContent ? { startContent: resolvedStartContent } : {}),
    ...(resolvedEndContent ? { endContent: resolvedEndContent } : {}),
  };
}

export function updateTimeEntry(entry, changes = {}) {
  const merged = { ...entry, ...changes };
  if ('startLocation' in changes && !changes.startLocation) {
    delete merged.location;
  }
  return createTimeEntry(merged);
}

export function isTimeEntry(value) {
  return Boolean(
    value &&
    typeof value.id === 'string' &&
    typeof value.activity === 'string' &&
    typeof value.date === 'string' &&
    typeof value.start === 'string' &&
    typeof value.end === 'string' &&
    Number.isFinite(value.mins) &&
    (value.categoryId === null || typeof value.categoryId === 'string') &&
    (value.viaTimer === undefined || typeof value.viaTimer === 'boolean') &&
    (value.isAsync === undefined || typeof value.isAsync === 'boolean') &&
    (value.appUsage === undefined || typeof value.appUsage === 'boolean') &&
    (value.startLocation === undefined || value.startLocation === null || isValidCoordinates(value.startLocation)) &&
    (value.endLocation === undefined || value.endLocation === null || isValidCoordinates(value.endLocation)) &&
    (value.location === undefined || value.location === null || isValidCoordinates(value.location)) &&
    (value.content === undefined || value.content === null || typeof value.content === 'string') &&
    (value.startContent === undefined || value.startContent === null || typeof value.startContent === 'string') &&
    (value.endContent === undefined || value.endContent === null || typeof value.endContent === 'string'),
  );
}
