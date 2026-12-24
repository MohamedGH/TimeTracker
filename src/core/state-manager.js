/**
 * State Manager — Functional, reactive state container for TimeTracker.
 * Uses pure reducer logic for deterministic state updates and reactive subscriptions.
 */

import { DEFAULT_CATEGORIES } from './model.js';
import { createTimeEntry } from './time-entry.js';
import {
  createActiveTimer,
  createTimerState,
  elapsedMinutes,
  getTimerActiveMs,
  pauseTimerState,
  resumeTimerState,
  shiftActiveTimerStart,
  computePauseSummary,
  finalizePauseHistory,
  formatLocalDateAndClock,
  resolveAdjustedTimerEnd,
} from './timer.js';
import { today } from './time.js';
import { createDefaultQuickTilesConfig } from './mobile/quick-tiles.js';
import { normalizeLocation, stripEntryGeoLocations } from './geo/geo-location.js';
import { mergeCategoriesState } from '../state/category-actions.js';
import {
  mergeActivitiesState,
  findSavedActivityMatch,
  deleteSavedActivityState,
} from '../state/activity-actions.js';
import { splitTimeEntryState } from '../state/entry-actions.js';
import {
  startAsyncTimerInList,
  stopAsyncTimerInList,
  discardAsyncTimerInList,
  demoteActiveTimerToAsync,
  promoteAsyncTimerToActive,
  updateAsyncTimerTargetInList,
} from '../state/async-timer-actions.js';
import {
  DEFAULT_APP_USAGE_CONFIG,
  normalizeAppUsageConfig,
  normalizeAppUsageSession,
  flushAppUsageSessionToEntry,
  startAppUsageSession,
} from '../state/app-usage-actions.js';
import {
  createHistoryManager,
  applyUndoableSnapshot,
} from './history-manager.js';
import {
  saveActivityTemplate,
  deleteActivityTemplate,
  recordTemplateUse,
  startTemplateRun,
  advanceTemplateRun,
  pauseTemplateRunAfterManualStop,
  resumeReadyTemplateRun,
  skipReadyTemplateStep,
  skipUpcomingTemplateStep,
  reorderTemplateRunSteps,
  swapCurrentTemplateStep,
  reassignCategoryInTemplates,
  reassignActivityInTemplates,
  buildEntriesFromTemplate,
} from '../state/template-actions.js';
import {
  TRASH_ITEM_KINDS,
  createTrashRecord,
  pushTrashRecord,
  removeTrashRecord,
  restoreTrashRecord,
} from './trash-manager.js';
import {
  DEFAULT_UI_STATE,
  normalizeUiState,
  mergeUiState,
} from './ui-state.js';
import {
  TAG_PHASES,
  deleteTagFromList,
  normalizeEntryTagRefs,
  normalizeTagsList,
  upsertTagInList,
} from './tags.js';
import {
  MILESTONE_PHASES,
  deleteMilestoneFromList,
  normalizeEntryMilestones,
  normalizeMilestonesList,
  upsertMilestoneInList,
} from './milestones.js';
import {
  normalizeReferenceLinks,
  normalizeReferencePhases,
} from './reference-times.js';

export const ACTION_TYPES = Object.freeze({
  SET_TAB: 'SET_TAB',
  SET_PERIOD: 'SET_PERIOD',
  SET_SHORTCUT_CATEGORY_FILTER: 'SET_SHORTCUT_CATEGORY_FILTER',
  SET_UI_STATE: 'SET_UI_STATE',
  SET_DEVICE_TYPE: 'SET_DEVICE_TYPE',
  SET_MODAL: 'SET_MODAL',
  CLOSE_MODAL: 'CLOSE_MODAL',
  SET_EDITING_ENTRY: 'SET_EDITING_ENTRY',
  START_TIMER: 'START_TIMER',
  STOP_TIMER: 'STOP_TIMER',
  CANCEL_TIMER: 'CANCEL_TIMER',
  PAUSE_ACTIVE_TIMER: 'PAUSE_ACTIVE_TIMER',
  RESUME_PAUSED_TIMER: 'RESUME_PAUSED_TIMER',
  STOP_PAUSED_TIMER: 'STOP_PAUSED_TIMER',
  DISCARD_PAUSED_TIMER: 'DISCARD_PAUSED_TIMER',
  SHIFT_ACTIVE_TIMER_START: 'SHIFT_ACTIVE_TIMER_START',
  START_ASYNC_TIMER: 'START_ASYNC_TIMER',
  STOP_ASYNC_TIMER: 'STOP_ASYNC_TIMER',
  DISCARD_ASYNC_TIMER: 'DISCARD_ASYNC_TIMER',
  DEMOTE_ACTIVE_TIMER_TO_ASYNC: 'DEMOTE_ACTIVE_TIMER_TO_ASYNC',
  PROMOTE_ASYNC_TIMER_TO_ACTIVE: 'PROMOTE_ASYNC_TIMER_TO_ACTIVE',
  UPDATE_ASYNC_TIMER_TARGET: 'UPDATE_ASYNC_TIMER_TARGET',
  SET_GEO_TRACKING: 'SET_GEO_TRACKING',
  SET_APP_USAGE_CONFIG: 'SET_APP_USAGE_CONFIG',
  SET_APP_USAGE_SESSION: 'SET_APP_USAGE_SESSION',
  COMMIT_APP_USAGE_ENTRY: 'COMMIT_APP_USAGE_ENTRY',
  SET_ACTIVE_TIMER_LOCATION: 'SET_ACTIVE_TIMER_LOCATION',
  PATCH_ENTRY_LOCATION: 'PATCH_ENTRY_LOCATION',
  CLEAR_ALL_GEO_LOCATIONS: 'CLEAR_ALL_GEO_LOCATIONS',
  SET_QUICK_TILES_CONFIG: 'SET_QUICK_TILES_CONFIG',
  RECONCILE_NATIVE_TIMER: 'RECONCILE_NATIVE_TIMER',
  UPSERT_ENTRY: 'UPSERT_ENTRY',
  SPLIT_ENTRY: 'SPLIT_ENTRY',
  DELETE_ENTRY: 'DELETE_ENTRY',
  ADD_ACTIVITY: 'ADD_ACTIVITY',
  DELETE_ACTIVITY: 'DELETE_ACTIVITY',
  RECORD_ACTIVITY_USE: 'RECORD_ACTIVITY_USE',
  SET_CATEGORIES: 'SET_CATEGORIES',
  MERGE_CATEGORIES: 'MERGE_CATEGORIES',
  MERGE_ACTIVITIES: 'MERGE_ACTIVITIES',
  SAVE_TAG: 'SAVE_TAG',
  DELETE_TAG: 'DELETE_TAG',
  UPDATE_ENTRY_TAGS: 'UPDATE_ENTRY_TAGS',
  UPDATE_ACTIVE_TIMER_TAGS: 'UPDATE_ACTIVE_TIMER_TAGS',
  UPDATE_PAUSED_TIMER_TAGS: 'UPDATE_PAUSED_TIMER_TAGS',
  UPDATE_ASYNC_TIMER_TAGS: 'UPDATE_ASYNC_TIMER_TAGS',
  SAVE_MILESTONE: 'SAVE_MILESTONE',
  DELETE_MILESTONE: 'DELETE_MILESTONE',
  UPDATE_ENTRY_MILESTONES: 'UPDATE_ENTRY_MILESTONES',
  UPDATE_ACTIVE_TIMER_MILESTONES: 'UPDATE_ACTIVE_TIMER_MILESTONES',
  UPDATE_PAUSED_TIMER_MILESTONES: 'UPDATE_PAUSED_TIMER_MILESTONES',
  UPDATE_ASYNC_TIMER_MILESTONES: 'UPDATE_ASYNC_TIMER_MILESTONES',
  UPDATE_ENTRY_REFERENCE: 'UPDATE_ENTRY_REFERENCE',
  UPDATE_ACTIVE_TIMER_REFERENCE_LINKS: 'UPDATE_ACTIVE_TIMER_REFERENCE_LINKS',
  UPDATE_PAUSED_TIMER_REFERENCE_LINKS: 'UPDATE_PAUSED_TIMER_REFERENCE_LINKS',
  UPDATE_ASYNC_TIMER_REFERENCE_LINKS: 'UPDATE_ASYNC_TIMER_REFERENCE_LINKS',
  SAVE_TEMPLATE: 'SAVE_TEMPLATE',
  DELETE_TEMPLATE: 'DELETE_TEMPLATE',
  START_TEMPLATE_RUN: 'START_TEMPLATE_RUN',
  ADVANCE_TEMPLATE_RUN: 'ADVANCE_TEMPLATE_RUN',
  PAUSE_TEMPLATE_RUN: 'PAUSE_TEMPLATE_RUN',
  RESUME_TEMPLATE_RUN: 'RESUME_TEMPLATE_RUN',
  SKIP_READY_TEMPLATE_STEP: 'SKIP_READY_TEMPLATE_STEP',
  SKIP_UPCOMING_TEMPLATE_STEP: 'SKIP_UPCOMING_TEMPLATE_STEP',
  REORDER_TEMPLATE_RUN_STEPS: 'REORDER_TEMPLATE_RUN_STEPS',
  SWAP_CURRENT_TEMPLATE_STEP: 'SWAP_CURRENT_TEMPLATE_STEP',
  STOP_TEMPLATE_RUN: 'STOP_TEMPLATE_RUN',
  LOG_TEMPLATE_ENTRIES: 'LOG_TEMPLATE_ENTRIES',
  SET_ERROR: 'SET_ERROR',
  CLEAR_ERROR: 'CLEAR_ERROR',
  SET_NOTICE: 'SET_NOTICE',
  CLEAR_NOTICE: 'CLEAR_NOTICE',
  PUSH_TRASH_RECORD: 'PUSH_TRASH_RECORD',
  RESTORE_DELETED_ITEM: 'RESTORE_DELETED_ITEM',
  RESTORE_LAST_DELETED: 'RESTORE_LAST_DELETED',
  PURGE_TRASH_ITEM: 'PURGE_TRASH_ITEM',
  EMPTY_TRASH: 'EMPTY_TRASH',
  RESTORE_DATA: 'RESTORE_DATA',
  CLEAR_ALL: 'CLEAR_ALL',
  SET_AUTH_USER: 'SET_AUTH_USER',
  CLEAR_AUTH_USER: 'CLEAR_AUTH_USER',
  UNDO: 'UNDO',
  REDO: 'REDO',
});

/**
 * Pure reducer function for all application state transitions.
 * Pure function: (state, action) -> nextState
 */
export function appReducer(state, action) {
  switch (action.type) {
    case ACTION_TYPES.SET_TAB:
      return {
        ...state,
        tab: action.payload,
        uiState: mergeUiState(state.uiState, { tab: action.payload }),
        modal: null,
        editingEntryId: null,
        error: null,
      };

    case ACTION_TYPES.SET_PERIOD:
      return {
        ...state,
        period: action.payload,
        uiState: mergeUiState(state.uiState, { period: action.payload }),
      };

    case ACTION_TYPES.SET_SHORTCUT_CATEGORY_FILTER: {
      const nextFilter = action.payload || 'all';
      return {
        ...state,
        shortcutCategoryFilter: nextFilter,
        uiState: mergeUiState(state.uiState, { shortcutCategoryFilter: nextFilter }),
      };
    }

    case ACTION_TYPES.SET_UI_STATE: {
      const nextUiState = mergeUiState(state.uiState, action.payload);
      return {
        ...state,
        tab: nextUiState.tab,
        period: nextUiState.period,
        customStart: nextUiState.customStart,
        customEnd: nextUiState.customEnd,
        shortcutCategoryFilter: nextUiState.shortcutCategoryFilter,
        uiState: nextUiState,
      };
    }

    case ACTION_TYPES.SET_DEVICE_TYPE:
      return {
        ...state,
        deviceType: action.payload || 'desktop',
      };

    case ACTION_TYPES.SET_MODAL:
      return {
        ...state,
        modal: action.payload,
        error: null,
      };

    case ACTION_TYPES.CLOSE_MODAL:
      return {
        ...state,
        modal: null,
        error: null,
      };

    case ACTION_TYPES.SET_EDITING_ENTRY:
      return {
        ...state,
        editingEntryId: action.payload,
      };

    case ACTION_TYPES.START_TIMER: {
      const {
        activity,
        categoryId,
        date,
        startTime,
        startTs = Date.now(),
        updatedAt,
        startLocation = null,
        location = null,
        content,
        startContent,
        endContent,
        tags = [],
        milestones = [],
        referenceLinks = [],
        pauseCurrent = false,
        stopCurrent = false,
        confirmedAbandon = false,
        end = null,
        endLocation = null,
        previousEntryId = null,
      } = action.payload || {};

      if (!String(activity || '').trim() || !categoryId) {
        return {
          ...state,
          error: !categoryId
            ? 'Catégorie requise pour démarrer ce chronomètre.'
            : 'Nom d’activité requis pour démarrer ce chronomètre.',
        };
      }

      if (state.activeTimer && !pauseCurrent && !stopCurrent && !confirmedAbandon) {
        return {
          ...state,
          error: 'Un chronomètre est déjà actif. Mettez-le en pause ou arrêtez-le avant d’en démarrer un autre.',
        };
      }

      const savedMatch = findSavedActivityMatch(state.activities, { label: activity, categoryId });
      const resolvedContent = typeof content === 'string'
        ? content
        : (savedMatch?.content || '');
      const resolvedStartContent = typeof startContent === 'string'
        ? startContent
        : (savedMatch?.startContent || '');
      const resolvedEndContent = typeof endContent === 'string'
        ? endContent
        : (savedMatch?.endContent || '');
      const inheritedTimerGroupId = pauseCurrent && state.activeTimer
        ? (state.activeTimer.timerGroupId || state.activeTimer.id || null)
        : (state.pausedTimers?.[0]?.timerGroupId || state.pausedTimers?.[0]?.id || null);
      const timer = createActiveTimer({
        id: action.payload?.id ?? null,
        activity,
        categoryId,
        date: date || today(),
        startTime: startTime || formatCurrentClock(),
        startTs,
        timerGroupId: inheritedTimerGroupId,
        startLocation: startLocation ?? location,
        content: resolvedContent,
        startContent: resolvedStartContent,
        endContent: resolvedEndContent,
        tags: normalizeEntryTagRefs(tags, { defaultPhase: TAG_PHASES.AVANT }),
        milestones: normalizeEntryMilestones(milestones, { defaultPhase: MILESTONE_PHASES.AVANT }),
        referenceLinks: normalizeReferenceLinks(referenceLinks),
      });

      let nextEntries = state.entries;
      let nextActivities = state.activities;
      let nextPausedTimers = Array.isArray(state.pausedTimers) ? state.pausedTimers : [];
      let nextTemplateRun = state.activeTemplateRun;

      if (state.activeTimer && stopCurrent) {
        const prevTimer = state.activeTimer;
        const stopTs = Number.isFinite(Number(startTs)) ? Number(startTs) : Date.now();
        const prevEndInfo = resolveAdjustedTimerEnd(prevTimer, stopTs);
        const prevActiveMs = getTimerActiveMs(prevTimer, prevEndInfo.endTs);
        const prevMins = Math.max(0, Math.floor(prevActiveMs / 60000));
        const prevDurationSecs = prevActiveMs > 0 ? Math.max(1, Math.floor(prevActiveMs / 1000)) : 0;
        const prevEnd = end || prevEndInfo.endTime;
        const prevEndDate = prevEndInfo.endDate;
        const recordedEntry = createTimeEntry({
          id: previousEntryId || crypto.randomUUID(),
          activity: prevTimer.activity,
          categoryId: prevTimer.categoryId ?? prevTimer.cat ?? null,
          date: prevTimer.date,
          start: prevTimer.startTime,
          end: prevEnd,
          endDate: prevEndDate,
          startTs: Number(prevTimer.startTs),
          endTs: prevEndInfo.endTs,
          mins: prevMins,
          durationSecs: prevDurationSecs,
          viaTimer: true,
          timerGroupId: prevTimer.timerGroupId || null,
          startLocation: prevTimer.startLocation ?? prevTimer.location ?? null,
          endLocation: endLocation ?? null,
          content: prevTimer.content ?? '',
          startContent: prevTimer.startContent ?? '',
          endContent: prevTimer.endContent ?? '',
          tags: normalizeEntryTagRefs(prevTimer.tags, { defaultPhase: TAG_PHASES.PENDANT }),
          milestones: normalizeEntryMilestones(prevTimer.milestones, { defaultPhase: MILESTONE_PHASES.PENDANT }),
          referenceLinks: normalizeReferenceLinks(prevTimer.referenceLinks),
          processId: prevTimer.processId ?? state.activeTemplateRun?.processId,
          processName: prevTimer.processName ?? state.activeTemplateRun?.processName,
          processRunId: prevTimer.processRunId ?? state.activeTemplateRun?.processRunId,
          processStepId: prevTimer.processStepId ?? state.activeTemplateRun?.steps?.[state.activeTemplateRun?.currentIndex]?.id,
          processStepIndex: prevTimer.processStepIndex ?? state.activeTemplateRun?.currentIndex,
        });
        nextEntries = [recordedEntry, ...state.entries];
        nextActivities = updateActivityUsage(
          state.activities,
          prevTimer.activity,
          prevTimer.categoryId,
          prevMins
        );
        if (state.activeTemplateRun?.stepState === 'running') {
          nextTemplateRun = null;
        }
      } else if (pauseCurrent && state.activeTimer) {
        const pausedItem = createPausedSnapshot(state.activeTimer, state.activeTemplateRun, startTs);
        if (pausedItem) {
          nextPausedTimers = [pausedItem, ...nextPausedTimers];
        }
        if (state.activeTemplateRun?.stepState === 'running') {
          nextTemplateRun = null;
        }
      } else if (confirmedAbandon && state.activeTimer) {
        if (state.activeTemplateRun?.stepState === 'running') {
          nextTemplateRun = null;
        }
      }

      return {
        ...state,
        activeTimer: timer,
        entries: nextEntries,
        activities: nextActivities,
        pausedTimers: nextPausedTimers,
        activeTemplateRun: nextTemplateRun,
        timerUpdatedAt: Number.isFinite(Number(updatedAt)) ? Number(updatedAt) : startTs,
        error: null,
      };
    }

    case ACTION_TYPES.STOP_TIMER: {
      if (!state.activeTimer) return state;
      const t = state.activeTimer;
      const nowTs = Number.isFinite(Number(action.payload?.nowTs)) ? Number(action.payload.nowTs) : Date.now();
      const resolvedEnd = resolveAdjustedTimerEnd(t, nowTs);
      const end = action.payload?.end || action.payload?.endTime || resolvedEnd.endTime;
      const endDate = action.payload?.endDate || resolvedEnd.endDate;
      const effectiveEndTs = resolvedEnd.endTs;
      const activeMs = getTimerActiveMs(t, effectiveEndTs);
      const durationMinutes = Math.max(0, Math.floor(activeMs / 60000));
      const durationSecs = activeMs > 0 ? Math.max(1, Math.floor(activeMs / 1000)) : 0;
      const closedPauseHistory = finalizePauseHistory(t, effectiveEndTs);
      const pauseSummary = computePauseSummary(closedPauseHistory, { pausedMs: t.pausedMs });
      const entry = createTimeEntry({
        id: action.payload?.entryId || crypto.randomUUID(),
        activity: t.activity,
        categoryId: t.categoryId ?? t.cat ?? null,
        date: t.date,
        start: t.startTime,
        end,
        endDate,
        startTs: Number(t.startTs),
        endTs: effectiveEndTs,
        mins: durationMinutes,
        durationSecs,
        viaTimer: true,
        timerGroupId: t.timerGroupId || null,
        ...(closedPauseHistory.length > 0 ? { pauseHistory: closedPauseHistory } : {}),
        ...(pauseSummary.totalPausedMs > 0 ? { pausedMs: pauseSummary.totalPausedMs } : {}),
        startLocation: t.startLocation ?? t.location ?? null,
        endLocation: action.payload?.endLocation ?? action.payload?.location ?? null,
        content: action.payload?.content ?? t.content ?? '',
        startContent: action.payload?.startContent ?? t.startContent ?? '',
        endContent: action.payload?.endContent ?? t.endContent ?? '',
        tags: normalizeEntryTagRefs(action.payload?.tags ?? t.tags, { defaultPhase: TAG_PHASES.PENDANT }),
        milestones: normalizeEntryMilestones(action.payload?.milestones ?? t.milestones, { defaultPhase: MILESTONE_PHASES.PENDANT }),
        referenceLinks: normalizeReferenceLinks(action.payload?.referenceLinks ?? t.referenceLinks),
        processId: t.processId ?? state.activeTemplateRun?.processId,
        processName: t.processName ?? state.activeTemplateRun?.processName,
        processRunId: t.processRunId ?? state.activeTemplateRun?.processRunId,
        processStepId: t.processStepId ?? state.activeTemplateRun?.steps?.[state.activeTemplateRun?.currentIndex]?.id,
        processStepIndex: t.processStepIndex ?? state.activeTemplateRun?.currentIndex,
      });

      const nextActivities = updateActivityUsage(
        state.activities,
        t.activity,
        t.categoryId,
        durationMinutes
      );

      const autoResume = action.payload?.autoResume !== false;
      const canAutoResume = autoResume
        && (!state.activeTemplateRun || state.activeTemplateRun.stepState !== 'running')
        && Array.isArray(state.pausedTimers)
        && state.pausedTimers.length > 0;
      const resumed = canAutoResume ? resumeFromPausedQueue(state.pausedTimers, null, nowTs) : null;

      return {
        ...state,
        activeTimer: resumed?.resumedTimer || null,
        pausedTimers: resumed ? resumed.remainingPaused : (state.pausedTimers || []),
        activeTemplateRun: resumed?.restoredTemplateRun || state.activeTemplateRun,
        timerUpdatedAt: Number.isFinite(Number(action.payload?.updatedAt))
          ? Number(action.payload.updatedAt)
          : nowTs,
        entries: [entry, ...state.entries],
        activities: nextActivities,
        error: null,
      };
    }

    case ACTION_TYPES.CANCEL_TIMER: {
      if (!state.activeTimer) return state;
      if (action.payload?.confirmed === false) return state;
      const nowTs = Number.isFinite(Number(action.payload?.nowTs)) ? Number(action.payload.nowTs) : Date.now();
      const nextRun = state.activeTemplateRun && state.activeTemplateRun.stepState === 'running'
        ? { ...state.activeTemplateRun, stepState: 'ready' }
        : state.activeTemplateRun;
      const autoResume = action.payload?.autoResume !== false;
      const canAutoResume = autoResume && !nextRun && Array.isArray(state.pausedTimers) && state.pausedTimers.length > 0;
      const resumed = canAutoResume ? resumeFromPausedQueue(state.pausedTimers, null, nowTs) : null;
      return {
        ...state,
        activeTimer: resumed?.resumedTimer || null,
        pausedTimers: resumed ? resumed.remainingPaused : (state.pausedTimers || []),
        activeTemplateRun: resumed?.restoredTemplateRun || nextRun,
        timerUpdatedAt: Number.isFinite(Number(action.payload?.updatedAt))
          ? Number(action.payload.updatedAt)
          : nowTs,
        error: null,
      };
    }

    case ACTION_TYPES.PAUSE_ACTIVE_TIMER: {
      if (!state.activeTimer) return state;
      const nowTs = Number.isFinite(Number(action.payload?.nowTs)) ? Number(action.payload.nowTs) : Date.now();
      const pausedItem = createPausedSnapshot(state.activeTimer, state.activeTemplateRun, nowTs);
      if (!pausedItem) return state;
      return {
        ...state,
        activeTimer: null,
        pausedTimers: [pausedItem, ...(Array.isArray(state.pausedTimers) ? state.pausedTimers : [])],
        activeTemplateRun: state.activeTemplateRun?.stepState === 'running' ? null : state.activeTemplateRun,
        timerUpdatedAt: nowTs,
        error: null,
      };
    }

    case ACTION_TYPES.RESUME_PAUSED_TIMER: {
      const { timerId = null, nowTs = Date.now(), pauseCurrent = true } = action.payload || {};
      const resumed = resumeFromPausedQueue(state.pausedTimers || [], timerId, nowTs);
      if (!resumed) return state;

      let nextPaused = resumed.remainingPaused;
      let nextTemplateRun = resumed.restoredTemplateRun || state.activeTemplateRun;
      if (pauseCurrent && state.activeTimer) {
        const pausedActive = createPausedSnapshot(state.activeTimer, state.activeTemplateRun, nowTs);
        if (pausedActive) {
          nextPaused = [pausedActive, ...nextPaused];
        }
        if (!resumed.restoredTemplateRun && state.activeTemplateRun?.stepState === 'running') {
          nextTemplateRun = null;
        }
      }

      return {
        ...state,
        activeTimer: resumed.resumedTimer,
        pausedTimers: nextPaused,
        activeTemplateRun: nextTemplateRun,
        timerUpdatedAt: nowTs,
        error: null,
      };
    }

    case ACTION_TYPES.STOP_PAUSED_TIMER: {
      const {
        timerId,
        nowTs = Date.now(),
        entryId,
        endLocation = null,
      } = action.payload || {};
      const list = Array.isArray(state.pausedTimers) ? state.pausedTimers : [];
      const target = timerId ? list.find(t => t.id === timerId) : list[0];
      if (!target) return state;

      const stopClock = formatLocalDateAndClock(nowTs);
      const end = action.payload?.end || action.payload?.endTime || stopClock.startTime;
      const endDate = action.payload?.endDate || stopClock.date;
      const activeMs = getTimerActiveMs(target, nowTs);
      const durationMinutes = Math.max(0, Math.floor(activeMs / 60000));
      const durationSecs = activeMs > 0 ? Math.max(1, Math.floor(activeMs / 1000)) : 0;
      const closedPauseHistory = finalizePauseHistory(target, nowTs);
      const pauseSummary = computePauseSummary(closedPauseHistory, { pausedMs: target.pausedMs });
      const entry = createTimeEntry({
        id: entryId || crypto.randomUUID(),
        activity: target.activity,
        categoryId: target.categoryId ?? target.cat ?? null,
        date: target.date,
        start: target.startTime,
        end,
        endDate,
        startTs: Number(target.startTs),
        endTs: nowTs,
        mins: durationMinutes,
        durationSecs,
        viaTimer: true,
        timerGroupId: target.timerGroupId || target.id || null,
        ...(closedPauseHistory.length > 0 ? { pauseHistory: closedPauseHistory } : {}),
        ...(pauseSummary.totalPausedMs > 0 ? { pausedMs: pauseSummary.totalPausedMs } : {}),
        startLocation: target.startLocation ?? target.location ?? null,
        endLocation,
        content: target.content || '',
        startContent: target.startContent || '',
        endContent: target.endContent || '',
        tags: normalizeEntryTagRefs(target.tags, { defaultPhase: TAG_PHASES.PENDANT }),
        milestones: normalizeEntryMilestones(target.milestones, { defaultPhase: MILESTONE_PHASES.PENDANT }),
        referenceLinks: normalizeReferenceLinks(target.referenceLinks),
      });
      const nextActivities = updateActivityUsage(
        state.activities,
        target.activity,
        target.categoryId,
        durationMinutes
      );
      return {
        ...state,
        pausedTimers: list.filter(t => t !== target),
        entries: [entry, ...state.entries],
        activities: nextActivities,
        error: null,
      };
    }

    case ACTION_TYPES.DISCARD_PAUSED_TIMER: {
      const { timerId } = action.payload || {};
      const list = Array.isArray(state.pausedTimers) ? state.pausedTimers : [];
      const target = timerId ? list.find(t => t.id === timerId) : list[0];
      if (!target) return state;
      return {
        ...state,
        pausedTimers: list.filter(t => t !== target),
        error: null,
      };
    }

    case ACTION_TYPES.SHIFT_ACTIVE_TIMER_START: {
      if (!state.activeTimer) return state;
      const { deltaSecs = 0, nowTs = Date.now(), updatedAt } = action.payload || {};
      const shifted = shiftActiveTimerStart(state.activeTimer, deltaSecs, nowTs);
      if (!shifted) return state;
      return {
        ...state,
        activeTimer: shifted,
        timerUpdatedAt: Number.isFinite(Number(updatedAt)) ? Number(updatedAt) : nowTs,
        error: null,
      };
    }

    case ACTION_TYPES.START_ASYNC_TIMER: {
      const {
        id,
        activity,
        categoryId,
        date,
        startTime,
        startTs = Date.now(),
        targetMins = null,
        startLocation = null,
        location = null,
        content,
        startContent,
        endContent,
        tags = [],
        milestones = [],
        referenceLinks = [],
      } = action.payload || {};
      const savedMatch = findSavedActivityMatch(state.activities, { label: activity, categoryId });
      const resolvedContent = typeof content === 'string'
        ? content
        : (savedMatch?.content || '');
      const resolvedStartContent = typeof startContent === 'string'
        ? startContent
        : (savedMatch?.startContent || '');
      const resolvedEndContent = typeof endContent === 'string'
        ? endContent
        : (savedMatch?.endContent || '');
      const resolvedTargetMins = targetMins !== undefined && targetMins !== null
        ? targetMins
        : (savedMatch?.defaultTargetMins ?? null);

      const { timers } = startAsyncTimerInList(state.activeAsyncTimers || [], {
        id,
        activity,
        categoryId,
        date: date || today(),
        startTime: startTime || formatCurrentClock(),
        startTs,
        targetMins: resolvedTargetMins,
        startLocation: startLocation ?? location,
        content: resolvedContent,
        startContent: resolvedStartContent,
        endContent: resolvedEndContent,
        tags: normalizeEntryTagRefs(tags, { defaultPhase: TAG_PHASES.AVANT }),
        milestones: normalizeEntryMilestones(milestones, { defaultPhase: MILESTONE_PHASES.AVANT }),
        referenceLinks: normalizeReferenceLinks(referenceLinks),
      });

      return {
        ...state,
        activeAsyncTimers: timers,
        error: null,
      };
    }

    case ACTION_TYPES.STOP_ASYNC_TIMER: {
      const {
        timerId,
        nowTs = Date.now(),
        endTime = formatCurrentClock(),
        endDate = today(),
        entryId,
        endLocation = null,
      } = action.payload || {};
      const result = stopAsyncTimerInList(state.activeAsyncTimers || [], timerId, {
        nowTs,
        endTime,
        endDate,
        entryId,
        endLocation,
      });
      if (!result.stoppedTimer || !result.entry) return state;

      const nextActivities = updateActivityUsage(
        state.activities,
        result.entry.activity,
        result.entry.categoryId,
        result.durationMinutes
      );

      return {
        ...state,
        activeAsyncTimers: result.timers,
        entries: [result.entry, ...state.entries],
        activities: nextActivities,
        error: null,
      };
    }

    case ACTION_TYPES.DISCARD_ASYNC_TIMER: {
      const { timerId } = action.payload || {};
      const { timers, discardedTimer } = discardAsyncTimerInList(state.activeAsyncTimers || [], timerId);
      if (!discardedTimer) return state;
      return {
        ...state,
        activeAsyncTimers: timers,
        error: null,
      };
    }

    case ACTION_TYPES.DEMOTE_ACTIVE_TIMER_TO_ASYNC: {
      if (!state.activeTimer) return state;
      const { targetMins = null, id } = action.payload || {};
      const res = demoteActiveTimerToAsync(state.activeTimer, state.activeAsyncTimers || [], { targetMins, id });
      return {
        ...state,
        activeTimer: res.activeTimer,
        activeAsyncTimers: res.activeAsyncTimers,
        timerUpdatedAt: Date.now(),
        error: null,
      };
    }

    case ACTION_TYPES.PROMOTE_ASYNC_TIMER_TO_ACTIVE: {
      const { timerId } = action.payload || {};
      const res = promoteAsyncTimerToActive(state.activeTimer, state.activeAsyncTimers || [], timerId);
      if (!res.promotedTimer) return state;
      return {
        ...state,
        activeTimer: res.activeTimer,
        activeAsyncTimers: res.activeAsyncTimers,
        timerUpdatedAt: Date.now(),
        error: null,
      };
    }

    case ACTION_TYPES.UPDATE_ASYNC_TIMER_TARGET: {
      const { timerId, targetMins } = action.payload || {};
      const res = updateAsyncTimerTargetInList(state.activeAsyncTimers || [], timerId, targetMins);
      if (!res.updatedTimer) return state;
      return {
        ...state,
        activeAsyncTimers: res.timers,
        error: null,
      };
    }

    case ACTION_TYPES.SET_APP_USAGE_CONFIG: {
      const nextConfig = normalizeAppUsageConfig(
        { ...(state.appUsageConfig || DEFAULT_APP_USAGE_CONFIG), ...(action.payload || {}) },
        state.categories
      );
      const nextSession = nextConfig.enabled
        ? (state.appUsageSession || startAppUsageSession())
        : null;
      return {
        ...state,
        appUsageConfig: nextConfig,
        appUsageSession: nextSession,
        error: null,
      };
    }

    case ACTION_TYPES.SET_APP_USAGE_SESSION: {
      return {
        ...state,
        appUsageSession: normalizeAppUsageSession(action.payload),
      };
    }

    case ACTION_TYPES.COMMIT_APP_USAGE_ENTRY: {
      const payload = action.payload || {};
      const config = normalizeAppUsageConfig(state.appUsageConfig, state.categories);
      const session = normalizeAppUsageSession(payload.session ?? state.appUsageSession);
      const res = flushAppUsageSessionToEntry(session, config, {
        nowTs: payload.nowTs,
        endTime: payload.endTime,
        endDate: payload.endDate,
        entryId: payload.entryId,
        force: Boolean(payload.force),
      });
      if (!res.entry) return state;

      const nextActivities = updateActivityUsage(
        state.activities,
        res.entry.activity,
        res.entry.categoryId,
        res.durationMinutes
      );

      return {
        ...state,
        entries: [res.entry, ...state.entries],
        activities: nextActivities,
        appUsageSession: res.nextSession,
        error: null,
      };
    }

    case ACTION_TYPES.SET_GEO_TRACKING:
      return {
        ...state,
        geoTrackingEnabled: Boolean(action.payload),
      };

    case ACTION_TYPES.SET_ACTIVE_TIMER_LOCATION: {
      if (!state.activeTimer) return state;
      const { startTs, startLocation, location } = action.payload || {};
      if (startTs !== undefined && state.activeTimer.startTs !== startTs) return state;
      const normalized = normalizeLocation(startLocation ?? location);
      if (!normalized) return state;
      return {
        ...state,
        activeTimer: {
          ...state.activeTimer,
          startLocation: normalized,
        },
      };
    }

    case ACTION_TYPES.PATCH_ENTRY_LOCATION: {
      const { entryId, startLocation, endLocation } = action.payload || {};
      if (!entryId) return state;
      let changed = false;
      const nextEntries = state.entries.map((entry) => {
        if (entry.id !== entryId) return entry;
        changed = true;
        const updated = { ...entry };
        if (startLocation !== undefined) {
          const normStart = normalizeLocation(startLocation);
          delete updated.location;
          if (normStart) updated.startLocation = normStart;
          else delete updated.startLocation;
        }
        if (endLocation !== undefined) {
          const normEnd = normalizeLocation(endLocation);
          if (normEnd) updated.endLocation = normEnd;
          else delete updated.endLocation;
        }
        return updated;
      });
      return changed ? { ...state, entries: nextEntries } : state;
    }

    case ACTION_TYPES.CLEAR_ALL_GEO_LOCATIONS: {
      const nextEntries = state.entries.map(stripEntryGeoLocations);
      const nextTimer = state.activeTimer
        ? (() => {
            const { startLocation: _s, location: _l, ...rest } = state.activeTimer;
            return rest;
          })()
        : null;
      return {
        ...state,
        entries: nextEntries,
        activeTimer: nextTimer,
      };
    }

    case ACTION_TYPES.SET_QUICK_TILES_CONFIG:
      return {
        ...state,
        quickTilesConfig: action.payload || createDefaultQuickTilesConfig(),
      };

    case ACTION_TYPES.RECONCILE_NATIVE_TIMER: {
      const next = action.payload || {};
      const nextActivities = Array.isArray(next.activities) ? next.activities : state.activities;
      let nextTimer = next.activeTimer !== undefined ? next.activeTimer : state.activeTimer;
      if (nextTimer) {
        const savedMatch = findSavedActivityMatch(nextActivities, {
          label: nextTimer.activity,
          categoryId: nextTimer.categoryId ?? nextTimer.cat ?? null,
        });
        if (savedMatch) {
          nextTimer = createTimerState({
            ...nextTimer,
            content: nextTimer.content || savedMatch.content || '',
            startContent: nextTimer.startContent || savedMatch.startContent || '',
            endContent: nextTimer.endContent || savedMatch.endContent || '',
          });
        }
      }
      return {
        ...state,
        entries: Array.isArray(next.entries) ? next.entries : state.entries,
        activities: nextActivities,
        activeTimer: nextTimer,
        timerUpdatedAt: Number.isFinite(Number(next.timerUpdatedAt))
          ? Number(next.timerUpdatedAt)
          : state.timerUpdatedAt,
      };
    }

    case ACTION_TYPES.UPSERT_ENTRY: {
      const entry = action.payload;
      const existingIdx = state.entries.findIndex(e => e.id === entry.id);
      const nextEntries = existingIdx >= 0
        ? state.entries.map((e, idx) => (idx === existingIdx ? entry : e))
        : [entry, ...state.entries];

      // Update or record activity usage
      const nextActivities = updateActivityUsage(
        state.activities,
        entry.activity,
        entry.categoryId,
        entry.mins
      );

      return {
        ...state,
        entries: nextEntries,
        activities: nextActivities,
        editingEntryId: null,
        error: null,
      };
    }

    case ACTION_TYPES.SPLIT_ENTRY: {
      const result = splitTimeEntryState(
        {
          entries: state.entries,
          activities: state.activities,
          activeTimer: state.activeTimer,
        },
        action.payload || {}
      );
      return {
        ...state,
        entries: result.entries,
        activities: result.activities,
        activeTimer: result.activeTimer,
        editingEntryId: state.editingEntryId === action.payload?.entryId ? null : state.editingEntryId,
        modal: null,
        error: null,
      };
    }

    case ACTION_TYPES.DELETE_ENTRY: {
      const target = state.entries.find(e => e.id === action.payload);
      const record = target ? createTrashRecord({ kind: TRASH_ITEM_KINDS.ENTRY, item: target }) : null;
      return {
        ...state,
        entries: state.entries.filter(e => e.id !== action.payload),
        deletedItems: record ? pushTrashRecord(state.deletedItems, record) : (state.deletedItems || []),
        editingEntryId: state.editingEntryId === action.payload ? null : state.editingEntryId,
      };
    }

    case ACTION_TYPES.ADD_ACTIVITY: {
      const {
        id = crypto.randomUUID(),
        label,
        categoryId = null,
        parentId = null,
        content = '',
        startContent = '',
        endContent = '',
      } = action.payload;
      const cleanContent = typeof content === 'string' ? content.trim() : '';
      const cleanStart = typeof startContent === 'string' ? startContent.trim() : '';
      const cleanEnd = typeof endContent === 'string' ? endContent.trim() : '';
      const cleanParentId = typeof parentId === 'string' && parentId.trim() && parentId !== id ? parentId.trim() : null;
      const newActivity = {
        id,
        label: String(label).trim(),
        categoryId,
        useCount: 1,
        lastUsedAt: new Date().toISOString(),
        avgDurationMins: null,
        ...(cleanParentId ? { parentId: cleanParentId } : {}),
        ...(cleanContent ? { content: cleanContent } : {}),
        ...(cleanStart ? { startContent: cleanStart } : {}),
        ...(cleanEnd ? { endContent: cleanEnd } : {}),
      };
      return {
        ...state,
        activities: [
          ...state.activities.filter(a => !(
            (a.label || a.activity) === newActivity.label
            && (a.categoryId ?? null) === (categoryId ?? null)
            && (a.parentId ?? null) === (cleanParentId ?? null)
          )),
          newActivity,
        ],
      };
    }

    case ACTION_TYPES.DELETE_ACTIVITY: {
      const target = state.activities.find(a => a.id === action.payload);
      const record = target ? createTrashRecord({ kind: TRASH_ITEM_KINDS.ACTIVITY, item: target }) : null;
      return {
        ...state,
        activities: deleteSavedActivityState(state.activities, action.payload),
        deletedItems: record ? pushTrashRecord(state.deletedItems, record) : (state.deletedItems || []),
      };
    }

    case ACTION_TYPES.SET_CATEGORIES:
      return {
        ...state,
        categories: action.payload,
      };

    case ACTION_TYPES.MERGE_CATEGORIES: {
      const merged = mergeCategoriesState(
        {
          categories: state.categories,
          entries: state.entries,
          activities: state.activities,
          activeTimer: state.activeTimer,
          quickTilesConfig: state.quickTilesConfig,
        },
        action.payload || {}
      );
      const nextTemplates = reassignCategoryInTemplates(
        state.activityTemplates,
        action.payload?.sourceId,
        action.payload?.targetId
      );
      return {
        ...state,
        categories: merged.categories,
        entries: merged.entries,
        activities: merged.activities,
        activityTemplates: nextTemplates,
        activeTimer: merged.activeTimer,
        quickTilesConfig: merged.quickTilesConfig ?? state.quickTilesConfig,
        timerUpdatedAt: merged.summary.affectsActiveTimer
          ? Math.max(Date.now(), (Number(state.timerUpdatedAt) || 0) + 1)
          : state.timerUpdatedAt,
        modal: null,
        error: null,
      };
    }

    case ACTION_TYPES.MERGE_ACTIVITIES: {
      const merged = mergeActivitiesState(
        {
          activities: state.activities,
          entries: state.entries,
          activeTimer: state.activeTimer,
          quickTilesConfig: state.quickTilesConfig,
          categories: state.categories,
        },
        action.payload || {}
      );
      const nextTemplates = reassignActivityInTemplates(
        state.activityTemplates,
        { label: merged.summary.sourceLabel, categoryId: merged.summary.sourceCategoryId },
        { label: merged.summary.targetLabel, categoryId: merged.summary.targetCategoryId }
      );
      return {
        ...state,
        activities: merged.activities,
        entries: merged.entries,
        activityTemplates: nextTemplates,
        activeTimer: merged.activeTimer,
        quickTilesConfig: merged.quickTilesConfig ?? state.quickTilesConfig,
        timerUpdatedAt: merged.summary.affectsActiveTimer
          ? Math.max(Date.now(), (Number(state.timerUpdatedAt) || 0) + 1)
          : state.timerUpdatedAt,
        modal: null,
        error: null,
      };
    }

    case ACTION_TYPES.SAVE_TAG: {
      const nextTags = upsertTagInList(state.tags || [], action.payload || {});
      return {
        ...state,
        tags: nextTags,
        error: null,
      };
    }

    case ACTION_TYPES.DELETE_TAG: {
      const tagId = action.payload;
      const target = (state.tags || []).find(t => t?.id === tagId);
      if (!target) return state;

      const removedEntryTagRefs = {};
      const nextEntries = (state.entries || []).map((entry) => {
        const refs = normalizeEntryTagRefs(entry?.tags);
        const matching = refs.filter(r => r.tagId === tagId);
        if (!matching.length) return entry;
        removedEntryTagRefs[entry.id] = matching;
        const kept = refs.filter(r => r.tagId !== tagId);
        if (kept.length > 0) return { ...entry, tags: kept };
        const { tags: _removed, ...rest } = entry;
        return rest;
      });

      const stripTimerTag = (t) => {
        if (!t || !Array.isArray(t.tags)) return t;
        const kept = normalizeEntryTagRefs(t.tags, { defaultPhase: TAG_PHASES.PENDANT }).filter(r => r.tagId !== tagId);
        return createTimerState({ ...t, tags: kept });
      };

      const record = createTrashRecord({
        kind: TRASH_ITEM_KINDS.TAG,
        item: target,
        related: { removedEntryTagRefs },
      });

      return {
        ...state,
        tags: deleteTagFromList(state.tags || [], tagId),
        entries: nextEntries,
        activeTimer: state.activeTimer ? stripTimerTag(state.activeTimer) : null,
        pausedTimers: Array.isArray(state.pausedTimers) ? state.pausedTimers.map(stripTimerTag).filter(Boolean) : [],
        activeAsyncTimers: Array.isArray(state.activeAsyncTimers)
          ? state.activeAsyncTimers.map((t) => {
              if (!t || !Array.isArray(t.tags)) return t;
              const kept = normalizeEntryTagRefs(t.tags, { defaultPhase: TAG_PHASES.PENDANT }).filter(r => r.tagId !== tagId);
              if (kept.length > 0) return { ...t, tags: kept };
              const { tags: _removed, ...rest } = t;
              return rest;
            })
          : [],
        deletedItems: record ? pushTrashRecord(state.deletedItems, record) : (state.deletedItems || []),
        error: null,
      };
    }

    case ACTION_TYPES.UPDATE_ENTRY_TAGS: {
      const { entryId, tags = [] } = action.payload || {};
      if (!entryId) return state;
      const nextTags = normalizeEntryTagRefs(tags, { defaultPhase: TAG_PHASES.APRES });
      let changed = false;
      const nextEntries = (state.entries || []).map((entry) => {
        if (entry?.id !== entryId) return entry;
        changed = true;
        return createTimeEntry({ ...entry, tags: nextTags });
      });
      return changed ? { ...state, entries: nextEntries, error: null } : state;
    }

    case ACTION_TYPES.UPDATE_ACTIVE_TIMER_TAGS: {
      if (!state.activeTimer) return state;
      const nextTags = normalizeEntryTagRefs(action.payload?.tags ?? action.payload, { defaultPhase: TAG_PHASES.PENDANT });
      return {
        ...state,
        activeTimer: createTimerState({ ...state.activeTimer, tags: nextTags }),
        timerUpdatedAt: Date.now(),
        error: null,
      };
    }

    case ACTION_TYPES.UPDATE_PAUSED_TIMER_TAGS: {
      const { timerId, tags = [] } = action.payload || {};
      if (!timerId) return state;
      const nextTags = normalizeEntryTagRefs(tags, { defaultPhase: TAG_PHASES.PENDANT });
      const nextPaused = (state.pausedTimers || []).map((t) => (
        t?.id === timerId ? createTimerState({ ...t, tags: nextTags }) : t
      ));
      return {
        ...state,
        pausedTimers: nextPaused,
        error: null,
      };
    }

    case ACTION_TYPES.UPDATE_ASYNC_TIMER_TAGS: {
      const { timerId, tags = [] } = action.payload || {};
      if (!timerId) return state;
      const nextTags = normalizeEntryTagRefs(tags, { defaultPhase: TAG_PHASES.PENDANT });
      const nextAsync = (state.activeAsyncTimers || []).map((t) => {
        if (t?.id !== timerId) return t;
        const { tags: _old, ...rest } = t;
        return nextTags.length > 0 ? { ...rest, tags: nextTags } : rest;
      });
      return {
        ...state,
        activeAsyncTimers: nextAsync,
        error: null,
      };
    }

    case ACTION_TYPES.SAVE_MILESTONE: {
      const nextMilestones = upsertMilestoneInList(state.milestones || [], action.payload || {});
      return {
        ...state,
        milestones: nextMilestones,
        error: null,
      };
    }

    case ACTION_TYPES.DELETE_MILESTONE: {
      const milestoneId = action.payload;
      const target = (state.milestones || []).find(m => m?.id === milestoneId);
      if (!target) return state;

      const removedEntryMilestoneRefs = {};
      const nextEntries = (state.entries || []).map((entry) => {
        const refs = normalizeEntryMilestones(entry?.milestones);
        const matching = refs.filter(r => r.milestoneId === milestoneId);
        if (!matching.length) return entry;
        removedEntryMilestoneRefs[entry.id] = matching;
        const kept = refs.filter(r => r.milestoneId !== milestoneId);
        if (kept.length > 0) return { ...entry, milestones: kept };
        const { milestones: _removed, ...rest } = entry;
        return rest;
      });

      const stripTimerMilestone = (t) => {
        if (!t || !Array.isArray(t.milestones)) return t;
        const kept = normalizeEntryMilestones(t.milestones, { defaultPhase: MILESTONE_PHASES.PENDANT })
          .filter(r => r.milestoneId !== milestoneId);
        return createTimerState({ ...t, milestones: kept });
      };

      const record = createTrashRecord({
        kind: TRASH_ITEM_KINDS.MILESTONE,
        item: target,
        related: { removedEntryMilestoneRefs },
      });

      return {
        ...state,
        milestones: deleteMilestoneFromList(state.milestones || [], milestoneId),
        entries: nextEntries,
        activeTimer: state.activeTimer ? stripTimerMilestone(state.activeTimer) : null,
        pausedTimers: Array.isArray(state.pausedTimers)
          ? state.pausedTimers.map(stripTimerMilestone).filter(Boolean)
          : [],
        activeAsyncTimers: Array.isArray(state.activeAsyncTimers)
          ? state.activeAsyncTimers.map((t) => {
              if (!t || !Array.isArray(t.milestones)) return t;
              const kept = normalizeEntryMilestones(t.milestones, { defaultPhase: MILESTONE_PHASES.PENDANT })
                .filter(r => r.milestoneId !== milestoneId);
              if (kept.length > 0) return { ...t, milestones: kept };
              const { milestones: _removed, ...rest } = t;
              return rest;
            })
          : [],
        deletedItems: record ? pushTrashRecord(state.deletedItems, record) : (state.deletedItems || []),
        error: null,
      };
    }

    case ACTION_TYPES.UPDATE_ENTRY_MILESTONES: {
      const { entryId, milestones = [] } = action.payload || {};
      if (!entryId) return state;
      const nextMilestones = normalizeEntryMilestones(milestones, { defaultPhase: MILESTONE_PHASES.APRES });
      let changed = false;
      const nextEntries = (state.entries || []).map((entry) => {
        if (entry?.id !== entryId) return entry;
        changed = true;
        return createTimeEntry({ ...entry, milestones: nextMilestones });
      });
      return changed ? { ...state, entries: nextEntries, error: null } : state;
    }

    case ACTION_TYPES.UPDATE_ACTIVE_TIMER_MILESTONES: {
      if (!state.activeTimer) return state;
      const nextMilestones = normalizeEntryMilestones(
        action.payload?.milestones ?? action.payload,
        { defaultPhase: MILESTONE_PHASES.PENDANT }
      );
      return {
        ...state,
        activeTimer: createTimerState({ ...state.activeTimer, milestones: nextMilestones }),
        timerUpdatedAt: Date.now(),
        error: null,
      };
    }

    case ACTION_TYPES.UPDATE_PAUSED_TIMER_MILESTONES: {
      const { timerId, milestones = [] } = action.payload || {};
      if (!timerId) return state;
      const nextMilestones = normalizeEntryMilestones(milestones, { defaultPhase: MILESTONE_PHASES.PENDANT });
      const nextPaused = (state.pausedTimers || []).map((t) => (
        t?.id === timerId ? createTimerState({ ...t, milestones: nextMilestones }) : t
      ));
      return {
        ...state,
        pausedTimers: nextPaused,
        error: null,
      };
    }

    case ACTION_TYPES.UPDATE_ASYNC_TIMER_MILESTONES: {
      const { timerId, milestones = [] } = action.payload || {};
      if (!timerId) return state;
      const nextMilestones = normalizeEntryMilestones(milestones, { defaultPhase: MILESTONE_PHASES.PENDANT });
      const nextAsync = (state.activeAsyncTimers || []).map((t) => {
        if (t?.id !== timerId) return t;
        const { milestones: _old, ...rest } = t;
        return nextMilestones.length > 0 ? { ...rest, milestones: nextMilestones } : rest;
      });
      return {
        ...state,
        activeAsyncTimers: nextAsync,
        error: null,
      };
    }

    case ACTION_TYPES.UPDATE_ENTRY_REFERENCE: {
      const { entryId, isReference, referencePhases, referenceLinks } = action.payload || {};
      if (!entryId) return state;
      let changed = false;
      const nextEntries = (state.entries || []).map((entry) => {
        if (entry?.id !== entryId) return entry;
        changed = true;
        return createTimeEntry({
          ...entry,
          ...(isReference !== undefined ? { isReference: Boolean(isReference) } : {}),
          ...(referencePhases !== undefined ? { referencePhases: normalizeReferencePhases(referencePhases) } : {}),
          ...(referenceLinks !== undefined ? { referenceLinks: normalizeReferenceLinks(referenceLinks) } : {}),
        });
      });
      return changed ? { ...state, entries: nextEntries, error: null } : state;
    }

    case ACTION_TYPES.UPDATE_ACTIVE_TIMER_REFERENCE_LINKS: {
      if (!state.activeTimer) return state;
      const nextLinks = normalizeReferenceLinks(action.payload?.referenceLinks ?? action.payload);
      return {
        ...state,
        activeTimer: createTimerState({ ...state.activeTimer, referenceLinks: nextLinks }),
        timerUpdatedAt: Date.now(),
        error: null,
      };
    }

    case ACTION_TYPES.UPDATE_PAUSED_TIMER_REFERENCE_LINKS: {
      const { timerId, referenceLinks = [] } = action.payload || {};
      if (!timerId) return state;
      const nextLinks = normalizeReferenceLinks(referenceLinks);
      const nextPaused = (state.pausedTimers || []).map((t) => (
        t?.id === timerId ? createTimerState({ ...t, referenceLinks: nextLinks }) : t
      ));
      return {
        ...state,
        pausedTimers: nextPaused,
        error: null,
      };
    }

    case ACTION_TYPES.UPDATE_ASYNC_TIMER_REFERENCE_LINKS: {
      const { timerId, referenceLinks = [] } = action.payload || {};
      if (!timerId) return state;
      const nextLinks = normalizeReferenceLinks(referenceLinks);
      const nextAsync = (state.activeAsyncTimers || []).map((t) => {
        if (t?.id !== timerId) return t;
        const { referenceLinks: _old, ...rest } = t;
        return nextLinks.length > 0 ? { ...rest, referenceLinks: nextLinks } : rest;
      });
      return {
        ...state,
        activeAsyncTimers: nextAsync,
        error: null,
      };
    }

    case ACTION_TYPES.SAVE_TEMPLATE: {
      const result = saveActivityTemplate(
        state.activityTemplates || [],
        action.payload || {},
        state.categories
      );
      return {
        ...state,
        activityTemplates: result.templates,
        modal: null,
        error: null,
      };
    }

    case ACTION_TYPES.DELETE_TEMPLATE: {
      const target = (state.activityTemplates || []).find(t => t.id === action.payload);
      const record = target ? createTrashRecord({ kind: TRASH_ITEM_KINDS.TEMPLATE, item: target }) : null;
      return {
        ...state,
        activityTemplates: deleteActivityTemplate(state.activityTemplates || [], action.payload),
        deletedItems: record ? pushTrashRecord(state.deletedItems, record) : (state.deletedItems || []),
      };
    }

    case ACTION_TYPES.START_TEMPLATE_RUN: {
      const {
        template,
        startIndex = 0,
        steps = null,
        date = today(),
        startTime = formatCurrentClock(),
        startTs = Date.now(),
        startLocation = null,
        location = null,
        pauseCurrent = false,
      } = action.payload || {};
      const { run, firstStep } = startTemplateRun(template, {
        startedAt: new Date(startTs).toISOString(),
        startIndex,
        steps,
        allTemplates: state.activityTemplates || [],
      });
      const processId = action.payload?.processId || null;
      const processName = processId ? (action.payload?.processName || template.name) : null;
      const processRunId = processId ? (action.payload?.processRunId || crypto.randomUUID()) : null;
      if (processId) Object.assign(run, { processId, processName, processRunId });
      const savedMatch = findSavedActivityMatch(state.activities, {
        label: firstStep.activity,
        categoryId: firstStep.categoryId,
      });
      const timer = createActiveTimer({
        activity: firstStep.activity,
        categoryId: firstStep.categoryId,
        date,
        startTime,
        startTs,
        startLocation: startLocation ?? location,
        content: savedMatch?.content || '',
        startContent: savedMatch?.startContent || '',
        endContent: savedMatch?.endContent || '',
        ...(processId ? {
          processId,
          processName,
          processRunId,
          processStepId: firstStep.id,
          processStepIndex: run.currentIndex,
        } : {}),
      });
      let nextPausedTimers = Array.isArray(state.pausedTimers) ? state.pausedTimers : [];
      if (pauseCurrent && state.activeTimer) {
        const pausedItem = createPausedSnapshot(state.activeTimer, state.activeTemplateRun, startTs);
        if (pausedItem) nextPausedTimers = [pausedItem, ...nextPausedTimers];
      }
      return {
        ...state,
        activeTimer: timer,
        pausedTimers: nextPausedTimers,
        timerUpdatedAt: startTs,
        activeTemplateRun: run,
        activityTemplates: recordTemplateUse(state.activityTemplates || [], template.id, startTs),
        error: null,
      };
    }

    case ACTION_TYPES.ADVANCE_TEMPLATE_RUN: {
      const { recordCurrent = true, end, startTime = formatCurrentClock(), date = today(), nowTs = Date.now(), startLocation = null, endLocation = null, location = null } = action.payload || {};
      let nextEntries = state.entries;
      let nextActivities = state.activities;

      if (recordCurrent && state.activeTimer) {
        const t = state.activeTimer;
        const durationMinutes = elapsedMinutes(t, nowTs);
        const entry = createTimeEntry({
          id: crypto.randomUUID(),
          activity: t.activity,
          categoryId: t.categoryId ?? t.cat ?? null,
          date: t.date,
          start: t.startTime,
          end: end || formatCurrentClock(),
          endDate: t.date === date ? t.date : date,
          mins: durationMinutes,
          viaTimer: true,
          startLocation: t.startLocation ?? t.location ?? null,
          endLocation,
          content: t.content || '',
          startContent: t.startContent || '',
          endContent: t.endContent || '',
          tags: normalizeEntryTagRefs(t.tags, { defaultPhase: TAG_PHASES.PENDANT }),
          milestones: normalizeEntryMilestones(t.milestones, { defaultPhase: MILESTONE_PHASES.PENDANT }),
          referenceLinks: normalizeReferenceLinks(t.referenceLinks),
          processId: t.processId ?? state.activeTemplateRun?.processId,
          processName: t.processName ?? state.activeTemplateRun?.processName,
          processRunId: t.processRunId ?? state.activeTemplateRun?.processRunId,
          processStepId: t.processStepId ?? state.activeTemplateRun?.steps?.[state.activeTemplateRun?.currentIndex]?.id,
          processStepIndex: t.processStepIndex ?? state.activeTemplateRun?.currentIndex,
        });
        nextEntries = [entry, ...state.entries];
        nextActivities = updateActivityUsage(state.activities, t.activity, t.categoryId, durationMinutes);
      }

      const transition = advanceTemplateRun(state.activeTemplateRun, { recordedStep: recordCurrent });
      const nextStepSaved = !transition.completed && transition.nextStep
        ? findSavedActivityMatch(nextActivities, {
            label: transition.nextStep.activity,
            categoryId: transition.nextStep.categoryId,
          })
        : null;
      let nextTimer = !transition.completed && transition.nextStep
        ? createActiveTimer({
            activity: transition.nextStep.activity,
            categoryId: transition.nextStep.categoryId,
            date,
            startTime,
            startTs: nowTs,
            startLocation: startLocation ?? location,
            content: nextStepSaved?.content || '',
            startContent: nextStepSaved?.startContent || '',
            endContent: nextStepSaved?.endContent || '',
            ...(transition.nextRun?.processId ? {
              processId: transition.nextRun.processId,
              processName: transition.nextRun.processName,
              processRunId: transition.nextRun.processRunId,
              processStepId: transition.nextStep.id,
              processStepIndex: transition.nextRun.currentIndex,
            } : {}),
          })
        : null;
      let nextPausedTimers = Array.isArray(state.pausedTimers) ? state.pausedTimers : [];
      let nextTemplateRun = transition.nextRun;
      if (transition.completed && !nextTimer && nextPausedTimers.length > 0) {
        const resumed = resumeFromPausedQueue(nextPausedTimers, null, nowTs);
        if (resumed) {
          nextTimer = resumed.resumedTimer;
          nextPausedTimers = resumed.remainingPaused;
          nextTemplateRun = resumed.restoredTemplateRun || null;
        }
      }

      return {
        ...state,
        entries: nextEntries,
        activities: nextActivities,
        activeTimer: nextTimer,
        pausedTimers: nextPausedTimers,
        timerUpdatedAt: nowTs,
        activeTemplateRun: nextTemplateRun,
        error: null,
      };
    }

    case ACTION_TYPES.PAUSE_TEMPLATE_RUN: {
      if (!state.activeTemplateRun) return state;
      return {
        ...state,
        activeTemplateRun: pauseTemplateRunAfterManualStop(state.activeTemplateRun),
      };
    }

    case ACTION_TYPES.RESUME_TEMPLATE_RUN: {
      const resumed = resumeReadyTemplateRun(state.activeTemplateRun);
      if (!resumed) return state;
      const { date = today(), startTime = formatCurrentClock(), startTs = Date.now(), startLocation = null, location = null } = action.payload || {};
      const savedMatch = findSavedActivityMatch(state.activities, {
        label: resumed.currentStep.activity,
        categoryId: resumed.currentStep.categoryId,
      });
      const timer = createActiveTimer({
        activity: resumed.currentStep.activity,
        categoryId: resumed.currentStep.categoryId,
        date,
        startTime,
        startTs,
        startLocation: startLocation ?? location,
        content: savedMatch?.content || '',
        startContent: savedMatch?.startContent || '',
        endContent: savedMatch?.endContent || '',
        ...(resumed.nextRun?.processId ? {
          processId: resumed.nextRun.processId,
          processName: resumed.nextRun.processName,
          processRunId: resumed.nextRun.processRunId,
          processStepId: resumed.currentStep.id,
          processStepIndex: resumed.nextRun.currentIndex,
        } : {}),
      });
      return {
        ...state,
        activeTimer: timer,
        timerUpdatedAt: startTs,
        activeTemplateRun: resumed.nextRun,
        error: null,
      };
    }

    case ACTION_TYPES.SKIP_READY_TEMPLATE_STEP: {
      if (!state.activeTemplateRun) return state;
      const skipped = skipReadyTemplateStep(state.activeTemplateRun);
      return {
        ...state,
        activeTemplateRun: skipped.completed ? null : skipped.nextRun,
        error: null,
      };
    }

    case ACTION_TYPES.SKIP_UPCOMING_TEMPLATE_STEP: {
      if (!state.activeTemplateRun) return state;
      const { stepIndex } = action.payload || {};
      const skipped = skipUpcomingTemplateStep(state.activeTemplateRun, stepIndex);
      return {
        ...state,
        activeTemplateRun: skipped.completed ? null : skipped.nextRun,
        error: null,
      };
    }

    case ACTION_TYPES.REORDER_TEMPLATE_RUN_STEPS: {
      if (!state.activeTemplateRun) return state;
      const { fromIndex, toIndex } = action.payload || {};
      const moved = reorderTemplateRunSteps(state.activeTemplateRun, fromIndex, toIndex);
      return moved?.nextRun
        ? {
            ...state,
            activeTemplateRun: moved.nextRun,
            error: null,
          }
        : state;
    }

    case ACTION_TYPES.SWAP_CURRENT_TEMPLATE_STEP: {
      if (!state.activeTemplateRun) return state;
      const { targetIndex, date = today(), startTime = formatCurrentClock(), startTs = Date.now(), startLocation = null, location = null } = action.payload || {};
      const swapped = swapCurrentTemplateStep(state.activeTemplateRun, targetIndex);
      if (!swapped?.swapped) return state;

      let nextTimer = state.activeTimer;
      let nextTimerUpdatedAt = state.timerUpdatedAt;
      if (state.activeTemplateRun.stepState === 'running' && swapped.nextCurrentStep) {
        const savedMatch = findSavedActivityMatch(state.activities, {
          label: swapped.nextCurrentStep.activity,
          categoryId: swapped.nextCurrentStep.categoryId,
        });
        nextTimer = createActiveTimer({
          activity: swapped.nextCurrentStep.activity,
          categoryId: swapped.nextCurrentStep.categoryId,
          date,
          startTime,
          startTs,
          startLocation: startLocation ?? location,
          content: savedMatch?.content || '',
          startContent: savedMatch?.startContent || '',
          endContent: savedMatch?.endContent || '',
        });
        nextTimerUpdatedAt = startTs;
      }

      return {
        ...state,
        activeTimer: nextTimer,
        timerUpdatedAt: nextTimerUpdatedAt,
        activeTemplateRun: swapped.nextRun,
        error: null,
      };
    }

    case ACTION_TYPES.STOP_TEMPLATE_RUN: {
      const nowTs = Date.now();
      const canResumePaused = !state.activeTimer && Array.isArray(state.pausedTimers) && state.pausedTimers.length > 0;
      const resumed = canResumePaused ? resumeFromPausedQueue(state.pausedTimers, null, nowTs) : null;
      return {
        ...state,
        activeTemplateRun: resumed?.restoredTemplateRun || null,
        activeTimer: resumed?.resumedTimer || state.activeTimer,
        pausedTimers: resumed ? resumed.remainingPaused : (state.pausedTimers || []),
        timerUpdatedAt: resumed ? nowTs : state.timerUpdatedAt,
      };
    }

    case ACTION_TYPES.LOG_TEMPLATE_ENTRIES: {
      const { template, date = today(), startTime = '08:00', fallbackMins = 15 } = action.payload || {};
      const built = buildEntriesFromTemplate(template, {
        date,
        startTime,
        fallbackMins,
        allTemplates: state.activityTemplates || [],
      });
      let nextActivities = state.activities;
      for (const entry of built) {
        nextActivities = updateActivityUsage(nextActivities, entry.activity, entry.categoryId, entry.mins);
      }
      return {
        ...state,
        entries: [...built.slice().reverse(), ...state.entries],
        activities: nextActivities,
        activityTemplates: recordTemplateUse(state.activityTemplates || [], template.id),
        modal: null,
        error: null,
      };
    }

    case ACTION_TYPES.SET_ERROR:
      return {
        ...state,
        error: action.payload,
      };

    case ACTION_TYPES.CLEAR_ERROR:
      return {
        ...state,
        error: null,
      };

    case ACTION_TYPES.SET_NOTICE:
      return {
        ...state,
        notice: action.payload,
      };

    case ACTION_TYPES.CLEAR_NOTICE:
      return {
        ...state,
        notice: null,
      };

    case ACTION_TYPES.PUSH_TRASH_RECORD:
      return {
        ...state,
        deletedItems: pushTrashRecord(state.deletedItems, action.payload),
      };

    case ACTION_TYPES.RESTORE_DELETED_ITEM: {
      const { nextState } = restoreTrashRecord(state, action.payload);
      return nextState;
    }

    case ACTION_TYPES.RESTORE_LAST_DELETED: {
      const { nextState } = restoreTrashRecord(state, null);
      return nextState;
    }

    case ACTION_TYPES.PURGE_TRASH_ITEM:
      return {
        ...state,
        deletedItems: removeTrashRecord(state.deletedItems, action.payload),
      };

    case ACTION_TYPES.EMPTY_TRASH:
      return {
        ...state,
        deletedItems: [],
      };

    case ACTION_TYPES.RESTORE_DATA: {
      const { entries, activities, categories, tags, milestones, activityTemplates } = action.payload;
      return {
        ...state,
        entries: Array.isArray(entries) ? entries : state.entries,
        activities: Array.isArray(activities) ? activities : state.activities,
        categories: Array.isArray(categories) ? categories : state.categories,
        tags: Array.isArray(tags) ? normalizeTagsList(tags) : state.tags,
        milestones: Array.isArray(milestones) ? normalizeMilestonesList(milestones) : state.milestones,
        activityTemplates: Array.isArray(activityTemplates) ? activityTemplates : state.activityTemplates,
        editingEntryId: null,
        modal: null,
        error: null,
      };
    }

    case ACTION_TYPES.CLEAR_ALL:
      return {
        ...state,
        entries: [],
        activities: [],
        categories: DEFAULT_CATEGORIES.map(c => ({ ...c })),
        tags: [],
        milestones: [],
        activityTemplates: [],
        deletedItems: [],
        activeTemplateRun: null,
        activeTimer: null,
        pausedTimers: [],
        activeAsyncTimers: [],
        geoTrackingEnabled: false,
        appUsageConfig: { ...DEFAULT_APP_USAGE_CONFIG },
        appUsageSession: null,
        editingEntryId: null,
        modal: null,
        error: null,
        tab: 'entry',
        period: '7',
        customStart: null,
        customEnd: null,
        shortcutCategoryFilter: 'all',
        uiState: { ...DEFAULT_UI_STATE },
      };

    case ACTION_TYPES.SET_AUTH_USER:
      return {
        ...state,
        authUser: action.payload || null,
        error: null,
      };

    case ACTION_TYPES.CLEAR_AUTH_USER:
      return {
        ...state,
        authUser: null,
        error: null,
      };

    default:
      return state;
  }
}

/**
 * Helper to update activity usage metadata in pure functional style.
 */
function updateActivityUsage(activities = [], activityName, categoryId, durationMins) {
  const name = String(activityName || '').trim();
  if (!name) return activities;
  const key = name.toLowerCase();

  const existingIdx = activities.findIndex(
    a => String(a.label || a.activity || a.name || '').trim().toLowerCase() === key
  );

  const nowIso = new Date().toISOString();

  if (existingIdx >= 0) {
    return activities.map((a, idx) => {
      if (idx !== existingIdx) return a;
      const count = (Number(a.useCount) || 0) + 1;
      const prevAvg = Number(a.avgDurationMins) || durationMins;
      const newAvg = Number.isFinite(durationMins) && durationMins > 0
        ? Math.round((prevAvg * (count - 1) + durationMins) / count)
        : prevAvg;

      return {
        ...a,
        categoryId: categoryId || a.categoryId || null,
        useCount: count,
        lastUsedAt: nowIso,
        avgDurationMins: newAvg,
      };
    });
  }

  // Activity not yet saved in list: we keep the list as is (user saves explicitly or via auto-discovery)
  return activities;
}

function createPausedSnapshot(activeTimer, activeTemplateRun, nowTs = Date.now()) {
  if (!activeTimer) return null;
  const paused = pauseTimerState(activeTimer, nowTs);
  if (!paused) return null;
  const groupedPaused = {
    ...paused,
    timerGroupId: activeTimer.timerGroupId || activeTimer.id || crypto.randomUUID(),
  };
  if (activeTemplateRun && activeTemplateRun.stepState === 'running') {
    return {
      ...groupedPaused,
      pausedTemplateRun: activeTemplateRun,
    };
  }
  return groupedPaused;
}

function resumeFromPausedQueue(pausedTimers = [], timerId = null, nowTs = Date.now()) {
  const list = Array.isArray(pausedTimers) ? pausedTimers : [];
  if (!list.length) return null;
  const idx = timerId ? list.findIndex(t => t.id === timerId) : 0;
  if (idx < 0) return null;
  const target = list[idx];
  const remainingPaused = list.filter((_, i) => i !== idx);
  const { pausedTemplateRun = null, ...rawTimer } = target;
  const resumedTimer = resumeTimerState(rawTimer, nowTs);
  if (!resumedTimer) return null;
  return {
    resumedTimer,
    remainingPaused,
    restoredTemplateRun: pausedTemplateRun || null,
  };
}

function formatCurrentClock() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const UNDOABLE_ACTION_LABELS = Object.freeze({
  [ACTION_TYPES.START_TIMER]: 'Démarrage du chrono',
  [ACTION_TYPES.STOP_TIMER]: 'Arrêt du chrono',
  [ACTION_TYPES.CANCEL_TIMER]: 'Annulation du chrono',
  [ACTION_TYPES.PAUSE_ACTIVE_TIMER]: 'Mise en pause du chrono',
  [ACTION_TYPES.RESUME_PAUSED_TIMER]: 'Reprise du chrono en pause',
  [ACTION_TYPES.STOP_PAUSED_TIMER]: 'Fin du chrono en pause',
  [ACTION_TYPES.DISCARD_PAUSED_TIMER]: 'Suppression du chrono en pause',
  [ACTION_TYPES.SHIFT_ACTIVE_TIMER_START]: 'Ajustement du début du chrono',
  [ACTION_TYPES.START_ASYNC_TIMER]: 'Lancement activité parallèle',
  [ACTION_TYPES.STOP_ASYNC_TIMER]: 'Fin activité parallèle',
  [ACTION_TYPES.DISCARD_ASYNC_TIMER]: 'Annulation activité parallèle',
  [ACTION_TYPES.DEMOTE_ACTIVE_TIMER_TO_ASYNC]: 'Passage en parallèle',
  [ACTION_TYPES.PROMOTE_ASYNC_TIMER_TO_ACTIVE]: 'Passage au chrono principal',
  [ACTION_TYPES.UPDATE_ASYNC_TIMER_TARGET]: 'Durée cible parallèle',
  [ACTION_TYPES.SET_APP_USAGE_CONFIG]: 'Réglage temps actif application',
  [ACTION_TYPES.COMMIT_APP_USAGE_ENTRY]: 'Temps actif sur l’application',
  [ACTION_TYPES.UPSERT_ENTRY]: 'Enregistrement de session',
  [ACTION_TYPES.SPLIT_ENTRY]: 'Découpage de session',
  [ACTION_TYPES.DELETE_ENTRY]: 'Suppression de session',
  [ACTION_TYPES.ADD_ACTIVITY]: 'Ajout d’activité',
  [ACTION_TYPES.DELETE_ACTIVITY]: 'Suppression d’activité',
  [ACTION_TYPES.SET_CATEGORIES]: 'Modification des catégories',
  [ACTION_TYPES.MERGE_CATEGORIES]: 'Fusion de catégories',
  [ACTION_TYPES.MERGE_ACTIVITIES]: 'Fusion d’activités',
  [ACTION_TYPES.SAVE_TAG]: 'Enregistrement d’étiquette',
  [ACTION_TYPES.DELETE_TAG]: 'Suppression d’étiquette',
  [ACTION_TYPES.UPDATE_ENTRY_TAGS]: 'Étiquettes de session',
  [ACTION_TYPES.UPDATE_ACTIVE_TIMER_TAGS]: 'Étiquettes du chrono',
  [ACTION_TYPES.UPDATE_PAUSED_TIMER_TAGS]: 'Étiquettes du chrono en pause',
  [ACTION_TYPES.UPDATE_ASYNC_TIMER_TAGS]: 'Étiquettes d’activité parallèle',
  [ACTION_TYPES.SAVE_MILESTONE]: 'Enregistrement de jalon',
  [ACTION_TYPES.DELETE_MILESTONE]: 'Suppression de jalon',
  [ACTION_TYPES.UPDATE_ENTRY_MILESTONES]: 'Jalons de session',
  [ACTION_TYPES.UPDATE_ACTIVE_TIMER_MILESTONES]: 'Jalons du chrono',
  [ACTION_TYPES.UPDATE_PAUSED_TIMER_MILESTONES]: 'Jalons du chrono en pause',
  [ACTION_TYPES.UPDATE_ASYNC_TIMER_MILESTONES]: 'Jalons d’activité parallèle',
  [ACTION_TYPES.UPDATE_ENTRY_REFERENCE]: 'Temps de référence de session',
  [ACTION_TYPES.UPDATE_ACTIVE_TIMER_REFERENCE_LINKS]: 'Références du chrono',
  [ACTION_TYPES.UPDATE_PAUSED_TIMER_REFERENCE_LINKS]: 'Références du chrono en pause',
  [ACTION_TYPES.UPDATE_ASYNC_TIMER_REFERENCE_LINKS]: 'Références d’activité parallèle',
  [ACTION_TYPES.SAVE_TEMPLATE]: 'Enregistrement de gabarit',
  [ACTION_TYPES.DELETE_TEMPLATE]: 'Suppression de gabarit',
  [ACTION_TYPES.START_TEMPLATE_RUN]: 'Lancement de gabarit',
  [ACTION_TYPES.ADVANCE_TEMPLATE_RUN]: 'Étape de gabarit',
  [ACTION_TYPES.PAUSE_TEMPLATE_RUN]: 'Pause de gabarit',
  [ACTION_TYPES.RESUME_TEMPLATE_RUN]: 'Reprise de gabarit',
  [ACTION_TYPES.SKIP_READY_TEMPLATE_STEP]: 'Étape de gabarit passée',
  [ACTION_TYPES.SKIP_UPCOMING_TEMPLATE_STEP]: 'Étape de gabarit passée',
  [ACTION_TYPES.REORDER_TEMPLATE_RUN_STEPS]: 'Réorganisation de gabarit',
  [ACTION_TYPES.SWAP_CURRENT_TEMPLATE_STEP]: 'Permutation d’étape de gabarit',
  [ACTION_TYPES.STOP_TEMPLATE_RUN]: 'Arrêt de gabarit',
  [ACTION_TYPES.LOG_TEMPLATE_ENTRIES]: 'Journalisation de gabarit',
  [ACTION_TYPES.SET_QUICK_TILES_CONFIG]: 'Configuration des tuiles rapides',
  [ACTION_TYPES.SET_GEO_TRACKING]: 'Réglage GPS',
  [ACTION_TYPES.PATCH_ENTRY_LOCATION]: 'Position GPS de session',
  [ACTION_TYPES.CLEAR_ALL_GEO_LOCATIONS]: 'Suppression des positions GPS',
  [ACTION_TYPES.RESTORE_DELETED_ITEM]: 'Restauration depuis la corbeille',
  [ACTION_TYPES.RESTORE_LAST_DELETED]: 'Restauration depuis la corbeille',
  [ACTION_TYPES.PURGE_TRASH_ITEM]: 'Suppression définitive',
  [ACTION_TYPES.EMPTY_TRASH]: 'Vidage de la corbeille',
  [ACTION_TYPES.RESTORE_DATA]: 'Import de données',
});

function isUndoableAction(action) {
  if (!action?.type) return false;
  if (UNDOABLE_ACTION_LABELS[action.type]) return true;
  if (action.type === ACTION_TYPES.SET_UI_STATE && action.payload?.dashboardConfig !== undefined) {
    return true;
  }
  return false;
}

/**
 * Creates the reactive StateManager instance.
 */
export function createStateManager({ initialState, persistFn, onError, maxHistory = 50 } = {}) {
  let currentState = {
    entries: [],
    activities: [],
    categories: [...DEFAULT_CATEGORIES],
    tags: [],
    milestones: [],
    activityTemplates: [],
    deletedItems: [],
    activeTemplateRun: null,
    activeTimer: null,
    pausedTimers: [],
    activeAsyncTimers: [],
    timerUpdatedAt: 0,
    geoTrackingEnabled: false,
    appUsageConfig: { ...DEFAULT_APP_USAGE_CONFIG },
    appUsageSession: null,
    quickTilesConfig: createDefaultQuickTilesConfig(),
    tab: 'entry',
    period: '7',
    shortcutCategoryFilter: 'all',
    deviceType: 'mobile',
    customStart: null,
    customEnd: null,
    uiState: { ...DEFAULT_UI_STATE },
    editingEntryId: null,
    modal: null,
    error: null,
    notice: null,
    authUser: null,
    ...initialState,
  };
  currentState.uiState = normalizeUiState({
    ...currentState.uiState,
    tab: currentState.tab,
    period: currentState.period,
    customStart: currentState.customStart,
    customEnd: currentState.customEnd,
    shortcutCategoryFilter: currentState.shortcutCategoryFilter,
  });

  const listeners = new Set();
  const historyManager = createHistoryManager({ maxHistory });

  function notify() {
    listeners.forEach(fn => fn(currentState));
  }

  async function persistIfChanged(prevState, nextState) {
    if (
      prevState.entries !== nextState.entries ||
      prevState.activities !== nextState.activities ||
      prevState.categories !== nextState.categories ||
      prevState.tags !== nextState.tags ||
      prevState.milestones !== nextState.milestones ||
      prevState.activityTemplates !== nextState.activityTemplates ||
      prevState.deletedItems !== nextState.deletedItems ||
      prevState.activeTemplateRun !== nextState.activeTemplateRun ||
      prevState.activeTimer !== nextState.activeTimer ||
      prevState.pausedTimers !== nextState.pausedTimers ||
      prevState.activeAsyncTimers !== nextState.activeAsyncTimers ||
      prevState.quickTilesConfig !== nextState.quickTilesConfig ||
      prevState.geoTrackingEnabled !== nextState.geoTrackingEnabled ||
      prevState.appUsageConfig !== nextState.appUsageConfig ||
      prevState.appUsageSession !== nextState.appUsageSession ||
      prevState.timerUpdatedAt !== nextState.timerUpdatedAt ||
      prevState.tab !== nextState.tab ||
      prevState.period !== nextState.period ||
      prevState.customStart !== nextState.customStart ||
      prevState.customEnd !== nextState.customEnd ||
      prevState.shortcutCategoryFilter !== nextState.shortcutCategoryFilter ||
      prevState.uiState !== nextState.uiState
    ) {
      if (typeof persistFn === 'function') {
        try {
          await persistFn(nextState);
        } catch (err) {
          if (typeof onError === 'function') {
            onError(err);
          }
        }
      }
    }
  }

  function recordUndoCheckpoint(label = 'Modification', stateOverride = null) {
    return historyManager.push(stateOverride || currentState, label);
  }

  function undo(stateOverride = null) {
    const prevState = stateOverride || currentState;
    const restored = historyManager.undo(prevState);
    if (!restored) return null;
    const nextState = applyUndoableSnapshot(prevState, restored.snapshot);
    currentState = nextState;
    notify();
    persistIfChanged(prevState, nextState);
    return { state: nextState, label: restored.label };
  }

  function redo(stateOverride = null) {
    const prevState = stateOverride || currentState;
    const restored = historyManager.redo(prevState);
    if (!restored) return null;
    const nextState = applyUndoableSnapshot(prevState, restored.snapshot);
    currentState = nextState;
    notify();
    persistIfChanged(prevState, nextState);
    return { state: nextState, label: restored.label };
  }

  function dispatch(action) {
    if (action?.type === ACTION_TYPES.UNDO) {
      return undo()?.state || currentState;
    }
    if (action?.type === ACTION_TYPES.REDO) {
      return redo()?.state || currentState;
    }
    if (action?.type === ACTION_TYPES.CLEAR_ALL) {
      historyManager.clear();
    }

    const prevState = currentState;
    const nextState = appReducer(currentState, action);
    if (nextState !== prevState && isUndoableAction(action)) {
      const label = action.meta?.undoLabel
        || UNDOABLE_ACTION_LABELS[action.type]
        || (action.type === ACTION_TYPES.SET_UI_STATE ? 'Tableau de bord' : 'Modification');
      historyManager.push(prevState, label);
    }

    currentState = nextState;
    notify();
    persistIfChanged(prevState, currentState);
    return currentState;
  }

  return {
    getState() {
      return currentState;
    },

    dispatch,
    recordUndoCheckpoint,
    undo,
    redo,
    canUndo: () => historyManager.canUndo(),
    canRedo: () => historyManager.canRedo(),
    getHistoryStatus: () => historyManager.getStatus(),
    clearHistory: () => historyManager.clear(),

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    // Convenient action dispatchers
    actions: {
      setTab(tab) {
        return dispatch({ type: ACTION_TYPES.SET_TAB, payload: tab });
      },
      setPeriod(period) {
        return dispatch({ type: ACTION_TYPES.SET_PERIOD, payload: period });
      },
      setShortcutCategoryFilter(filterKey) {
        return dispatch({ type: ACTION_TYPES.SET_SHORTCUT_CATEGORY_FILTER, payload: filterKey });
      },
      setUiState(patch) {
        return dispatch({ type: ACTION_TYPES.SET_UI_STATE, payload: patch });
      },
      setDeviceType(deviceType) {
        return dispatch({ type: ACTION_TYPES.SET_DEVICE_TYPE, payload: deviceType });
      },
      startTimer(payload, options = null) {
        const merged = options && typeof options === 'object'
          ? { ...options, ...(payload || {}) }
          : payload;
        return dispatch({ type: ACTION_TYPES.START_TIMER, payload: merged });
      },
      stopTimer(payload) {
        return dispatch({ type: ACTION_TYPES.STOP_TIMER, payload });
      },
      cancelTimer(payload) {
        return dispatch({ type: ACTION_TYPES.CANCEL_TIMER, payload });
      },
      pauseActiveTimer(payload) {
        return dispatch({ type: ACTION_TYPES.PAUSE_ACTIVE_TIMER, payload });
      },
      resumePausedTimer(payload) {
        return dispatch({ type: ACTION_TYPES.RESUME_PAUSED_TIMER, payload });
      },
      stopPausedTimer(payload) {
        return dispatch({ type: ACTION_TYPES.STOP_PAUSED_TIMER, payload });
      },
      discardPausedTimer(timerId) {
        return dispatch({ type: ACTION_TYPES.DISCARD_PAUSED_TIMER, payload: { timerId } });
      },
      shiftActiveTimerStart(payload) {
        return dispatch({ type: ACTION_TYPES.SHIFT_ACTIVE_TIMER_START, payload });
      },
      startAsyncTimer(payload) {
        return dispatch({ type: ACTION_TYPES.START_ASYNC_TIMER, payload });
      },
      stopAsyncTimer(payload) {
        return dispatch({ type: ACTION_TYPES.STOP_ASYNC_TIMER, payload });
      },
      discardAsyncTimer(timerId) {
        return dispatch({ type: ACTION_TYPES.DISCARD_ASYNC_TIMER, payload: { timerId } });
      },
      demoteActiveTimerToAsync(payload) {
        return dispatch({ type: ACTION_TYPES.DEMOTE_ACTIVE_TIMER_TO_ASYNC, payload });
      },
      promoteAsyncTimerToActive(timerId) {
        return dispatch({ type: ACTION_TYPES.PROMOTE_ASYNC_TIMER_TO_ACTIVE, payload: { timerId } });
      },
      updateAsyncTimerTarget(timerId, targetMins) {
        return dispatch({ type: ACTION_TYPES.UPDATE_ASYNC_TIMER_TARGET, payload: { timerId, targetMins } });
      },
      setGeoTracking(enabled) {
        return dispatch({ type: ACTION_TYPES.SET_GEO_TRACKING, payload: enabled });
      },
      setAppUsageConfig(patch) {
        return dispatch({ type: ACTION_TYPES.SET_APP_USAGE_CONFIG, payload: patch });
      },
      setAppUsageSession(session) {
        return dispatch({ type: ACTION_TYPES.SET_APP_USAGE_SESSION, payload: session });
      },
      commitAppUsageEntry(payload) {
        return dispatch({ type: ACTION_TYPES.COMMIT_APP_USAGE_ENTRY, payload });
      },
      setActiveTimerLocation(payload) {
        return dispatch({ type: ACTION_TYPES.SET_ACTIVE_TIMER_LOCATION, payload });
      },
      patchEntryLocation(payload) {
        return dispatch({ type: ACTION_TYPES.PATCH_ENTRY_LOCATION, payload });
      },
      clearAllGeoLocations() {
        return dispatch({ type: ACTION_TYPES.CLEAR_ALL_GEO_LOCATIONS });
      },
      setQuickTilesConfig(config) {
        return dispatch({ type: ACTION_TYPES.SET_QUICK_TILES_CONFIG, payload: config });
      },
      reconcileNativeTimer(reconciled) {
        return dispatch({ type: ACTION_TYPES.RECONCILE_NATIVE_TIMER, payload: reconciled });
      },
      upsertEntry(entry) {
        return dispatch({ type: ACTION_TYPES.UPSERT_ENTRY, payload: entry });
      },
      splitEntry(payload) {
        return dispatch({ type: ACTION_TYPES.SPLIT_ENTRY, payload });
      },
      deleteEntry(id) {
        return dispatch({ type: ACTION_TYPES.DELETE_ENTRY, payload: id });
      },
      addActivity(activity) {
        return dispatch({ type: ACTION_TYPES.ADD_ACTIVITY, payload: activity });
      },
      deleteActivity(id) {
        return dispatch({ type: ACTION_TYPES.DELETE_ACTIVITY, payload: id });
      },
      setCategories(categories) {
        return dispatch({ type: ACTION_TYPES.SET_CATEGORIES, payload: categories });
      },
      mergeCategories({ sourceId, targetId }) {
        return dispatch({ type: ACTION_TYPES.MERGE_CATEGORIES, payload: { sourceId, targetId } });
      },
      mergeActivities({ source, target }) {
        return dispatch({ type: ACTION_TYPES.MERGE_ACTIVITIES, payload: { source, target } });
      },
      saveTag(tagPayload) {
        return dispatch({ type: ACTION_TYPES.SAVE_TAG, payload: tagPayload });
      },
      deleteTag(tagId) {
        return dispatch({ type: ACTION_TYPES.DELETE_TAG, payload: tagId });
      },
      updateEntryTags(entryId, tags) {
        return dispatch({ type: ACTION_TYPES.UPDATE_ENTRY_TAGS, payload: { entryId, tags } });
      },
      updateActiveTimerTags(tags) {
        return dispatch({ type: ACTION_TYPES.UPDATE_ACTIVE_TIMER_TAGS, payload: { tags } });
      },
      updatePausedTimerTags(timerId, tags) {
        return dispatch({ type: ACTION_TYPES.UPDATE_PAUSED_TIMER_TAGS, payload: { timerId, tags } });
      },
      updateAsyncTimerTags(timerId, tags) {
        return dispatch({ type: ACTION_TYPES.UPDATE_ASYNC_TIMER_TAGS, payload: { timerId, tags } });
      },
      saveMilestone(milestonePayload) {
        return dispatch({ type: ACTION_TYPES.SAVE_MILESTONE, payload: milestonePayload });
      },
      deleteMilestone(milestoneId) {
        return dispatch({ type: ACTION_TYPES.DELETE_MILESTONE, payload: milestoneId });
      },
      updateEntryMilestones(entryId, milestones) {
        return dispatch({ type: ACTION_TYPES.UPDATE_ENTRY_MILESTONES, payload: { entryId, milestones } });
      },
      updateActiveTimerMilestones(milestones) {
        return dispatch({ type: ACTION_TYPES.UPDATE_ACTIVE_TIMER_MILESTONES, payload: { milestones } });
      },
      updatePausedTimerMilestones(timerId, milestones) {
        return dispatch({ type: ACTION_TYPES.UPDATE_PAUSED_TIMER_MILESTONES, payload: { timerId, milestones } });
      },
      updateAsyncTimerMilestones(timerId, milestones) {
        return dispatch({ type: ACTION_TYPES.UPDATE_ASYNC_TIMER_MILESTONES, payload: { timerId, milestones } });
      },
      updateEntryReference(entryId, patch) {
        return dispatch({ type: ACTION_TYPES.UPDATE_ENTRY_REFERENCE, payload: { entryId, ...(patch || {}) } });
      },
      updateActiveTimerReferenceLinks(referenceLinks) {
        return dispatch({ type: ACTION_TYPES.UPDATE_ACTIVE_TIMER_REFERENCE_LINKS, payload: { referenceLinks } });
      },
      updatePausedTimerReferenceLinks(timerId, referenceLinks) {
        return dispatch({ type: ACTION_TYPES.UPDATE_PAUSED_TIMER_REFERENCE_LINKS, payload: { timerId, referenceLinks } });
      },
      updateAsyncTimerReferenceLinks(timerId, referenceLinks) {
        return dispatch({ type: ACTION_TYPES.UPDATE_ASYNC_TIMER_REFERENCE_LINKS, payload: { timerId, referenceLinks } });
      },
      saveTemplate(payload) {
        return dispatch({ type: ACTION_TYPES.SAVE_TEMPLATE, payload });
      },
      deleteTemplate(templateId) {
        return dispatch({ type: ACTION_TYPES.DELETE_TEMPLATE, payload: templateId });
      },
      startTemplateRun(payload) {
        return dispatch({ type: ACTION_TYPES.START_TEMPLATE_RUN, payload });
      },
      advanceTemplateRun(payload) {
        return dispatch({ type: ACTION_TYPES.ADVANCE_TEMPLATE_RUN, payload });
      },
      pauseTemplateRun() {
        return dispatch({ type: ACTION_TYPES.PAUSE_TEMPLATE_RUN });
      },
      resumeTemplateRun(payload) {
        return dispatch({ type: ACTION_TYPES.RESUME_TEMPLATE_RUN, payload });
      },
      skipReadyTemplateStep() {
        return dispatch({ type: ACTION_TYPES.SKIP_READY_TEMPLATE_STEP });
      },
      skipUpcomingTemplateStep(stepIndex) {
        return dispatch({ type: ACTION_TYPES.SKIP_UPCOMING_TEMPLATE_STEP, payload: { stepIndex } });
      },
      reorderTemplateRunSteps(fromIndex, toIndex) {
        return dispatch({ type: ACTION_TYPES.REORDER_TEMPLATE_RUN_STEPS, payload: { fromIndex, toIndex } });
      },
      swapCurrentTemplateStep(payload) {
        return dispatch({ type: ACTION_TYPES.SWAP_CURRENT_TEMPLATE_STEP, payload });
      },
      stopTemplateRun() {
        return dispatch({ type: ACTION_TYPES.STOP_TEMPLATE_RUN });
      },
      logTemplateEntries(payload) {
        return dispatch({ type: ACTION_TYPES.LOG_TEMPLATE_ENTRIES, payload });
      },
      setModal(modal) {
        return dispatch({ type: ACTION_TYPES.SET_MODAL, payload: modal });
      },
      closeModal() {
        return dispatch({ type: ACTION_TYPES.CLOSE_MODAL });
      },
      setError(error) {
        return dispatch({ type: ACTION_TYPES.SET_ERROR, payload: error });
      },
      clearError() {
        return dispatch({ type: ACTION_TYPES.CLEAR_ERROR });
      },
      setNotice(notice) {
        return dispatch({ type: ACTION_TYPES.SET_NOTICE, payload: notice });
      },
      clearNotice() {
        return dispatch({ type: ACTION_TYPES.CLEAR_NOTICE });
      },
      pushTrashRecord(record) {
        return dispatch({ type: ACTION_TYPES.PUSH_TRASH_RECORD, payload: record });
      },
      restoreDeletedItem(trashId) {
        return dispatch({ type: ACTION_TYPES.RESTORE_DELETED_ITEM, payload: trashId });
      },
      restoreLastDeleted() {
        return dispatch({ type: ACTION_TYPES.RESTORE_LAST_DELETED });
      },
      purgeTrashItem(trashId) {
        return dispatch({ type: ACTION_TYPES.PURGE_TRASH_ITEM, payload: trashId });
      },
      emptyTrash() {
        return dispatch({ type: ACTION_TYPES.EMPTY_TRASH });
      },
      setAuthUser(user) {
        return dispatch({ type: ACTION_TYPES.SET_AUTH_USER, payload: user });
      },
      clearAuthUser() {
        return dispatch({ type: ACTION_TYPES.CLEAR_AUTH_USER });
      },
      undo() {
        return undo();
      },
      redo() {
        return redo();
      },
    },
  };
}
