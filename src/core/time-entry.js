import { durationBetween, parseTime } from './time.js';
import { isValidCoordinates, normalizeLocation } from './geo/geo-location.js';
import {
  ENTRY_KINDS,
  isAppObservationEntry,
  normalizeNavigationContext,
  normalizeProvenance,
} from './entry-provenance.js';
import { isValidEntryTagsField, normalizeEntryTagRefs } from './tags.js';
import { isValidEntryMilestonesField, normalizeEntryMilestones } from './milestones.js';
import {
  isValidReferenceLinksField,
  isValidReferencePhasesField,
  normalizeReferenceLinks,
  normalizeReferencePhases,
} from './reference-times.js';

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
  startTs,
  endTs,
  mins,
  durationSecs,
  viaTimer,
  timerGroupId,
  isAsync,
  parallelWith,
  parallelEntryId,
  parentTimerId,
  parentActivity,
  appUsage,
  entryKind,
  provenance,
  navigationContext,
  startLocation,
  endLocation,
  location,
  locations,
  pauseHistory,
  pausedMs,
  content,
  startContent,
  endContent,
  tags,
  milestones,
  isReference,
  referencePhases,
  referenceLinks,
  processId,
  processName,
  processRunId,
  processStepId,
  processStepIndex,
  updatedAt,
} = {}) {
  const duration = Number.isFinite(mins)
    ? Math.max(0, mins)
    : computeDurationWithEndDate(date, start, endDate, end);
  const hasDurationSecs = durationSecs !== undefined && durationSecs !== null && Number.isFinite(Number(durationSecs)) && Number(durationSecs) >= 0;
  const resolvedDurationSecs = hasDurationSecs ? Math.round(Number(durationSecs)) : null;
  const resolvedStartTs = Number.isFinite(Number(startTs)) && Number(startTs) > 0 ? Number(startTs) : null;
  const resolvedEndTs = Number.isFinite(Number(endTs)) && Number(endTs) > 0 ? Number(endTs) : null;
  const resolvedTimerGroupId = typeof timerGroupId === 'string' && timerGroupId.trim() ? timerGroupId.trim() : '';
  const resolvedStartLoc = normalizeLocation(startLocation ?? location);
  const resolvedEndLoc = normalizeLocation(endLocation);
  const resolvedLocations = Array.isArray(locations)
    ? locations.map(normalizeLocation).filter(Boolean)
    : [];
  const resolvedPauseHistory = Array.isArray(pauseHistory)
    ? pauseHistory.map(p => ({
        startTs: Number(p.startTs),
        ...(Number.isFinite(Number(p.endTs)) ? { endTs: Number(p.endTs) } : {}),
      })).filter(p => Number.isFinite(p.startTs))
    : [];
  const closedPauseSumMs = resolvedPauseHistory.reduce((sum, p) => {
    if (Number.isFinite(p.endTs) && p.endTs > p.startTs) {
      return sum + (p.endTs - p.startTs);
    }
    return sum;
  }, 0);
  const rawPausedMs = Number(pausedMs);
  const resolvedPausedMs = Number.isFinite(rawPausedMs) && rawPausedMs > 0
    ? Math.max(Math.round(rawPausedMs), Math.round(closedPauseSumMs))
    : (closedPauseSumMs > 0 ? Math.round(closedPauseSumMs) : 0);
  const resolvedContent = typeof content === 'string' ? content.trim() : '';
  const resolvedStartContent = typeof startContent === 'string' ? startContent.trim() : '';
  const resolvedEndContent = typeof endContent === 'string' ? endContent.trim() : '';
  const resolvedIsAsync = isAsync === true;
  const resolvedParallelWith = resolvedIsAsync && typeof parallelWith === 'string'
    ? parallelWith.trim()
    : '';
  const resolvedParallelEntryId = resolvedIsAsync && typeof parallelEntryId === 'string'
    ? parallelEntryId.trim()
    : '';
  const resolvedParentTimerId = resolvedIsAsync && typeof parentTimerId === 'string'
    ? parentTimerId.trim()
    : '';
  const resolvedParentActivity = resolvedIsAsync && typeof parentActivity === 'string'
    ? parentActivity.trim()
    : '';
  const isObservation = isAppObservationEntry({ appUsage, entryKind, provenance });
  const resolvedKind = entryKind === ENTRY_KINDS.APP_OBSERVATION || entryKind === ENTRY_KINDS.PRIMARY
    ? entryKind
    : (isObservation ? ENTRY_KINDS.APP_OBSERVATION : undefined);
  const resolvedProvenance = normalizeProvenance(provenance, {
    defaultKind: resolvedKind || undefined,
    defaultSource: appUsage === true ? 'app_usage' : (provenance?.source || undefined),
  });
  const resolvedNavContext = normalizeNavigationContext(navigationContext);
  const resolvedTags = normalizeEntryTagRefs(tags);
  const resolvedMilestones = normalizeEntryMilestones(milestones);
  const resolvedIsReference = isReference === true;
  const resolvedReferencePhases = resolvedIsReference ? normalizeReferencePhases(referencePhases) : [];
  const resolvedReferenceLinks = normalizeReferenceLinks(referenceLinks);
  const resolvedProcessId = typeof processId === 'string' && processId.trim() ? processId.trim() : '';
  const resolvedProcessName = typeof processName === 'string' && processName.trim() ? processName.trim() : '';
  const resolvedProcessRunId = typeof processRunId === 'string' && processRunId.trim() ? processRunId.trim() : '';
  const resolvedProcessStepId = typeof processStepId === 'string' && processStepId.trim() ? processStepId.trim() : '';
  const parsedProcessStepIndex = Number(processStepIndex);
  const resolvedProcessStepIndex = Number.isInteger(parsedProcessStepIndex) && parsedProcessStepIndex >= 0 ? parsedProcessStepIndex : null;

  return {
    id,
    activity: String(activity).trim(),
    categoryId: categoryId ?? null,
    date,
    start,
    end,
    ...(endDate ? { endDate } : {}),
    ...(resolvedStartTs !== null ? { startTs: resolvedStartTs } : {}),
    ...(resolvedEndTs !== null ? { endTs: resolvedEndTs } : {}),
    mins: duration,
    ...(resolvedDurationSecs !== null ? { durationSecs: resolvedDurationSecs } : {}),
    ...(typeof viaTimer === 'boolean' ? { viaTimer } : {}),
    ...(resolvedTimerGroupId ? { timerGroupId: resolvedTimerGroupId } : {}),
    ...(resolvedIsAsync ? { isAsync: true } : {}),
    ...(resolvedParallelWith ? { parallelWith: resolvedParallelWith } : {}),
    ...(resolvedParallelEntryId ? { parallelEntryId: resolvedParallelEntryId } : {}),
    ...(resolvedParentTimerId ? { parentTimerId: resolvedParentTimerId } : {}),
    ...(resolvedParentActivity ? { parentActivity: resolvedParentActivity } : {}),
    ...(appUsage === true ? { appUsage: true } : {}),
    ...(resolvedKind ? { entryKind: resolvedKind } : {}),
    ...(resolvedProvenance ? { provenance: resolvedProvenance } : {}),
    ...(resolvedNavContext ? { navigationContext: resolvedNavContext } : {}),
    ...(resolvedStartLoc ? { startLocation: resolvedStartLoc } : {}),
    ...(resolvedEndLoc ? { endLocation: resolvedEndLoc } : {}),
    ...(resolvedLocations.length > 0 ? { locations: resolvedLocations } : {}),
    ...(resolvedPauseHistory.length > 0 ? { pauseHistory: resolvedPauseHistory } : {}),
    ...(resolvedPausedMs > 0 ? { pausedMs: resolvedPausedMs } : {}),
    ...(resolvedContent ? { content: resolvedContent } : {}),
    ...(resolvedStartContent ? { startContent: resolvedStartContent } : {}),
    ...(resolvedEndContent ? { endContent: resolvedEndContent } : {}),
    ...(resolvedTags.length > 0 ? { tags: resolvedTags } : {}),
    ...(resolvedMilestones.length > 0 ? { milestones: resolvedMilestones } : {}),
    ...(resolvedIsReference ? { isReference: true } : {}),
    ...(resolvedReferencePhases.length > 0 ? { referencePhases: resolvedReferencePhases } : {}),
    ...(resolvedReferenceLinks.length > 0 ? { referenceLinks: resolvedReferenceLinks } : {}),
    ...(resolvedProcessId ? { processId: resolvedProcessId } : {}),
    ...(resolvedProcessName ? { processName: resolvedProcessName } : {}),
    ...(resolvedProcessRunId ? { processRunId: resolvedProcessRunId } : {}),
    ...(resolvedProcessStepId ? { processStepId: resolvedProcessStepId } : {}),
    ...(resolvedProcessStepIndex !== null ? { processStepIndex: resolvedProcessStepIndex } : {}),
    ...(Number.isFinite(Number(updatedAt)) && Number(updatedAt) > 0 ? { updatedAt: Number(updatedAt) } : {}),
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
    value.mins >= 0 &&
    (value.durationSecs === undefined || value.durationSecs === null || (Number.isFinite(Number(value.durationSecs)) && Number(value.durationSecs) >= 0)) &&
    (value.categoryId === null || typeof value.categoryId === 'string') &&
    (value.startTs === undefined || (Number.isFinite(Number(value.startTs)) && Number(value.startTs) > 0)) &&
    (value.endTs === undefined || (Number.isFinite(Number(value.endTs)) && Number(value.endTs) > 0)) &&
    (value.viaTimer === undefined || typeof value.viaTimer === 'boolean') &&
    (value.timerGroupId === undefined || value.timerGroupId === null || typeof value.timerGroupId === 'string') &&
    (value.isAsync === undefined || typeof value.isAsync === 'boolean') &&
    (value.parallelWith === undefined || value.parallelWith === null || typeof value.parallelWith === 'string') &&
    (value.parallelEntryId === undefined || value.parallelEntryId === null || typeof value.parallelEntryId === 'string') &&
    (value.parentTimerId === undefined || value.parentTimerId === null || typeof value.parentTimerId === 'string') &&
    (value.parentActivity === undefined || value.parentActivity === null || typeof value.parentActivity === 'string') &&
    (value.appUsage === undefined || typeof value.appUsage === 'boolean') &&
    (value.entryKind === undefined || value.entryKind === ENTRY_KINDS.PRIMARY || value.entryKind === ENTRY_KINDS.APP_OBSERVATION) &&
    (value.provenance === undefined || value.provenance === null || (typeof value.provenance === 'object' && !Array.isArray(value.provenance))) &&
    (value.navigationContext === undefined || value.navigationContext === null || Array.isArray(value.navigationContext)) &&
    (value.startLocation === undefined || value.startLocation === null || isValidCoordinates(value.startLocation)) &&
    (value.endLocation === undefined || value.endLocation === null || isValidCoordinates(value.endLocation)) &&
    (value.location === undefined || value.location === null || isValidCoordinates(value.location)) &&
    (value.locations === undefined || value.locations === null || (Array.isArray(value.locations) && value.locations.every(isValidCoordinates))) &&
    (value.pauseHistory === undefined || value.pauseHistory === null || (Array.isArray(value.pauseHistory) && value.pauseHistory.every(p => p && Number.isFinite(p.startTs)))) &&
    (value.pausedMs === undefined || value.pausedMs === null || (Number.isFinite(Number(value.pausedMs)) && Number(value.pausedMs) >= 0)) &&
    (value.content === undefined || value.content === null || typeof value.content === 'string') &&
    (value.startContent === undefined || value.startContent === null || typeof value.startContent === 'string') &&
    (value.endContent === undefined || value.endContent === null || typeof value.endContent === 'string') &&
    isValidEntryTagsField(value.tags) &&
    isValidEntryMilestonesField(value.milestones) &&
    (value.isReference === undefined || typeof value.isReference === 'boolean') &&
    isValidReferencePhasesField(value.referencePhases) &&
    isValidReferenceLinksField(value.referenceLinks) &&
    (value.processId === undefined || value.processId === null || typeof value.processId === 'string') &&
    (value.processName === undefined || value.processName === null || typeof value.processName === 'string') &&
    (value.processRunId === undefined || value.processRunId === null || typeof value.processRunId === 'string') &&
    (value.processStepId === undefined || value.processStepId === null || typeof value.processStepId === 'string') &&
    (value.processStepIndex === undefined || value.processStepIndex === null || (Number.isInteger(Number(value.processStepIndex)) && Number(value.processStepIndex) >= 0)),
  );
}
