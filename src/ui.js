import { formatCategoryPath, getDescendants } from './core/category-tree.js';
import {
  TAG_PHASES,
  TAG_PHASE_LIST,
  TAG_PHASE_LABELS,
  DEFAULT_TAG_COLORS,
  normalizeTagsList,
  upsertTagInList,
  deleteTagFromList,
  ensureTagByLabel,
  normalizeEntryTagRefs,
  toggleEntryTagRef,
  removeEntryTagRef,
  resolveEntryTagItems,
  filterEntriesByTag,
  computeTagStatistics,
} from './core/tags.js';
import {
  MILESTONE_PHASES,
  MILESTONE_PHASE_LIST,
  MILESTONE_PHASE_LABELS,
  DEFAULT_MILESTONE_COLORS,
  normalizeMilestonesList,
  upsertMilestoneInList,
  deleteMilestoneFromList,
  ensureMilestoneByLabel,
  normalizeEntryMilestones,
  addEntryMilestone,
  removeEntryMilestone,
  toggleEntryMilestone,
  resolveEntryMilestoneItems,
  expandEntriesByMilestones,
  filterEntriesByMilestone,
  computeMilestoneStatistics,
} from './core/milestones.js';
import {
  REFERENCE_PHASES,
  REFERENCE_PHASE_LABELS,
  normalizeReferencePhases,
  normalizeReferenceLinks,
  addReferenceLink,
  removeReferenceLink,
  collectAvailableReferenceEntries,
  compareWithReferenceLinks,
} from './core/reference-times.js';
import {
  VALID_COALESCE_GAP_MINS,
  normalizeCoalesceMaxGapMins,
  coalesceNearbyEntries,
} from './core/entry-coalesce.js';
import { createTimeEntry } from './core/time-entry.js';
import {
  createActiveTimer,
  createDelayedStartFields,
  shiftActiveTimerStart,
  setActiveTimerStartTime,
  shiftActiveTimerEnd,
  setActiveTimerEndTime,
  resolveAdjustedTimerEnd,
  resolveLatestChronologicalTimerEnd,
  computePauseSummary,
  resolveAdjustedTimerStart,
  formatPauseTimestamp,
  formatDelayLabel,
  elapsedSeconds,
  elapsedMinutes,
  pauseTimerState,
  resumeTimerState,
  getTimerActiveMs,
} from './core/timer.js';
import { normalizeSavedActivitySteps } from './core/saved-activities.js';
import { today } from './core/time.js';
import { getValue, setValue, STORAGE_KEYS } from './core/storage.js';
import {
  buildExportPayload,
  buildExportCsv,
  parseImportPayload,
  sanitizeExportFilename,
  executeExport,
} from './core/import-export.js';
import { renderCharts, destroyCharts } from './charts/dashboard.js';
import { renderCustomChart } from './charts/custom-charts.js';
import { performCompleteLocalDataReset } from './core/data-reset.js';
import {
  isAppObservationEntry,
  partitionEntriesByKind,
  sanitizeContextUrl,
  extractNavigationDomain,
} from './core/entry-provenance.js';
import { DEFAULT_CATEGORIES } from './core/model.js';
import { trackEvent, trackPageView, initAnalytics } from './core/analytics/analytics.js';
import { hasConsentDecision, isConsentGranted, setConsentStatus } from './core/analytics/consent.js';
import {
  ANALYTICS_EVENTS,
  timerStartedPayload, timerStoppedPayload, timeEntryCreatedPayload, timeEntryUpdatedPayload,
  savedActivityCreatedPayload,
  dashboardPeriodChangedPayload, dataExportedPayload, dataImportedPayload,
  authEventPayload,
  syncEventPayload,
  templateEventPayload,
  itemRestoredPayload,
} from './core/analytics/events.js';
import {
  initBehaviorTracking,
  getBehaviorTracking,
  runPatternDetection,
  getFeatureCandidates,
  getBehaviorDetectionMeta,
} from './core/behavior/index.js';
import { createCategoryBadge } from './core/category-palette.js';
import {
  createCategoryManager,
  renderCategoryEditorModal,
  renderCategoryDeleteConfirmModal,
} from './components/categories/category-manager.js';
import { renderMergeModal } from './components/merge/merge-modal.js';
import { renderTemplateEditorModal, renderTemplateManualLogModal } from './components/templates/template-modal.js';
import { renderTemplateStartPickerModal } from './components/templates/template-start-modal.js';
import { renderActivityProcessHistoryBuilder } from './components/activities/process-history-builder.js';
import { renderGeoPickerModal } from './components/geo/geo-picker-modal.js';
import { renderEntrySplitModal } from './components/entries/entry-split-modal.js';
import {
  renderActivityMapCard,
  mountActivityMap,
  destroyActivityMap,
  buildActivityMapModel,
  resolveActiveStepSequence,
} from './components/map/activity-map.js';
import {
  captureCurrentLocation,
  getGeoPermissionState,
  formatCoordinates,
  normalizeLocation,
  hasEntryGeoLocations,
  resolveEntryGeoLocations,
  stripEntryGeoLocations,
  buildGoogleMapsUrl,
  computeEntryDistanceMeters,
  computeEntrySpeedKmh,
  QUOTA_HELP_URL,
} from './core/geo/index.js';
import {
  attachTooltip,
  createFeatureInfoButton,
  createTooltipController,
} from './core/tooltips.js';
import { isolateModalEvents } from './core/modal-events.js';
import { createRouteManager } from './core/route-manager.js';
import { createErrorManager } from './core/error-manager.js';
import {
  calculateDashboardStats,
  buildDailyAgendaDataset,
  filterEntriesByPeriod,
  filterEntriesByCategorySubtree,
  filterEntriesByActivity,
  filterEntriesByTimeFilter,
  formatTimeFilterLabel,
  collectAvailableActivities,
  compareWithSimilarSessions,
  buildAutomaticSessionComparison,
  formatDuration,
} from './core/statistics.js';
import {
  DASHBOARD_WIDGET_KINDS,
  DASHBOARD_DATA_SOURCE_DEFS,
  DASHBOARD_TIME_GRAIN_DEFS,
  DASHBOARD_TIME_FILTER_PRESETS,
  DASHBOARD_TIME_TOLERANCE_OPTIONS,
  DASHBOARD_WIDGET_PERIOD_DEFS,
  DASHBOARD_PRESETS,
  QUICK_CHART_TEMPLATES,
  BUILTIN_WIDGET_LABELS,
  getDataSourceDef,
  getChartTypeDef,
  getMetricDef,
  getTimeGrainDef,
  getWidgetPeriodDef,
  getCompatibleChartTypes,
  getCompatibleMetrics,
  getDefaultTitleForChart,
  normalizeDashboardConfig,
  applyDashboardPreset,
  addChartWidget,
  updateDashboardWidget,
  duplicateDashboardWidget,
  removeDashboardWidget,
  moveDashboardWidget,
} from './core/dashboard-config.js';
import {
  getUsualCategoryForActivity,
  generatePersonalizedSuggestions,
} from './core/suggestions-engine.js';
import {
  applySuggestionLearning,
  buildHabitEvolution,
  buildSuggestionLearningProfile,
  buildSuggestionQualityMetrics,
  filterSuggestionFeedback,
  normalizeSuggestionFeedback,
  SUGGESTION_LEARNING_MIN_FEEDBACK,
} from './core/suggestion-quality.js';
import {
  searchLaunchableActivities,
  searchLaunchableTemplates,
  searchMatchingCategories,
} from './core/shortcuts-by-category.js';
import { installCategorySelectors } from './category-selector.js';
import {
  installViewportKeyboardManager,
  disableNativeDatalistPopup,
} from './core/viewport-keyboard.js';
import { moveCategory, mergeCategoriesState } from './state/category-actions.js';
import {
  updateActivityAndEntries,
  upsertActivityContent,
  ensureSavedActivity,
  moveActivity,
  mergeActivitiesState,
  collectMergeableActivities,
  findSavedActivityMatch,
  getActivityChildren,
  getActivityRoots,
  wouldActivityCreateCycle,
  formatActivityHierarchyPath,
  computeActivityRollups,
  computeProcessUsageRollups,
  deleteSavedActivityState,
  collectAllActivitiesDirectory,
  filterActivitiesDirectory,
  activityToTemplate,
} from './state/activity-actions.js';
import {
  splitTimeEntryState,
  resolveEntryTimeBounds,
  sortEntriesChronologically,
  getChronologicalLastEntry,
  applyEntryTimeAnchor,
  filterEntriesForList,
  deleteEntriesGroupState,
  updateEntriesGroupCategoryState,
  estimateActivityDuration,
  computeEntryScheduleFromDuration,
  collectParallelActivityCandidates,
} from './state/entry-actions.js';
import {
  createHistoryManager,
  applyUndoableSnapshot,
} from './core/history-manager.js';
import {
  normalizeTemplatesList,
  normalizeActiveTemplateRun,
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
  computeTemplateRunProgress,
  computeTemplateSummary,
  buildEntriesFromTemplate,
  reassignCategoryInTemplates,
  reassignActivityInTemplates,
} from './state/template-actions.js';
import {
  normalizeAsyncTimersList,
  normalizeTargetMins,
  startAsyncTimerInList,
  stopAsyncTimerInList,
  discardAsyncTimerInList,
  demoteActiveTimerToAsync,
  promoteAsyncTimerToActive,
  updateAsyncTimerTargetInList,
  markAsyncTimerAlertedInList,
  computeAsyncTimerProgress,
} from './state/async-timer-actions.js';
import {
  DEFAULT_APP_USAGE_CONFIG,
  normalizeAppUsageConfig,
  normalizeAppUsageSession,
  startAppUsageSession,
  recordAppUsageInteraction,
  tickAppUsageSession,
  toggleAppUsageSessionPause,
  flushAppUsageSessionToEntry,
  computeTodayAppUsageSeconds,
  didAppUsageDateRollover,
} from './state/app-usage-actions.js';
import { buildTodaySummary } from './state/today-summary.js';
import { createGoogleOidcAuth, DRIVE_APPDATA_SCOPE, DRIVE_SYNC_SCOPES } from './core/auth/index.js';
import { syncWithGoogleDrive, createP2PSyncManager } from './core/sync/index.js';
import {
  createPwaInstallController,
  createQuickTilesBridge,
  createDefaultQuickTilesConfig,
  collectAvailableTileActivities,
  normalizeQuickTilesConfig,
  suggestFavoriteQuickTiles,
  assignActivityToQuickTile,
  clearQuickTileSlot,
  toggleQuickTileSlotEnabled,
  setAllowOnLockScreen,
  reconcileNativeTimerSnapshot,
  isSameTimerTarget,
} from './core/mobile/index.js';
import {
  NAV_LAYOUTS,
  NAV_ROUTES,
  PAGES_HUB_ROUTE,
  WIDGET_PAGES,
  isWidgetOrPagesRoute,
  isWidgetPageAvailable,
  getVisibleWidgetPages,
  createDeviceNavigationController,
  resolveRouteShortcutKey,
} from './core/device-navigation.js';
import {
  TRASH_ITEM_KINDS,
  createTrashRecord,
  normalizeTrashList,
  pushTrashRecord,
  pushTrashRecords,
  removeTrashRecord,
  removeTrashRecords,
  filterTrashRecords,
  restoreTrashRecord,
  restoreTrashRecords,
} from './core/trash-manager.js';
import {
  DEFAULT_UI_STATE,
  normalizeUiState,
  mergeUiState,
  normalizeSearchText,
} from './core/ui-state.js';
import {
  filterCommandPaletteItems,
  moveCommandPaletteSelection,
} from './core/command-palette.js';

export function createUI({
  root,
  state,
  stateManager: _stateManager,
  persist: persistRaw,
  saveAuthSession = async () => {},
  clearAuthSession = async () => {},
  getSyncPayload: getSyncPayloadRaw = () => ({
    entries: state.entries,
    activities: state.activities,
    categories: state.categories,
    templates: state.activityTemplates || [],
    tags: state.tags || [],
    milestones: state.milestones || [],
    tombstones: {},
    deviceId: 'local',
  }),
  applyMergedSyncState: applyMergedSyncStateRaw = async (merged) => {
    state.entries = merged.entries;
    state.activities = merged.activities;
    state.categories = merged.categories;
    if (Array.isArray(merged?.templates)) {
      state.activityTemplates = normalizeTemplatesList(merged.templates, state.categories);
    }
    if (Array.isArray(merged?.tags)) {
      state.tags = normalizeTagsList(merged.tags);
    }
    if (Array.isArray(merged?.milestones)) {
      state.milestones = normalizeMilestonesList(merged.milestones);
    }
    await persistRaw?.(state);
  },
  getSyncMeta = () => ({ deviceId: 'local', lastDriveSyncAt: null, driveAutoSync: false, lastP2pSyncAt: null }),
  saveSyncMeta = async (patch) => ({ ...getSyncMeta(), ...patch }),
  resetSyncState: resetSyncStateRaw = null,
  authClient = createGoogleOidcAuth(),
  driveSyncFn = syncWithGoogleDrive,
  p2pManagerFactory = createP2PSyncManager,
  pwaControllerFactory = createPwaInstallController,
  quickTilesBridgeFactory = createQuickTilesBridge,
  deviceNavControllerFactory = createDeviceNavigationController,
  geolocation = typeof navigator !== 'undefined' ? navigator.geolocation : null,
  mountMapFn = mountActivityMap,
  getPersistenceStatus = null,
  onPersistenceChange = null,
}) {
  function syncStateToStateManager() {
    if (!_stateManager?.getState) return;
    const smState = _stateManager.getState();
    if (smState && smState !== state) {
      smState.entries = state.entries;
      smState.activities = state.activities;
      smState.categories = state.categories;
      smState.activityTemplates = state.activityTemplates;
      smState.tags = Array.isArray(state.tags) ? state.tags : [];
      smState.milestones = Array.isArray(state.milestones) ? state.milestones : [];
      smState.deletedItems = state.deletedItems;
      smState.activeTemplateRun = state.activeTemplateRun;
      smState.activeTimer = state.activeTimer;
      smState.pausedTimers = Array.isArray(state.pausedTimers) ? state.pausedTimers : [];
      smState.activeAsyncTimers = state.activeAsyncTimers;
      smState.timerUpdatedAt = state.timerUpdatedAt;
      smState.quickTilesConfig = state.quickTilesConfig;
      smState.geoTrackingEnabled = state.geoTrackingEnabled;
      smState.appUsageConfig = state.appUsageConfig;
      smState.appUsageSession = state.appUsageSession;
      smState.authUser = state.authUser;
      smState.tab = state.tab;
      smState.period = state.period;
      smState.customStart = state.customStart;
      smState.customEnd = state.customEnd;
      smState.shortcutCategoryFilter = state.shortcutCategoryFilter;
      smState.uiState = state.uiState;
      smState.deviceType = state.deviceType;
    }
  }

  function syncStateFromStateManager() {
    if (!_stateManager?.getState) return;
    const smState = _stateManager.getState();
    if (smState && smState !== state) {
      state.entries = smState.entries;
      state.activities = smState.activities;
      state.categories = smState.categories;
      state.activityTemplates = smState.activityTemplates;
      if (Array.isArray(smState.tags)) state.tags = smState.tags;
      if (Array.isArray(smState.milestones)) state.milestones = smState.milestones;
      state.deletedItems = smState.deletedItems;
      state.pausedTimers = Array.isArray(smState.pausedTimers) ? smState.pausedTimers : [];
      state.activeAsyncTimers = smState.activeAsyncTimers;
      state.appUsageConfig = smState.appUsageConfig;
      state.appUsageSession = smState.appUsageSession;
      state.tab = smState.tab;
      state.period = smState.period;
      state.customStart = smState.customStart;
      state.customEnd = smState.customEnd;
      state.shortcutCategoryFilter = smState.shortcutCategoryFilter;
      state.uiState = smState.uiState;
    }
  }

  function dispatchStateAction(fn) {
    syncStateToStateManager();
    return fn?.();
  }

  function updateUiState(patch = {}) {
    state.uiState = mergeUiState(state.uiState, patch);
    if (patch.tab !== undefined) state.tab = state.uiState.tab;
    if (patch.period !== undefined) state.period = state.uiState.period;
    if (patch.customStart !== undefined) state.customStart = state.uiState.customStart;
    if (patch.customEnd !== undefined) state.customEnd = state.uiState.customEnd;
    if (patch.shortcutCategoryFilter !== undefined) {
      state.shortcutCategoryFilter = state.uiState.shortcutCategoryFilter;
    }
    if (_stateManager?.actions?.setUiState) {
      dispatchStateAction(() => _stateManager.actions.setUiState(patch));
    } else {
      persist().catch(() => {});
    }
  }

  const initialPersistSnap = typeof getPersistenceStatus === 'function' ? getPersistenceStatus() : null;
  let persistenceBannerState = {
    hasError: Boolean(initialPersistSnap?.lastError),
    message: initialPersistSnap?.lastError || null,
    retrying: false,
  };
  let unsubscribePersistence = null;

  function reportBackgroundPersistenceError(err, context = 'storage') {
    if (!err || destroyed) return;
    const msg = err?.message || 'Échec de sauvegarde locale (IndexedDB). Vos modifications en mémoire ne sont pas encore enregistrées.';
    persistenceBannerState = {
      hasError: true,
      message: msg,
      retrying: false,
    };
    errorManager.handleError(err, context);
    if (!destroyed) rerender();
  }

  async function persist() {
    try {
      syncStateToStateManager();
      if (typeof persistRaw === 'function') {
        await persistRaw(state);
      }
      persistenceBannerState = { hasError: false, message: null, retrying: false };
    } catch (err) {
      const msg = err?.message || 'Échec de sauvegarde locale (IndexedDB). Vos modifications en mémoire ne sont pas encore enregistrées.';
      persistenceBannerState = { hasError: true, message: msg, retrying: false };
      state.error = msg;
      errorManager.handleError(err, 'storage');
      if (!destroyed) rerender();
      throw err;
    }
  }

  async function persistSafelyForAction(context = 'storage') {
    try {
      await persist();
      return true;
    } catch (err) {
      reportBackgroundPersistenceError(err, context);
      return false;
    }
  }

  function getSyncPayload() {
    syncStateToStateManager();
    return getSyncPayloadRaw();
  }

  async function applyMergedSyncState(merged) {
    syncStateToStateManager();
    await applyMergedSyncStateRaw(merged);
    syncStateFromStateManager();
  }

  state.uiState = normalizeUiState({
    ...state.uiState,
    tab: state.tab || state.uiState?.tab || 'entry',
    period: state.period || state.uiState?.period || '7',
    customStart: state.customStart ?? state.uiState?.customStart ?? null,
    customEnd: state.customEnd ?? state.uiState?.customEnd ?? null,
    shortcutCategoryFilter: state.shortcutCategoryFilter || state.uiState?.shortcutCategoryFilter || 'all',
  });

  let ticker;
  let lastTrackedTab = null;
  let commandPaletteQuery = '';
  let commandPaletteActiveIndex = 0;
  let focusMode = false;
  let focusWakeLock = null;
  const insightsState = {
    running: false,
    lastRunAt: 0,
    lastSignature: null,
    hasCompletedInitialRun: false,
    feedback: [],
    feedbackLoaded: false,
    feedbackLoading: null,
    feedbackWriteQueue: Promise.resolve(),
    feedbackSubmitted: new Set(),
    qualitySource: 'all',
    qualityPeriodDays: '90',
    habitWeeks: 8,
  };
  let authBusy = false;
  let driveSyncBusy = false;
  let syncPanelTab = state.uiState.syncPanelTab || 'drive'; // 'drive' | 'p2p'
  let p2pRole = 'offer'; // 'offer' | 'join'
  let p2pOfferInput = '';
  let p2pAnswerInput = '';
  let reconcileBusy = false;
  let reconcileQueued = false;
  let destroyed = false;
  let mapsQuotaExceeded = false;
  let mapCategoryFilter = state.uiState.mapCategoryFilter || 'all';
  let mapPeriodFilter = state.uiState.mapPeriodFilter || 'global';
  let mapCustomStart = state.uiState.mapCustomStart || null;
  let mapCustomEnd = state.uiState.mapCustomEnd || null;
  let mapPointTypeFilter = state.uiState.mapPointTypeFilter || 'all';
  let mapShowRoutePath = state.uiState.mapShowRoutePath !== undefined ? Boolean(state.uiState.mapShowRoutePath) : true;
  let mapGroupPaths = state.uiState.mapGroupPaths !== undefined ? Boolean(state.uiState.mapGroupPaths) : true;
  let mapGroupByDayLocation = state.uiState.mapGroupByDayLocation !== undefined ? Boolean(state.uiState.mapGroupByDayLocation) : true;
  let mapPathMaxGapMins = Number(state.uiState.mapPathMaxGapMins) || 90;
  let mapSelectedPathId = null;
  let mapSelectedDayDate = null;
  let mapSelectedDayPeriodId = null;
  let mapFocusClusterId = null;
  let mapStepMode = false;
  let mapStepIndex = 0;
  let mapStepCumulative = true;
  let mapStepPlaying = false;
  let mapStepOccurrenceId = null;
  let mapStepPlayTimer = null;
  let dashboardCustomizeOpen = false;
  let manualStartLocationOverride = undefined;
  let manualEndLocationOverride = undefined;
  let manualLocationsOverride = undefined;
  let manualLocationEditingId = null;
  let manualDurationMode = 'range'; // 'range' | 'manual' | 'estimated'
  let manualDurationMins = 30;
  let manualDurationAnchorSide = 'start'; // 'start' | 'end'
  let manualDurationEditingId = null;
  let manualMetaEditingId = null;
  let manualEntryTags = [];
  let manualEntryMilestones = [];
  let manualEntryReferenceLinks = [];
  let manualEntryIsReference = false;
  let manualEntryReferencePhases = [];
  let todaySummaryView = 'grouped'; // 'grouped' | 'timeline' | 'agenda' | 'gantt'
  let todaySummaryExpanded = false;
  let todayAgendaFullDay = false;
  let dashboardAgendaDate = null;
  let dashboardAgendaFullDay = false;
  let compareActivityFilter = 'all';
  let compareTargetEntryId = null;
  let compareMode = 'yesterday'; // 'yesterday' | 'periodAvg'
  let comparePeriod = '30';
  let compareToleranceMins = 60;
  let compareMatchTimeWindow = true;
  let draftSearchTags = [];
  let draftSearchMilestones = [];
  let draftSearchReferenceLinks = [];
  let entriesTagFilter = 'all';
  let entriesTagPhaseFilter = 'all';
  let entriesMilestoneFilter = 'all';
  let entriesMilestonePhaseFilter = 'all';
  let tagsCardPhaseFilter = 'all';
  let entriesQuickAttachId = null;
  let timerQuickAttachOpen = false;
  let pausedQuickAttachId = null;
  let asyncQuickAttachId = null;
  const expandedCoalescedGroupKeys = new Set();
  let entriesDateFilter = 'all'; // 'all' | 'today' | '7d' | 'selected' | 'range'
  let entriesSelectedDate = ''; // YYYY-MM-DD selected in the history calendar
  let entriesDateRangeStart = '';
  let entriesDateRangeEnd = '';
  let entriesCategoryFilter = 'all';
  let entriesActivityFilter = 'all';
  let entriesSearchQuery = '';
  let entriesShowAllUnfiltered = false;
  const selectedEntryIds = new Set();
  let entriesBulkTargetCatId = '';
  let trashSearchQuery = '';
  let trashKindFilter = 'all';
  const selectedTrashIds = new Set();
  let activitySearchQuery = '';
  let searchLaunchMode = 'normal'; // 'normal' | 'pause' | 'parallel'
  let searchCategoryFilter = 'all';
  let searchTargetMins = '';
  let savedActivitiesFilterQuery = '';
  let activitiesCategoryFilter = 'all';
  let activitiesModeFilter = 'all';
  let activitiesContentFilter = 'all';
  let activitiesOriginFilter = 'all';
  let activitiesSortBy = 'hierarchy';
  const collapsedActivityIds = new Set();
  let exportDirectoryHandle = null;
  let lastExportMeta = null;
  let lastCompletedEndPrompt = null;
  let appUsageConfigOpen = false;
  const stoppingTimerIds = new Set();
  const expandedPanels = new Set();
  const ENTRY_CARD_KEYS = ['entry-search', 'entry-timer', 'entry-today', 'entry-manual'];
  const DATA_CARD_KEYS = ['data-card', 'trash-card'];
  let entryExpandedKey = null;
  let prevLaunchedTimerSession = hasLaunchedTimerSession();
  let prevEditingEntryId = state.editingEntryId;
  let dataExpandedKey = 'data-card';
  let isSyncingDeck = false;
  let lastAppUsageInteractionTs = 0;
  let lastAppUsagePersistTs = Date.now();
  let appUsageLeaveInFlight = false;
  let lastAppUsageLeaveTs = 0;
  const fallbackHistoryManager = createHistoryManager({ maxHistory: 50 });
  let geoCaptureState = { startTs: null, status: 'idle' };
  let geoPermissionInfo = { state: 'unknown', inIframe: false, isSecureContext: true };
  const pendingStartEntryByStartTs = new Map();
  let quickTilesCapabilities = {
    supported: false,
    platform: 'web',
    isNative: false,
    apiLevel: 0,
    maxSlots: 6,
    supportsRequestAddTileService: false,
    isDeviceLocked: false,
    isKeyguardSecure: false,
    allowOnLockScreen: true,
    pickerRequiresUnlockOnLockedScreen: true,
    lockScreenChronoSupported: false,
    notificationsEnabled: false,
    notificationPermissionState: 'prompt',
  };
  const nativeListenerHandles = [];

  state.geoTrackingEnabled = Boolean(state.geoTrackingEnabled);
  state.quickTilesConfig = normalizeQuickTilesConfig(state.quickTilesConfig, {
    categories: state.categories,
    activities: state.activities,
    entries: state.entries,
  });
  state.activityTemplates = normalizeTemplatesList(state.activityTemplates, state.categories);
  state.activeTemplateRun = normalizeActiveTemplateRun(state.activeTemplateRun);
  state.deletedItems = normalizeTrashList(state.deletedItems);
  state.appUsageConfig = normalizeAppUsageConfig(state.appUsageConfig, state.categories);
  {
    const nowStartupTs = Date.now();
    const todayStartup = today();
    const existingAppSession = normalizeAppUsageSession(state.appUsageSession);
    if (existingAppSession && existingAppSession.date !== todayStartup) {
      if (state.appUsageConfig.enabled && state.appUsageConfig.autoRecordOnLeave) {
        const leftover = flushAppUsageSessionToEntry(existingAppSession, state.appUsageConfig, {
          nowTs: existingAppSession.lastTickTs || existingAppSession.startTs || nowStartupTs,
          endDate: existingAppSession.date,
          force: false,
        });
        if (leftover.entry) {
          state.entries = [leftover.entry, ...(state.entries || [])];
        }
      }
      state.appUsageSession = state.appUsageConfig.enabled
        ? startAppUsageSession({ nowTs: nowStartupTs, date: todayStartup, startTime: nowTime() })
        : null;
    } else if (state.appUsageConfig.enabled) {
      state.appUsageSession = existingAppSession
        ? {
            ...existingAppSession,
            lastTickTs: nowStartupTs,
            idlePaused: false,
            inputStreakStartTs: null,
            lastInputTs: null,
            inputConfirmed: false,
          }
        : startAppUsageSession({ nowTs: nowStartupTs, date: todayStartup, startTime: nowTime() });
    } else {
      state.appUsageSession = existingAppSession;
    }
  }

  const quickTilesBridge = quickTilesBridgeFactory();

  const pwaController = pwaControllerFactory({
    onChange: () => {
      rerender();
    },
    onInstalled: () => {
      trackEvent(ANALYTICS_EVENTS.PWA_INSTALLED);
      errorManager.notifySuccess('Application installée sur votre appareil !');
      rerender();
    },
  });

  const deviceNavController = deviceNavControllerFactory({
    onChange: (profile) => {
      state.deviceType = profile.deviceType;
      dispatchStateAction(() => _stateManager?.actions?.setDeviceType?.(profile.deviceType));
      rerender();
    },
  });
  state.deviceType = deviceNavController.getProfile().deviceType;
  const viewportKeyboardController = installViewportKeyboardManager({ root });
  const tooltipController = createTooltipController(root);

  const p2pManager = p2pManagerFactory({
    getLocalPayload: getSyncPayload,
    applyMergedPayload: async (merged) => {
      await applyMergedSyncState(merged);
      await saveSyncMeta({ lastP2pSyncAt: new Date().toISOString() });
      trackEvent(ANALYTICS_EVENTS.SYNC_P2P_COMPLETED, syncEventPayload('webrtc_p2p'));
      errorManager.notifySuccess('Synchronisation P2P fusionnée avec succès !');
      rerender();
    },
    onStateChange: () => {
      rerender();
    },
  });

  // Route Manager (Hash Routing & History)
  const routeManager = createRouteManager({
    onRouteChanged: (route) => {
      if (state.tab !== route) {
        if (state.tab === 'entry' && route !== 'entry') {
          lastCompletedEndPrompt = null;
        }
        state.tab = route;
        state.modal = null;
        state.editingEntryId = null;
        state.error = null;
        updateUiState({ tab: route });
        rerender();
      }
    },
    defaultRoute: state.tab || 'entry',
  });
  const initialRoute = routeManager.start();
  if (initialRoute && state.tab !== initialRoute) {
    state.tab = initialRoute;
    state.uiState = mergeUiState(state.uiState, { tab: initialRoute });
  }

  // Error & Notice Manager
  const errorManager = createErrorManager({
    onErrorChanged: ({ error, notice }) => {
      state.error = error?.message || null;
      state.notice = notice;
      if (destroyed || typeof document === 'undefined') return;
      renderNoticeBanner();
    },
  });

  const rerender = () => render();

  function resolvePwaBrowserStatus(snap = pwaController.getSnapshot()) {
    const isWebBrowser = typeof snap.isWebBrowser === 'boolean'
      ? snap.isWebBrowser
      : (!snap.isNative && !snap.isInstalled);
    const isPwaReady = typeof snap.isPwaReady === 'boolean'
      ? snap.isPwaReady
      : isWebBrowser;
    return { isWebBrowser, isPwaReady };
  }

  function getPageVisibilityEnv(navProfile = deviceNavController.getProfile(), snap = pwaController.getSnapshot()) {
    return {
      deviceType: navProfile.deviceType,
      platform: snap.platform,
      isNative: Boolean(snap.isNative),
      nativePlatform: snap.nativePlatform || 'web',
      quickTilesSupported: Boolean(quickTilesCapabilities.supported),
    };
  }

  function formatTimerGeoStatusText(timer, captureStatus) {
    const startLoc = timer?.startLocation || timer?.location;
    if (startLoc) {
      const coords = formatCoordinates(startLoc, 4);
      const acc = Number.isFinite(startLoc.accuracy) ? ` (±${startLoc.accuracy} m)` : '';
      return `📍 Départ : ${coords}${acc}`;
    }
    if (!state.geoTrackingEnabled && captureStatus === 'idle') {
      return '📍 Position non enregistrée';
    }
    if (captureStatus === 'capturing') return '📍 Acquisition GPS démarrage…';
    if (captureStatus === 'policy-blocked') return '📍 GPS bloqué par cet aperçu intégré (iframe)';
    if (captureStatus === 'insecure-origin') return '📍 GPS impossible hors HTTPS';
    if (captureStatus === 'denied') return '📍 Permission GPS refusée (chrono actif)';
    if (captureStatus === 'timeout') return '📍 Délai GPS dépassé (chrono actif)';
    if (captureStatus === 'unsupported') return '📍 GPS indisponible sur cet appareil';
    if (captureStatus === 'unavailable') return '📍 Position temporairement indisponible';
    return '📍 En attente de position';
  }

  function refreshGeoPermissionStateAsync() {
    return getGeoPermissionState({ geolocation })
      .then((info) => {
        if (destroyed || !info) return info;
        const changed =
          geoPermissionInfo.state !== info.state ||
          geoPermissionInfo.inIframe !== info.inIframe ||
          geoPermissionInfo.isSecureContext !== info.isSecureContext;
        geoPermissionInfo = info;
        if (changed && !state.modal && document.activeElement?.tagName !== 'INPUT') {
          rerender();
        }
        return info;
      })
      .catch(() => geoPermissionInfo);
  }

  function syncGeoPermissionFromResult(res) {
    if (!res) return;
    if (res.ok) {
      geoPermissionInfo = { ...geoPermissionInfo, state: 'granted' };
    } else if (
      res.reason === 'denied' ||
      res.reason === 'policy-blocked' ||
      res.reason === 'insecure-origin' ||
      res.reason === 'unsupported'
    ) {
      geoPermissionInfo = { ...geoPermissionInfo, state: res.reason };
    }
  }

  function refreshTimerGeoBadgeDom() {
    const statusEl = root.querySelector('[data-timer-geo-status]');
    if (statusEl && state.activeTimer) {
      statusEl.textContent = formatTimerGeoStatusText(
        state.activeTimer,
        geoCaptureState.startTs === state.activeTimer.startTs ? geoCaptureState.status : 'idle'
      );
    }
  }

  function notifyGeoUnavailable(reason, phaseLabel = 'démarrage') {
    const isNativeRuntime = Boolean(pwaController.getSnapshot().isNative);
    if (reason === 'policy-blocked') {
      errorManager.notifyInfo(
        'Géolocalisation bloquée par l’aperçu intégré (iframe). Ouvrez l’application dans un nouvel onglet pour que le navigateur demande l’autorisation.'
      );
    } else if (reason === 'insecure-origin') {
      errorManager.notifyInfo(
        'La géolocalisation nécessite une adresse sécurisée HTTPS (ou localhost).'
      );
    } else if (reason === 'denied') {
      errorManager.notifyInfo(
        isNativeRuntime
          ? `Permission GPS refusée (${phaseLabel}). Activez la localisation dans les réglages de l’application.`
          : `Permission GPS refusée (${phaseLabel}). Vérifiez l’icône 🔒 dans la barre d’adresse → Position → Autoriser.`
      );
    } else if (reason === 'unsupported') {
      errorManager.notifyInfo(
        'Géolocalisation indisponible sur cet appareil : l’activité est enregistrée sans position.'
      );
    } else if (reason === 'timeout' || reason === 'unavailable') {
      errorManager.notifyInfo(
        `Signal GPS indisponible (${phaseLabel}) : session enregistrée sans ces coordonnées.`
      );
    }
  }

  function captureTimerLocationAsync(targetStartTs, { force = false } = {}) {
    if (!targetStartTs || (!force && !state.geoTrackingEnabled)) {
      return Promise.resolve({ ok: false, location: null, reason: 'disabled' });
    }
    geoCaptureState = { startTs: targetStartTs, status: 'capturing' };
    refreshTimerGeoBadgeDom();

    return captureCurrentLocation({ geolocation }).then(async (res) => {
      if (destroyed) return res;
      syncGeoPermissionFromResult(res);

      if (state.activeTimer && state.activeTimer.startTs === targetStartTs) {
        if (res.ok && res.location) {
          state.activeTimer = {
            ...state.activeTimer,
            startLocation: res.location,
          };
          dispatchStateAction(() => _stateManager?.actions?.setActiveTimerLocation?.({
            startTs: targetStartTs,
            startLocation: res.location,
          }));
          geoCaptureState = { startTs: targetStartTs, status: 'captured' };
          await persist().catch(() => {});
          refreshTimerGeoBadgeDom();
          if (state.tab === 'entry' && !state.modal && document.activeElement?.tagName !== 'INPUT') {
            rerender();
          }
        } else {
          geoCaptureState = { startTs: targetStartTs, status: res.reason || 'unavailable' };
          refreshTimerGeoBadgeDom();
          if (force || res.reason === 'denied' || res.reason === 'policy-blocked' || res.reason === 'insecure-origin') {
            notifyGeoUnavailable(res.reason, 'démarrage');
          }
        }
        return res;
      }

      // If timer already stopped before start GPS resolved, attach startLocation to the recorded entry
      const completedEntryId = pendingStartEntryByStartTs.get(targetStartTs);
      pendingStartEntryByStartTs.delete(targetStartTs);
      if (completedEntryId && res.ok && res.location) {
        let updated = false;
        state.entries = state.entries.map((item) => {
          if (item.id !== completedEntryId) return item;
          updated = true;
          return { ...item, startLocation: res.location };
        });
        if (updated) {
          dispatchStateAction(() => _stateManager?.actions?.patchEntryLocation?.({
            entryId: completedEntryId,
            startLocation: res.location,
          }));
          await persist().catch(() => {});
          if (!state.modal && document.activeElement?.tagName !== 'INPUT') {
            rerender();
          }
        }
      }
      return res;
    });
  }

  function captureEntryEndLocationAsync(entryId, { force = false } = {}) {
    if (!entryId || (!force && !state.geoTrackingEnabled)) {
      return Promise.resolve({ ok: false, location: null, reason: 'disabled' });
    }
    return captureCurrentLocation({ geolocation }).then(async (res) => {
      if (destroyed) return res;
      syncGeoPermissionFromResult(res);
      if (res.ok && res.location) {
        let updated = false;
        state.entries = state.entries.map((item) => {
          if (item.id !== entryId) return item;
          updated = true;
          return { ...item, endLocation: res.location };
        });
        if (updated) {
          dispatchStateAction(() => _stateManager?.actions?.patchEntryLocation?.({
            entryId,
            endLocation: res.location,
          }));
          await persist().catch(() => {});
          if (!state.modal && document.activeElement?.tagName !== 'INPUT') {
            rerender();
          }
        }
      } else if (force || res.reason === 'denied' || res.reason === 'policy-blocked' || res.reason === 'insecure-origin') {
        notifyGeoUnavailable(res.reason, 'arrêt');
      }
      return res;
    });
  }

  function requestGeoPermissionNow({ silentSuccess = false } = {}) {
    // Initiate getCurrentPosition synchronously inside the user gesture so browsers show the permission dialog.
    const targetStartTs = state.activeTimer && !state.activeTimer.startLocation && !state.activeTimer.location
      ? state.activeTimer.startTs
      : null;

    const capturePromise = targetStartTs
      ? captureTimerLocationAsync(targetStartTs, { force: true })
      : captureCurrentLocation({ geolocation });

    return capturePromise.then((res) => {
      if (destroyed) return res;
      syncGeoPermissionFromResult(res);
      if (res.ok && res.location) {
        if (!silentSuccess) {
          errorManager.notifySuccess(`Autorisation GPS accordée (${formatCoordinates(res.location, 4)}).`);
        }
      } else if (!targetStartTs) {
        notifyGeoUnavailable(res.reason || 'unavailable', 'autorisation');
      }
      if (!state.modal && document.activeElement?.tagName !== 'INPUT') {
        rerender();
      }
      return res;
    });
  }

  function recordUndoCheckpoint(label = 'Modification') {
    syncStateToStateManager();
    if (_stateManager?.recordUndoCheckpoint) {
      return _stateManager.recordUndoCheckpoint(label, state);
    }
    return fallbackHistoryManager.push(state, label);
  }

  function getHistoryStatus() {
    if (_stateManager?.getHistoryStatus) {
      return _stateManager.getHistoryStatus();
    }
    return fallbackHistoryManager.getStatus();
  }

  function applyRestoredSnapshotToLocalState(nextState) {
    state.entries = nextState.entries;
    state.activities = nextState.activities;
    state.categories = nextState.categories;
    state.activityTemplates = nextState.activityTemplates;
    state.tags = normalizeTagsList(nextState.tags || []);
    state.milestones = normalizeMilestonesList(nextState.milestones || []);
    state.deletedItems = nextState.deletedItems;
    state.activeTimer = nextState.activeTimer;
    state.activeAsyncTimers = Array.isArray(nextState.activeAsyncTimers) ? nextState.activeAsyncTimers : [];
    state.timerUpdatedAt = nextState.timerUpdatedAt;
    state.activeTemplateRun = nextState.activeTemplateRun;
    if (nextState.quickTilesConfig) state.quickTilesConfig = nextState.quickTilesConfig;
    state.geoTrackingEnabled = Boolean(nextState.geoTrackingEnabled);
    if (nextState.appUsageConfig) state.appUsageConfig = normalizeAppUsageConfig(nextState.appUsageConfig, state.categories);
    if (nextState.uiState) state.uiState = nextState.uiState;
    state.editingEntryId = null;
    state.modal = null;
    state.error = null;
    lastCompletedEndPrompt = null;
  }

  async function performUndo(options = {}) {
    syncStateToStateManager();
    let result = null;
    if (_stateManager?.undo) {
      result = _stateManager.undo(state);
      if (result?.state) applyRestoredSnapshotToLocalState(result.state);
    } else {
      const popped = fallbackHistoryManager.undo(state);
      if (popped) {
        const nextState = applyUndoableSnapshot(state, popped.snapshot);
        applyRestoredSnapshotToLocalState(nextState);
        result = { state: nextState, label: popped.label };
      }
    }
    if (!result) return false;
    await persist();
    await syncQuickTilesToNative();
    pushActiveTimerToNative(state.activeTimer, state.timerUpdatedAt || 0).catch(() => {});
    errorManager.notifyInfo(`Annulé : ${result.label}`);
    if (!options?.keepTodayOpen) {
      entryExpandedKey = 'entry-timer';
    }
    rerender();
    return true;
  }

  async function performRedo() {
    syncStateToStateManager();
    let result = null;
    if (_stateManager?.redo) {
      result = _stateManager.redo(state);
      if (result?.state) applyRestoredSnapshotToLocalState(result.state);
    } else {
      const popped = fallbackHistoryManager.redo(state);
      if (popped) {
        const nextState = applyUndoableSnapshot(state, popped.snapshot);
        applyRestoredSnapshotToLocalState(nextState);
        result = { state: nextState, label: popped.label };
      }
    }
    if (!result) return false;
    await persist();
    await syncQuickTilesToNative();
    pushActiveTimerToNative(state.activeTimer, state.timerUpdatedAt || 0).catch(() => {});
    errorManager.notifyInfo(`Rétabli : ${result.label}`);
    rerender();
    return true;
  }

  async function handleToggleGeoTracking(nextEnabled) {
    const enabled = Boolean(nextEnabled);
    recordUndoCheckpoint('Réglage GPS');
    state.geoTrackingEnabled = enabled;
    dispatchStateAction(() => _stateManager?.actions?.setGeoTracking?.(enabled));

    // Start browser/native permission prompt synchronously inside this user interaction before await persist().
    const permissionRequestPromise = enabled
      ? requestGeoPermissionNow({ silentSuccess: true })
      : null;

    if (enabled) {
      errorManager.notifySuccess('Enregistrement automatique de la position activé.');
    } else {
      errorManager.notifyInfo('Enregistrement automatique de la position désactivé.');
    }

    await persist();
    trackEvent(ANALYTICS_EVENTS.GEO_TRACKING_TOGGLED, { enabled });
    if (permissionRequestPromise) {
      permissionRequestPromise.catch(() => {});
    }
    rerender();
  }

  async function handleClearAllGeoLocations() {
    if (!window.confirm('Supprimer toutes les coordonnées GPS enregistrées ? Vos entrées de temps seront conservées.')) {
      return;
    }
    recordUndoCheckpoint('Suppression des positions GPS');
    state.entries = state.entries.map(stripEntryGeoLocations);
    if (state.activeTimer) {
      const { startLocation: _s, location: _l, ...restTimer } = state.activeTimer;
      state.activeTimer = restTimer;
    }
    manualStartLocationOverride = undefined;
    manualEndLocationOverride = undefined;
    mapFocusClusterId = null;
    dispatchStateAction(() => _stateManager?.actions?.clearAllGeoLocations?.());
    await persist();
    errorManager.notifyInfo('Toutes les coordonnées GPS ont été supprimées.');
    rerender();
  }

  function getAppUsageStatusText(config, session) {
    if (!config?.enabled) return 'Désactivé';
    if (session?.isPaused) return 'En pause';
    if (session?.idlePaused) return 'Inactif (veille)';
    if (!session?.inputConfirmed) return `En attente d’inputs (≥ ${Math.max(1, config.minInputSecs || 5)} s)`;
    return 'Actif';
  }

  function syncAppUsageClockDom() {
    const cfg = normalizeAppUsageConfig(state.appUsageConfig, state.categories);
    const session = normalizeAppUsageSession(state.appUsageSession);
    const activeSecs = Math.floor(Math.max(0, Number(session?.activeMs) || 0) / 1000);
    const todaySecs = computeTodayAppUsageSeconds(state.entries, cfg, session, today());

    const clockEl = root.querySelector('[data-app-usage-clock]');
    if (clockEl) clockEl.textContent = clock(activeSecs);

    const todayEl = root.querySelector('[data-app-usage-today]');
    if (todayEl) todayEl.textContent = clock(todaySecs);

    const statusEl = root.querySelector('[data-app-usage-status]');
    if (statusEl) {
      statusEl.textContent = getAppUsageStatusText(cfg, session);
      statusEl.classList.toggle('is-paused', Boolean(session?.isPaused || session?.idlePaused));
      statusEl.classList.toggle('is-waiting', Boolean(!session?.isPaused && !session?.idlePaused && !session?.inputConfirmed));
    }

    const commitBtn = root.querySelector('[data-behavior-target="app-usage-commit"]');
    if (commitBtn) {
      commitBtn.disabled = !session || (Number(session.activeMs) || 0) < 1000;
    }
  }

  async function handleCommitAppUsageNow({
    force = true,
    silent = false,
    nowTs = Date.now(),
    endDate = today(),
    endTime = nowTime(),
    skipRerender = false,
    sessionOverride = null,
    resetAfterToToday = false,
  } = {}) {
    const cfg = normalizeAppUsageConfig(state.appUsageConfig, state.categories);
    const sourceSession = sessionOverride || state.appUsageSession;
    const res = flushAppUsageSessionToEntry(sourceSession, cfg, {
      nowTs,
      endTime,
      endDate,
      force,
    });

    if (!res.entry) {
      if (resetAfterToToday) {
        state.appUsageSession = startAppUsageSession({ nowTs: Date.now(), date: today(), startTime: nowTime() });
      }
      if (!silent) {
        errorManager.notifyInfo(
          res.reason === 'too-short'
            ? 'Temps actif trop court pour être enregistré (au moins 1 seconde).'
            : `Temps actif inférieur au seuil minimal (${cfg.minRecordMins} min).`
        );
      }
      return res;
    }

    recordUndoCheckpoint(`Enregistrement « ${res.entry.activity} »`);
    state.entries = [res.entry, ...(state.entries || [])];
    state.appUsageSession = resetAfterToToday
      ? startAppUsageSession({ nowTs: Date.now(), date: today(), startTime: nowTime() })
      : res.nextSession;

    const ensured = ensureSavedActivity(
      { activities: state.activities, entries: state.entries, activeTimer: state.activeTimer },
      {
        label: res.entry.activity,
        categoryId: res.entry.categoryId,
        isAsync: true,
      }
    );
    if (ensured.created) {
      state.activities = ensured.activities;
      syncQuickTilesToNative().catch(() => {});
    } else {
      const actIdx = state.activities.findIndex(
        a => String(a.label || a.activity || '').trim().toLowerCase() === res.entry.activity.toLowerCase()
      );
      if (actIdx >= 0) {
        const usedAtIso = new Date(nowTs).toISOString();
        state.activities = state.activities.map((a, idx) =>
          idx === actIdx
            ? { ...a, useCount: (a.useCount || 0) + 1, lastUsedAt: usedAtIso }
            : a
        );
      }
    }

    syncStateToStateManager();
    const saved = await persistSafelyForAction('app-usage');
    if (!saved) {
      return { ...res, persisted: false };
    }
    trackEvent('time_entry_created', timeEntryCreatedPayload({
      durationMinutes: res.durationMinutes,
      hasCategory: Boolean(res.entry.categoryId),
      viaTimer: true,
      hasLocation: false,
    }));
    if (!silent) {
      errorManager.notifySuccess(
        `Temps actif « ${res.entry.activity} » enregistré (${formatDuration(res.durationMinutes, { durationSecs: res.entry.durationSecs })}).`
      );
    }
    if (!skipRerender) {
      rerender();
    }
    return res;
  }

  async function handleToggleAppUsageTracking(nextEnabled) {
    const enabled = Boolean(nextEnabled);
    const prevCfg = normalizeAppUsageConfig(state.appUsageConfig, state.categories);
    recordUndoCheckpoint('Réglage temps actif application');

    if (!enabled && prevCfg.autoRecordOnLeave && state.appUsageSession) {
      const minMs = Math.max(1, prevCfg.minRecordMins) * 60_000;
      if ((state.appUsageSession.activeMs || 0) >= minMs) {
        await handleCommitAppUsageNow({ force: false, silent: true, skipRerender: true });
      }
    }

    const nextConfig = normalizeAppUsageConfig({ ...prevCfg, enabled }, state.categories);
    state.appUsageConfig = nextConfig;
    const nowTs = Date.now();
    if (enabled) {
      const existing = normalizeAppUsageSession(state.appUsageSession);
      state.appUsageSession = existing && existing.date === today()
        ? {
            ...existing,
            lastTickTs: nowTs,
            isPaused: false,
            idlePaused: false,
            inputStreakStartTs: null,
            lastInputTs: null,
            inputConfirmed: false,
          }
        : startAppUsageSession({ nowTs, date: today(), startTime: nowTime() });
    } else if (state.appUsageSession) {
      state.appUsageSession = {
        ...state.appUsageSession,
        isPaused: true,
        idlePaused: false,
        inputStreakStartTs: null,
        lastInputTs: null,
        inputConfirmed: false,
      };
    }

    dispatchStateAction(() => _stateManager?.actions?.setAppUsageConfig?.(nextConfig));
    const saved = await persistSafelyForAction('app-usage');
    if (saved) {
      if (enabled) {
        errorManager.notifySuccess('Suivi automatique du temps actif sur l’application activé.');
      } else {
        errorManager.notifyInfo('Suivi automatique du temps actif sur l’application désactivé.');
      }
    }
    rerender();
  }

  async function handleToggleAppUsagePause() {
    const cfg = normalizeAppUsageConfig(state.appUsageConfig, state.categories);
    if (!cfg.enabled) return;
    const nowTs = Date.now();
    state.appUsageSession = toggleAppUsageSessionPause(state.appUsageSession, undefined, nowTs);
    dispatchStateAction(() => _stateManager?.actions?.setAppUsageSession?.(state.appUsageSession));
    const saved = await persistSafelyForAction('app-usage');
    if (saved) {
      errorManager.notifyInfo(
        state.appUsageSession.isPaused
          ? 'Suivi du temps actif mis en pause.'
          : 'Suivi du temps actif repris.'
      );
    }
    rerender();
  }

  async function handleSaveAppUsageConfig(patch = {}) {
    recordUndoCheckpoint('Paramètres temps actif application');
    const nextConfig = normalizeAppUsageConfig(
      { ...state.appUsageConfig, ...patch },
      state.categories
    );
    state.appUsageConfig = nextConfig;
    dispatchStateAction(() => _stateManager?.actions?.setAppUsageConfig?.(nextConfig));
    const saved = await persistSafelyForAction('app-usage');
    if (saved) {
      errorManager.notifySuccess(`Paramètres enregistrés (« ${nextConfig.activity} »).`);
    }
    rerender();
  }

  function runAppUsageTick(nowMs = Date.now()) {
    const cfg = normalizeAppUsageConfig(state.appUsageConfig, state.categories);
    if (!cfg.enabled) return;

    if (didAppUsageDateRollover(state.appUsageSession, nowMs)) {
      const prevSession = state.appUsageSession;
      const minMs = Math.max(1, cfg.minRecordMins) * 60_000;
      const freshSession = startAppUsageSession({ nowTs: nowMs, date: today(), startTime: nowTime() });
      state.appUsageSession = freshSession;
      if (cfg.autoRecordOnLeave && (prevSession?.activeMs || 0) >= minMs) {
        handleCommitAppUsageNow({
          force: false,
          silent: true,
          nowTs: prevSession.lastTickTs || nowMs,
          endDate: prevSession.date,
          endTime: '23:59',
          sessionOverride: prevSession,
          resetAfterToToday: true,
        }).catch((err) => reportBackgroundPersistenceError(err, 'app-usage'));
        return;
      }
      persist().catch((err) => reportBackgroundPersistenceError(err, 'app-usage'));
    }

    const isVisible = typeof document === 'undefined' ? true : document.visibilityState !== 'hidden';
    const prevIdlePaused = Boolean(state.appUsageSession?.idlePaused);
    const prevConfirmed = Boolean(state.appUsageSession?.inputConfirmed);
    const tick = tickAppUsageSession(state.appUsageSession, {
      nowTs: nowMs,
      isVisible,
      idleTimeoutSecs: cfg.idleTimeoutSecs,
      minInputSecs: cfg.minInputSecs,
    });
    state.appUsageSession = tick.session;

    if (tick.becameIdle && cfg.autoRecordOnLeave) {
      const minMs = Math.max(1, cfg.minRecordMins) * 60_000;
      if (tick.activeMs >= minMs) {
        handleCommitAppUsageNow({ force: false, silent: true, nowTs: nowMs }).catch((err) =>
          reportBackgroundPersistenceError(err, 'app-usage')
        );
        return;
      }
    }

    const becameIdleNow = tick.session.idlePaused && !prevIdlePaused;
    const lostConfirmation = prevConfirmed && !tick.session.inputConfirmed;
    if (becameIdleNow || lostConfirmation || (!tick.session.isPaused && !tick.session.idlePaused && isVisible && nowMs - lastAppUsagePersistTs >= 15000)) {
      lastAppUsagePersistTs = nowMs;
      persist().catch((err) => reportBackgroundPersistenceError(err, 'app-usage'));
    }
    syncAppUsageClockDom(nowMs);
  }

  function openCategoryCreateModal(parentId = null) {
    const parentCategory = parentId ? state.categories.find(c => c.id === parentId) : null;
    state.modal = {
      type: 'custom-category-editor',
      mode: 'create',
      categoryId: null,
      parentId: parentId || null,
      label: '',
      color: parentCategory?.color || null,
    };
    state.error = null;
    rerender();
  }

  function openCategoryEditModal(categoryId) {
    const existing = state.categories.find(c => c.id === categoryId);
    if (!existing) return;
    state.modal = {
      type: 'custom-category-editor',
      mode: 'edit',
      categoryId: existing.id,
      parentId: existing.parentId ?? null,
      label: existing.label || '',
      color: existing.color || null,
    };
    state.error = null;
    rerender();
  }

  function resolveActivityContentPair(activityName, categoryId = null, activityId = null) {
    const match = findSavedActivityMatch(state.activities, {
      activityId,
      label: activityName,
      categoryId,
    });
    return {
      content: typeof match?.content === 'string' ? match.content.trim() : '',
      startContent: typeof match?.startContent === 'string' ? match.startContent.trim() : '',
      endContent: typeof match?.endContent === 'string' ? match.endContent.trim() : '',
    };
  }

  function openActivityProcessStartModal(activityRecord, options = {}) {
    const template = activityToTemplate(activityRecord, state.categories);
    if (!template || !template.steps.length) return false;
    state.modal = {
      type: 'activity-process-start-picker',
      activityId: activityRecord.id,
      template,
      startIndex: 0,
      options,
    };
    state.error = null;
    rerender();
    return true;
  }

  function findProcessActivityCandidate({ activityId = null, label = '', categoryId = null } = {}) {
    const matched = findSavedActivityMatch(state.activities, { activityId, label, categoryId });
    if (!matched || !Array.isArray(matched.steps) || matched.steps.length === 0) return null;
    return matched;
  }

  async function startActivityProcessRun(activityRecord, options = {}) {
    const tpl = activityToTemplate(activityRecord, state.categories);
    if (!tpl || !Array.isArray(tpl.steps) || !tpl.steps.length) return false;
    try {
      const preview = startTemplateRun(tpl, {
        startedAt: new Date().toISOString(),
        startIndex: options?.startIndex ?? 0,
        steps: Array.isArray(options?.steps) && options.steps.length ? options.steps : null,
        allTemplates: state.activityTemplates || [],
      });
      const previewCatId = preview.firstStep?.categoryId;
      if (!state.categories || !state.categories.length) {
        errorManager.handleError(new Error('Impossible de lancer ce processus : aucune catégorie disponible.'), 'template');
        rerender();
        return false;
      }
      if (!previewCatId || !state.categories.some(c => c.id === previewCatId)) {
        state.modal = {
          type: 'select-category-for-timer',
          pendingLaunch: {
            kind: 'activity-process',
            activityId: activityRecord.id,
            activity: preview.firstStep?.activity || tpl.name,
            options,
          },
        };
        rerender();
        return false;
      }
      if (state.activeTimer && !options?.pauseCurrent && !options?.stopCurrent && !options?.confirmedAbandon) {
        state.modal = {
          type: 'timer-transition-conflict',
          confirmAbandonStep: false,
          nextRequest: {
            kind: 'activity-process',
            activityId: activityRecord.id,
            activity: tpl.name,
            options,
          },
        };
        rerender();
        return false;
      }

      recordUndoCheckpoint(`Lancement processus « ${tpl.name} »`);
      const nowTs = Date.now();
      const clockNow = nowTime();
      const currentDay = today();
      let closedEntryId = null;
      if (state.activeTimer) {
        if (options?.pauseCurrent) {
          pushActiveTimerToPausedStack(nowTs);
        } else if (options?.stopCurrent) {
          const closed = recordRunningTimerIntoEntries(nowTs, clockNow);
          closedEntryId = closed?.entry?.id || null;
        }
      }

      const { run, firstStep } = startTemplateRun(tpl, {
        startedAt: new Date(nowTs).toISOString(),
        startIndex: options?.startIndex ?? 0,
        steps: Array.isArray(options?.steps) && options.steps.length ? options.steps : null,
        allTemplates: state.activityTemplates || [],
      });
      const processId = activityRecord.id;
      const processName = String(activityRecord.label || activityRecord.activity || tpl.name).trim();
      const processRunId = crypto.randomUUID();
      run.processId = processId;
      run.processName = processName;
      run.processRunId = processRunId;
      const contents = resolveActivityContentPair(firstStep.activity, firstStep.categoryId);
      state.activeTimer = createActiveTimer({
        activity: firstStep.activity,
        categoryId: firstStep.categoryId,
        date: currentDay,
        startTime: clockNow,
        startTs: nowTs,
        content: contents.content,
        startContent: contents.startContent,
        endContent: contents.endContent,
        timerGroupId: getPausedTimerGroupId(),
        processId,
        processName,
        processRunId,
        processStepId: firstStep.id,
        processStepIndex: run.currentIndex,
      });
      lastCompletedEndPrompt = null;
      state.timerUpdatedAt = nowTs;
      state.activeTemplateRun = run;
      state.error = null;
      options?.onStarted?.();

      if (state.geoTrackingEnabled) {
        if (closedEntryId) captureEntryEndLocationAsync(closedEntryId);
        captureTimerLocationAsync(nowTs);
      }
      const saved = await persistSafelyForAction('template');
      if (!saved) return false;
      if (!options?.keepTodayOpen) {
        entryExpandedKey = 'entry-timer';
      }
      pushActiveTimerToNative(state.activeTimer, nowTs).catch(() => {});
      trackEvent(
        ANALYTICS_EVENTS.TEMPLATE_STARTED,
        templateEventPayload({ stepCount: run.steps.length })
      );
      trackEvent('timer_started', timerStartedPayload({
        hasCategory: Boolean(firstStep.categoryId),
        hasLocation: Boolean(state.geoTrackingEnabled),
      }));
      errorManager.notifySuccess(
        `Processus « ${tpl.name} » lancé — Étape 1/${run.steps.length} : ${firstStep.activity}`
      );
      rerender();
      return true;
    } catch (err) {
      errorManager.handleError(err, 'template');
      rerender();
      return false;
    }
  }

  function openActivityCreateModal(categoryId = null, parentId = null) {
    if (parentId) {
      openActivityCreateMode('sub', categoryId, parentId);
      return;
    }
    state.modal = { type: 'activity-create-mode', categoryId: categoryId || null };
    state.error = null;
    rerender();
  }

  function openActivityCreateMode(creationMode, categoryId = null, parentId = null) {
    const parentAct = parentId ? state.activities.find(a => a.id === parentId) : null;
    state.modal = {
      type: 'activity',
      mode: 'create',
      creationMode: creationMode === 'sub' ? 'sub' : 'main',
      categoryId: categoryId ?? parentAct?.categoryId ?? state.categories[0]?.id ?? null,
      parentId: parentAct?.id || null,
      content: '',
      startContent: '',
      endContent: '',
      isAsync: false,
      defaultTargetMins: '',
      steps: [],
    };
    state.error = null;
    rerender();
  }

  function renderActivityContentPreview(
    { content = '', startContent = '', endContent = '' } = {},
    { className = 'entry-meta activity-content-preview' } = {}
  ) {
    const cleanAlways = typeof content === 'string' ? content.trim() : '';
    const cleanStart = typeof startContent === 'string' ? startContent.trim() : '';
    const cleanEnd = typeof endContent === 'string' ? endContent.trim() : '';
    if (!cleanAlways && !cleanStart && !cleanEnd) return null;

    const wrap = node('div', className);
    const items = [
      cleanAlways ? { kind: 'always', prefix: 'Contenu', text: cleanAlways } : null,
      cleanStart ? { kind: 'start', prefix: 'Début', text: cleanStart } : null,
      cleanEnd ? { kind: 'end', prefix: 'Fin', text: cleanEnd } : null,
    ].filter(Boolean);

    for (const item of items) {
      const line = node('div', 'activity-content-preview-line');
      line.dataset.activityContentKind = item.kind;
      line.append(
        node('span', 'activity-content-prefix', `${item.prefix} : `),
        document.createTextNode(item.text)
      );
      wrap.appendChild(line);
    }
    return wrap;
  }

  function openActivityEditModal({ activityId = null, label = '', categoryId = null } = {}) {
    const saved = activityId
      ? (state.activities || []).find(item => item?.id === activityId)
      : findSavedActivityMatch(state.activities, { activityId, label, categoryId });
    const normLabel = String(label || saved?.label || '').trim().toLowerCase();
    const matchingEntry = !saved && normLabel
      ? (state.entries || []).find(e =>
          String(e?.activity || '').trim().toLowerCase() === normLabel
          && (categoryId == null || (e?.categoryId ?? null) === (categoryId ?? null))
          && (e?.content || e?.startContent || e?.endContent)
        ) || (state.entries || []).find(e =>
          String(e?.activity || '').trim().toLowerCase() === normLabel
          && (e?.content || e?.startContent || e?.endContent)
        )
      : null;
    state.modal = {
      type: 'activity',
      mode: 'edit',
      activityId: activityId || saved?.id || null,
      oldLabel: label || saved?.label || '',
      oldCategoryId: categoryId ?? saved?.categoryId ?? null,
      label: label || saved?.label || '',
      categoryId: categoryId ?? saved?.categoryId ?? null,
      parentId: saved?.parentId || null,
      content: saved?.content || matchingEntry?.content || '',
      startContent: saved?.startContent || matchingEntry?.startContent || '',
      endContent: saved?.endContent || matchingEntry?.endContent || '',
      isAsync: Boolean(saved?.isAsync),
      defaultTargetMins: saved?.defaultTargetMins ? String(saved.defaultTargetMins) : '',
      steps: normalizeSavedActivitySteps(saved?.steps, state.categories),
    };
    state.error = null;
    rerender();
  }

  async function handleMoveCategory(categoryId, newParentId = null) {
    try {
      const movedCat = state.categories.find(c => c.id === categoryId);
      const targetParent = newParentId ? state.categories.find(c => c.id === newParentId) : null;
      recordUndoCheckpoint(`Déplacement « ${movedCat?.label || 'Catégorie'} »`);
      state.categories = moveCategory(state.categories, categoryId, newParentId ?? null);
      await persist();
      trackEvent('category_moved');
      errorManager.notifySuccess(
        targetParent
          ? `« ${movedCat?.label || 'Catégorie'} » déplacée dans « ${targetParent.label} ».`
          : `« ${movedCat?.label || 'Catégorie'} » placée en catégorie racine.`
      );
      rerender();
    } catch (err) {
      errorManager.handleError(err, 'category');
      rerender();
    }
  }

  async function handleMoveActivity(payload) {
    try {
      recordUndoCheckpoint(`Déplacement « ${payload?.label || 'Activité'} »`);
      const nextSlice = moveActivity(
        {
          activities: state.activities,
          entries: state.entries,
          activeTimer: state.activeTimer,
        },
        payload
      );
      state.activities = nextSlice.activities;
      state.entries = nextSlice.entries;
      state.activeTimer = nextSlice.activeTimer;
      await persist();
      syncQuickTilesToNative();
      trackEvent('saved_activity_moved');
      const targetCat = payload?.newCategoryId
        ? state.categories.find(c => c.id === payload.newCategoryId)
        : null;
      errorManager.notifySuccess(
        targetCat
          ? `« ${payload.label} » déplacée dans « ${targetCat.label} ».`
          : `« ${payload.label} » placée dans Sans catégorie.`
      );
      rerender();
    } catch (err) {
      errorManager.handleError(err, 'activity');
      rerender();
    }
  }

  function openMergeModal({
    mode = 'categories',
    sourceCategoryId = null,
    targetCategoryId = null,
    sourceActivityKey = null,
    targetActivityKey = null,
  } = {}) {
    state.modal = {
      type: 'merge-items',
      mode: mode === 'activities' ? 'activities' : 'categories',
      sourceCategoryId,
      targetCategoryId,
      sourceActivityKey,
      targetActivityKey,
    };
    state.error = null;
    rerender();
  }

  async function handleMergeCategories({ sourceId, targetId }) {
    try {
      const merged = mergeCategoriesState(state, { sourceId, targetId });
      recordUndoCheckpoint(`Fusion « ${merged.summary.sourceLabel} »`);
      if (_stateManager?.actions?.mergeCategories && _stateManager?.getState) {
        const smState = _stateManager.getState();
        if (smState !== state) {
          Object.assign(smState, {
            categories: state.categories,
            entries: state.entries,
            activities: state.activities,
            activityTemplates: state.activityTemplates,
            activeTimer: state.activeTimer,
            quickTilesConfig: state.quickTilesConfig,
            timerUpdatedAt: state.timerUpdatedAt,
          });
        }
        const nextSm = _stateManager.actions.mergeCategories({ sourceId, targetId });
        state.categories = nextSm.categories;
        state.entries = nextSm.entries;
        state.activities = nextSm.activities;
        state.activityTemplates = nextSm.activityTemplates;
        state.activeTimer = nextSm.activeTimer;
        state.quickTilesConfig = nextSm.quickTilesConfig;
        state.timerUpdatedAt = nextSm.timerUpdatedAt;
      } else {
        state.categories = merged.categories;
        state.entries = merged.entries;
        state.activities = merged.activities;
        state.activityTemplates = reassignCategoryInTemplates(state.activityTemplates, sourceId, targetId);
        state.activeTimer = merged.activeTimer;
        if (merged.quickTilesConfig) state.quickTilesConfig = merged.quickTilesConfig;
        if (merged.summary.affectsActiveTimer) {
          state.timerUpdatedAt = Math.max(Date.now(), (Number(state.timerUpdatedAt) || 0) + 1);
        }
      }
      state.modal = null;
      state.error = null;
      await persist();
      await syncQuickTilesToNative();
      if (merged.summary.affectsActiveTimer) {
        pushActiveTimerToNative(state.activeTimer, state.timerUpdatedAt).catch(() => {});
      }
      trackEvent(ANALYTICS_EVENTS.CATEGORY_MERGED, {
        entries_count: merged.summary.entriesCount,
        activities_count: merged.summary.savedActivitiesCount,
      });
      errorManager.notifySuccess(
        `« ${merged.summary.sourceLabel} » fusionnée dans « ${merged.summary.targetLabel} » (${merged.summary.entriesCount} session${merged.summary.entriesCount > 1 ? 's' : ''} transférée${merged.summary.entriesCount > 1 ? 's' : ''}).`
      );
      rerender();
    } catch (err) {
      errorManager.handleError(err, 'merge');
      rerender();
    }
  }

  async function handleMergeActivities({ source, target }) {
    try {
      const merged = mergeActivitiesState(state, { source, target });
      recordUndoCheckpoint(`Fusion « ${merged.summary.sourceLabel} »`);
      if (_stateManager?.actions?.mergeActivities && _stateManager?.getState) {
        const smState = _stateManager.getState();
        if (smState !== state) {
          Object.assign(smState, {
            categories: state.categories,
            entries: state.entries,
            activities: state.activities,
            activityTemplates: state.activityTemplates,
            activeTimer: state.activeTimer,
            quickTilesConfig: state.quickTilesConfig,
            timerUpdatedAt: state.timerUpdatedAt,
          });
        }
        const nextSm = _stateManager.actions.mergeActivities({ source, target });
        state.activities = nextSm.activities;
        state.entries = nextSm.entries;
        state.activityTemplates = nextSm.activityTemplates;
        state.activeTimer = nextSm.activeTimer;
        state.quickTilesConfig = nextSm.quickTilesConfig;
        state.timerUpdatedAt = nextSm.timerUpdatedAt;
      } else {
        state.activities = merged.activities;
        state.entries = merged.entries;
        state.activityTemplates = reassignActivityInTemplates(
          state.activityTemplates,
          { label: merged.summary.sourceLabel, categoryId: merged.summary.sourceCategoryId },
          { label: merged.summary.targetLabel, categoryId: merged.summary.targetCategoryId }
        );
        state.activeTimer = merged.activeTimer;
        if (merged.quickTilesConfig) state.quickTilesConfig = merged.quickTilesConfig;
        if (merged.summary.affectsActiveTimer) {
          state.timerUpdatedAt = Math.max(Date.now(), (Number(state.timerUpdatedAt) || 0) + 1);
        }
      }
      state.modal = null;
      state.error = null;
      await persist();
      await syncQuickTilesToNative();
      if (merged.summary.affectsActiveTimer) {
        pushActiveTimerToNative(state.activeTimer, state.timerUpdatedAt).catch(() => {});
      }
      trackEvent(ANALYTICS_EVENTS.SAVED_ACTIVITY_MERGED, {
        entries_count: merged.summary.entriesCount,
      });
      errorManager.notifySuccess(
        `« ${merged.summary.sourceLabel} » fusionnée dans « ${merged.summary.targetLabel} » (${merged.summary.entriesCount} session${merged.summary.entriesCount > 1 ? 's' : ''} mise${merged.summary.entriesCount > 1 ? 's' : ''} à jour).`
      );
      rerender();
    } catch (err) {
      errorManager.handleError(err, 'merge');
      rerender();
    }
  }

  function openTemplateCreateModal({ sourceMode = 'manual' } = {}) {
    state.modal = {
      type: 'template-editor',
      sourceMode: sourceMode === 'history' ? 'history' : 'manual',
      templateId: null,
    };
    state.error = null;
    rerender();
  }

  function openTemplateEditModal(templateId) {
    state.modal = {
      type: 'template-editor',
      sourceMode: 'manual',
      templateId,
    };
    state.error = null;
    rerender();
  }

  function openTemplateManualLogModal(templateId) {
    state.modal = {
      type: 'template-manual-log',
      templateId,
    };
    state.error = null;
    rerender();
  }

  function openTemplateStartModal(templateId) {
    state.modal = {
      type: 'template-start-picker',
      templateId,
      startIndex: 0,
    };
    state.error = null;
    rerender();
  }

  function openEntrySplitModal(entryId) {
    const target = (state.entries || []).find(e => e.id === entryId);
    if (!target) return;
    const bounds = resolveEntryTimeBounds(target);
    if (!bounds.valid || bounds.totalMins < 2) {
      errorManager.handleError(
        new Error('Cette session est trop courte pour être coupée (minimum 2 minutes).'),
        'entry'
      );
      rerender();
      return;
    }
    state.modal = {
      type: 'entry-split',
      entryId,
    };
    state.error = null;
    rerender();
  }

  async function handleSplitEntry(payload) {
    try {
      const target = (state.entries || []).find(e => e.id === payload?.entryId);
      if (!target) {
        throw new Error('Session introuvable.');
      }
      recordUndoCheckpoint(`Découpage « ${target.activity} »`);
      const splitRes = splitTimeEntryState(
        {
          entries: state.entries,
          activities: state.activities,
          activeTimer: state.activeTimer,
        },
        payload
      );
      state.entries = splitRes.entries;
      state.activities = splitRes.activities;
      state.activeTimer = splitRes.activeTimer;
      if (state.editingEntryId === payload?.entryId) {
        state.editingEntryId = null;
      }
      state.modal = null;
      state.error = null;
      syncCollectionRefsToStateManager();
      await persist();
      if (splitRes.createdActivity) {
        syncQuickTilesToNative();
        trackEvent('saved_activity_created');
      }
      trackEvent('time_entry_split', {
        part1_mins: splitRes.firstEntry.mins,
        part2_mins: splitRes.secondEntry.mins,
      });
      errorManager.notifySuccess(
        `Session coupée : « ${splitRes.firstEntry.activity} » (${formatDuration(splitRes.firstEntry.mins)}) et « ${splitRes.secondEntry.activity} » (${formatDuration(splitRes.secondEntry.mins)}).`
      );
      rerender();
    } catch (err) {
      errorManager.handleError(err, 'entry');
      rerender();
    }
  }

  async function handleStartTemplateRunWithOptions(templateId, startIndex = 0, customSteps = null, options = {}) {
    const template = (state.activityTemplates || []).find(t => t.id === templateId);
    if (!template) return false;

    try {
      const preview = startTemplateRun(template, {
        startedAt: new Date().toISOString(),
        startIndex,
        steps: Array.isArray(customSteps) && customSteps.length ? customSteps : null,
        allTemplates: state.activityTemplates || [],
      });
      const previewCatId = preview.firstStep?.categoryId;
      if (!state.categories || !state.categories.length) {
        errorManager.handleError(new Error('Impossible de lancer ce gabarit : aucune catégorie disponible.'), 'template');
        rerender();
        return false;
      }
      if (!previewCatId || !state.categories.some(c => c.id === previewCatId)) {
        state.modal = {
          type: 'select-category-for-timer',
          pendingLaunch: {
            kind: 'template-options',
            templateId,
            startIndex,
            customSteps,
            options,
            activity: preview.firstStep?.activity || template.name,
          },
        };
        rerender();
        return false;
      }
      if (state.activeTimer && !options?.pauseCurrent && !options?.stopCurrent && !options?.confirmedAbandon) {
        state.modal = {
          type: 'timer-transition-conflict',
          confirmAbandonStep: false,
          nextRequest: {
            kind: 'template-options',
            templateId,
            startIndex,
            customSteps,
            options,
            activity: template.name,
          },
        };
        rerender();
        return false;
      }

      recordUndoCheckpoint(`Lancement gabarit « ${template.name} »`);
      const nowTs = Date.now();
      const clockNow = nowTime();
      const currentDay = today();

      let closedEntryId = null;
      if (state.activeTimer) {
        if (options?.pauseCurrent) {
          pushActiveTimerToPausedStack(nowTs);
        } else if (options?.stopCurrent) {
          const closed = recordRunningTimerIntoEntries(nowTs, clockNow);
          closedEntryId = closed?.entry?.id || null;
        }
      }

      const { run, firstStep } = startTemplateRun(template, {
        startedAt: new Date(nowTs).toISOString(),
        startIndex,
        steps: Array.isArray(customSteps) && customSteps.length ? customSteps : null,
        allTemplates: state.activityTemplates || [],
      });
      const contents = resolveActivityContentPair(firstStep.activity, firstStep.categoryId);
      state.activeTimer = createActiveTimer({
        activity: firstStep.activity,
        categoryId: firstStep.categoryId,
        date: currentDay,
        startTime: clockNow,
        startTs: nowTs,
        content: contents.content,
        startContent: contents.startContent,
        endContent: contents.endContent,
        timerGroupId: getPausedTimerGroupId() || state.activeTimer?.timerGroupId || null,
      });
      lastCompletedEndPrompt = null;
      state.timerUpdatedAt = nowTs;
      state.activeTemplateRun = run;
      state.activityTemplates = recordTemplateUse(state.activityTemplates || [], template.id, nowTs);
      state.error = null;

      if (state.geoTrackingEnabled) {
        if (closedEntryId) captureEntryEndLocationAsync(closedEntryId);
        captureTimerLocationAsync(nowTs);
      }
      const saved = await persistSafelyForAction('template');
      if (!saved) return false;
      entryExpandedKey = 'entry-timer';
      pushActiveTimerToNative(state.activeTimer, nowTs).catch(() => {});
      trackEvent(
        ANALYTICS_EVENTS.TEMPLATE_STARTED,
        templateEventPayload({ stepCount: run.steps.length })
      );
      trackEvent('timer_started', timerStartedPayload({
        hasCategory: Boolean(firstStep.categoryId),
        hasLocation: Boolean(state.geoTrackingEnabled),
      }));
      errorManager.notifySuccess(
        `Gabarit « ${template.name} » lancé — Étape ${run.currentIndex + 1}/${run.steps.length} : ${firstStep.activity}`
      );
      routeManager.navigate('entry');
      entryExpandedKey = 'entry-timer';
      rerender();
      return true;
    } catch (err) {
      errorManager.handleError(err, 'template');
      rerender();
      return false;
    }
  }

  async function handleSaveTemplate({ id = null, name, steps, fromHistory = false, isEdit = false }) {
    try {
      recordUndoCheckpoint(isEdit ? 'Modification de gabarit' : 'Création de gabarit');
      const saved = saveActivityTemplate(
        state.activityTemplates || [],
        { id, name, steps },
        state.categories
      );
      state.activityTemplates = saved.templates;
      if (_stateManager?.getState) {
        const smState = _stateManager.getState();
        if (smState !== state) smState.activityTemplates = saved.templates;
      }
      state.modal = null;
      state.error = null;
      await persist();
      trackEvent(
        isEdit ? ANALYTICS_EVENTS.TEMPLATE_UPDATED : ANALYTICS_EVENTS.TEMPLATE_CREATED,
        templateEventPayload({ stepCount: saved.template.steps.length, fromHistory })
      );
      errorManager.notifySuccess(
        isEdit
          ? `Gabarit « ${saved.template.name} » mis à jour.`
          : `Gabarit « ${saved.template.name} » créé (${saved.template.steps.length} étapes).`
      );
      rerender();
    } catch (err) {
      errorManager.handleError(err, 'template');
      rerender();
    }
  }

  function syncCollectionRefsToStateManager() {
    syncStateToStateManager();
  }

  function recordDeletedItem({ kind, item, related = null }) {
    const record = createTrashRecord({ kind, item, related });
    if (!record) return null;
    state.deletedItems = pushTrashRecord(state.deletedItems, record);
    syncCollectionRefsToStateManager();
    return record;
  }

  async function handleRestoreDeletedItem(trashId = null) {
    const { nextState, restoredRecord } = restoreTrashRecord(state, trashId);
    if (!restoredRecord) return;
    recordUndoCheckpoint(`Restauration « ${restoredRecord.label} »`);
    state.entries = nextState.entries;
    state.activities = nextState.activities;
    state.categories = nextState.categories;
    state.activityTemplates = nextState.activityTemplates;
    if (Array.isArray(nextState.tags)) state.tags = normalizeTagsList(nextState.tags);
    if (Array.isArray(nextState.milestones)) state.milestones = normalizeMilestonesList(nextState.milestones);
    state.deletedItems = nextState.deletedItems;
    syncCollectionRefsToStateManager();
    await persist();
    await syncQuickTilesToNative();
    trackEvent(ANALYTICS_EVENTS.ITEM_RESTORED, itemRestoredPayload({ kind: restoredRecord.kind }));
    errorManager.notifySuccess(`« ${restoredRecord.label} » restauré.`);
    rerender();
  }

  async function handlePurgeTrashItem(trashId) {
    recordUndoCheckpoint('Suppression de la corbeille');
    state.deletedItems = removeTrashRecord(state.deletedItems, trashId);
    selectedTrashIds.delete(trashId);
    syncCollectionRefsToStateManager();
    await persist();
    errorManager.notifyInfo('Élément supprimé définitivement de la corbeille.');
    rerender();
  }

  async function handleRestoreDeletedItemsGroup(trashIds = []) {
    const validIds = [...new Set((trashIds || []).filter(Boolean))];
    if (!validIds.length) return;
    const { nextState, restoredRecords } = restoreTrashRecords(state, validIds);
    if (!restoredRecords.length) return;
    recordUndoCheckpoint(
      `Restauration (${restoredRecords.length} élément${restoredRecords.length > 1 ? 's' : ''})`
    );
    state.entries = nextState.entries;
    state.activities = nextState.activities;
    state.categories = nextState.categories;
    state.activityTemplates = nextState.activityTemplates;
    if (Array.isArray(nextState.tags)) state.tags = normalizeTagsList(nextState.tags);
    if (Array.isArray(nextState.milestones)) state.milestones = normalizeMilestonesList(nextState.milestones);
    state.deletedItems = nextState.deletedItems;
    for (const rec of restoredRecords) {
      selectedTrashIds.delete(rec.id);
    }
    syncCollectionRefsToStateManager();
    await persist();
    await syncQuickTilesToNative();
    for (const rec of restoredRecords) {
      trackEvent(ANALYTICS_EVENTS.ITEM_RESTORED, itemRestoredPayload({ kind: rec.kind }));
    }
    errorManager.notifySuccess(
      `${restoredRecords.length} élément${restoredRecords.length > 1 ? 's' : ''} restauré${restoredRecords.length > 1 ? 's' : ''}.`
    );
    rerender();
  }

  async function handlePurgeTrashItemsGroup(trashIds = []) {
    const validIds = [...new Set((trashIds || []).filter(Boolean))];
    if (!validIds.length) return;
    const existingCount = (state.deletedItems || []).filter(rec => validIds.includes(rec.id)).length;
    if (!existingCount) return;
    recordUndoCheckpoint(
      `Suppression définitive (${existingCount} élément${existingCount > 1 ? 's' : ''})`
    );
    state.deletedItems = removeTrashRecords(state.deletedItems, validIds);
    for (const id of validIds) {
      selectedTrashIds.delete(id);
    }
    syncCollectionRefsToStateManager();
    await persist();
    errorManager.notifyInfo(
      `${existingCount} élément${existingCount > 1 ? 's' : ''} supprimé${existingCount > 1 ? 's' : ''} définitivement.`
    );
    rerender();
  }

  async function handleDeleteEntriesGroup(entryIds = []) {
    const { nextEntries, deletedEntries } = deleteEntriesGroupState({
      entries: state.entries,
      entryIds,
    });
    if (!deletedEntries.length) return;
    recordUndoCheckpoint(
      `Suppression de ${deletedEntries.length} entrée${deletedEntries.length > 1 ? 's' : ''}`
    );
    const baseTs = Date.now();
    const records = deletedEntries
      .map((entry, idx) =>
        createTrashRecord({
          kind: TRASH_ITEM_KINDS.ENTRY,
          item: entry,
          deletedAt: baseTs + idx,
        })
      )
      .filter(Boolean);
    state.deletedItems = pushTrashRecords(state.deletedItems, records);
    state.entries = nextEntries;
    for (const entry of deletedEntries) {
      selectedEntryIds.delete(entry.id);
    }
    syncCollectionRefsToStateManager();
    await persist();
    for (let i = 0; i < deletedEntries.length; i += 1) {
      trackEvent('time_entry_deleted');
    }
    const restoreIds = records.map(r => r.id);
    errorManager.notifySuccess(
      `${deletedEntries.length} entrée${deletedEntries.length > 1 ? 's' : ''} supprimée${deletedEntries.length > 1 ? 's' : ''}.`,
      6000,
      restoreIds.length
        ? {
            action: {
              label: 'Annuler',
              behaviorTarget: 'notice-undo-delete',
              onAction: () => handleRestoreDeletedItemsGroup(restoreIds),
            },
          }
        : {}
    );
    rerender();
  }

  async function handleUpdateEntriesGroupCategory(entryIds = [], categoryId = null) {
    const { nextEntries, updatedCount } = updateEntriesGroupCategoryState({
      entries: state.entries,
      entryIds,
      categoryId,
    });
    if (!updatedCount) return;
    recordUndoCheckpoint(
      `Catégorie modifiée (${updatedCount} entrée${updatedCount > 1 ? 's' : ''})`
    );
    state.entries = nextEntries;
    selectedEntryIds.clear();
    syncCollectionRefsToStateManager();
    await persist();
    const catLabel = categoryId ? formatCategoryPath(state.categories, categoryId) : 'Sans catégorie';
    errorManager.notifySuccess(
      `${updatedCount} entrée${updatedCount > 1 ? 's' : ''} déplacée${updatedCount > 1 ? 's' : ''} vers « ${catLabel} ».`
    );
    rerender();
  }

  async function handleEmptyTrash() {
    if (!state.deletedItems?.length) return;
    recordUndoCheckpoint('Vidage de la corbeille');
    state.deletedItems = [];
    selectedTrashIds.clear();
    syncCollectionRefsToStateManager();
    await persist();
    errorManager.notifyInfo('Corbeille vidée.');
    rerender();
  }

  async function handleDeleteTemplate(templateId) {
    recordUndoCheckpoint('Suppression de gabarit');
    const existing = (state.activityTemplates || []).find(t => t.id === templateId);
    const trashRec = existing
      ? recordDeletedItem({ kind: TRASH_ITEM_KINDS.TEMPLATE, item: existing })
      : null;
    state.activityTemplates = deleteActivityTemplate(state.activityTemplates || [], templateId);
    if (state.activeTemplateRun?.templateId === templateId && !state.activeTimer) {
      state.activeTemplateRun = null;
    }
    syncCollectionRefsToStateManager();
    await persist();
    trackEvent(
      ANALYTICS_EVENTS.TEMPLATE_DELETED,
      templateEventPayload({ stepCount: existing?.steps?.length || 0 })
    );
    errorManager.notifyInfo(
      existing ? `Gabarit « ${existing.name} » supprimé.` : 'Gabarit supprimé.',
      6000,
      trashRec
        ? {
            action: {
              label: 'Annuler',
              behaviorTarget: 'notice-undo-delete',
              onAction: () => handleRestoreDeletedItem(trashRec.id),
            },
          }
        : {}
    );
    rerender();
  }

  function recordRunningTimerIntoEntries(nowTs = Date.now(), end = nowTime()) {
    const t = state.activeTimer;
    if (!t) return null;
    const hasStoredEndAdjustment = Number.isFinite(Number(t.adjustedEndTs)) && Number(t.adjustedEndTs) > 0;
    const adjusted = resolveAdjustedTimerEnd(t, nowTs);
    const resolvedEnd = hasStoredEndAdjustment ? adjusted.endTime : (end || adjusted.endTime);
    const endDate = hasStoredEndAdjustment
      ? adjusted.endDate
      : (t.date === today() ? t.date : today());
    const activeMs = hasStoredEndAdjustment ? adjusted.activeMs : getTimerActiveMs(t, nowTs);
    const durationMinutes = hasStoredEndAdjustment ? adjusted.durationMinutes : elapsedMinutes(t, nowTs);
    const durationSecs = activeMs > 0 ? Math.max(1, Math.floor(activeMs / 1000)) : 0;
    const startLocation = normalizeLocation(t.startLocation ?? t.location);
    const resolvedContents = resolveActivityContentPair(t.activity, t.categoryId ?? t.cat);
    const content = typeof t.content === 'string' && t.content.trim()
      ? t.content.trim()
      : resolvedContents.content;
    const startContent = typeof t.startContent === 'string' && t.startContent.trim()
      ? t.startContent.trim()
      : resolvedContents.startContent;
    const endContent = typeof t.endContent === 'string' && t.endContent.trim()
      ? t.endContent.trim()
      : resolvedContents.endContent;
    const entry = createTimeEntry({
      id: crypto.randomUUID(),
      activity: t.activity,
      categoryId: t.categoryId ?? t.cat,
      date: t.date,
      start: t.startTime,
      end: resolvedEnd,
      endDate,
      startTs: Number(t.startTs),
      endTs: adjusted.endTs,
      mins: durationMinutes,
      durationSecs,
      viaTimer: true,
      timerGroupId: t.timerGroupId || null,
      startLocation,
      ...(Number(t.pausedMs) > 0 ? { pausedMs: Math.round(Number(t.pausedMs)) } : {}),
      ...(Array.isArray(t.pauseHistory) && t.pauseHistory.length > 0 ? { pauseHistory: t.pauseHistory } : {}),
      content,
      startContent,
      endContent,
      tags: normalizeEntryTagRefs(t.tags),
      milestones: normalizeEntryMilestones(t.milestones),
      referenceLinks: normalizeReferenceLinks(t.referenceLinks),
      processId: t.processId ?? state.activeTemplateRun?.processId,
      processName: t.processName ?? state.activeTemplateRun?.processName,
      processRunId: t.processRunId ?? state.activeTemplateRun?.processRunId,
      processStepId: t.processStepId ?? state.activeTemplateRun?.steps?.[state.activeTemplateRun?.currentIndex]?.id,
      processStepIndex: t.processStepIndex ?? state.activeTemplateRun?.currentIndex,
    });
    if (!startLocation && t.startTs) {
      pendingStartEntryByStartTs.set(t.startTs, entry.id);
    }
    state.entries = [entry, ...state.entries];
    const actIdx = state.activities.findIndex(a => (a.label || a.activity) === t.activity);
    if (actIdx >= 0) {
      const usedAtIso = new Date(nowTs).toISOString();
      state.activities = state.activities.map((a, idx) =>
        idx === actIdx
          ? {
              ...a,
              useCount: (a.useCount || 0) + 1,
              lastUsedAt: usedAtIso,
            }
          : a
      );
    }
    trackEvent('timer_stopped', timerStoppedPayload({
      durationMinutes,
      hasCategory: Boolean(t.categoryId ?? t.cat),
      hasLocation: Boolean(entry.startLocation || entry.endLocation),
    }));
    trackEvent('time_entry_created', timeEntryCreatedPayload({
      durationMinutes,
      hasCategory: Boolean(t.categoryId ?? t.cat),
      viaTimer: true,
      hasLocation: Boolean(entry.startLocation || entry.endLocation),
    }));
    return { entry, durationMinutes, durationSecs, activity: t.activity };
  }

  async function handleStartTemplateRun(templateId, options = {}) {
    const template = (state.activityTemplates || []).find(t => t.id === templateId);
    if (!template) return false;

    try {
      const preview = startTemplateRun(template, {
        startedAt: new Date().toISOString(),
        allTemplates: state.activityTemplates || [],
      });
      const previewCatId = preview.firstStep?.categoryId;
      if (!state.categories || !state.categories.length) {
        errorManager.handleError(new Error('Impossible de lancer ce gabarit : aucune catégorie disponible.'), 'template');
        rerender();
        return false;
      }
      if (!previewCatId || !state.categories.some(c => c.id === previewCatId)) {
        state.modal = {
          type: 'select-category-for-timer',
          pendingLaunch: {
            kind: 'template',
            templateId,
            options,
            activity: preview.firstStep?.activity || template.name,
          },
        };
        rerender();
        return false;
      }
      if (state.activeTimer && !options?.pauseCurrent && !options?.stopCurrent && !options?.confirmedAbandon) {
        state.modal = {
          type: 'timer-transition-conflict',
          confirmAbandonStep: false,
          nextRequest: {
            kind: 'template',
            templateId,
            options,
            activity: template.name,
          },
        };
        rerender();
        return false;
      }

      recordUndoCheckpoint(`Lancement gabarit « ${template.name} »`);
      const nowTs = Date.now();
      const clockNow = nowTime();
      const currentDay = today();

      let closedEntryId = null;
      if (state.activeTimer) {
        if (options?.pauseCurrent) {
          pushActiveTimerToPausedStack(nowTs);
        } else if (options?.stopCurrent) {
          const closed = recordRunningTimerIntoEntries(nowTs, clockNow);
          closedEntryId = closed?.entry?.id || null;
        }
      }

      const { run, firstStep } = startTemplateRun(template, {
        startedAt: new Date(nowTs).toISOString(),
        allTemplates: state.activityTemplates || [],
      });
      const contents = resolveActivityContentPair(firstStep.activity, firstStep.categoryId);
      state.activeTimer = createActiveTimer({
        activity: firstStep.activity,
        categoryId: firstStep.categoryId,
        date: currentDay,
        startTime: clockNow,
        startTs: nowTs,
        content: contents.content,
        startContent: contents.startContent,
        endContent: contents.endContent,
        timerGroupId: getPausedTimerGroupId() || state.activeTimer?.timerGroupId || null,
      });
      lastCompletedEndPrompt = null;
      state.timerUpdatedAt = nowTs;
      state.activeTemplateRun = run;
      state.activityTemplates = recordTemplateUse(state.activityTemplates || [], template.id, nowTs);
      state.error = null;

      if (state.geoTrackingEnabled) {
        if (closedEntryId) captureEntryEndLocationAsync(closedEntryId);
        captureTimerLocationAsync(nowTs);
      }
      const saved = await persistSafelyForAction('template');
      if (!saved) return false;
      entryExpandedKey = 'entry-timer';
      pushActiveTimerToNative(state.activeTimer, nowTs).catch(() => {});
      trackEvent(
        ANALYTICS_EVENTS.TEMPLATE_STARTED,
        templateEventPayload({ stepCount: run.steps.length })
      );
      trackEvent('timer_started', timerStartedPayload({
        hasCategory: Boolean(firstStep.categoryId),
        hasLocation: Boolean(state.geoTrackingEnabled),
      }));
      errorManager.notifySuccess(
        `Gabarit « ${template.name} » lancé — Étape 1/${run.steps.length} : ${firstStep.activity}`
      );
      routeManager.navigate('entry');
      entryExpandedKey = 'entry-timer';
      rerender();
      return true;
    } catch (err) {
      errorManager.handleError(err, 'template');
      rerender();
      return false;
    }
  }

  async function handleAdvanceTemplateRun({ recordCurrent = true } = {}) {
    if (!state.activeTemplateRun) return;
    recordUndoCheckpoint('Avancement de gabarit');
    const nowTs = Date.now();
    const clockNow = nowTime();
    const currentDay = today();
    const templateName = state.activeTemplateRun.templateName;

    let closedEntryId = null;
    if (recordCurrent && state.activeTimer) {
      const closed = recordRunningTimerIntoEntries(nowTs, clockNow);
      closedEntryId = closed?.entry?.id || null;
    }

    const transition = advanceTemplateRun(state.activeTemplateRun, { recordedStep: recordCurrent });

    if (!transition.completed && transition.nextStep) {
      const contents = resolveActivityContentPair(transition.nextStep.activity, transition.nextStep.categoryId);
      state.activeTimer = createActiveTimer({
        activity: transition.nextStep.activity,
        categoryId: transition.nextStep.categoryId,
        date: currentDay,
        startTime: clockNow,
        startTs: nowTs,
        content: contents.content,
        startContent: contents.startContent,
        endContent: contents.endContent,
        timerGroupId: state.activeTimer?.timerGroupId || getPausedTimerGroupId(),
        ...(transition.nextRun?.processId ? {
          processId: transition.nextRun.processId,
          processName: transition.nextRun.processName,
          processRunId: transition.nextRun.processRunId,
          processStepId: transition.nextStep.id,
          processStepIndex: transition.nextRun.currentIndex,
        } : {}),
      });
      lastCompletedEndPrompt = null;
      state.timerUpdatedAt = nowTs;
      state.activeTemplateRun = transition.nextRun;

      if (state.geoTrackingEnabled) {
        if (closedEntryId) captureEntryEndLocationAsync(closedEntryId);
        captureTimerLocationAsync(nowTs);
      }
      await persist();
      pushActiveTimerToNative(state.activeTimer, nowTs).catch(() => {});
      trackEvent(
        ANALYTICS_EVENTS.TEMPLATE_STEP_ADVANCED,
        templateEventPayload({ stepCount: transition.nextRun.steps.length })
      );
      trackEvent('timer_started', timerStartedPayload({
        hasCategory: Boolean(transition.nextStep.categoryId),
        hasLocation: Boolean(state.geoTrackingEnabled),
      }));
      errorManager.notifySuccess(
        `Étape ${transition.nextRun.currentIndex + 1}/${transition.nextRun.steps.length} lancée : ${transition.nextStep.activity}`
      );
      rerender();
      return;
    }

    state.activeTimer = null;
    state.timerUpdatedAt = nowTs;
    state.activeTemplateRun = null;

    const resumedPaused = popAndResumePausedTimer(nowTs);

    if (state.geoTrackingEnabled && closedEntryId) {
      captureEntryEndLocationAsync(closedEntryId);
    }
    await persist();
    pushActiveTimerToNative(resumedPaused?.resumedTimer || null, nowTs).catch(() => {});
    trackEvent(
      ANALYTICS_EVENTS.TEMPLATE_COMPLETED,
      templateEventPayload({ stepCount: transition.totalCompleted })
    );
    const resumeNote = resumedPaused?.resumedTimer
      ? ` Reprise automatique de « ${resumedPaused.resumedTimer.activity} ».`
      : '';
    errorManager.notifySuccess(
      `Gabarit « ${templateName} » terminé (${transition.totalCompleted} étape${transition.totalCompleted > 1 ? 's' : ''} enregistrée${transition.totalCompleted > 1 ? 's' : ''}) !${resumeNote}`
    );
    rerender();
  }

  async function handleResumeTemplateRun() {
    const resumed = resumeReadyTemplateRun(state.activeTemplateRun);
    if (!resumed) return;
    recordUndoCheckpoint('Reprise de gabarit');
    const nowTs = Date.now();
    const clockNow = nowTime();
    const currentDay = today();

    let closedEntryId = null;
    if (state.activeTimer) {
      const closed = recordRunningTimerIntoEntries(nowTs, clockNow);
      closedEntryId = closed?.entry?.id || null;
    }

    const contents = resolveActivityContentPair(resumed.currentStep.activity, resumed.currentStep.categoryId);
    state.activeTimer = createActiveTimer({
      activity: resumed.currentStep.activity,
      categoryId: resumed.currentStep.categoryId,
      date: currentDay,
      startTime: clockNow,
      startTs: nowTs,
      content: contents.content,
      startContent: contents.startContent,
      endContent: contents.endContent,
      timerGroupId: state.activeTimer?.timerGroupId || getPausedTimerGroupId(),
      ...(resumed.nextRun?.processId ? {
        processId: resumed.nextRun.processId,
        processName: resumed.nextRun.processName,
        processRunId: resumed.nextRun.processRunId,
        processStepId: resumed.currentStep.id,
        processStepIndex: resumed.nextRun.currentIndex,
      } : {}),
    });
    lastCompletedEndPrompt = null;
    state.timerUpdatedAt = nowTs;
    state.activeTemplateRun = resumed.nextRun;

    if (state.geoTrackingEnabled) {
      if (closedEntryId) captureEntryEndLocationAsync(closedEntryId);
      captureTimerLocationAsync(nowTs);
    }
    await persist();
    pushActiveTimerToNative(state.activeTimer, nowTs).catch(() => {});
    trackEvent('timer_started', timerStartedPayload({
      hasCategory: Boolean(resumed.currentStep.categoryId),
      hasLocation: Boolean(state.geoTrackingEnabled),
    }));
    errorManager.notifySuccess(
      `Étape ${resumed.nextRun.currentIndex + 1}/${resumed.nextRun.steps.length} lancée : ${resumed.currentStep.activity}`
    );
    rerender();
  }

  async function handleStopTemplateRun() {
    if (!state.activeTemplateRun) return;
    recordUndoCheckpoint('Arrêt du gabarit');
    const nowTs = Date.now();
    state.activeTemplateRun = null;
    const resumedPaused = !state.activeTimer ? popAndResumePausedTimer(nowTs) : null;
    await persist();
    if (resumedPaused?.resumedTimer) {
      pushActiveTimerToNative(state.activeTimer, nowTs).catch(() => {});
      errorManager.notifyInfo(
        `Séquence du gabarit terminée — reprise automatique de « ${resumedPaused.resumedTimer.activity} ».`
      );
    } else {
      errorManager.notifyInfo('Séquence du gabarit terminée.');
    }
    rerender();
  }

  async function handleSkipReadyTemplateStep() {
    if (!state.activeTemplateRun) return;
    const templateName = state.activeTemplateRun.templateName;
    recordUndoCheckpoint('Étape du gabarit passée');
    const skipped = skipReadyTemplateStep(state.activeTemplateRun);
    if (skipped.completed) {
      state.activeTemplateRun = null;
      await persist();
      trackEvent(
        ANALYTICS_EVENTS.TEMPLATE_COMPLETED,
        templateEventPayload({ stepCount: skipped.totalCompleted })
      );
      errorManager.notifySuccess(
        `Gabarit « ${templateName} » terminé (${skipped.totalCompleted} étape${skipped.totalCompleted > 1 ? 's' : ''} enregistrée${skipped.totalCompleted > 1 ? 's' : ''}) !`
      );
      rerender();
      return;
    }
    state.activeTemplateRun = skipped.nextRun;
    await persist();
    errorManager.notifyInfo(
      `Étape « ${skipped.skippedStep?.activity || ''} » passée — Prêt pour : ${skipped.nextStep?.activity || ''}`
    );
    rerender();
  }

  async function handleSkipUpcomingTemplateStep(stepIndex) {
    if (!state.activeTemplateRun) return;
    recordUndoCheckpoint('Étape à venir passée');
    const skipped = skipUpcomingTemplateStep(state.activeTemplateRun, stepIndex);
    if (!skipped?.skippedStep) return;
    if (skipped.completed) {
      state.activeTemplateRun = null;
      await persist();
      errorManager.notifyInfo(`Étape « ${skipped.skippedStep.activity} » retirée — Gabarit terminé.`);
      rerender();
      return;
    }
    state.activeTemplateRun = skipped.nextRun;
    await persist();
    errorManager.notifyInfo(`Étape « ${skipped.skippedStep.activity} » passée pour cette exécution.`);
    rerender();
  }

  async function handleReorderTemplateRunSteps(fromIndex, toIndex) {
    if (!state.activeTemplateRun) return;
    recordUndoCheckpoint('Réorganisation du gabarit');
    const moved = reorderTemplateRunSteps(state.activeTemplateRun, fromIndex, toIndex);
    if (!moved?.movedStep) return;
    state.activeTemplateRun = moved.nextRun;
    await persist();
    rerender();
  }

  async function handleSwapCurrentTemplateStep(targetIndex) {
    if (!state.activeTemplateRun) return;
    const isRunning = state.activeTemplateRun.stepState === 'running';
    recordUndoCheckpoint('Switch d’étape du gabarit');
    const nowTs = Date.now();
    const clockNow = nowTime();
    const currentDay = today();

    let closedEntryId = null;
    if (isRunning && state.activeTimer) {
      const closed = recordRunningTimerIntoEntries(nowTs, clockNow);
      closedEntryId = closed?.entry?.id || null;
    }

    const swapped = swapCurrentTemplateStep(state.activeTemplateRun, targetIndex);
    if (!swapped?.swapped) return;

    state.activeTemplateRun = swapped.nextRun;

    if (isRunning && swapped.nextCurrentStep) {
      const contents = resolveActivityContentPair(
        swapped.nextCurrentStep.activity,
        swapped.nextCurrentStep.categoryId
      );
      state.activeTimer = createActiveTimer({
        activity: swapped.nextCurrentStep.activity,
        categoryId: swapped.nextCurrentStep.categoryId,
        date: currentDay,
        startTime: clockNow,
        startTs: nowTs,
        content: contents.content,
        startContent: contents.startContent,
        endContent: contents.endContent,
        timerGroupId: getPausedTimerGroupId() || state.activeTimer?.timerGroupId || null,
      });
      lastCompletedEndPrompt = null;
      state.timerUpdatedAt = nowTs;
      if (state.geoTrackingEnabled) {
        if (closedEntryId) captureEntryEndLocationAsync(closedEntryId);
        captureTimerLocationAsync(nowTs);
      }
      await persist();
      pushActiveTimerToNative(state.activeTimer, nowTs).catch(() => {});
    } else {
      if (state.geoTrackingEnabled && closedEntryId) {
        captureEntryEndLocationAsync(closedEntryId);
      }
      await persist();
    }

    errorManager.notifyInfo(
      `Switch vers « ${swapped.nextCurrentStep?.activity || ''} » effectué · Nouvel enregistrement généré.`
    );
    rerender();
  }

  async function handleSubmitManualTemplateLog({ template, date, startTime, fallbackMins }) {
    try {
      recordUndoCheckpoint(`Journalisation « ${template.name} »`);
      const built = buildEntriesFromTemplate(template, {
        date,
        startTime,
        fallbackMins,
        allTemplates: state.activityTemplates || [],
      });
      state.entries = [...built.slice().reverse(), ...state.entries];
      state.activityTemplates = recordTemplateUse(state.activityTemplates || [], template.id);
      state.modal = null;
      state.error = null;
      await persist();
      trackEvent(
        ANALYTICS_EVENTS.TEMPLATE_LOGGED_MANUAL,
        templateEventPayload({ stepCount: built.length })
      );
      errorManager.notifySuccess(
        `${built.length} session${built.length > 1 ? 's' : ''} enregistrée${built.length > 1 ? 's' : ''} depuis « ${template.name} » !`
      );
      rerender();
    } catch (err) {
      errorManager.handleError(err, 'template');
      rerender();
    }
  }

  const categoryManager = createCategoryManager({
    state,
    persist,
    rerender,
    onUiStateChange: (patch) => updateUiState(patch),
    onBeforeMutation: (label) => recordUndoCheckpoint(label),
    onStartActivity: (activityName, categoryId) => {
      startTimer(activityName, categoryId ?? null, today(), nowTime());
    },
    onAddActivity: (categoryId) => openActivityCreateModal(categoryId),
    onEditActivity: (payload) => openActivityEditModal(payload),
    onMoveCategory: handleMoveCategory,
    onMoveActivity: handleMoveActivity,
    onMergeCategory: (sourceCategoryId) => openMergeModal({ mode: 'categories', sourceCategoryId }),
  });

  function mapsQuotaWarningBanner() {
    const bar = document.createElement('div');
    bar.className = 'gmp-quota-banner bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm';
    bar.dataset.gmpQuotaBanner = 'true';
    bar.setAttribute('role', 'status');

    const text = document.createElement('span');
    text.appendChild(document.createTextNode('Google Maps Platform quota reached. If you are the app owner, visit '));

    const link = document.createElement('a');
    link.href = QUOTA_HELP_URL;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className = 'underline font-semibold text-amber-950 hover:text-amber-800';
    link.textContent = 'maps developer site';

    text.appendChild(link);
    text.appendChild(document.createTextNode(' for instructions to update your account.'));
    bar.appendChild(text);
    return bar;
  }

  function render() {
    destroyCharts();
    destroyActivityMap();
    categoryManager.destroy();

    if (searchLaunchMode === 'pause' && !state.activeTimer) {
      searchLaunchMode = 'normal';
    }
    if (
      searchCategoryFilter !== 'all'
      && !(state.categories || []).some(c => c.id === searchCategoryFilter)
    ) {
      searchCategoryFilter = 'all';
    }

    const isLaunchedNow = hasLaunchedTimerSession();
    if (isLaunchedNow && !prevLaunchedTimerSession) {
      if (entryExpandedKey !== 'entry-today') {
        entryExpandedKey = 'entry-timer';
      }
    } else if (!isLaunchedNow && prevLaunchedTimerSession) {
      if (entryExpandedKey === 'entry-timer') {
        entryExpandedKey = state.uiState?.todaySummaryCollapsed === false ? 'entry-today' : 'entry-search';
      }
    }
    prevLaunchedTimerSession = isLaunchedNow;

    if (state.editingEntryId && state.editingEntryId !== prevEditingEntryId) {
      entryExpandedKey = 'entry-manual';
    } else if (!state.editingEntryId && prevEditingEntryId && entryExpandedKey === 'entry-manual') {
      entryExpandedKey = isLaunchedNow
        ? 'entry-timer'
        : (state.uiState?.todaySummaryCollapsed === false ? 'entry-today' : 'entry-search');
    }
    prevEditingEntryId = state.editingEntryId;

    const navProfile = deviceNavController.getProfile();
    state.deviceType = navProfile.deviceType;
    root.dataset.deviceType = navProfile.deviceType;
    root.dataset.navLayout = navProfile.navLayout;
    root.classList.remove('app-shell--mobile', 'app-shell--tablet', 'app-shell--desktop');
    root.classList.add('app-shell', navProfile.shellClass);

    root.replaceChildren();
    if (focusMode) {
      root.classList.add('app-focus-mode');
      root.dataset.focusMode = 'true';
      root.appendChild(renderFocusModeView());
      renderNoticeBanner();
      return;
    }
    root.classList.remove('app-focus-mode');
    delete root.dataset.focusMode;
    if (mapsQuotaExceeded) {
      root.appendChild(mapsQuotaWarningBanner());
    }
    if (!hasConsentDecision()) {
      root.appendChild(consentBanner());
    }
    root.appendChild(header());
    trackTabView();

    const hasModal = Boolean(state.modal);
    root.classList.toggle('has-modal', hasModal);

    const main = node('main', 'content mobile-content');
    main.setAttribute('aria-hidden', hasModal ? 'true' : 'false');
    if ('inert' in main) main.inert = hasModal;
    main.append(
      state.tab === 'entry' ? entryPage() :
      state.tab === 'dashboard' ? dashboardPage() :
      state.tab === 'categories' ? categoriesPage() :
      state.tab === 'pages' ? pagesHubPage() :
      state.tab === 'tags' ? renderWidgetSubpage('tags', tagsCard()) :
      state.tab === 'templates' ? renderWidgetSubpage('templates', templatesCard()) :
      state.tab === 'activities' ? renderWidgetSubpage('activities', activitiesCard()) :
      state.tab === 'entries' ? entriesPage() :
      state.tab === 'insights' ? renderWidgetSubpage('insights', insightsCard()) :
      state.tab === 'app-usage' ? renderWidgetSubpage('app-usage', appUsageCard()) :
      state.tab === 'data' ? dataPage() :
      state.tab === 'sync' ? renderWidgetSubpage('sync', syncCard()) :
      state.tab === 'account' ? renderWidgetSubpage('account', accountCard()) :
      state.tab === 'mobile' ? renderWidgetSubpage('mobile', mobileAppCard()) :
      state.tab === 'tiles' ? renderWidgetSubpage('tiles', quickTilesCard()) :
      entryPage()
    );

    // If timer (foreground, paused, or async) is running and user is on another tab, show floating mini-timer bar
    if (
      (
        state.activeTimer
        || (state.pausedTimers && state.pausedTimers.length > 0)
        || (state.activeAsyncTimers && state.activeAsyncTimers.length > 0)
      )
      && state.tab !== 'entry'
    ) {
      main.appendChild(floatingTimerBar());
    }

    const navElement = navigationBar(navProfile);
    if (navProfile.navLayout === NAV_LAYOUTS.TOP_BAR) {
      root.append(navElement, main);
    } else if (navProfile.navLayout === NAV_LAYOUTS.SIDE_RAIL) {
      const workspace = node('div', 'desktop-workspace');
      workspace.append(navElement, main);
      root.appendChild(workspace);
    } else {
      root.append(main, navElement);
    }

    const mobileSnap = pwaController.getSnapshot();
    if (!mobileSnap.isOnline) {
      root.appendChild(offlineIndicatorBanner());
    }

    if (hasModal) root.appendChild(modal());
    renderNoticeBanner();

    const appUsageEnabled = Boolean(state.appUsageConfig?.enabled);
    const hasRunningTimers = Boolean(
      state.activeTimer
      || (state.activeAsyncTimers && state.activeAsyncTimers.length > 0)
      || appUsageEnabled
    );
    if (hasRunningTimers) {
      clearInterval(ticker);
      ticker = setInterval(() => {
        const nowMs = Date.now();
        if (state.activeTimer) {
          const liveElapsedSecs = elapsedSeconds(state.activeTimer, nowMs);
          root.querySelectorAll('[data-timer-clock]').forEach((el) => {
            el.textContent = clock(liveElapsedSecs);
          });
          root.querySelectorAll('[data-timer-auto-compare-duration]').forEach((el) => {
            const baselineSecs = Number(el.dataset.baselineSecs || 0);
            const baselineFormatted = el.dataset.baselineFormatted || '';
            if (!baselineFormatted) return;
            const liveText = formatDuration(Math.round(liveElapsedSecs / 60), { durationSecs: liveElapsedSecs });
            const diffSecs = liveElapsedSecs - baselineSecs;
            const absDiff = formatDuration(Math.round(Math.abs(diffSecs) / 60), { durationSecs: Math.abs(diffSecs) });
            const deltaSuffix = diffSecs === 0
              ? 'Réf. atteinte'
              : (diffSecs > 0 ? `+${absDiff} vs réf.` : `reste ${absDiff}`);
            el.textContent = `${liveText} vs ${baselineFormatted} · ${deltaSuffix}`;
          });
        }
        const asyncList = Array.isArray(state.activeAsyncTimers) ? state.activeAsyncTimers : [];
        let alertedChanged = false;
        for (const asyncTimer of asyncList) {
          const progress = computeAsyncTimerProgress(asyncTimer, nowMs);
          root.querySelectorAll(`[data-async-timer-clock="${asyncTimer.id}"]`).forEach((el) => {
            el.textContent = clock(progress.elapsedSecs);
          });
          if (progress.targetSecs) {
            root.querySelectorAll(`[data-async-timer-remaining="${asyncTimer.id}"]`).forEach((el) => {
              el.textContent = progress.isOverdue
                ? `Durée atteinte (+${clock(progress.overdueSecs)})`
                : `Reste ${clock(progress.remainingSecs)}`;
            });
            root.querySelectorAll(`[data-async-timer-bar="${asyncTimer.id}"]`).forEach((el) => {
              el.style.width = `${Math.round(progress.progressRatio * 100)}%`;
            });
            root.querySelectorAll(`[data-async-timer-id="${asyncTimer.id}"]`).forEach((el) => {
              el.classList.toggle('is-overdue', progress.isOverdue);
            });
            if (progress.isOverdue && !asyncTimer.alerted) {
              alertedChanged = true;
              state.activeAsyncTimers = markAsyncTimerAlertedInList(state.activeAsyncTimers, asyncTimer.id);
              errorManager.notifyInfo(
                `Activité en parallèle « ${asyncTimer.activity} » : durée cible atteinte (${asyncTimer.targetMins} min) !`
              );
            }
          }
        }
        if (alertedChanged) {
          persist().catch((err) => reportBackgroundPersistenceError(err, 'storage'));
        }
        if (state.appUsageConfig?.enabled) {
          runAppUsageTick(nowMs);
        }
      }, 1000);
    } else {
      clearInterval(ticker);
    }

    if (state.tab === 'dashboard') requestAnimationFrame(drawCharts);
    installCategorySelectors(root);
  }

  function renderNoticeBanner() {
    const existingToast = root.querySelector('.app-notice-toast');
    existingToast?.remove();
    const existingPersistBanner = root.querySelector('[data-persistence-error-banner]');
    existingPersistBanner?.remove();

    if (persistenceBannerState.hasError) {
      const pBanner = node('div', 'app-notice-toast error persistence-error-banner');
      pBanner.dataset.persistenceErrorBanner = 'true';
      pBanner.setAttribute('role', 'alert');
      pBanner.appendChild(
        node(
          'span',
          'toast-message',
          `Sauvegarde locale échouée : ${persistenceBannerState.message || 'IndexedDB indisponible'}.`
        )
      );
      const retryBtn = button(
        persistenceBannerState.retrying ? 'Nouvel essai…' : 'Réessayer la sauvegarde',
        'small primary toast-undo-btn',
        'persist-retry'
      );
      retryBtn.disabled = persistenceBannerState.retrying;
      retryBtn.onclick = async () => {
        persistenceBannerState = { ...persistenceBannerState, retrying: true };
        rerender();
        const ok = await persistSafelyForAction('storage');
        if (ok) {
          state.error = null;
          errorManager.notifySuccess('Sauvegarde locale rétablie !');
          rerender();
        }
      };
      pBanner.appendChild(retryBtn);
      root.appendChild(pBanner);
      return;
    }

    if (state.error) {
      const toast = node('div', 'app-notice-toast error');
      toast.appendChild(node('span', 'toast-message', state.error));
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'toast-close-btn';
      closeBtn.textContent = '×';
      closeBtn.onclick = () => {
        errorManager.clearError();
        toast.remove();
      };
      toast.appendChild(closeBtn);
      root.appendChild(toast);
      return;
    }

    if (state.notice) {
      const toast = node('div', `app-notice-toast ${state.notice.type}`);
      toast.appendChild(node('span', 'toast-message', state.notice.message));

      if (state.notice.action?.label) {
        const actionBtn = document.createElement('button');
        actionBtn.type = 'button';
        actionBtn.className = 'toast-undo-btn';
        actionBtn.dataset.behaviorTarget = state.notice.action.behaviorTarget || 'notice-undo-delete';
        actionBtn.textContent = state.notice.action.label;
        actionBtn.onclick = () => {
          const handler = state.notice?.action?.onAction;
          errorManager.clearNotice();
          toast.remove();
          handler?.();
        };
        toast.appendChild(actionBtn);
      }

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'toast-close-btn';
      closeBtn.textContent = '×';
      closeBtn.onclick = () => {
        errorManager.clearNotice();
        toast.remove();
      };
      toast.appendChild(closeBtn);
      root.appendChild(toast);
    }
  }

  function trackTabView() {
    if (lastTrackedTab === state.tab) return;
    lastTrackedTab = state.tab;
    trackPageView(state.tab);
    getBehaviorTracking()?.tracker.trackNavigation(state.tab);
  }

  function consentBanner() {
    const bar = node('div', 'consent-banner');
    bar.appendChild(node('p', null, 'Carnet du temps peut mesurer une utilisation anonyme (pages consultées, actions) pour s’améliorer. Aucune donnée personnelle (activités, catégories) n’est envoyée.'));
    const actions = node('div', 'consent-banner-actions');
    const accept = button('Accepter', 'secondary');
    accept.onclick = () => {
      setConsentStatus(true);
      initBehaviorTracking({ root });
      initAnalytics();
      rerender();
    };
    const decline = button('Refuser', 'secondary');
    decline.onclick = () => {
      setConsentStatus(false);
      rerender();
    };
    actions.append(accept, decline);
    bar.appendChild(actions);
    return bar;
  }

  async function releaseFocusWakeLock() {
    const currentLock = focusWakeLock;
    focusWakeLock = null;
    if (!currentLock || typeof currentLock.release !== 'function') return;
    try {
      await currentLock.release();
    } catch {
      // The browser may already have released the lock when the tab was hidden.
    }
  }

  async function acquireFocusWakeLock() {
    if (
      !focusMode
      || focusWakeLock
      || typeof navigator === 'undefined'
      || !navigator.wakeLock
      || typeof navigator.wakeLock.request !== 'function'
      || (typeof document !== 'undefined' && document.visibilityState === 'hidden')
    ) return false;

    try {
      const requestedLock = await navigator.wakeLock.request('screen');
      if (!focusMode || destroyed) {
        await requestedLock.release?.();
        return false;
      }
      focusWakeLock = requestedLock;
      requestedLock.addEventListener?.('release', () => {
        if (focusWakeLock === requestedLock) focusWakeLock = null;
      });
      return true;
    } catch {
      // Focus mode is usable even without browser Wake Lock support.
      return false;
    }
  }

  function enterFocusMode() {
    if (focusMode || (!state.activeTimer && !(state.pausedTimers || []).length)) return;
    focusMode = true;
    acquireFocusWakeLock().catch(() => {});
    rerender();
  }

  function exitFocusMode({ rerenderNow = true } = {}) {
    if (!focusMode) return;
    focusMode = false;
    releaseFocusWakeLock().catch(() => {});
    if (rerenderNow && !destroyed) rerender();
  }

  function renderFocusModeView() {
    const screen = node('main', 'focus-mode-screen');
    screen.setAttribute('aria-label', 'Mode Focus');

    const topbar = node('header', 'focus-mode-topbar');
    const brand = node('div', 'focus-mode-brand');
    brand.append(
      node('span', 'focus-mode-brand-mark', '◷'),
      node('span', 'focus-mode-brand-label', 'CARNET DU TEMPS')
    );
    const topActions = node('div', 'focus-mode-top-actions');
    topActions.appendChild(node(
      'span',
      'focus-mode-wake-status',
      focusWakeLock ? 'Écran maintenu actif' : 'Mode concentration'
    ));
    const exitBtn = button('Quitter le focus', 'small secondary focus-mode-exit', 'focus-mode-exit');
    exitBtn.dataset.focusExit = 'true';
    exitBtn.title = 'Revenir à l’interface complète (Échap)';
    exitBtn.onclick = () => exitFocusMode();
    topActions.appendChild(exitBtn);
    topbar.append(brand, topActions);

    const body = node('section', 'focus-mode-body');
    const active = state.activeTimer;
    const pausedList = Array.isArray(state.pausedTimers) ? state.pausedTimers : [];
    const paused = !active && pausedList.length ? pausedList[0] : null;
    const session = active || paused;
    const runProgress = active ? computeTemplateRunProgress(state.activeTemplateRun) : null;

    if (session) {
      const card = node('section', 'focus-mode-session-card');
      card.appendChild(node(
        'span',
        'focus-mode-session-status ' + (active ? 'is-running' : 'is-paused'),
        active ? '● EN COURS' : 'Ⅱ EN PAUSE'
      ));
      card.appendChild(node('h1', 'focus-mode-activity', session.activity || 'Activité'));

      const meta = node('div', 'focus-mode-activity-meta');
      meta.appendChild(createCategoryBadge(
        session.categoryId ?? session.cat,
        state.categories,
        { showPath: true, size: 'small' }
      ));
      if (session.startTime) meta.appendChild(node('span', 'focus-mode-start-meta', 'Début à ' + session.startTime));
      if (runProgress) {
        meta.appendChild(node(
          'span',
          'focus-mode-step-meta',
          'Étape ' + runProgress.stepNumber + ' / ' + runProgress.totalSteps
        ));
      }
      const time = node('div', 'focus-mode-clock', clock(elapsedSeconds(session)));
      time.dataset.timerClock = '1';
      card.append(
        meta,
        time,
        node('div', 'focus-mode-clock-caption', active ? 'TEMPS ÉCOULÉ' : 'TEMPS ACTIF ENREGISTRÉ')
      );

      if (runProgress) {
        const process = node('div', 'focus-mode-process');
        process.append(
          node('span', 'focus-mode-process-label', runProgress.templateName),
          node(
            'span',
            'focus-mode-process-next',
            runProgress.isLastStep
              ? 'Dernière étape du gabarit'
              : 'Ensuite : ' + (runProgress.nextStep?.activity || 'Étape suivante')
          )
        );
        card.appendChild(process);
      }

      const controls = node('div', 'focus-mode-controls');
      if (active) {
        const pauseBtn = button('Ⅱ  Mettre en pause', 'secondary focus-mode-action', 'focus-pause');
        pauseBtn.dataset.focusPause = 'true';
        pauseBtn.onclick = () => pauseActiveTimer();

        const finishBtn = button(
          runProgress && !runProgress.isLastStep
            ? 'Étape suivante  →'
            : '✓  Terminer et enregistrer',
          'primary focus-mode-action',
          'focus-finish'
        );
        finishBtn.dataset.focusFinish = 'true';
        finishBtn.onclick = () => {
          if (runProgress) handleAdvanceTemplateRun({ recordCurrent: true });
          else {
            exitFocusMode({ rerenderNow: false });
            stopTimer();
          }
        };
        controls.append(pauseBtn, finishBtn);
      } else {
        const resumeBtn = button('▶  Reprendre le chronomètre', 'primary focus-mode-action', 'focus-resume');
        resumeBtn.dataset.focusResume = 'true';
        resumeBtn.onclick = () => resumePausedTimer(paused.id);

        const finishPausedBtn = button('✓  Arrêter et enregistrer', 'secondary focus-mode-action', 'focus-stop-paused');
        finishPausedBtn.dataset.focusStopPaused = 'true';
        finishPausedBtn.onclick = () => stopPausedTimer(paused.id);
        controls.append(resumeBtn, finishPausedBtn);
      }
      card.appendChild(controls);

      if (pausedList.length > (active ? 0 : 1)) {
        card.appendChild(node(
          'p',
          'focus-mode-queued-note',
          pausedList.length + ' chronomètre(s) supplémentaire(s) en pause.'
        ));
      }
      body.appendChild(card);
    } else {
      const readyRun = computeTemplateRunProgress(state.activeTemplateRun);
      const empty = node('section', 'focus-mode-empty-card');
      if (readyRun && readyRun.stepState === 'ready') {
        empty.append(
          node('span', 'focus-mode-session-status is-ready', 'ROUTINE PRÊTE'),
          node('h1', 'focus-mode-empty-title', readyRun.templateName),
          node('p', 'focus-mode-empty-copy', 'Étape ' + readyRun.stepNumber + ' : ' + readyRun.currentStep.activity)
        );
        const launch = button('▶  Lancer cette étape', 'primary focus-mode-action', 'focus-launch-step');
        launch.onclick = handleResumeTemplateRun;
        const skip = button('Passer l’étape', 'small secondary', 'focus-skip-step');
        skip.onclick = handleSkipReadyTemplateStep;
        const actions = node('div', 'focus-mode-controls');
        actions.append(launch, skip);
        empty.appendChild(actions);
      } else {
        empty.append(
          node('span', 'focus-mode-session-status is-ready', 'SESSION TERMINÉE'),
          node('h1', 'focus-mode-empty-title', 'Bien joué.'),
          node('p', 'focus-mode-empty-copy', 'Il n’y a plus de chronomètre actif à afficher.')
        );
      }
      body.appendChild(empty);
    }

    const asyncItems = normalizeAsyncTimersList(state.activeAsyncTimers);
    if (asyncItems.length) {
      const parallel = node('section', 'focus-mode-parallel-section');
      parallel.appendChild(node('h2', 'focus-mode-parallel-title', 'Activités en parallèle'));
      for (const item of asyncItems) {
        const progress = computeAsyncTimerProgress(item);
        const row = node('div', 'focus-mode-parallel-row');
        const info = node('div', 'focus-mode-parallel-info');
        info.append(
          node('strong', 'focus-mode-parallel-name', item.activity),
          node(
            'span',
            'focus-mode-parallel-meta',
            progress.targetSecs
              ? (progress.isOverdue ? 'Durée cible dépassée' : 'Objectif ' + item.targetMins + ' min')
              : 'Chronomètre parallèle'
          )
        );
        const clockNode = node('span', 'focus-mode-parallel-clock', clock(progress.elapsedSecs));
        clockNode.dataset.asyncTimerClock = item.id;
        const stopAsync = button('Terminer', 'small secondary', 'focus-stop-parallel');
        stopAsync.dataset.focusStopParallel = item.id;
        stopAsync.onclick = () => handleStopAsyncTimer(item.id);
        row.append(info, clockNode, stopAsync);
        parallel.appendChild(row);
      }
      body.appendChild(parallel);
    }

    const footer = node(
      'p',
      'focus-mode-footer',
      'Espace : pause / reprise  ·  Échap : quitter le mode Focus'
    );
    screen.append(topbar, body, footer);
    return screen;
  }

  function openCommandPalette() {
    if (state.modal) return;
    commandPaletteQuery = '';
    commandPaletteActiveIndex = 0;
    state.modal = { type: 'command-palette' };
    rerender();
  }

  function header() {
    const h = node('header', 'app-header mobile-header');
    const brandRow = node('div', 'header-brand-row');
    const brandLeft = node('div', 'header-brand-left');

    const iconWrap = node('div', 'header-app-icon');
    iconWrap.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="13" r="8"/>
      <path d="M12 9v4l2.5 2.5"/>
      <path d="M12 5V2"/>
      <path d="M10 2h4"/>
    </svg>`;

    const titleGroup = node('div', 'header-title-group');
    const title = node('h1', 'lt-title mobile-title', 'Carnet du temps');
    const subtitle = node('span', 'mobile-subtitle', getFormattedCurrentDate());
    titleGroup.append(title, subtitle);
    brandLeft.append(iconWrap, titleGroup);

    const brandRight = node('div', 'header-brand-right');

    const historyStatus = getHistoryStatus();
    const historyControls = node('div', 'header-history-controls');
    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'header-history-btn';
    undoBtn.dataset.behaviorTarget = 'history-undo';
    undoBtn.disabled = !historyStatus.canUndo;
    undoBtn.setAttribute(
      'aria-label',
      historyStatus.undoLabel ? `Annuler : ${historyStatus.undoLabel}` : 'Annuler'
    );
    undoBtn.title = historyStatus.undoLabel
      ? `Annuler : ${historyStatus.undoLabel} (Ctrl+Z)`
      : 'Rien à annuler (Ctrl+Z)';
    undoBtn.innerHTML = `<svg viewBox="0 0 24 24" width="15" height="15" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11"/></svg>`;
    undoBtn.onclick = () => performUndo();

    const redoBtn = document.createElement('button');
    redoBtn.type = 'button';
    redoBtn.className = 'header-history-btn';
    redoBtn.dataset.behaviorTarget = 'history-redo';
    redoBtn.disabled = !historyStatus.canRedo;
    redoBtn.setAttribute(
      'aria-label',
      historyStatus.redoLabel ? `Rétablir : ${historyStatus.redoLabel}` : 'Rétablir'
    );
    redoBtn.title = historyStatus.redoLabel
      ? `Rétablir : ${historyStatus.redoLabel} (Ctrl+Y)`
      : 'Rien à rétablir (Ctrl+Y)';
    redoBtn.innerHTML = `<svg viewBox="0 0 24 24" width="15" height="15" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5v0A5.5 5.5 0 0 0 9.5 20H13"/></svg>`;
    redoBtn.onclick = () => performRedo();

    historyControls.append(undoBtn, redoBtn);
    brandRight.appendChild(historyControls);

    const commandPaletteBtn = document.createElement('button');
    commandPaletteBtn.type = 'button';
    commandPaletteBtn.className = 'header-command-btn';
    commandPaletteBtn.dataset.commandPaletteTrigger = 'true';
    commandPaletteBtn.setAttribute('aria-label', 'Ouvrir la palette d’actions');
    commandPaletteBtn.title = 'Rechercher une page, une activité ou une action (Ctrl/⌘ + K)';
    commandPaletteBtn.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>';
    commandPaletteBtn.append(
      node('span', 'header-command-label', 'Actions'),
      node('kbd', 'header-command-shortcut', 'Ctrl K')
    );
    commandPaletteBtn.onclick = openCommandPalette;
    brandRight.appendChild(commandPaletteBtn);

    if (state.activeTimer) {
      const activeBadge = node('div', 'header-active-timer-badge');
      activeBadge.innerHTML = `<span class="pulse-dot"></span><span>Chrono en cours</span>`;
      attachTooltip(activeBadge, 'header.activeTimer');
      activeBadge.onclick = () => {
        routeManager.navigate('entry');
      };
      brandRight.appendChild(activeBadge);
    }

    const mobileSnap = pwaController.getSnapshot();
    if (mobileSnap.shouldShowHeaderInstall) {
      const installBtn = document.createElement('button');
      installBtn.type = 'button';
      installBtn.className = 'header-install-btn';
      installBtn.dataset.behaviorTarget = 'pwa-install-header';
      attachTooltip(installBtn, 'header.installPwa');
      installBtn.setAttribute(
        'aria-label',
        mobileSnap.platform === 'desktop' ? 'Installer l’application' : 'Installer l’application mobile'
      );
      const dlIcon = node('span', 'header-install-icon');
      dlIcon.setAttribute('aria-hidden', 'true');
      dlIcon.innerHTML = `<svg viewBox="0 0 24 24" width="15" height="15" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
        <polyline points="7 10 12 15 17 10"/>
        <line x1="12" y1="15" x2="12" y2="3"/>
      </svg>`;
      installBtn.append(dlIcon, node('span', 'header-install-label', 'Installer'));
      installBtn.onclick = handlePwaInstallClick;
      brandRight.appendChild(installBtn);
    }

    const accountBtn = document.createElement('button');
    accountBtn.type = 'button';
    accountBtn.className = `header-account-btn ${state.authUser ? 'is-signed-in' : ''}`.trim();
    accountBtn.dataset.behaviorTarget = 'account-open';
    attachTooltip(accountBtn, 'header.account');
    accountBtn.setAttribute(
      'aria-label',
      state.authUser ? `Compte connecté : ${state.authUser.name || state.authUser.email}` : 'Se connecter avec Google'
    );
    if (state.authUser) {
      const shortName = String(state.authUser.givenName || state.authUser.name || 'Compte').split(/\s+/)[0];
      accountBtn.append(
        createAvatarNode(state.authUser, 'auth-avatar--xs'),
        node('span', 'header-account-label', shortName)
      );
    } else {
      const icon = node('span', 'header-account-icon');
      icon.setAttribute('aria-hidden', 'true');
      icon.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 21a8 8 0 0 0-16 0"/>
        <circle cx="12" cy="8" r="4"/>
      </svg>`;
      accountBtn.append(icon, node('span', 'header-account-label', 'Connexion'));
    }
    accountBtn.onclick = () => {
      state.modal = { type: 'account' };
      state.error = null;
      rerender();
    };
    brandRight.appendChild(accountBtn);

    brandRow.append(brandLeft, brandRight);
    h.appendChild(brandRow);
    return h;
  }

  const NAV_ICONS = {
    entry: `<svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="9"/>
      <polyline points="12 6 12 12 16 14"/>
    </svg>`,
    dashboard: `<svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M18 20V10"/>
      <path d="M12 20V4"/>
      <path d="M6 20v-6"/>
    </svg>`,
    categories: `<svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 9h16"/>
      <path d="M4 15h16"/>
      <path d="M10 3L8 21"/>
      <path d="M16 3l-2 18"/>
    </svg>`,
    pages: `<svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1.5"/>
      <rect x="14" y="3" width="7" height="7" rx="1.5"/>
      <rect x="3" y="14" width="7" height="7" rx="1.5"/>
      <rect x="14" y="14" width="7" height="7" rx="1.5"/>
    </svg>`,
    templates: `<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/>
      <path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>
    </svg>`,
    activities: `<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
    </svg>`,
    entries: `<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
      <path d="M3 3v5h5"/>
      <path d="M12 7v5l4 2"/>
    </svg>`,
    insights: `<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M9 18h6"/>
      <path d="M10 22h4"/>
      <path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/>
    </svg>`,
    'app-usage': `<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M22 12h-4l-3 9L9 3l-3 9H2"/>
    </svg>`,
    data: `<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <ellipse cx="12" cy="5" rx="9" ry="3"/>
      <path d="M3 5v14a9 3 0 0 0 18 0V5"/>
      <path d="M3 12a9 3 0 0 0 18 0"/>
    </svg>`,
    sync: `<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
      <path d="M3 3v5h5"/>
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/>
      <path d="M16 16h5v5"/>
    </svg>`,
    account: `<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M20 21a8 8 0 0 0-16 0"/>
      <circle cx="12" cy="8" r="4"/>
    </svg>`,
    mobile: `<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <rect x="6" y="2" width="12" height="20" rx="2"/>
      <line x1="12" y1="18" x2="12.01" y2="18"/>
    </svg>`,
    tiles: `<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="3" width="8" height="8" rx="1"/>
      <rect x="13" y="3" width="8" height="8" rx="1"/>
      <rect x="3" y="13" width="8" height="8" rx="1"/>
      <rect x="13" y="13" width="8" height="8" rx="1"/>
    </svg>`,
    tags: `<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/>
      <line x1="7" y1="7" x2="7.01" y2="7"/>
    </svg>`,
  };

  function getTimerCompareConfig() {
    const ui = state.uiState || DEFAULT_UI_STATE;
    return {
      mode: ui.timerCompareMode || 'auto',
      aggregation: ui.timerCompareAggregation || 'avg',
      period: ui.timerComparePeriod || '30',
      matchTimeWindow: ui.timerCompareMatchTimeWindow !== undefined ? Boolean(ui.timerCompareMatchTimeWindow) : true,
      toleranceMins: Number(ui.timerCompareToleranceMins) || 60,
    };
  }

  function getEntriesDisplayPrefs() {
    const ui = state.uiState || DEFAULT_UI_STATE;
    return {
      expandMilestones: Boolean(ui.entriesExpandMilestones),
      coalesceSimilar: Boolean(ui.entriesCoalesceSimilar),
      coalesceMaxGapMins: normalizeCoalesceMaxGapMins(ui.entriesCoalesceMaxGapMins ?? 15),
    };
  }

  function getTodayDisplayPrefs() {
    const ui = state.uiState || DEFAULT_UI_STATE;
    return {
      expandMilestones: Boolean(ui.todayExpandMilestones),
      coalesceSimilar: Boolean(ui.todayCoalesceSimilar),
      coalesceMaxGapMins: normalizeCoalesceMaxGapMins(ui.todayCoalesceMaxGapMins ?? 15),
    };
  }

  async function handleUpdateEntryMeta(entryId, patch = {}, checkpointLabel = 'Modification des métadonnées') {
    if (!entryId) return false;
    const idx = (state.entries || []).findIndex(e => e.id === entryId);
    if (idx < 0) return false;
    recordUndoCheckpoint(checkpointLabel);
    const current = state.entries[idx];
    const nextTags = patch.tags !== undefined ? normalizeEntryTagRefs(patch.tags) : normalizeEntryTagRefs(current.tags);
    const nextMilestones = patch.milestones !== undefined ? normalizeEntryMilestones(patch.milestones) : normalizeEntryMilestones(current.milestones);
    const nextRefLinks = patch.referenceLinks !== undefined ? normalizeReferenceLinks(patch.referenceLinks) : normalizeReferenceLinks(current.referenceLinks);
    const nextIsRef = patch.isReference !== undefined ? Boolean(patch.isReference) : Boolean(current.isReference);
    const nextRefPhases = patch.referencePhases !== undefined
      ? normalizeReferencePhases(patch.referencePhases)
      : normalizeReferencePhases(current.referencePhases);

    state.entries = state.entries.map((entry, i) => (
      i !== idx
        ? entry
        : {
            ...entry,
            tags: nextTags,
            milestones: nextMilestones,
            referenceLinks: nextRefLinks,
            ...(nextIsRef ? { isReference: true, referencePhases: nextRefPhases } : { isReference: false, referencePhases: [] }),
          }
    ));
    syncCollectionRefsToStateManager();
    await persistSafelyForAction('entry-meta');
    rerender();
    return true;
  }

  async function handleUpdateActiveTimerMeta(patch = {}) {
    if (!state.activeTimer) return false;
    recordUndoCheckpoint('Mise à jour chrono (étiquettes / jalons)');
    const next = {
      ...state.activeTimer,
      ...(patch.tags !== undefined ? { tags: normalizeEntryTagRefs(patch.tags) } : {}),
      ...(patch.milestones !== undefined ? { milestones: normalizeEntryMilestones(patch.milestones) } : {}),
      ...(patch.referenceLinks !== undefined ? { referenceLinks: normalizeReferenceLinks(patch.referenceLinks) } : {}),
    };
    state.activeTimer = next;
    state.timerUpdatedAt = Date.now();
    dispatchStateAction(() => _stateManager?.actions?.patchActiveTimerMeta?.(patch));
    await persistSafelyForAction('timer-meta');
    rerender();
    return true;
  }

  async function handleUpdatePausedTimerMeta(timerId, patch = {}) {
    if (!timerId || !Array.isArray(state.pausedTimers)) return false;
    recordUndoCheckpoint('Mise à jour chrono en pause');
    state.pausedTimers = state.pausedTimers.map((p) => (
      p.id !== timerId
        ? p
        : {
            ...p,
            ...(patch.tags !== undefined ? { tags: normalizeEntryTagRefs(patch.tags) } : {}),
            ...(patch.milestones !== undefined ? { milestones: normalizeEntryMilestones(patch.milestones) } : {}),
            ...(patch.referenceLinks !== undefined ? { referenceLinks: normalizeReferenceLinks(patch.referenceLinks) } : {}),
          }
    ));
    syncCollectionRefsToStateManager();
    await persistSafelyForAction('paused-timer-meta');
    rerender();
    return true;
  }

  async function handleUpdateAsyncTimerMeta(timerId, patch = {}) {
    const list = normalizeAsyncTimersList(state.activeAsyncTimers);
    if (!timerId || !list.length) return false;
    recordUndoCheckpoint('Mise à jour chrono parallèle');
    state.activeAsyncTimers = list.map((item) => (
      item.id !== timerId
        ? item
        : {
            ...item,
            ...(patch.tags !== undefined ? { tags: normalizeEntryTagRefs(patch.tags) } : {}),
            ...(patch.milestones !== undefined ? { milestones: normalizeEntryMilestones(patch.milestones) } : {}),
            ...(patch.referenceLinks !== undefined ? { referenceLinks: normalizeReferenceLinks(patch.referenceLinks) } : {}),
          }
    ));
    syncCollectionRefsToStateManager();
    await persistSafelyForAction('async-timer-meta');
    rerender();
    return true;
  }

  function renderEntryMetaTokens({
    entry = null,
    tagsValue = null,
    milestonesValue = null,
    referenceLinksValue = null,
    isReferenceValue = null,
    referencePhasesValue = null,
    compact = false,
    centered = false,
    onRemoveTag = null,
    onRemoveMilestone = null,
  } = {}) {
    const tagItems = resolveEntryTagItems(tagsValue ?? entry?.tags ?? [], state.tags || []);
    const milestoneItems = resolveEntryMilestoneItems(milestonesValue ?? entry?.milestones ?? [], state.milestones || []);
    const refLinks = normalizeReferenceLinks(referenceLinksValue ?? entry?.referenceLinks ?? []);
    const isRef = isReferenceValue !== null ? Boolean(isReferenceValue) : Boolean(entry?.isReference);
    const refPhases = normalizeReferencePhases(referencePhasesValue ?? entry?.referencePhases ?? []);

    if (!tagItems.length && !milestoneItems.length && !refLinks.length && !isRef) {
      return null;
    }

    const row = node('div', `meta-tokens-row ${centered ? 'is-centered' : ''}`.trim());
    row.dataset.metaTokensRow = 'true';

    for (const item of tagItems) {
      const tok = node('span', 'meta-token is-tag');
      tok.dataset.tagToken = item.tagId;
      tok.dataset.tagPhase = item.phase;
      const swatch = node('span', 'meta-token-swatch');
      swatch.style.backgroundColor = item.color;
      tok.append(
        swatch,
        node('span', 'meta-token-phase', compact ? item.phaseShortLabel : item.phaseLabel),
        node('span', 'meta-token-label', item.label)
      );
      if (typeof onRemoveTag === 'function') {
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'meta-token-remove';
        rm.textContent = '×';
        rm.setAttribute('aria-label', `Retirer l’étiquette ${item.label}`);
        rm.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          onRemoveTag(item);
        };
        tok.appendChild(rm);
      }
      row.appendChild(tok);
    }

    for (const ms of milestoneItems) {
      const tok = node('span', 'meta-token is-milestone');
      tok.dataset.milestoneToken = ms.milestoneId;
      tok.dataset.milestonePhase = ms.phase;
      const swatch = node('span', 'meta-token-swatch');
      swatch.style.backgroundColor = ms.color;
      tok.append(
        swatch,
        node('span', 'meta-token-phase', `Jalon · ${compact ? ms.phaseShortLabel : ms.phaseLabel}`),
        node('span', 'meta-token-label', ms.label)
      );
      if (ms.atTime) {
        tok.appendChild(node('span', 'meta-token-time', ms.atTime));
      }
      if (typeof onRemoveMilestone === 'function') {
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'meta-token-remove';
        rm.textContent = '×';
        rm.setAttribute('aria-label', `Retirer le jalon ${ms.label}`);
        rm.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          onRemoveMilestone(ms);
        };
        tok.appendChild(rm);
      }
      row.appendChild(tok);
    }

    if (isRef) {
      const tok = node('span', 'meta-token is-reference');
      tok.dataset.referenceBadge = 'true';
      const phasesText = refPhases.length
        ? refPhases.map(p => REFERENCE_PHASE_LABELS[p] || p).join('/')
        : 'Temps de réf.';
      tok.append(
        node('span', 'meta-token-phase', 'Réf.'),
        node('span', 'meta-token-label', phasesText)
      );
      row.appendChild(tok);
    }

    if (refLinks.length > 0 && compact) {
      const tok = node('span', 'meta-token is-reference');
      tok.dataset.referenceLinksCount = String(refLinks.length);
      tok.append(
        node('span', 'meta-token-phase', 'Vs réf.'),
        node('span', 'meta-token-label', `${refLinks.length}`)
      );
      row.appendChild(tok);
    }

    return row;
  }

  function renderReferenceComparisonList({
    targetEntry = null,
    activeTimer = null,
    referenceLinks = null,
    nowTs = Date.now(),
    compact = false,
  } = {}) {
    const cmp = compareWithReferenceLinks({
      targetEntry,
      activeTimer,
      entries: state.entries || [],
      referenceLinks,
      refDate: today(),
      nowTs,
    });
    if (!cmp.hasLinks) return null;

    const list = node('div', 'reference-comparison-list');
    list.dataset.referenceComparisonList = 'true';
    for (const item of cmp.items) {
      const row = node('div', 'reference-comparison-row');
      row.dataset.refComparePhase = item.phase;
      row.dataset.refEntryId = item.refEntryId;

      const main = node('div', 'reference-comparison-main');
      main.appendChild(node('span', 'meta-token-phase', item.phaseLabel));
      if (item.missing || !item.refSnapshot) {
        main.appendChild(node('span', 'muted', 'Entrée de référence introuvable'));
      } else {
        const refLabel = `${item.refSnapshot.activity} (${item.refSnapshot.date} ${item.refSnapshot.start}–${item.refSnapshot.end} · ${item.refSnapshot.formattedDuration})`;
        main.appendChild(node('strong', null, refLabel));
        if (item.note) main.appendChild(node('span', 'muted', `· ${item.note}`));
      }
      row.appendChild(main);

      if (!item.missing && item.refSnapshot && cmp.targetSnapshot) {
        const deltas = node('div', 'reference-comparison-main');
        deltas.append(
          node('span', 'reference-delta-chip', `Début ${item.startLabel}`),
          node('span', 'reference-delta-chip', `Durée ${item.durationLabel}`)
        );
        if (!compact) {
          deltas.appendChild(node('span', 'reference-delta-chip', `Fin ${item.endLabel}`));
        }
        row.appendChild(deltas);
      }

      list.appendChild(row);
    }
    return list;
  }

  function renderTagAndMilestonePicker({
    title = 'Étiquettes & Jalons',
    tagsValue = [],
    milestonesValue = [],
    defaultPhase = TAG_PHASES.PENDANT,
    showMilestoneAtTime = true,
    onChange = () => {},
  } = {}) {
    const wrap = node('div', 'picker-panel');
    wrap.dataset.tagMilestonePicker = 'true';
    let currentPhase = TAG_PHASE_LIST.includes(defaultPhase) ? defaultPhase : TAG_PHASES.PENDANT;
    let currentTags = normalizeEntryTagRefs(tagsValue);
    let currentMilestones = normalizeEntryMilestones(milestonesValue);

    const headerRow = node('div', 'picker-header-row');
    headerRow.appendChild(node('span', 'picker-title', title));

    const phaseControl = node('div', 'phase-segmented-control');
    phaseControl.setAttribute('role', 'group');
    phaseControl.setAttribute('aria-label', 'Phase temporelle');
    const phaseButtons = new Map();
    for (const p of TAG_PHASE_LIST) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `phase-segment-btn ${currentPhase === p ? 'active' : ''}`.trim();
      btn.dataset.behaviorTarget = `picker-phase-${p}`;
      btn.textContent = TAG_PHASE_LABELS[p];
      phaseButtons.set(p, btn);
      phaseControl.appendChild(btn);
    }
    headerRow.appendChild(phaseControl);
    attachTooltip(phaseControl, 'Choisissez le moment de la session concerné : Avant, Pendant ou Après');
    headerRow.appendChild(createFeatureInfoButton('tags.info', 'Aide sur les étiquettes et jalons'));
    wrap.appendChild(headerRow);

    const attachedHost = node('div', 'picker-attached-host');
    const tagsChoicesHost = node('div', 'picker-chips-row');
    const milestonesChoicesHost = node('div', 'picker-chips-row');

    const emitChange = (nextTags, nextMilestones) => {
      currentTags = normalizeEntryTagRefs(nextTags);
      currentMilestones = normalizeEntryMilestones(nextMilestones);
      onChange({ tags: currentTags, milestones: currentMilestones });
      refreshPickerDom();
    };

    const refreshPickerDom = () => {
      for (const [p, btn] of phaseButtons.entries()) {
        const active = p === currentPhase;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      }

      attachedHost.replaceChildren();
      const attachedTokens = renderEntryMetaTokens({
        tagsValue: currentTags,
        milestonesValue: currentMilestones,
        onRemoveTag: (item) => {
          emitChange(removeEntryTagRef(currentTags, item.tagId, item.phase), currentMilestones);
        },
        onRemoveMilestone: (ms) => {
          emitChange(currentTags, removeEntryMilestone(currentMilestones, ms.id || ms.milestoneId, ms.phase));
        },
      });
      if (attachedTokens) attachedHost.appendChild(attachedTokens);

      tagsChoicesHost.replaceChildren();
      const catalogTags = normalizeTagsList(state.tags || []);
      if (!catalogTags.length) {
        tagsChoicesHost.appendChild(node('span', 'muted', 'Aucune étiquette — créez-en une ci-dessous'));
      } else {
        for (const tag of catalogTags) {
          const isAttached = currentTags.some(ref => ref.tagId === tag.id && ref.phase === currentPhase);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `picker-choice-btn ${isAttached ? 'active' : ''}`.trim();
          btn.dataset.tagChoiceId = tag.id;
          const sw = node('span', 'meta-token-swatch');
          sw.style.backgroundColor = tag.color;
          btn.append(sw, document.createTextNode(`${isAttached ? '✓ ' : ''}${tag.label}`));
          btn.onclick = () => {
            emitChange(toggleEntryTagRef(currentTags, tag.id, currentPhase), currentMilestones);
          };
          tagsChoicesHost.appendChild(btn);
        }
      }

      milestonesChoicesHost.replaceChildren();
      const catalogMilestones = normalizeMilestonesList(state.milestones || []);
      if (!catalogMilestones.length) {
        milestonesChoicesHost.appendChild(node('span', 'muted', 'Aucun jalon — créez-en un ci-dessous'));
      } else {
        for (const ms of catalogMilestones) {
          const isAttached = currentMilestones.some(att => att.milestoneId === ms.id && att.phase === currentPhase);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `picker-choice-btn ${isAttached ? 'active' : ''}`.trim();
          btn.dataset.milestoneChoiceId = ms.id;
          const sw = node('span', 'meta-token-swatch');
          sw.style.backgroundColor = ms.color;
          btn.append(sw, document.createTextNode(`${isAttached ? '✓ ' : ''}${ms.label}`));
          btn.onclick = () => {
            emitChange(currentTags, toggleEntryMilestone(currentMilestones, ms.id, currentPhase, { label: ms.label }));
          };
          milestonesChoicesHost.appendChild(btn);
        }
      }
    };

    for (const [p, btn] of phaseButtons.entries()) {
      btn.onclick = () => {
        currentPhase = p;
        refreshPickerDom();
      };
    }

    const tagsGroup = node('div', 'picker-group');
    tagsGroup.append(node('span', 'picker-group-label', 'Étiquettes (Avant / Pendant / Après)'), tagsChoicesHost);
    const tagCreateRow = node('div', 'picker-create-row');
    const tagInput = document.createElement('input');
    tagInput.type = 'text';
    tagInput.className = 'picker-create-input';
    tagInput.placeholder = 'Créer ou associer une étiquette…';
    tagInput.dataset.behaviorTarget = 'picker-tag-input';
    const addTagAction = async () => {
      const clean = tagInput.value.trim();
      if (!clean) return;
      const ensured = ensureTagByLabel(state.tags || [], {
        label: clean,
        defaultPhase: currentPhase,
      });
      if (ensured.created) {
        state.tags = ensured.tags;
        syncCollectionRefsToStateManager();
        await persistSafelyForAction('tag-auto-create');
      }
      tagInput.value = '';
      const nextTags = currentTags.some(ref => ref.tagId === ensured.tag.id && ref.phase === currentPhase)
        ? currentTags
        : [...currentTags, { tagId: ensured.tag.id, phase: currentPhase }];
      emitChange(nextTags, currentMilestones);
    };
    tagInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addTagAction();
      }
    });
    const addTagBtn = button('+ Étiquette', 'small secondary', 'picker-tag-add');
    addTagBtn.onclick = () => addTagAction();
    tagCreateRow.append(tagInput, addTagBtn);
    tagsGroup.appendChild(tagCreateRow);

    const milestonesGroup = node('div', 'picker-group');
    milestonesGroup.append(node('span', 'picker-group-label', 'Jalons (auto-créés si nouveaux)'), milestonesChoicesHost);
    const msCreateRow = node('div', 'picker-create-row');
    const msInput = document.createElement('input');
    msInput.type = 'text';
    msInput.className = 'picker-create-input';
    msInput.placeholder = 'Nom du jalon (ex : Préparation, Point mi-parcours…)';
    msInput.dataset.behaviorTarget = 'picker-milestone-input';

    let msTimeInput = null;
    if (showMilestoneAtTime) {
      msTimeInput = document.createElement('input');
      msTimeInput.type = 'time';
      msTimeInput.className = 'picker-time-input';
      msTimeInput.title = 'Heure du jalon (optionnelle)';
      msTimeInput.setAttribute('aria-label', 'Heure du jalon');
    }

    const msNoteInput = document.createElement('input');
    msNoteInput.type = 'text';
    msNoteInput.className = 'picker-note-input';
    msNoteInput.placeholder = 'Note (opt.)';

    const addMsAction = async () => {
      const clean = msInput.value.trim();
      if (!clean) return;
      const ensured = ensureMilestoneByLabel(state.milestones || [], {
        label: clean,
        defaultPhase: currentPhase,
      });
      if (ensured.created) {
        state.milestones = ensured.milestones;
        syncCollectionRefsToStateManager();
        await persistSafelyForAction('milestone-auto-create');
      }
      const atTimeVal = msTimeInput ? msTimeInput.value.trim() : '';
      const noteVal = msNoteInput.value.trim();
      msInput.value = '';
      if (msTimeInput) msTimeInput.value = '';
      msNoteInput.value = '';
      const nextMilestones = addEntryMilestone(currentMilestones, {
        milestoneId: ensured.milestone.id,
        label: ensured.milestone.label,
        phase: currentPhase,
        atTime: atTimeVal,
        note: noteVal,
      });
      emitChange(currentTags, nextMilestones);
    };
    msInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addMsAction();
      }
    });
    const addMsBtn = button('+ Jalon', 'small secondary', 'picker-milestone-add');
    addMsBtn.onclick = () => addMsAction();
    msCreateRow.append(msInput);
    if (msTimeInput) msCreateRow.appendChild(msTimeInput);
    msCreateRow.append(msNoteInput, addMsBtn);
    milestonesGroup.appendChild(msCreateRow);

    wrap.append(attachedHost, tagsGroup, milestonesGroup);
    refreshPickerDom();
    return wrap;
  }

  function renderReferenceLinksPanel({
    targetId = null,
    activity = null,
    referenceLinksValue = [],
    isReferenceValue = false,
    referencePhasesValue = [],
    showMarkAsReference = true,
    defaultPhase = 'pendant',
    targetEntry = null,
    activeTimer = null,
    onChangeLinks = () => {},
    onChangeReferenceFlags = null,
  } = {}) {
    const wrap = node('div', 'reference-links-panel');
    wrap.dataset.referenceLinksPanel = 'true';
    let currentLinks = normalizeReferenceLinks(referenceLinksValue);
    let currentIsRef = Boolean(isReferenceValue);
    let currentRefPhases = normalizeReferencePhases(referencePhasesValue);

    if (showMarkAsReference && typeof onChangeReferenceFlags === 'function') {
      const markBox = node('div', 'reference-mark-box');
      const toggleLabel = document.createElement('label');
      toggleLabel.className = 'reference-mark-toggle';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = currentIsRef;
      cb.dataset.behaviorTarget = 'entry-mark-reference';
      attachTooltip(toggleLabel, 'manual.reference');
      toggleLabel.append(cb, document.createTextNode('Marquer comme temps de référence'));

      const phasesBox = node('div', 'reference-mark-phases');
      const phaseInputs = new Map();
      for (const p of REFERENCE_PHASES) {
        const pLbl = document.createElement('label');
        pLbl.className = 'reference-phase-check';
        const pCb = document.createElement('input');
        pCb.type = 'checkbox';
        pCb.checked = currentRefPhases.includes(p);
        pCb.disabled = !currentIsRef;
        pCb.dataset.referencePhaseCheck = p;
        pCb.onchange = () => {
          const nextPhases = REFERENCE_PHASES.filter(ph => phaseInputs.get(ph)?.checked);
          currentRefPhases = nextPhases;
          onChangeReferenceFlags({ isReference: currentIsRef, referencePhases: currentRefPhases });
        };
        phaseInputs.set(p, pCb);
        pLbl.append(pCb, document.createTextNode(REFERENCE_PHASE_LABELS[p]));
        phasesBox.appendChild(pLbl);
      }

      cb.onchange = () => {
        currentIsRef = cb.checked;
        if (currentIsRef && currentRefPhases.length === 0) {
          currentRefPhases = ['pendant'];
          const penCb = phaseInputs.get('pendant');
          if (penCb) penCb.checked = true;
        }
        for (const pCb of phaseInputs.values()) pCb.disabled = !currentIsRef;
        onChangeReferenceFlags({ isReference: currentIsRef, referencePhases: currentRefPhases });
      };

      markBox.append(toggleLabel, phasesBox);
      wrap.appendChild(markBox);
    }

    const candidates = collectAvailableReferenceEntries(state.entries || [], {
      activity,
      excludeId: targetId,
      preferSameActivity: true,
      limit: 60,
    });

    const builderRow = node('div', 'reference-link-builder');
    const phaseSelect = document.createElement('select');
    phaseSelect.className = 'timer-compare-select';
    phaseSelect.dataset.behaviorTarget = 'reference-link-phase-select';
    for (const p of REFERENCE_PHASES) {
      const opt = document.createElement('option');
      opt.value = p;
      opt.textContent = REFERENCE_PHASE_LABELS[p];
      opt.selected = p === defaultPhase;
      phaseSelect.appendChild(opt);
    }

    const refSelect = document.createElement('select');
    refSelect.className = 'reference-link-select';
    refSelect.dataset.behaviorTarget = 'reference-link-entry-select';
    const placeholderOpt = document.createElement('option');
    placeholderOpt.value = '';
    placeholderOpt.textContent = candidates.length
      ? 'Mentionner une entrée comme référence…'
      : 'Aucune entrée disponible comme référence';
    refSelect.appendChild(placeholderOpt);
    for (const c of candidates) {
      const opt = document.createElement('option');
      opt.value = c.entry.id;
      const star = c.isReference ? '★ ' : '';
      opt.textContent = `${star}${c.entry.activity} · ${c.entry.date} ${c.entry.start}–${c.entry.end} (${formatDuration(c.entry.mins, { durationSecs: c.entry.durationSecs })})`;
      refSelect.appendChild(opt);
    }

    const noteInput = document.createElement('input');
    noteInput.type = 'text';
    noteInput.className = 'picker-note-input';
    noteInput.placeholder = 'Note (opt.)';

    const linkBtn = button('+ Lier réf.', 'small secondary', 'reference-link-add');
    linkBtn.disabled = candidates.length === 0;

    const linksHost = node('div', 'reference-links-host');
    const refreshLinksHost = () => {
      linksHost.replaceChildren();
      if (!currentLinks.length) return;
      const tokensRow = node('div', 'meta-tokens-row');
      for (const link of currentLinks) {
        const refEntry = (state.entries || []).find(e => e.id === link.refEntryId);
        const label = refEntry
          ? `${refEntry.activity} (${refEntry.date} ${refEntry.start})`
          : 'Référence supprimée';
        const tok = node('span', 'meta-token is-reference');
        tok.append(
          node('span', 'meta-token-phase', REFERENCE_PHASE_LABELS[link.phase] || link.phase),
          node('span', 'meta-token-label', label)
        );
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'meta-token-remove';
        rm.textContent = '×';
        rm.setAttribute('aria-label', `Retirer la référence ${label}`);
        rm.onclick = () => {
          currentLinks = removeReferenceLink(currentLinks, link.id || link.refEntryId, link.phase);
          onChangeLinks(currentLinks);
          refreshLinksHost();
        };
        tok.appendChild(rm);
        tokensRow.appendChild(tok);
      }
      linksHost.appendChild(tokensRow);
      if (targetEntry || activeTimer) {
        const cmpList = renderReferenceComparisonList({
          targetEntry,
          activeTimer,
          referenceLinks: currentLinks,
        });
        if (cmpList) linksHost.appendChild(cmpList);
      }
    };

    linkBtn.onclick = () => {
      const refEntryId = refSelect.value;
      if (!refEntryId) return;
      currentLinks = addReferenceLink(currentLinks, {
        refEntryId,
        phase: phaseSelect.value || 'pendant',
        note: noteInput.value.trim(),
      });
      refSelect.value = '';
      noteInput.value = '';
      onChangeLinks(currentLinks);
      refreshLinksHost();
    };

    builderRow.append(phaseSelect, refSelect, noteInput, linkBtn);
    wrap.append(builderRow, linksHost);
    refreshLinksHost();
    return wrap;
  }

  function navigationBar(navProfile) {
    const nav = node('nav', navProfile.navClass);
    nav.setAttribute('aria-label', 'Navigation principale');
    nav.dataset.deviceType = navProfile.deviceType;
    nav.dataset.navLayout = navProfile.navLayout;

    NAV_ROUTES.forEach(({ id, label, shortLabel, shortcutHint }) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.id = `nav-${id}`;
      const isActive = state.tab === id;
      b.className = `mobile-tab-item app-nav-item tab-btn ${isActive ? 'active' : ''}`.trim();
      b.dataset.behaviorTarget = `nav-${id}`;
      b.setAttribute('aria-label', label);
      attachTooltip(b, `nav.${id}`);
      if (isActive) b.setAttribute('aria-current', 'page');

      const iconWrap = node('span', 'mobile-tab-icon');
      iconWrap.innerHTML = NAV_ICONS[id] || '';
      if (id === 'entry' && (state.activeTimer || (state.activeAsyncTimers && state.activeAsyncTimers.length > 0))) {
        iconWrap.appendChild(node('span', 'tab-pulse-badge'));
      }

      const text = navProfile.showFullLabels ? label : shortLabel;
      const labelSpan = node('span', 'mobile-tab-label', text);
      b.append(iconWrap, labelSpan);

      if (navProfile.showKeyboardHints && shortcutHint) {
        const kbd = document.createElement('kbd');
        kbd.className = 'nav-kbd-hint';
        kbd.textContent = shortcutHint;
        b.appendChild(kbd);
      }

      b.onclick = () => {
        routeManager.navigate(id);
      };
      nav.appendChild(b);
    });

    if (navProfile.navLayout === NAV_LAYOUTS.SIDE_RAIL) {
      nav.appendChild(node('div', 'app-nav-section-title', 'Pages & Outils'));
      const secondaryList = node('div', 'app-nav-secondary-list');
      const trashCount = state.deletedItems?.length || 0;
      const visiblePages = getVisibleWidgetPages(getPageVisibilityEnv(navProfile));

      visiblePages.forEach(({ id, label: pageLabel, shortLabel }) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.id = `nav-${id}`;
        const isActive = state.tab === id;
        b.className = `app-nav-item app-nav-item--secondary tab-btn ${isActive ? 'active' : ''}`.trim();
        b.dataset.behaviorTarget = `nav-${id}`;
        b.setAttribute('aria-label', pageLabel);
        attachTooltip(b, `nav.${id}`);
        if (isActive) b.setAttribute('aria-current', 'page');

        const iconWrap = node('span', 'mobile-tab-icon');
        iconWrap.innerHTML = NAV_ICONS[id] || '';
        const labelSpan = node('span', 'mobile-tab-label', shortLabel || pageLabel);
        b.append(iconWrap, labelSpan);

        if (id === 'data' && trashCount > 0) {
          b.appendChild(node('span', 'nav-trash-count', String(trashCount)));
        }

        b.onclick = () => {
          routeManager.navigate(id);
        };
        secondaryList.appendChild(b);
      });
      nav.appendChild(secondaryList);
    } else {
      const hubBtn = document.createElement('button');
      hubBtn.type = 'button';
      hubBtn.id = `nav-${PAGES_HUB_ROUTE.id}`;
      const isActive = isWidgetOrPagesRoute(state.tab);
      hubBtn.className = `mobile-tab-item app-nav-item tab-btn ${isActive ? 'active' : ''}`.trim();
      hubBtn.dataset.behaviorTarget = `nav-${PAGES_HUB_ROUTE.id}`;
      hubBtn.setAttribute('aria-label', PAGES_HUB_ROUTE.label);
      attachTooltip(hubBtn, 'nav.pages');
      if (isActive) hubBtn.setAttribute('aria-current', 'page');

      const iconWrap = node('span', 'mobile-tab-icon');
      iconWrap.innerHTML = NAV_ICONS.pages;
      if ((state.deletedItems?.length || 0) > 0) {
        iconWrap.appendChild(node('span', 'tab-trash-dot'));
      }
      const text = navProfile.showFullLabels ? PAGES_HUB_ROUTE.label : PAGES_HUB_ROUTE.shortLabel;
      hubBtn.append(iconWrap, node('span', 'mobile-tab-label', text));
      hubBtn.onclick = () => {
        routeManager.navigate(PAGES_HUB_ROUTE.id);
      };
      nav.appendChild(hubBtn);
    }

    return nav;
  }

  function floatingTimerBar() {
    const t = state.activeTimer;
    const pausedList = Array.isArray(state.pausedTimers) ? state.pausedTimers : [];
    const asyncList = normalizeAsyncTimersList(state.activeAsyncTimers);
    if (!t && !pausedList.length && !asyncList.length) return document.createDocumentFragment();

    const bar = node('div', 'floating-timer-bar');
    const info = node('div', 'floating-timer-info');
    const actions = node('div', 'floating-timer-actions');

    if (t) {
      const runProgress = computeTemplateRunProgress(state.activeTemplateRun);
      const dot = node('span', 'pulse-dot');
      const act = node('strong', 'floating-timer-activity', t.activity);
      const cat = createCategoryBadge(t.categoryId ?? t.cat, state.categories, { showPath: false, size: 'small' });
      info.append(dot, act, cat);
      if (runProgress) {
        info.appendChild(
          node('span', 'floating-timer-template-step', `Gabarit ${runProgress.stepNumber}/${runProgress.totalSteps}`)
        );
      }
      if (pausedList.length > 0) {
        info.appendChild(
          node('span', 'floating-timer-paused-summary', `· ${pausedList.length} en pause`)
        );
      }
      if (asyncList.length > 0) {
        info.appendChild(
          node('span', 'floating-timer-async-summary', `· +${asyncList.length} en parallèle`)
        );
      }

      const clockNode = node('span', 'floating-timer-clock', clock(elapsedSeconds(t)));
      clockNode.dataset.timerClock = '1';

      if (runProgress) {
        const nextBtn = button(
          runProgress.isLastStep ? 'Terminer ✓' : 'Suivante →',
          'small primary',
          runProgress.isLastStep ? 'floating-template-complete' : 'floating-template-next'
        );
        nextBtn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          handleAdvanceTemplateRun({ recordCurrent: true });
        };
        const skipBtn = button('Passer', 'small secondary', 'floating-template-skip');
        skipBtn.title = 'Passer l’étape en cours sans l’enregistrer';
        skipBtn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          handleAdvanceTemplateRun({ recordCurrent: false });
        };
        actions.append(clockNode, nextBtn, skipBtn);
      } else {
        actions.append(clockNode);
      }

      const pauseBtn = button('⏸', 'small secondary floating-timer-pause', 'floating-timer-pause');
      pauseBtn.setAttribute('aria-label', 'Mettre le chronomètre en pause');
      pauseBtn.title = 'Mettre ce chronomètre en pause';
      pauseBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        pauseActiveTimer();
      };

      const stopBtn = button('Arrêter', 'small danger floating-timer-stop-btn', 'floating-timer-stop');
      stopBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        stopTimer();
      };
      const cancelBtn = button('✕', 'small secondary floating-timer-cancel', 'floating-timer-cancel');
      cancelBtn.setAttribute('aria-label', 'Annuler le chronomètre');
      cancelBtn.title = 'Annuler le chronomètre sans enregistrer';
      cancelBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        requestCancelActiveTimer();
      };
      actions.append(pauseBtn, stopBtn, cancelBtn);
    } else if (pausedList.length > 0) {
      const topPaused = pausedList[0];
      const dot = node('span', 'pulse-dot is-paused');
      const prefix = node('span', 'floating-timer-async-summary', 'En pause ·');
      const act = node('strong', 'floating-timer-activity', topPaused.activity);
      const cat = createCategoryBadge(topPaused.categoryId ?? topPaused.cat, state.categories, { showPath: false, size: 'small' });
      info.append(dot, prefix, act, cat);
      if (pausedList.length > 1) {
        info.appendChild(node('span', 'floating-timer-paused-summary', `· +${pausedList.length - 1}`));
      }

      const clockNode = node('span', 'floating-timer-clock', clock(elapsedSeconds(topPaused)));
      const resumeBtn = button('▶ Reprendre', 'small primary', 'floating-paused-resume');
      resumeBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        resumePausedTimer(topPaused.id);
      };
      const stopPausedBtn = button('Arrêter', 'small danger floating-timer-stop-btn', 'floating-paused-stop');
      stopPausedBtn.title = `Arrêter et enregistrer « ${topPaused.activity} »`;
      stopPausedBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        stopPausedTimer(topPaused.id);
      };
      actions.append(clockNode, resumeBtn, stopPausedBtn);
    } else {
      const firstAsync = asyncList[0];
      const dot = node('span', 'pulse-dot is-async');
      const prefix = node('span', 'floating-timer-async-summary', 'En parallèle ·');
      const act = node('strong', 'floating-timer-activity', firstAsync.activity);
      const cat = createCategoryBadge(firstAsync.categoryId ?? firstAsync.cat, state.categories, { showPath: false, size: 'small' });
      info.append(dot, prefix, act, cat);
      if (asyncList.length > 1) {
        info.appendChild(node('span', 'floating-timer-async-summary', `· +${asyncList.length - 1}`));
      }

      const clockNode = node('span', 'floating-timer-clock', clock(elapsedSeconds(firstAsync)));
      clockNode.dataset.asyncTimerClock = firstAsync.id;
      const stopAsyncBtn = button('Terminer ✓', 'small primary', 'floating-async-stop');
      stopAsyncBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        handleStopAsyncTimer(firstAsync.id);
      };
      actions.append(clockNode, stopAsyncBtn);
    }

    bar.append(info, actions);

    bar.onclick = () => {
      routeManager.navigate('entry');
      requestAnimationFrame(() => {
        root.querySelector('[data-timer-card]')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      });
    };

    return bar;
  }

  function getFormattedCurrentDate() {
    const now = new Date();
    return now.toLocaleDateString('fr-FR', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  }

  function hasLaunchedTimerSession() {
    return Boolean(
      state.activeTimer
      || (Array.isArray(state.activeAsyncTimers) && state.activeAsyncTimers.length > 0)
      || (Array.isArray(state.pausedTimers) && state.pausedTimers.length > 0)
      || state.activeTemplateRun?.stepState === 'ready'
      || lastCompletedEndPrompt?.endContent
    );
  }

  const CARD_ICONS = {
    search: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/></svg>',
    timer: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5"/><path d="M9 2h6"/><path d="M12 2v3"/></svg>',
    today: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/><circle cx="12" cy="15" r="2"/></svg>',
    manual: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    data: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>',
  };

  function resolveActiveEntryCardKey() {
    if (state.editingEntryId) return 'entry-manual';
    if (entryExpandedKey === '__none__') return null;
    if (entryExpandedKey && ENTRY_CARD_KEYS.includes(entryExpandedKey)) return entryExpandedKey;
    if (hasLaunchedTimerSession()) return 'entry-timer';
    if (state.uiState?.todaySummaryCollapsed === false) return 'entry-today';
    return 'entry-search';
  }

  function syncSingleCardDeck(deckEl, activeKey) {
    if (!deckEl) return;
    isSyncingDeck = true;
    try {
      const cards = deckEl.querySelectorAll(':scope > .collapsible-card');
      for (const cardEl of cards) {
        const key = cardEl.dataset.collapsibleKey;
        const shouldOpen = Boolean(activeKey && key === activeKey);
        cardEl.dataset.collapsed = shouldOpen ? 'false' : 'true';
        const detailsEl = cardEl.querySelector(':scope > .collapsible-card-details');
        if (detailsEl) {
          detailsEl._lastAppliedOpen = shouldOpen;
          if (detailsEl.open !== shouldOpen) {
            detailsEl.open = shouldOpen;
          }
        }
      }
    } finally {
      isSyncingDeck = false;
    }
  }

  function setEntryActiveCard(nextKey) {
    if (nextKey === 'entry-today') {
      entryExpandedKey = 'entry-today';
      for (const k of ENTRY_CARD_KEYS) expandedPanels.delete(k);
      expandedPanels.add('entry-today');
      updateUiState({ todaySummaryCollapsed: false });
      rerender();
      return;
    }

    entryExpandedKey = nextKey || '__none__';
    for (const k of ENTRY_CARD_KEYS) expandedPanels.delete(k);
    if (nextKey) expandedPanels.add(nextKey);

    if (state.uiState?.todaySummaryCollapsed === false) {
      updateUiState({ todaySummaryCollapsed: true });
      rerender();
      return;
    }

    const deck = root.querySelector('[data-single-card-deck="entry"]');
    syncSingleCardDeck(deck, nextKey);
  }

  function entryPage() {
    const deck = node('div', 'single-card-deck');
    deck.dataset.singleCardDeck = 'entry';
    if (hasLaunchedTimerSession()) {
      deck.append(
        timerCard(),
        activitySearchCard(),
        todaySummaryCard(),
        entryCard()
      );
    } else {
      deck.append(
        activitySearchCard(),
        timerCard(),
        todaySummaryCard(),
        entryCard()
      );
    }
    return deck;
  }

  function renderWidgetSubpage(pageId, contentNode) {
    const meta = WIDGET_PAGES.find(p => p.id === pageId);
    const f = document.createDocumentFragment();
    const subHeader = node('div', 'subpage-header');
    subHeader.dataset.subpageHeader = pageId;

    const navActions = node('div', 'subpage-nav-actions');
    const backEntryBtn = button('← Chrono', 'small secondary subpage-back-btn', 'subpage-back-entry');
    backEntryBtn.onclick = () => routeManager.navigate('entry');
    const allPagesBtn = button('Toutes les pages', 'small secondary subpage-hub-btn', 'subpage-open-hub');
    allPagesBtn.onclick = () => routeManager.navigate('pages');
    navActions.append(backEntryBtn, allPagesBtn, createFeatureInfoButton(`nav.${pageId}`, `À propos : ${meta?.label || pageId}`));

    const heading = node('div', 'subpage-heading');
    heading.appendChild(node('h2', 'subpage-title', meta?.label || pageId));
    if (meta?.description) {
      heading.appendChild(node('p', 'muted subpage-subtitle', meta.description));
    }

    subHeader.append(navActions, heading);
    f.append(subHeader, contentNode);
    return f;
  }

  function formatWidgetPageMetaSummary(pageId) {
    if (pageId === 'templates') {
      const n = state.activityTemplates?.length || 0;
      return `${n} gabarit${n > 1 ? 's' : ''}`;
    }
    if (pageId === 'activities') {
      const n = state.activities?.length || 0;
      return `${n} activité${n > 1 ? 's' : ''}`;
    }
    if (pageId === 'entries') {
      const n = state.entries?.length || 0;
      return `${n} session${n > 1 ? 's' : ''}`;
    }
    if (pageId === 'insights') {
      const candidates = isConsentGranted() && getBehaviorTracking()
        ? getFeatureCandidates({ limit: 4 }).length
        : 0;
      return candidates > 0
        ? `Habitudes · ${candidates} piste${candidates > 1 ? 's' : ''} locale${candidates > 1 ? 's' : ''}`
        : 'Habitudes & suggestions locales';
    }
    if (pageId === 'app-usage') {
      const cfg = normalizeAppUsageConfig(state.appUsageConfig, state.categories);
      const session = normalizeAppUsageSession(state.appUsageSession);
      const todaySecs = computeTodayAppUsageSeconds(state.entries, cfg, session, today());
      return cfg.enabled
        ? `Actif · ${clock(todaySecs)} aujourd’hui`
        : `Désactivé · ${clock(todaySecs)} aujourd’hui`;
    }
    if (pageId === 'data') {
      const trashCount = state.deletedItems?.length || 0;
      return trashCount > 0
        ? `Export/Import · ${trashCount} dans la corbeille`
        : 'Export/Import · GPS · Corbeille';
    }
    if (pageId === 'sync') {
      const p2pSnap = p2pManager.getSnapshot();
      return p2pSnap.isConnected ? 'Pair P2P connecté' : 'Google Drive & P2P';
    }
    if (pageId === 'account') {
      return state.authUser ? (state.authUser.email || state.authUser.name || 'Connecté') : 'Non connecté';
    }
    if (pageId === 'mobile') {
      const snap = pwaController.getSnapshot();
      const { isWebBrowser, isPwaReady } = resolvePwaBrowserStatus(snap);
      if (snap.isNative) return `Natif ${snap.nativePlatform}`;
      if (snap.isInstalled) return 'Application installée (PWA)';
      if (isWebBrowser && isPwaReady) return 'Navigateur Web (PWA prête)';
      return 'Navigateur Web';
    }
    if (pageId === 'tiles') {
      const slots = state.quickTilesConfig?.slots || [];
      const configured = slots.filter(s => Boolean(s.activity)).length;
      return `${configured} / ${slots.length || 6} tuiles`;
    }
    if (pageId === 'tags') {
      const tCount = state.tags?.length || 0;
      const mCount = state.milestones?.length || 0;
      return `${tCount} étiquette${tCount > 1 ? 's' : ''} · ${mCount} jalon${mCount > 1 ? 's' : ''}`;
    }
    return '';
  }

  function tagsCard() {
    const tags = normalizeTagsList(state.tags || []);
    const milestones = normalizeMilestonesList(state.milestones || []);
    const tagStats = computeTagStatistics({
      entries: state.entries || [],
      tags,
      phaseFilter: tagsCardPhaseFilter,
    });
    const milestoneStats = computeMilestoneStatistics({
      entries: state.entries || [],
      milestones,
      phaseFilter: tagsCardPhaseFilter,
    });
    const refEntries = (state.entries || []).filter(e => Boolean(e?.isReference));

    const { card: c, body: cardBody } = createCollapsibleCard({
      key: 'tags-card',
      title: 'Étiquettes, Jalons & Temps de référence (Avant, Pendant, Après)',
      compactLabel: 'Étiquettes',
      iconSvg: NAV_ICONS.tags,
      badgeText: String(tags.length + milestones.length),
      className: 'tags-card',
      forceOpen: true,
    });

    // Global Phase Filter Bar
    const phaseBar = node('div', 'tags-phase-bar');
    const phaseCtrl = node('div', 'phase-segmented-control');
    for (const opt of [
      { id: 'all', label: 'Toutes phases' },
      { id: TAG_PHASES.AVANT, label: 'Avant' },
      { id: TAG_PHASES.PENDANT, label: 'Pendant' },
      { id: TAG_PHASES.APRES, label: 'Après' },
    ]) {
      const pBtn = document.createElement('button');
      pBtn.type = 'button';
      pBtn.className = `phase-segment-btn ${tagsCardPhaseFilter === opt.id ? 'active' : ''}`.trim();
      pBtn.dataset.behaviorTarget = `tags-phase-tab-${opt.id}`;
      pBtn.textContent = opt.label;
      pBtn.onclick = () => {
        tagsCardPhaseFilter = opt.id;
        rerender();
      };
      phaseCtrl.appendChild(pBtn);
    }
    attachTooltip(phaseCtrl, 'tags.phaseFilter');
    phaseBar.append(
      node('span', 'muted', 'Filtrer les statistiques par phase temporelle :'),
      phaseCtrl,
      createFeatureInfoButton('tags.info', 'Aide étiquettes, jalons et références')
    );
    cardBody.appendChild(phaseBar);

    // ─── Section 1: Étiquettes ───────────────────────────────────────────────
    const tagSec = node('div', 'tags-subcard');
    tagSec.appendChild(node('h3', 'template-subsection-title', 'Étiquettes (Avant, Pendant, Après)'));

    const addBox = node('div', 'tags-create-box');
    const inputRow = node('div', 'tags-create-input-row');
    const labelInput = document.createElement('input');
    labelInput.type = 'text';
    labelInput.className = 'tags-create-label-input';
    labelInput.placeholder = 'Nom de l’étiquette (ex : Focus, Préparation, Débrief…)';
    labelInput.dataset.behaviorTarget = 'tags-create-input';

    const defaultPhaseSelect = document.createElement('select');
    defaultPhaseSelect.className = 'timer-compare-select';
    for (const p of TAG_PHASE_LIST) {
      const opt = document.createElement('option');
      opt.value = p;
      opt.textContent = TAG_PHASE_LABELS[p];
      opt.selected = p === TAG_PHASES.APRES;
      defaultPhaseSelect.appendChild(opt);
    }

    const colorInput = document.createElement('input');
    colorInput.type = 'color';
    colorInput.className = 'tags-create-color-input';
    colorInput.value = DEFAULT_TAG_COLORS[tags.length % DEFAULT_TAG_COLORS.length];

    const addBtn = button('Créer l’étiquette', 'primary tags-create-btn', 'tags-create-submit');
    addBtn.onclick = async () => {
      const val = labelInput.value.trim();
      if (!val) {
        errorManager.handleError(new Error('Veuillez saisir un nom d’étiquette.'), 'tags');
        return;
      }
      recordUndoCheckpoint(`Création étiquette « ${val} »`);
      state.tags = upsertTagInList(state.tags || [], {
        id: crypto.randomUUID(),
        label: val,
        color: colorInput.value,
        defaultPhase: defaultPhaseSelect.value || TAG_PHASES.APRES,
      });
      labelInput.value = '';
      syncCollectionRefsToStateManager();
      await persist();
      errorManager.notifySuccess(`Étiquette « ${val} » créée !`);
      rerender();
    };
    inputRow.append(labelInput, defaultPhaseSelect, colorInput, addBtn);
    addBox.appendChild(inputRow);
    tagSec.appendChild(addBox);

    const tagSummary = node('div', 'tags-summary-strip');
    for (const boxData of [
      { label: 'Sessions étiquetées', val: `${tagStats.taggedSessions} / ${tagStats.totalSessions}` },
      { label: 'Temps étiqueté', val: tagStats.formattedTagged },
      { label: 'Avant / Pendant / Après', val: `${tagStats.phaseTotals.avant.count} · ${tagStats.phaseTotals.pendant.count} · ${tagStats.phaseTotals.apres.count}` },
    ]) {
      const b = node('div', 'tags-summary-box');
      b.append(node('span', 'tags-summary-label', boxData.label), node('strong', 'tags-summary-val', boxData.val));
      tagSummary.appendChild(b);
    }
    tagSec.appendChild(tagSummary);

    if (!tagStats.allItems.length) {
      tagSec.appendChild(node('p', 'empty', 'Aucune étiquette créée.'));
    } else {
      const table = node('div', 'tags-stats-table');
      for (const item of tagStats.allItems) {
        const row = node('div', 'tags-stat-row');
        row.dataset.tagStatId = item.id;
        const main = node('div', 'tags-stat-main');
        const titleLine = node('div', 'tags-stat-title-line');
        const swatch = node('span', 'meta-token-swatch');
        swatch.style.backgroundColor = item.color;
        titleLine.append(
          swatch,
          node('strong', 'tag-name', item.label)
        );
        if (item.defaultPhase) {
          titleLine.appendChild(node('span', 'meta-token-phase', TAG_PHASE_LABELS[item.defaultPhase] || item.defaultPhase));
        }
        main.appendChild(titleLine);

        const phaseBreakdown = `Av. ${item.phases.avant.count} (${item.phases.avant.formattedTotal}) · Pend. ${item.phases.pendant.count} (${item.phases.pendant.formattedTotal}) · Ap. ${item.phases.apres.count} (${item.phases.apres.formattedTotal})`;
        main.appendChild(node('div', 'tags-stat-phases-line', phaseBreakdown));
        if (item.topActivities.length > 0) {
          main.appendChild(
            node('div', 'muted', `Activités : ${item.topActivities.map(a => `${a.name} (${a.formattedTotal})`).join(', ')}`)
          );
        }

        const metrics = node('div', 'tags-stat-metrics');
        metrics.append(
          node('span', null, `${item.count}× · ${item.formattedTotal}`),
          node('span', 'muted', `${item.percentageFormatted}`)
        );
        const delBtn = button('×', 'small danger', `tag-delete-${item.id}`);
        delBtn.title = 'Supprimer cette étiquette';
        delBtn.onclick = async () => {
          const existing = (state.tags || []).find(x => x.id === item.id);
          recordUndoCheckpoint(`Suppression étiquette « ${item.label} »`);
          if (existing) recordDeletedItem({ kind: TRASH_ITEM_KINDS.TAG, item: existing });
          state.tags = deleteTagFromList(state.tags || [], item.id);
          syncCollectionRefsToStateManager();
          await persist();
          errorManager.notifyInfo(`Étiquette « ${item.label} » supprimée.`);
          rerender();
        };
        metrics.appendChild(delBtn);
        row.append(main, metrics);
        table.appendChild(row);
      }
      tagSec.appendChild(table);
    }
    cardBody.appendChild(tagSec);

    // ─── Section 2: Jalons ──────────────────────────────────────────────────
    const msSec = node('div', 'tags-subcard');
    msSec.appendChild(node('h3', 'template-subsection-title', 'Jalons (Avant, Pendant, Après) & Statistiques'));

    const msAddRow = node('div', 'tags-create-input-row');
    const msLabelInput = document.createElement('input');
    msLabelInput.type = 'text';
    msLabelInput.className = 'tags-create-label-input';
    msLabelInput.placeholder = 'Nom du jalon (ex : Ouverture, Relecture, Livraison…)';
    msLabelInput.dataset.behaviorTarget = 'milestones-create-input';

    const msPhaseSelect = document.createElement('select');
    msPhaseSelect.className = 'timer-compare-select';
    for (const p of MILESTONE_PHASE_LIST) {
      const opt = document.createElement('option');
      opt.value = p;
      opt.textContent = MILESTONE_PHASE_LABELS[p];
      opt.selected = p === MILESTONE_PHASES.PENDANT;
      msPhaseSelect.appendChild(opt);
    }

    const msColorInput = document.createElement('input');
    msColorInput.type = 'color';
    msColorInput.className = 'tags-create-color-input';
    msColorInput.value = DEFAULT_MILESTONE_COLORS[milestones.length % DEFAULT_MILESTONE_COLORS.length];

    const addMsBtn = button('Créer le jalon', 'primary tags-create-btn', 'milestones-create-submit');
    addMsBtn.onclick = async () => {
      const val = msLabelInput.value.trim();
      if (!val) {
        errorManager.handleError(new Error('Veuillez saisir un nom de jalon.'), 'milestones');
        return;
      }
      recordUndoCheckpoint(`Création jalon « ${val} »`);
      state.milestones = upsertMilestoneInList(state.milestones || [], {
        id: crypto.randomUUID(),
        label: val,
        color: msColorInput.value,
        defaultPhase: msPhaseSelect.value || MILESTONE_PHASES.PENDANT,
      });
      msLabelInput.value = '';
      syncCollectionRefsToStateManager();
      await persist();
      errorManager.notifySuccess(`Jalon « ${val} » créé !`);
      rerender();
    };
    msAddRow.append(msLabelInput, msPhaseSelect, msColorInput, addMsBtn);
    msSec.appendChild(msAddRow);

    const msSummary = node('div', 'tags-summary-strip');
    for (const boxData of [
      { label: 'Sessions jalonnées', val: `${milestoneStats.milestoneSessions} / ${milestoneStats.totalSessions}` },
      { label: 'Occurrences de jalons', val: `${milestoneStats.totalAttachments} (${milestoneStats.formattedMilestoneTime})` },
      { label: 'Avant / Pendant / Après', val: `${milestoneStats.phaseTotals.avant.count} · ${milestoneStats.phaseTotals.pendant.count} · ${milestoneStats.phaseTotals.apres.count}` },
    ]) {
      const b = node('div', 'tags-summary-box');
      b.append(node('span', 'tags-summary-label', boxData.label), node('strong', 'tags-summary-val', boxData.val));
      msSummary.appendChild(b);
    }
    msSec.appendChild(msSummary);

    if (!milestoneStats.allItems.length) {
      msSec.appendChild(node('p', 'empty', 'Aucun jalon créé. Ajoutez-en ici ou directement sur une activité/entrée.'));
    } else {
      const msTable = node('div', 'tags-stats-table');
      for (const item of milestoneStats.allItems) {
        const row = node('div', 'tags-stat-row');
        row.dataset.milestoneStatId = item.id;
        const main = node('div', 'tags-stat-main');
        const titleLine = node('div', 'tags-stat-title-line');
        const swatch = node('span', 'meta-token-swatch');
        swatch.style.backgroundColor = item.color;
        titleLine.append(swatch, node('strong', 'tag-name', item.label));
        main.appendChild(titleLine);

        const phaseBreakdown = `Av. ${item.phases.avant.count} (${item.phases.avant.formattedTotal}) · Pend. ${item.phases.pendant.count} (${item.phases.pendant.formattedTotal}) · Ap. ${item.phases.apres.count} (${item.phases.apres.formattedTotal})`;
        main.appendChild(node('div', 'tags-stat-phases-line', phaseBreakdown));
        if (item.topActivities.length > 0) {
          main.appendChild(
            node('div', 'muted', `Activités : ${item.topActivities.map(a => `${a.name} (${a.formattedTotal})`).join(', ')}`)
          );
        }

        const metrics = node('div', 'tags-stat-metrics');
        metrics.append(
          node('span', null, `${item.occurrenceCount} occ. (${item.count} sess.) · ${item.formattedTotal}`),
          node('span', 'muted', `${item.percentageFormatted}`)
        );
        const delBtn = button('×', 'small danger', `milestone-delete-${item.id}`);
        delBtn.title = 'Supprimer ce jalon';
        delBtn.onclick = async () => {
          const existing = (state.milestones || []).find(x => x.id === item.id);
          recordUndoCheckpoint(`Suppression jalon « ${item.label} »`);
          if (existing) recordDeletedItem({ kind: TRASH_ITEM_KINDS.MILESTONE, item: existing });
          state.milestones = deleteMilestoneFromList(state.milestones || [], item.id);
          syncCollectionRefsToStateManager();
          await persist();
          errorManager.notifyInfo(`Jalon « ${item.label} » supprimé.`);
          rerender();
        };
        metrics.appendChild(delBtn);
        row.append(main, metrics);
        msTable.appendChild(row);
      }
      msSec.appendChild(msTable);
    }
    cardBody.appendChild(msSec);

    // ─── Section 3: Temps de référence ──────────────────────────────────────
    const refSec = node('div', 'tags-subcard');
    refSec.appendChild(node('h3', 'template-subsection-title', `Temps de référence enregistrés (${refEntries.length})`));
    if (!refEntries.length) {
      refSec.appendChild(node('p', 'empty', 'Aucune entrée marquée comme temps de référence. Cochez « Marquer comme temps de référence » sur une entrée existante ou lors de la saisie.'));
    } else {
      const refList = node('div', 'tags-stats-table');
      for (const refE of refEntries) {
        const row = node('div', 'tags-stat-row');
        row.dataset.referenceEntryRow = refE.id;
        const main = node('div', 'tags-stat-main');
        const phases = normalizeReferencePhases(refE.referencePhases);
        main.append(
          node('strong', null, `${refE.activity} · ${refE.date} ${refE.start}–${refE.end} (${formatDuration(refE.mins, { durationSecs: refE.durationSecs })})`),
          node('div', 'muted', `Phases : ${phases.length ? phases.map(p => REFERENCE_PHASE_LABELS[p] || p).join(', ') : 'Toutes'}`)
        );
        const unmarkBtn = button('Retirer réf.', 'small secondary', 'reference-unmark');
        unmarkBtn.onclick = () => handleUpdateEntryMeta(refE.id, { isReference: false, referencePhases: [] }, 'Retrait du statut référence');
        row.append(main, unmarkBtn);
        refList.appendChild(row);
      }
      refSec.appendChild(refList);
    }
    cardBody.appendChild(refSec);

    return c;
  }

  function pagesHubPage() {
    const f = document.createDocumentFragment();
    const headerBox = node('section', 'card pages-hub-card');
    headerBox.appendChild(node('h2', 'card-title', 'Pages & Outils'));
    headerBox.appendChild(
      node('p', 'muted pages-hub-intro', 'Accédez directement à chaque module dédié de TimeTracker.')
    );

    const grid = node('div', 'pages-hub-grid');
    const visiblePages = getVisibleWidgetPages(getPageVisibilityEnv());
    for (const page of visiblePages) {
      const tileBtn = document.createElement('button');
      tileBtn.type = 'button';
      tileBtn.className = 'pages-hub-item';
      tileBtn.dataset.behaviorTarget = `hub-open-${page.id}`;
      tileBtn.dataset.pageRoute = page.id;

      const topRow = node('div', 'pages-hub-item-top');
      const iconWrap = node('span', 'pages-hub-item-icon');
      iconWrap.setAttribute('aria-hidden', 'true');
      iconWrap.innerHTML = NAV_ICONS[page.id] || '';
      topRow.append(iconWrap, node('strong', 'pages-hub-item-title', page.label));

      const desc = node('span', 'pages-hub-item-desc', page.description);
      const summary = node('span', 'pages-hub-item-meta', formatWidgetPageMetaSummary(page.id));

      tileBtn.append(topRow, desc, summary);
      attachTooltip(tileBtn, `nav.${page.id}`);
      tileBtn.onclick = () => routeManager.navigate(page.id);
      grid.appendChild(tileBtn);
    }

    headerBox.appendChild(grid);
    f.appendChild(headerBox);
    return f;
  }

  function entriesPage() {
    const frag = document.createDocumentFragment();
    const wrap = document.createDocumentFragment();
    const trashCount = state.deletedItems?.length || 0;
    if (trashCount > 0) {
      const undoBar = node('div', 'trash-inline-banner');
      undoBar.dataset.trashBanner = 'true';
      undoBar.appendChild(
        node(
          'span',
          'trash-inline-text',
          `${trashCount} élément${trashCount > 1 ? 's' : ''} supprimé${trashCount > 1 ? 's' : ''} restaurable${trashCount > 1 ? 's' : ''}`
        )
      );
      const actions = node('div', 'trash-inline-actions');
      const undoLastBtn = button('Annuler la dernière', 'small secondary', 'trash-undo-last');
      undoLastBtn.onclick = () => handleRestoreDeletedItem(null);
      const openTrashBtn = button('Corbeille →', 'small secondary', 'trash-open-data');
      openTrashBtn.onclick = () => {
        dataExpandedKey = 'trash-card';
        routeManager.navigate('data');
      };
      actions.append(undoLastBtn, openTrashBtn);
      undoBar.appendChild(actions);
      wrap.appendChild(undoBar);
    }
    wrap.appendChild(entriesCard());
    frag.appendChild(renderWidgetSubpage('entries', wrap));
    return frag;
  }

  function dataPage() {
    const deck = node('div', 'single-card-deck');
    deck.dataset.singleCardDeck = 'data';
    deck.append(dataCard(), trashCard());
    return renderWidgetSubpage('data', deck);
  }

  function renderGeoOptInControl() {
    const wrap = node('div', 'geo-consent-row');
    wrap.dataset.geoConsentControl = 'true';

    const labelEl = document.createElement('label');
    labelEl.className = 'geo-consent-label';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = Boolean(state.geoTrackingEnabled);
    cb.dataset.behaviorTarget = 'timer-geo-toggle';
    attachTooltip(cb, 'data.geoOptIn');
    cb.onchange = () => handleToggleGeoTracking(cb.checked);

    const textCol = node('span', 'geo-consent-text');
    textCol.append(
      node('strong', 'geo-consent-title', '📍 Enregistrer automatiquement la position de mes activités'),
      node('span', 'geo-consent-sub muted', 'Capture ponctuelle au démarrage et à l’arrêt (stockée localement, révocable, désactivée par défaut)')
    );

    labelEl.append(cb, textCol);
    wrap.appendChild(labelEl);

    if (state.geoTrackingEnabled) {
      const permRow = node('div', 'geo-consent-actions');
      const permState = geoPermissionInfo.state;
      const isNativeRuntime = Boolean(pwaController.getSnapshot().isNative);

      if (permState === 'granted') {
        permRow.appendChild(node('span', 'geo-perm-status is-ok', '✓ Permission GPS accordée'));
      } else if (permState === 'policy-blocked') {
        permRow.appendChild(
          node('span', 'geo-perm-status is-err', '⚠ Bloqué par cet aperçu iframe — ouvrez l’app dans un nouvel onglet')
        );
      } else if (permState === 'insecure-origin') {
        permRow.appendChild(
          node('span', 'geo-perm-status is-err', '⚠ HTTPS requis pour la géolocalisation')
        );
      } else if (permState === 'denied') {
        permRow.appendChild(
          node(
            'span',
            'geo-perm-status is-err',
            isNativeRuntime
              ? '⚠ Permission GPS refusée — activez la localisation dans les réglages de l’application'
              : '⚠ Refusé dans le navigateur (icône 🔒 → Position → Autoriser)'
          )
        );
      } else {
        permRow.appendChild(
          node(
            'span',
            'geo-perm-status is-warn',
            isNativeRuntime ? 'Autorisation GPS requise' : 'Autorisation navigateur requise'
          )
        );
      }

      if (permState !== 'granted' && permState !== 'unsupported') {
        const askBtn = button('Autoriser le GPS', 'small secondary', 'geo-request-permission');
        askBtn.onclick = () => requestGeoPermissionNow();
        permRow.appendChild(askBtn);
      }

      wrap.appendChild(permRow);
    }

    return wrap;
  }

  function renderGeoThresholdControl() {
    const wrap = node('div', 'geo-consent-row');
    const labelEl = document.createElement('label');
    labelEl.className = 'geo-consent-label';
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '0';
    input.max = '50000';
    input.step = '10';
    input.value = String(state.entryDistanceThresholdMeters ?? 50);
    input.className = 'geo-threshold-input';
    attachTooltip(input, 'data.distanceThreshold');
    input.onchange = () => {
      const val = Number(input.value);
      const nextMeters = Number.isFinite(val) && val >= 0 ? Math.round(val) : 50;
      dispatchStateAction(() => _stateManager?.actions?.setUiState?.({ entryDistanceThresholdMeters: nextMeters }));
    };
    const textCol = node('span', 'geo-consent-text');
    textCol.append(
      node('strong', 'geo-consent-title', '📏 Seuil de distance pour afficher la distance et la vitesse'),
      node('span', 'geo-consent-sub muted', 'Afficher la distance parcourue et la vitesse si supérieure à ce seuil (mètres)')
    );
    labelEl.append(input, textCol);
    wrap.append(labelEl, createFeatureInfoButton('data.distanceThreshold', 'Aide sur le seuil de distance et la vitesse'));
    return wrap;
  }

  function renderTimerContentBlock(labelText, contentText, kind = 'start') {
    const clean = typeof contentText === 'string' ? contentText.trim() : '';
    if (!clean) return null;
    const block = node('div', `timer-content-block is-${kind}`);
    block.dataset.timerContentKind = kind;
    block.append(
      node('div', 'timer-content-block-label', labelText),
      node('div', 'timer-content-block-text', clean)
    );
    return block;
  }

  function renderPausedTimersSection() {
    const pausedList = Array.isArray(state.pausedTimers) ? state.pausedTimers : [];
    if (!pausedList.length) return null;

    const section = node('div', 'paused-timers-section');
    section.dataset.pausedTimersSection = 'true';
    const header = node('div', 'paused-timers-header');
    header.append(
      node('strong', 'paused-timers-title', `Chronos en pause (${pausedList.length})`),
      node(
        'span',
        'muted paused-timers-subtitle',
        state.activeTimer
          ? 'Le 1er en pause reprendra automatiquement à la fin du chrono actuel'
          : 'Prêt à être repris'
      )
    );
    section.appendChild(header);

    const listEl = node('div', 'paused-timers-list');
    pausedList.forEach((p, idx) => {
      const row = node('div', `paused-timer-row ${idx === 0 ? 'is-next-auto' : ''}`.trim());
      row.dataset.pausedTimerId = p.id || `paused-${idx}`;

      const info = node('div', 'paused-timer-info');
      const titleLine = node('div', 'paused-timer-title-line');
      titleLine.appendChild(node('strong', 'paused-timer-name', p.activity));
      titleLine.appendChild(createCategoryBadge(p.categoryId ?? p.cat, state.categories, { showPath: false, size: 'small' }));
      if (idx === 0) {
        titleLine.appendChild(node('span', 'paused-timer-auto-tag', 'Reprise auto à la fin'));
      }
      if (p.pausedTemplateRun?.templateName) {
        titleLine.appendChild(node('span', 'paused-timer-template-tag', `Gabarit : ${p.pausedTemplateRun.templateName}`));
      }

      const elapsedClock = clock(elapsedSeconds(p));
      const pSummary = computePauseSummary(p.pauseHistory, {
        pausedMs: p.pausedMs,
        nowTs: Date.now(),
        pausedAt: p.pausedAt,
      });
      const adjustedStartInfo = resolveAdjustedTimerStart(p);
      const startLabel = adjustedStartInfo?.resumeTime
        ? `Reprise : ${adjustedStartInfo.resumeTime}`
        : (adjustedStartInfo?.hasPause
          ? `Début ajusté : ${adjustedStartInfo.startTime}`
          : `Début : ${p.startTime}`);
      const pauseStateLabel = adjustedStartInfo?.pauseStartTime
        ? ` · Pause depuis : ${adjustedStartInfo.pauseStartTime}`
        : (adjustedStartInfo?.resumeTime ? ` · Reprise : ${adjustedStartInfo.resumeTime}` : '');
      const pauseLabel = pSummary.totalPausedMs > 0
        ? ` · En pause : ${formatDuration(pSummary.totalPausedMins, { durationSecs: pSummary.totalPausedSecs })}`
        : '';
      const meta = node(
        'div',
        'paused-timer-meta',
        `${startLabel} · Temps actif cumulé : ${elapsedClock}${pauseStateLabel}${pauseLabel}`
      );
      info.append(titleLine, meta);
      if (pSummary.intervals.length > 0) {
        const historyText = pSummary.intervals.map((interval) => (
          `${formatPauseTimestamp(interval.startTs)} → ${interval.isOngoing ? 'En cours' : formatPauseTimestamp(interval.endTs)} (${clock(interval.durationSecs)})`
        ));
        const history = node('div', 'paused-timer-pause-history', `Historique : ${historyText.join(' · ')}`);
        history.dataset.timerPauseHistory = 'true';
        info.appendChild(history);
      }

      const pausedTokens = renderEntryMetaTokens({ entry: p, compact: true });
      if (pausedTokens) info.appendChild(pausedTokens);

      const actionsRow = node('div', 'paused-timer-actions');
      const attachBtn = button('🏷️', 'small secondary', 'paused-timer-attach');
      attachBtn.title = 'Étiquettes, jalons & références';
      attachBtn.setAttribute('aria-label', `Étiquettes et jalons pour ${p.activity}`);
      attachBtn.onclick = () => {
        pausedQuickAttachId = pausedQuickAttachId === p.id ? null : p.id;
        rerender();
      };

      const resumeBtn = button('▶ Reprendre', 'small primary', 'paused-timer-resume');
      resumeBtn.title = state.activeTimer
        ? `Mettre « ${state.activeTimer.activity} » en pause et reprendre « ${p.activity} »`
        : `Reprendre « ${p.activity} »`;
      resumeBtn.onclick = () => resumePausedTimer(p.id);

      const finishBtn = button('✓ Terminer', 'small secondary', 'paused-timer-stop');
      finishBtn.title = `Enregistrer « ${p.activity} » avec son temps actif cumulé`;
      finishBtn.onclick = () => stopPausedTimer(p.id);

      const discardBtn = button('×', 'small danger', 'paused-timer-discard');
      discardBtn.title = 'Supprimer ce chrono en pause sans enregistrer';
      discardBtn.setAttribute('aria-label', `Supprimer le chrono en pause ${p.activity}`);
      discardBtn.onclick = () => discardPausedTimer(p.id);

      actionsRow.append(attachBtn, resumeBtn, finishBtn, discardBtn);
      row.append(info, actionsRow);
      if (pausedQuickAttachId === p.id) {
        const drawer = node('div', 'entry-quick-attach-drawer');
        drawer.appendChild(
          renderTagAndMilestonePicker({
            title: 'Étiquettes & Jalons (En pause)',
            tagsValue: p.tags || [],
            milestonesValue: p.milestones || [],
            defaultPhase: TAG_PHASES.PENDANT,
            onChange: ({ tags, milestones }) => handleUpdatePausedTimerMeta(p.id, { tags, milestones }),
          })
        );
        drawer.appendChild(
          renderReferenceLinksPanel({
            activity: p.activity,
            referenceLinksValue: p.referenceLinks || [],
            showMarkAsReference: false,
            defaultPhase: 'pendant',
            onChangeLinks: (referenceLinks) => handleUpdatePausedTimerMeta(p.id, { referenceLinks }),
          })
        );
        row.appendChild(drawer);
      }
      listEl.appendChild(row);
    });

    section.appendChild(listEl);
    return section;
  }

  function renderRunningAsyncTimersSection() {
    const asyncList = normalizeAsyncTimersList(state.activeAsyncTimers);
    if (!asyncList.length) return null;

    const section = node('div', 'timer-async-section');
    section.dataset.timerAsyncSection = 'true';

    const linkedToMaster = state.activeTimer
      ? asyncList.filter(item => item.parentTimerId === state.activeTimer.id)
      : [];
    const header = node('div', 'paused-timers-header');
    header.append(
      node('strong', 'paused-timers-title', linkedToMaster.length
        ? `Sous-activités de « ${state.activeTimer.activity} » (${linkedToMaster.length})`
        : `Activités en parallèle (${asyncList.length})`),
      node('span', 'muted paused-timers-subtitle', linkedToMaster.length
        ? 'Le chrono maître continue pendant chaque sous-activité.'
        : 'Le chronomètre principal reste libre')
    );
    section.appendChild(header);

    const listEl = node('div', 'async-timers-list');
    listEl.dataset.asyncTimersList = 'true';
    const nowMs = Date.now();

    for (const item of asyncList) {
      const progress = computeAsyncTimerProgress(item, nowMs);
      const row = node('div', `async-timer-row ${progress.isOverdue ? 'is-overdue' : ''}`.trim());
      row.dataset.asyncTimerId = item.id;

      const topRow = node('div', 'async-timer-row-top');
      const infoCol = node('div', 'async-timer-info');
      const titleLine = node('div', 'async-timer-title-line');
      titleLine.appendChild(node('strong', 'async-timer-name', item.activity));
      titleLine.appendChild(createCategoryBadge(item.categoryId ?? item.cat, state.categories, { showPath: false, size: 'small' }));

      const metaParts = [
        `Début ${item.startTime}`,
        ...(item.parentActivity ? [`Dans : ${item.parentActivity}`] : []),
      ];
      if (item.targetMins) {
        metaParts.push(`Cible ${item.targetMins} min`);
      }
      const metaLine = node('div', 'async-timer-meta', metaParts.join(' · '));
      if (progress.targetSecs) {
        metaLine.appendChild(document.createTextNode(' · '));
        const remSpan = node(
          'span',
          'async-timer-remaining',
          progress.isOverdue
            ? `Durée atteinte (+${clock(progress.overdueSecs)})`
            : `Reste ${clock(progress.remainingSecs)}`
        );
        remSpan.dataset.asyncTimerRemaining = item.id;
        metaLine.appendChild(remSpan);
      }
      infoCol.append(titleLine, metaLine);

      const asyncTokens = renderEntryMetaTokens({ entry: item, compact: true });
      if (asyncTokens) infoCol.appendChild(asyncTokens);

      const clockEl = node('div', 'async-timer-clock', clock(progress.elapsedSecs));
      clockEl.dataset.asyncTimerClock = item.id;

      topRow.append(infoCol, clockEl);
      row.appendChild(topRow);

      if (progress.targetSecs) {
        const track = node('div', 'async-timer-progress-track');
        const fill = node('div', 'async-timer-progress-fill');
        fill.dataset.asyncTimerBar = item.id;
        fill.style.width = `${Math.round(progress.progressRatio * 100)}%`;
        track.appendChild(fill);
        row.appendChild(track);
      }

      const resolvedContents = resolveActivityContentPair(item.activity, item.categoryId ?? item.cat);
      const noteParts = [
        (item.content || resolvedContents.content) ? `Contenu : ${item.content || resolvedContents.content}` : null,
        (item.startContent || resolvedContents.startContent) ? `Début : ${item.startContent || resolvedContents.startContent}` : null,
        (item.endContent || resolvedContents.endContent) ? `Fin : ${item.endContent || resolvedContents.endContent}` : null,
      ].filter(Boolean);
      if (noteParts.length) {
        row.appendChild(node('div', 'async-timer-content-note muted', noteParts.join(' · ')));
      }

      const actionsRow = node('div', 'async-timer-actions');
      const attachBtn = button('🏷️', 'small secondary', 'async-timer-attach');
      attachBtn.title = 'Étiquettes, jalons & références';
      attachBtn.setAttribute('aria-label', `Étiquettes et jalons pour ${item.activity}`);
      attachBtn.onclick = () => {
        asyncQuickAttachId = asyncQuickAttachId === item.id ? null : item.id;
        rerender();
      };

      const finishBtn = button('✓ Terminer', 'small primary', 'async-timer-stop');
      finishBtn.onclick = () => handleStopAsyncTimer(item.id);

      const promoteBtn = button('⇄ Principal', 'small secondary', 'async-timer-promote');
      promoteBtn.title = state.activeTimer
        ? 'Basculer au chrono principal (et mettre le chrono actuel en parallèle)'
        : 'Passer au chronomètre principal';
      promoteBtn.onclick = () => handlePromoteAsyncTimerToActive(item.id);

      const add5Btn = button('+5 min', 'small secondary', 'async-timer-add-5');
      add5Btn.title = 'Ajouter 5 minutes à la durée cible';
      add5Btn.onclick = () => {
        const nextMins = (Number(item.targetMins) || Math.max(5, progress.elapsedMins)) + 5;
        handleUpdateAsyncTimerTarget(item.id, nextMins);
      };

      const cancelBtn = button('×', 'small danger', 'async-timer-discard');
      cancelBtn.title = 'Annuler sans enregistrer';
      cancelBtn.setAttribute('aria-label', `Annuler ${item.activity}`);
      cancelBtn.onclick = () => handleDiscardAsyncTimer(item.id);

      actionsRow.append(attachBtn, finishBtn, promoteBtn, add5Btn, cancelBtn);
      row.appendChild(actionsRow);
      if (asyncQuickAttachId === item.id) {
        const drawer = node('div', 'entry-quick-attach-drawer');
        drawer.appendChild(
          renderTagAndMilestonePicker({
            title: 'Étiquettes & Jalons (En parallèle)',
            tagsValue: item.tags || [],
            milestonesValue: item.milestones || [],
            defaultPhase: TAG_PHASES.PENDANT,
            onChange: ({ tags, milestones }) => handleUpdateAsyncTimerMeta(item.id, { tags, milestones }),
          })
        );
        drawer.appendChild(
          renderReferenceLinksPanel({
            activity: item.activity,
            referenceLinksValue: item.referenceLinks || [],
            showMarkAsReference: false,
            defaultPhase: 'pendant',
            onChangeLinks: (referenceLinks) => handleUpdateAsyncTimerMeta(item.id, { referenceLinks }),
          })
        );
        row.appendChild(drawer);
      }
      listEl.appendChild(row);
    }

    section.appendChild(listEl);
    return section;
  }

  function timerCard() {
    const runProgress = computeTemplateRunProgress(state.activeTemplateRun);
    const pausedSection = renderPausedTimersSection();
    const asyncSection = renderRunningAsyncTimersSection();
    const activeEntryKey = resolveActiveEntryCardKey();
    const isTimerOpen = activeEntryKey === 'entry-timer';

    if (
      !state.activeTimer
      && !lastCompletedEndPrompt?.endContent
      && !(runProgress && runProgress.stepState === 'ready')
      && !pausedSection
      && !asyncSection
    ) {
      const { card: idleCard, body: idleBody } = createCollapsibleCard({
        key: 'entry-timer',
        title: 'Chronomètre',
        compactLabel: 'Chrono',
        iconSvg: CARD_ICONS.timer,
        badgeText: 'Aucun',
        className: 'timer-card timer-idle-card',
        behaviorTarget: 'timer-idle-toggle',
        forceOpen: isTimerOpen,
        onToggle: (open) => setEntryActiveCard(open ? 'entry-timer' : null),
      });
      idleCard.dataset.timerCard = 'true';
      idleBody.append(
        node('p', 'muted', 'Aucun chronomètre actif. Utilisez « Lancer un chrono par recherche » ci-dessus.')
      );
      return idleCard;
    }

    const activeBadgeNode = state.activeTimer
      ? (() => {
          const badge = node('span', 'collapsible-card-badge timer-summary-clock-badge', clock(elapsedSeconds(state.activeTimer)));
          badge.dataset.timerClock = '1';
          return badge;
        })()
      : null;
    const pausedCount = Array.isArray(state.pausedTimers) ? state.pausedTimers.length : 0;
    const asyncCount = Array.isArray(state.activeAsyncTimers) ? state.activeAsyncTimers.length : 0;
    const fallbackBadgeText = state.activeTimer
      ? ''
      : (asyncCount > 0
          ? `${asyncCount} en parallèle`
          : (pausedCount > 0 ? `${pausedCount} en pause` : (runProgress ? 'Gabarit prêt' : 'Fin')));
    const compactLabel = state.activeTimer
      ? state.activeTimer.activity
      : 'Chrono';

    const { card: c, body: cardBody } = createCollapsibleCard({
      key: 'entry-timer',
      title: 'Chronomètre',
      compactLabel,
      iconSvg: CARD_ICONS.timer,
      badgeText: fallbackBadgeText,
      badgeNode: activeBadgeNode,
      className: 'timer-card',
      behaviorTarget: 'timer-idle-toggle',
      forceOpen: isTimerOpen,
      onToggle: (open) => setEntryActiveCard(open ? 'entry-timer' : null),
    });
    c.dataset.timerCard = 'true';

    if (!state.activeTimer) {
      if (lastCompletedEndPrompt?.endContent) {
        const endPrompt = node('div', 'timer-end-prompt-card');
        endPrompt.dataset.timerEndPrompt = 'true';
        const promptHead = node('div', 'timer-end-prompt-head');
        promptHead.appendChild(
          node(
            'strong',
            'timer-end-prompt-title',
            `Fin de « ${lastCompletedEndPrompt.activity} » · À lire / dire`
          )
        );
        const dismissBtn = button('Compris ×', 'small secondary', 'timer-end-prompt-dismiss');
        dismissBtn.onclick = () => {
          lastCompletedEndPrompt = null;
          rerender();
        };
        promptHead.appendChild(dismissBtn);
        endPrompt.append(
          promptHead,
          node('div', 'timer-content-block-text', lastCompletedEndPrompt.endContent)
        );
        cardBody.appendChild(endPrompt);
      }

      if (runProgress && runProgress.stepState === 'ready') {
        const readyBox = node('div', 'template-runner-ready-box');
        readyBox.dataset.templateRunner = 'ready';
        readyBox.append(
          node(
            'div',
            'template-runner-title',
            `Gabarit « ${runProgress.templateName} » · Étape ${runProgress.stepNumber} / ${runProgress.totalSteps} prête`
          ),
          node('strong', 'template-runner-next-name', runProgress.currentStep.activity)
        );
        const btnRow = node('div', 'template-runner-actions');
        const resumeBtn = button(
          `▶ Lancer : ${runProgress.currentStep.activity}`,
          'primary',
          'template-resume-step'
        );
        resumeBtn.onclick = handleResumeTemplateRun;
        const secondaryRow = node('div', 'template-runner-secondary-actions');
        const skipReadyBtn = button('Passer l’étape →', 'small secondary', 'template-skip-ready-step');
        skipReadyBtn.onclick = handleSkipReadyTemplateStep;
        const quitBtn = button('Terminer le gabarit', 'small secondary', 'template-cancel-run');
        quitBtn.onclick = handleStopTemplateRun;
        secondaryRow.append(skipReadyBtn, quitBtn);
        btnRow.append(resumeBtn, secondaryRow);
        readyBox.appendChild(btnRow);

        const remainingReady = state.activeTemplateRun.steps
          .map((step, idx) => ({ step, idx }))
          .filter(({ idx }) => idx >= runProgress.currentIndex);
        if (remainingReady.length > 1) {
          const queueBox = node('div', 'template-runner-queue');
          queueBox.appendChild(node('div', 'template-runner-queue-title', 'Ordre restant (réorganiser ou passer)'));
          remainingReady.forEach(({ step, idx }) => {
            const row = node('div', `template-runner-queue-row ${idx === runProgress.currentIndex ? 'is-ready-current' : ''}`.trim());
            row.dataset.templateQueueIndex = String(idx);
            const label = node(
              'span',
              'template-runner-queue-label',
              `${idx + 1}. ${step.activity}${idx === runProgress.currentIndex ? ' (prête)' : ''}`
            );
            const qActions = node('div', 'template-runner-queue-actions');
            if (idx > runProgress.currentIndex) {
              const swapBtn = button('⇄', 'small secondary', 'template-run-swap-current');
              swapBtn.title = 'Mettre en prochaine étape';
              swapBtn.setAttribute('aria-label', `Échanger ${step.activity} avec l’étape prête`);
              swapBtn.onclick = () => handleSwapCurrentTemplateStep(idx);
              qActions.appendChild(swapBtn);
            }
            const upBtn = button('↑', 'small secondary', 'template-run-move-up');
            upBtn.title = 'Monter';
            upBtn.setAttribute('aria-label', `Monter ${step.activity}`);
            upBtn.disabled = idx <= runProgress.currentIndex;
            upBtn.onclick = () => handleReorderTemplateRunSteps(idx, idx - 1);

            const downBtn = button('↓', 'small secondary', 'template-run-move-down');
            downBtn.title = 'Descendre';
            downBtn.setAttribute('aria-label', `Descendre ${step.activity}`);
            downBtn.disabled = idx >= state.activeTemplateRun.steps.length - 1;
            downBtn.onclick = () => handleReorderTemplateRunSteps(idx, idx + 1);

            const skipBtn = button('×', 'small secondary', 'template-run-skip-upcoming');
            skipBtn.title = 'Passer cette étape';
            skipBtn.setAttribute('aria-label', `Passer ${step.activity}`);
            skipBtn.onclick = () => (
              idx === runProgress.currentIndex
                ? handleSkipReadyTemplateStep()
                : handleSkipUpcomingTemplateStep(idx)
            );
            qActions.append(upBtn, downBtn, skipBtn);
            row.append(label, qActions);
            queueBox.appendChild(row);
          });
          readyBox.appendChild(queueBox);
        }

        cardBody.appendChild(readyBox);
        if (pausedSection) cardBody.appendChild(pausedSection);
        if (asyncSection) cardBody.appendChild(asyncSection);
        return c;
      }

      cardBody.appendChild(node('p', 'muted', 'Aucun chronomètre actif. Utilisez « Lancer un chrono par recherche » ci-dessus.'));
      if (pausedSection) cardBody.appendChild(pausedSection);
      if (asyncSection) cardBody.appendChild(asyncSection);
      return c;
    }

    const t = state.activeTimer;
    const resolvedContents = resolveActivityContentPair(t.activity, t.categoryId ?? t.cat);
    const activeContent = (typeof t.content === 'string' && t.content.trim())
      ? t.content.trim()
      : resolvedContents.content;
    const activeStartContent = (typeof t.startContent === 'string' && t.startContent.trim())
      ? t.startContent.trim()
      : resolvedContents.startContent;
    const activeEndContent = (typeof t.endContent === 'string' && t.endContent.trim())
      ? t.endContent.trim()
      : resolvedContents.endContent;

    const box = node('div', 'timer-active');

    if (runProgress) {
      const runnerBanner = node('div', 'template-runner-banner');
      runnerBanner.dataset.templateRunner = 'running';

      const runnerTop = node('div', 'template-runner-top');
      runnerTop.append(
        node('span', 'template-runner-title', `Gabarit : ${runProgress.templateName}`),
        node('span', 'template-runner-counter', `Étape ${runProgress.stepNumber} / ${runProgress.totalSteps}`)
      );
      runnerBanner.appendChild(runnerTop);

      const flowTrack = node('div', 'template-runner-track');
      state.activeTemplateRun.steps.forEach((step, idx) => {
        if (idx > 0) flowTrack.appendChild(node('span', 'template-runner-arrow', '→'));
        const statusClass = idx < runProgress.currentIndex
          ? 'is-done'
          : (idx === runProgress.currentIndex ? 'is-current' : 'is-upcoming');
        const prefix = idx < runProgress.currentIndex ? '✓ ' : (idx === runProgress.currentIndex ? '▶ ' : '');
        flowTrack.appendChild(node('span', `template-runner-step ${statusClass}`, `${prefix}${step.activity}`));
      });
      runnerBanner.appendChild(flowTrack);

      const upcomingItems = state.activeTemplateRun.steps
        .map((step, idx) => ({ step, idx }))
        .filter(({ idx }) => idx > runProgress.currentIndex);
      if (upcomingItems.length > 0) {
        const queueBox = node('div', 'template-runner-queue');
        queueBox.appendChild(node('div', 'template-runner-queue-title', 'Étapes suivantes (échanger, réorganiser ou passer)'));
        upcomingItems.forEach(({ step, idx }) => {
          const row = node('div', 'template-runner-queue-row');
          row.dataset.templateQueueIndex = String(idx);
          const label = node(
            'span',
            'template-runner-queue-label',
            `${idx + 1}. ${step.activity}${step.targetMins ? ` (~${step.targetMins} min)` : ''}`
          );
          const qActions = node('div', 'template-runner-queue-actions');

          const swapBtn = button('⇄', 'small secondary', 'template-run-swap-current');
          swapBtn.title = 'Échanger avec l’étape en cours';
          swapBtn.setAttribute('aria-label', `Échanger ${step.activity} avec l’étape en cours`);
          swapBtn.onclick = () => handleSwapCurrentTemplateStep(idx);

          const upBtn = button('↑', 'small secondary', 'template-run-move-up');
          upBtn.title = 'Monter';
          upBtn.setAttribute('aria-label', `Monter ${step.activity}`);
          upBtn.disabled = idx <= runProgress.currentIndex + 1;
          upBtn.onclick = () => handleReorderTemplateRunSteps(idx, idx - 1);

          const downBtn = button('↓', 'small secondary', 'template-run-move-down');
          downBtn.title = 'Descendre';
          downBtn.setAttribute('aria-label', `Descendre ${step.activity}`);
          downBtn.disabled = idx >= state.activeTemplateRun.steps.length - 1;
          downBtn.onclick = () => handleReorderTemplateRunSteps(idx, idx + 1);

          const skipUpcomingBtn = button('×', 'small secondary', 'template-run-skip-upcoming');
          skipUpcomingBtn.title = 'Passer cette étape';
          skipUpcomingBtn.setAttribute('aria-label', `Passer ${step.activity}`);
          skipUpcomingBtn.onclick = () => handleSkipUpcomingTemplateStep(idx);

          qActions.append(swapBtn, upBtn, downBtn, skipUpcomingBtn);
          row.append(label, qActions);
          queueBox.appendChild(row);
        });
        runnerBanner.appendChild(queueBox);
      }

      box.appendChild(runnerBanner);
    }

    const metaRow = node('div', 'timer-meta-row');
    metaRow.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:8px;flex-wrap:wrap;';
    const actLabel = node('strong', null, t.activity);
    const catBadge = createCategoryBadge(t.categoryId ?? t.cat, state.categories, { showPath: true, size: 'small' });
    metaRow.append(actLabel, catBadge);

    const clockNode = node('div', 't-clock', clock(elapsedSeconds(t)));
    clockNode.dataset.timerClock = '1';

    const nowTsForView = Date.now();
    const pausedSummary = computePauseSummary(t.pauseHistory, {
      pausedMs: t.pausedMs,
      nowTs: nowTsForView,
      pausedAt: t.pausedAt,
    });
    const adjustedEndInfo = resolveAdjustedTimerEnd(t, nowTsForView);
    const adjustedStartInfo = resolveAdjustedTimerStart(t);
    const hasAdjustedEnd = Boolean(Number.isFinite(Number(t.adjustedEndTs)) && Number(t.adjustedEndTs) > 0);
    const adjustedStartDateLabel = adjustedStartInfo?.date && adjustedStartInfo.date !== today()
      ? ` (${adjustedStartInfo.date})`
      : '';
    const originalStartDateLabel = t.date && t.date !== today() ? ` (${t.date})` : '';
    const startLabel = adjustedStartInfo?.resumeTime
      ? `Reprise : ${adjustedStartInfo.resumeTime}${adjustedStartDateLabel}`
      : (adjustedStartInfo?.hasPause
        ? `Début ajusté : ${adjustedStartInfo.startTime}${adjustedStartDateLabel}`
        : `Début : ${t.startTime}${originalStartDateLabel}`);
    const startMetaParts = [
      startLabel,
      pausedSummary.totalPausedMs > 0
        ? `Pause : ${formatDuration(pausedSummary.totalPausedMins, { durationSecs: pausedSummary.totalPausedSecs })}`
        : null,
      hasAdjustedEnd ? `Fin ajustée : ${adjustedEndInfo.endTime}` : null,
    ].filter(Boolean);
    const startMetaEl = node('div', 'timer-start-meta', startMetaParts.join(' · '));
    startMetaEl.dataset.timerStartMeta = 'true';
    const pauseHistoryText = pausedSummary.intervals.map((interval) => (
      `${formatPauseTimestamp(interval.startTs)} → ${interval.isOngoing ? 'En cours' : formatPauseTimestamp(interval.endTs)} (${clock(interval.durationSecs)})`
    ));
    const pauseHistoryEl = pauseHistoryText.length > 0
      ? node('div', 'timer-pause-history', `Historique des pauses : ${pauseHistoryText.join(' · ')}`)
      : null;
    if (pauseHistoryEl) pauseHistoryEl.dataset.timerPauseHistory = 'true';

    const shiftRow = node('div', 'timer-adjust-row');
    shiftRow.dataset.timerAdjustRow = 'true';
    shiftRow.dataset.timerAdjustment = 'start';
    const shiftTitle = node('span', 'timer-adjust-label', 'Changer le début :');
    shiftRow.appendChild(shiftTitle);
    const currentElapsed = elapsedSeconds(t, nowTsForView);
    for (const shiftOpt of [
      { secs: -300, label: '-5 min' },
      { secs: -60, label: '-1 min' },
      { secs: -30, label: '-30 s' },
      { secs: -10, label: '-10 s' },
      { secs: 30, label: '+30 s' },
    ]) {
      const sBtn = button(shiftOpt.label, 'small secondary timer-adjust-btn', 'timer-shift');
      sBtn.dataset.shiftSecs = String(shiftOpt.secs);
      sBtn.title = shiftOpt.secs < 0
        ? `Reculer le départ de ${formatDelayLabel(Math.abs(shiftOpt.secs))}`
        : `Avancer le départ de ${formatDelayLabel(shiftOpt.secs)}`;
      if (shiftOpt.secs > 0 && currentElapsed <= 0) {
        sBtn.disabled = true;
      }
      sBtn.onclick = () => adjustActiveTimerStart(shiftOpt.secs);
      shiftRow.appendChild(sBtn);
    }

    const startExactField = node('label', 'timer-adjust-exact-field');
    startExactField.appendChild(node('span', 'timer-adjust-exact-label', 'Heure exacte'));
    const startTimeInput = document.createElement('input');
    startTimeInput.type = 'time';
    startTimeInput.className = 'timer-start-time-input';
    startTimeInput.value = t.startTime;
    startTimeInput.dataset.behaviorTarget = 'timer-start-time-input';
    startTimeInput.setAttribute('aria-label', 'Heure de début exacte');
    attachTooltip(startTimeInput, 'timer.adjustStart');
    startTimeInput.onchange = () => {
      if (startTimeInput.value) adjustActiveTimerStartClock(startTimeInput.value);
    };
    startExactField.appendChild(startTimeInput);
    shiftRow.appendChild(startExactField);

    const endShiftRow = node('div', 'timer-adjust-row timer-end-adjust-row');
    endShiftRow.dataset.timerEndAdjustRow = 'true';
    endShiftRow.dataset.timerAdjustment = 'end';
    endShiftRow.appendChild(node('span', 'timer-adjust-label', 'Changer la fin :'));
    for (const endOpt of [
      { secs: -300, label: '-5 min' },
      { secs: -60, label: '-1 min' },
      { secs: -30, label: '-30 s' },
      { secs: 30, label: '+30 s' },
      { secs: null, label: 'Maintenant' },
    ]) {
      const isNowBtn = endOpt.secs === null;
      const eBtn = button(
        endOpt.label,
        `small ${isNowBtn && !hasAdjustedEnd ? 'primary' : 'secondary'} timer-adjust-btn`,
        'timer-end-shift'
      );
      if (endOpt.secs !== null) {
        eBtn.dataset.endShiftSecs = String(endOpt.secs);
      } else {
        eBtn.dataset.endResetNow = 'true';
      }
      if (isNowBtn && !hasAdjustedEnd) {
        eBtn.disabled = true;
      } else if (endOpt.secs !== null && endOpt.secs > 0 && !hasAdjustedEnd) {
        eBtn.disabled = true;
      } else if (endOpt.secs !== null && endOpt.secs < 0 && currentElapsed <= 0) {
        eBtn.disabled = true;
      }
      eBtn.onclick = () => adjustActiveTimerEnd(endOpt.secs);
      endShiftRow.appendChild(eBtn);
    }

    const endTimeInput = document.createElement('input');
    endTimeInput.type = 'time';
    endTimeInput.className = 'timer-end-time-input';
    endTimeInput.value = adjustedEndInfo.endTime;
    endTimeInput.dataset.behaviorTarget = 'timer-end-time-input';
    endTimeInput.setAttribute('aria-label', 'Heure de fin exacte');
    const endExactField = node('label', 'timer-adjust-exact-field');
    endExactField.appendChild(node('span', 'timer-adjust-exact-label', 'Heure exacte'));
    attachTooltip(shiftRow, 'timer.adjustStart');
    attachTooltip(endShiftRow, 'timer.adjustEnd');
    attachTooltip(endTimeInput, 'timer.adjustEnd');
    endTimeInput.onchange = () => {
      if (endTimeInput.value) adjustActiveTimerEndClock(endTimeInput.value);
    };
    endExactField.appendChild(endTimeInput);
    endShiftRow.appendChild(endExactField);

    const hasStartLoc = Boolean(t.startLocation || t.location);
    let geoRow = null;
    if (state.geoTrackingEnabled || hasStartLoc) {
      geoRow = node('div', 'timer-geo-row');
      const captureStatus = geoCaptureState.startTs === t.startTs ? geoCaptureState.status : 'idle';
      const geoStatusEl = node('span', 'timer-geo-status', formatTimerGeoStatusText(t, captureStatus));
      geoStatusEl.dataset.timerGeoStatus = 'true';
      const geoActionBtn = button(
        hasStartLoc ? 'Actualiser GPS' : 'Localiser maintenant',
        'small secondary',
        'timer-geo-capture'
      );
      geoActionBtn.onclick = () => captureTimerLocationAsync(t.startTs, { force: true });
      geoRow.append(geoStatusEl, geoActionBtn);
    }

    box.append(metaRow, clockNode, startMetaEl, ...(pauseHistoryEl ? [pauseHistoryEl] : []), shiftRow, endShiftRow);

    const activeTokens = renderEntryMetaTokens({
      entry: t,
      centered: true,
      onRemoveTag: (item) => handleUpdateActiveTimerMeta({
        tags: removeEntryTagRef(t.tags || [], item.tagId, item.phase),
      }),
      onRemoveMilestone: (ms) => handleUpdateActiveTimerMeta({
        milestones: removeEntryMilestone(t.milestones || [], ms.id || ms.milestoneId, ms.phase),
      }),
    });
    if (activeTokens) box.appendChild(activeTokens);

    const quickAttachBar = node('div', 'timer-quick-attach-bar');
    const toggleAttachBtn = button(
      timerQuickAttachOpen ? '▾ Masquer Étiquettes, Jalons & Références' : '🏷️ Étiquettes, Jalons & Références (Pendant / Après)',
      'small secondary',
      'timer-quick-attach-toggle'
    );
    toggleAttachBtn.onclick = () => {
      timerQuickAttachOpen = !timerQuickAttachOpen;
      rerender();
    };
    quickAttachBar.appendChild(toggleAttachBtn);
    box.appendChild(quickAttachBar);

    if (timerQuickAttachOpen) {
      const drawer = node('div', 'timer-quick-attach-drawer');
      drawer.appendChild(
        renderTagAndMilestonePicker({
          title: 'Étiquettes & Jalons de la session active',
          tagsValue: t.tags || [],
          milestonesValue: t.milestones || [],
          defaultPhase: TAG_PHASES.PENDANT,
          onChange: ({ tags, milestones }) => handleUpdateActiveTimerMeta({ tags, milestones }),
        })
      );
      drawer.appendChild(
        renderReferenceLinksPanel({
          activity: t.activity,
          referenceLinksValue: t.referenceLinks || [],
          showMarkAsReference: false,
          defaultPhase: 'pendant',
          activeTimer: t,
          onChangeLinks: (referenceLinks) => handleUpdateActiveTimerMeta({ referenceLinks }),
        })
      );
      box.appendChild(drawer);
    }

    const cmpCfg = getTimerCompareConfig();
    const autoCmp = buildAutomaticSessionComparison({
      entries: state.entries,
      categories: state.categories,
      activeTimer: t,
      refDate: today(),
      nowTs: nowTsForView,
      preferredMode: cmpCfg.mode === 'auto' ? null : cmpCfg.mode,
      aggregation: cmpCfg.aggregation,
      period: cmpCfg.period,
      matchTimeWindow: cmpCfg.matchTimeWindow,
      timeToleranceMins: cmpCfg.toleranceMins,
    });

    const cmpBox = node('div', 'timer-auto-compare-box');
    cmpBox.dataset.timerAutoComparison = 'true';
    const cmpHead = node('div', 'timer-auto-compare-head');
    cmpHead.appendChild(
      node(
        'span',
        'timer-auto-compare-title',
        autoCmp.hasComparison
          ? `⇄ Comparaison · ${autoCmp.baselineTitle}`
          : '⇄ Comparaison chrono (config.)'
      )
    );
    const quickModeBtns = node('div', 'timer-auto-compare-toggles');
    const yestBtn = button(
      'Hier',
      `small ${autoCmp.primary?.mode === 'yesterday' ? 'active' : 'secondary'}`,
      'timer-compare-yesterday'
    );
    yestBtn.disabled = !autoCmp.yesterday?.hasBaseline;
    yestBtn.onclick = () => {
      updateUiState({ timerCompareMode: 'yesterday' });
      rerender();
    };
    const avgBtn = button(
      'Moy. 30 j',
      `small ${autoCmp.primary?.mode === 'periodAvg' ? 'active' : 'secondary'}`,
      'timer-compare-periodAvg'
    );
    avgBtn.disabled = !autoCmp.periodAvg?.hasBaseline;
    avgBtn.onclick = () => {
      updateUiState({ timerCompareMode: 'periodAvg' });
      rerender();
    };
    attachTooltip(yestBtn, 'timer.compare');
    attachTooltip(avgBtn, 'timer.compare');
    quickModeBtns.append(yestBtn, avgBtn, createFeatureInfoButton('timer.compare', 'Aide sur la comparaison en direct'));
    cmpHead.appendChild(quickModeBtns);
    cmpBox.appendChild(cmpHead);

    const cfgRow = node('div', 'timer-compare-config-row');
    const modeSel = document.createElement('select');
    modeSel.className = 'timer-compare-select';
    modeSel.dataset.behaviorTarget = 'timer-compare-mode-select';
    modeSel.setAttribute('aria-label', 'Source de comparaison chrono');
    for (const optDef of [
      { value: 'auto', label: 'Auto (Hier -> Agrég.)' },
      { value: 'yesterday', label: 'Hier similaire' },
      { value: 'periodAvg', label: 'Agrégation' },
    ]) {
      const o = document.createElement('option');
      o.value = optDef.value;
      o.textContent = optDef.label;
      o.selected = cmpCfg.mode === optDef.value;
      modeSel.appendChild(o);
    }
    modeSel.onchange = () => {
      updateUiState({ timerCompareMode: modeSel.value });
      rerender();
    };

    const aggSel = document.createElement('select');
    aggSel.className = 'timer-compare-select';
    aggSel.dataset.behaviorTarget = 'timer-compare-agg-select';
    aggSel.setAttribute('aria-label', 'Agrégation');
    for (const optDef of [
      { value: 'avg', label: 'Moyenne' },
      { value: 'median', label: 'Médiane' },
      { value: 'last', label: 'Dernière' },
    ]) {
      const o = document.createElement('option');
      o.value = optDef.value;
      o.textContent = optDef.label;
      o.selected = cmpCfg.aggregation === optDef.value;
      aggSel.appendChild(o);
    }
    aggSel.onchange = () => {
      updateUiState({ timerCompareAggregation: aggSel.value });
      rerender();
    };

    const perSel = document.createElement('select');
    perSel.className = 'timer-compare-select';
    perSel.dataset.behaviorTarget = 'timer-compare-period-select';
    perSel.setAttribute('aria-label', 'Période de comparaison');
    for (const optDef of [
      { value: '7', label: '7 j' },
      { value: '14', label: '14 j' },
      { value: '30', label: '30 j' },
      { value: '90', label: '90 j' },
      { value: 'all', label: 'Tout' },
    ]) {
      const o = document.createElement('option');
      o.value = optDef.value;
      o.textContent = optDef.label;
      o.selected = String(cmpCfg.period) === optDef.value;
      perSel.appendChild(o);
    }
    perSel.onchange = () => {
      updateUiState({ timerComparePeriod: perSel.value });
      rerender();
    };

    const winLbl = document.createElement('label');
    winLbl.className = 'timer-compare-check-label';
    const winCb = document.createElement('input');
    winCb.type = 'checkbox';
    winCb.checked = cmpCfg.matchTimeWindow;
    winCb.dataset.behaviorTarget = 'timer-compare-window-check';
    winCb.onchange = () => {
      updateUiState({ timerCompareMatchTimeWindow: winCb.checked });
      rerender();
    };
    winLbl.append(winCb, document.createTextNode('Même créneau'));

    const tolSel = document.createElement('select');
    tolSel.className = 'timer-compare-select';
    tolSel.dataset.behaviorTarget = 'timer-compare-tolerance-select';
    tolSel.disabled = !cmpCfg.matchTimeWindow;
    for (const minsOpt of [15, 30, 60, 120]) {
      const o = document.createElement('option');
      o.value = String(minsOpt);
      o.textContent = `±${minsOpt} min`;
      o.selected = cmpCfg.toleranceMins === minsOpt;
      tolSel.appendChild(o);
    }
    tolSel.onchange = () => {
      updateUiState({ timerCompareToleranceMins: Number(tolSel.value) || 60 });
      rerender();
    };

    cfgRow.append(modeSel, aggSel, perSel, winLbl, tolSel);
    cmpBox.appendChild(cfgRow);

    if (autoCmp.hasComparison) {
      const b = autoCmp.primary.baseline;
      const d = autoCmp.primary.deltas;
      const cmpGrid = node('div', 'timer-auto-compare-grid');

      const startItem = node('div', 'timer-auto-compare-item');
      startItem.append(
        node('span', 'timer-auto-compare-label', 'Début'),
        node('span', 'timer-auto-compare-val', `${t.startTime} vs ${b.start} · ${d.startLabel}`)
      );

      const liveFormatted = formatDuration(Math.round(currentElapsed / 60), { durationSecs: currentElapsed });
      const diffSecs = currentElapsed - b.durationSecs;
      const absDiff = formatDuration(Math.round(Math.abs(diffSecs) / 60), { durationSecs: Math.abs(diffSecs) });
      const durSuffix = diffSecs === 0
        ? 'Réf. atteinte'
        : (diffSecs > 0 ? `+${absDiff} vs réf.` : `reste ${absDiff}`);
      const durItem = node('div', 'timer-auto-compare-item');
      const durValEl = node('span', 'timer-auto-compare-val', `${liveFormatted} vs ${b.formattedDuration} · ${durSuffix}`);
      durValEl.dataset.timerAutoCompareDuration = 'true';
      durValEl.dataset.baselineSecs = String(b.durationSecs);
      durValEl.dataset.baselineFormatted = b.formattedDuration;
      durItem.append(
        node('span', 'timer-auto-compare-label', 'Durée en cours'),
        durValEl
      );

      const endItem = node('div', 'timer-auto-compare-item');
      endItem.append(
        node('span', 'timer-auto-compare-label', hasAdjustedEnd ? 'Fin ajustée' : 'Fin habituelle'),
        node(
          'span',
          'timer-auto-compare-val',
          hasAdjustedEnd ? `${adjustedEndInfo.endTime} vs ${b.end} · ${d.endLabel}` : b.end
        )
      );

      cmpGrid.append(startItem, durItem, endItem);
      cmpBox.appendChild(cmpGrid);
    } else {
      cmpBox.appendChild(
        node(
          'p',
          'muted compare-empty-note',
          'Aucune session similaire trouvée sur la veille ou la période avec ces critères (décochez « Même créneau » ou élargissez la période).'
        )
      );
    }

    const refCmpNodes = renderReferenceComparisonList({
      activeTimer: t,
      nowTs: nowTsForView,
    });
    if (refCmpNodes) cmpBox.appendChild(refCmpNodes);

    box.appendChild(cmpBox);

    const alwaysBlock = renderTimerContentBlock('Contenu de l’activité', activeContent, 'always');
    if (alwaysBlock) box.appendChild(alwaysBlock);
    const startBlock = renderTimerContentBlock('Au début de l’activité', activeStartContent, 'start');
    if (startBlock) box.appendChild(startBlock);
    const endBlock = renderTimerContentBlock('À la fin de l’activité', activeEndContent, 'end');
    if (endBlock) box.appendChild(endBlock);

    if (geoRow) {
      box.appendChild(geoRow);
    }

    const stopLabel = hasAdjustedEnd
      ? `Arrêter à ${adjustedEndInfo.endTime}`
      : (runProgress ? 'Arrêter le chrono' : 'Arrêter le chronomètre');

    if (runProgress) {
      const runnerActions = node('div', 'template-runner-actions');
      const primaryNext = button(
        runProgress.isLastStep
          ? '✓ Terminer le gabarit'
          : `Étape suivante → ${runProgress.nextStep.activity}`,
        'primary template-runner-primary-btn',
        runProgress.isLastStep ? 'template-complete-run' : 'template-next-step'
      );
      primaryNext.onclick = () => handleAdvanceTemplateRun({ recordCurrent: true });
      runnerActions.appendChild(primaryNext);

      const secondaryRow = node('div', 'template-runner-secondary-actions');
      const skipBtn = button('Passer l’étape', 'small secondary', 'template-skip-step');
      skipBtn.onclick = () => handleAdvanceTemplateRun({ recordCurrent: false });
      const pauseRunBtn = button('⏸ Mettre en pause', 'small secondary', 'timer-pause');
      pauseRunBtn.onclick = () => pauseActiveTimer();
      const focusBtn = button('⛶ Mode Focus', 'small secondary timer-focus-launch', 'focus-mode-open');
      focusBtn.dataset.focusModeOpen = 'true';
      focusBtn.onclick = enterFocusMode;
      secondaryRow.append(skipBtn, pauseRunBtn, focusBtn);

      const stop = button(stopLabel, 'small danger', 'timer-stop');
      stop.onclick = () => stopTimer();
      secondaryRow.appendChild(stop);

      const cancelRunChrono = button('✕ Abandonner', 'small secondary', 'timer-cancel');
      cancelRunChrono.title = 'Abandonner le chronomètre sans enregistrer (confirmation requise)';
      cancelRunChrono.onclick = () => requestCancelActiveTimer();
      secondaryRow.appendChild(cancelRunChrono);

      runnerActions.appendChild(secondaryRow);
      box.appendChild(runnerActions);
    } else {
      const mainTimerActions = node('div', 'timer-main-actions');
      const stop = button(stopLabel, 'danger', 'timer-stop');
      stop.onclick = () => stopTimer();
      mainTimerActions.appendChild(stop);

      const pauseBtn = button('⏸ Mettre en pause', 'secondary', 'timer-pause');
      pauseBtn.title = 'Mettre ce chronomètre en pause pour en lancer un autre';
      pauseBtn.onclick = () => pauseActiveTimer();
      const demoteBtn = button('⇄ Mettre en parallèle', 'secondary', 'timer-demote-async');
      demoteBtn.title = 'Basculer ce chronomètre en arrière-plan pour lancer une autre activité';
      demoteBtn.onclick = () => handleDemoteActiveTimerToAsync();

      const cancelBtn = button('✕ Abandonner', 'secondary', 'timer-cancel');
      cancelBtn.title = 'Abandonner le chronomètre sans enregistrer (confirmation requise)';
      cancelBtn.onclick = () => requestCancelActiveTimer();

      const focusBtn = button('⛶ Mode Focus', 'secondary timer-focus-launch', 'focus-mode-open');
      focusBtn.dataset.focusModeOpen = 'true';
      focusBtn.onclick = enterFocusMode;
      mainTimerActions.append(pauseBtn, focusBtn, demoteBtn, cancelBtn, createFeatureInfoButton('timer.info', 'Aide sur le chronomètre'));
      box.appendChild(mainTimerActions);
    }

    cardBody.appendChild(box);
    if (pausedSection) cardBody.appendChild(pausedSection);
    if (asyncSection) cardBody.appendChild(asyncSection);
    return c;
  }

  function todaySummaryCard({
    forceExpanded = false,
    showDashboardLink = true,
    dashboardContext = false,
  } = {}) {
    const todayStr = today();
    const summary = buildTodaySummary({
      entries: state.entries,
      activities: state.activities,
      categories: state.categories,
      activeTimer: state.activeTimer,
      activeAsyncTimers: state.activeAsyncTimers,
      appUsageConfig: state.appUsageConfig,
      appUsageSession: state.appUsageSession,
      refDate: todayStr,
      nowTs: Date.now(),
    });

    const isCollapsed = forceExpanded
      ? false
      : resolveActiveEntryCardKey() !== 'entry-today';
    const c = node(
      'section',
      `card collapsible-card today-summary-card${dashboardContext ? ' dashboard-today-overview' : ''}${isCollapsed ? ' is-collapsed' : ''}`
    );
    c.dataset.todaySummaryCard = 'true';
    c.dataset.collapsed = isCollapsed ? 'true' : 'false';
    c.dataset.collapsibleKey = 'entry-today';

    if (isCollapsed) {
      const compactBtn = document.createElement('button');
      compactBtn.type = 'button';
      compactBtn.className = 'collapsible-card-summary today-summary-toggle-btn';
      compactBtn.dataset.behaviorTarget = 'today-summary-toggle';
      compactBtn.setAttribute('aria-expanded', 'false');
      compactBtn.setAttribute('aria-label', 'Activités du jour');
      compactBtn.title = 'Afficher les activités du jour';

      const mainSpan = node('span', 'collapsible-card-summary-main');
      const chev = node('span', 'collapsible-chevron', '▸');
      chev.setAttribute('aria-hidden', 'true');
      const iconEl = node('span', 'collapsible-card-icon');
      iconEl.setAttribute('aria-hidden', 'true');
      iconEl.innerHTML = CARD_ICONS.today;
      const titleEl = node('h2', 'card-title collapsible-card-title', 'Activités du jour');
      const compactLabelEl = node('span', 'collapsible-card-compact-label', 'Aujourd’hui');
      mainSpan.append(chev, iconEl, titleEl, compactLabelEl);

      const badgeEl = node('span', 'collapsible-card-badge today-summary-total', summary.formattedRecorded);
      badgeEl.dataset.todayTotalDuration = 'true';
      compactBtn.append(mainSpan, badgeEl);
      if (summary.liveCount > 0) {
        compactBtn.appendChild(node('span', 'collapsible-card-badge today-summary-live-pill', `${summary.liveCount}●`));
      }

      compactBtn.onclick = () => {
        setEntryActiveCard('entry-today');
      };
      c.appendChild(compactBtn);
      return c;
    }

    const header = node('div', 'today-summary-header');
    const titleWrap = node('div', 'today-summary-title-wrap');
    titleWrap.appendChild(node('h2', 'card-title', 'Activités du jour'));

    const subParts = [getFormattedCurrentDate()];
    if (summary.sessionCount > 0) {
      subParts.push(`${summary.activityCount} activité${summary.activityCount > 1 ? 's' : ''}`);
      subParts.push(`${summary.sessionCount} session${summary.sessionCount > 1 ? 's' : ''}`);
    } else {
      subParts.push('Aucune session enregistrée');
    }
    if (summary.liveCount > 0) {
      subParts.push(`${summary.liveCount} en cours`);
    }
    titleWrap.appendChild(node('p', 'muted today-summary-subtitle', subParts.join(' · ')));

    const headerRight = node('div', 'today-summary-header-right');
    const totalWrap = node('div', 'today-summary-total-wrap');
    const totalEl = node('div', 'today-summary-total', summary.formattedRecorded);
    totalEl.dataset.todayTotalDuration = 'true';
    totalWrap.appendChild(totalEl);
    if (summary.liveCount > 0) {
      totalWrap.appendChild(node('span', 'today-summary-live-hint', `+ ${summary.liveCount} active${summary.liveCount > 1 ? 's' : ''}`));
    }

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'btn small secondary today-summary-toggle-btn';
    toggleBtn.dataset.behaviorTarget = 'today-summary-toggle';
    toggleBtn.setAttribute('aria-expanded', 'true');
    toggleBtn.title = 'Masquer les activités du jour';
    toggleBtn.textContent = '▴ Masquer';
    toggleBtn.onclick = () => {
      setEntryActiveCard(null);
    };

    attachTooltip(toggleBtn, 'today.toggle');
    headerRight.appendChild(totalWrap);
    if (!dashboardContext) headerRight.appendChild(toggleBtn);
    headerRight.appendChild(createFeatureInfoButton('today.info', 'Aide sur le résumé du jour'));
    header.append(titleWrap, headerRight);
    c.appendChild(header);

    if (summary.liveItems.length > 0) {
      const liveStrip = node('div', 'today-live-strip');
      liveStrip.dataset.todayLiveStrip = 'true';
      const liveSummaryText = summary.liveItems
        .map(item => `${item.activity} (${clock(item.elapsedSecs)})`)
        .join(' · ');
      liveStrip.append(
        node('span', 'today-live-label', 'En cours : '),
        node('span', 'today-live-items', liveSummaryText)
      );
      c.appendChild(liveStrip);
    }

    if ((summary.recordedMins > 0 || summary.recordedSecs > 0) && summary.categorySlices.length > 0) {
      const barWrap = node('div', 'today-category-breakdown');
      const bar = node('div', 'today-category-bar');
      bar.setAttribute('role', 'img');
      bar.setAttribute(
        'aria-label',
        `Répartition du jour : ${summary.categorySlices.map(s => `${s.label} ${s.formattedDuration}`).join(', ')}`
      );
      for (const slice of summary.categorySlices) {
        const seg = document.createElement('div');
        seg.className = 'today-category-bar-segment';
        seg.style.width = `${Math.max(2, slice.sharePct)}%`;
        seg.style.backgroundColor = slice.color;
        seg.title = `${slice.label} · ${slice.formattedDuration} (${slice.sharePct}%)`;
        bar.appendChild(seg);
      }

      const legend = node('div', 'today-category-legend');
      summary.categorySlices.slice(0, 5).forEach((slice, idx) => {
        if (idx > 0) {
          const sep = node('span', 'today-legend-sep', '·');
          sep.setAttribute('aria-hidden', 'true');
          legend.appendChild(sep);
        }
        const item = node('span', 'today-legend-item');
        const dot = node('span', 'today-legend-swatch');
        dot.style.backgroundColor = slice.color;
        dot.setAttribute('aria-hidden', 'true');
        item.append(
          dot,
          document.createTextNode(`${slice.label} ${slice.formattedDuration} (${Math.round(slice.sharePct)}%)`)
        );
        legend.appendChild(item);
      });

      barWrap.append(bar, legend);
      c.appendChild(barWrap);
    }

    if (summary.sessionCount > 0 || summary.liveItems.length > 0) {
      const toolbar = node('div', 'today-summary-toolbar');
      const viewToggle = node('div', 'entry-mode-toggle today-view-tabs');
      const groupedBtn = document.createElement('button');
      groupedBtn.type = 'button';
      groupedBtn.className = `mode-toggle-btn ${todaySummaryView === 'grouped' ? 'active' : ''}`.trim();
      groupedBtn.dataset.behaviorTarget = 'today-view-grouped';
      groupedBtn.textContent = 'Par activité';
      groupedBtn.onclick = () => {
        todaySummaryView = 'grouped';
        rerender();
      };

      const timelineBtn = document.createElement('button');
      timelineBtn.type = 'button';
      timelineBtn.className = `mode-toggle-btn ${todaySummaryView === 'timeline' ? 'active' : ''}`.trim();
      timelineBtn.dataset.behaviorTarget = 'today-view-timeline';
      timelineBtn.textContent = 'Chronologie';
      timelineBtn.onclick = () => {
        todaySummaryView = 'timeline';
        rerender();
      };

      const agendaBtn = document.createElement('button');
      agendaBtn.type = 'button';
      agendaBtn.className = `mode-toggle-btn ${todaySummaryView === 'agenda' ? 'active' : ''}`.trim();
      agendaBtn.dataset.behaviorTarget = 'today-view-agenda';
      agendaBtn.textContent = 'Agenda';
      agendaBtn.onclick = () => {
        todaySummaryView = 'agenda';
        rerender();
      };

      const ganttBtn = document.createElement('button');
      ganttBtn.type = 'button';
      ganttBtn.className = `mode-toggle-btn ${todaySummaryView === 'gantt' ? 'active' : ''}`.trim();
      ganttBtn.dataset.behaviorTarget = 'today-view-gantt';
      ganttBtn.textContent = 'Gantt';
      ganttBtn.onclick = () => {
        todaySummaryView = 'gantt';
        rerender();
      };

      viewToggle.append(groupedBtn, timelineBtn, agendaBtn, ganttBtn);

      const quickLinks = node('div', 'today-summary-links');
      const openActivitiesBtn = button('Activités →', 'small secondary', 'today-open-activities');
      openActivitiesBtn.title = 'Accéder à toutes les activités et filtres';
      openActivitiesBtn.onclick = () => {
        routeManager.navigate('activities');
        rerender();
      };
      const openEntriesBtn = button('Entrées du jour →', 'small secondary', 'today-open-entries');
      openEntriesBtn.onclick = () => {
        entriesDateFilter = 'today';
        routeManager.navigate('entries');
        rerender();
      };
      const openDashBtn = button('Tableau du jour →', 'small secondary', 'today-open-dashboard');
      openDashBtn.onclick = () => {
        state.period = 'today';
        updateUiState({ period: 'today' });
        routeManager.navigate('dashboard');
        rerender();
      };
      quickLinks.append(openActivitiesBtn, openEntriesBtn);
      if (showDashboardLink) quickLinks.appendChild(openDashBtn);

      toolbar.append(viewToggle, quickLinks);
      c.appendChild(toolbar);

      const listEl = node('div', 'today-summary-list');
      listEl.dataset.todaySummaryList = todaySummaryView;

      if (todaySummaryView === 'grouped') {
        const limit = todaySummaryExpanded ? summary.activityGroups.length : 5;
        const visibleGroups = summary.activityGroups.slice(0, limit);
        for (const group of visibleGroups) {
          const row = node('div', 'today-activity-row');
          row.dataset.todayActivityRow = group.name;

          const left = node('div', 'today-activity-left');
          const titleLine = node('div', 'today-activity-title-line');
          const colorMark = node('span', 'today-row-swatch');
          colorMark.style.backgroundColor = group.categoryColor;
          colorMark.setAttribute('aria-hidden', 'true');
          titleLine.append(
            colorMark,
            node('strong', 'today-activity-name', group.name)
          );
          if (group.isLive) {
            titleLine.appendChild(node('span', 'today-row-live-note', '· En cours'));
          }

          const metaParts = [
            group.categoryLabel,
            group.parentName ? `Sous-activité de ${group.parentName}` : null,
            group.hasAsync ? (group.parallelWith ? `En parallèle (${group.parallelWith})` : 'En parallèle') : null,
            group.formattedPauseDuration ? `⏸ Pause : ${group.formattedPauseDuration}` : null,
            `${group.count} session${group.count > 1 ? 's' : ''}`,
            group.firstStart && group.latestEnd ? `${group.firstStart}–${group.latestEnd}` : null,
          ].filter(Boolean);
          const metaLine = node('div', 'today-activity-meta', metaParts.join(' · '));

          const contentPreview = renderActivityContentPreview({
            content: group.content || '',
            startContent: '',
            endContent: '',
          }, {
            className: 'today-activity-content-preview activity-content-preview',
          });

          const shareTrack = node('div', 'today-activity-share-track');
          const shareFill = node('div', 'today-activity-share-fill');
          shareFill.style.width = `${Math.max(4, Math.min(100, group.sharePct))}%`;
          shareFill.style.backgroundColor = group.categoryColor;
          shareTrack.appendChild(shareFill);

          left.append(titleLine, metaLine);
          if (contentPreview) left.appendChild(contentPreview);
          const groupLiveTimer = state.activeTimer
            && String(state.activeTimer.activity || '').trim().toLowerCase() === group.name.toLowerCase()
            ? state.activeTimer
            : null;
          const groupTodayEntry = !groupLiveTimer
            ? state.entries.find(
                item => item.date === todayStr
                  && String(item.activity || '').trim().toLowerCase() === group.name.toLowerCase()
              ) || null
            : null;
          const groupAutoCmp = (groupLiveTimer || groupTodayEntry)
            ? buildAutomaticSessionComparison({
                entries: state.entries,
                categories: state.categories,
                targetEntry: groupTodayEntry,
                activeTimer: groupLiveTimer,
                refDate: todayStr,
              })
            : null;
          if (groupAutoCmp?.hasComparison) {
            const cmpLine = node('div', 'today-entry-compare-note', `⇄ ${groupAutoCmp.compactText}`);
            cmpLine.dataset.entryAutoComparison = 'true';
            left.appendChild(cmpLine);
          }
          left.appendChild(shareTrack);

          const right = node('div', 'today-activity-right');
          const metricsCol = node('div', 'today-activity-metrics');
          metricsCol.append(
            node('strong', 'today-activity-duration', group.formattedDuration),
            node('span', 'today-activity-share', `${Math.round(group.sharePct)}%`)
          );

          const restartBtn = button('▶', 'small secondary today-restart-btn', 'today-restart-activity');
          restartBtn.title = `Relancer « ${group.name} »`;
          restartBtn.setAttribute('aria-label', `Relancer ${group.name}`);
          restartBtn.onclick = () => {
            startTimer(group.name, group.categoryId ?? null, today(), nowTime(), { keepTodayOpen: true });
          };

          right.append(metricsCol, restartBtn);
          row.append(left, right);
          listEl.appendChild(row);
        }

        if (summary.activityGroups.length > 5) {
          const moreBtn = button(
            todaySummaryExpanded
              ? 'Réduire la liste'
              : `Voir toutes les activités (${summary.activityGroups.length})`,
            'small secondary today-expand-btn',
            'today-toggle-expand'
          );
          moreBtn.onclick = () => {
            todaySummaryExpanded = !todaySummaryExpanded;
            rerender();
          };
          listEl.appendChild(moreBtn);
        }

        if (summary.parentRollups?.length > 0) {
          const { details: rollupDetails, body: rollupBody } = createCollapsibleSubpanel({
            key: 'today-parent-rollups',
            summaryText: `Totaux par activité parente (${summary.parentRollups.length})`,
            className: 'today-parent-rollups-details',
            behaviorTarget: 'today-parent-rollups-toggle',
          });
          const rollupBlock = node('div', 'today-parent-rollups');
          rollupBlock.dataset.todayParentRollups = 'true';
          for (const parent of summary.parentRollups) {
            const pRow = node('div', 'today-parent-rollup-row');
            pRow.dataset.todayParentRollup = parent.name;
            const pLeft = node('div', 'today-parent-rollup-left');
            const pTitle = node('div', 'today-activity-title-line');
            const swatch = node('span', 'today-row-swatch');
            swatch.style.backgroundColor = parent.categoryColor;
            swatch.setAttribute('aria-hidden', 'true');
            pTitle.append(swatch, node('strong', 'today-activity-name', parent.name));
            const parts = [
              parent.directMins > 0 ? `Direct ${formatDuration(parent.directMins)}` : null,
              ...parent.children.map(ch => `${ch.name} ${ch.formattedDuration}`),
            ].filter(Boolean);
            pLeft.append(pTitle, node('div', 'today-activity-meta', parts.join(' · ')));
            const pRight = node('strong', 'today-activity-duration', parent.formattedDuration);
            pRow.append(pLeft, pRight);
            rollupBlock.appendChild(pRow);
          }
          rollupBody.appendChild(rollupBlock);
          listEl.appendChild(rollupDetails);
        }
      } else if (todaySummaryView === 'agenda' || todaySummaryView === 'gantt') {
        const agendaWrap = node('div', 'today-agenda-host');
        const agendaDataset = buildDailyAgendaDataset({
          entries: state.entries,
          categories: state.categories,
          targetDate: todayStr,
          period: 'today',
          activeTimer: state.activeTimer,
          activeAsyncTimers: state.activeAsyncTimers,
          pausedTimers: state.pausedTimers,
          refDate: todayStr,
          nowTs: Date.now(),
          fullDay: todayAgendaFullDay,
        });
        renderCustomChart(agendaWrap, agendaDataset, todaySummaryView, {
          showDateNav: false,
          compact: true,
          onToggleFullDay: (nextFull) => {
            todayAgendaFullDay = Boolean(nextFull);
            rerender();
          },
          onSelectEntry: (entryId) => {
            state.editingEntryId = entryId;
            rerender();
            root.querySelector('.entry-form')?.scrollIntoView?.({ behavior: 'smooth' });
          },
        });
        listEl.appendChild(agendaWrap);
      } else {
        const todayPrefs = getTodayDisplayPrefs();
        const todayTools = node('div', 'today-timeline-tools');

        const coalLbl = document.createElement('label');
        coalLbl.className = 'display-toggle-check';
        const coalCb = document.createElement('input');
        coalCb.type = 'checkbox';
        coalCb.checked = todayPrefs.coalesceSimilar;
        coalCb.dataset.behaviorTarget = 'today-coalesce-toggle';
        coalCb.onchange = () => {
          updateUiState({ todayCoalesceSimilar: coalCb.checked });
          rerender();
        };
        coalLbl.append(coalCb, document.createTextNode('Regrouper peu espacées'));

        const gapSel = document.createElement('select');
        gapSel.className = 'display-gap-select';
        gapSel.disabled = !todayPrefs.coalesceSimilar;
        gapSel.dataset.behaviorTarget = 'today-coalesce-gap';
        for (const gm of VALID_COALESCE_GAP_MINS) {
          const o = document.createElement('option');
          o.value = String(gm);
          o.textContent = `≤ ${gm} min`;
          o.selected = todayPrefs.coalesceMaxGapMins === gm;
          gapSel.appendChild(o);
        }
        gapSel.onchange = () => {
          updateUiState({ todayCoalesceMaxGapMins: Number(gapSel.value) || 15 });
          rerender();
        };

        const splitMsLbl = document.createElement('label');
        splitMsLbl.className = 'display-toggle-check';
        const splitMsCb = document.createElement('input');
        splitMsCb.type = 'checkbox';
        splitMsCb.checked = todayPrefs.expandMilestones;
        splitMsCb.dataset.behaviorTarget = 'today-expand-milestones';
        splitMsCb.onchange = () => {
          updateUiState({ todayExpandMilestones: splitMsCb.checked });
          rerender();
        };
        splitMsLbl.append(splitMsCb, document.createTextNode('Par jalons'));

        todayTools.append(coalLbl, gapSel, splitMsLbl);
        listEl.appendChild(todayTools);

        const entriesById = new Map((state.entries || []).map(e => [e.id, e]));
        const categoryMetaById = new Map(summary.timeline.map(it => [it.id, { color: it.categoryColor, label: it.categoryLabel, parallelWith: it.parallelWith, formattedPauseDuration: it.formattedPauseDuration }]));
        let workingTimeline = summary.timeline.map((item) => {
          const rawEntry = entriesById.get(item.id);
          return rawEntry
            ? {
                ...rawEntry,
                start: item.start,
                end: item.end,
                mins: item.mins,
                durationSecs: item.durationSecs,
                content: rawEntry.content || item.content || '',
                _timelineItem: item,
              }
            : {
                id: item.id,
                activity: item.activity,
                categoryId: item.categoryId ?? null,
                date: todayStr,
                start: item.start,
                end: item.end,
                mins: item.mins,
                durationSecs: item.durationSecs,
                content: item.content || '',
                _timelineItem: item,
              };
        });

        if (todayPrefs.coalesceSimilar) {
          workingTimeline = coalesceNearbyEntries(workingTimeline, {
            maxGapMins: todayPrefs.coalesceMaxGapMins,
            matchCategory: true,
            preserveOrder: 'asc',
          });
        }

        const displayRows = todayPrefs.expandMilestones
          ? expandEntriesByMilestones(workingTimeline, state.milestones || [])
          : workingTimeline.map(item => ({ kind: 'entry', key: item.groupKey || item.id, entry: item, parentEntry: item, isMilestoneSplit: false }));

        const limit = todaySummaryExpanded ? displayRows.length : 12;
        const visibleRows = displayRows.slice(0, limit);
        for (const rowSpec of visibleRows) {
          const item = rowSpec.entry;
          const catMeta = categoryMetaById.get(item.id) || {};
          const catColor = item._timelineItem?.categoryColor || catMeta.color || '#3F7068';
          const catLabel = item._timelineItem?.categoryLabel || catMeta.label || formatCategoryPath(state.categories, item.categoryId) || 'Autre';

          const row = node(
            'div',
            `today-timeline-row${rowSpec.isMilestoneSplit ? ' is-milestone-split' : ''}${item.isCoalesced ? ' is-coalesced' : ''}`
          );
          row.dataset.todayTimelineId = rowSpec.key || item.id;

          const timeCol = node('span', 'today-timeline-time', `${item.start}–${item.end}`);
          const infoCol = node('div', 'today-timeline-info');
          const nameLine = node('div', 'today-timeline-title-line');
          const colorMark = node('span', 'today-row-swatch');
          colorMark.style.backgroundColor = catColor;
          colorMark.setAttribute('aria-hidden', 'true');
          nameLine.append(
            colorMark,
            node('strong', 'today-activity-name', item.activity)
          );
          if (rowSpec.isMilestoneSplit && rowSpec.milestoneAttachment) {
            const msB = node('span', 'entry-milestone-split-badge');
            msB.textContent = `Jalon ${rowSpec.milestoneIndex + 1}/${rowSpec.milestoneTotal} · ${rowSpec.milestoneAttachment.phaseLabel} : ${rowSpec.milestoneAttachment.label}${rowSpec.milestoneAttachment.atTime ? ` (${rowSpec.milestoneAttachment.atTime})` : ''}`;
            nameLine.appendChild(msB);
          }

          const detailParts = [
            catLabel,
            item.isAsync ? (catMeta.parallelWith ? `En parallèle avec « ${catMeta.parallelWith} »` : 'En parallèle') : null,
            catMeta.formattedPauseDuration ? `⏸ Pause : ${catMeta.formattedPauseDuration}` : null,
            item.appUsage ? 'Temps actif app' : null,
          ].filter(Boolean);
          infoCol.append(nameLine, node('div', 'today-activity-meta', detailParts.join(' · ')));

          if (item.isCoalesced) {
            const coalLine = node('div', 'entry-coalesced-meta');
            coalLine.appendChild(
              node(
                'span',
                null,
                `Regroupé : ${item.mergedCount} occurrences · pauses cumulées ${formatDuration(item.totalGapMins)}`
              )
            );
            const expKey = `today:${item.groupKey}`;
            const isGroupExp = expandedCoalescedGroupKeys.has(expKey);
            const inspectBtn = button(isGroupExp ? '▾ Masquer détails' : '▸ Voir détails', 'small secondary', 'today-coalesce-expand');
            inspectBtn.onclick = () => {
              if (expandedCoalescedGroupKeys.has(expKey)) expandedCoalescedGroupKeys.delete(expKey);
              else expandedCoalescedGroupKeys.add(expKey);
              rerender();
            };
            coalLine.appendChild(inspectBtn);
            infoCol.appendChild(coalLine);
            if (isGroupExp) {
              const childrenBox = node('div', 'entry-coalesced-children');
              for (const child of (item.mergedEntries || [])) {
                const cRow = node('div', 'entry-coalesced-child-row');
                cRow.append(
                  node('span', null, `${child.start}–${child.end} · ${child.activity}`),
                  node('strong', null, formatDuration(child.mins, { durationSecs: child.durationSecs }))
                );
                childrenBox.appendChild(cRow);
              }
              infoCol.appendChild(childrenBox);
            }
          }

          const rowTokens = renderEntryMetaTokens({ entry: item, compact: true });
          if (rowTokens) infoCol.appendChild(rowTokens);

          const refNodes = renderReferenceComparisonList({ targetEntry: item, compact: true });
          if (refNodes) infoCol.appendChild(refNodes);

          const timelineAutoCmp = buildAutomaticSessionComparison({
            entries: state.entries,
            categories: state.categories,
            targetEntry: item,
            refDate: todayStr,
          });
          if (timelineAutoCmp.hasComparison) {
            const cmpLine = node('div', 'today-entry-compare-note', `⇄ ${timelineAutoCmp.compactText}`);
            cmpLine.dataset.entryAutoComparison = 'true';
            infoCol.appendChild(cmpLine);
          }
          const timelineContent = renderActivityContentPreview({
            content: item.content || '',
            startContent: '',
            endContent: '',
          }, {
            className: 'today-activity-content-preview activity-content-preview',
          });
          if (timelineContent) infoCol.appendChild(timelineContent);

          const rightCol = node('div', 'today-timeline-right');
          rightCol.appendChild(
            node('strong', 'today-activity-duration', formatDuration(item.mins, { durationSecs: item.durationSecs }))
          );
          const editBtn = button('✎', 'small secondary today-timeline-edit-btn', 'today-timeline-edit');
          editBtn.title = `Modifier « ${item.activity} »`;
          editBtn.setAttribute('aria-label', `Modifier ${item.activity}`);
          editBtn.onclick = () => {
            state.editingEntryId = item.id;
            rerender();
            root.querySelector('.entry-form')?.scrollIntoView?.({ behavior: 'smooth' });
          };
          rightCol.appendChild(editBtn);

          row.append(timeCol, infoCol, rightCol);
          listEl.appendChild(row);
        }

        if (displayRows.length > 12) {
          const moreBtn = button(
            todaySummaryExpanded
              ? 'Réduire la chronologie'
              : `Voir les ${displayRows.length} éléments du jour`,
            'small secondary today-expand-btn',
            'today-toggle-expand'
          );
          moreBtn.onclick = () => {
            todaySummaryExpanded = !todaySummaryExpanded;
            rerender();
          };
          listEl.appendChild(moreBtn);
        }
      }

      c.appendChild(listEl);
    } else {
      c.appendChild(
        node(
          'p',
          'muted today-summary-empty',
          'Aucune activité enregistrée aujourd’hui. Démarrez un chronomètre ou utilisez un raccourci ci-dessous.'
        )
      );
    }

    return c;
  }

  function appUsageCard() {
    const cfg = normalizeAppUsageConfig(state.appUsageConfig, state.categories);
    const session = normalizeAppUsageSession(state.appUsageSession);
    const activeSecs = Math.floor(Math.max(0, Number(session?.activeMs) || 0) / 1000);
    const todaySecs = computeTodayAppUsageSeconds(state.entries, cfg, session, today());

    const { card: c, body: cardBody } = createCollapsibleCard({
      key: 'app-usage-card',
      title: 'Temps actif sur l’application',
      badgeText: cfg.enabled ? clock(todaySecs) : 'Désactivé',
      className: `app-usage-card ${cfg.enabled ? 'is-enabled' : 'is-disabled'}`,
      behaviorTarget: 'app-usage-card-toggle',
      forceOpen: true,
    });
    c.dataset.appUsageCard = 'true';

    const header = node('div', 'app-usage-header');
    const titleWrap = node('div', 'app-usage-title-wrap');
    titleWrap.appendChild(
      node(
        'p',
        'muted app-usage-subtitle',
        cfg.enabled
          ? `Observation automatique (hors total manuel) · ≥ ${cfg.minInputSecs} s d’inputs continus, veille après ${cfg.idleTimeoutSecs} s d’inactivité, auto-enregistrement ≥ ${cfg.minRecordMins} min.`
          : 'Suivi automatique désactivé · activez pour enregistrer votre temps actif dans l’application.'
      )
    );

    const toggleLabel = document.createElement('label');
    toggleLabel.className = 'app-usage-toggle-label';
    const toggleCb = document.createElement('input');
    toggleCb.type = 'checkbox';
    toggleCb.checked = cfg.enabled;
    toggleCb.dataset.behaviorTarget = 'app-usage-toggle';
    toggleCb.onchange = () => handleToggleAppUsageTracking(toggleCb.checked);
    attachTooltip(toggleCb, 'appUsage.info');
    toggleLabel.append(toggleCb, node('span', 'app-usage-toggle-text', cfg.enabled ? 'Actif' : 'Désactivé'));

    header.append(titleWrap, toggleLabel, createFeatureInfoButton('appUsage.info', 'Aide sur le suivi actif'));
    cardBody.appendChild(header);

    if (!cfg.enabled) {
      const offMeta = node('div', 'app-usage-disabled-summary');
      offMeta.append(
        node('span', 'muted', 'Aujourd’hui enregistré : '),
        node('strong', 'app-usage-today-value', clock(todaySecs))
      );
      cardBody.appendChild(offMeta);
      return c;
    }

    const body = node('div', 'app-usage-body');
    const infoCol = node('div', 'app-usage-info');
    const activityLine = node('div', 'app-usage-activity-line');
    activityLine.appendChild(node('strong', 'app-usage-activity-name', cfg.activity));
    activityLine.appendChild(
      createCategoryBadge(cfg.categoryId, state.categories, { showPath: false, size: 'small' })
    );

    const statusLine = node('div', 'app-usage-status-line');
    const statusText = node(
      'span',
      `app-usage-status-text ${(session?.isPaused || session?.idlePaused) ? 'is-paused' : ''}`.trim(),
      getAppUsageStatusText(cfg, session)
    );
    statusText.dataset.appUsageStatus = 'true';

    const todayVal = node('strong', 'app-usage-today-value', clock(todaySecs));
    todayVal.dataset.appUsageToday = 'true';

    statusLine.append(
      statusText,
      document.createTextNode(' · Aujourd’hui : '),
      todayVal
    );
    infoCol.append(activityLine, statusLine);

    const clockEl = node('div', 'app-usage-clock', clock(activeSecs));
    clockEl.dataset.appUsageClock = 'true';
    body.append(infoCol, clockEl);
    cardBody.appendChild(body);

    const actions = node('div', 'app-usage-actions');
    const commitBtn = button('✓ Enregistrer maintenant', 'small primary', 'app-usage-commit');
    commitBtn.disabled = !session || (Number(session.activeMs) || 0) < 1000;
    commitBtn.onclick = () => handleCommitAppUsageNow({ force: true });

    const pauseBtn = button(
      session?.isPaused ? '▶ Reprendre' : '⏸ Pause',
      'small secondary',
      'app-usage-pause'
    );
    pauseBtn.onclick = () => handleToggleAppUsagePause();

    actions.append(commitBtn, pauseBtn);
    cardBody.appendChild(actions);

    const details = document.createElement('details');
    details.className = 'app-usage-config-details';
    details.open = appUsageConfigOpen;
    details.ontoggle = () => {
      appUsageConfigOpen = details.open;
    };

    const summary = document.createElement('summary');
    summary.className = 'app-usage-config-summary';
    summary.dataset.behaviorTarget = 'app-usage-config-toggle';
    summary.textContent = '⚙ Paramètres d’enregistrement';

    const configForm = node('form', 'app-usage-config-form');
    configForm.dataset.behaviorForm = 'app-usage-config-form';

    const actField = input('Nom de l’activité enregistrée', 'text', cfg.activity, true, 'app-usage-activity');
    actField.input.dataset.behaviorTarget = 'app-usage-activity-input';

    const catField = selectCategory(cfg.categoryId, false);
    catField.select.dataset.behaviorTarget = 'app-usage-category-select';

    const idleWrap = node('div', 'field');
    idleWrap.appendChild(label('Délai de mise en veille (inactivité)'));
    const idleSelect = document.createElement('select');
    idleSelect.dataset.behaviorTarget = 'app-usage-idle-select';
    const idlePresets = [
      { secs: 5, label: '5 secondes' },
      { secs: 10, label: '10 secondes' },
      { secs: 15, label: '15 secondes' },
      { secs: 30, label: '30 secondes' },
      { secs: 60, label: '1 minute' },
      { secs: 120, label: '2 minutes' },
      { secs: 300, label: '5 minutes' },
      { secs: 600, label: '10 minutes' },
    ];
    idlePresets.forEach((optItem) => {
      const o = document.createElement('option');
      o.value = String(optItem.secs);
      o.textContent = optItem.label;
      o.selected = cfg.idleTimeoutSecs === optItem.secs;
      idleSelect.appendChild(o);
    });
    if (!idlePresets.some(p => p.secs === cfg.idleTimeoutSecs)) {
      const customOpt = document.createElement('option');
      customOpt.value = String(cfg.idleTimeoutSecs);
      customOpt.textContent = `${cfg.idleTimeoutSecs} secondes`;
      customOpt.selected = true;
      idleSelect.appendChild(customOpt);
    }
    idleWrap.appendChild(idleSelect);

    const minInputWrap = node('div', 'field');
    minInputWrap.appendChild(label('Délai d’activation (interactions continues)'));
    const minInputSelect = document.createElement('select');
    minInputSelect.dataset.behaviorTarget = 'app-usage-min-input-select';
    const minInputPresets = [
      { secs: 1, label: '1 seconde' },
      { secs: 2, label: '2 secondes' },
      { secs: 3, label: '3 secondes' },
      { secs: 5, label: '5 secondes' },
      { secs: 10, label: '10 secondes' },
      { secs: 15, label: '15 secondes' },
      { secs: 30, label: '30 secondes' },
    ];
    minInputPresets.forEach((optItem) => {
      const o = document.createElement('option');
      o.value = String(optItem.secs);
      o.textContent = optItem.label;
      o.selected = cfg.minInputSecs === optItem.secs;
      minInputSelect.appendChild(o);
    });
    if (!minInputPresets.some(p => p.secs === cfg.minInputSecs)) {
      const customOpt = document.createElement('option');
      customOpt.value = String(cfg.minInputSecs);
      customOpt.textContent = `${cfg.minInputSecs} secondes`;
      customOpt.selected = true;
      minInputSelect.appendChild(customOpt);
    }
    minInputWrap.appendChild(minInputSelect);

    const gridRow = node('div', 'app-usage-config-grid');
    gridRow.append(actField.wrap, catField.wrap, minInputWrap, idleWrap);

    const autoLeaveLabel = document.createElement('label');
    autoLeaveLabel.className = 'app-usage-checkbox-row';
    const autoLeaveCb = document.createElement('input');
    autoLeaveCb.type = 'checkbox';
    autoLeaveCb.checked = cfg.autoRecordOnLeave;
    autoLeaveCb.dataset.behaviorTarget = 'app-usage-auto-leave';
    autoLeaveLabel.append(
      autoLeaveCb,
      node('span', null, 'Enregistrer automatiquement en quittant ou lors d’une mise en veille (≥ 1 min)')
    );

    const saveRow = node('div', 'app-usage-config-save-row');
    const saveCfgBtn = button('Enregistrer les paramètres', 'small primary', 'app-usage-save-config');
    saveCfgBtn.type = 'submit';
    saveRow.appendChild(saveCfgBtn);

    configForm.onsubmit = (e) => {
      e.preventDefault();
      const nextActivity = actField.input.value.trim();
      if (!nextActivity) {
        errorManager.handleError(new Error('Veuillez saisir un nom d’activité.'), 'app-usage');
        return;
      }
      handleSaveAppUsageConfig({
        activity: nextActivity,
        categoryId: catField.select.value || state.categories[0]?.id || 'autre',
        idleTimeoutSecs: Number(idleSelect.value) || DEFAULT_APP_USAGE_CONFIG.idleTimeoutSecs,
        minInputSecs: Number(minInputSelect.value) || DEFAULT_APP_USAGE_CONFIG.minInputSecs,
        autoRecordOnLeave: autoLeaveCb.checked,
      });
    };

    configForm.append(gridRow, autoLeaveLabel, saveRow);
    details.append(summary, configForm);
    cardBody.appendChild(details);
    return c;
  }

  function activitySearchCard() {
    const { card: c, body: cardBody } = createCollapsibleCard({
      key: 'entry-search',
      title: 'Lancer un chrono par recherche',
      compactLabel: 'Recherche',
      iconSvg: CARD_ICONS.search,
      className: 'activity-search-card',
      behaviorTarget: 'activity-search-toggle',
      forceOpen: resolveActiveEntryCardKey() === 'entry-search',
      onToggle: (open) => setEntryActiveCard(open ? 'entry-search' : null),
    });
    c.dataset.activityChronoSearch = 'true';

    const subtitleRow = node('div', 'feature-info-strip');
    subtitleRow.append(
      node(
        'p',
        'muted activity-search-subtitle',
        'Chrono normal, pause & reprise, ou sous-activité — depuis un seul endroit'
      ),
      createFeatureInfoButton('search.info', 'Aide sur le lancement rapide')
    );
    const masterTutorialBtn = button('ⓘ Comprendre l’activité principale', 'small secondary master-activity-tutorial-trigger', 'master-activity-tutorial-open');
    masterTutorialBtn.setAttribute('aria-haspopup', 'dialog');
    masterTutorialBtn.onclick = () => {
      state.modal = { type: 'master-activity-tutorial', step: 0 };
      rerender();
    };
    subtitleRow.appendChild(masterTutorialBtn);
    cardBody.appendChild(subtitleRow);

    if (searchLaunchMode === 'pause' && !state.activeTimer) {
      searchLaunchMode = 'normal';
    }

    const modeBar = node('div', 'entry-mode-toggle activity-search-mode-bar');
    modeBar.dataset.searchModeBar = 'true';

    const normalModeBtn = document.createElement('button');
    normalModeBtn.type = 'button';
    normalModeBtn.className = 'mode-toggle-btn';
    normalModeBtn.dataset.behaviorTarget = 'search-mode-normal';
    normalModeBtn.textContent = '⏱️ Chrono normal';
    attachTooltip(normalModeBtn, 'search.modeNormal');

    const pauseModeBtn = document.createElement('button');
    pauseModeBtn.type = 'button';
    pauseModeBtn.className = 'mode-toggle-btn';
    pauseModeBtn.dataset.behaviorTarget = 'search-mode-pause';
    pauseModeBtn.textContent = '⏸ Pause & lancer';
    pauseModeBtn.disabled = !state.activeTimer;
    pauseModeBtn.title = state.activeTimer
      ? `Mettre « ${state.activeTimer.activity} » en pause et lancer la nouvelle activité`
      : 'Aucun chrono principal actif à mettre en pause';

    const parallelModeBtn = document.createElement('button');
    parallelModeBtn.type = 'button';
    parallelModeBtn.className = 'mode-toggle-btn';
    parallelModeBtn.dataset.behaviorTarget = 'search-mode-parallel';
    parallelModeBtn.textContent = state.activeTimer ? '↳ Sous-activité' : '⏳ En parallèle';
    parallelModeBtn.title = state.activeTimer
      ? `Démarrer une sous-activité sans arrêter « ${state.activeTimer.activity} »`
      : 'Démarrer une activité parallèle indépendante';
    attachTooltip(parallelModeBtn, 'search.async');

    modeBar.append(normalModeBtn, pauseModeBtn, parallelModeBtn);

    const inputRow = node('div', 'activity-search-input-row');
    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'activity-chrono-search-input';
    searchInput.value = activitySearchQuery;
    searchInput.setAttribute('aria-label', 'Rechercher une activité, un gabarit ou une catégorie pour lancer le chronomètre');
    searchInput.dataset.behaviorTarget = 'activity-chrono-search';
    attachTooltip(searchInput, 'search.input');

    const searchListId = `search-chrono-suggestions-${crypto.randomUUID()}`;
    const datalist = document.createElement('datalist');
    datalist.id = searchListId;
    disableNativeDatalistPopup(searchInput);

    const clearBtn = button('×', 'small secondary activity-search-clear-btn', 'activity-chrono-search-clear');
    clearBtn.setAttribute('aria-label', 'Effacer la recherche');
    attachTooltip(clearBtn, 'Effacer le texte de recherche');
    clearBtn.hidden = !activitySearchQuery.trim();

    const catFilterSelect = document.createElement('select');
    catFilterSelect.className = 'activity-search-cat-select';
    catFilterSelect.dataset.behaviorTarget = 'search-category-filter';
    catFilterSelect.dataset.categorySelector = 'false';
    catFilterSelect.setAttribute('aria-label', 'Filtrer par catégorie');
    attachTooltip(catFilterSelect, 'search.categoryFilter');

    const allCatOpt = document.createElement('option');
    allCatOpt.value = 'all';
    allCatOpt.textContent = 'Toutes catégories';
    catFilterSelect.appendChild(allCatOpt);

    for (const cat of (state.categories || [])) {
      const opt = document.createElement('option');
      opt.value = cat.id;
      opt.textContent = formatCategoryPath(state.categories, cat.id) || cat.label;
      catFilterSelect.appendChild(opt);
    }
    catFilterSelect.value = (state.categories || []).some(cat => cat.id === searchCategoryFilter)
      ? searchCategoryFilter
      : 'all';

    inputRow.append(searchInput, clearBtn, catFilterSelect, datalist);
    cardBody.appendChild(inputRow);

    // Conditional sub-bar: delay bar in normal/pause mode, target duration presets in parallel mode
    const subBar = node('div', 'activity-search-subbar');
    const delayBarWrap = renderDelayShortcutBar({ title: 'Retard :', compact: true });

    const asyncOptionsWrap = node('div', 'activity-search-async-bar');
    asyncOptionsWrap.dataset.searchAsyncOptions = 'true';
    const minsLabel = node('span', 'muted async-presets-label', 'Durée cible (opt.) :');
    const minsInput = document.createElement('input');
    minsInput.type = 'number';
    minsInput.min = '1';
    minsInput.max = '720';
    minsInput.step = '1';
    minsInput.placeholder = 'Min';
    minsInput.value = searchTargetMins;
    minsInput.className = 'activity-search-mins-input';
    minsInput.setAttribute('aria-label', 'Durée cible en minutes (optionnel)');
    minsInput.dataset.behaviorTarget = 'search-async-mins';
    minsInput.addEventListener('input', () => {
      searchTargetMins = minsInput.value;
    });

    const presetsGroup = node('div', 'activity-search-async-presets');
    [5, 10, 15, 20, 30, 45].forEach((m) => {
      const pBtn = button(`${m}m`, 'small secondary async-preset-btn', 'search-async-preset');
      pBtn.dataset.presetMins = String(m);
      pBtn.onclick = () => {
        searchTargetMins = String(m);
        minsInput.value = String(m);
      };
      presetsGroup.appendChild(pBtn);
    });
    asyncOptionsWrap.append(minsLabel, minsInput, presetsGroup);

    subBar.append(delayBarWrap, asyncOptionsWrap);

    const quickChipsWrap = node('div', 'activity-search-quick-chips');
    quickChipsWrap.dataset.searchQuickChips = 'true';

    cardBody.append(modeBar, quickChipsWrap);

    const { details: searchOptionsDetails, body: searchOptionsBody } = createCollapsibleSubpanel({
      key: 'search-options',
      summaryText: 'Retard & durée cible',
      className: 'activity-search-options-details',
      behaviorTarget: 'search-options-toggle',
    });
    searchOptionsBody.appendChild(subBar);
    cardBody.appendChild(searchOptionsDetails);

    const { details: searchMetaDetails, body: searchMetaBody } = createCollapsibleSubpanel({
      key: 'search-meta',
      summaryText: 'Étiquettes, Jalons & Références (Avant)',
      className: 'activity-search-options-details',
      behaviorTarget: 'search-meta-toggle',
    });
    searchMetaBody.appendChild(
      renderTagAndMilestonePicker({
        title: 'Préparer avant le lancement',
        tagsValue: draftSearchTags,
        milestonesValue: draftSearchMilestones,
        defaultPhase: TAG_PHASES.AVANT,
        onChange: ({ tags, milestones }) => {
          draftSearchTags = tags;
          draftSearchMilestones = milestones;
        },
      })
    );
    searchMetaBody.appendChild(
      renderReferenceLinksPanel({
        activity: activitySearchQuery.trim() || null,
        referenceLinksValue: draftSearchReferenceLinks,
        showMarkAsReference: false,
        defaultPhase: 'avant',
        onChangeLinks: (links) => {
          draftSearchReferenceLinks = links;
        },
      })
    );
    cardBody.appendChild(searchMetaDetails);

    const categoryResultsWrap = node('div', 'activity-search-category-results');
    categoryResultsWrap.dataset.activitySearchCategoryResults = 'true';
    cardBody.appendChild(categoryResultsWrap);

    const resultsList = node('div', 'activity-search-results');
    resultsList.dataset.activitySearchResults = 'true';
    cardBody.appendChild(resultsList);

    const getAllowedCategoryIds = () => {
      const selectedCat = catFilterSelect.value || 'all';
      if (selectedCat === 'all') return null;
      return new Set([selectedCat, ...getDescendants(state.categories, selectedCat).map(x => x.id)]);
    };

    const getDefaultCreateCategoryId = () => {
      const selectedCat = catFilterSelect.value || 'all';
      if (selectedCat !== 'all') return selectedCat;
      return state.categories[0]?.id || null;
    };

    const launchSearchResult = (item, { pauseCurrent = false } = {}) => {
      const explicitCatFilter = catFilterSelect.value && catFilterSelect.value !== 'all'
        ? catFilterSelect.value
        : null;
      const targetCatId = item.categoryId || explicitCatFilter || null;
      const preTags = [...draftSearchTags];
      const preMilestones = [...draftSearchMilestones];
      const preRefs = [...draftSearchReferenceLinks];
      trackEvent('saved_activity_started');
      startTimer(item.name, targetCatId, today(), nowTime(), {
        activityId: item.activityId || null,
        content: item.content || '',
        startContent: item.startContent || '',
        endContent: item.endContent || '',
        tags: preTags,
        milestones: preMilestones,
        referenceLinks: preRefs,
        pauseCurrent,
        onStarted: () => {
          activitySearchQuery = '';
          draftSearchTags = [];
          draftSearchMilestones = [];
          draftSearchReferenceLinks = [];
        },
      });
    };

    const launchSearchParallel = (item, { createIfMissing = false } = {}) => {
      const targetCatId = item.categoryId || getDefaultCreateCategoryId();
      const chosenMins = normalizeTargetMins(minsInput.value) ?? normalizeTargetMins(item.defaultTargetMins);
      const preTags = [...draftSearchTags];
      const preMilestones = [...draftSearchMilestones];
      const preRefs = [...draftSearchReferenceLinks];
      trackEvent('saved_activity_started');
      activitySearchQuery = '';
      searchTargetMins = '';
      draftSearchTags = [];
      draftSearchMilestones = [];
      draftSearchReferenceLinks = [];
      handleStartAsyncTimer(item.name, targetCatId, {
        activityId: item.activityId || null,
        targetMins: chosenMins,
        content: item.content || '',
        startContent: item.startContent || '',
        endContent: item.endContent || '',
        tags: preTags,
        milestones: preMilestones,
        referenceLinks: preRefs,
        createIfMissing,
      });
    };

    const syncModeUi = () => {
      if (searchLaunchMode === 'pause' && !state.activeTimer) {
        searchLaunchMode = 'normal';
      }
      normalModeBtn.classList.toggle('active', searchLaunchMode === 'normal');
      pauseModeBtn.classList.toggle('active', searchLaunchMode === 'pause');
      parallelModeBtn.classList.toggle('active', searchLaunchMode === 'parallel');
      normalModeBtn.setAttribute('aria-pressed', String(searchLaunchMode === 'normal'));
      pauseModeBtn.setAttribute('aria-pressed', String(searchLaunchMode === 'pause'));
      parallelModeBtn.setAttribute('aria-pressed', String(searchLaunchMode === 'parallel'));

      delayBarWrap.hidden = searchLaunchMode === 'parallel';
      asyncOptionsWrap.hidden = searchLaunchMode !== 'parallel';

      if (searchLaunchMode === 'parallel') {
        searchInput.placeholder = state.activeTimer
          ? `Sous-activité de « ${state.activeTimer.activity} » (ex : Se laver, S’habiller…)`
          : 'Activité en parallèle (ex : Faire à manger, Lessive…)';
      } else if (searchLaunchMode === 'pause' && state.activeTimer) {
        searchInput.placeholder = `Activité pour mettre « ${state.activeTimer.activity} » en pause…`;
      } else {
        searchInput.placeholder = 'Activité, gabarit ou catégorie (ex : Prière, Mosquée, Sport…)';
      }
    };

    const renderResults = () => {
      const raw = String(activitySearchQuery || '');
      const trimmed = raw.trim();
      const allowedCategoryIds = getAllowedCategoryIds();
      clearBtn.hidden = !trimmed;
      resultsList.replaceChildren();
      quickChipsWrap.replaceChildren();
      categoryResultsWrap.replaceChildren();
      datalist.replaceChildren();

      const allFiltered = searchLaunchableActivities({
        query: trimmed,
        entries: state.entries,
        activities: state.activities,
        categories: state.categories,
        allowedCategoryIds,
        prioritizeAsync: searchLaunchMode === 'parallel',
        limit: 50,
      });
      const templateMatches = searchLaunchMode === 'parallel'
        ? []
        : searchLaunchableTemplates({
            query: trimmed,
            templates: state.activityTemplates,
            categories: state.categories,
            allowedCategoryIds,
            limit: 12,
          });
      const categoryMatches = trimmed
        ? searchMatchingCategories({ query: trimmed, categories: state.categories, limit: 6 })
        : [];

      if (categoryMatches.length) {
        categoryResultsWrap.appendChild(node('span', 'muted activity-search-chips-label', 'Catégories correspondantes :'));
        const categoryChips = node('div', 'activity-search-category-chip-list');
        for (const category of categoryMatches) {
          const categoryBtn = button(
            category.pathLabel,
            'small secondary activity-search-category-chip',
            'search-category-match'
          );
          categoryBtn.dataset.categoryId = category.id;
          const dot = node('span', 'activity-search-result-dot');
          dot.style.backgroundColor = category.color;
          categoryBtn.prepend(dot);
          categoryBtn.onclick = () => {
            catFilterSelect.value = category.id;
            searchCategoryFilter = category.id;
            renderResults();
          };
          categoryChips.appendChild(categoryBtn);
        }
        categoryResultsWrap.appendChild(categoryChips);
      }

      for (const item of allFiltered) {
        const opt = document.createElement('option');
        opt.value = item.name;
        datalist.appendChild(opt);
      }

      if (templateMatches.length) {
        resultsList.appendChild(node(
          'span',
          'muted activity-search-chips-label activity-search-template-section-label',
          trimmed ? 'Gabarits correspondants :' : 'Gabarits disponibles :'
        ));
      }
      for (const template of templateMatches.slice(0, 8)) {
        const row = node('div', 'activity-search-result-row activity-search-template-result');
        row.dataset.activityTemplateSearchResult = template.templateId;
        const main = node('div', 'activity-search-result-main');
        const titleRow = node('div', 'activity-search-result-title-row');
        const dot = node('span', 'activity-search-result-dot');
        dot.style.backgroundColor = template.color;
        titleRow.append(dot, node('strong', 'activity-search-result-name', template.name));
        const meta = [
          'Gabarit réutilisable',
          `${template.stepCount} étape${template.stepCount > 1 ? 's' : ''}`,
          ...template.categoryPaths.slice(0, 2),
        ];
        if (template.totalTargetMins > 0) meta.push(`~${formatDuration(template.totalTargetMins)}`);
        if (template.useCount > 0) meta.push(`${template.useCount} lancement${template.useCount > 1 ? 's' : ''}`);
        main.append(titleRow, node('div', 'activity-search-result-meta', meta.join(' · ')));
        if (template.choiceGroupCount || template.optionalGroupCount) {
          const options = [];
          if (template.choiceGroupCount) options.push(`${template.choiceGroupCount} choix de variantes`);
          if (template.optionalGroupCount) options.push(`${template.optionalGroupCount} option${template.optionalGroupCount > 1 ? 's' : ''} facultative${template.optionalGroupCount > 1 ? 's' : ''}`);
          main.appendChild(node('div', 'entry-meta activity-search-template-options', options.join(' · ')));
        }
        const actions = node('div', 'activity-search-row-actions');
        const launchTemplateBtn = button(
          '▶ Configurer / lancer',
          'small primary activity-search-template-launch-btn',
          'search-launch-template'
        );
        launchTemplateBtn.setAttribute('aria-label', `Configurer et lancer le gabarit ${template.name}`);
        launchTemplateBtn.onclick = () => openTemplateStartModal(template.templateId);
        actions.appendChild(launchTemplateBtn);
        row.append(main, actions);
        resultsList.appendChild(row);
      }

      if (!trimmed) {
        const quickMatches = allFiltered.slice(0, 10);
        if (!quickMatches.length) {
          const catName = searchCategoryFilter !== 'all'
            ? (formatCategoryPath(state.categories, searchCategoryFilter) || 'cette catégorie')
            : null;
          if (catName) {
            quickChipsWrap.appendChild(
              node('span', 'muted activity-search-empty-chips', `Aucune activité dans ${catName} — tapez un nom ci-dessus pour la créer.`)
            );
          }
          return [];
        }

        const prefixLabel = searchLaunchMode === 'parallel'
          ? 'En parallèle (1 clic) :'
          : (searchLaunchMode === 'pause' && state.activeTimer
            ? 'Pause & lancer (1 clic) :'
            : 'Raccourcis (1 clic) :');
        quickChipsWrap.appendChild(node('span', 'muted activity-search-chips-label', prefixLabel));

        for (const item of quickMatches) {
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'quick-chip activity-search-quick-chip';
          chip.dataset.behaviorTarget = 'search-quick-chip';
          chip.dataset.activityName = item.name;
          if (item.categoryId) chip.dataset.categoryId = item.categoryId;

          const dot = node('span', 'activity-search-result-dot');
          dot.style.backgroundColor = item.color;
          chip.appendChild(dot);

          const labelText = (searchLaunchMode === 'parallel' && item.defaultTargetMins)
            ? `${item.name} (${item.defaultTargetMins}m)`
            : item.name;
          chip.appendChild(node('span', 'quick-chip-name', labelText));
          if (item.count > 0) {
            chip.appendChild(node('span', 'quick-chip-count', `${item.count}×`));
          }

          chip.onclick = () => {
            if (searchLaunchMode === 'parallel') {
              launchSearchParallel(item);
            } else {
              launchSearchResult(item, {
                pauseCurrent: searchLaunchMode === 'pause' && Boolean(state.activeTimer),
              });
            }
          };
          quickChipsWrap.appendChild(chip);
        }
        return quickMatches;
      }

      const matches = allFiltered.slice(0, 8);

      for (const item of matches) {
        const row = node('div', 'activity-search-result-row');
        row.dataset.activitySearchResult = item.name;

        const main = node('div', 'activity-search-result-main');
        const titleRow = node('div', 'activity-search-result-title-row');
        const dot = node('span', 'activity-search-result-dot');
        dot.style.backgroundColor = item.color;
        const nameEl = node('strong', 'activity-search-result-name', item.name);
        titleRow.append(dot, nameEl);

        const metaParts = [
          item.categoryPath,
          ...(item.parentId ? [`Sous-activité de ${item.parentName || 'activité principale'}`] : []),
        ];
        if (item.defaultTargetMins) metaParts.push(`${item.defaultTargetMins} min`);
        if (item.count > 0) metaParts.push(`${item.count}×`);
        if (item.avgDurationMins) metaParts.push(`~${formatDuration(item.avgDurationMins)}`);
        const metaEl = node('div', 'activity-search-result-meta', metaParts.join(' · '));
        main.append(titleRow, metaEl);
        const searchContentPreview = renderActivityContentPreview({
          content: item.content || '',
          startContent: '',
          endContent: '',
        }, {
          className: 'entry-meta activity-content-preview activity-search-content-preview',
        });
        if (searchContentPreview) main.appendChild(searchContentPreview);

        const btnCluster = node('div', 'activity-search-row-actions');
        const isParallelPrimary = searchLaunchMode === 'parallel';
        const isPausePrimary = searchLaunchMode === 'pause' && Boolean(state.activeTimer);
        const isNormalPrimary = !isParallelPrimary && !isPausePrimary;

        if (state.activeTimer) {
          const pauseAndLaunchBtn = button(
            '⏸ Pause & démarrer',
            `small ${isPausePrimary ? 'primary' : 'secondary'} activity-search-launch-btn`,
            'search-pause-and-start'
          );
          pauseAndLaunchBtn.title = `Mettre « ${state.activeTimer.activity} » en pause et démarrer « ${item.name} »`;
          pauseAndLaunchBtn.onclick = () => launchSearchResult(item, { pauseCurrent: true });
          btnCluster.appendChild(pauseAndLaunchBtn);
        }

        const launchBtn = button(
          isParallelPrimary
            ? (item.parentId ? '▶ Démarrer la sous-activité' : '▶ Démarrer en parallèle')
            : (state.activeTimer ? '⇄ Changer / gérer' : '▶ Démarrer'),
          `small ${isParallelPrimary ? 'primary' : (isNormalPrimary ? 'primary' : 'secondary')} activity-search-launch-btn`,
          'search-launch-chrono'
        );
        launchBtn.setAttribute('aria-label', isParallelPrimary
          ? `Démarrer ${item.name} sans interrompre le chronomètre principal`
          : `Démarrer le chronomètre pour ${item.name}`);
        launchBtn.onclick = () => isParallelPrimary
          ? launchSearchParallel(item)
          : launchSearchResult(item, { pauseCurrent: false });

        const asyncBtn = button(
          item.parentId ? '⏳ Sous-activité' : '⏳ Parallèle',
          'small secondary activity-search-async-btn',
          'search-launch-async'
        );
        asyncBtn.title = item.parentId
          ? `Lancer « ${item.name} » comme sous-activité sans arrêter le chrono principal`
          : 'Lancer en tâche parallèle sans couper le chrono principal';
        asyncBtn.setAttribute('aria-label', item.parentId
          ? `Lancer la sous-activité ${item.name} en parallèle`
          : `Lancer ${item.name} en parallèle`);
        asyncBtn.onclick = () => launchSearchParallel(item);

        if (isParallelPrimary) {
          btnCluster.append(launchBtn);
        } else {
          btnCluster.append(launchBtn, asyncBtn);
        }
        row.append(main, btnCluster);
        resultsList.appendChild(row);
      }

      const hasExactMatch = matches.some(
        m => normalizeSearchText(m.name) === normalizeSearchText(trimmed)
      ) || templateMatches.some(
        item => normalizeSearchText(item.name) === normalizeSearchText(trimmed)
      );
      if (!hasExactMatch) {
        const createCatId = getDefaultCreateCategoryId();
        const createCatLabel = createCatId
          ? (formatCategoryPath(state.categories, createCatId) || 'Autre')
          : 'Autre';
        const customRow = node('div', 'activity-search-result-row is-create-new');
        const main = node('div', 'activity-search-result-main');
        main.append(
          node('strong', 'activity-search-result-name', trimmed),
          node('div', 'activity-search-result-meta', `Nouvelle activité · ${createCatLabel}`)
        );
        const btnCluster = node('div', 'activity-search-row-actions');
        const isParallelPrimary = searchLaunchMode === 'parallel';
        const isPausePrimary = searchLaunchMode === 'pause' && Boolean(state.activeTimer);
        const isNormalPrimary = !isParallelPrimary && !isPausePrimary;

        if (state.activeTimer) {
          const pauseAndNewBtn = button(
            '⏸ Pause & démarrer',
            `small ${isPausePrimary ? 'primary' : 'secondary'} activity-search-launch-btn`,
            'search-pause-and-start-new'
          );
          pauseAndNewBtn.onclick = () => {
            const preTags = [...draftSearchTags];
            const preMilestones = [...draftSearchMilestones];
            const preRefs = [...draftSearchReferenceLinks];
            startTimer(trimmed, createCatId, today(), nowTime(), {
              pauseCurrent: true,
              createIfMissing: true,
              tags: preTags,
              milestones: preMilestones,
              referenceLinks: preRefs,
              onStarted: () => {
                activitySearchQuery = '';
                draftSearchTags = [];
                draftSearchMilestones = [];
                draftSearchReferenceLinks = [];
              },
            });
          };
          btnCluster.appendChild(pauseAndNewBtn);
        }
        const startNewBtn = button(
          isParallelPrimary
            ? '▶ Démarrer en parallèle'
            : (state.activeTimer ? '⇄ Changer / gérer' : '▶ Démarrer'),
          `small ${isParallelPrimary ? 'primary' : (isNormalPrimary ? 'primary' : 'secondary')} activity-search-launch-btn`,
          'search-launch-chrono-new'
        );
        startNewBtn.onclick = () => {
          if (isParallelPrimary) {
            launchSearchParallel({ name: trimmed, categoryId: createCatId }, { createIfMissing: true });
            return;
          }
          const preTags = [...draftSearchTags];
          const preMilestones = [...draftSearchMilestones];
          const preRefs = [...draftSearchReferenceLinks];
          startTimer(trimmed, createCatId, today(), nowTime(), {
            createIfMissing: true,
            tags: preTags,
            milestones: preMilestones,
            referenceLinks: preRefs,
            onStarted: () => {
              activitySearchQuery = '';
              draftSearchTags = [];
              draftSearchMilestones = [];
              draftSearchReferenceLinks = [];
            },
          });
        };
        const startNewAsyncBtn = button(
          '⏳ Parallèle',
          `small ${isParallelPrimary ? 'primary' : 'secondary'} activity-search-async-btn`,
          'search-launch-async-new'
        );
        startNewAsyncBtn.onclick = () => {
          launchSearchParallel(
            { name: trimmed, categoryId: createCatId },
            { createIfMissing: true }
          );
        };
        if (isParallelPrimary) {
          btnCluster.append(startNewBtn);
        } else {
          btnCluster.append(startNewBtn, startNewAsyncBtn);
        }
        customRow.append(main, btnCluster);
        resultsList.appendChild(customRow);
      }

      return matches;
    };

    const setSearchMode = (nextMode) => {
      if (nextMode === 'pause' && !state.activeTimer) return;
      searchLaunchMode = nextMode;
      syncModeUi();
      renderResults();
    };

    normalModeBtn.onclick = () => setSearchMode('normal');
    pauseModeBtn.onclick = () => setSearchMode('pause');
    parallelModeBtn.onclick = () => setSearchMode('parallel');

    catFilterSelect.addEventListener('change', () => {
      searchCategoryFilter = catFilterSelect.value || 'all';
      renderResults();
    });

    searchInput.addEventListener('input', () => {
      activitySearchQuery = searchInput.value;
      const trimmed = activitySearchQuery.trim();
      if (trimmed) {
        const matchedSaved = findSavedActivityMatch(state.activities, {
          label: trimmed,
          categoryId: catFilterSelect.value !== 'all' ? catFilterSelect.value : null,
        });
        if (matchedSaved?.defaultTargetMins && !minsInput.value) {
          searchTargetMins = String(matchedSaved.defaultTargetMins);
          minsInput.value = searchTargetMins;
        }
      }
      renderResults();
    });

    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const trimmed = activitySearchQuery.trim();
        if (!trimmed) return;
        e.preventDefault();
        const matches = searchLaunchableActivities({
          query: trimmed,
          entries: state.entries,
          activities: state.activities,
          categories: state.categories,
          allowedCategoryIds: getAllowedCategoryIds(),
          prioritizeAsync: searchLaunchMode === 'parallel',
          limit: 1,
        });
        const matchingTemplates = searchLaunchMode === 'parallel'
          ? []
          : searchLaunchableTemplates({
              query: trimmed,
              templates: state.activityTemplates,
              categories: state.categories,
              allowedCategoryIds: getAllowedCategoryIds(),
              limit: 8,
            });
        const matchingCategories = searchMatchingCategories({
          query: trimmed,
          categories: state.categories,
          limit: 6,
        });
        const exactTemplate = matchingTemplates.find(item =>
          normalizeSearchText(item.name) === normalizeSearchText(trimmed)
        );
        if (searchLaunchMode !== 'parallel' && exactTemplate) {
          openTemplateStartModal(exactTemplate.templateId);
          return;
        }
        if (searchLaunchMode !== 'parallel' && !matches.length && matchingTemplates.length) {
          openTemplateStartModal(matchingTemplates[0].templateId);
          return;
        }
        if (searchLaunchMode !== 'parallel' && !matches.length && matchingCategories.length) {
          const selectedCategory = matchingCategories[0];
          catFilterSelect.value = selectedCategory.id;
          searchCategoryFilter = selectedCategory.id;
          renderResults();
          return;
        }
        if (searchLaunchMode === 'parallel') {
          if (matches.length > 0) {
            launchSearchParallel(matches[0]);
          } else {
            launchSearchParallel(
              { name: trimmed, categoryId: getDefaultCreateCategoryId() },
              { createIfMissing: true }
            );
          }
          return;
        }
        const pauseCurrent = searchLaunchMode === 'pause' && Boolean(state.activeTimer);
        if (matches.length > 0) {
          launchSearchResult(matches[0], { pauseCurrent });
        } else {
          const preTags = [...draftSearchTags];
          const preMilestones = [...draftSearchMilestones];
          const preRefs = [...draftSearchReferenceLinks];
          startTimer(trimmed, getDefaultCreateCategoryId(), today(), nowTime(), {
            pauseCurrent,
            createIfMissing: true,
            tags: preTags,
            milestones: preMilestones,
            referenceLinks: preRefs,
            onStarted: () => {
              activitySearchQuery = '';
              draftSearchTags = [];
              draftSearchMilestones = [];
              draftSearchReferenceLinks = [];
            },
          });
        }
      } else if (e.key === 'Escape') {
        activitySearchQuery = '';
        searchInput.value = '';
        renderResults();
      }
    });

    clearBtn.onclick = () => {
      activitySearchQuery = '';
      searchInput.value = '';
      renderResults();
      searchInput.focus();
    };

    syncModeUi();
    renderResults();
    return c;
  }

  function templatesCard() {
    const templates = Array.isArray(state.activityTemplates) ? state.activityTemplates : [];
    const { card: c, body: cardBody } = createCollapsibleCard({
      key: 'templates-card',
      title: 'Gabarits d’activité',
      badgeText: templates.length ? String(templates.length) : '',
      className: 'templates-card',
      behaviorTarget: 'templates-card-toggle',
      forceOpen: true,
    });
    c.dataset.templatesCard = 'true';

    const headerRow = node('div', 'templates-card-header');
    const titleGroup = node('div', 'templates-card-title-group');
    titleGroup.appendChild(node('span', 'muted templates-card-subtitle', 'Enchaînements de chronos, d’activités ou de sous-gabarits'));

    const headerActions = node('div', 'templates-card-header-actions');
    const createBtn = button('+ Nouveau', 'small primary', 'template-create-open');
    attachTooltip(createBtn, 'templates.create');
    createBtn.onclick = () => openTemplateCreateModal({ sourceMode: 'manual' });
    const historyBtn = button('Depuis l’historique', 'small secondary', 'template-from-history-open');
    attachTooltip(historyBtn, 'templates.info');
    historyBtn.onclick = () => openTemplateCreateModal({ sourceMode: 'history' });
    headerActions.append(createBtn, historyBtn, createFeatureInfoButton('templates.info', 'Aide sur les gabarits'));

    headerRow.append(titleGroup, headerActions);
    cardBody.appendChild(headerRow);

    if (!templates.length) {
      cardBody.appendChild(
        node(
          'p',
          'muted templates-empty-note',
          'Créez une suite réutilisable (ex : Mosquée trajet → Mosquée prière → Doha) manuellement ou à partir d’une journée déjà enregistrée.'
        )
      );
      return c;
    }

    const list = node('div', 'templates-list');
    for (const tpl of templates) {
      const row = node('div', 'template-row');
      row.dataset.templateId = tpl.id;

      const summary = computeTemplateSummary(tpl, templates);
      const info = node('div', 'template-row-info');
      const topLine = node('div', 'template-row-title-line');
      topLine.appendChild(node('strong', 'template-row-name', tpl.name));
      const metaParts = [
        summary.hasNested
          ? `${summary.directStepCount} blocs (${summary.stepCount} étapes)`
          : `${summary.stepCount} étape${summary.stepCount > 1 ? 's' : ''}`,
      ];
      if (summary.totalMins > 0) metaParts.push(`~${formatDuration(summary.totalMins)}`);
      if (tpl.useCount > 0) metaParts.push(`${tpl.useCount}×`);
      topLine.appendChild(node('span', 'muted template-row-meta', metaParts.join(' · ')));

      const seqLine = node('div', 'template-sequence-preview');
      tpl.steps.forEach((step, idx) => {
        if (idx > 0) seqLine.appendChild(node('span', 'template-sequence-arrow', ' → '));
        const isNested = step.type === 'template' && step.templateId;
        const stepSpan = node(
          'span',
          `template-sequence-step-name ${isNested ? 'is-sub-template' : ''}`.trim(),
          `${idx + 1}. ${isNested ? `[Gabarit] ${step.activity}` : step.activity}`
        );
        if (step.targetMins) {
          stepSpan.textContent += ` (${step.targetMins}m)`;
        }
        seqLine.appendChild(stepSpan);
      });

      info.append(topLine, seqLine);

      const actions = node('div', 'template-row-actions');
      if (state.activeTimer) {
        const pauseLaunchBtn = button('⏸ Pause & lancer', 'small primary', 'template-pause-and-start');
        pauseLaunchBtn.title = `Mettre « ${state.activeTimer.activity} » en pause et lancer « ${tpl.name} »`;
        pauseLaunchBtn.onclick = () => handleStartTemplateRun(tpl.id, { pauseCurrent: true });
        actions.appendChild(pauseLaunchBtn);
      }

      const launchBtn = button('▶ Lancer', `small ${state.activeTimer ? 'secondary' : 'primary'}`, 'template-start');
      launchBtn.onclick = () => handleStartTemplateRun(tpl.id);

      const startPickerBtn = button('Étape…', 'small secondary', 'template-start-picker-open');
      startPickerBtn.title = 'Commencer à une étape prédéfinie';
      startPickerBtn.onclick = () => openTemplateStartModal(tpl.id);

      const logBtn = button('📝 Saisir', 'small secondary', 'template-log-manual');
      logBtn.title = 'Enregistrer toutes les étapes sans chrono';
      logBtn.onclick = () => openTemplateManualLogModal(tpl.id);

      const editBtn = button('Modifier', 'small secondary', 'template-edit');
      editBtn.onclick = () => openTemplateEditModal(tpl.id);

      const delBtn = button('×', 'small danger', 'template-delete');
      delBtn.setAttribute('aria-label', `Supprimer le gabarit ${tpl.name}`);
      delBtn.onclick = () => handleDeleteTemplate(tpl.id);

      actions.append(launchBtn, startPickerBtn, logBtn, editBtn, delBtn);
      row.append(info, actions);
      list.appendChild(row);
    }

    cardBody.appendChild(list);
    return c;
  }



  /**
   * Priorité UX 3, 4 & 5:
   * - Mémorisation automatique de la catégorie habituelle
   * - Réduction des champs et clics inutiles
   * - Saisie manuelle secondaire mais toujours disponible
   */
  function entryCard() {
    const isEditing = Boolean(state.editingEntryId);
    const old = state.entries.find(e => e.id === state.editingEntryId);
    const { card: c, body: cardBody } = createCollapsibleCard({
      key: 'entry-manual',
      title: isEditing ? 'Modifier une entrée' : 'Saisie manuelle',
      compactLabel: isEditing ? 'Modifier' : 'Saisie',
      iconSvg: CARD_ICONS.manual,
      badgeText: isEditing ? 'Édition' : '',
      className: 'entry-manual-card',
      behaviorTarget: 'entry-manual-toggle',
      forceOpen: isEditing || resolveActiveEntryCardKey() === 'entry-manual',
      onToggle: (open) => setEntryActiveCard(open ? 'entry-manual' : null),
    });

    if (!isEditing) {
      const manualStrip = node('div', 'feature-info-strip');
      manualStrip.append(
        node('p', 'muted entry-manual-subtitle', 'Enregistrez une session passée avec horaires, durée ou position.'),
        createFeatureInfoButton('manual.info', 'Aide sur la saisie manuelle')
      );
      cardBody.appendChild(manualStrip);
    }

    const form = node('form', 'entry-form');
    form.dataset.behaviorForm = 'entry-form';

    const activity = input('Activité', 'text', old?.activity || '', true, 'activity');
    const category = selectCategory(old?.categoryId);

    const associatedHint = node('div', 'entry-associated-content-hint');
    associatedHint.dataset.entryAssociatedContent = 'true';
    associatedHint.hidden = true;

    const newActivityNotice = node('div', 'entry-new-activity-row');
    newActivityNotice.dataset.entryNewActivity = 'true';
    newActivityNotice.hidden = true;

    const createMissingLabel = document.createElement('label');
    createMissingLabel.className = 'entry-create-activity-label';
    const createMissingCheckbox = document.createElement('input');
    createMissingCheckbox.type = 'checkbox';
    createMissingCheckbox.checked = true;
    createMissingCheckbox.dataset.behaviorField = 'create-missing-activity';
    const createMissingText = document.createElement('span');
    createMissingText.className = 'entry-create-activity-text';
    createMissingLabel.append(createMissingCheckbox, createMissingText);

    const createNowBtn = button('+ Créer', 'small secondary entry-create-activity-btn', 'entry-create-activity');
    createNowBtn.type = 'button';
    newActivityNotice.append(createMissingLabel, createNowBtn);

    const refreshAssociatedHint = () => {
      const actName = activity.input.value.trim();
      const catId = category.select.value || null;
      if (!actName) {
        associatedHint.hidden = true;
        associatedHint.textContent = '';
        return;
      }
      const savedContents = resolveActivityContentPair(actName, catId);
      const hints = [
        savedContents.content ? `Permanent : ${savedContents.content}` : null,
        savedContents.startContent ? `Début : ${savedContents.startContent}` : null,
        savedContents.endContent ? `Fin : ${savedContents.endContent}` : null,
      ].filter(Boolean);
      if (!hints.length) {
        associatedHint.hidden = true;
        associatedHint.textContent = '';
        return;
      }
      associatedHint.hidden = false;
      associatedHint.textContent = `Contenu déjà associé à cette activité — ${hints.join(' · ')}`;
    };

    const refreshNewActivityNotice = () => {
      const actName = activity.input.value.trim();
      const catId = category.select.value || null;
      if (isEditing || !actName) {
        newActivityNotice.hidden = true;
        return;
      }
      const existingSaved = findSavedActivityMatch(state.activities, { label: actName, categoryId: catId });
      if (existingSaved) {
        newActivityNotice.hidden = true;
        return;
      }
      createMissingText.textContent = `Nouvelle activité « ${actName} » — créer automatiquement`;
      newActivityNotice.hidden = false;
    };

    const refreshActivityHelpers = () => {
      refreshAssociatedHint();
      refreshNewActivityNotice();
      if (typeof applyCalculatedSchedule === 'function') {
        if (manualDurationMode === 'estimated') applyCalculatedSchedule();
        else syncDurationControlsUi();
      }
    };

    // Auto-memorization: when typing an activity, automatically discover and select the usual category!
    activity.input.addEventListener('input', () => {
      const val = activity.input.value.trim();
      if (val) {
        const usualCatId = getUsualCategoryForActivity(val, state.entries, state.activities);
        if (usualCatId && category.select.value !== usualCatId) {
          category.select.value = usualCatId;
          category.select.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }
      refreshActivityHelpers();
    });
    category.select.addEventListener('change', refreshActivityHelpers);

    attachActivitySuggestions(activity, category);

    // Manual fields (date, start, end)
    const manualFieldsWrap = node('div', 'manual-entry-fields');
    const { details: advancedOptionsDetails, body: advancedOptionsBody } = createCollapsibleSubpanel({
      key: 'entry-advanced-options',
      summaryText: 'Options avancées (ancrage, durée auto, GPS, parallèle)',
      className: 'entry-advanced-details',
      behaviorTarget: 'entry-advanced-toggle',
    });
    const chronologicalRefs = sortEntriesChronologically(state.entries, {
      descending: true,
      excludeId: old?.id || null,
      excludeAppUsage: true,
    });
    if (!isEditing && chronologicalRefs.length > 0) {
      const anchorRow = node('div', 'field manual-preceding-anchor-field');
      const anchorLabel = label('Insérer après une session précédente (ancrage de départ)');
      const anchorSelect = document.createElement('select');
      anchorSelect.className = 'manual-parallel-select';
      anchorSelect.dataset.behaviorTarget = 'manual-preceding-anchor';
      anchorSelect.dataset.categorySelector = 'false';
      const defaultOpt = document.createElement('option');
      defaultOpt.value = '';
      defaultOpt.textContent = '— Choisir une session précédente (optionnel) —';
      anchorSelect.appendChild(defaultOpt);
      for (const ref of chronologicalRefs.slice(0, 20)) {
        const entry = ref.entry;
        const b = ref.bounds;
        if (!b.valid) continue;
        const opt = document.createElement('option');
        opt.value = entry.id;
        opt.textContent = `${b.startDate} (${b.startTime}–${b.endTime}) · ${entry.activity}`;
        anchorSelect.appendChild(opt);
      }
      anchorSelect.onchange = () => {
        const selectedId = anchorSelect.value;
        if (!selectedId) return;
        const targetRef = chronologicalRefs.find(r => r.entry.id === selectedId);
        if (targetRef) {
          const anchored = applyEntryTimeAnchor({
            entry: targetRef.entry,
            anchorMode: 'end-as-start',
            currentDate: date.input.value,
            currentStart: start.input.value,
            currentEnd: end.input.value,
          });
          if (anchored) {
            date.input.value = anchored.date;
            date.input.dispatchEvent(new Event('input', { bubbles: true }));
            start.input.value = anchored.start;
            start.input.dispatchEvent(new Event('input', { bubbles: true }));
            if (anchored.end) {
              end.input.value = anchored.end;
              end.input.dispatchEvent(new Event('input', { bubbles: true }));
            }
            errorManager.notifySuccess(`Départ calé sur la fin de « ${targetRef.entry.activity} » (${anchored.start}).`);
          }
        }
      };
      anchorRow.append(anchorLabel, anchorSelect);
      advancedOptionsBody.appendChild(anchorRow);
    }
    const lastChrono = getChronologicalLastEntry(state.entries, {
      excludeId: old?.id || null,
      excludeAppUsage: true,
    });
    const autoChainEnabled = !isEditing && Boolean(state.uiState?.manualAutoChainLastEnd);
    const targetEditingId = old?.id || null;
    if (manualDurationEditingId !== targetEditingId) {
      manualDurationEditingId = targetEditingId;
      manualDurationMode = 'range';
      manualDurationMins = old?.mins && old.mins > 0 ? old.mins : 30;
      manualDurationAnchorSide = 'start';
    }
    if (manualMetaEditingId !== targetEditingId) {
      manualMetaEditingId = targetEditingId;
      manualEntryTags = normalizeEntryTagRefs(old?.tags || []);
      manualEntryMilestones = normalizeEntryMilestones(old?.milestones || []);
      manualEntryReferenceLinks = normalizeReferenceLinks(old?.referenceLinks || []);
      manualEntryIsReference = Boolean(old?.isReference);
      manualEntryReferencePhases = normalizeReferencePhases(old?.referencePhases || []);
    }

    let initialDate = old?.date || today();
    let initialStart = old?.start || defaultStartTime();
    let initialEnd = old?.end || nowTime();
    let initialAnchorHint = '';

    if (autoChainEnabled) {
      if (lastChrono) {
        const anchored = applyEntryTimeAnchor({
          entry: lastChrono.entry,
          anchorMode: 'end-as-start',
          currentDate: initialDate,
          currentStart: initialStart,
          currentEnd: initialEnd,
        });
        if (anchored) {
          initialDate = anchored.date;
          initialStart = anchored.start;
          initialEnd = anchored.end;
          initialAnchorHint = `Départ par défaut sur la fin de « ${lastChrono.entry.activity || 'Session'} » (${lastChrono.bounds.endTime}).`;
        }
      } else {
        initialAnchorHint = 'Aucune session enregistrée : départ par défaut conservé.';
      }
    }

    const initialBounds = resolveEntryTimeBounds({
      date: initialDate,
      start: initialStart,
      endDate: old?.endDate,
      end: initialEnd,
    });
    const initialEndDate = old?.endDate || (initialBounds.valid ? initialBounds.endDate : initialDate);
    let endDateEditedExplicitly = Boolean(old?.endDate && old.endDate !== old.date);

    const date = input('Date début', 'date', initialDate, true, 'date');
    const start = input('Début', 'time', initialStart, true, 'start');
    const endDate = input('Date fin', 'date', initialEndDate, false, 'end-date');
    const end = input('Fin', 'time', initialEnd, true, 'end');

    const row = node('div', 'row manual-schedule-grid');
    row.append(date.wrap, endDate.wrap, start.wrap, end.wrap);
    manualFieldsWrap.appendChild(row);

    // Duration & bidirectional calculation panel
    const durationPanel = node('div', 'manual-duration-panel');
    durationPanel.dataset.manualDurationPanel = 'true';

    const durationTabs = node('div', 'entry-mode-toggle manual-duration-tabs');
    const rangeModeBtn = document.createElement('button');
    rangeModeBtn.type = 'button';
    rangeModeBtn.className = 'mode-toggle-btn';
    rangeModeBtn.dataset.behaviorTarget = 'manual-duration-mode-range';
    rangeModeBtn.textContent = 'Horaires libres';

    const manualDurModeBtn = document.createElement('button');
    manualDurModeBtn.type = 'button';
    manualDurModeBtn.className = 'mode-toggle-btn';
    manualDurModeBtn.dataset.behaviorTarget = 'manual-duration-mode-manual';
    manualDurModeBtn.textContent = 'Durée manuelle';

    const estimatedDurModeBtn = document.createElement('button');
    estimatedDurModeBtn.type = 'button';
    estimatedDurModeBtn.className = 'mode-toggle-btn';
    estimatedDurModeBtn.dataset.behaviorTarget = 'manual-duration-mode-estimated';
    estimatedDurModeBtn.textContent = 'Durée estimée';

    durationTabs.append(rangeModeBtn, manualDurModeBtn, estimatedDurModeBtn);

    const manualInputRow = node('div', 'manual-duration-input-row');
    const durationMinsField = document.createElement('input');
    durationMinsField.type = 'number';
    durationMinsField.min = '1';
    durationMinsField.max = '10080';
    durationMinsField.step = '1';
    durationMinsField.className = 'manual-duration-mins-input';
    durationMinsField.value = String(manualDurationMins);
    durationMinsField.dataset.behaviorField = 'manual-duration-mins';
    durationMinsField.setAttribute('aria-label', 'Durée manuelle en minutes');

    const durationUnitLabel = node('span', 'muted manual-duration-unit', 'min');
    const durationFormattedPreview = node('span', 'manual-duration-preview', '');

    const presetsWrap = node('div', 'manual-duration-presets');
    for (const presetMins of [15, 30, 45, 60, 90, 120]) {
      const pBtn = button(
        presetMins >= 60 ? (presetMins % 60 === 0 ? `${presetMins / 60}h` : `${Math.floor(presetMins / 60)}h${presetMins % 60}`) : `${presetMins}m`,
        'small secondary manual-duration-preset-btn',
        'manual-duration-preset'
      );
      pBtn.type = 'button';
      pBtn.dataset.presetMins = String(presetMins);
      pBtn.onclick = () => {
        manualDurationMins = presetMins;
        durationMinsField.value = String(presetMins);
        applyCalculatedSchedule();
      };
      presetsWrap.appendChild(pBtn);
    }
    manualInputRow.append(durationMinsField, durationUnitLabel, durationFormattedPreview, presetsWrap);

    const directionRow = node('div', 'manual-duration-direction-row');
    directionRow.appendChild(node('span', 'muted manual-duration-direction-label', 'Calcul :'));
    const directionTabs = node('div', 'entry-mode-toggle manual-duration-direction-tabs');

    const calcEndBtn = document.createElement('button');
    calcEndBtn.type = 'button';
    calcEndBtn.className = 'mode-toggle-btn';
    calcEndBtn.dataset.behaviorTarget = 'manual-calc-end';
    calcEndBtn.textContent = 'Début renseigné → Fin';

    const calcStartBtn = document.createElement('button');
    calcStartBtn.type = 'button';
    calcStartBtn.className = 'mode-toggle-btn';
    calcStartBtn.dataset.behaviorTarget = 'manual-calc-start';
    calcStartBtn.textContent = 'Fin renseignée → Début';

    directionTabs.append(calcEndBtn, calcStartBtn);
    directionRow.appendChild(directionTabs);

    const durationSummaryRow = node('div', 'manual-duration-summary-row');
    const durationSummaryText = node('span', 'entry-meta manual-duration-summary', '');
    durationSummaryText.dataset.manualDurationSummary = 'true';
    const quickUseEstimateBtn = button('', 'small secondary manual-use-estimate-btn', 'manual-use-estimate');
    quickUseEstimateBtn.type = 'button';
    durationSummaryRow.append(durationSummaryText, quickUseEstimateBtn);

    durationPanel.append(durationTabs, manualInputRow, directionRow, durationSummaryRow);
    advancedOptionsBody.appendChild(durationPanel);

    const getCurrentEstimate = () => estimateActivityDuration({
      entries: state.entries,
      activities: state.activities,
      activityName: activity.input.value,
      categoryId: category.select.value || null,
      excludeId: old?.id || null,
    });

    const getActiveDurationMins = (estimate) => {
      if (manualDurationMode === 'manual') {
        const parsed = Math.round(Number(durationMinsField.value));
        return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
      }
      if (manualDurationMode === 'estimated') {
        return estimate?.estimatedMins || null;
      }
      return null;
    };

    const syncDurationControlsUi = () => {
      const estimate = getCurrentEstimate();
      const activeMins = getActiveDurationMins(estimate);

      rangeModeBtn.classList.toggle('active', manualDurationMode === 'range');
      manualDurModeBtn.classList.toggle('active', manualDurationMode === 'manual');
      estimatedDurModeBtn.classList.toggle('active', manualDurationMode === 'estimated');

      manualInputRow.hidden = manualDurationMode !== 'manual';
      directionRow.hidden = manualDurationMode === 'range';

      calcEndBtn.classList.toggle('active', manualDurationAnchorSide === 'start');
      calcStartBtn.classList.toggle('active', manualDurationAnchorSide === 'end');

      const hasStartFields = Boolean(date.input.value && start.input.value);
      const hasEndFields = Boolean((endDate.input.value || date.input.value) && end.input.value);

      if (manualDurationMode === 'range') {
        date.input.required = true;
        start.input.required = true;
        end.input.required = true;
      } else {
        date.input.required = manualDurationAnchorSide === 'start' || !hasEndFields;
        start.input.required = manualDurationAnchorSide === 'start' || !hasEndFields;
        end.input.required = manualDurationAnchorSide === 'end' || !hasStartFields;
      }

      date.input.classList.toggle('is-computed-field', manualDurationMode !== 'range' && manualDurationAnchorSide === 'end');
      start.input.classList.toggle('is-computed-field', manualDurationMode !== 'range' && manualDurationAnchorSide === 'end');
      endDate.input.classList.toggle('is-computed-field', manualDurationMode !== 'range' && manualDurationAnchorSide === 'start');
      end.input.classList.toggle('is-computed-field', manualDurationMode !== 'range' && manualDurationAnchorSide === 'start');

      if (manualDurationMode === 'manual') {
        durationFormattedPreview.textContent = activeMins ? `= ${formatDuration(activeMins)}` : '';
      }

      const bounds = resolveEntryTimeBounds({
        date: date.input.value,
        start: start.input.value,
        endDate: endDate.input.value || date.input.value,
        end: end.input.value,
      });

      quickUseEstimateBtn.hidden = !(manualDurationMode === 'range' && estimate.estimatedMins > 0);
      if (!quickUseEstimateBtn.hidden) {
        quickUseEstimateBtn.textContent = `Utiliser l’estimation (~${formatDuration(estimate.estimatedMins)})`;
      }

      if (manualDurationMode === 'estimated') {
        if (estimate.estimatedMins > 0) {
          const sourceDesc = estimate.source === 'activity'
            ? `basée sur ${estimate.sampleCount} session${estimate.sampleCount > 1 ? 's' : ''} précédente${estimate.sampleCount > 1 ? 's' : ''}`
            : estimate.source === 'activity-default'
              ? 'durée cible enregistrée'
              : `moyenne de la catégorie (${estimate.sampleCount} session${estimate.sampleCount > 1 ? 's' : ''})`;
          const dirNote = manualDurationAnchorSide === 'end'
            ? `Début calculé : ${date.input.value} ${start.input.value}`
            : `Fin calculée : ${endDate.input.value} ${end.input.value}`;
          durationSummaryText.textContent = `Durée estimée : ${formatDuration(estimate.estimatedMins)} (${sourceDesc}) · ${dirNote}`;
        } else {
          durationSummaryText.textContent = 'Aucune session précédente pour estimer cette activité.';
        }
      } else if (manualDurationMode === 'manual') {
        if (activeMins) {
          const dirNote = manualDurationAnchorSide === 'end'
            ? `Début calculé : ${date.input.value} ${start.input.value}`
            : `Fin calculée : ${endDate.input.value} ${end.input.value}`;
          durationSummaryText.textContent = `Durée manuelle : ${formatDuration(activeMins)} · ${dirNote}`;
        } else {
          durationSummaryText.textContent = 'Saisissez une durée en minutes supérieure à 0.';
        }
      } else {
        durationSummaryText.textContent = bounds.valid
          ? `Durée actuelle : ${formatDuration(bounds.totalMins)}${bounds.endDate !== bounds.startDate ? ` (jusqu’au ${bounds.endDate})` : ''}`
          : 'Renseignez les horaires ou choisissez une durée manuelle / estimée.';
      }
    };

    const applyCalculatedSchedule = (preferredSide = null) => {
      const estimate = getCurrentEstimate();
      const activeMins = getActiveDurationMins(estimate);
      if (preferredSide === 'start' || preferredSide === 'end') {
        manualDurationAnchorSide = preferredSide;
      }

      if (manualDurationMode !== 'range' && activeMins) {
        const hasStart = Boolean(date.input.value && start.input.value);
        const hasEnd = Boolean((endDate.input.value || date.input.value) && end.input.value);
        let side = manualDurationAnchorSide;
        if (side === 'start' && !hasStart && hasEnd) side = 'end';
        else if (side === 'end' && !hasEnd && hasStart) side = 'start';
        manualDurationAnchorSide = side;

        const computed = computeEntryScheduleFromDuration({
          date: date.input.value,
          start: start.input.value,
          endDate: endDate.input.value,
          end: end.input.value,
          durationMins: activeMins,
          anchorSide: side,
        });
        if (computed) {
          date.input.value = computed.date;
          start.input.value = computed.start;
          endDate.input.value = computed.endDate;
          end.input.value = computed.end;
          endDateEditedExplicitly = computed.endDate !== computed.date;
        }
      }

      syncDurationControlsUi();
    };

    rangeModeBtn.onclick = () => {
      manualDurationMode = 'range';
      syncDurationControlsUi();
    };
    manualDurModeBtn.onclick = () => {
      if (manualDurationMode === 'range') {
        const currentBounds = resolveEntryTimeBounds({
          date: date.input.value,
          start: start.input.value,
          endDate: endDate.input.value || date.input.value,
          end: end.input.value,
        });
        if (currentBounds.valid && currentBounds.totalMins > 0) {
          manualDurationMins = currentBounds.totalMins;
          durationMinsField.value = String(manualDurationMins);
        }
      }
      manualDurationMode = 'manual';
      applyCalculatedSchedule();
    };
    estimatedDurModeBtn.onclick = () => {
      manualDurationMode = 'estimated';
      applyCalculatedSchedule();
    };
    quickUseEstimateBtn.onclick = () => {
      manualDurationMode = 'estimated';
      applyCalculatedSchedule();
    };
    calcEndBtn.onclick = () => {
      applyCalculatedSchedule('start');
    };
    calcStartBtn.onclick = () => {
      applyCalculatedSchedule('end');
    };
    durationMinsField.addEventListener('input', () => {
      const val = Math.round(Number(durationMinsField.value));
      if (Number.isFinite(val) && val > 0) {
        manualDurationMins = val;
        applyCalculatedSchedule();
      } else {
        syncDurationControlsUi();
      }
    });

    const onStartSideEdited = () => {
      if (manualDurationMode !== 'range') {
        if (date.input.value && start.input.value) {
          applyCalculatedSchedule('start');
        } else if ((endDate.input.value || date.input.value) && end.input.value) {
          applyCalculatedSchedule('end');
        } else {
          syncDurationControlsUi();
        }
        return;
      }
      if (!endDateEditedExplicitly && date.input.value) {
        const inferred = resolveEntryTimeBounds({
          date: date.input.value,
          start: start.input.value,
          end: end.input.value,
        });
        endDate.input.value = inferred.valid ? inferred.endDate : date.input.value;
      }
      syncDurationControlsUi();
    };

    const onEndSideEdited = (isExplicitDate = false) => {
      if (isExplicitDate) {
        endDateEditedExplicitly = Boolean(endDate.input.value && endDate.input.value !== date.input.value);
      }
      if (manualDurationMode !== 'range') {
        if ((endDate.input.value || date.input.value) && end.input.value) {
          applyCalculatedSchedule('end');
        } else if (date.input.value && start.input.value) {
          applyCalculatedSchedule('start');
        } else {
          syncDurationControlsUi();
        }
        return;
      }
      syncDurationControlsUi();
    };

    date.input.addEventListener('input', onStartSideEdited);
    start.input.addEventListener('input', onStartSideEdited);
    endDate.input.addEventListener('input', () => onEndSideEdited(true));
    end.input.addEventListener('input', () => onEndSideEdited(false));

    syncDurationControlsUi();

    const anchorHintEl = node('div', 'entry-meta manual-anchor-hint', initialAnchorHint);
    anchorHintEl.dataset.manualAnchorHint = 'true';
    anchorHintEl.hidden = !initialAnchorHint;

    let syncAnchorSelectToLast = null;

    if (!isEditing) {
      const chainRow = document.createElement('label');
      chainRow.className = 'entry-remember-content-label manual-chain-checkbox-row';
      const chainCheckbox = document.createElement('input');
      chainCheckbox.type = 'checkbox';
      chainCheckbox.checked = autoChainEnabled;
      chainCheckbox.dataset.behaviorField = 'manual-chain-last-end';
      chainRow.append(
        chainCheckbox,
        document.createTextNode('Par défaut, partir de la fin de la dernière session chronologique')
      );
      chainCheckbox.onchange = () => {
        const enabled = Boolean(chainCheckbox.checked);
        updateUiState({ manualAutoChainLastEnd: enabled });
        if (enabled) {
          if (lastChrono) {
            const anchored = applyEntryTimeAnchor({
              entry: lastChrono.entry,
              anchorMode: 'end-as-start',
              currentDate: date.input.value,
              currentStart: start.input.value,
              currentEnd: end.input.value,
            });
            if (anchored) {
              date.input.value = anchored.date;
              start.input.value = anchored.start;
              endDate.input.value = anchored.date;
              end.input.value = anchored.end;
              endDateEditedExplicitly = false;
              if (manualDurationMode !== 'range') {
                applyCalculatedSchedule('start');
              } else {
                syncDurationControlsUi();
              }
            }
            syncAnchorSelectToLast?.();
            anchorHintEl.textContent = `Départ par défaut sur la fin de « ${lastChrono.entry.activity || 'Session'} » (${lastChrono.bounds.endTime}).`;
            anchorHintEl.hidden = false;
          } else {
            anchorHintEl.textContent = 'Aucune session enregistrée : départ par défaut conservé.';
            anchorHintEl.hidden = false;
          }
        } else {
          anchorHintEl.textContent = '';
          anchorHintEl.hidden = true;
        }
      };
      manualFieldsWrap.appendChild(anchorHintEl);
      advancedOptionsBody.appendChild(chainRow);
    } else {
      manualFieldsWrap.appendChild(anchorHintEl);
    }

    if (chronologicalRefs.length > 0) {
      const anchorBlock = node('div', 'manual-anchor-block');
      const anchorLabel = document.createElement('label');
      anchorLabel.className = 'manual-anchor-label';
      anchorLabel.textContent = 'Reprendre l’horaire d’une session enregistrée';

      const anchorSelect = document.createElement('select');
      anchorSelect.className = 'manual-anchor-select';
      anchorSelect.dataset.behaviorField = 'manual-anchor-entry';
      const todayIso = today();
      for (const ref of chronologicalRefs) {
        const opt = document.createElement('option');
        opt.value = ref.entry.id;
        const dateTag = ref.bounds.startDate === todayIso
          ? 'Aujourd’hui'
          : ref.bounds.startDate.split('-').reverse().slice(0, 2).join('/');
        opt.textContent = `${dateTag} · ${ref.bounds.startTime}–${ref.bounds.endTime} · ${ref.entry.activity || 'Session'}`;
        anchorSelect.appendChild(opt);
      }

      const anchorActions = node('div', 'manual-anchor-actions');
      const endAsStartBtn = button('', 'small secondary manual-anchor-btn', 'manual-anchor-end-as-start');
      endAsStartBtn.type = 'button';
      endAsStartBtn.title = 'Utiliser l’heure de fin de la session choisie comme heure de départ';

      const startAsEndBtn = button('', 'small secondary manual-anchor-btn', 'manual-anchor-start-as-end');
      startAsEndBtn.type = 'button';
      startAsEndBtn.title = 'Utiliser l’heure de départ de la session choisie comme heure de fin';

      const getSelectedRef = () => (
        chronologicalRefs.find(ref => ref.entry.id === anchorSelect.value) || chronologicalRefs[0]
      );

      const syncAnchorButtons = () => {
        const selected = getSelectedRef();
        if (!selected) return;
        endAsStartBtn.textContent = `Fin (${selected.bounds.endTime}) → Début`;
        startAsEndBtn.textContent = `Début (${selected.bounds.startTime}) → Fin`;
      };

      syncAnchorSelectToLast = () => {
        if (lastChrono) {
          anchorSelect.value = lastChrono.entry.id;
          syncAnchorButtons();
        }
      };

      anchorSelect.onchange = () => {
        syncAnchorButtons();
      };

      endAsStartBtn.onclick = () => {
        const selected = getSelectedRef();
        if (!selected) return;
        const anchored = applyEntryTimeAnchor({
          entry: selected.entry,
          anchorMode: 'end-as-start',
          currentDate: date.input.value,
          currentStart: start.input.value,
          currentEnd: end.input.value,
        });
        if (!anchored) return;
        date.input.value = anchored.date;
        start.input.value = anchored.start;
        endDate.input.value = anchored.date;
        end.input.value = anchored.end;
        endDateEditedExplicitly = false;
        if (manualDurationMode !== 'range') {
          applyCalculatedSchedule('start');
        } else {
          syncDurationControlsUi();
        }
        anchorHintEl.textContent = `Début aligné sur la fin de « ${selected.entry.activity || 'Session'} » (${selected.bounds.endTime}).`;
        anchorHintEl.hidden = false;
      };

      startAsEndBtn.onclick = () => {
        const selected = getSelectedRef();
        if (!selected) return;
        const anchored = applyEntryTimeAnchor({
          entry: selected.entry,
          anchorMode: 'start-as-end',
          currentDate: date.input.value,
          currentStart: start.input.value,
          currentEnd: end.input.value,
        });
        if (!anchored) return;
        date.input.value = anchored.date;
        start.input.value = anchored.start;
        endDate.input.value = anchored.date;
        end.input.value = anchored.end;
        endDateEditedExplicitly = false;
        if (manualDurationMode !== 'range') {
          applyCalculatedSchedule('end');
        } else {
          syncDurationControlsUi();
        }
        anchorHintEl.textContent = `Fin alignée sur le début de « ${selected.entry.activity || 'Session'} » (${selected.bounds.startTime}).`;
        anchorHintEl.hidden = false;
      };

      syncAnchorButtons();
      anchorActions.append(endAsStartBtn, startAsEndBtn);
      anchorBlock.append(anchorLabel, anchorSelect, anchorActions);
      advancedOptionsBody.appendChild(anchorBlock);
    }

    if (manualLocationEditingId !== targetEditingId) {
      manualLocationEditingId = targetEditingId;
      manualStartLocationOverride = undefined;
      manualEndLocationOverride = undefined;
      manualLocationsOverride = undefined;
    }
    const oldGeo = resolveEntryGeoLocations(old);
    const activeManualStartLoc = manualStartLocationOverride !== undefined
      ? manualStartLocationOverride
      : oldGeo.startLocation;
    const activeManualEndLoc = manualEndLocationOverride !== undefined
      ? manualEndLocationOverride
      : oldGeo.endLocation;
    const activeManualLocations = manualLocationsOverride !== undefined
      ? manualLocationsOverride
      : (Array.isArray(oldGeo.locations) && oldGeo.locations.length > 0 ? [...oldGeo.locations] : [activeManualStartLoc, activeManualEndLoc].filter(Boolean));

    const buildManualGeoControl = ({
      labelPrefix,
      loc,
      captureTarget,
      clearTarget,
      onCaptured,
      onCleared,
    }) => {
      const geoRow = node('div', 'manual-geo-row');
      geoRow.appendChild(
        node(
          'span',
          'manual-geo-label',
          loc ? `📍 ${labelPrefix} : ${formatCoordinates(loc, 4)}` : `📍 ${labelPrefix} : aucune`
        )
      );

      const btnGroup = node('div', 'manual-geo-btn-group');
      const captureBtn = button(
        loc ? 'Actualiser' : 'GPS',
        'small secondary',
        captureTarget
      );
      captureBtn.onclick = async () => {
        const res = await captureCurrentLocation({ geolocation });
        if (res.ok && res.location) {
          onCaptured(res.location);
          errorManager.notifySuccess(`${labelPrefix} enregistrée.`);
          rerender();
        } else {
          notifyGeoUnavailable(res.reason, labelPrefix.toLowerCase());
        }
      };

      const mapPickBtn = button('🗺️ Carte', 'small secondary', `${captureTarget}-map`);
      mapPickBtn.title = 'Choisir sur la carte manuellement';
      mapPickBtn.onclick = () => {
        state.modal = {
          type: 'geo-picker',
          labelPrefix,
          location: loc,
          onConfirm: (chosenLoc) => {
            onCaptured(chosenLoc);
            state.modal = null;
            errorManager.notifySuccess(`${labelPrefix} mise à jour depuis la carte.`);
            rerender();
          },
        };
        rerender();
      };

      btnGroup.append(captureBtn, mapPickBtn);

      if (loc) {
        const clearBtn = button('×', 'small danger', clearTarget);
        clearBtn.title = 'Retirer la position';
        clearBtn.onclick = () => {
          onCleared();
          rerender();
        };
        btnGroup.appendChild(clearBtn);
      }

      geoRow.append(btnGroup);
      return geoRow;
    };

    advancedOptionsBody.appendChild(
      buildManualGeoControl({
        labelPrefix: 'Position départ',
        loc: activeManualStartLoc,
        captureTarget: 'entry-geo-capture',
        clearTarget: 'entry-geo-clear',
        onCaptured: (loc) => { manualStartLocationOverride = loc; },
        onCleared: () => { manualStartLocationOverride = null; },
      })
    );
    advancedOptionsBody.appendChild(
      buildManualGeoControl({
        labelPrefix: 'Position arrêt',
        loc: activeManualEndLoc,
        captureTarget: 'entry-geo-end-capture',
        clearTarget: 'entry-geo-end-clear',
        onCaptured: (loc) => { manualEndLocationOverride = loc; },
        onCleared: () => { manualEndLocationOverride = null; },
      })
    );

    // Multiple GPS positions / waypoints control
    const waypointsBlock = node('div', 'manual-waypoints-block');
    waypointsBlock.appendChild(node('h4', 'manual-waypoints-title', `📍 Positions GPS multiples (${activeManualLocations.length})`));
    
    const waypointsList = node('div', 'manual-waypoints-list');
    activeManualLocations.forEach((pt, idx) => {
      const ptRow = node('div', 'manual-waypoint-row');
      ptRow.appendChild(node('span', 'manual-waypoint-label', `Pt ${idx + 1}: ${formatCoordinates(pt, 4)}`));
      const delBtn = button('×', 'small danger', `waypoint-del-${idx}`);
      delBtn.title = 'Supprimer ce point';
      delBtn.onclick = () => {
        const next = [...activeManualLocations];
        next.splice(idx, 1);
        manualLocationsOverride = next;
        rerender();
      };
      ptRow.appendChild(delBtn);
      waypointsList.appendChild(ptRow);
    });
    waypointsBlock.appendChild(waypointsList);

    const wpBtnGroup = node('div', 'manual-geo-btn-group');
    const addWpGpsBtn = button('+ GPS Point', 'small secondary', 'entry-wp-capture');
    addWpGpsBtn.onclick = async () => {
      const res = await captureCurrentLocation({ geolocation });
      if (res.ok && res.location) {
        manualLocationsOverride = [...activeManualLocations, res.location];
        errorManager.notifySuccess('Point GPS ajouté.');
        rerender();
      } else {
        notifyGeoUnavailable(res.reason, 'point gps');
      }
    };
    const addWpMapBtn = button('+ Carte Point', 'small secondary', 'entry-wp-map');
    addWpMapBtn.onclick = () => {
      state.modal = {
        type: 'geo-picker',
        labelPrefix: 'Nouveau point GPS',
        location: null,
        onConfirm: (chosenLoc) => {
          manualLocationsOverride = [...activeManualLocations, chosenLoc];
          state.modal = null;
          errorManager.notifySuccess('Point GPS ajouté depuis la carte.');
          rerender();
        },
      };
      rerender();
    };
    wpBtnGroup.append(addWpGpsBtn, addWpMapBtn);
    waypointsBlock.appendChild(wpBtnGroup);
    advancedOptionsBody.appendChild(waypointsBlock);

    // Parallel / Async toggle & parallelized activity selector
    const parallelBlock = node('div', 'manual-parallel-block');
    parallelBlock.dataset.manualParallelBlock = 'true';

    const parallelToggleLabel = document.createElement('label');
    parallelToggleLabel.className = 'entry-remember-content-label manual-parallel-toggle-row';
    const isParallelCheckbox = document.createElement('input');
    isParallelCheckbox.type = 'checkbox';
    isParallelCheckbox.checked = Boolean(old?.isAsync);
    isParallelCheckbox.dataset.behaviorField = 'entry-is-async';
    parallelToggleLabel.append(
      isParallelCheckbox,
      document.createTextNode('Activité en parallèle (réalisée en même temps qu’une autre)')
    );

    const parallelDetails = node('div', 'manual-parallel-details');
    parallelDetails.dataset.manualParallelDetails = 'true';
    parallelDetails.hidden = !isParallelCheckbox.checked;

    const parallelFieldWrap = node('div', 'field manual-parallel-field');
    const parallelSelectLabel = label('Activité parallélisée');
    const parallelSelect = document.createElement('select');
    parallelSelect.className = 'manual-parallel-select';
    parallelSelect.dataset.behaviorField = 'entry-parallel-with';
    parallelSelect.dataset.categorySelector = 'false';
    parallelSelect.setAttribute('aria-label', 'Activité parallélisée');
    parallelFieldWrap.append(parallelSelectLabel, parallelSelect);

    const parallelCustomWrap = node('div', 'field manual-parallel-custom-wrap');
    const parallelCustomInput = document.createElement('input');
    parallelCustomInput.type = 'text';
    parallelCustomInput.className = 'manual-parallel-custom-input';
    parallelCustomInput.placeholder = 'Nom de l’activité parallélisée…';
    parallelCustomInput.dataset.behaviorField = 'entry-parallel-custom';
    parallelCustomInput.setAttribute('aria-label', 'Nom de l’activité parallélisée');
    parallelCustomWrap.appendChild(parallelCustomInput);
    parallelCustomWrap.hidden = true;

    const parallelHintEl = node('div', 'entry-meta manual-parallel-hint', '');
    parallelHintEl.dataset.manualParallelHint = 'true';
    parallelHintEl.hidden = true;

    parallelDetails.append(parallelFieldWrap, parallelCustomWrap, parallelHintEl);
    parallelBlock.append(parallelToggleLabel, parallelDetails);
    advancedOptionsBody.appendChild(parallelBlock);
    manualFieldsWrap.appendChild(advancedOptionsDetails);

    let parallelInitializedFromOld = false;
    const syncParallelSelectionUi = () => {
      const val = parallelSelect.value;
      const isCustom = val === '__custom__';
      parallelCustomWrap.hidden = !isCustom;
      if (isCustom) {
        parallelHintEl.textContent = parallelCustomInput.value.trim()
          ? `En parallèle avec « ${parallelCustomInput.value.trim()} »`
          : 'Saisissez le nom de l’activité réalisée en parallèle.';
        parallelHintEl.hidden = false;
      } else if (val.startsWith('entry:')) {
        const chosenOpt = parallelSelect.selectedOptions?.[0];
        const chosenRange = chosenOpt?.dataset?.parallelRange || '';
        const chosenLabel = chosenOpt?.dataset?.parallelLabel || '';
        parallelHintEl.textContent = chosenRange
          ? `Chevauchement détecté (${chosenRange}) avec « ${chosenLabel} ».`
          : `Associée à la session « ${chosenLabel} ».`;
        parallelHintEl.hidden = false;
      } else if (val) {
        const chosenOpt = parallelSelect.selectedOptions?.[0];
        const chosenLabel = chosenOpt?.dataset?.parallelLabel || '';
        parallelHintEl.textContent = `Activité parallélisée sélectionnée : « ${chosenLabel} ».`;
        parallelHintEl.hidden = false;
      } else {
        parallelHintEl.textContent = '';
        parallelHintEl.hidden = true;
      }
    };

    const rebuildParallelCandidates = (preserveCurrent = true) => {
      const prevSelectVal = parallelInitializedFromOld && preserveCurrent ? parallelSelect.value : null;
      const prevCustomVal = parallelInitializedFromOld && preserveCurrent ? parallelCustomInput.value : '';

      const { overlappingSessions, runningTimers, knownActivities } = collectParallelActivityCandidates({
        entries: state.entries,
        activities: state.activities,
        activeTimer: state.activeTimer,
        pausedTimers: state.pausedTimers,
        activeAsyncTimers: state.activeAsyncTimers,
        date: date.input.value,
        start: start.input.value,
        endDate: endDate.input.value || date.input.value,
        end: end.input.value,
        excludeEntryId: old?.id || null,
      });

      parallelSelect.replaceChildren();
      const emptyOpt = document.createElement('option');
      emptyOpt.value = '';
      emptyOpt.textContent = '— Choisir une activité parallélisée (optionnel) —';
      parallelSelect.appendChild(emptyOpt);

      if (overlappingSessions.length > 0) {
        const grp = document.createElement('optgroup');
        grp.label = 'Sessions simultanées sur ce créneau';
        for (const s of overlappingSessions) {
          const opt = document.createElement('option');
          opt.value = `entry:${s.entryId}`;
          opt.dataset.parallelLabel = s.label;
          opt.dataset.parallelEntryId = s.entryId;
          opt.dataset.parallelRange = `${s.start}–${s.end}`;
          opt.textContent = `${s.start}–${s.end} · ${s.label} (${formatDuration(s.overlapMins)} en commun)`;
          grp.appendChild(opt);
        }
        parallelSelect.appendChild(grp);
      }

      if (runningTimers.length > 0) {
        const grp = document.createElement('optgroup');
        grp.label = 'Chronos en cours / en pause';
        for (const t of runningTimers) {
          const opt = document.createElement('option');
          opt.value = `timer:${t.label}`;
          opt.dataset.parallelLabel = t.label;
          const kindLabel = t.kind === 'paused' ? 'en pause' : (t.kind === 'async' ? 'en parallèle' : 'actif');
          opt.textContent = `${t.label} (${kindLabel})`;
          grp.appendChild(opt);
        }
        parallelSelect.appendChild(grp);
      }

      if (knownActivities.length > 0) {
        const grp = document.createElement('optgroup');
        grp.label = 'Toutes les activités';
        for (const ka of knownActivities) {
          const opt = document.createElement('option');
          opt.value = `activity:${ka.label}`;
          opt.dataset.parallelLabel = ka.label;
          opt.textContent = ka.label;
          grp.appendChild(opt);
        }
        parallelSelect.appendChild(grp);
      }

      const customOpt = document.createElement('option');
      customOpt.value = '__custom__';
      customOpt.textContent = 'Autre activité (saisie libre)…';
      parallelSelect.appendChild(customOpt);

      if (!parallelInitializedFromOld) {
        parallelInitializedFromOld = true;
        if (old?.parallelEntryId && [...parallelSelect.options].some(o => o.value === `entry:${old.parallelEntryId}`)) {
          parallelSelect.value = `entry:${old.parallelEntryId}`;
        } else if (old?.parallelWith) {
          const matchedOpt = [...parallelSelect.options].find(
            o => o.dataset?.parallelLabel && normalizeSearchText(o.dataset.parallelLabel) === normalizeSearchText(old.parallelWith)
          );
          if (matchedOpt) {
            parallelSelect.value = matchedOpt.value;
          } else {
            parallelSelect.value = '__custom__';
            parallelCustomInput.value = old.parallelWith;
          }
        } else {
          parallelSelect.value = '';
        }
      } else if (prevSelectVal !== null) {
        if ([...parallelSelect.options].some(o => o.value === prevSelectVal)) {
          parallelSelect.value = prevSelectVal;
        } else {
          parallelSelect.value = '';
        }
        if (prevSelectVal === '__custom__') {
          parallelCustomInput.value = prevCustomVal;
        }
      }

      syncParallelSelectionUi();
    };

    rebuildParallelCandidates(false);

    isParallelCheckbox.onchange = () => {
      parallelDetails.hidden = !isParallelCheckbox.checked;
      if (isParallelCheckbox.checked) {
        rebuildParallelCandidates(true);
      }
    };
    parallelSelect.onchange = () => {
      syncParallelSelectionUi();
      if (parallelSelect.value === '__custom__') {
        parallelCustomInput.focus();
      }
    };
    parallelCustomInput.addEventListener('input', syncParallelSelectionUi);

    const refreshParallelScheduleCandidates = () => {
      rebuildParallelCandidates(true);
    };
    date.input.addEventListener('input', refreshParallelScheduleCandidates);
    start.input.addEventListener('input', refreshParallelScheduleCandidates);
    endDate.input.addEventListener('input', refreshParallelScheduleCandidates);
    end.input.addEventListener('input', refreshParallelScheduleCandidates);
    activity.input.addEventListener('input', refreshParallelScheduleCandidates);

    // Optional per-session Start & End Content (permanent content is managed on the Activities page)
    const contentDetails = document.createElement('details');
    contentDetails.className = 'entry-content-details';
    contentDetails.open = expandedPanels.has('entry-content-details');
    contentDetails.ontoggle = () => {
      if (contentDetails.open) expandedPanels.add('entry-content-details');
      else expandedPanels.delete('entry-content-details');
    };
    const contentSummary = document.createElement('summary');
    contentSummary.className = 'entry-content-summary';
    contentSummary.textContent = 'Contenu début / fin de session (optionnel)';
    const startContentField = textareaInput(
      'Contenu au début de la session',
      old?.startContent || '',
      'start-content',
      'Ex : Doua à dire au début, intention, préparation…'
    );
    const endContentField = textareaInput(
      'Contenu à la fin de la session',
      old?.endContent || '',
      'end-content',
      'Ex : Doua à dire à la fin, bilan, note…'
    );

    contentDetails.append(
      contentSummary,
      startContentField.wrap,
      endContentField.wrap
    );

    form.append(activity.wrap, category.wrap, newActivityNotice, associatedHint, contentDetails, manualFieldsWrap);
    if (Array.isArray(old?.navigationContext) && old.navigationContext.length > 0) {
      const navDetails = document.createElement('details');
      navDetails.className = 'entry-content-details entry-nav-context-details';
      const navSummary = document.createElement('summary');
      navSummary.className = 'entry-content-summary';
      navSummary.textContent = `Contexte de navigation associé (${old.navigationContext.length})`;
      navDetails.appendChild(navSummary);
      const navList = node('ul', 'entry-nav-context-list');
      for (const ctxItem of old.navigationContext.slice(0, 12)) {
        const li = document.createElement('li');
        const safeUrl = sanitizeContextUrl(ctxItem?.url);
        const labelText = ctxItem?.title || ctxItem?.domain || extractNavigationDomain(safeUrl) || safeUrl || ctxItem?.note || 'Visite';
        if (safeUrl) {
          const anchor = document.createElement('a');
          anchor.href = safeUrl;
          anchor.target = '_blank';
          anchor.rel = 'noopener noreferrer';
          anchor.textContent = labelText;
          li.appendChild(anchor);
          const domain = ctxItem?.domain || extractNavigationDomain(safeUrl);
          if (domain && domain !== labelText) {
            li.appendChild(document.createTextNode(` (${domain})`));
          }
        } else {
          li.textContent = labelText;
        }
        navList.appendChild(li);
      }
      navDetails.appendChild(navList);
      form.appendChild(navDetails);
    }
    refreshActivityHelpers();

    createNowBtn.onclick = async () => {
      const actName = activity.input.value.trim();
      if (!actName) {
        errorManager.handleError(new Error('Veuillez saisir un nom d’activité.'), 'activity');
        return;
      }
      const catId = category.select.value || state.categories[0]?.id || null;
      recordUndoCheckpoint(`Création « ${actName} »`);
      const ensured = ensureSavedActivity(
        { activities: state.activities, entries: state.entries, activeTimer: state.activeTimer },
        {
          label: actName,
          categoryId: catId,
        }
      );
      state.activities = ensured.activities;
      state.activeTimer = ensured.activeTimer;
      await persist();
      if (ensured.created) {
        syncQuickTilesToNative();
        trackEvent('saved_activity_created');
      }
      refreshActivityHelpers();
      errorManager.notifySuccess(
        ensured.created
          ? `Activité « ${actName} » créée !`
          : `Activité « ${actName} » déjà existante.`
      );
    };

    const { details: entryMetaDetails, body: entryMetaBody } = createCollapsibleSubpanel({
      key: 'entry-meta-details',
      summaryText: 'Étiquettes, Jalons & Temps de référence (Avant / Pendant / Après)',
      className: 'entry-meta-details',
      behaviorTarget: 'entry-meta-toggle',
    });
    const entryPicker = renderTagAndMilestonePicker({
      title: 'Étiquettes & Jalons de la session',
      tagsValue: manualEntryTags,
      milestonesValue: manualEntryMilestones,
      defaultPhase: TAG_PHASES.PENDANT,
      onChange: ({ tags, milestones }) => {
        manualEntryTags = normalizeEntryTagRefs(tags);
        manualEntryMilestones = normalizeEntryMilestones(milestones);
      },
    });
    const entryRefPanel = renderReferenceLinksPanel({
      targetId: old?.id || null,
      activity: activity.input.value.trim() || old?.activity || '',
      referenceLinksValue: manualEntryReferenceLinks,
      isReferenceValue: manualEntryIsReference,
      referencePhasesValue: manualEntryReferencePhases,
      showMarkAsReference: true,
      defaultPhase: 'pendant',
      targetEntry: {
        id: old?.id || '__draft__',
        activity: activity.input.value.trim() || old?.activity || '',
        date: date.input.value,
        start: start.input.value,
        end: end.input.value,
        mins: old?.mins || manualDurationMins || 30,
        referenceLinks: manualEntryReferenceLinks,
      },
      onChangeLinks: (nextLinks) => {
        manualEntryReferenceLinks = normalizeReferenceLinks(nextLinks);
      },
      onChangeReferenceFlags: ({ isReference, referencePhases }) => {
        manualEntryIsReference = Boolean(isReference);
        manualEntryReferencePhases = normalizeReferencePhases(referencePhases);
      },
    });
    entryMetaBody.append(entryPicker, entryRefPanel);
    form.appendChild(entryMetaDetails);

    const saveBtn = button(old ? 'Enregistrer les modifications' : 'Enregistrer la session', 'primary', 'entry-save');
    saveBtn.type = 'submit';
    form.appendChild(saveBtn);

    if (old) {
      const cancel = button('Annuler', 'secondary', 'entry-cancel');
      cancel.onclick = () => {
        state.editingEntryId = null;
        manualStartLocationOverride = undefined;
        manualEndLocationOverride = undefined;
        manualLocationsOverride = undefined;
        manualMetaEditingId = null;
        manualEntryTags = [];
        manualEntryMilestones = [];
        manualEntryReferenceLinks = [];
        manualEntryIsReference = false;
        manualEntryReferencePhases = [];
        rerender();
      };
      form.appendChild(cancel);
    }

    form.onsubmit = async (e) => {
      e.preventDefault();
      if (manualDurationMode !== 'range') {
        applyCalculatedSchedule();
      }
      const resolvedStartLoc = manualStartLocationOverride !== undefined
        ? manualStartLocationOverride
        : oldGeo.startLocation;
      const resolvedEndLoc = manualEndLocationOverride !== undefined
        ? manualEndLocationOverride
        : oldGeo.endLocation;
      const resolvedLocations = manualLocationsOverride !== undefined
        ? manualLocationsOverride
        : (Array.isArray(oldGeo.locations) && oldGeo.locations.length > 0 ? oldGeo.locations : [resolvedStartLoc, resolvedEndLoc].filter(Boolean));
      const typedStart = startContentField.textarea.value.trim();
      const typedEnd = endContentField.textarea.value.trim();
      const submitBounds = resolveEntryTimeBounds({
        date: date.input.value,
        start: start.input.value,
        endDate: (endDateEditedExplicitly || manualDurationMode !== 'range')
          ? endDate.input.value
          : undefined,
        end: end.input.value,
      });
      const resolvedEndDate = submitBounds.valid && submitBounds.endDate !== submitBounds.startDate
        ? submitBounds.endDate
        : undefined;
      const resolvedIsAsync = Boolean(isParallelCheckbox.checked);
      let resolvedParallelWith = '';
      let resolvedParallelEntryId = '';
      if (resolvedIsAsync) {
        const pVal = parallelSelect.value;
        if (pVal === '__custom__') {
          resolvedParallelWith = parallelCustomInput.value.trim();
        } else if (pVal) {
          const chosenOpt = parallelSelect.selectedOptions?.[0];
          resolvedParallelWith = chosenOpt?.dataset?.parallelLabel?.trim() || '';
          resolvedParallelEntryId = chosenOpt?.dataset?.parallelEntryId?.trim() || '';
        }
      }
      const value = createTimeEntry({
        id: old?.id || crypto.randomUUID(),
        activity: activity.input.value,
        categoryId: category.select.value || null,
        date: date.input.value,
        start: start.input.value,
        end: end.input.value,
        ...(resolvedEndDate ? { endDate: resolvedEndDate } : {}),
        ...(submitBounds.valid ? { mins: submitBounds.totalMins } : {}),
        viaTimer: old ? old.viaTimer : false,
        ...(resolvedIsAsync ? { isAsync: true } : {}),
        ...(resolvedParallelWith ? { parallelWith: resolvedParallelWith } : {}),
        ...(resolvedParallelEntryId ? { parallelEntryId: resolvedParallelEntryId } : {}),
        ...(typeof old?.appUsage === 'boolean' ? { appUsage: old.appUsage } : {}),
        ...(old?.entryKind ? { entryKind: old.entryKind } : {}),
        ...(old?.provenance ? { provenance: old.provenance } : {}),
        ...(Array.isArray(old?.navigationContext) && old.navigationContext.length
          ? { navigationContext: old.navigationContext }
          : {}),
        startLocation: resolvedStartLoc,
        endLocation: resolvedEndLoc,
        ...(resolvedLocations.length > 0 ? { locations: resolvedLocations } : {}),
        ...(Number.isFinite(Number(old?.pausedMs)) && Number(old.pausedMs) > 0
          ? { pausedMs: Math.round(Number(old.pausedMs)) }
          : {}),
        ...(Array.isArray(old?.pauseHistory) && old.pauseHistory.length > 0
          ? { pauseHistory: old.pauseHistory }
          : {}),
        content: old?.content || '',
        startContent: typedStart,
        endContent: typedEnd,
        tags: normalizeEntryTagRefs(manualEntryTags),
        milestones: normalizeEntryMilestones(manualEntryMilestones),
        referenceLinks: normalizeReferenceLinks(manualEntryReferenceLinks),
        ...(manualEntryIsReference
          ? { isReference: true, referencePhases: normalizeReferencePhases(manualEntryReferencePhases) }
          : { isReference: false, referencePhases: [] }),
      });

      if (!value.activity || value.mins <= 0) {
        errorManager.handleError(new Error('Vérifiez l’activité et les horaires.'), 'entry');
        getBehaviorTracking()?.tracker.trackFormResult('entry-form', 'error', { object: 'time_entry', code: 'invalid-entry' });
        return;
      }

      manualDurationEditingId = null;
      manualDurationMode = 'range';
      manualDurationAnchorSide = 'start';
      manualMetaEditingId = null;
      manualEntryTags = [];
      manualEntryMilestones = [];
      manualEntryReferenceLinks = [];
      manualEntryIsReference = false;
      manualEntryReferencePhases = [];

      recordUndoCheckpoint(old ? `Modification « ${value.activity} »` : `Ajout « ${value.activity} »`);
      let createdActivity = false;
      if (!isEditing && createMissingCheckbox.checked) {
        const ensured = ensureSavedActivity(
          { activities: state.activities, entries: state.entries, activeTimer: state.activeTimer },
          {
            label: value.activity,
            categoryId: value.categoryId,
            durationMins: value.mins,
          }
        );
        state.activities = ensured.activities;
        state.activeTimer = ensured.activeTimer;
        createdActivity = ensured.created;
      }
      state.entries = old ? state.entries.map(x => x.id === old.id ? value : x) : [value, ...state.entries];
      state.editingEntryId = null;
      manualStartLocationOverride = undefined;
      manualEndLocationOverride = undefined;
      manualLocationsOverride = undefined;
      state.error = null;
      const saved = await persistSafelyForAction('entry');
      if (!saved) return;
      if (createdActivity) {
        syncQuickTilesToNative().catch(() => {});
        trackEvent('saved_activity_created');
      }
      trackEvent(
        old ? 'time_entry_updated' : 'time_entry_created',
        old
          ? timeEntryUpdatedPayload({
              durationMinutes: value.mins,
              hasCategory: Boolean(value.categoryId),
              hasLocation: Boolean(value.startLocation || value.endLocation),
            })
          : timeEntryCreatedPayload({
              durationMinutes: value.mins,
              hasCategory: Boolean(value.categoryId),
              viaTimer: Boolean(value.viaTimer),
              hasLocation: Boolean(value.startLocation || value.endLocation),
            })
      );
      getBehaviorTracking()?.tracker.trackFormResult('entry-form', 'success', { object: 'time_entry' });
      errorManager.notifySuccess(
        old
          ? 'Modifications enregistrées.'
          : (createdActivity
              ? `Activité « ${value.activity} » créée et session enregistrée !`
              : 'Session enregistrée !')
      );
      rerender();
    };

    cardBody.appendChild(form);
    return c;
  }

  function defaultStartTime() {
    const d = new Date();
    d.setHours(d.getHours() - 1);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function attachActivitySuggestions(activity, category) {
    const listId = `activity-suggestions-${crypto.randomUUID()}`;
    const datalist = document.createElement('datalist');
    datalist.id = listId;
    disableNativeDatalistPopup(activity.input);
    const visibleList = node('div', 'activity-suggestions');
    activity.input.after(datalist, visibleList);

    const refresh = () => {
      const selectedId = category.select.value;
      const rawQuery = String(activity.input.value || '').trim();
      const query = normalizeSearchText(rawQuery);
      datalist.replaceChildren();
      visibleList.replaceChildren();

      const allowed = selectedId
        ? new Set([selectedId, ...getDescendants(state.categories, selectedId).map(x => x.id)])
        : null;
      const seen = new Set();
      const matches = [];

      for (const a of state.activities) {
        const name = String(a.label || a.name || a.activity || '').trim();
        const categoryId = a.categoryId ?? a.cat;
        if (!name || seen.has(name.toLowerCase())) continue;
        if (allowed && (!categoryId || !allowed.has(categoryId))) continue;
        if (query && !normalizeSearchText(name).includes(query)) continue;
        seen.add(name.toLowerCase());
        matches.push(name);
      }

      // Also include any activity from entries
      for (const e of state.entries) {
        const name = String(e.activity || '').trim();
        if (!name || seen.has(name.toLowerCase())) continue;
        if (allowed && (!e.categoryId || !allowed.has(e.categoryId))) continue;
        if (query && !normalizeSearchText(name).includes(query)) continue;
        seen.add(name.toLowerCase());
        matches.push(name);
      }

      if (!matches.length) {
        if (query) {
          const info = document.createElement('p');
          info.className = 'muted';
          info.textContent = `Aucune suggestion existante pour « ${query} ». Appuyez sur Entrée ou enregistrez pour créer.`;
          visibleList.appendChild(info);
        } else if (!selectedId) {
          visibleList.appendChild(node('p', 'muted', 'Choisissez une catégorie ou commencez à taper un nom d’activité.'));
        } else {
          visibleList.appendChild(node('p', 'muted', 'Aucune activité enregistrée pour cette catégorie.'));
        }
        return;
      }

      for (const name of matches.slice(0, 6)) {
        const option = document.createElement('option');
        option.value = name;
        datalist.appendChild(option);

        const chip = button(name, 'small secondary', 'activity-suggestion-select');
        chip.type = 'button';
        chip.onclick = () => {
          activity.input.value = name;
          activity.input.focus();
          const catId = getUsualCategoryForActivity(name, state.entries, state.activities);
          if (catId && category.select.value !== catId) {
            category.select.value = catId;
            category.select.dispatchEvent(new Event('change', { bubbles: true }));
          }
          refresh();
        };
        visibleList.appendChild(chip);
      }
    };

    category.select.addEventListener('change', refresh);
    activity.input.addEventListener('input', refresh);
    refresh();
  }

  function activitiesCard() {
    const { card: c, body: cardBody } = createCollapsibleCard({
      key: 'activities-card',
      title: 'Activités enregistrées',
      badgeText: String(state.activities.length),
      className: 'activities-card',
      behaviorTarget: 'activities-card-toggle',
      forceOpen: true,
    });
    const actionRow = node('div', 'action-row');
    const add = button('＋ Activité principale', 'secondary', 'activity-add-open');
    add.onclick = () => openActivityCreateMode('main');
    const addSubActivity = button('↳ Sous-activité', 'secondary', 'activity-add-sub-open');
    addSubActivity.onclick = () => openActivityCreateMode('sub');
    const mergeActivitiesBtn = button('⇄ Fusionner', 'secondary', 'activity-merge-open');
    const mergeableCount = collectMergeableActivities({
      activities: state.activities,
      entries: state.entries,
      categories: state.categories,
    }).length;
    mergeActivitiesBtn.disabled = mergeableCount < 2;
    attachTooltip(mergeActivitiesBtn, 'activities.merge');
    mergeActivitiesBtn.onclick = () => openMergeModal({ mode: 'activities' });

    actionRow.append(add, addSubActivity, mergeActivitiesBtn, createFeatureInfoButton('activities.info', 'Aide sur le catalogue d’activités'));
    cardBody.appendChild(actionRow);

    const { details: filtersDetails, body: filtersDetailsBody } = createCollapsibleSubpanel({
      key: 'activities-filters',
      summaryText: 'Filtres, tri & retard au démarrage',
      className: 'activities-filters-details',
      behaviorTarget: 'activities-filters-toggle',
    });
    const filtersBar = node('div', 'activities-filters-bar');
    filtersBar.dataset.activitiesFilters = 'true';

    const filterInput = document.createElement('input');
    filterInput.type = 'search';
    filterInput.className = 'activities-filter-input';
    filterInput.value = savedActivitiesFilterQuery;
    filterInput.placeholder = 'Rechercher une activité, sous-activité ou texte début/fin…';
    filterInput.setAttribute('aria-label', 'Rechercher dans toutes les activités');
    filterInput.dataset.behaviorTarget = 'activities-search';

    const filterSelectsGrid = node('div', 'activities-filters-grid');

    const catFilterSelect = document.createElement('select');
    catFilterSelect.className = 'activities-filter-select';
    catFilterSelect.dataset.behaviorTarget = 'activities-category-filter';
    catFilterSelect.dataset.categorySelector = 'false';
    catFilterSelect.setAttribute('aria-label', 'Filtrer par catégorie');
    const allCatOpt = document.createElement('option');
    allCatOpt.value = 'all';
    allCatOpt.textContent = 'Toutes les catégories';
    catFilterSelect.appendChild(allCatOpt);
    for (const cat of (state.categories || [])) {
      const opt = document.createElement('option');
      opt.value = cat.id;
      opt.textContent = formatCategoryPath(state.categories, cat.id) || cat.label;
      catFilterSelect.appendChild(opt);
    }
    const uncatOpt = document.createElement('option');
    uncatOpt.value = '__uncategorized__';
    uncatOpt.textContent = 'Sans catégorie';
    catFilterSelect.appendChild(uncatOpt);
    if (![...catFilterSelect.options].some(o => o.value === activitiesCategoryFilter)) {
      activitiesCategoryFilter = 'all';
    }
    catFilterSelect.value = activitiesCategoryFilter;

    const modeFilterSelect = document.createElement('select');
    modeFilterSelect.className = 'activities-filter-select';
    modeFilterSelect.dataset.behaviorTarget = 'activities-mode-filter';
    modeFilterSelect.dataset.categorySelector = 'false';
    modeFilterSelect.setAttribute('aria-label', 'Filtrer par mode');
    [
      { value: 'all', label: 'Tous les modes' },
      { value: 'parallel', label: 'En parallèle uniquement' },
      { value: 'standard', label: 'Classiques uniquement' },
    ].forEach(({ value, label: lbl }) => {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = lbl;
      modeFilterSelect.appendChild(opt);
    });
    modeFilterSelect.value = activitiesModeFilter;

    const contentFilterSelect = document.createElement('select');
    contentFilterSelect.className = 'activities-filter-select';
    contentFilterSelect.dataset.behaviorTarget = 'activities-content-filter';
    contentFilterSelect.dataset.categorySelector = 'false';
    contentFilterSelect.setAttribute('aria-label', 'Filtrer par textes début/fin');
    [
      { value: 'all', label: 'Tous les contenus' },
      { value: 'with-start-end', label: 'Avec texte début ou fin' },
      { value: 'with-any-content', label: 'Avec contenu (tout type)' },
    ].forEach(({ value, label: lbl }) => {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = lbl;
      contentFilterSelect.appendChild(opt);
    });
    contentFilterSelect.value = activitiesContentFilter;

    const originFilterSelect = document.createElement('select');
    originFilterSelect.className = 'activities-filter-select';
    originFilterSelect.dataset.behaviorTarget = 'activities-origin-filter';
    originFilterSelect.dataset.categorySelector = 'false';
    originFilterSelect.setAttribute('aria-label', 'Filtrer par origine');
    [
      { value: 'all', label: 'Toutes (enregistrées + historique)' },
      { value: 'saved', label: 'Enregistrées uniquement' },
      { value: 'history', label: 'Historique non enregistrées' },
    ].forEach(({ value, label: lbl }) => {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = lbl;
      originFilterSelect.appendChild(opt);
    });
    originFilterSelect.value = activitiesOriginFilter;

    const sortSelect = document.createElement('select');
    sortSelect.className = 'activities-filter-select';
    sortSelect.dataset.behaviorTarget = 'activities-sort-select';
    sortSelect.dataset.categorySelector = 'false';
    sortSelect.setAttribute('aria-label', 'Trier les activités');
    [
      { value: 'hierarchy', label: 'Tri : Arborescence' },
      { value: 'duration', label: 'Tri : Plus de temps' },
      { value: 'count', label: 'Tri : Plus fréquentes' },
      { value: 'recent', label: 'Tri : Plus récentes' },
      { value: 'alpha', label: 'Tri : Alphabétique (A–Z)' },
    ].forEach(({ value, label: lbl }) => {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = lbl;
      sortSelect.appendChild(opt);
    });
    sortSelect.value = activitiesSortBy;

    filterSelectsGrid.append(
      catFilterSelect,
      modeFilterSelect,
      contentFilterSelect,
      originFilterSelect,
      sortSelect
    );

    const filterMetaRow = node('div', 'activities-filters-meta');
    const summarySpan = node('span', 'entry-meta activities-summary-count', '');
    summarySpan.dataset.activitiesSummary = 'true';
    const resetFiltersBtn = button('Réinitialiser les filtres', 'small secondary', 'activities-filter-reset');
    filterMetaRow.append(summarySpan, resetFiltersBtn);

    filtersBar.append(filterInput, filterSelectsGrid, filterMetaRow);
    filtersDetailsBody.append(
      filtersBar,
      renderDelayShortcutBar({ title: 'Retard au démarrage', compact: true })
    );
    cardBody.appendChild(filtersDetails);

    const listHost = node('div', 'activities-list-host');
    cardBody.appendChild(listHost);

    const renderActivitiesList = () => {
      listHost.replaceChildren();
      const q = normalizeSearchText(savedActivitiesFilterQuery);
      const directory = collectAllActivitiesDirectory({
        activities: state.activities,
        entries: state.entries,
        categories: state.categories,
      });
      const directoryById = new Map(directory.filter(item => item.id).map(item => [item.id, item]));
      const rollups = computeActivityRollups({
        activities: state.activities,
        entries: state.entries,
      });
      const processRollups = computeProcessUsageRollups({
        activities: state.activities,
        entries: state.entries,
      });

      const hasActiveFilters = Boolean(
        q
        || activitiesCategoryFilter !== 'all'
        || activitiesModeFilter !== 'all'
        || activitiesContentFilter !== 'all'
        || activitiesOriginFilter !== 'all'
        || activitiesSortBy !== 'hierarchy'
      );
      resetFiltersBtn.hidden = !hasActiveFilters;

      const buildSavedActivityRow = (a, depth = 0, { showHierarchyBreadcrumb = false } = {}) => {
        const dirItem = directoryById.get(a.id) || null;
        const rollup = rollups.get(a.id) || {
          directMins: 0,
          directCount: 0,
          subMins: 0,
          subCount: 0,
          totalMins: 0,
          totalCount: 0,
          childrenCount: 0,
          hasChildren: false,
        };
        const isCollapsed = collapsedActivityIds.has(a.id);

        const rowWrap = node('div', `activity-tree-node${depth > 0 ? ' is-child' : ''}`);
        rowWrap.dataset.activityNodeId = a.id;
        rowWrap.dataset.activityDepth = String(depth);

        const r = node('div', 'entry-row activity-tree-row');
        const infoWrap = node('div', 'activity-tree-info');
        const headerRow = node('div', 'entry-header');

        if (rollup.hasChildren && !showHierarchyBreadcrumb) {
          const toggleBtn = document.createElement('button');
          toggleBtn.type = 'button';
          toggleBtn.className = 'activity-tree-toggle';
          toggleBtn.dataset.behaviorTarget = 'activity-toggle-children';
          toggleBtn.setAttribute('aria-expanded', String(!isCollapsed));
          toggleBtn.setAttribute('aria-label', isCollapsed ? `Déplier ${a.label || ''}` : `Replier ${a.label || ''}`);
          toggleBtn.textContent = isCollapsed ? '▸' : '▾';
          toggleBtn.onclick = () => {
            if (collapsedActivityIds.has(a.id)) collapsedActivityIds.delete(a.id);
            else collapsedActivityIds.add(a.id);
            renderActivitiesList();
          };
          headerRow.appendChild(toggleBtn);
        }

        headerRow.appendChild(node('strong', null, a.label || a.activity || ''));
        headerRow.appendChild(createCategoryBadge(a.categoryId, state.categories, { showPath: true, size: 'small' }));
        if (Array.isArray(a.steps) && a.steps.length > 0) {
          headerRow.appendChild(
            node('span', 'activity-process-badge', `📋 Processus · ${a.steps.length} étape${a.steps.length > 1 ? 's' : ''}`)
          );
        }

        const timeLabel = rollup.hasChildren
          ? `Total : ${formatDuration(rollup.totalMins)}`
          : formatDuration(rollup.totalMins);
        const timeEl = node('span', 'activity-rollup-time', timeLabel);
        timeEl.dataset.activityTotalMins = String(rollup.totalMins);
        headerRow.appendChild(timeEl);

        infoWrap.appendChild(headerRow);

        const summaryMeta = [];
        const processUsage = processRollups.get(a.id);
        if (processUsage && processUsage.entryCount > 0) {
          summaryMeta.push(
            'Suivi du processus : ' + formatDuration(processUsage.totalMins)
              + ' · ' + processUsage.entryCount + ' chrono' + (processUsage.entryCount > 1 ? 's' : '')
              + ' · ' + processUsage.runCount + ' exécution' + (processUsage.runCount > 1 ? 's' : '')
          );
          if (processUsage.steps.length > 0) {
            summaryMeta.push('Temps par étape : ' + processUsage.steps
              .map(step => step.activity + ' ' + formatDuration(step.totalMins))
              .join(' · '));
          }
        }
        if (showHierarchyBreadcrumb && a.parentId) {
          const fullPath = formatActivityHierarchyPath(state.activities, a.id);
          if (fullPath) summaryMeta.push(fullPath);
        }
        if (Array.isArray(a.steps) && a.steps.length > 0) {
          summaryMeta.push(`Étapes : ${a.steps.map(s => s.activity).join(' → ')}`);
        }
        if (rollup.hasChildren) {
          summaryMeta.push(`${rollup.childrenCount} sous-activité${rollup.childrenCount > 1 ? 's' : ''}`);
          if (rollup.directMins > 0 && rollup.subMins > 0) {
            summaryMeta.push(`dont ${formatDuration(rollup.directMins)} direct + ${formatDuration(rollup.subMins)} sous-activités`);
          }
        }
        if (rollup.totalCount > 0) {
          summaryMeta.push(`${rollup.totalCount} session${rollup.totalCount > 1 ? 's' : ''}`);
        }
        if (a.isAsync) summaryMeta.push('Asynchrone par défaut');
        else if (dirItem?.isAsync) summaryMeta.push('Utilisée en parallèle');
        if (a.defaultTargetMins) summaryMeta.push(`Cible ${a.defaultTargetMins} min`);
        if (dirItem?.lastUsedDate) summaryMeta.push(`Dernière : ${dirItem.lastUsedDate}`);
        if (summaryMeta.length > 0) {
          infoWrap.appendChild(node('div', 'entry-meta activity-rollup-breakdown', summaryMeta.join(' · ')));
        }

        const resolvedContent = a.content || dirItem?.content || '';
        const resolvedStart = a.startContent || dirItem?.startContent || '';
        const resolvedEnd = a.endContent || dirItem?.endContent || '';
        const contentPreview = renderActivityContentPreview({
          content: resolvedContent,
          startContent: '',
          endContent: '',
        });
        if (contentPreview) infoWrap.appendChild(contentPreview);
        r.appendChild(infoWrap);

        const rowActions = node('div', 'entry-row-actions');
        if (state.activeTimer) {
          const pauseGo = button('⏸ Pause & démarrer', 'small primary', 'activity-pause-and-start');
          pauseGo.title = `Mettre « ${state.activeTimer.activity} » en pause et démarrer « ${a.label || a.activity} »`;
          pauseGo.onclick = () => {
            trackEvent('saved_activity_started');
            startTimer(a.label || a.activity, a.categoryId, today(), nowTime(), {
              activityId: a.id,
              content: resolvedContent,
              startContent: resolvedStart,
              endContent: resolvedEnd,
              pauseCurrent: true,
            });
          };
          rowActions.appendChild(pauseGo);
        }
        const go = button('▶ Démarrer', 'small', 'activity-start');
        go.onclick = () => {
          trackEvent('saved_activity_started');
          startTimer(a.label || a.activity, a.categoryId, today(), nowTime(), {
            activityId: a.id,
            content: resolvedContent,
            startContent: resolvedStart,
            endContent: resolvedEnd,
          });
        };
        const processOptionsBtn = Array.isArray(a.steps) && a.steps.length > 0
          ? button('Personnaliser', 'small secondary', 'activity-process-options')
          : null;
        if (processOptionsBtn) {
          processOptionsBtn.title = 'Choisir, réordonner ou ignorer des étapes pour cette exécution uniquement';
          processOptionsBtn.onclick = () => openActivityProcessStartModal(a);
        }
        const goAsync = button('⏳ Parallèle', 'small secondary', 'activity-start-async');
        goAsync.title = 'Lancer en parallèle sans arrêter le chrono principal';
        goAsync.onclick = () => {
          handleStartAsyncTimer(a.label || a.activity, a.categoryId, {
            activityId: a.id,
            targetMins: a.defaultTargetMins ?? null,
            content: resolvedContent,
            startContent: resolvedStart,
            endContent: resolvedEnd,
          });
        };
        const addSubBtn = button('+ Sous-activité', 'small secondary', 'activity-add-sub');
        addSubBtn.title = `Créer une sous-activité dans « ${a.label || a.activity || ''} »`;
        addSubBtn.onclick = () => openActivityCreateMode('sub', a.categoryId ?? null, a.id);

        const editBtn = button('Modifier', 'small secondary', 'activity-edit');
        editBtn.onclick = () => openActivityEditModal({
          activityId: a.id,
          label: a.label || a.activity || '',
          categoryId: a.categoryId ?? null,
        });
        const del = button('×', 'small danger', 'activity-delete');
        del.onclick = async () => {
          recordUndoCheckpoint(`Suppression « ${a.label || a.activity || ''} »`);
          const trashRec = recordDeletedItem({ kind: TRASH_ITEM_KINDS.ACTIVITY, item: a });
          state.activities = deleteSavedActivityState(state.activities, a.id);
          syncCollectionRefsToStateManager();
          await persist();
          syncQuickTilesToNative();
          trackEvent('saved_activity_deleted');
          errorManager.notifyInfo(
            `Activité « ${a.label || a.activity || ''} » supprimée.`,
            6000,
            trashRec
              ? {
                  action: {
                    label: 'Annuler',
                    behaviorTarget: 'notice-undo-delete',
                    onAction: () => handleRestoreDeletedItem(trashRec.id),
                  },
                }
              : {}
          );
          rerender();
        };
        rowActions.append(go, ...(processOptionsBtn ? [processOptionsBtn] : []), goAsync, addSubBtn, editBtn, del);
        r.appendChild(rowActions);
        rowWrap.appendChild(r);

        if (!showHierarchyBreadcrumb && rollup.hasChildren && !isCollapsed) {
          const children = getActivityChildren(state.activities, a.id);
          const childrenWrap = node('div', 'activity-tree-children');
          for (const child of children) {
            childrenWrap.appendChild(buildSavedActivityRow(child, depth + 1, { showHierarchyBreadcrumb: false }));
          }
          rowWrap.appendChild(childrenWrap);
        }

        return rowWrap;
      };

      const buildHistoryActivityRow = (item) => {
        const rowWrap = node('div', 'activity-tree-node is-history-activity');
        rowWrap.dataset.historyActivityKey = item.key;

        const r = node('div', 'entry-row activity-tree-row');
        const infoWrap = node('div', 'activity-tree-info');
        const headerRow = node('div', 'entry-header');
        headerRow.appendChild(node('strong', null, item.label));
        headerRow.appendChild(createCategoryBadge(item.categoryId, state.categories, { showPath: true, size: 'small' }));
        headerRow.appendChild(node('span', 'activity-origin-tag', 'Historique'));
        headerRow.appendChild(node('span', 'activity-rollup-time', formatDuration(item.totalMins)));
        infoWrap.appendChild(headerRow);

        const summaryMeta = [
          `${item.entryCount} session${item.entryCount > 1 ? 's' : ''}`,
          item.isAsync ? 'En parallèle' : null,
          item.lastUsedDate ? `Dernière : ${item.lastUsedDate}` : null,
        ].filter(Boolean);
        infoWrap.appendChild(node('div', 'entry-meta activity-rollup-breakdown', summaryMeta.join(' · ')));

        const contentPreview = renderActivityContentPreview({
          content: item.content || '',
          startContent: '',
          endContent: '',
        });
        if (contentPreview) infoWrap.appendChild(contentPreview);
        r.appendChild(infoWrap);

        const rowActions = node('div', 'entry-row-actions');
        if (state.activeTimer) {
          const pauseGo = button('⏸ Pause & démarrer', 'small primary', 'activity-pause-and-start');
          pauseGo.onclick = () => {
            trackEvent('saved_activity_started');
            startTimer(item.label, item.categoryId, today(), nowTime(), {
              content: item.content || '',
              startContent: item.startContent || '',
              endContent: item.endContent || '',
              pauseCurrent: true,
            });
          };
          rowActions.appendChild(pauseGo);
        }
        const go = button('▶ Démarrer', 'small', 'activity-start');
        go.onclick = () => {
          trackEvent('saved_activity_started');
          startTimer(item.label, item.categoryId, today(), nowTime(), {
            content: item.content || '',
            startContent: item.startContent || '',
            endContent: item.endContent || '',
          });
        };
        const goAsync = button('⏳ Parallèle', 'small secondary', 'activity-start-async');
        goAsync.onclick = () => {
          handleStartAsyncTimer(item.label, item.categoryId, {
            content: item.content || '',
            startContent: item.startContent || '',
            endContent: item.endContent || '',
          });
        };
        const saveBtn = button('+ Enregistrer', 'small secondary', 'activity-save-from-history');
        saveBtn.title = 'Ajouter au catalogue des activités enregistrées';
        saveBtn.onclick = async () => {
          recordUndoCheckpoint(`Enregistrement « ${item.label} »`);
          const ensured = ensureSavedActivity(
            { activities: state.activities, entries: state.entries, activeTimer: state.activeTimer },
            {
              label: item.label,
              categoryId: item.categoryId,
              content: item.content,
              startContent: item.startContent,
              endContent: item.endContent,
              rememberContent: true,
            }
          );
          state.activities = ensured.activities;
          state.activeTimer = ensured.activeTimer;
          await persist();
          syncQuickTilesToNative();
          errorManager.notifySuccess(`Activité « ${item.label} » enregistrée dans le catalogue.`);
          rerender();
        };
        const editBtn = button('Modifier', 'small secondary', 'activity-edit');
        editBtn.onclick = () => openActivityEditModal({
          label: item.label,
          categoryId: item.categoryId ?? null,
        });
        rowActions.append(go, goAsync, saveBtn, editBtn);
        r.appendChild(rowActions);
        rowWrap.appendChild(r);
        return rowWrap;
      };

      if (hasActiveFilters) {
        const matched = filterActivitiesDirectory(directory, {
          query: savedActivitiesFilterQuery,
          categoryFilter: activitiesCategoryFilter,
          modeFilter: activitiesModeFilter,
          contentFilter: activitiesContentFilter,
          originFilter: activitiesOriginFilter,
          sortBy: activitiesSortBy,
          categories: state.categories,
        });
        const totalFilteredMins = matched.reduce((sum, item) => sum + (Number(item.directMins) || 0), 0);
        summarySpan.textContent = `${matched.length} activité${matched.length > 1 ? 's' : ''} sur ${directory.length} · ${formatDuration(totalFilteredMins)}`;

        if (!matched.length) {
          listHost.appendChild(node('p', 'empty', 'Aucune activité ne correspond aux filtres sélectionnés.'));
          return;
        }

        for (const item of matched) {
          if (item.isSaved && item.raw) {
            listHost.appendChild(buildSavedActivityRow(item.raw, 0, { showHierarchyBreadcrumb: true }));
          } else {
            listHost.appendChild(buildHistoryActivityRow(item));
          }
        }
        return;
      }

      const historyOnly = directory.filter(item => !item.isSaved);
      const savedCount = state.activities.length;
      const historyCount = historyOnly.length;
      summarySpan.textContent = historyCount > 0
        ? `${savedCount} enregistrée${savedCount > 1 ? 's' : ''} · ${historyCount} issue${historyCount > 1 ? 's' : ''} de l’historique`
        : `${savedCount} activité${savedCount > 1 ? 's' : ''} enregistrée${savedCount > 1 ? 's' : ''}`;

      const roots = getActivityRoots(state.activities);
      if (!roots.length && !historyOnly.length) {
        listHost.appendChild(node('p', 'empty', 'Aucune activité enregistrée.'));
        return;
      }

      for (const rootAct of roots) {
        listHost.appendChild(buildSavedActivityRow(rootAct, 0, { showHierarchyBreadcrumb: false }));
      }

      if (historyOnly.length > 0) {
        const histSection = node('div', 'activities-history-section');
        histSection.dataset.activitiesHistorySection = 'true';
        histSection.appendChild(
          node(
            'div',
            'activities-section-heading',
            `Activités issues de l’historique (${historyOnly.length})`
          )
        );
        for (const hItem of historyOnly) {
          histSection.appendChild(buildHistoryActivityRow(hItem));
        }
        listHost.appendChild(histSection);
      }
    };

    filterInput.addEventListener('input', () => {
      savedActivitiesFilterQuery = filterInput.value;
      renderActivitiesList();
    });
    catFilterSelect.addEventListener('change', () => {
      activitiesCategoryFilter = catFilterSelect.value || 'all';
      renderActivitiesList();
    });
    modeFilterSelect.addEventListener('change', () => {
      activitiesModeFilter = modeFilterSelect.value || 'all';
      renderActivitiesList();
    });
    contentFilterSelect.addEventListener('change', () => {
      activitiesContentFilter = contentFilterSelect.value || 'all';
      renderActivitiesList();
    });
    originFilterSelect.addEventListener('change', () => {
      activitiesOriginFilter = originFilterSelect.value || 'all';
      renderActivitiesList();
    });
    sortSelect.addEventListener('change', () => {
      activitiesSortBy = sortSelect.value || 'hierarchy';
      renderActivitiesList();
    });
    resetFiltersBtn.onclick = () => {
      savedActivitiesFilterQuery = '';
      activitiesCategoryFilter = 'all';
      activitiesModeFilter = 'all';
      activitiesContentFilter = 'all';
      activitiesOriginFilter = 'all';
      activitiesSortBy = 'hierarchy';
      filterInput.value = '';
      catFilterSelect.value = 'all';
      modeFilterSelect.value = 'all';
      contentFilterSelect.value = 'all';
      originFilterSelect.value = 'all';
      sortSelect.value = 'hierarchy';
      renderActivitiesList();
    };

    renderActivitiesList();
    return c;
  }

  function entriesCard() {
    const todayStr = today();
    const todayEntriesCount = state.entries.filter(e => e.date === todayStr || (e.endDate && e.endDate === todayStr)).length;
    const { card: c, body: cardBody } = createCollapsibleCard({
      key: 'entries-card',
      title: 'Toutes les entrées (Filtres & Historique)',
      badgeText: state.entries.length ? String(state.entries.length) : '',
      className: 'entries-card',
      behaviorTarget: 'entries-card-toggle',
      forceOpen: true,
    });
    if (!state.entries.length) {
      cardBody.appendChild(node('p', 'empty', 'Aucune session enregistrée.'));
      return c;
    }

    const searchRow = node('div', 'entries-search-row');
    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'entries-search-input';
    searchInput.placeholder = 'Filtrer par activité, note, catégorie ou date…';
    searchInput.value = entriesSearchQuery;
    searchInput.dataset.behaviorField = 'entries-search';
    searchInput.setAttribute('aria-label', 'Filtrer les entrées');
    attachTooltip(searchInput, 'entries.filters');

    const catSelect = document.createElement('select');
    catSelect.className = 'entries-category-select';
    catSelect.dataset.behaviorField = 'entries-category-filter';
    catSelect.setAttribute('aria-label', 'Filtrer par catégorie');
    attachTooltip(catSelect, 'entries.filters');
    const allCatOpt = document.createElement('option');
    allCatOpt.value = 'all';
    allCatOpt.textContent = 'Toutes les catégories';
    catSelect.appendChild(allCatOpt);
    for (const cat of state.categories) {
      const opt = document.createElement('option');
      opt.value = cat.id;
      opt.textContent = formatCategoryPath(state.categories, cat.id);
      catSelect.appendChild(opt);
    }
    const uncatOpt = document.createElement('option');
    uncatOpt.value = '__uncategorized__';
    uncatOpt.textContent = 'Sans catégorie';
    catSelect.appendChild(uncatOpt);
    if (![...catSelect.options].some(o => o.value === entriesCategoryFilter)) {
      entriesCategoryFilter = 'all';
    }
    catSelect.value = entriesCategoryFilter;

    const actSelect = document.createElement('select');
    actSelect.className = 'entries-category-select entries-activity-select';
    actSelect.dataset.behaviorField = 'entries-activity-filter';
    actSelect.setAttribute('aria-label', 'Filtrer par activité');

    function rebuildActivitySelectOptions() {
      actSelect.replaceChildren();
      const allActOpt = document.createElement('option');
      allActOpt.value = 'all';
      allActOpt.textContent = 'Toutes les activités';
      actSelect.appendChild(allActOpt);
      const scopedEntries = entriesDateFilter === 'all'
        ? state.entries
        : filterEntriesForList({
            entries: state.entries,
            categories: state.categories,
            dateFilter: entriesDateFilter,
            categoryFilter: 'all',
            activityFilter: 'all',
            searchQuery: '',
            todayDate: todayStr,
            selectedDate: entriesSelectedDate,
            dateFrom: entriesDateRangeStart,
            dateTo: entriesDateRangeEnd,
          });
      const scopedSaved = entriesDateFilter === 'all' ? state.activities : [];
      for (const actName of collectAvailableActivities(scopedEntries, scopedSaved)) {
        const opt = document.createElement('option');
        opt.value = actName;
        opt.textContent = actName;
        actSelect.appendChild(opt);
      }
      if (![...actSelect.options].some(o => o.value === entriesActivityFilter)) {
        entriesActivityFilter = 'all';
      }
      actSelect.value = entriesActivityFilter;
    }
    rebuildActivitySelectOptions();

    searchRow.append(searchInput, catSelect, actSelect);

    const metaFilterRow = node('div', 'entries-search-row entries-meta-filter-row');
    const tagSelect = document.createElement('select');
    tagSelect.className = 'entries-category-select';
    tagSelect.dataset.behaviorField = 'entries-tag-filter';
    tagSelect.setAttribute('aria-label', 'Filtrer par étiquette');
    buildDashboardTagOptions(tagSelect, false);
    if (![...tagSelect.options].some(o => o.value === entriesTagFilter)) {
      entriesTagFilter = 'all';
    }
    tagSelect.value = entriesTagFilter;

    const tagPhaseSelect = document.createElement('select');
    tagPhaseSelect.className = 'entries-category-select';
    tagPhaseSelect.dataset.behaviorField = 'entries-tag-phase-filter';
    tagPhaseSelect.setAttribute('aria-label', 'Filtrer par phase d’étiquette');
    buildDashboardPhaseOptions(tagPhaseSelect, false);
    tagPhaseSelect.value = entriesTagPhaseFilter;

    const milestoneSelect = document.createElement('select');
    milestoneSelect.className = 'entries-category-select';
    milestoneSelect.dataset.behaviorField = 'entries-milestone-filter';
    milestoneSelect.setAttribute('aria-label', 'Filtrer par jalon');
    buildDashboardMilestoneOptions(milestoneSelect, false);
    if (![...milestoneSelect.options].some(o => o.value === entriesMilestoneFilter)) {
      entriesMilestoneFilter = 'all';
    }
    milestoneSelect.value = entriesMilestoneFilter;

    const milestonePhaseSelect = document.createElement('select');
    milestonePhaseSelect.className = 'entries-category-select';
    milestonePhaseSelect.dataset.behaviorField = 'entries-milestone-phase-filter';
    milestonePhaseSelect.setAttribute('aria-label', 'Filtrer par phase de jalon');
    buildDashboardPhaseOptions(milestonePhaseSelect, false);
    milestonePhaseSelect.value = entriesMilestonePhaseFilter;

    metaFilterRow.append(tagSelect, tagPhaseSelect, milestoneSelect, milestonePhaseSelect);

    const displayPrefs = getEntriesDisplayPrefs();
    const displayToolbar = node('div', 'entries-display-toolbar');
    const splitMsLbl = document.createElement('label');
    splitMsLbl.className = 'display-toggle-check';
    const splitMsCb = document.createElement('input');
    splitMsCb.type = 'checkbox';
    splitMsCb.checked = displayPrefs.expandMilestones;
    splitMsCb.dataset.behaviorTarget = 'entries-expand-milestones';
    splitMsCb.onchange = () => {
      updateUiState({ entriesExpandMilestones: splitMsCb.checked });
      rerender();
    };
    splitMsLbl.append(splitMsCb, document.createTextNode('Afficher selon jalons'));

    const coalesceLbl = document.createElement('label');
    coalesceLbl.className = 'display-toggle-check';
    const coalesceCb = document.createElement('input');
    coalesceCb.type = 'checkbox';
    coalesceCb.checked = displayPrefs.coalesceSimilar;
    coalesceCb.dataset.behaviorTarget = 'entries-coalesce-toggle';
    coalesceCb.onchange = () => {
      updateUiState({ entriesCoalesceSimilar: coalesceCb.checked });
      rerender();
    };
    coalesceLbl.append(coalesceCb, document.createTextNode('Regrouper peu espacées'));

    const coalesceGapSel = document.createElement('select');
    coalesceGapSel.className = 'display-gap-select';
    coalesceGapSel.disabled = !displayPrefs.coalesceSimilar;
    coalesceGapSel.dataset.behaviorTarget = 'entries-coalesce-gap';
    coalesceGapSel.setAttribute('aria-label', 'Écart max entre sessions similaires');
    for (const gm of VALID_COALESCE_GAP_MINS) {
      const opt = document.createElement('option');
      opt.value = String(gm);
      opt.textContent = `≤ ${gm} min`;
      opt.selected = displayPrefs.coalesceMaxGapMins === gm;
      coalesceGapSel.appendChild(opt);
    }
    coalesceGapSel.onchange = () => {
      updateUiState({ entriesCoalesceMaxGapMins: Number(coalesceGapSel.value) || 15 });
      rerender();
    };
    attachTooltip(splitMsLbl, 'entries.expandMilestones');
    attachTooltip(coalesceLbl, 'entries.coalesce');
    attachTooltip(coalesceGapSel, 'entries.coalesceGap');
    displayToolbar.append(splitMsLbl, coalesceLbl, coalesceGapSel, createFeatureInfoButton('entries.info', 'Aide sur l’historique et le regroupement'));

    const filterRow = node('div', 'entries-filter-bar');
    const toggleWrap = node('div', 'entry-mode-toggle entries-filter-toggle');
    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = `mode-toggle-btn ${entriesDateFilter === 'all' ? 'active' : ''}`.trim();
    allBtn.dataset.behaviorTarget = 'entries-filter-all';
    allBtn.textContent = `Toutes (${state.entries.length})`;

    const todayBtn = document.createElement('button');
    todayBtn.type = 'button';
    todayBtn.className = `mode-toggle-btn ${entriesDateFilter === 'today' ? 'active' : ''}`.trim();
    todayBtn.dataset.behaviorTarget = 'entries-filter-today';
    todayBtn.textContent = `Aujourd’hui (${todayEntriesCount})`;

    const weekBtn = document.createElement('button');
    weekBtn.type = 'button';
    weekBtn.className = `mode-toggle-btn ${entriesDateFilter === '7d' ? 'active' : ''}`.trim();
    weekBtn.dataset.behaviorTarget = 'entries-filter-7d';
    weekBtn.textContent = '7 jours';

    toggleWrap.append(allBtn, todayBtn, weekBtn);

    const calendarWrap = node('div', 'entries-calendar-filter');
    const calendarDayLabel = node('label', 'entries-date-filter-field');
    calendarDayLabel.appendChild(node('span', 'muted', 'Jour :'));
    const calendarInput = document.createElement('input');
    calendarInput.type = 'date';
    calendarInput.className = 'entries-calendar-input';
    calendarInput.value = entriesSelectedDate;
    calendarInput.dataset.behaviorTarget = 'entries-calendar-date';
    calendarInput.setAttribute('aria-label', 'Choisir le jour à afficher');
    calendarDayLabel.appendChild(calendarInput);

    const rangeStartLabel = node('label', 'entries-date-filter-field');
    rangeStartLabel.appendChild(node('span', 'muted', 'Du :'));
    const rangeStartInput = document.createElement('input');
    rangeStartInput.type = 'date';
    rangeStartInput.className = 'entries-calendar-input entries-date-range-input';
    rangeStartInput.value = entriesDateRangeStart;
    rangeStartInput.dataset.behaviorTarget = 'entries-date-range-start';
    rangeStartInput.setAttribute('aria-label', 'Date de début de la période');
    rangeStartLabel.appendChild(rangeStartInput);

    const rangeEndLabel = node('label', 'entries-date-filter-field');
    rangeEndLabel.appendChild(node('span', 'muted', 'Au :'));
    const rangeEndInput = document.createElement('input');
    rangeEndInput.type = 'date';
    rangeEndInput.className = 'entries-calendar-input entries-date-range-input';
    rangeEndInput.value = entriesDateRangeEnd;
    rangeEndInput.dataset.behaviorTarget = 'entries-date-range-end';
    rangeEndInput.setAttribute('aria-label', 'Date de fin de la période');
    rangeEndLabel.appendChild(rangeEndInput);

    calendarWrap.append(calendarDayLabel, rangeStartLabel, rangeEndLabel);

    const filterActions = node('div', 'entries-filter-meta');
    const summarySpan = node('span', 'entries-today-total muted', '');
    const selectAllBtn = button('Tout sélectionner', 'small secondary', 'entries-select-all');
    const resetBtn = button('Réinitialiser', 'small secondary', 'entries-filter-reset');
    filterActions.append(summarySpan, selectAllBtn, resetBtn);

    filterRow.append(toggleWrap, calendarWrap, filterActions);

    const { details: entriesFiltersDetails, body: entriesFiltersBody } = createCollapsibleSubpanel({
      key: 'entries-filters',
      summaryText: 'Filtres & recherche',
      className: 'entries-filters-details',
      behaviorTarget: 'entries-filters-toggle',
    });
    entriesFiltersBody.append(searchRow, metaFilterRow, filterRow);
    cardBody.appendChild(entriesFiltersDetails);
    cardBody.appendChild(displayToolbar);

    const bulkBarHost = node('div', 'entries-bulk-bar-host');
    cardBody.appendChild(bulkBarHost);

    const listHost = node('div', 'entries-list-host');
    cardBody.appendChild(listHost);

    function getFilteredAndVisible() {
      const filteredAll = filterEntriesForList({
        entries: state.entries,
        categories: state.categories,
        tags: state.tags || [],
        milestones: state.milestones || [],
        dateFilter: entriesDateFilter,
        categoryFilter: entriesCategoryFilter,
        activityFilter: entriesActivityFilter,
        tagFilter: entriesTagFilter,
        tagPhaseFilter: entriesTagPhaseFilter,
        milestoneFilter: entriesMilestoneFilter,
        milestonePhaseFilter: entriesMilestonePhaseFilter,
        searchQuery: entriesSearchQuery,
        todayDate: todayStr,
        selectedDate: entriesSelectedDate,
        dateFrom: entriesDateRangeStart,
        dateTo: entriesDateRangeEnd,
      });
      const hasCustomFilter = Boolean(
        entriesSearchQuery.trim()
        || entriesCategoryFilter !== 'all'
        || entriesActivityFilter !== 'all'
        || entriesTagFilter !== 'all'
        || entriesTagPhaseFilter !== 'all'
        || entriesMilestoneFilter !== 'all'
        || entriesMilestonePhaseFilter !== 'all'
        || entriesDateFilter !== 'all'
      );
      const visibleBase = (!hasCustomFilter && !entriesShowAllUnfiltered)
        ? filteredAll.slice(0, 20)
        : filteredAll;
      const prefs = getEntriesDisplayPrefs();
      const coalesced = prefs.coalesceSimilar
        ? coalesceNearbyEntries(visibleBase, {
            maxGapMins: prefs.coalesceMaxGapMins,
            matchCategory: true,
            preserveOrder: 'desc',
          })
        : visibleBase;
      const displayRows = prefs.expandMilestones
        ? expandEntriesByMilestones(coalesced, state.milestones || [])
        : coalesced.map(item => ({
            kind: 'entry',
            key: item.groupKey || item.id,
            entry: item,
            parentEntry: item,
            isMilestoneSplit: false,
          }));
      return { filteredAll, visibleEntries: visibleBase, displayRows, hasCustomFilter };
    }

    function updateFilterButtonsState() {
      allBtn.classList.toggle('active', entriesDateFilter === 'all');
      todayBtn.classList.toggle('active', entriesDateFilter === 'today');
      weekBtn.classList.toggle('active', entriesDateFilter === '7d');
    }

    function renderBulkBar(visibleEntries) {
      bulkBarHost.replaceChildren();
      const selectedVisible = visibleEntries.filter(e => selectedEntryIds.has(e.id));
      if (!selectedVisible.length) return;

      const selectedMins = selectedVisible.reduce((sum, e) => sum + (Number(e.mins) || 0), 0);
      const bar = node('div', 'entries-bulk-bar');
      bar.dataset.entriesBulkBar = 'true';

      const countInfo = node(
        'span',
        'entries-bulk-count',
        `${selectedVisible.length} sélectionnée${selectedVisible.length > 1 ? 's' : ''} · ${formatDuration(selectedMins)}`
      );

      const controls = node('div', 'entries-bulk-controls');
      const bulkCatSelect = document.createElement('select');
      bulkCatSelect.className = 'entries-bulk-cat-select';
      bulkCatSelect.dataset.behaviorField = 'entries-bulk-category';
      bulkCatSelect.setAttribute('aria-label', 'Nouvelle catégorie pour la sélection');
      const noneOpt = document.createElement('option');
      noneOpt.value = '';
      noneOpt.textContent = 'Sans catégorie';
      bulkCatSelect.appendChild(noneOpt);
      for (const cat of state.categories) {
        const opt = document.createElement('option');
        opt.value = cat.id;
        opt.textContent = formatCategoryPath(state.categories, cat.id);
        bulkCatSelect.appendChild(opt);
      }
      if (!entriesBulkTargetCatId && state.categories[0]?.id) {
        entriesBulkTargetCatId = state.categories[0].id;
      }
      if ([...bulkCatSelect.options].some(o => o.value === entriesBulkTargetCatId)) {
        bulkCatSelect.value = entriesBulkTargetCatId;
      }
      bulkCatSelect.onchange = () => {
        entriesBulkTargetCatId = bulkCatSelect.value;
      };

      const moveBtn = button('Déplacer', 'small secondary', 'entries-bulk-move');
      moveBtn.onclick = () => {
        handleUpdateEntriesGroupCategory(
          selectedVisible.map(e => e.id),
          bulkCatSelect.value || null
        );
      };

      const delGroupBtn = button(`Supprimer (${selectedVisible.length})`, 'small danger', 'entries-bulk-delete');
      delGroupBtn.onclick = () => {
        handleDeleteEntriesGroup(selectedVisible.map(e => e.id));
      };

      const clearBtn = button('Désélectionner', 'small secondary', 'entries-bulk-clear');
      clearBtn.onclick = () => {
        for (const e of visibleEntries) {
          selectedEntryIds.delete(e.id);
        }
        renderEntriesList();
      };

      controls.append(bulkCatSelect, moveBtn, delGroupBtn, clearBtn);
      bar.append(countInfo, controls);
      bulkBarHost.appendChild(bar);
    }

    function renderEntriesList() {
      updateFilterButtonsState();
      const { filteredAll, visibleEntries, displayRows, hasCustomFilter } = getFilteredAndVisible();

      if (
        entriesDateFilter === 'today'
        && entriesCategoryFilter === 'all'
        && entriesActivityFilter === 'all'
        && entriesTagFilter === 'all'
        && entriesTagPhaseFilter === 'all'
        && entriesMilestoneFilter === 'all'
        && entriesMilestonePhaseFilter === 'all'
        && !entriesSearchQuery.trim()
      ) {
        const todaySummary = buildTodaySummary({
          entries: state.entries,
          categories: state.categories,
          refDate: todayStr,
        });
        summarySpan.textContent = `Total du jour : ${todaySummary.formattedRecorded}`;
      } else {
        const { primaryEntries: filteredPrimary, observationEntries: filteredObs } = partitionEntriesByKind(filteredAll);
        const totalFilteredMins = filteredPrimary.reduce((sum, e) => sum + (Number(e.mins) || 0), 0);
        const obsSuffix = filteredObs.length
          ? ` (+ ${filteredObs.length} obs. app)`
          : '';
        summarySpan.textContent = `${filteredAll.length} session${filteredAll.length > 1 ? 's' : ''} · ${formatDuration(totalFilteredMins)}${obsSuffix}`;
      }

      resetBtn.hidden = !hasCustomFilter;

      const visibleIds = visibleEntries.map(e => e.id);
      const allVisibleSelected = visibleIds.length > 0 && visibleIds.every(id => selectedEntryIds.has(id));
      selectAllBtn.hidden = visibleEntries.length === 0;
      selectAllBtn.textContent = allVisibleSelected
        ? 'Tout désélectionner'
        : `Tout sélectionner (${visibleEntries.length})`;
      selectAllBtn.onclick = () => {
        if (allVisibleSelected) {
          for (const id of visibleIds) selectedEntryIds.delete(id);
        } else {
          for (const id of visibleIds) selectedEntryIds.add(id);
        }
        renderEntriesList();
      };

      renderBulkBar(visibleEntries);
      listHost.replaceChildren();

      if (!displayRows.length) {
        listHost.appendChild(
          node(
            'p',
            'empty',
            hasCustomFilter
              ? 'Aucune session ne correspond aux filtres sélectionnés.'
              : 'Aucune session enregistrée.'
          )
        );
        return;
      }

      for (const rowSpec of displayRows) {
        const e = rowSpec.entry;
        const realEntryIds = e.isCoalesced && Array.isArray(e.mergedEntryIds) && e.mergedEntryIds.length
          ? e.mergedEntryIds
          : [e.id];
        const isSelected = realEntryIds.some(id => selectedEntryIds.has(id));
        const r = node(
          'div',
          `entry-row${isSelected ? ' is-selected' : ''}${rowSpec.isMilestoneSplit ? ' is-milestone-split' : ''}${e.isCoalesced ? ' is-coalesced' : ''}`
        );
        r.dataset.entryId = e.id;
        r.dataset.entryRowKey = rowSpec.key || e.id;

        const rowLead = node('div', 'entry-row-lead');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'entry-select-checkbox';
        checkbox.checked = isSelected;
        checkbox.dataset.behaviorField = 'entry-select';
        checkbox.dataset.entryId = e.id;
        checkbox.setAttribute('aria-label', `Sélectionner ${e.activity}`);
        checkbox.onchange = () => {
          for (const rid of realEntryIds) {
            if (checkbox.checked) selectedEntryIds.add(rid);
            else selectedEntryIds.delete(rid);
          }
          r.classList.toggle('is-selected', checkbox.checked);
          const { visibleEntries: curVisible } = getFilteredAndVisible();
          const curIds = curVisible.map(item => item.id);
          const allSel = curIds.length > 0 && curIds.every(id => selectedEntryIds.has(id));
          selectAllBtn.textContent = allSel ? 'Tout désélectionner' : `Tout sélectionner (${curIds.length})`;
          renderBulkBar(curVisible);
        };

        const info = node('div', 'entry-row-info');
        const headerRow = node('div', 'entry-header');
        headerRow.appendChild(node('strong', null, e.activity));
        headerRow.appendChild(createCategoryBadge(e.categoryId, state.categories, { showPath: true, size: 'small' }));
        if (rowSpec.isMilestoneSplit && rowSpec.milestoneAttachment) {
          const msBadge = node(
            'span',
            'entry-milestone-split-badge',
            `Jalon ${rowSpec.milestoneIndex + 1}/${rowSpec.milestoneTotal} · ${rowSpec.milestoneAttachment.phaseLabel} : ${rowSpec.milestoneAttachment.label}${rowSpec.milestoneAttachment.atTime ? ` (${rowSpec.milestoneAttachment.atTime})` : ''}`
          );
          msBadge.dataset.entryMilestoneSplitBadge = 'true';
          headerRow.appendChild(msBadge);
        }
        info.appendChild(headerRow);

        const meta = node('div', 'entry-meta');
        const asyncSuffix = e.isAsync
          ? (e.parallelWith ? ` · En parallèle (avec « ${e.parallelWith} »)` : ' · En parallèle')
          : '';
        const obsEntry = isAppObservationEntry(e);
        const appUsageSuffix = e.appUsage
          ? ' · Temps actif app'
          : (obsEntry ? ' · Observation app' : '');
        meta.appendChild(document.createTextNode(`${e.date} · ${e.start}–${e.end} · ${formatDuration(e.mins, { durationSecs: e.durationSecs })}${asyncSuffix}${appUsageSuffix}`));
        if (hasEntryGeoLocations(e)) {
          const { startLocation, endLocation, locations } = resolveEntryGeoLocations(e);
          const displayLoc = locations[0] || startLocation || endLocation;
          const mapJumpBtn = document.createElement('button');
          mapJumpBtn.type = 'button';
          mapJumpBtn.className = 'entry-geo-link';
          mapJumpBtn.dataset.behaviorTarget = 'entry-open-map';
          const suffix = locations.length > 2 ? ` (${locations.length} pts)` : (startLocation && endLocation ? ' (D→A)' : (endLocation ? ' (Arrêt)' : ''));
          mapJumpBtn.textContent = `📍 ${formatCoordinates(displayLoc, 3)}${suffix}`;
          mapJumpBtn.title = 'Voir cette session sur la carte';
          mapJumpBtn.onclick = () => {
            const mapModel = buildActivityMapModel({
              entries: state.entries,
              categories: state.categories,
              ...getMapPeriodProps(),
              categoryFilter: 'all',
              pointTypeFilter: 'all',
              pathMaxGapMins: mapPathMaxGapMins,
            });
            const matchedCluster = mapModel.clusters.find(cl => cl.entries.some(item => item.id === e.id));
            if (!matchedCluster) {
              mapPeriodFilter = 'all';
              updateUiState({ mapPeriodFilter: 'all' });
            }
            mapCategoryFilter = 'all';
            mapPointTypeFilter = 'all';
            mapSelectedPathId = null;
            mapSelectedDayDate = null;
            mapSelectedDayPeriodId = null;
            mapStepMode = false;
            mapStepIndex = 0;
            mapStepOccurrenceId = null;
            stopMapStepPlayback();
            mapFocusClusterId = matchedCluster?.id || null;
            routeManager.navigate('dashboard');
            rerender();
          };
          meta.appendChild(mapJumpBtn);

          const extUrl = buildGoogleMapsUrl(startLocation, endLocation, locations);
          if (extUrl) {
            const extAnchor = document.createElement('a');
            extAnchor.href = extUrl;
            extAnchor.target = '_blank';
            extAnchor.rel = 'noopener noreferrer';
            extAnchor.className = 'entry-geo-ext-link';
            extAnchor.textContent = 'Maps ↗';
            extAnchor.title = 'Ouvrir dans Google Maps';
            meta.appendChild(extAnchor);
          }

          const distMeters = computeEntryDistanceMeters(e);
          const threshold = state.entryDistanceThresholdMeters ?? 50;
          if (distMeters > threshold) {
            const speedKmh = computeEntrySpeedKmh(e, distMeters);
            const distText = distMeters >= 1000 ? `${(distMeters / 1000).toFixed(1)} km` : `${distMeters} m`;
            const speedBadge = document.createElement('span');
            speedBadge.className = 'entry-distance-speed-badge';
            speedBadge.textContent = ` · 📏 ${distText} · ⚡ Vitesse : ${speedKmh} km/h`;
            attachTooltip(
              speedBadge,
              `Distance parcourue (${distMeters} m > seuil ${threshold} m) et vitesse moyenne estimée (${speedKmh} km/h)`
            );
            meta.appendChild(speedBadge);
          }
        }
        info.appendChild(meta);

        const entryPauseSummary = computePauseSummary(e.pauseHistory, { pausedMs: e.pausedMs });
        if (entryPauseSummary.totalPausedMs > 0 || (Array.isArray(e.pauseHistory) && e.pauseHistory.length > 0)) {
          const pauseNote = node('div', 'entry-meta entry-pause-history-note');
          pauseNote.dataset.entryPauseNote = 'true';
          const parts = [];
          if (entryPauseSummary.totalPausedMs > 0) {
            parts.push(
              `⏸ Pause : ${formatDuration(entryPauseSummary.totalPausedMins, { durationSecs: entryPauseSummary.totalPausedSecs })}`
            );
          }
          if (entryPauseSummary.intervals.length > 0) {
            const intervalLabels = entryPauseSummary.intervals.map(iv => (
              `${formatPauseTimestamp(iv.startTs)}→${iv.endTs ? formatPauseTimestamp(iv.endTs) : 'En cours'} (${clock(iv.durationSecs)})`
            ));
            parts.push(
              entryPauseSummary.totalPausedMs > 0
                ? `(${intervalLabels.join(', ')})`
                : `⏸ Pauses (${entryPauseSummary.intervals.length}) : ${intervalLabels.join(', ')}`
            );
          }
          pauseNote.appendChild(document.createTextNode(parts.join(' ')));
          info.appendChild(pauseNote);
        }

        const matchedSavedForEntry = findSavedActivityMatch(state.activities, {
          label: e.activity,
          categoryId: e.categoryId ?? null,
        });
        const entryContentNote = renderActivityContentPreview({
          content: e.content || matchedSavedForEntry?.content || '',
          startContent: '',
          endContent: '',
        }, {
          className: 'entry-meta entry-content-note activity-content-preview',
        });
        if (entryContentNote) info.appendChild(entryContentNote);

        if (e.date === todayStr || (e.endDate && e.endDate === todayStr)) {
          const entryAutoCmp = buildAutomaticSessionComparison({
            entries: state.entries,
            categories: state.categories,
            targetEntry: e,
            refDate: todayStr,
          });
          if (entryAutoCmp.hasComparison) {
            const cmpNote = node('div', 'entry-meta entry-auto-compare-note', `⇄ ${entryAutoCmp.compactText}`);
            cmpNote.dataset.entryAutoComparison = 'true';
            info.appendChild(cmpNote);
          }
        }

        if (Array.isArray(e.navigationContext) && e.navigationContext.length > 0) {
          const navNote = node('div', 'entry-meta entry-nav-context-note');
          navNote.appendChild(document.createTextNode('Contexte web : '));
          e.navigationContext.slice(0, 3).forEach((ctxItem, idx) => {
            if (idx > 0) navNote.appendChild(document.createTextNode(' · '));
            const safeUrl = sanitizeContextUrl(ctxItem?.url);
            const label = ctxItem?.domain || ctxItem?.title || extractNavigationDomain(safeUrl) || 'Visite';
            if (safeUrl) {
              const link = document.createElement('a');
              link.href = safeUrl;
              link.target = '_blank';
              link.rel = 'noopener noreferrer';
              link.className = 'entry-nav-context-link';
              link.textContent = label;
              navNote.appendChild(link);
            } else {
              navNote.appendChild(document.createTextNode(label));
            }
          });
          if (e.navigationContext.length > 3) {
            navNote.appendChild(document.createTextNode(` (+${e.navigationContext.length - 3})`));
          }
          info.appendChild(navNote);
        }

        if (e.isCoalesced) {
          const coalRow = node('div', 'entry-coalesced-meta');
          coalRow.appendChild(
            node(
              'span',
              null,
              `Regroupé : ${e.mergedCount} sessions · pauses ${formatDuration(e.totalGapMins)}`
            )
          );
          const coalKey = `entries:${e.groupKey}`;
          const isCoalOpen = expandedCoalescedGroupKeys.has(coalKey);
          const coalBtn = button(
            isCoalOpen ? '▾ Masquer détails' : '▸ Voir détails',
            'small secondary',
            'entries-coalesce-expand'
          );
          coalBtn.onclick = () => {
            if (expandedCoalescedGroupKeys.has(coalKey)) expandedCoalescedGroupKeys.delete(coalKey);
            else expandedCoalescedGroupKeys.add(coalKey);
            renderEntriesList();
          };
          coalRow.appendChild(coalBtn);
          info.appendChild(coalRow);
          if (isCoalOpen) {
            const cList = node('div', 'entry-coalesced-children');
            for (const ch of (e.mergedEntries || [])) {
              const chRow = node('div', 'entry-coalesced-child-row');
              chRow.append(
                node('span', null, `${ch.start}–${ch.end} · ${ch.activity}`),
                node('strong', null, formatDuration(ch.mins, { durationSecs: ch.durationSecs }))
              );
              cList.appendChild(chRow);
            }
            info.appendChild(cList);
          }
        }

        const entryMetaTokensNode = renderEntryMetaTokens({
          entry: e,
          compact: false,
          onRemoveTag: e.isCoalesced ? null : (item) => {
            handleUpdateEntryMeta(e.id, { tags: removeEntryTagRef(e.tags || [], item.tagId, item.phase) }, 'Retrait d’étiquette');
          },
          onRemoveMilestone: e.isCoalesced ? null : (ms) => {
            handleUpdateEntryMeta(e.id, { milestones: removeEntryMilestone(e.milestones || [], ms.id || ms.milestoneId, ms.phase) }, 'Retrait de jalon');
          },
        });
        if (entryMetaTokensNode) info.appendChild(entryMetaTokensNode);

        const entryRefCmpNode = renderReferenceComparisonList({ targetEntry: e, compact: true });
        if (entryRefCmpNode) info.appendChild(entryRefCmpNode);

        if (!e.isCoalesced && entriesQuickAttachId === e.id) {
          const quickDrawer = node('div', 'picker-panel entry-quick-attach-drawer');
          quickDrawer.dataset.entryQuickAttach = e.id;
          const quickPicker = renderTagAndMilestonePicker({
            title: `Étiquettes & Jalons — « ${e.activity} »`,
            tagsValue: e.tags || [],
            milestonesValue: e.milestones || [],
            defaultPhase: TAG_PHASES.PENDANT,
            onChange: ({ tags, milestones }) => {
              handleUpdateEntryMeta(e.id, { tags, milestones }, 'Étiquettes & Jalons');
            },
          });
          const quickRefPanel = renderReferenceLinksPanel({
            targetId: e.id,
            activity: e.activity,
            referenceLinksValue: e.referenceLinks || [],
            isReferenceValue: Boolean(e.isReference),
            referencePhasesValue: e.referencePhases || [],
            showMarkAsReference: true,
            defaultPhase: 'pendant',
            targetEntry: e,
            onChangeLinks: (referenceLinks) => {
              handleUpdateEntryMeta(e.id, { referenceLinks }, 'Temps de référence');
            },
            onChangeReferenceFlags: ({ isReference, referencePhases }) => {
              handleUpdateEntryMeta(e.id, { isReference, referencePhases }, 'Marquer référence');
            },
          });
          quickDrawer.append(quickPicker, quickRefPanel);
          info.appendChild(quickDrawer);
        }

        rowLead.append(checkbox, info);

        const rowActions = node('div', 'entry-row-actions');
        const bounds = resolveEntryTimeBounds(e);
        const canSplit = !e.isCoalesced && bounds.valid && bounds.totalMins >= 2;
        const splitBtn = iconActionButton({
          svgMarkup: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>',
          ariaLabel: 'Couper',
          title: e.isCoalesced
            ? 'Session regroupée (affichez en mode individuel pour couper)'
            : (canSplit ? 'Couper cette session en deux activités' : 'Session trop courte pour être coupée (minimum 2 minutes)'),
          kind: 'small secondary',
          behaviorTarget: 'entry-split',
        });
        splitBtn.disabled = !canSplit;
        splitBtn.onclick = () => openEntrySplitModal(e.id);

        const attachBtn = iconActionButton({
          svgMarkup: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>',
          ariaLabel: 'Étiquettes, jalons & références',
          title: 'Associer étiquettes, jalons et temps de référence',
          kind: `small ${entriesQuickAttachId === e.id ? 'active' : 'secondary'}`,
          behaviorTarget: 'entry-attach-meta',
        });
        attachBtn.disabled = Boolean(e.isCoalesced);
        attachBtn.onclick = () => {
          entriesQuickAttachId = entriesQuickAttachId === e.id ? null : e.id;
          renderEntriesList();
        };

        const compareBtn = iconActionButton({
          svgMarkup: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
          ariaLabel: 'Comparer',
          title: 'Comparer avec hier à la même heure ou la moyenne',
          kind: 'small secondary',
          behaviorTarget: 'entry-compare',
        });
        compareBtn.onclick = () => {
          compareActivityFilter = e.activity;
          compareTargetEntryId = e.id;
          routeManager.navigate('dashboard');
          rerender();
        };

        const edit = iconActionButton({
          svgMarkup: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
          ariaLabel: 'Modifier',
          title: 'Modifier cette entrée',
          kind: 'small secondary',
          behaviorTarget: 'entry-edit',
        });
        edit.onclick = () => {
          routeManager.navigate('entry');
          state.editingEntryId = e.id;
          rerender();
          root.querySelector('.entry-form')?.scrollIntoView?.({ behavior: 'smooth' });
        };

        const del = iconActionButton({
          svgMarkup: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>',
          ariaLabel: 'Supprimer',
          title: 'Supprimer cette entrée',
          kind: 'small danger',
          behaviorTarget: 'entry-delete',
        });
        del.onclick = async () => {
          if (e.isCoalesced && realEntryIds.length > 1) {
            await handleDeleteEntriesGroup(realEntryIds);
            return;
          }
          recordUndoCheckpoint(`Suppression « ${e.activity} »`);
          const trashRec = recordDeletedItem({ kind: TRASH_ITEM_KINDS.ENTRY, item: e });
          state.entries = state.entries.filter(x => x.id !== e.id);
          selectedEntryIds.delete(e.id);
          syncCollectionRefsToStateManager();
          await persist();
          trackEvent('time_entry_deleted');
          errorManager.notifySuccess(
            'Entrée supprimée.',
            6000,
            trashRec
              ? {
                  action: {
                    label: 'Annuler',
                    behaviorTarget: 'notice-undo-delete',
                    onAction: () => handleRestoreDeletedItem(trashRec.id),
                  },
                }
              : {}
          );
          rerender();
        };

        rowActions.append(attachBtn, splitBtn, compareBtn, edit, del);
        r.append(rowLead, rowActions);
        listHost.appendChild(r);
      }

      if (!hasCustomFilter && filteredAll.length > 20) {
        const showMoreBtn = button(
          entriesShowAllUnfiltered
            ? 'Afficher les 20 dernières'
            : `Voir toutes les entrées (${filteredAll.length})`,
          'small secondary entries-show-all-btn',
          'entries-show-all'
        );
        showMoreBtn.onclick = () => {
          entriesShowAllUnfiltered = !entriesShowAllUnfiltered;
          renderEntriesList();
        };
        listHost.appendChild(showMoreBtn);
      }
    }

    searchInput.addEventListener('input', () => {
      entriesSearchQuery = searchInput.value;
      renderEntriesList();
    });
    catSelect.addEventListener('change', () => {
      entriesCategoryFilter = catSelect.value || 'all';
      renderEntriesList();
    });
    actSelect.addEventListener('change', () => {
      entriesActivityFilter = actSelect.value || 'all';
      renderEntriesList();
    });
    tagSelect.addEventListener('change', () => {
      entriesTagFilter = tagSelect.value || 'all';
      renderEntriesList();
    });
    tagPhaseSelect.addEventListener('change', () => {
      entriesTagPhaseFilter = tagPhaseSelect.value || 'all';
      renderEntriesList();
    });
    milestoneSelect.addEventListener('change', () => {
      entriesMilestoneFilter = milestoneSelect.value || 'all';
      renderEntriesList();
    });
    milestonePhaseSelect.addEventListener('change', () => {
      entriesMilestonePhaseFilter = milestonePhaseSelect.value || 'all';
      renderEntriesList();
    });
    function syncDateRangeInputs(changedInput = null) {
      if (rangeStartInput.value && rangeEndInput.value && rangeStartInput.value > rangeEndInput.value) {
        if (changedInput === rangeStartInput) {
          rangeEndInput.value = rangeStartInput.value;
        } else {
          rangeStartInput.value = rangeEndInput.value;
        }
      }
      rangeStartInput.max = rangeEndInput.value || '';
      rangeEndInput.min = rangeStartInput.value || '';
      entriesDateRangeStart = rangeStartInput.value || '';
      entriesDateRangeEnd = rangeEndInput.value || '';
    }

    function applyDateRangeFilter(changedInput) {
      syncDateRangeInputs(changedInput);
      entriesSelectedDate = '';
      calendarInput.value = '';
      entriesDateFilter = (entriesDateRangeStart || entriesDateRangeEnd) ? 'range' : 'all';
      rebuildActivitySelectOptions();
      renderEntriesList();
    }

    calendarInput.addEventListener('change', () => {
      entriesSelectedDate = calendarInput.value || '';
      entriesDateRangeStart = '';
      entriesDateRangeEnd = '';
      rangeStartInput.value = '';
      rangeEndInput.value = '';
      syncDateRangeInputs();
      entriesDateFilter = entriesSelectedDate ? 'selected' : 'all';
      rebuildActivitySelectOptions();
      renderEntriesList();
    });
    rangeStartInput.addEventListener('change', () => applyDateRangeFilter(rangeStartInput));
    rangeEndInput.addEventListener('change', () => applyDateRangeFilter(rangeEndInput));
    syncDateRangeInputs();

    allBtn.onclick = () => {
      entriesDateFilter = 'all';
      entriesSelectedDate = '';
      entriesDateRangeStart = '';
      entriesDateRangeEnd = '';
      calendarInput.value = '';
      rangeStartInput.value = '';
      rangeEndInput.value = '';
      syncDateRangeInputs();
      rebuildActivitySelectOptions();
      renderEntriesList();
    };
    todayBtn.onclick = () => {
      entriesDateFilter = 'today';
      entriesSelectedDate = '';
      entriesDateRangeStart = '';
      entriesDateRangeEnd = '';
      calendarInput.value = '';
      rangeStartInput.value = '';
      rangeEndInput.value = '';
      syncDateRangeInputs();
      rebuildActivitySelectOptions();
      renderEntriesList();
    };
    weekBtn.onclick = () => {
      entriesDateFilter = '7d';
      entriesSelectedDate = '';
      entriesDateRangeStart = '';
      entriesDateRangeEnd = '';
      calendarInput.value = '';
      rangeStartInput.value = '';
      rangeEndInput.value = '';
      syncDateRangeInputs();
      rebuildActivitySelectOptions();
      renderEntriesList();
    };
    resetBtn.onclick = () => {
      entriesDateFilter = 'all';
      entriesSelectedDate = '';
      entriesDateRangeStart = '';
      entriesDateRangeEnd = '';
      calendarInput.value = '';
      rangeStartInput.value = '';
      rangeEndInput.value = '';
      syncDateRangeInputs();
      entriesCategoryFilter = 'all';
      entriesActivityFilter = 'all';
      entriesTagFilter = 'all';
      entriesTagPhaseFilter = 'all';
      entriesMilestoneFilter = 'all';
      entriesMilestonePhaseFilter = 'all';
      entriesSearchQuery = '';
      searchInput.value = '';
      catSelect.value = 'all';
      tagSelect.value = 'all';
      tagPhaseSelect.value = 'all';
      milestoneSelect.value = 'all';
      milestonePhaseSelect.value = 'all';
      rebuildActivitySelectOptions();
      actSelect.value = 'all';
      renderEntriesList();
    };

    renderEntriesList();
    return c;
  }

  function getDashboardConfig() {
    return normalizeDashboardConfig(state.uiState?.dashboardConfig);
  }

  function setDashboardConfig(nextConfig) {
    recordUndoCheckpoint('Tableau de bord');
    updateUiState({ dashboardConfig: normalizeDashboardConfig(nextConfig) });
  }

  function getDashboardCustomRange() {
    return {
      start: state.customStart || state.uiState?.customStart || null,
      end: state.customEnd || state.uiState?.customEnd || null,
    };
  }

  function getMapPeriodProps() {
    return {
      period: state.period,
      periodFilter: mapPeriodFilter,
      customRange: getDashboardCustomRange(),
      mapCustomRange: {
        start: mapCustomStart,
        end: mapCustomEnd,
      },
    };
  }

  function stopMapStepPlayback() {
    mapStepPlaying = false;
    if (mapStepPlayTimer) {
      clearInterval(mapStepPlayTimer);
      mapStepPlayTimer = null;
    }
  }

  function startMapStepPlayback(stepsCount) {
    stopMapStepPlayback();
    if (stepsCount <= 1) return;
    mapStepPlaying = true;
    mapStepPlayTimer = setInterval(() => {
      if (destroyed || !mapStepMode || state.tab !== 'dashboard') {
        stopMapStepPlayback();
        return;
      }
      if (mapStepIndex + 1 < stepsCount) {
        mapStepIndex += 1;
        rerender();
      } else {
        stopMapStepPlayback();
        rerender();
      }
    }, 1800);
  }

  function getTimerDelaySecs() {
    return Math.max(0, Math.min(43200, Math.round(Number(state.uiState?.timerDelaySecs) || 0)));
  }

  function syncAllDelayBarsDom(delaySecs = getTimerDelaySecs(), skipCustomInputEl = null) {
    const clamped = Math.max(0, Math.min(43200, Math.round(Number(delaySecs) || 0)));
    root.querySelectorAll('[data-delay-bar]').forEach((bar) => {
      bar.querySelectorAll('[data-behavior-target="timer-delay-preset"]').forEach((btn) => {
        const isActive = Number(btn.dataset.delaySecs) === clamped;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
      });

      const statusEl = bar.querySelector('[data-delay-active-label]');
      if (statusEl) {
        statusEl.textContent = clamped > 0 ? `Retard actif : -${formatDelayLabel(clamped)}` : 'Démarrage immédiat';
        statusEl.classList.toggle('is-delayed', clamped > 0);
      }

      const customValEl = bar.querySelector('[data-behavior-target="timer-delay-custom-value"]');
      const customUnitEl = bar.querySelector('[data-behavior-target="timer-delay-custom-unit"]');
      if (customValEl && customValEl !== skipCustomInputEl && customUnitEl) {
        if (clamped === 0) {
          customValEl.value = '';
        } else if (clamped >= 60 && clamped % 60 === 0) {
          customUnitEl.value = 'min';
          customValEl.value = String(clamped / 60);
        } else {
          customUnitEl.value = 's';
          customValEl.value = String(clamped);
        }
      }
    });
  }

  function renderDelayShortcutBar({ title = 'Retard au démarrage', compact = false } = {}) {
    const currentDelay = getTimerDelaySecs();
    const wrap = node('div', `timer-delay-bar${compact ? ' is-compact' : ''}`);
    wrap.dataset.delayBar = 'true';

    const head = node('div', 'timer-delay-bar-head');
    head.appendChild(node('span', 'timer-delay-bar-title', title));
    const statusBadge = node(
      'span',
      `timer-delay-active-label${currentDelay > 0 ? ' is-delayed' : ''}`,
      currentDelay > 0 ? `Retard actif : -${formatDelayLabel(currentDelay)}` : 'Démarrage immédiat'
    );
    statusBadge.dataset.delayActiveLabel = 'true';
    head.appendChild(statusBadge);
    wrap.appendChild(head);

    const presetsRow = node('div', 'timer-delay-presets');
    for (const preset of [
      { secs: 0, label: 'Maintenant' },
      { secs: 10, label: '10 s' },
      { secs: 30, label: '30 s' },
      { secs: 60, label: '1 min' },
      { secs: 120, label: '2 min' },
      { secs: 300, label: '5 min' },
      { secs: 600, label: '10 min' },
      { secs: 900, label: '15 min' },
      { secs: 1800, label: '30 min' },
    ]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isActive = currentDelay === preset.secs;
      btn.className = `timer-delay-btn${isActive ? ' is-active' : ''}`;
      btn.dataset.behaviorTarget = 'timer-delay-preset';
      btn.dataset.delaySecs = String(preset.secs);
      btn.setAttribute('aria-pressed', String(isActive));
      btn.textContent = preset.label;
      btn.onclick = () => {
        updateUiState({ timerDelaySecs: preset.secs });
        syncAllDelayBarsDom(preset.secs);
      };
      presetsRow.appendChild(btn);
    }

    const customWrap = node('div', 'timer-delay-custom');
    const customInput = document.createElement('input');
    customInput.type = 'number';
    customInput.min = '0';
    customInput.max = '720';
    customInput.step = '1';
    customInput.placeholder = 'Perso';
    customInput.className = 'timer-delay-custom-input';
    customInput.dataset.behaviorTarget = 'timer-delay-custom-value';
    customInput.setAttribute('aria-label', 'Durée personnalisée de retard au démarrage');

    const unitSelect = document.createElement('select');
    unitSelect.className = 'timer-delay-custom-unit';
    unitSelect.dataset.behaviorTarget = 'timer-delay-custom-unit';
    unitSelect.setAttribute('aria-label', 'Unité du retard personnalisé');
    for (const [val, txt] of [['s', 's'], ['min', 'min']]) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = txt;
      unitSelect.appendChild(opt);
    }

    if (currentDelay > 0) {
      if (currentDelay >= 60 && currentDelay % 60 === 0) {
        unitSelect.value = 'min';
        customInput.value = String(currentDelay / 60);
      } else {
        unitSelect.value = 's';
        customInput.value = String(currentDelay);
      }
    }

    const applyCustomDelay = () => {
      const rawVal = Math.max(0, Math.round(Number(customInput.value) || 0));
      const multiplier = unitSelect.value === 'min' ? 60 : 1;
      const nextSecs = Math.min(43200, rawVal * multiplier);
      updateUiState({ timerDelaySecs: nextSecs });
      syncAllDelayBarsDom(nextSecs, customInput);
    };

    customInput.addEventListener('input', applyCustomDelay);
    unitSelect.addEventListener('change', applyCustomDelay);

    customWrap.append(customInput, unitSelect);
    wrap.append(presetsRow, customWrap);
    return wrap;
  }

  function getDashboardCategoryFilter() {
    return state.uiState?.dashboardCategoryFilter || 'all';
  }

  function getDashboardActivityFilter() {
    return state.uiState?.dashboardActivityFilter || 'all';
  }

  function getDashboardTagFilter() {
    return state.uiState?.dashboardTagFilter || 'all';
  }

  function getDashboardTagPhaseFilter() {
    return state.uiState?.dashboardTagPhaseFilter || 'all';
  }

  function getDashboardMilestoneFilter() {
    return state.uiState?.dashboardMilestoneFilter || 'all';
  }

  function getDashboardMilestonePhaseFilter() {
    return state.uiState?.dashboardMilestonePhaseFilter || 'all';
  }

  function getDashboardTimeFilter() {
    return state.uiState?.dashboardTimeFilter || 'all';
  }

  function getDashboardTimeToleranceMins() {
    const raw = state.uiState?.dashboardTimeToleranceMins;
    const n = Number(raw);
    return Number.isFinite(n) && raw !== null && raw !== '' ? Math.max(0, Math.min(360, Math.round(n))) : 30;
  }

  function buildDashboardTimeFilterControl({
    value = 'all',
    toleranceMins = 30,
    includeGlobalOption = false,
    selectClass = 'dashboard-inline-select',
    selectTarget = 'dashboard-time-filter',
    exactTarget = 'dashboard-time-exact',
    toleranceTarget = 'dashboard-time-tolerance',
    ariaLabel = 'Filtrer par heure de la journée',
    onChange = null,
  } = {}) {
    const wrap = node('div', 'dashboard-time-filter-group');

    const presetSelect = document.createElement('select');
    presetSelect.className = selectClass;
    presetSelect.dataset.behaviorTarget = selectTarget;
    presetSelect.setAttribute('aria-label', ariaLabel);

    if (includeGlobalOption) {
      const globalOpt = document.createElement('option');
      globalOpt.value = 'global';
      globalOpt.textContent = 'Heure globale (tableau de bord)';
      presetSelect.appendChild(globalOpt);
    }

    for (const optDef of DASHBOARD_TIME_FILTER_PRESETS) {
      const opt = document.createElement('option');
      opt.value = optDef.id;
      opt.textContent = optDef.label;
      presetSelect.appendChild(opt);
    }

    const isExact = typeof value === 'string' && value.startsWith('exact:');
    const exactHm = isExact ? value.slice(6) : '08:00';
    presetSelect.value = isExact ? 'exact' : (value || (includeGlobalOption ? 'global' : 'all'));

    const exactRow = node('div', 'dashboard-time-exact-inputs');
    exactRow.hidden = !isExact;

    const timeInput = document.createElement('input');
    timeInput.type = 'time';
    timeInput.className = 'dashboard-inline-time-input';
    timeInput.value = exactHm;
    timeInput.dataset.behaviorTarget = exactTarget;
    timeInput.setAttribute('aria-label', 'Heure précise');

    const tolSelect = document.createElement('select');
    tolSelect.className = 'dashboard-inline-select dashboard-inline-tol-select';
    tolSelect.dataset.behaviorTarget = toleranceTarget;
    tolSelect.setAttribute('aria-label', 'Marge horaire');
    for (const tOpt of DASHBOARD_TIME_TOLERANCE_OPTIONS) {
      const opt = document.createElement('option');
      opt.value = String(tOpt.mins);
      opt.textContent = tOpt.label;
      opt.selected = Number(toleranceMins ?? 30) === tOpt.mins;
      tolSelect.appendChild(opt);
    }
    if (![...tolSelect.options].some(o => Number(o.value) === Number(toleranceMins ?? 30))) {
      const extraTol = document.createElement('option');
      extraTol.value = String(toleranceMins ?? 30);
      extraTol.textContent = `±${toleranceMins ?? 30} min`;
      extraTol.selected = true;
      tolSelect.appendChild(extraTol);
    }

    const emitChange = () => {
      const sel = presetSelect.value;
      const nextTimeFilter = sel === 'exact'
        ? `exact:${timeInput.value || '08:00'}`
        : sel;
      const nextTol = Number(tolSelect.value);
      exactRow.hidden = sel !== 'exact';
      onChange?.({
        timeFilter: nextTimeFilter,
        timeToleranceMins: Number.isFinite(nextTol) ? nextTol : 30,
      });
    };

    presetSelect.onchange = emitChange;
    timeInput.onchange = emitChange;
    tolSelect.onchange = emitChange;

    exactRow.append(timeInput, tolSelect);
    wrap.append(presetSelect, exactRow);

    return {
      wrap,
      presetSelect,
      timeInput,
      tolSelect,
      getValue: () => ({
        timeFilter: presetSelect.value === 'exact' ? `exact:${timeInput.value || '08:00'}` : presetSelect.value,
        timeToleranceMins: Number.isFinite(Number(tolSelect.value)) ? Number(tolSelect.value) : 30,
      }),
    };
  }

  function buildDashboardCategoryOptions(selectEl, includeGlobalOption = false) {
    if (includeGlobalOption) {
      const globalOpt = document.createElement('option');
      globalOpt.value = 'global';
      globalOpt.textContent = 'Filtre global du tableau de bord';
      selectEl.appendChild(globalOpt);
    }
    const allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = 'Toutes les catégories';
    selectEl.appendChild(allOpt);

    for (const cat of state.categories) {
      const opt = document.createElement('option');
      opt.value = cat.id;
      opt.textContent = formatCategoryPath(state.categories, cat.id);
      selectEl.appendChild(opt);
    }

    const uncatOpt = document.createElement('option');
    uncatOpt.value = '__uncategorized__';
    uncatOpt.textContent = 'Sans catégorie';
    selectEl.appendChild(uncatOpt);
  }

  function buildDashboardActivityOptions(selectEl, includeGlobalOption = false) {
    if (includeGlobalOption) {
      const globalOpt = document.createElement('option');
      globalOpt.value = 'global';
      globalOpt.textContent = 'Filtre global (toutes/global)';
      selectEl.appendChild(globalOpt);
    }
    const allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = 'Toutes les activités';
    selectEl.appendChild(allOpt);

    for (const actName of collectAvailableActivities(state.entries, state.activities)) {
      const opt = document.createElement('option');
      opt.value = actName;
      opt.textContent = actName;
      selectEl.appendChild(opt);
    }
  }

  function buildDashboardTagOptions(selectEl, includeGlobalOption = false) {
    if (includeGlobalOption) {
      const globalOpt = document.createElement('option');
      globalOpt.value = 'global';
      globalOpt.textContent = 'Filtre global (étiquettes)';
      selectEl.appendChild(globalOpt);
    }
    const allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = 'Toutes les étiquettes';
    selectEl.appendChild(allOpt);
    const taggedOpt = document.createElement('option');
    taggedOpt.value = '__any__';
    taggedOpt.textContent = 'Avec étiquette(s)';
    selectEl.appendChild(taggedOpt);
    const untaggedOpt = document.createElement('option');
    untaggedOpt.value = '__none__';
    untaggedOpt.textContent = 'Sans étiquette';
    selectEl.appendChild(untaggedOpt);
    for (const tag of normalizeTagsList(state.tags || [])) {
      const opt = document.createElement('option');
      opt.value = tag.id;
      opt.textContent = `Étiquette · ${tag.label}`;
      selectEl.appendChild(opt);
    }
  }

  function buildDashboardMilestoneOptions(selectEl, includeGlobalOption = false) {
    if (includeGlobalOption) {
      const globalOpt = document.createElement('option');
      globalOpt.value = 'global';
      globalOpt.textContent = 'Filtre global (jalons)';
      selectEl.appendChild(globalOpt);
    }
    const allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = 'Tous les jalons';
    selectEl.appendChild(allOpt);
    const anyOpt = document.createElement('option');
    anyOpt.value = '__any__';
    anyOpt.textContent = 'Avec jalon(s)';
    selectEl.appendChild(anyOpt);
    const noneOpt = document.createElement('option');
    noneOpt.value = '__none__';
    noneOpt.textContent = 'Sans jalon';
    selectEl.appendChild(noneOpt);
    for (const ms of normalizeMilestonesList(state.milestones || [])) {
      const opt = document.createElement('option');
      opt.value = ms.id;
      opt.textContent = `Jalon · ${ms.label}`;
      selectEl.appendChild(opt);
    }
  }

  function buildDashboardPhaseOptions(selectEl, includeGlobalOption = false) {
    if (includeGlobalOption) {
      const globalOpt = document.createElement('option');
      globalOpt.value = 'global';
      globalOpt.textContent = 'Phase globale';
      selectEl.appendChild(globalOpt);
    }
    const allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = 'Toutes phases (Av/Pd/Ap)';
    selectEl.appendChild(allOpt);
    for (const p of TAG_PHASE_LIST) {
      const opt = document.createElement('option');
      opt.value = p;
      opt.textContent = TAG_PHASE_LABELS[p];
      selectEl.appendChild(opt);
    }
  }

  function renderWidgetCustomizeStrip(widget, config, labelText) {
    if (!dashboardCustomizeOpen) return null;
    const strip = node('div', 'dashboard-widget-customize-strip');
    const titleSpan = node('span', 'dashboard-widget-customize-name', labelText);
    const controls = node('div', 'dashboard-widget-customize-actions');

    const moveUp = button('↑', 'small secondary', `widget-move-up-${widget.id}`);
    moveUp.title = 'Monter le bloc';
    moveUp.setAttribute('aria-label', `Monter ${labelText}`);
    moveUp.onclick = () => {
      setDashboardConfig(moveDashboardWidget(config, widget.id, -1));
      rerender();
    };

    const moveDown = button('↓', 'small secondary', `widget-move-down-${widget.id}`);
    moveDown.title = 'Descendre le bloc';
    moveDown.setAttribute('aria-label', `Descendre ${labelText}`);
    moveDown.onclick = () => {
      setDashboardConfig(moveDashboardWidget(config, widget.id, 1));
      rerender();
    };

    const widthBtn = button(widget.width === 'full' ? '½ Largeur' : '1× Plein', 'small secondary', `widget-width-${widget.id}`);
    widthBtn.title = 'Changer la largeur';
    widthBtn.onclick = () => {
      setDashboardConfig(updateDashboardWidget(config, widget.id, {
        width: widget.width === 'full' ? 'half' : 'full',
      }));
      rerender();
    };

    const hideBtn = button(widget.kind === 'chart' ? 'Supprimer' : 'Masquer', 'small danger', `widget-remove-${widget.id}`);
    hideBtn.onclick = () => {
      setDashboardConfig(removeDashboardWidget(config, widget.id));
      rerender();
    };

    controls.append(moveUp, moveDown, widthBtn, hideBtn);
    strip.append(titleSpan, controls);
    return strip;
  }

  function renderCustomChartWidgetCard(widget, config) {
    const c = node('section', `card dashboard-chart-card${widget.width === 'full' ? ' is-full' : ''}`);
    c.dataset.dashboardWidgetId = widget.id;
    c.dataset.widgetKind = widget.kind;

    const title = node('h2', 'card-title dashboard-widget-card-title', widget.title);
    c.appendChild(title);

    const head = node('div', 'dashboard-chart-card-head');
    const titleWrap = node('div', 'dashboard-chart-card-title-wrap');
    const srcDef = getDataSourceDef(widget.dataSource);
    const chartDef = getChartTypeDef(widget.chartType);
    const metricDef = getMetricDef(widget.metric);
    const periodDef = widget.period && widget.period !== 'global' ? getWidgetPeriodDef(widget.period) : null;
    const grainDef = widget.dataSource === 'daily' && widget.timeGrain && widget.timeGrain !== 'day' ? getTimeGrainDef(widget.timeGrain) : null;
    const filterCat = widget.categoryFilter && widget.categoryFilter !== 'global' && widget.categoryFilter !== 'all'
      ? (widget.categoryFilter === '__uncategorized__'
          ? 'Sans catégorie'
          : (state.categories.find(cat => cat.id === widget.categoryFilter)?.label || widget.categoryFilter))
      : null;
    const filterAct = widget.activityFilter && widget.activityFilter !== 'global' && widget.activityFilter !== 'all'
      ? widget.activityFilter
      : null;
    const filterTag = widget.tagFilter && widget.tagFilter !== 'global' && widget.tagFilter !== 'all'
      ? ((state.tags || []).find(t => t.id === widget.tagFilter)?.label || widget.tagFilter)
      : null;
    const filterMs = widget.milestoneFilter && widget.milestoneFilter !== 'global' && widget.milestoneFilter !== 'all'
      ? ((state.milestones || []).find(m => m.id === widget.milestoneFilter)?.label || widget.milestoneFilter)
      : null;
    const filterTimeText = widget.timeFilter && widget.timeFilter !== 'global' && widget.timeFilter !== 'all'
      ? formatTimeFilterLabel(widget.timeFilter, widget.timeToleranceMins ?? 30)
      : '';
    const metaParts = [srcDef.label, chartDef.label, metricDef.label];
    if (periodDef) metaParts.push(periodDef.label);
    if (grainDef) metaParts.push(grainDef.label);
    if (filterCat) metaParts.push(filterCat);
    if (filterAct) metaParts.push(`Activité : ${filterAct}`);
    if (filterTag) metaParts.push(`Étiquette : ${filterTag}`);
    if (filterMs) metaParts.push(`Jalon : ${filterMs}`);
    if (filterTimeText) metaParts.push(filterTimeText);
    const subtitle = node('div', 'dashboard-chart-meta', metaParts.join(' · '));
    titleWrap.appendChild(subtitle);

    const headActions = node('div', 'dashboard-chart-head-actions');

    const editBtn = button('Configurer', 'small secondary', `chart-widget-edit-${widget.id}`);
    editBtn.onclick = () => {
      state.modal = { type: 'dashboard-widget-editor', mode: 'edit', widgetId: widget.id };
      rerender();
    };

    const dupBtn = button('Dupliquer', 'small secondary', `chart-widget-dup-${widget.id}`);
    dupBtn.onclick = () => {
      setDashboardConfig(duplicateDashboardWidget(config, widget.id));
      rerender();
    };

    const delBtn = button('×', 'small secondary dashboard-chart-remove-btn', `chart-widget-remove-${widget.id}`);
    delBtn.setAttribute('aria-label', `Supprimer ${widget.title}`);
    delBtn.onclick = () => {
      setDashboardConfig(removeDashboardWidget(config, widget.id));
      rerender();
    };

    headActions.append(editBtn, dupBtn, delBtn);
    head.append(titleWrap, headActions);
    c.appendChild(head);

    // Inline quick-switchers for data source, chart type, period, metric, and time grain
    const quickControls = node('div', 'dashboard-chart-quick-controls');

    // 1. Données
    const srcField = node('div', 'dashboard-quick-field');
    srcField.appendChild(node('span', 'dashboard-quick-label', 'Données :'));
    const sourceSelect = document.createElement('select');
    sourceSelect.className = 'dashboard-inline-select';
    sourceSelect.dataset.behaviorTarget = `widget-source-${widget.id}`;
    sourceSelect.setAttribute('aria-label', `Données pour ${widget.title}`);
    for (const def of DASHBOARD_DATA_SOURCE_DEFS) {
      const opt = document.createElement('option');
      opt.value = def.id;
      opt.textContent = def.label;
      opt.selected = def.id === widget.dataSource;
      sourceSelect.appendChild(opt);
    }
    sourceSelect.onchange = () => {
      setDashboardConfig(updateDashboardWidget(config, widget.id, { dataSource: sourceSelect.value }));
      rerender();
    };
    srcField.appendChild(sourceSelect);

    // 2. Graphique
    const chartField = node('div', 'dashboard-quick-field');
    chartField.appendChild(node('span', 'dashboard-quick-label', 'Graphique :'));
    const chartSelect = document.createElement('select');
    chartSelect.className = 'dashboard-inline-select';
    chartSelect.dataset.behaviorTarget = `widget-chart-${widget.id}`;
    chartSelect.setAttribute('aria-label', `Type de graphique pour ${widget.title}`);
    for (const cDef of getCompatibleChartTypes(widget.dataSource)) {
      const opt = document.createElement('option');
      opt.value = cDef.id;
      opt.textContent = cDef.label;
      opt.selected = cDef.id === widget.chartType;
      chartSelect.appendChild(opt);
    }
    chartSelect.onchange = () => {
      setDashboardConfig(updateDashboardWidget(config, widget.id, { chartType: chartSelect.value }));
      rerender();
    };
    chartField.appendChild(chartSelect);

    // 3. Période propre au graphique
    const periodField = node('div', 'dashboard-quick-field');
    periodField.appendChild(node('span', 'dashboard-quick-label', 'Période :'));
    const periodSelect = document.createElement('select');
    periodSelect.className = 'dashboard-inline-select';
    periodSelect.dataset.behaviorTarget = `widget-period-${widget.id}`;
    periodSelect.setAttribute('aria-label', `Période d’agrégation pour ${widget.title}`);
    for (const p of DASHBOARD_WIDGET_PERIOD_DEFS) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.label;
      opt.selected = (widget.period || 'global') === p.id;
      periodSelect.appendChild(opt);
    }
    periodSelect.onchange = () => {
      setDashboardConfig(updateDashboardWidget(config, widget.id, { period: periodSelect.value }));
      rerender();
    };
    periodField.appendChild(periodSelect);

    // 4. Métrique
    const metricField = node('div', 'dashboard-quick-field');
    metricField.appendChild(node('span', 'dashboard-quick-label', 'Métrique :'));
    const metricSelect = document.createElement('select');
    metricSelect.className = 'dashboard-inline-select';
    metricSelect.dataset.behaviorTarget = `widget-metric-${widget.id}`;
    metricSelect.setAttribute('aria-label', `Métrique pour ${widget.title}`);
    for (const mDef of getCompatibleMetrics(widget.dataSource)) {
      const opt = document.createElement('option');
      opt.value = mDef.id;
      opt.textContent = mDef.label;
      opt.selected = mDef.id === widget.metric;
      metricSelect.appendChild(opt);
    }
    metricSelect.onchange = () => {
      setDashboardConfig(updateDashboardWidget(config, widget.id, { metric: metricSelect.value }));
      rerender();
    };
    metricField.appendChild(metricSelect);

    // 5. Filtre catégorie du bloc
    const catField = node('div', 'dashboard-quick-field');
    catField.appendChild(node('span', 'dashboard-quick-label', 'Catégorie :'));
    const widgetCatSelect = document.createElement('select');
    widgetCatSelect.className = 'dashboard-inline-select';
    widgetCatSelect.dataset.behaviorTarget = `widget-category-${widget.id}`;
    widgetCatSelect.setAttribute('aria-label', `Catégorie pour ${widget.title}`);
    buildDashboardCategoryOptions(widgetCatSelect, true);
    widgetCatSelect.value = widget.categoryFilter || 'global';
    widgetCatSelect.onchange = () => {
      setDashboardConfig(updateDashboardWidget(config, widget.id, { categoryFilter: widgetCatSelect.value }));
      rerender();
    };
    catField.appendChild(widgetCatSelect);

    // 6. Filtre activité du bloc
    const actField = node('div', 'dashboard-quick-field');
    actField.appendChild(node('span', 'dashboard-quick-label', 'Activité :'));
    const widgetActSelect = document.createElement('select');
    widgetActSelect.className = 'dashboard-inline-select';
    widgetActSelect.dataset.behaviorTarget = `widget-activity-${widget.id}`;
    widgetActSelect.setAttribute('aria-label', `Activité pour ${widget.title}`);
    buildDashboardActivityOptions(widgetActSelect, true);
    const curActFilter = widget.activityFilter || 'global';
    if (![...widgetActSelect.options].some(o => o.value === curActFilter)) {
      const curOpt = document.createElement('option');
      curOpt.value = curActFilter;
      curOpt.textContent = curActFilter;
      widgetActSelect.appendChild(curOpt);
    }
    widgetActSelect.value = curActFilter;
    widgetActSelect.onchange = () => {
      setDashboardConfig(updateDashboardWidget(config, widget.id, { activityFilter: widgetActSelect.value }));
      rerender();
    };
    actField.appendChild(widgetActSelect);

    const timeControl = buildDashboardTimeFilterControl({
      value: widget.timeFilter || 'global',
      toleranceMins: widget.timeToleranceMins ?? 30,
      includeGlobalOption: true,
      selectClass: 'dashboard-inline-select',
      selectTarget: `widget-time-filter-${widget.id}`,
      exactTarget: `widget-time-exact-${widget.id}`,
      toleranceTarget: `widget-time-tolerance-${widget.id}`,
      ariaLabel: `Filtre horaire pour ${widget.title}`,
      onChange: ({ timeFilter, timeToleranceMins }) => {
        setDashboardConfig(updateDashboardWidget(config, widget.id, { timeFilter, timeToleranceMins }));
        rerender();
      },
    });
    const timeField = node('div', 'dashboard-quick-field dashboard-quick-field--time');
    timeField.appendChild(node('span', 'dashboard-quick-label', 'Heure :'));
    timeField.appendChild(timeControl.wrap);

    const tagField = node('div', 'dashboard-quick-field');
    tagField.appendChild(node('span', 'dashboard-quick-label', 'Étiquette :'));
    const widgetTagSelect = document.createElement('select');
    widgetTagSelect.className = 'dashboard-inline-select';
    widgetTagSelect.dataset.behaviorTarget = `widget-tag-${widget.id}`;
    buildDashboardTagOptions(widgetTagSelect, true);
    widgetTagSelect.value = widget.tagFilter || 'global';
    widgetTagSelect.onchange = () => {
      setDashboardConfig(updateDashboardWidget(config, widget.id, { tagFilter: widgetTagSelect.value }));
      rerender();
    };
    tagField.appendChild(widgetTagSelect);

    const msField = node('div', 'dashboard-quick-field');
    msField.appendChild(node('span', 'dashboard-quick-label', 'Jalon :'));
    const widgetMsSelect = document.createElement('select');
    widgetMsSelect.className = 'dashboard-inline-select';
    widgetMsSelect.dataset.behaviorTarget = `widget-milestone-${widget.id}`;
    buildDashboardMilestoneOptions(widgetMsSelect, true);
    widgetMsSelect.value = widget.milestoneFilter || 'global';
    widgetMsSelect.onchange = () => {
      setDashboardConfig(updateDashboardWidget(config, widget.id, { milestoneFilter: widgetMsSelect.value }));
      rerender();
    };
    msField.appendChild(widgetMsSelect);

    quickControls.append(srcField, chartField, periodField, metricField, catField, actField, tagField, msField);

    let evolutionBar = null;
    // 7. Pas d'agrégation & filtre horaire directement visibles sur les graphiques d'évolution temporelle
    if (widget.dataSource === 'daily') {
      evolutionBar = node('div', 'dashboard-evolution-inline-bar');
      const grainField = node('div', 'dashboard-quick-field');
      grainField.appendChild(node('span', 'dashboard-quick-label', 'Agrégation :'));
      const grainSelect = document.createElement('select');
      grainSelect.className = 'dashboard-inline-select';
      grainSelect.dataset.behaviorTarget = `widget-grain-${widget.id}`;
      grainSelect.setAttribute('aria-label', `Pas d’agrégation pour ${widget.title}`);
      for (const g of DASHBOARD_TIME_GRAIN_DEFS) {
        const opt = document.createElement('option');
        opt.value = g.id;
        opt.textContent = g.label;
        opt.selected = (widget.timeGrain || 'day') === g.id;
        grainSelect.appendChild(opt);
      }
      grainSelect.onchange = () => {
        setDashboardConfig(updateDashboardWidget(config, widget.id, { timeGrain: grainSelect.value }));
        rerender();
      };
      grainField.appendChild(grainSelect);
      evolutionBar.append(grainField, timeField);
    } else {
      quickControls.appendChild(timeField);
    }

    const { details: quickControlsDetails, body: quickControlsBody } = createCollapsibleSubpanel({
      key: `widget-controls-${widget.id}`,
      summaryText: 'Options du graphique',
      className: 'dashboard-chart-controls-details',
      behaviorTarget: `widget-controls-toggle-${widget.id}`,
    });
    quickControlsBody.appendChild(quickControls);
    c.appendChild(quickControlsDetails);

    if (evolutionBar) {
      c.appendChild(evolutionBar);
    }

    const customizeStrip = renderWidgetCustomizeStrip(widget, config, widget.title);
    if (customizeStrip) c.appendChild(customizeStrip);

    const host = node('div', 'custom-chart-host');
    host.dataset.customChartId = widget.id;
    c.appendChild(host);

    return c;
  }

  /**
   * Tableau de bord personnalisable avec multiples graphiques et sources de données :
   * - Période + période personnalisée + filtre catégorie/activité/heure global
   * - Presets de mise en page, ajout/édition de graphiques, réorganisation et persistance
   */
  function dashboardPage() {
    const f = document.createDocumentFragment();
    const config = getDashboardConfig();
    const customRange = getDashboardCustomRange();
    const globalCategoryFilter = getDashboardCategoryFilter();
    const globalActivityFilter = getDashboardActivityFilter();
    const globalTagFilter = getDashboardTagFilter();
    const globalTagPhaseFilter = getDashboardTagPhaseFilter();
    const globalMilestoneFilter = getDashboardMilestoneFilter();
    const globalMilestonePhaseFilter = getDashboardMilestonePhaseFilter();
    const globalTimeFilter = getDashboardTimeFilter();
    const globalTimeToleranceMins = getDashboardTimeToleranceMins();

    // Period selectors
    const periods = node('div', 'period-tabs period-tabs--6');
    const periodDefs = [
      { id: 'today', label: 'Aujourd’hui' },
      { id: '7', label: '7 jours' },
      { id: '30', label: '30 jours' },
      { id: 'month', label: 'Ce mois' },
      { id: 'all', label: 'Tout' },
      { id: 'custom', label: 'Personnalisé' },
    ];

    for (const p of periodDefs) {
      const b = button(p.label, state.period === p.id ? 'active' : 'secondary', `dashboard-period-${p.id}`);
      b.onclick = () => {
        state.period = p.id;
        mapFocusClusterId = null;
        const patch = { period: p.id };
        if (p.id === 'custom' && !state.customStart && !state.customEnd) {
          const todayStr = today();
          state.customStart = todayStr;
          state.customEnd = todayStr;
          patch.customStart = todayStr;
          patch.customEnd = todayStr;
        }
        updateUiState(patch);
        trackEvent('dashboard_period_changed', dashboardPeriodChangedPayload({ period: p.id }));
        rerender();
      };
      periods.appendChild(b);
    }
    attachTooltip(periods, 'dashboard.period');
    f.appendChild(periods);

    // In the "Aujourd’hui" period, surface the live day summary and recent
    // sessions before the configurable charts so the dashboard is actionable.
    if (state.period === 'today') {
      f.appendChild(todaySummaryCard({
        forceExpanded: true,
        showDashboardLink: false,
        dashboardContext: true,
      }));
    }

    if (state.period === 'custom') {
      const rangeBar = node('div', 'dashboard-custom-range-bar');
      const startWrap = node('label', 'dashboard-range-field');
      startWrap.appendChild(node('span', 'dashboard-range-label', 'Du'));
      const startInput = document.createElement('input');
      startInput.type = 'date';
      startInput.value = customRange.start || '';
      startInput.dataset.behaviorTarget = 'dashboard-custom-start';
      startInput.onchange = () => {
        state.customStart = startInput.value || null;
        updateUiState({ customStart: state.customStart });
        rerender();
      };
      startWrap.appendChild(startInput);

      const endWrap = node('label', 'dashboard-range-field');
      endWrap.appendChild(node('span', 'dashboard-range-label', 'Au'));
      const endInput = document.createElement('input');
      endInput.type = 'date';
      endInput.value = customRange.end || '';
      endInput.dataset.behaviorTarget = 'dashboard-custom-end';
      endInput.onchange = () => {
        state.customEnd = endInput.value || null;
        updateUiState({ customEnd: state.customEnd });
        rerender();
      };
      endWrap.appendChild(endInput);

      rangeBar.append(startWrap, endWrap);
      f.appendChild(rangeBar);
    }

    // Customizable Dashboard Toolbar
    const toolbar = node('div', 'dashboard-custom-toolbar');
    const filterGroup = node('div', 'dashboard-toolbar-filters');

    const catFilterSelect = document.createElement('select');
    catFilterSelect.className = 'dashboard-toolbar-select';
    catFilterSelect.dataset.behaviorTarget = 'dashboard-category-filter';
    catFilterSelect.setAttribute('aria-label', 'Filtrer le tableau de bord par catégorie');
    buildDashboardCategoryOptions(catFilterSelect, false);
    catFilterSelect.value = globalCategoryFilter;
    catFilterSelect.onchange = () => {
      updateUiState({ dashboardCategoryFilter: catFilterSelect.value || 'all' });
      rerender();
    };

    const actFilterSelect = document.createElement('select');
    actFilterSelect.className = 'dashboard-toolbar-select';
    actFilterSelect.dataset.behaviorTarget = 'dashboard-activity-filter';
    actFilterSelect.setAttribute('aria-label', 'Filtrer le tableau de bord par activité');
    buildDashboardActivityOptions(actFilterSelect, false);
    if (globalActivityFilter !== 'all' && ![...actFilterSelect.options].some(o => o.value === globalActivityFilter)) {
      const curOpt = document.createElement('option');
      curOpt.value = globalActivityFilter;
      curOpt.textContent = globalActivityFilter;
      actFilterSelect.appendChild(curOpt);
    }
    actFilterSelect.value = globalActivityFilter;
    actFilterSelect.onchange = () => {
      updateUiState({ dashboardActivityFilter: actFilterSelect.value || 'all' });
      rerender();
    };

    const presetSelect = document.createElement('select');
    presetSelect.className = 'dashboard-toolbar-select';
    presetSelect.dataset.behaviorTarget = 'dashboard-preset-select';
    presetSelect.setAttribute('aria-label', 'Disposition du tableau de bord');
    attachTooltip(catFilterSelect, 'dashboard.filters');
    attachTooltip(actFilterSelect, 'dashboard.filters');
    attachTooltip(presetSelect, 'dashboard.preset');
    for (const preset of DASHBOARD_PRESETS) {
      const opt = document.createElement('option');
      opt.value = preset.id;
      opt.textContent = `Vue : ${preset.label}`;
      opt.selected = config.presetId === preset.id;
      presetSelect.appendChild(opt);
    }
    if (config.presetId === 'custom') {
      const customOpt = document.createElement('option');
      customOpt.value = 'custom';
      customOpt.textContent = 'Vue : Personnalisée';
      customOpt.selected = true;
      presetSelect.appendChild(customOpt);
    }
    presetSelect.onchange = () => {
      if (presetSelect.value === 'custom') return;
      setDashboardConfig(applyDashboardPreset(presetSelect.value));
      rerender();
    };

    const globalTimeControl = buildDashboardTimeFilterControl({
      value: globalTimeFilter,
      toleranceMins: globalTimeToleranceMins,
      includeGlobalOption: false,
      selectClass: 'dashboard-toolbar-select',
      selectTarget: 'dashboard-time-filter',
      exactTarget: 'dashboard-time-exact',
      toleranceTarget: 'dashboard-time-tolerance',
      ariaLabel: 'Filtrer le tableau de bord par heure de début',
      onChange: ({ timeFilter, timeToleranceMins }) => {
        updateUiState({
          dashboardTimeFilter: timeFilter || 'all',
          dashboardTimeToleranceMins: timeToleranceMins,
        });
        rerender();
      },
    });
    globalTimeControl.wrap.classList.add('dashboard-toolbar-time-wrap');

    const tagFilterSelect = document.createElement('select');
    tagFilterSelect.className = 'dashboard-toolbar-select';
    tagFilterSelect.dataset.behaviorTarget = 'dashboard-tag-filter';
    tagFilterSelect.setAttribute('aria-label', 'Filtrer le tableau de bord par étiquette');
    buildDashboardTagOptions(tagFilterSelect, false);
    if (![...tagFilterSelect.options].some(o => o.value === globalTagFilter)) {
      updateUiState({ dashboardTagFilter: 'all' });
    } else {
      tagFilterSelect.value = globalTagFilter;
    }
    tagFilterSelect.onchange = () => {
      updateUiState({ dashboardTagFilter: tagFilterSelect.value || 'all' });
      rerender();
    };

    const tagPhaseSelect = document.createElement('select');
    tagPhaseSelect.className = 'dashboard-toolbar-select';
    tagPhaseSelect.dataset.behaviorTarget = 'dashboard-tag-phase-filter';
    tagPhaseSelect.setAttribute('aria-label', 'Phase étiquette');
    buildDashboardPhaseOptions(tagPhaseSelect, false);
    tagPhaseSelect.value = globalTagPhaseFilter;
    tagPhaseSelect.onchange = () => {
      updateUiState({ dashboardTagPhaseFilter: tagPhaseSelect.value || 'all' });
      rerender();
    };

    const msFilterSelect = document.createElement('select');
    msFilterSelect.className = 'dashboard-toolbar-select';
    msFilterSelect.dataset.behaviorTarget = 'dashboard-milestone-filter';
    msFilterSelect.setAttribute('aria-label', 'Filtrer le tableau de bord par jalon');
    buildDashboardMilestoneOptions(msFilterSelect, false);
    if (![...msFilterSelect.options].some(o => o.value === globalMilestoneFilter)) {
      updateUiState({ dashboardMilestoneFilter: 'all' });
    } else {
      msFilterSelect.value = globalMilestoneFilter;
    }
    msFilterSelect.onchange = () => {
      updateUiState({ dashboardMilestoneFilter: msFilterSelect.value || 'all' });
      rerender();
    };

    const msPhaseSelect = document.createElement('select');
    msPhaseSelect.className = 'dashboard-toolbar-select';
    msPhaseSelect.dataset.behaviorTarget = 'dashboard-milestone-phase-filter';
    msPhaseSelect.setAttribute('aria-label', 'Phase jalon');
    buildDashboardPhaseOptions(msPhaseSelect, false);
    msPhaseSelect.value = globalMilestonePhaseFilter;
    msPhaseSelect.onchange = () => {
      updateUiState({ dashboardMilestonePhaseFilter: msPhaseSelect.value || 'all' });
      rerender();
    };

    filterGroup.append(
      catFilterSelect,
      actFilterSelect,
      tagFilterSelect,
      tagPhaseSelect,
      msFilterSelect,
      msPhaseSelect,
      globalTimeControl.wrap,
      presetSelect
    );

    const actionGroup = node('div', 'dashboard-toolbar-actions');
    const customizeBtn = button(
      dashboardCustomizeOpen ? 'Terminer' : 'Personnaliser',
      dashboardCustomizeOpen ? 'active small' : 'secondary small',
      'dashboard-customize-toggle'
    );
    customizeBtn.setAttribute('aria-pressed', String(dashboardCustomizeOpen));
    customizeBtn.onclick = () => {
      dashboardCustomizeOpen = !dashboardCustomizeOpen;
      rerender();
    };

    const addChartBtn = button('+ Ajouter un graphique', 'primary small', 'dashboard-add-chart');
    addChartBtn.onclick = () => {
      state.modal = { type: 'dashboard-widget-editor', mode: 'add' };
      rerender();
    };

    attachTooltip(customizeBtn, 'dashboard.preset');
    attachTooltip(addChartBtn, 'dashboard.widgetEdit');
    actionGroup.append(customizeBtn, addChartBtn, createFeatureInfoButton('dashboard.info', 'Aide sur le tableau de bord'));
    toolbar.append(filterGroup, actionGroup);
    f.appendChild(toolbar);

    const activeTimeFilterLabel = globalTimeFilter !== 'all'
      ? formatTimeFilterLabel(globalTimeFilter, globalTimeToleranceMins)
      : '';
    if (
      globalCategoryFilter !== 'all'
      || globalActivityFilter !== 'all'
      || globalTagFilter !== 'all'
      || globalTagPhaseFilter !== 'all'
      || globalMilestoneFilter !== 'all'
      || globalMilestonePhaseFilter !== 'all'
      || activeTimeFilterLabel
    ) {
      const activeBar = node('div', 'dashboard-active-filters-bar');
      activeBar.dataset.dashboardActiveFilters = 'true';
      const activeLabel = node('div', 'dashboard-active-filters-list');
      activeLabel.appendChild(node('span', 'dashboard-active-filters-prefix', 'Filtres actifs :'));
      if (globalCategoryFilter !== 'all') {
        const catText = globalCategoryFilter === '__uncategorized__'
          ? 'Sans catégorie'
          : formatCategoryPath(state.categories, globalCategoryFilter);
        activeLabel.appendChild(node('span', 'dashboard-active-filter-tag', `Catégorie · ${catText}`));
      }
      if (globalActivityFilter !== 'all') {
        activeLabel.appendChild(node('span', 'dashboard-active-filter-tag', `Activité · ${globalActivityFilter}`));
      }
      if (globalTagFilter !== 'all') {
        const tagLbl = globalTagFilter === '__any__'
          ? 'Avec étiquette(s)'
          : (globalTagFilter === '__none__' ? 'Sans étiquette' : ((state.tags || []).find(t => t.id === globalTagFilter)?.label || globalTagFilter));
        activeLabel.appendChild(node('span', 'dashboard-active-filter-tag', `Étiquette · ${tagLbl}`));
      }
      if (globalTagPhaseFilter !== 'all') {
        activeLabel.appendChild(node('span', 'dashboard-active-filter-tag', `Phase étiq. · ${TAG_PHASE_LABELS[globalTagPhaseFilter] || globalTagPhaseFilter}`));
      }
      if (globalMilestoneFilter !== 'all') {
        const msLbl = globalMilestoneFilter === '__any__'
          ? 'Avec jalon(s)'
          : (globalMilestoneFilter === '__none__' ? 'Sans jalon' : ((state.milestones || []).find(m => m.id === globalMilestoneFilter)?.label || globalMilestoneFilter));
        activeLabel.appendChild(node('span', 'dashboard-active-filter-tag', `Jalon · ${msLbl}`));
      }
      if (globalMilestonePhaseFilter !== 'all') {
        activeLabel.appendChild(node('span', 'dashboard-active-filter-tag', `Phase jalon · ${MILESTONE_PHASE_LABELS[globalMilestonePhaseFilter] || globalMilestonePhaseFilter}`));
      }
      if (activeTimeFilterLabel) {
        activeLabel.appendChild(node('span', 'dashboard-active-filter-tag', `Heure · ${activeTimeFilterLabel}`));
      }
      const clearFiltersBtn = button('Réinitialiser les filtres', 'small secondary', 'dashboard-clear-filters');
      clearFiltersBtn.onclick = () => {
        updateUiState({
          dashboardCategoryFilter: 'all',
          dashboardActivityFilter: 'all',
          dashboardTagFilter: 'all',
          dashboardTagPhaseFilter: 'all',
          dashboardMilestoneFilter: 'all',
          dashboardMilestonePhaseFilter: 'all',
          dashboardTimeFilter: 'all',
          dashboardTimeToleranceMins: 30,
        });
        rerender();
      };
      activeBar.append(activeLabel, clearFiltersBtn);
      f.appendChild(activeBar);
    }

    // Customize Drawer Panel
    if (dashboardCustomizeOpen) {
      const panel = node('section', 'card dashboard-customize-panel');
      panel.dataset.dashboardCustomizePanel = 'true';
      const panelHead = node('div', 'dashboard-customize-panel-head');
      panelHead.append(
        node('div', 'dashboard-customize-panel-title', 'Personnaliser les blocs visibles et l’ordre d’affichage')
      );
      const resetBtn = button('Réinitialiser la vue', 'small secondary', 'dashboard-reset-layout');
      resetBtn.onclick = () => {
        setDashboardConfig(applyDashboardPreset('standard'));
        rerender();
      };
      panelHead.appendChild(resetBtn);
      panel.appendChild(panelHead);

      const togglesRow = node('div', 'dashboard-customize-toggles');
      for (const w of config.widgets) {
        const labelText = w.kind === DASHBOARD_WIDGET_KINDS.CHART
          ? w.title
          : (BUILTIN_WIDGET_LABELS[w.kind] || w.kind);
        const toggleBtn = button(
          `${w.visible ? '✓ ' : '+ '}${labelText}`,
          `small ${w.visible ? 'active' : 'secondary'}`,
          `dashboard-toggle-widget-${w.id}`
        );
        toggleBtn.setAttribute('aria-pressed', String(w.visible));
        toggleBtn.onclick = () => {
          setDashboardConfig(updateDashboardWidget(config, w.id, { visible: !w.visible }));
          rerender();
        };
        togglesRow.appendChild(toggleBtn);
      }
      panel.appendChild(togglesRow);
      f.appendChild(panel);
    }

    // Calculate core statistics
    const stats = calculateDashboardStats(
      state.entries,
      state.categories,
      state.period,
      today(),
      {
        customRange,
        categoryFilter: globalCategoryFilter,
        activityFilter: globalActivityFilter,
        tagFilter: globalTagFilter,
        tagPhaseFilter: globalTagPhaseFilter,
        tags: state.tags || [],
        milestoneFilter: globalMilestoneFilter,
        milestonePhaseFilter: globalMilestonePhaseFilter,
        milestones: state.milestones || [],
        timeFilter: globalTimeFilter,
        timeToleranceMins: globalTimeToleranceMins,
      }
    );

    const grid = node('div', 'dashboard-widgets-grid');
    grid.dataset.dashboardGrid = 'true';

    const visibleWidgets = config.widgets.filter(w => w.visible);
    if (!visibleWidgets.length) {
      const emptyBox = node('section', 'card is-full');
      emptyBox.append(
        node('p', 'muted', 'Tous les blocs du tableau de bord sont masqués.'),
        (() => {
          const btn = button('Réafficher la vue équilibrée', 'primary', 'dashboard-restore-empty');
          btn.onclick = () => {
            setDashboardConfig(applyDashboardPreset('standard'));
            rerender();
          };
          return btn;
        })()
      );
      grid.appendChild(emptyBox);
    }

    for (const widget of visibleWidgets) {
      if (widget.kind === DASHBOARD_WIDGET_KINDS.KPI) {
        const kpiWrap = node('div', `dashboard-widget-slot${widget.width === 'full' ? ' is-full' : ''}`);
        kpiWrap.dataset.dashboardWidgetId = widget.id;
        kpiWrap.dataset.widgetKind = widget.kind;
        const customizeStrip = renderWidgetCustomizeStrip(widget, config, BUILTIN_WIDGET_LABELS.kpi);
        if (customizeStrip) kpiWrap.appendChild(customizeStrip);

        let deltaText = '';
        let deltaTone = 'neutral';
        if (stats.deltaMinutes !== null) {
          const sign = stats.deltaMinutes > 0 ? '+' : (stats.deltaMinutes < 0 ? '-' : '');
          const absFmt = formatDuration(Math.abs(stats.deltaMinutes));
          if (stats.deltaPct !== null && stats.deltaMinutes !== 0) {
            deltaText = `${stats.deltaMinutes > 0 ? '+' : ''}${stats.deltaPct}% (${sign}${absFmt})`;
          } else if (stats.deltaMinutes !== 0) {
            deltaText = `${sign}${absFmt} vs préc.`;
          } else {
            deltaText = '= Période préc.';
          }
          deltaTone = stats.deltaMinutes > 0 ? 'up' : (stats.deltaMinutes < 0 ? 'down' : 'neutral');
        }

        const topAct = stats.topActivities?.[0] || null;
        const topCat = stats.topCategories?.[0] || null;
        const focusTitle = globalActivityFilter !== 'all'
          ? 'Moyenne / session'
          : (topAct ? 'Activité dominante' : 'Catégorie dominante');
        const focusValue = globalActivityFilter !== 'all'
          ? stats.formattedAverageSession
          : (topAct ? topAct.name : (topCat ? topCat.label : 'Aucune'));
        const focusSub = globalActivityFilter !== 'all'
          ? `${stats.entryCount} session${stats.entryCount > 1 ? 's' : ''}`
          : (topAct
              ? `${topAct.formattedTotal} · ${topAct.percentage}%`
              : (topCat ? `${topCat.formattedTotal} · ${topCat.percentage}%` : 'Enregistrez une session'));

        const kpiGrid = node('div', 'dashboard-kpi-grid');
        kpiGrid.append(
          kpiCard(
            'Aujourd’hui',
            stats.formattedToday,
            stats.entryCount > 0 ? `Moy. session : ${stats.formattedAverageSession}` : 'Temps de la journée',
            { highlight: true }
          ),
          kpiCard(
            'Total période',
            stats.formattedTotal,
            `${stats.entryCount} session${stats.entryCount > 1 ? 's' : ''}`,
            { deltaText, deltaTone }
          ),
          kpiCard(
            'Jours actifs',
            stats.periodDaysCount ? `${stats.activeDaysCount} / ${stats.periodDaysCount}` : String(stats.activeDaysCount),
            `Moy. ${stats.formattedDailyAverage} / jour actif`
          ),
          kpiCard(
            focusTitle,
            focusValue,
            focusSub,
            { accentColor: topAct?.categoryColor || topCat?.color || null }
          )
        );
        kpiWrap.appendChild(kpiGrid);
        grid.appendChild(kpiWrap);
        continue;
      }

      if (widget.kind === DASHBOARD_WIDGET_KINDS.COMPARE) {
        grid.appendChild(renderCompareSessionsCard(widget, config));
        continue;
      }

      if (widget.kind === DASHBOARD_WIDGET_KINDS.CHART) {
        grid.appendChild(renderCustomChartWidgetCard(widget, config));
        continue;
      }

      if (widget.kind === DASHBOARD_WIDGET_KINDS.MAP) {
        const mapWrap = node('div', `dashboard-widget-slot${widget.width === 'full' ? ' is-full' : ''}`);
        mapWrap.dataset.dashboardWidgetId = widget.id;
        mapWrap.dataset.widgetKind = widget.kind;
        const customizeStrip = renderWidgetCustomizeStrip(widget, config, BUILTIN_WIDGET_LABELS.map);
        if (customizeStrip) mapWrap.appendChild(customizeStrip);

        const effectiveMapCat = mapCategoryFilter !== 'all'
          ? mapCategoryFilter
          : (globalCategoryFilter !== 'all' ? globalCategoryFilter : 'all');
        const mapSourceEntries = globalActivityFilter !== 'all'
          ? filterEntriesByActivity(state.entries, globalActivityFilter)
          : state.entries;
        const { card: mapCard, model: mapCardModel } = renderActivityMapCard({
          entries: mapSourceEntries,
          categories: state.categories,
          ...getMapPeriodProps(),
          categoryFilter: effectiveMapCat,
          pointTypeFilter: mapPointTypeFilter,
          showRoutePath: mapShowRoutePath,
          groupPaths: mapGroupPaths,
          groupByDayLocation: mapGroupByDayLocation,
          pathMaxGapMins: mapPathMaxGapMins,
          selectedPathId: mapSelectedPathId,
          selectedDayDate: mapSelectedDayDate,
          selectedDayPeriodId: mapSelectedDayPeriodId,
          stepMode: mapStepMode,
          stepIndex: mapStepIndex,
          stepCumulative: mapStepCumulative,
          stepPlaying: mapStepPlaying,
          selectedOccurrenceId: mapStepOccurrenceId,
          geoTrackingEnabled: state.geoTrackingEnabled,
          mapsQuotaExceeded,
          focusClusterId: mapFocusClusterId,
          onToggleGeoTracking: handleToggleGeoTracking,
          onChangePeriodFilter: (nextPeriodFilter) => {
            mapPeriodFilter = nextPeriodFilter || 'global';
            if (mapPeriodFilter === 'custom' && !mapCustomStart && !mapCustomEnd) {
              const todayStr = today();
              mapCustomStart = todayStr;
              mapCustomEnd = todayStr;
            }
            mapFocusClusterId = null;
            mapSelectedPathId = null;
            mapSelectedDayDate = null;
            mapSelectedDayPeriodId = null;
            mapStepIndex = 0;
            mapStepOccurrenceId = null;
            stopMapStepPlayback();
            updateUiState({
              mapPeriodFilter,
              mapCustomStart,
              mapCustomEnd,
            });
            rerender();
          },
          onChangeMapCustomRange: ({ start, end }) => {
            mapCustomStart = start || null;
            mapCustomEnd = end || null;
            mapFocusClusterId = null;
            mapSelectedPathId = null;
            mapSelectedDayDate = null;
            mapSelectedDayPeriodId = null;
            mapStepIndex = 0;
            mapStepOccurrenceId = null;
            stopMapStepPlayback();
            updateUiState({ mapCustomStart, mapCustomEnd });
            rerender();
          },
          onChangeCategoryFilter: (nextFilter) => {
            mapCategoryFilter = nextFilter || 'all';
            mapFocusClusterId = null;
            mapSelectedPathId = null;
            mapSelectedDayDate = null;
            mapSelectedDayPeriodId = null;
            mapStepIndex = 0;
            mapStepOccurrenceId = null;
            stopMapStepPlayback();
            updateUiState({ mapCategoryFilter });
            rerender();
          },
          onChangePointTypeFilter: (nextPointType) => {
            mapPointTypeFilter = nextPointType || 'all';
            mapFocusClusterId = null;
            mapSelectedPathId = null;
            mapSelectedDayDate = null;
            mapSelectedDayPeriodId = null;
            mapStepIndex = 0;
            mapStepOccurrenceId = null;
            stopMapStepPlayback();
            updateUiState({ mapPointTypeFilter });
            rerender();
          },
          onToggleRoutePath: (nextShow) => {
            mapShowRoutePath = Boolean(nextShow);
            updateUiState({ mapShowRoutePath });
            rerender();
          },
          onToggleGroupPaths: (nextGroup) => {
            mapGroupPaths = Boolean(nextGroup);
            mapSelectedPathId = null;
            mapStepIndex = 0;
            mapStepOccurrenceId = null;
            stopMapStepPlayback();
            updateUiState({ mapGroupPaths });
            rerender();
          },
          onToggleGroupByDayLocation: (nextGroupDayLoc) => {
            mapGroupByDayLocation = Boolean(nextGroupDayLoc);
            mapSelectedDayPeriodId = null;
            if (!mapGroupByDayLocation) {
              mapSelectedDayDate = null;
            }
            updateUiState({ mapGroupByDayLocation });
            rerender();
          },
          onChangePathMaxGapMins: (nextGap) => {
            mapPathMaxGapMins = Number(nextGap) || 90;
            mapSelectedPathId = null;
            mapStepIndex = 0;
            mapStepOccurrenceId = null;
            stopMapStepPlayback();
            updateUiState({ mapPathMaxGapMins });
            rerender();
          },
          onSelectGroupedPath: (nextPathId) => {
            mapSelectedPathId = nextPathId || null;
            mapSelectedDayDate = null;
            mapSelectedDayPeriodId = null;
            mapFocusClusterId = null;
            mapStepIndex = 0;
            mapStepOccurrenceId = null;
            stopMapStepPlayback();
            rerender();
          },
          onSelectDayPeriod: (nextPeriodId) => {
            mapSelectedDayPeriodId = nextPeriodId || null;
            mapFocusClusterId = null;
            rerender();
          },
          onToggleStepMode: (nextStepMode) => {
            mapStepMode = Boolean(nextStepMode);
            if (!mapStepMode) {
              mapSelectedDayDate = null;
            }
            mapStepIndex = 0;
            mapFocusClusterId = null;
            stopMapStepPlayback();
            rerender();
          },
          onChangeStepIndex: (nextIndex) => {
            mapStepIndex = Math.max(0, Number(nextIndex) || 0);
            stopMapStepPlayback();
            rerender();
          },
          onToggleStepPlay: (nextPlay) => {
            const seq = resolveActiveStepSequence({
              groupedPaths: mapCardModel.groupedPaths,
              dailyLocationGroups: mapCardModel.dailyLocationGroups,
              timelineSteps: mapCardModel.timelineSteps,
              selectedPathId: mapSelectedPathId,
              selectedDayDate: mapSelectedDayDate,
              selectedOccurrenceId: mapStepOccurrenceId,
            });
            if (nextPlay && seq.steps.length > 1) {
              mapStepMode = true;
              if (mapStepIndex >= seq.steps.length - 1) {
                mapStepIndex = 0;
              }
              startMapStepPlayback(seq.steps.length);
            } else {
              stopMapStepPlayback();
            }
            rerender();
          },
          onToggleStepCumulative: (nextCum) => {
            mapStepCumulative = Boolean(nextCum);
            rerender();
          },
          onChangeStepOccurrence: (nextOccId) => {
            mapStepOccurrenceId = nextOccId || null;
            mapStepIndex = 0;
            stopMapStepPlayback();
            rerender();
          },
          onStartPathStepper: (pathId) => {
            mapSelectedPathId = pathId || null;
            mapSelectedDayDate = null;
            mapSelectedDayPeriodId = null;
            mapStepMode = true;
            mapStepIndex = 0;
            mapStepOccurrenceId = null;
            mapFocusClusterId = null;
            stopMapStepPlayback();
            rerender();
          },
          onStartDayStepper: (dayDate) => {
            mapSelectedDayDate = dayDate || null;
            mapSelectedPathId = null;
            mapSelectedDayPeriodId = null;
            mapStepMode = true;
            mapStepIndex = 0;
            mapStepOccurrenceId = null;
            mapFocusClusterId = null;
            stopMapStepPlayback();
            rerender();
          },
          onSelectPeriodAll: () => {
            mapPeriodFilter = 'all';
            mapFocusClusterId = null;
            mapSelectedPathId = null;
            mapSelectedDayDate = null;
            mapSelectedDayPeriodId = null;
            mapStepIndex = 0;
            mapStepOccurrenceId = null;
            stopMapStepPlayback();
            updateUiState({ mapPeriodFilter: 'all' });
            rerender();
          },
        });
        mapWrap.appendChild(mapCard);
        grid.appendChild(mapWrap);
        continue;
      }

      if (widget.kind === DASHBOARD_WIDGET_KINDS.CATEGORY_TREE) {
        const treeCard = node('section', `card${widget.width === 'full' ? ' is-full' : ''}`);
        treeCard.dataset.dashboardWidgetId = widget.id;
        treeCard.dataset.widgetKind = widget.kind;
        treeCard.appendChild(node('h2', 'card-title', BUILTIN_WIDGET_LABELS.categoryTree));
        const customizeStrip = renderWidgetCustomizeStrip(widget, config, BUILTIN_WIDGET_LABELS.categoryTree);
        if (customizeStrip) treeCard.appendChild(customizeStrip);
        const cc = document.createElement('div');
        cc.id = 'category-tree-chart';
        treeCard.appendChild(cc);
        grid.appendChild(treeCard);
        continue;
      }

      if (widget.kind === DASHBOARD_WIDGET_KINDS.INSIGHTS) {
        const insWrap = node('div', `dashboard-widget-slot${widget.width === 'full' ? ' is-full' : ''}`);
        insWrap.dataset.dashboardWidgetId = widget.id;
        insWrap.dataset.widgetKind = widget.kind;
        const customizeStrip = renderWidgetCustomizeStrip(widget, config, BUILTIN_WIDGET_LABELS.insights);
        if (customizeStrip) insWrap.appendChild(customizeStrip);
        insWrap.appendChild(insightsCard());
        grid.appendChild(insWrap);
        continue;
      }

      if (widget.kind === DASHBOARD_WIDGET_KINDS.TAGS) {
        const tagCard = node('section', `card dashboard-tags-widget${widget.width === 'full' ? ' is-full' : ''}`);
        tagCard.dataset.dashboardWidgetId = widget.id;
        tagCard.dataset.widgetKind = widget.kind;
        tagCard.appendChild(node('h2', 'card-title dashboard-widget-card-title', BUILTIN_WIDGET_LABELS.tags || 'Étiquettes (Avant / Pendant / Après)'));
        const customizeStrip = renderWidgetCustomizeStrip(widget, config, BUILTIN_WIDGET_LABELS.tags || 'Étiquettes');
        if (customizeStrip) tagCard.appendChild(customizeStrip);

        const tagStats = stats.tagStats || computeTagStatistics({ entries: state.entries, tags: state.tags || [], phaseFilter: globalTagPhaseFilter });
        const statsList = node('div', 'tags-catalog-list');
        if (!tagStats.items?.length) {
          statsList.appendChild(node('p', 'empty', 'Aucune étiquette enregistrée sur cette période.'));
        } else {
          for (const item of tagStats.items.slice(0, 8)) {
            const row = node('div', 'tags-stat-row');
            const left = node('div', 'tags-catalog-row-main');
            const sw = node('span', 'meta-token-swatch');
            sw.style.backgroundColor = item.color;
            left.append(sw, node('strong', null, item.label));
            const right = node('div', 'tags-stat-metrics');
            right.append(
              node('strong', null, item.formattedTotal),
              node('span', 'muted', `${item.count} sess. · Av ${item.phases?.avant?.count || 0} / Pd ${item.phases?.pendant?.count || 0} / Ap ${item.phases?.apres?.count || 0}`)
            );
            row.append(left, right);
            statsList.appendChild(row);
          }
        }
        const manageTagsBtn = button('Gérer les étiquettes & jalons', 'small secondary', 'dashboard-open-tags');
        manageTagsBtn.onclick = () => {
          routeManager.navigate('tags');
          rerender();
        };
        tagCard.append(statsList, manageTagsBtn);
        grid.appendChild(tagCard);
        continue;
      }

      if (widget.kind === DASHBOARD_WIDGET_KINDS.MILESTONES) {
        const msCard = node('section', `card dashboard-tags-widget dashboard-milestones-widget${widget.width === 'full' ? ' is-full' : ''}`);
        msCard.dataset.dashboardWidgetId = widget.id;
        msCard.dataset.widgetKind = widget.kind;
        msCard.appendChild(node('h2', 'card-title dashboard-widget-card-title', BUILTIN_WIDGET_LABELS.milestones || 'Jalons (Avant / Pendant / Après)'));
        const customizeStrip = renderWidgetCustomizeStrip(widget, config, BUILTIN_WIDGET_LABELS.milestones || 'Jalons');
        if (customizeStrip) msCard.appendChild(customizeStrip);

        const msStats = stats.milestoneStats || computeMilestoneStatistics({ entries: state.entries, milestones: state.milestones || [], phaseFilter: globalMilestonePhaseFilter });
        const msList = node('div', 'tags-catalog-list');
        if (!msStats.items?.length) {
          msList.appendChild(node('p', 'empty', 'Aucun jalon enregistré sur cette période.'));
        } else {
          for (const item of msStats.items.slice(0, 8)) {
            const row = node('div', 'tags-stat-row');
            const left = node('div', 'tags-catalog-row-main');
            const sw = node('span', 'meta-token-swatch');
            sw.style.backgroundColor = item.color;
            left.append(sw, node('strong', null, item.label));
            const right = node('div', 'tags-stat-metrics');
            right.append(
              node('strong', null, item.formattedTotal),
              node('span', 'muted', `${item.occurrenceCount} jalon${item.occurrenceCount > 1 ? 's' : ''} (${item.count} sess.) · Av ${item.phases?.avant?.count || 0} / Pd ${item.phases?.pendant?.count || 0} / Ap ${item.phases?.apres?.count || 0}`)
            );
            row.append(left, right);
            msList.appendChild(row);
          }
        }
        const manageMsBtn = button('Gérer les jalons', 'small secondary', 'dashboard-open-milestones');
        manageMsBtn.onclick = () => {
          routeManager.navigate('tags');
          rerender();
        };
        msCard.append(msList, manageMsBtn);
        grid.appendChild(msCard);
      }
    }

    f.appendChild(grid);
    return f;
  }

  function renderCompareSessionsCard(widget, config) {
    const slot = node('section', `card compare-widget-card${widget.width === 'full' ? ' is-full' : ''}`);
    slot.dataset.dashboardWidgetId = widget.id;
    slot.dataset.widgetKind = widget.kind;
    slot.dataset.compareWidget = 'true';

    const headerRow = node('div', 'compare-widget-header');
    headerRow.appendChild(node('h2', 'card-title', BUILTIN_WIDGET_LABELS.compare || 'Comparer avec des données similaires'));
    const customizeStrip = renderWidgetCustomizeStrip(widget, config, BUILTIN_WIDGET_LABELS.compare);
    if (customizeStrip) headerRow.appendChild(customizeStrip);
    slot.appendChild(headerRow);

    const activeGlobalAct = getDashboardActivityFilter();
    const resolvedAct = compareActivityFilter !== 'all'
      ? compareActivityFilter
      : (activeGlobalAct !== 'all' ? activeGlobalAct : null);

    const result = compareWithSimilarSessions({
      entries: state.entries,
      categories: state.categories,
      targetEntryId: compareTargetEntryId,
      activity: resolvedAct,
      mode: compareMode,
      period: comparePeriod,
      refDate: today(),
      timeToleranceMins: compareToleranceMins === 'all' ? null : Number(compareToleranceMins),
      matchTimeWindow: compareMatchTimeWindow,
    });

    const controls = node('div', 'compare-controls-grid');

    const actField = node('label', 'compare-control-field');
    actField.appendChild(node('span', 'compare-control-label', 'Activité'));
    const actSelect = document.createElement('select');
    actSelect.dataset.behaviorField = 'compare-activity';
    const autoOpt = document.createElement('option');
    autoOpt.value = 'all';
    autoOpt.textContent = result.activity ? `Dernière (${result.activity})` : 'Dernière session';
    autoOpt.selected = compareActivityFilter === 'all';
    actSelect.appendChild(autoOpt);
    for (const actName of result.availableActivities) {
      const opt = document.createElement('option');
      opt.value = actName;
      opt.textContent = actName;
      opt.selected = compareActivityFilter === actName;
      actSelect.appendChild(opt);
    }
    actSelect.onchange = () => {
      compareActivityFilter = actSelect.value || 'all';
      compareTargetEntryId = null;
      rerender();
    };
    actField.appendChild(actSelect);
    controls.appendChild(actField);

    if (result.candidateEntries.length > 1) {
      const entryField = node('label', 'compare-control-field');
      entryField.appendChild(node('span', 'compare-control-label', 'Session de référence'));
      const entrySelect = document.createElement('select');
      entrySelect.dataset.behaviorField = 'compare-entry';
      for (const cand of result.candidateEntries) {
        const opt = document.createElement('option');
        opt.value = cand.id;
        opt.textContent = `${cand.date} · ${cand.start}–${cand.end} (${cand.formattedDuration})`;
        opt.selected = result.target?.id === cand.id;
        entrySelect.appendChild(opt);
      }
      entrySelect.onchange = () => {
        compareTargetEntryId = entrySelect.value || null;
        rerender();
      };
      entryField.appendChild(entrySelect);
      controls.appendChild(entryField);
    }

    const modeField = node('div', 'compare-control-field');
    modeField.appendChild(node('span', 'compare-control-label', 'Comparer avec'));
    const modeBtns = node('div', 'entry-mode-toggle compare-mode-toggle');
    const yestBtn = document.createElement('button');
    yestBtn.type = 'button';
    yestBtn.className = `mode-toggle-btn${result.mode === 'yesterday' ? ' active' : ''}`;
    yestBtn.dataset.behaviorTarget = 'compare-mode-yesterday';
    yestBtn.textContent = 'Hier (même heure)';
    yestBtn.onclick = () => {
      compareMode = 'yesterday';
      rerender();
    };

    const avgBtn = document.createElement('button');
    avgBtn.type = 'button';
    avgBtn.className = `mode-toggle-btn${result.mode === 'periodAvg' ? ' active' : ''}`;
    avgBtn.dataset.behaviorTarget = 'compare-mode-periodAvg';
    avgBtn.textContent = 'Moyenne période';
    avgBtn.onclick = () => {
      compareMode = 'periodAvg';
      rerender();
    };
    modeBtns.append(yestBtn, avgBtn);
    modeField.appendChild(modeBtns);
    controls.appendChild(modeField);

    if (result.mode === 'periodAvg') {
      const perField = node('label', 'compare-control-field');
      perField.appendChild(node('span', 'compare-control-label', 'Période'));
      const perSelect = document.createElement('select');
      perSelect.dataset.behaviorField = 'compare-period';
      for (const [val, text] of [
        ['7', '7 derniers jours'],
        ['30', '30 derniers jours'],
        ['month', 'Mois en cours'],
        ['90', '90 derniers jours'],
        ['all', 'Tout l’historique'],
      ]) {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = text;
        opt.selected = comparePeriod === val;
        perSelect.appendChild(opt);
      }
      perSelect.onchange = () => {
        comparePeriod = perSelect.value || '30';
        rerender();
      };
      perField.appendChild(perSelect);
      controls.appendChild(perField);
    }

    const tolField = node('label', 'compare-control-field');
    tolField.appendChild(node('span', 'compare-control-label', 'Créneau horaire'));
    const tolSelect = document.createElement('select');
    tolSelect.dataset.behaviorField = 'compare-tolerance';
    for (const [val, text] of [
      ['15', '±15 min'],
      ['30', '±30 min'],
      ['60', '±1 heure'],
      ['120', '±2 heures'],
      ['all', 'Toute la journée'],
    ]) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = text;
      opt.selected = String(compareToleranceMins) === val;
      tolSelect.appendChild(opt);
    }
    tolSelect.onchange = () => {
      compareToleranceMins = tolSelect.value === 'all' ? 'all' : Number(tolSelect.value);
      compareMatchTimeWindow = compareToleranceMins !== 'all';
      rerender();
    };
    tolField.appendChild(tolSelect);
    controls.appendChild(tolField);

    slot.appendChild(controls);

    if (!result.hasTarget) {
      slot.appendChild(node('p', 'muted compare-empty-note', result.summaryText));
      return slot;
    }

    const targetBanner = node('div', 'compare-target-banner');
    targetBanner.appendChild(node('strong', 'compare-target-name', `${result.target.activity} · ${result.target.date}`));
    targetBanner.appendChild(
      node(
        'span',
        'muted compare-target-meta',
        `${result.target.start}–${result.target.end} · ${result.target.formattedDuration}${result.target.formattedPauseDuration ? ` · ⏸ Pause ${result.target.formattedPauseDuration}` : ''}`
      )
    );
    slot.appendChild(targetBanner);

    if (!result.hasBaseline) {
      slot.appendChild(node('p', 'muted compare-empty-note', result.summaryText));
      return slot;
    }

    const metricsGrid = node('div', 'compare-metrics-grid');
    const buildMetricBox = (key, titleText, targetVal, baselineVal, deltaText, tone = 'neutral', extraNote = '') => {
      const box = node('div', 'compare-metric-card');
      box.dataset.compareMetric = key;
      const top = node('div', 'compare-metric-head');
      top.appendChild(node('span', 'compare-metric-label', titleText));
      top.appendChild(node('span', `kpi-delta is-${tone}`, deltaText));
      const vals = node('div', 'compare-metric-values');
      vals.append(
        node('strong', 'compare-metric-target', targetVal),
        node('span', 'compare-metric-vs muted', `vs ${baselineVal}`)
      );
      box.append(top, vals);
      if (extraNote) {
        box.appendChild(node('span', 'compare-metric-sub muted', extraNote));
      }
      return box;
    };

    const startTone = result.deltas.startDeltaMins === 0 ? 'neutral' : (result.deltas.startDeltaMins > 0 ? 'down' : 'up');
    const endTone = result.deltas.endDeltaMins === 0 ? 'neutral' : (result.deltas.endDeltaMins > 0 ? 'down' : 'up');
    const durTone = result.deltas.durationDeltaSecs === 0 ? 'neutral' : (result.deltas.durationDeltaSecs > 0 ? 'up' : 'down');

    metricsGrid.append(
      buildMetricBox('start', 'Début', result.target.start, result.baseline.start, result.deltas.startLabel, startTone, result.baseline.label),
      buildMetricBox('end', 'Fin', result.target.end, result.baseline.end, result.deltas.endLabel, endTone, result.baseline.label),
      buildMetricBox(
        'duration',
        'Durée active',
        result.target.formattedDuration,
        result.baseline.formattedDuration,
        result.deltas.durationLabel,
        durTone,
        result.baseline.formattedMinDuration && result.baseline.formattedMaxDuration
          ? `Min ${result.baseline.formattedMinDuration} · Max ${result.baseline.formattedMaxDuration}`
          : (result.target.formattedPauseDuration || result.baseline.formattedPauseDuration
              ? `Pause : ${result.target.formattedPauseDuration || '0 min'} vs ${result.baseline.formattedPauseDuration || '0 min'}`
              : result.baseline.label)
      )
    );
    slot.appendChild(metricsGrid);
    slot.appendChild(node('p', 'compare-summary-note muted', result.summaryText));
    return slot;
  }

  function kpiCard(title, value, subtext, optionsOrHighlight = false) {
    const opts = typeof optionsOrHighlight === 'object' && optionsOrHighlight !== null
      ? optionsOrHighlight
      : { highlight: Boolean(optionsOrHighlight) };
    const cardNode = node('div', `kpi-card ${opts.highlight ? 'highlight' : ''}`.trim());
    if (opts.accentColor) {
      cardNode.style.borderLeftColor = opts.accentColor;
      cardNode.style.borderLeftWidth = '3px';
    }
    const headerRow = node('div', 'kpi-header-row');
    headerRow.appendChild(node('span', 'kpi-label', title));
    if (opts.deltaText) {
      headerRow.appendChild(node('span', `kpi-delta is-${opts.deltaTone || 'neutral'}`, opts.deltaText));
    }
    cardNode.append(
      headerRow,
      node('span', 'kpi-value', value),
      node('span', 'kpi-subtext', subtext)
    );
    return cardNode;
  }

  const BEHAVIOR_KIND_LABELS = {
    workflow: 'Parcours récurrent',
    abandonment: 'Formulaire interrompu',
    repetition: 'Répétitions rapides',
  };

  function confidenceModifier(level) {
    if (level === 'élevée') return 'high';
    if (level === 'moyenne' || level === 'modérée') return 'medium';
    return 'low';
  }

  function ensureSuggestionFeedbackLoaded() {
    if (insightsState.feedbackLoaded || insightsState.feedbackLoading) return insightsState.feedbackLoading;
    insightsState.feedbackLoading = getValue(STORAGE_KEYS.suggestionFeedback, [])
      .then((records) => {
        insightsState.feedback = normalizeSuggestionFeedback(records);
        insightsState.feedbackLoaded = true;
        if (!destroyed && (state.tab === 'insights' || state.tab === 'dashboard')) rerender();
      })
      .catch((error) => {
        insightsState.feedbackLoaded = true;
        insightsState.feedback = [];
        errorManager.handleError(error, 'storage');
      })
      .finally(() => {
        insightsState.feedbackLoading = null;
      });
    return insightsState.feedbackLoading;
  }

  function saveSuggestionFeedback(item, source, verdict, buttons, runtimeKey) {
    buttons.forEach((itemButton) => {
      itemButton.disabled = true;
      itemButton.textContent = 'Enregistrement…';
    });

    const record = {
      source: source === 'behavior' ? 'behavior' : 'personal',
      kind: item?.kind || 'unknown',
      verdict,
      confidenceScore: Number.isFinite(item?.learning?.baselineScore)
        ? item.learning.baselineScore
        : Number.isFinite(item?.confidence?.score)
          ? Math.max(0, Math.min(1, item.confidence.score))
          : null,
      confidenceLevel: ['faible', 'moyenne', 'élevée'].includes(item?.learning?.baselineLevel)
        ? item.learning.baselineLevel
        : ['faible', 'moyenne', 'élevée'].includes(item?.confidence?.level)
          ? item.confidence.level
          : null,
      recordedAt: new Date().toISOString(),
    };

    const write = insightsState.feedbackWriteQueue.then(async () => {
      const next = normalizeSuggestionFeedback([...insightsState.feedback, record]);
      await setValue(STORAGE_KEYS.suggestionFeedback, next);
      insightsState.feedback = next;
      insightsState.feedbackSubmitted.add(runtimeKey);
      if (!destroyed && (state.tab === 'insights' || state.tab === 'dashboard')) rerender();
      return true;
    }).catch((error) => {
      buttons.forEach((itemButton) => {
        itemButton.disabled = false;
        itemButton.textContent = itemButton.dataset.originalLabel;
      });
      errorManager.handleError(error, 'storage');
      return false;
    });

    insightsState.feedbackWriteQueue = write;
    return write;
  }

  function suggestionFeedbackRow(item, source) {
    const row = node('div', 'suggestion-feedback-row');
    const runtimeKey = `${source}:${item.id || item.kind || 'suggestion'}`;
    if (insightsState.feedbackSubmitted.has(runtimeKey)) {
      row.appendChild(node('span', 'suggestion-feedback-thanks', 'Retour enregistré · merci'));
      return row;
    }

    const prompt = node('span', 'suggestion-feedback-prompt', 'Cette suggestion est-elle pertinente ?');
    const useful = button('Pertinente', 'small secondary suggestion-feedback-button');
    const notNow = button('Pas maintenant', 'small secondary suggestion-feedback-button');
    const falsePositive = button('Faux positif', 'small secondary suggestion-feedback-button');
    const buttons = [useful, notNow, falsePositive];
    for (const itemButton of buttons) {
      itemButton.dataset.originalLabel = itemButton.textContent;
      itemButton.disabled = !insightsState.feedbackLoaded;
    }
    useful.setAttribute('aria-label', 'Évaluer cette suggestion comme pertinente');
    notNow.setAttribute('aria-label', 'Indiquer que cette suggestion est pertinente mais pas maintenant');
    falsePositive.setAttribute('aria-label', 'Signaler cette suggestion comme faux positif');
    useful.onclick = () => saveSuggestionFeedback(item, source, 'useful', buttons, runtimeKey);
    notNow.onclick = () => saveSuggestionFeedback(item, source, 'not_now', buttons, runtimeKey);
    falsePositive.onclick = () => saveSuggestionFeedback(item, source, 'false_positive', buttons, runtimeKey);
    row.append(prompt, useful, notNow, falsePositive);
    return row;
  }

  function formatSuggestionMinutes(minutes) {
    const value = Math.max(0, Number(minutes) || 0);
    if (value < 60) return `${Math.round(value)} min`;
    const hours = value / 60;
    return `${Number(hours.toFixed(1)).toLocaleString('fr-FR')} h`;
  }

  function suggestionQualityDashboard(currentSuggestions = []) {
    ensureSuggestionFeedbackLoaded();
    const visibleFeedback = filterSuggestionFeedback(insightsState.feedback, {
      source: insightsState.qualitySource,
      periodDays: insightsState.qualityPeriodDays,
    });
    const visibleSuggestions = currentSuggestions.filter((item) => (
      insightsState.qualitySource === 'all'
      || item.feedbackSource === insightsState.qualitySource
    ));
    const metrics = buildSuggestionQualityMetrics(visibleFeedback, visibleSuggestions);
    const evolution = buildHabitEvolution(state.entries || [], {
      referenceDate: today(),
      weeks: insightsState.habitWeeks,
    });
    const personalLearning = buildSuggestionLearningProfile(insightsState.feedback, 'personal');
    const behaviorLearning = buildSuggestionLearningProfile(insightsState.feedback, 'behavior');
    const activeLearningKinds = (
      (insightsState.qualitySource === 'all' || insightsState.qualitySource === 'personal')
        ? personalLearning.adjustedKinds.length
        : 0
    ) + (
      (insightsState.qualitySource === 'all' || insightsState.qualitySource === 'behavior')
        ? behaviorLearning.adjustedKinds.length
        : 0
    );
    const section = node('section', 'suggestion-quality-dashboard');
    const header = node('div', 'suggestion-quality-header');
    header.append(
      node('h3', 'insights-section__title', 'Qualité des suggestions'),
      node('span', 'insights-section__subtitle', 'Mesure des retours, apprentissage local et évolution des habitudes')
    );
    section.appendChild(header);

    const controls = node('div', 'suggestion-quality-controls');
    const scopeField = node('label', 'suggestion-quality-filter');
    scopeField.appendChild(node('span', null, 'Source'));
    const scopeSelect = node('select', 'suggestion-quality-select');
    scopeSelect.setAttribute('aria-label', 'Filtrer les évaluations par source');
    for (const [value, labelText] of [
      ['all', 'Toutes les suggestions'],
      ['personal', 'Habitudes personnelles'],
      ['behavior', 'Parcours de l’interface'],
    ]) {
      const option = node('option', null, labelText);
      option.value = value;
      scopeSelect.appendChild(option);
    }
    scopeSelect.value = insightsState.qualitySource;
    scopeSelect.addEventListener('change', () => {
      insightsState.qualitySource = scopeSelect.value;
      rerender();
    });
    scopeField.appendChild(scopeSelect);

    const periodField = node('label', 'suggestion-quality-filter');
    periodField.appendChild(node('span', null, 'Période des retours'));
    const periodSelect = node('select', 'suggestion-quality-select');
    periodSelect.setAttribute('aria-label', 'Filtrer les retours sur une période');
    for (const [value, labelText] of [
      ['30', '30 derniers jours'],
      ['90', '90 derniers jours'],
      ['all', 'Tout l’historique'],
    ]) {
      const option = node('option', null, labelText);
      option.value = value;
      periodSelect.appendChild(option);
    }
    periodSelect.value = insightsState.qualityPeriodDays;
    periodSelect.addEventListener('change', () => {
      insightsState.qualityPeriodDays = periodSelect.value;
      rerender();
    });
    periodField.appendChild(periodSelect);

    const habitsField = node('label', 'suggestion-quality-filter');
    habitsField.appendChild(node('span', null, 'Historique des habitudes'));
    const habitsSelect = node('select', 'suggestion-quality-select');
    habitsSelect.setAttribute('aria-label', 'Choisir la durée du graphique des habitudes');
    for (const [value, labelText] of [
      ['4', '4 semaines'],
      ['8', '8 semaines'],
      ['12', '12 semaines'],
    ]) {
      const option = node('option', null, labelText);
      option.value = value;
      habitsSelect.appendChild(option);
    }
    habitsSelect.value = String(insightsState.habitWeeks);
    habitsSelect.addEventListener('change', () => {
      insightsState.habitWeeks = Number(habitsSelect.value);
      rerender();
    });
    habitsField.appendChild(habitsSelect);
    controls.append(scopeField, periodField, habitsField);
    section.appendChild(controls);

    const learningStatus = node('div', 'suggestion-learning-status');
    if (activeLearningKinds > 0) {
      learningStatus.append(
        node('span', 'suggestion-learning-status__badge is-active', 'Apprentissage actif'),
        node('span', null, `Ajustement prudent de la confiance sur ${activeLearningKinds} type(s) grâce à vos évaluations.`)
      );
    } else {
      learningStatus.append(
        node('span', 'suggestion-learning-status__badge', 'En phase d’observation'),
        node('span', null, 'Trois évaluations du même type sont nécessaires avant tout ajustement de confiance.')
      );
    }
    section.appendChild(learningStatus);
    const learningBreakdown = node('div', 'suggestion-learning-breakdown');
    const learningLabels = {
      time_habit: 'Habitude horaire',
      routine: 'Routine personnelle',
      frequent_activity: 'Activité fréquente',
      usual_category: 'Catégorie habituelle',
      usage_mode: 'Mode de suivi',
      workflow: 'Parcours d’interface',
      abandonment: 'Formulaire interrompu',
      repetition: 'Répétitions rapides',
    };
    const profilesToShow = [
      ...(insightsState.qualitySource === 'all' || insightsState.qualitySource === 'personal' ? [personalLearning] : []),
      ...(insightsState.qualitySource === 'all' || insightsState.qualitySource === 'behavior' ? [behaviorLearning] : []),
    ];
    const learningGroups = profilesToShow.flatMap(profile => Object.values(profile.kinds));
    if (learningGroups.length) {
      for (const group of learningGroups.sort((a, b) => b.rated - a.rated)) {
        const row = node('div', 'suggestion-learning-breakdown__row');
        const status = group.active
          ? `Confiance ${group.adjustment > 0 ? '+' : ''}${Math.round(group.adjustment * 100)} pts · ${group.deferred || 0} reportées`
          : `${group.rated}/${SUGGESTION_LEARNING_MIN_FEEDBACK} retours · ${group.deferred || 0} reportées`;
        row.append(
          node('span', null, learningLabels[group.kind] || 'Autre'),
          node('span', 'suggestion-quality-note', status)
        );
        learningBreakdown.appendChild(row);
      }
    }
    const learningExplanation = node(
      'p',
      'suggestion-quality-note',
      'L’apprentissage utilise tout l’historique conservé, indépendamment du filtre de période. Il ajuste uniquement la confiance : les suggestions ne sont ni supprimées ni promues automatiquement.'
    );
    learningBreakdown.appendChild(learningExplanation);
    section.appendChild(learningBreakdown);

    const statsGrid = node('div', 'suggestion-quality-grid');
    const precision = metrics.precisionRate === null ? '—' : `${Math.round(metrics.precisionRate * 100)} %`;
    const falsePositiveNote = metrics.ratedCount
      ? `${Math.round(metrics.falsePositiveRate * 100)} % des retours`
      : 'En attente de retours';
    const confidence = metrics.averageConfidence === null
      ? '—'
      : `${Math.round(metrics.averageConfidence * 100)} %`;
    const stats = [
      { label: 'Suggestions évaluées', value: String(metrics.ratedCount), note: `Retours sur ${insightsState.qualityPeriodDays === 'all' ? 'tout l’historique' : `les ${insightsState.qualityPeriodDays} derniers jours`}` },
      { label: 'Pertinence déclarée', value: precision, note: 'Pertinentes / évaluées' },
      { label: 'Faux positifs', value: String(metrics.falsePositiveCount), note: falsePositiveNote },
      { label: 'Confiance moyenne', value: confidence, note: 'Sur les suggestions évaluées' },
    ];
    for (const stat of stats) {
      const tile = node('div', 'suggestion-quality-stat');
      tile.append(
        node('span', 'suggestion-quality-stat__label', stat.label),
        node('strong', 'suggestion-quality-stat__value', stat.value),
        node('span', 'suggestion-quality-stat__note', stat.note)
      );
      statsGrid.appendChild(tile);
    }
    section.appendChild(statsGrid);

    const precisionNote = node(
      'p',
      'suggestion-quality-note',
      'La pertinence déclarée repose uniquement sur vos évaluations « Pertinente » et « Faux positif ». Elle ne représente pas une précision statistique calculée sur les suggestions non évaluées.'
    );
    section.appendChild(precisionNote);
    if (metrics.deferredCount > 0) {
      section.appendChild(node(
        'p',
        'suggestion-quality-deferred-note',
        `${metrics.deferredCount} suggestion(s) reportée(s) : ce retour ne compte ni comme positif ni comme faux positif et n’influence pas l’apprentissage.`
      ));
    }
    if (!metrics.ratedCount) {
      section.appendChild(node(
        'p',
        'suggestion-quality-empty',
        'Aucun retour sur ces filtres. Évaluez une ou plusieurs cartes de suggestion pour démarrer la mesure et l’apprentissage.'
      ));
    }

    const confidenceSection = node('div', 'suggestion-quality-confidence');
    confidenceSection.appendChild(node('strong', null, 'Confiance des suggestions actuellement affichées'));
    const confidenceLabels = [
      ['élevée', 'Élevée'],
      ['moyenne', 'Moyenne'],
      ['faible', 'Faible'],
    ];
    const confidenceRow = node('div', 'suggestion-quality-confidence__row');
    for (const [level, labelText] of confidenceLabels) {
      const chip = node('span', `suggestion-meta-chip suggestion-confidence suggestion-confidence--${level === 'élevée' ? 'high' : level === 'moyenne' ? 'medium' : 'low'}`, `${labelText} · ${metrics.confidenceDistribution[level]}`);
      confidenceRow.appendChild(chip);
    }
    confidenceSection.appendChild(confidenceRow);
    const usefulConfidence = metrics.confidenceByVerdict.useful;
    const falseConfidence = metrics.confidenceByVerdict.falsePositive;
    if (usefulConfidence !== null || falseConfidence !== null) {
      confidenceSection.appendChild(node(
        'p',
        'suggestion-quality-note',
        `Confiance moyenne des retours pertinents : ${usefulConfidence === null ? '—' : `${Math.round(usefulConfidence * 100)} %`} · faux positifs : ${falseConfidence === null ? '—' : `${Math.round(falseConfidence * 100)} %`}.`
      ));
    }
    const calibration = node('div', 'suggestion-quality-calibration');
    calibration.appendChild(node('strong', null, 'Fiabilité par niveau de confiance'));
    for (const [level, labelText] of confidenceLabels) {
      const group = metrics.confidenceFeedback[level];
      const row = node('div', 'suggestion-quality-kind-row');
      row.append(
        node('span', null, labelText),
        node('span', null, `${group.rated} évaluées · ${group.useful} pertinentes · ${group.falsePositive} faux positifs`)
      );
      calibration.appendChild(row);
    }
    if (metrics.highConfidenceFalsePositiveCount > 0) {
      calibration.appendChild(node(
        'p',
        'suggestion-quality-note suggestion-quality-warning',
        `${metrics.highConfidenceFalsePositiveCount} suggestion(s) à confiance élevée ont été signalées comme faux positifs. C’est un signal de surconfiance à surveiller.`
      ));
    }
    confidenceSection.appendChild(calibration);
    section.appendChild(confidenceSection);

    if (metrics.byKind.length) {
      const byKind = node('div', 'suggestion-quality-by-kind');
      byKind.appendChild(node('strong', null, 'Retours par type de suggestion'));
      const labels = {
        time_habit: 'Habitude horaire',
        routine: 'Routine personnelle',
        frequent_activity: 'Activité fréquente',
        usual_category: 'Catégorie habituelle',
        usage_mode: 'Mode de suivi',
        workflow: 'Parcours d’interface',
        abandonment: 'Formulaire interrompu',
        repetition: 'Répétitions rapides',
        unknown: 'Autre',
      };
      for (const group of metrics.byKind) {
        const row = node('div', 'suggestion-quality-kind-row');
        row.append(
          node('span', null, labels[group.kind] || group.kind),
          node('span', null, `${group.useful} pertinentes · ${group.falsePositive} faux positifs · ${group.deferred} reportées`)
        );
        byKind.appendChild(row);
      }
      section.appendChild(byKind);
    }

    if (metrics.recentFeedback.length) {
      const recent = node('div', 'suggestion-quality-recent');
      recent.appendChild(node('strong', null, 'Retours récents'));
      const kindLabels = {
        time_habit: 'Habitude horaire',
        routine: 'Routine personnelle',
        frequent_activity: 'Activité fréquente',
        usual_category: 'Catégorie habituelle',
        usage_mode: 'Mode de suivi',
        workflow: 'Parcours d’interface',
        abandonment: 'Formulaire interrompu',
        repetition: 'Répétitions rapides',
        unknown: 'Autre',
      };
      for (const item of metrics.recentFeedback.slice(0, 6)) {
        const row = node('div', 'suggestion-quality-kind-row');
        const dateLabel = new Intl.DateTimeFormat('fr-FR', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date(item.recordedAt));
        row.append(
          node('span', null, kindLabels[item.kind] || 'Autre'),
          node('span', item.verdict === 'useful' ? 'suggestion-quality-recent__positive' : item.verdict === 'false_positive' ? 'suggestion-quality-recent__negative' : 'suggestion-quality-recent__deferred', item.verdict === 'useful' ? 'Pertinente' : item.verdict === 'false_positive' ? 'Faux positif' : 'Pas maintenant'),
          node('time', 'suggestion-quality-note', dateLabel)
        );
        recent.appendChild(row);
      }
      section.appendChild(recent);
    }

    const habitSection = node('div', 'habit-evolution-section');
    const habitHeader = node('div', 'suggestion-quality-subheader');
    habitHeader.append(
      node('strong', null, 'Évolution des habitudes'),
      node('span', 'insights-section__subtitle', `Sessions et temps suivis par périodes glissantes de 7 jours · ${evolution.weeks.length} semaines`)
    );
    habitSection.appendChild(habitHeader);

    if (!evolution.totalSessions) {
      habitSection.appendChild(node('p', 'suggestion-quality-empty', 'Aucune session d’activité sur les dernières semaines sélectionnées.'));
    } else {
      const chart = node('div', 'habit-evolution-chart');
      chart.style.gridTemplateColumns = `repeat(${evolution.weeks.length}, minmax(0, 1fr))`;
      chart.setAttribute('role', 'img');
      chart.setAttribute('aria-label', `Temps suivi par semaine sur les ${evolution.weeks.length} dernières semaines`);
      const maxMinutes = Math.max(1, ...evolution.weeks.map(week => week.minutes));
      for (const week of evolution.weeks) {
        const column = node('div', 'habit-evolution-column');
        const value = node('span', 'habit-evolution-value', formatSuggestionMinutes(week.minutes));
        const track = node('div', 'habit-evolution-bar-track');
        const bar = node('div', 'habit-evolution-bar');
        const height = week.minutes > 0 ? Math.max(3, (week.minutes / maxMinutes) * 100) : 0;
        bar.style.height = `${height}%`;
        column.title = `${week.startDate} – ${week.endDate} · ${week.sessions} sessions · ${formatSuggestionMinutes(week.minutes)}`;
        bar.title = `${week.sessions} sessions · ${formatSuggestionMinutes(week.minutes)}`;
        track.appendChild(bar);
        column.append(value, track, node('span', 'habit-evolution-label', week.label));
        chart.appendChild(column);
      }
      habitSection.appendChild(chart);
      habitSection.appendChild(node(
        'p',
        'suggestion-quality-note',
        `${evolution.totalSessions} sessions · ${formatSuggestionMinutes(evolution.totalMinutes)} au total. Les observations automatiques d’utilisation des applications sont exclues.`
      ));

      if (evolution.activities.length) {
        const activityList = node('div', 'habit-activity-trends');
        activityList.appendChild(node('strong', null, 'Activités les plus suivies'));
        for (const activity of evolution.activities) {
          const row = node('div', 'habit-activity-trend-row');
          const main = node('div', 'habit-activity-trend-main');
          main.append(
            node('strong', null, activity.name),
            node('span', 'suggestion-quality-note', `${activity.totalSessions} sessions · ${formatSuggestionMinutes(activity.totalMinutes)} au total`),
            node('span', 'suggestion-quality-note', `${Math.ceil(activity.weekly.length / 2)} dernières semaines : ${activity.recentSessions} sessions / ${formatSuggestionMinutes(activity.recentMinutes)} · ${Math.floor(activity.weekly.length / 2)} précédentes : ${activity.previousSessions} / ${formatSuggestionMinutes(activity.previousMinutes)}`)
          );
          const spark = node('div', 'habit-activity-sparkline');
          const maxSessions = Math.max(1, ...activity.weekly.map(week => week.sessions));
          for (const week of activity.weekly) {
            const bar = node('span', 'habit-activity-sparkline__bar');
            bar.style.height = `${week.sessions ? Math.max(8, (week.sessions / maxSessions) * 100) : 0}%`;
            bar.title = `${week.sessions} session(s)`;
            spark.appendChild(bar);
          }
          const trendText = activity.direction === 'new'
            ? 'Nouvelle'
            : activity.direction === 'up'
              ? `+${activity.changePercent} %`
              : activity.direction === 'down'
                ? `${activity.changePercent} %`
                : 'Stable';
          const trend = node('span', `habit-activity-trend-badge habit-activity-trend-badge--${activity.direction}`, trendText);
          row.append(main, spark, trend);
          activityList.appendChild(row);
        }
        habitSection.appendChild(activityList);
      }
      habitSection.appendChild(node(
        'p',
        'suggestion-quality-note',
        `La tendance compare les ${Math.ceil(evolution.weeks.length / 2)} dernières semaines aux ${Math.floor(evolution.weeks.length / 2)} précédentes. Une hausse ou une baisse décrit le volume de sessions, pas une amélioration ou une dégradation de votre productivité.`
      ));
    }
    section.appendChild(habitSection);
    return section;
  }

  function renderProvenanceRow({ rule, occurrences, sessionCount, sessionUnit = 'sessions', periodLabel, confidence, learning }) {
    const row = node('div', 'suggestion-provenance');
    if (rule) row.appendChild(node('span', 'suggestion-meta-chip', `Règle : ${rule}`));
    if (Number.isFinite(occurrences) && occurrences > 0) {
      row.appendChild(node('span', 'suggestion-meta-chip', `${occurrences} occurrence${occurrences > 1 ? 's' : ''}`));
    }
    if (Number.isFinite(sessionCount) && sessionCount > 0) {
      const singular = sessionUnit.endsWith('s') ? sessionUnit.slice(0, -1) : sessionUnit;
      row.appendChild(node('span', 'suggestion-meta-chip', `${sessionCount} ${sessionCount > 1 ? sessionUnit : singular}`));
    }
    if (periodLabel) {
      row.appendChild(node('span', 'suggestion-meta-chip', `Période : ${periodLabel}`));
    }
    if (confidence?.label) {
      const mod = confidenceModifier(confidence.level);
      const scoreLabel = Number.isFinite(confidence.score) ? ` · ${Math.round(confidence.score * 100)} %` : '';
      row.appendChild(node('span', `suggestion-meta-chip suggestion-confidence suggestion-confidence--${mod}`, `Confiance : ${confidence.label}${scoreLabel}`));
    }
    if (learning?.active) {
      const delta = Math.round((learning.adjustment || 0) * 100);
      const deltaLabel = delta > 0 ? `+${delta}` : String(delta);
      row.appendChild(node(
        'span',
        'suggestion-meta-chip suggestion-learning-chip',
        `Ajustée ${deltaLabel} pts · ${learning.rated} retours`
      ));
    } else if (learning?.rated > 0) {
      row.appendChild(node(
        'span',
        'suggestion-meta-chip',
        `Apprentissage ${learning.rated}/${learning.required} retours`
      ));
    }
    return row;
  }

  function computeBehaviorCandidatesSignature(candidates) {
    return candidates
      .map(c => `${c.id}:${c.occurrences}:${c.supportSessions}:${c.confidence?.score ?? 0}`)
      .join('|');
  }

  function scheduleInsightsRefresh(currentSignature) {
    if (!isConsentGranted()) return;
    const behavior = getBehaviorTracking();
    if (!behavior || insightsState.running) return;

    const meta = getBehaviorDetectionMeta();
    const now = Date.now();
    const neverRan = meta.lastRunAt === 0 && !insightsState.hasCompletedInitialRun;
    const cooldownElapsed = (now - Math.max(insightsState.lastRunAt, meta.lastRunAt)) > 60_000;

    if (!neverRan && !cooldownElapsed) return;

    insightsState.running = true;
    insightsState.lastRunAt = now;

    runPatternDetection()
      .then(() => {
        const updatedCandidates = getFeatureCandidates({ limit: 4 });
        const updatedSignature = computeBehaviorCandidatesSignature(updatedCandidates);
        const wasFirstRun = !insightsState.hasCompletedInitialRun;
        insightsState.hasCompletedInitialRun = true;
        insightsState.lastRunAt = Date.now();
        insightsState.lastSignature = updatedSignature;
        insightsState.running = false;
        if ((state.tab === 'insights' || state.tab === 'dashboard') && (updatedSignature !== currentSignature || wasFirstRun)) {
          rerender();
        }
      })
      .catch(() => {
        insightsState.running = false;
      });
  }

  /**
   * Observations & Suggestions personnalisées :
   * Sépare strictement les observations métier (habitudes personnelles)
   * et les hypothèses comportementales locales (utilisation de TimeTracker).
   */
  function insightsCard() {
    const { card: c, body: cardBody } = createCollapsibleCard({
      key: 'insights-card',
      title: 'Observations & Suggestions personnalisées',
      className: 'insights-card',
      behaviorTarget: 'insights-card-toggle',
      forceOpen: true,
    });
    c.dataset.insightsCard = 'true';
    const qualitySuggestions = [];

    // -------------------------------------------------------------------------
    // Section A : Habitudes personnelles (moteur métier local)
    // -------------------------------------------------------------------------
    const { details: personalDetails, body: personalBody } = createCollapsibleSubpanel({
      key: 'insights-business',
      summaryText: 'Habitudes personnelles',
      className: 'insights-section-details',
      behaviorTarget: 'insights-business-toggle',
    });
    personalDetails.dataset.insightsSection = 'business';
    const personalSection = node('div', 'insights-section');
    const personalHeader = node('div', 'insights-section__header');
    personalHeader.append(
      node('span', 'insights-section__subtitle', 'Données métier locales : sessions, horaires, catégories'),
      createFeatureInfoButton('insights.info', 'Aide sur les habitudes locales')
    );
    personalSection.appendChild(personalHeader);

    const personalList = node('div', 'suggestions-list');
    const nowDate = new Date();
    const generatedPersonalSuggestions = generatePersonalizedSuggestions({
      entries: state.entries,
      activities: state.activities,
      categories: state.categories,
      currentHour: nowDate.getHours(),
      currentMinute: nowDate.getMinutes(),
    });
    const personalSuggestions = insightsState.feedbackLoaded
      ? applySuggestionLearning(generatedPersonalSuggestions, insightsState.feedback, 'personal')
      : generatedPersonalSuggestions;
    qualitySuggestions.push(...personalSuggestions
      .filter(item => item.status !== 'insufficient_data' && item.status !== 'no_trend')
      .map(item => ({ ...item, feedbackSource: 'personal' })));

    for (const item of personalSuggestions) {
      const isStatus = item.status === 'insufficient_data' || item.status === 'no_trend';
      const box = node('div', `suggestion-box${isStatus ? ' suggestion-box--status' : ''}`);
      box.dataset.suggestionKind = item.kind || 'observation';
      box.dataset.suggestionStatus = item.status || item.type;

      const badgeRow = node('div', 'suggestion-badge-row');
      const badgeTone = isStatus ? 'neutral' : item.type;
      badgeRow.append(
        node('span', `suggestion-badge ${badgeTone}`, item.badge),
        node('span', 'suggestion-title', item.title)
      );
      box.appendChild(badgeRow);
      box.appendChild(node('p', 'suggestion-message', item.message));

      const sessionUnit = item.kind === 'usage_mode' ? 'sessions connues' : 'jours';
      box.appendChild(renderProvenanceRow({
        rule: item.rule,
        occurrences: item.occurrences,
        sessionCount: item.sessionCount,
        sessionUnit,
        periodLabel: item.periodLabel,
        confidence: isStatus ? null : item.confidence,
        learning: isStatus ? null : item.learning,
      }));

      if (item.action) {
        const actionRow = node('div', 'suggestion-action-row');
        const startBtn = button(item.action.label, 'small primary', 'suggestion-start-activity');
        startBtn.onclick = () => {
          startTimer(item.action.activity, item.action.categoryId ?? null, today(), nowTime());
        };
        actionRow.appendChild(startBtn);
        box.appendChild(actionRow);
      }
      if (!isStatus) box.appendChild(suggestionFeedbackRow(item, 'personal'));

      personalList.appendChild(box);
    }
    personalSection.appendChild(personalList);
    personalBody.appendChild(personalSection);
    cardBody.appendChild(personalDetails);

    // -------------------------------------------------------------------------
    // Section B : Utilisation de TimeTracker (moteur comportemental local)
    // -------------------------------------------------------------------------
    const { details: behaviorDetails, body: behaviorBody } = createCollapsibleSubpanel({
      key: 'insights-behavior',
      summaryText: 'Utilisation de TimeTracker (100 % local)',
      className: 'insights-section-details',
      behaviorTarget: 'insights-behavior-toggle',
    });
    behaviorDetails.dataset.insightsSection = 'behavior';
    const behaviorSection = node('div', 'insights-section');
    const behaviorHeader = node('div', 'insights-section__header');
    const behaviorTitleWrap = node('div', 'insights-section__title-row');
    behaviorTitleWrap.append(
      node('span', 'insights-privacy-pill', '100 % local · jamais transmis')
    );
    behaviorHeader.append(
      behaviorTitleWrap,
      node('span', 'insights-section__subtitle', 'Parcours récurrents, formulaires et points de friction potentiels')
    );
    behaviorSection.appendChild(behaviorHeader);

    const behaviorList = node('div', 'suggestions-list');
    const consentGranted = isConsentGranted();
    const behaviorInstance = getBehaviorTracking();

    if (!consentGranted) {
      const box = node('div', 'suggestion-box suggestion-box--status');
      box.dataset.suggestionStatus = 'consent_disabled';
      const badgeRow = node('div', 'suggestion-badge-row');
      badgeRow.append(
        node('span', 'suggestion-badge neutral', 'Suivi désactivé'),
        node('span', 'suggestion-title', 'Consentement requis pour l’analyse d’interface')
      );
      box.appendChild(badgeRow);
      box.appendChild(node(
        'p',
        'suggestion-message',
        'L’analyse locale des parcours et points de friction est désactivée. Vos habitudes personnelles ci-dessus continuent de fonctionner uniquement à partir de vos entrées.'
      ));
      behaviorList.appendChild(box);
    } else if (!behaviorInstance) {
      const box = node('div', 'suggestion-box suggestion-box--status');
      box.dataset.suggestionStatus = 'insufficient_data';
      const badgeRow = node('div', 'suggestion-badge-row');
      badgeRow.append(
        node('span', 'suggestion-badge neutral', 'En attente'),
        node('span', 'suggestion-title', 'Collecteur local non actif')
      );
      box.appendChild(badgeRow);
      box.appendChild(node('p', 'suggestion-message', 'Les observations d’utilisation apparaîtront ici dès que le collecteur comportemental local sera initialisé.'));
      behaviorList.appendChild(box);
    } else {
      const candidates = getFeatureCandidates({ limit: 4 });
      const learnedCandidates = insightsState.feedbackLoaded
        ? applySuggestionLearning(candidates, insightsState.feedback, 'behavior')
        : candidates;
      qualitySuggestions.push(...learnedCandidates.map(item => ({ ...item, feedbackSource: 'behavior' })));
      const currentSignature = computeBehaviorCandidatesSignature(candidates);
      scheduleInsightsRefresh(currentSignature);

      const meta = getBehaviorDetectionMeta();
      if (!candidates.length) {
        const box = node('div', 'suggestion-box suggestion-box--status');
        const isAnalyzing = insightsState.running && !insightsState.hasCompletedInitialRun && meta.lastRunAt === 0;
        const isInsufficient = !isAnalyzing && meta.eventCountAtRun >= 0 && meta.eventCountAtRun < 4;
        box.dataset.suggestionStatus = isInsufficient ? 'insufficient_data' : 'no_trend';

        const badgeRow = node('div', 'suggestion-badge-row');
        badgeRow.append(
          node('span', 'suggestion-badge neutral', isAnalyzing ? 'Analyse en cours' : isInsufficient ? 'Données insuffisantes' : 'Aucune tendance'),
          node('span', 'suggestion-title', isAnalyzing ? 'Détection locale en cours…' : isInsufficient ? 'Historique d’interactions court' : 'Aucune friction ou routine d’interface détectée')
        );
        box.appendChild(badgeRow);
        box.appendChild(node(
          'p',
          'suggestion-message',
          isAnalyzing
            ? 'Analyse des interactions locales en cours sur votre appareil…'
            : isInsufficient
              ? `Données encore insuffisantes (${meta.eventCountAtRun} interaction${meta.eventCountAtRun > 1 ? 's' : ''}) pour formuler une hypothèse fiable.`
              : 'Aucune séquence répétée multi-sessions ni point de friction notable observé pour le moment.'
        ));
        if (!isAnalyzing) {
          box.appendChild(renderProvenanceRow({
            rule: isInsufficient ? 'Échantillon minimal comportemental non atteint' : 'Seuils multi-sessions non atteints',
            occurrences: meta.eventCountAtRun > 0 ? meta.eventCountAtRun : 0,
            periodLabel: 'Historique local',
          }));
        }
        behaviorList.appendChild(box);
      } else {
        for (const candidate of learnedCandidates) {
          const box = node('div', 'suggestion-box');
          box.dataset.suggestionKind = candidate.kind || 'workflow';
          box.dataset.suggestionStatus = candidate.status || 'hypothesis';

          const badgeRow = node('div', 'suggestion-badge-row');
          const kindLabel = BEHAVIOR_KIND_LABELS[candidate.kind] || candidate.category || 'Utilisation';
          badgeRow.append(
            node('span', 'suggestion-badge hypothesis', 'Hypothèse à confirmer'),
            node('span', 'suggestion-title', kindLabel)
          );
          box.appendChild(badgeRow);
          box.appendChild(node('p', 'suggestion-message', candidate.description));
          box.appendChild(renderProvenanceRow({
            rule: candidate.rule,
            occurrences: candidate.occurrences,
            sessionCount: candidate.supportSessions,
            sessionUnit: 'sessions',
            periodLabel: candidate.periodLabel,
            confidence: candidate.confidence,
            learning: candidate.learning,
          }));
          box.appendChild(suggestionFeedbackRow(candidate, 'behavior'));
          behaviorList.appendChild(box);
        }
      }
    }

    behaviorSection.appendChild(behaviorList);
    behaviorBody.appendChild(behaviorSection);
    cardBody.appendChild(behaviorDetails);
    cardBody.prepend(suggestionQualityDashboard(qualitySuggestions));
    return c;
  }

  function categoriesPage() {
    return categoryManager.render();
  }

  function renderCommandPaletteModal() {
    const overlay = node('div', 'modal-overlay command-palette-overlay');
    overlay.dataset.commandPaletteOverlay = 'true';

    const dialog = node('div', 'modal-box command-palette-dialog');
    dialog.dataset.commandPaletteDialog = 'true';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'command-palette-title');

    const heading = node('div', 'command-palette-heading');
    const headingCopy = node('div', 'command-palette-heading-copy');
    headingCopy.append(
      node('span', 'command-palette-eyebrow', 'ACCÈS RAPIDE'),
      node('h2', 'command-palette-title', 'Que souhaitez-vous faire ?')
    );
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'command-palette-close';
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', 'Fermer la palette');
    heading.append(headingCopy, closeBtn);

    const searchWrap = node('div', 'command-palette-search-wrap');
    searchWrap.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>';
    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'command-palette-input';
    searchInput.placeholder = 'Rechercher une page, une activité ou une action…';
    searchInput.autocomplete = 'off';
    searchInput.autocapitalize = 'off';
    searchInput.spellcheck = false;
    searchInput.value = commandPaletteQuery;
    searchInput.setAttribute('role', 'combobox');
    searchInput.setAttribute('aria-autocomplete', 'list');
    searchInput.setAttribute('aria-expanded', 'true');
    searchInput.setAttribute('aria-controls', 'command-palette-results');
    searchWrap.appendChild(searchInput);

    const results = node('div', 'command-palette-results');
    results.id = 'command-palette-results';
    results.setAttribute('role', 'listbox');
    results.setAttribute('aria-label', 'Actions disponibles');

    const footer = node('div', 'command-palette-footer');
    const resultCount = node('span', 'command-palette-count', '');
    const keyHints = node('span', 'command-palette-key-hints', '↑ ↓ Naviguer · Entrée Ouvrir · Échap Fermer');
    footer.append(resultCount, keyHints);

    dialog.append(heading, searchWrap, results, footer);
    overlay.appendChild(dialog);

    const closePalette = () => {
      if (state.modal?.type !== 'command-palette') return;
      state.modal = null;
      commandPaletteQuery = '';
      commandPaletteActiveIndex = 0;
      rerender();
    };
    closeBtn.onclick = closePalette;

    const navigate = (route) => {
      routeManager.navigate(route);
      rerender();
    };

    const buildCommands = () => {
      const commands = [
        {
          id: 'create-main-activity',
          section: 'Actions rapides',
          icon: '+',
          label: 'Créer une activité principale',
          description: 'Créer une activité autonome avec son chronomètre global',
          keywords: 'nouvelle activité principale ajouter enregistrer',
          action: () => openActivityCreateMode('main'),
        },
        {
          id: 'create-sub-activity',
          section: 'Actions rapides',
          icon: '↳',
          label: 'Créer une sous-activité',
          description: 'Créer une action rattachée à une activité principale',
          keywords: 'nouvelle sous activité enfant rattacher',
          action: () => openActivityCreateMode('sub'),
        },
        {
          id: 'manual-entry',
          section: 'Actions rapides',
          icon: '✎',
          label: 'Saisie manuelle',
          description: 'Enregistrer une activité sans lancer le chronomètre',
          keywords: 'entrée manuelle temps durée historique',
          action: () => {
            entryExpandedKey = 'entry-manual';
            navigate('entry');
          },
        },
        {
          id: 'create-category',
          section: 'Actions rapides',
          icon: '＋',
          label: 'Créer une catégorie',
          description: 'Organiser les activités dans l’arborescence',
          keywords: 'nouvelle catégorie organiser dossier',
          action: () => openCategoryCreateModal(),
        },
        {
          id: 'navigation-entry',
          section: 'Navigation',
          icon: '◷',
          label: 'Ouvrir Chrono & Saisie',
          description: 'Lancer, reprendre ou enregistrer une activité',
          keywords: 'timer chrono minuterie démarrer pause',
          shortcut: 'Alt 1',
          action: () => navigate('entry'),
        },
        {
          id: 'navigation-categories',
          section: 'Navigation',
          icon: '▦',
          label: 'Ouvrir les catégories',
          description: 'Parcourir et organiser l’arborescence',
          keywords: 'catégories arbre organisation',
          shortcut: 'Alt 3',
          action: () => navigate('categories'),
        },
        {
          id: 'navigation-activities',
          section: 'Navigation',
          icon: '⚡',
          label: 'Activités enregistrées',
          description: 'Retrouver, modifier et lancer une activité',
          keywords: 'catalogue favoris activités',
          action: () => navigate('activities'),
        },
        {
          id: 'navigation-templates',
          section: 'Navigation',
          icon: '☷',
          label: 'Gabarits et routines',
          description: 'Enchaîner plusieurs activités étape par étape',
          keywords: 'modèles routines processus étapes',
          action: () => navigate('templates'),
        },
        {
          id: 'navigation-entries',
          section: 'Navigation',
          icon: '◷',
          label: 'Historique des entrées',
          description: 'Consulter et corriger les sessions enregistrées',
          keywords: 'historique journal sessions entrées',
          action: () => navigate('entries'),
        },
        {
          id: 'navigation-tags',
          section: 'Navigation',
          icon: '◇',
          label: 'Étiquettes et jalons',
          description: 'Gérer les marqueurs temporels',
          keywords: 'tags marqueurs étapes phases',
          action: () => navigate('tags'),
        },
        {
          id: 'navigation-sync',
          section: 'Navigation',
          icon: '⇄',
          label: 'Synchronisation',
          description: 'Retrouver les options multi-appareils',
          keywords: 'google drive partage webrtc appareils',
          action: () => navigate('sync'),
        },
        {
          id: 'navigation-data',
          section: 'Navigation',
          icon: '▤',
          label: 'Gestion des données',
          description: 'Importer, exporter ou restaurer des données',
          keywords: 'export import sauvegarde corbeille',
          action: () => navigate('data'),
        },
        {
          id: 'navigation-pages',
          section: 'Navigation',
          icon: '▦',
          label: 'Pages et outils',
          description: 'Afficher toutes les fonctionnalités',
          keywords: 'outils pages menu',
          action: () => navigate('pages'),
        },
        {
          id: 'navigation-dashboard',
          section: 'Navigation',
          icon: '▥',
          label: 'Tableau de bord',
          description: 'Ouvrir la vue d’ensemble',
          keywords: 'dashboard statistiques graphiques',
          shortcut: 'Alt 2',
          action: () => navigate('dashboard'),
        },
      ];

      if (state.activeTimer) {
        commands.unshift({
          id: 'focus-mode',
          section: 'Actions rapides',
          icon: '◉',
          label: 'Activer le mode Focus',
          description: 'Masquer la navigation et conserver les commandes essentielles du chrono',
          keywords: 'concentration focus sans distraction',
          shortcut: 'Échap pour quitter',
          action: () => enterFocusMode(),
        });
        commands.unshift({
          id: 'active-timer',
          section: 'Actions rapides',
          icon: '▶',
          label: 'Revenir au chrono en cours',
          description: 'Session active : ' + (state.activeTimer.activity || 'Activité'),
          keywords: 'chrono actif reprendre session en cours',
          action: () => {
            entryExpandedKey = 'entry-timer';
            navigate('entry');
          },
        });
      }

      const recentActivities = [...(state.activities || [])]
        .filter(activity => String(activity?.label || activity?.activity || '').trim())
        .sort((a, b) => {
          const aLast = Date.parse(a.lastUsedAt || '') || 0;
          const bLast = Date.parse(b.lastUsedAt || '') || 0;
          return bLast - aLast || (Number(b.useCount) || 0) - (Number(a.useCount) || 0);
        })
        .slice(0, 40);

      for (const activity of recentActivities) {
        const name = String(activity.label || activity.activity || '').trim();
        const categoryId = activity.categoryId ?? activity.cat ?? null;
        const categoryPath = categoryId
          ? formatCategoryPath(state.categories, categoryId)
          : 'Catégorie à choisir au lancement';
        const content = activity.content || '';
        const startContent = activity.startContent || '';
        const endContent = activity.endContent || '';
        const hasProcess = Array.isArray(activity.steps) && activity.steps.length > 0;
        commands.push({
          id: 'start-activity-' + (activity.id || name),
          section: 'Activités récentes',
          icon: '▶',
          label: 'Démarrer · ' + name,
          description: categoryPath,
          keywords: 'activité lancer démarrer chrono timer ' + name + ' ' + categoryPath,
          action: () => {
            routeManager.navigate('entry');
            trackEvent('saved_activity_started');
            if (hasProcess) {
              startActivityProcessRun(activity);
            } else {
              startTimer(name, categoryId, today(), nowTime(), {
                activityId: activity.id || null,
                content,
                startContent,
                endContent,
              });
            }
          },
        });

        if (state.activeTimer && !hasProcess) {
          commands.push({
            id: 'parallel-activity-' + (activity.id || name),
            section: 'Activités récentes',
            icon: '⏱',
            label: 'En parallèle · ' + name,
            description: categoryPath + ' · sans interrompre le chrono principal',
            keywords: 'activité parallèle simultané lancer ' + name + ' ' + categoryPath,
            action: () => {
              routeManager.navigate('entry');
              handleStartAsyncTimer(name, categoryId, {
                activityId: activity.id || null,
                targetMins: activity.defaultTargetMins ?? null,
                content,
                startContent,
                endContent,
              });
            },
          });
        }
      }

      return commands;
    };

    let visibleItems = [];
    const executeItem = (item) => {
      if (!item || typeof item.action !== 'function') return;
      state.modal = null;
      commandPaletteQuery = '';
      commandPaletteActiveIndex = 0;
      try {
        item.action();
      } catch (error) {
        errorManager.handleError(error, 'command-palette');
        rerender();
      }
    };

    const renderResults = () => {
      results.replaceChildren();
      visibleItems = filterCommandPaletteItems(buildCommands(), commandPaletteQuery, { limit: 28 });
      if (commandPaletteActiveIndex >= visibleItems.length) {
        commandPaletteActiveIndex = Math.max(0, visibleItems.length - 1);
      }

      if (!visibleItems.length) {
        results.appendChild(node('div', 'command-palette-empty', 'Aucune action ne correspond. Essayez un autre terme.'));
        resultCount.textContent = '0 résultat';
        searchInput.removeAttribute('aria-activedescendant');
        return;
      }

      let currentSection = null;
      visibleItems.forEach((item, index) => {
        if (item.section !== currentSection) {
          currentSection = item.section;
          results.appendChild(node('div', 'command-palette-group-label', currentSection));
        }

        const option = document.createElement('button');
        option.type = 'button';
        option.className = 'command-palette-option' + (index === commandPaletteActiveIndex ? ' is-active' : '');
        option.id = 'command-palette-option-' + index;
        option.dataset.commandPaletteIndex = String(index);
        option.setAttribute('role', 'option');
        option.setAttribute('aria-selected', String(index === commandPaletteActiveIndex));
        const icon = node('span', 'command-palette-option-icon', item.icon || '↗');
        const copy = node('span', 'command-palette-option-copy');
        copy.append(
          node('span', 'command-palette-option-label', item.label),
          node('span', 'command-palette-option-description', item.description || '')
        );
        option.append(icon, copy);
        if (item.shortcut) {
          option.appendChild(node('kbd', 'command-palette-option-shortcut', item.shortcut));
        }
        option.onclick = () => executeItem(visibleItems[index]);
        results.appendChild(option);
      });

      resultCount.textContent = visibleItems.length + ' action' + (visibleItems.length > 1 ? 's' : '');
      searchInput.setAttribute('aria-activedescendant', 'command-palette-option-' + commandPaletteActiveIndex);
    };

    searchInput.oninput = () => {
      commandPaletteQuery = searchInput.value;
      commandPaletteActiveIndex = 0;
      renderResults();
    };
    searchInput.onkeydown = (event) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        commandPaletteActiveIndex = moveCommandPaletteSelection(
          commandPaletteActiveIndex,
          event.key === 'ArrowDown' ? 1 : -1,
          visibleItems.length
        );
        renderResults();
        results.querySelector('.command-palette-option.is-active')?.scrollIntoView?.({ block: 'nearest' });
      } else if (event.key === 'Enter') {
        event.preventDefault();
        executeItem(visibleItems[commandPaletteActiveIndex]);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        closePalette();
      }
    };

    isolateModalEvents(overlay, dialog, { onBackdropClose: closePalette });
    renderResults();

    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        if (searchInput.isConnected) {
          searchInput.focus();
          searchInput.select();
        }
      });
    }
    return overlay;
  }

  function modal() {
    const m = state.modal;
    if (!m) return document.createDocumentFragment();
    if (m.type === 'command-palette') return renderCommandPaletteModal();

    if (m.type === 'custom-category-editor') {
      return renderCategoryEditorModal({
        state,
        modal: m,
        persist,
        rerender,
        onBeforeMutation: (label) => recordUndoCheckpoint(label),
      });
    }

    if (m.type === 'custom-category-delete-confirm') {
      return renderCategoryDeleteConfirmModal({
        state,
        modal: m,
        persist,
        rerender,
        onBeforeMutation: (label) => recordUndoCheckpoint(label),
        onCategoryDeleted: ({
          category,
          descendants,
          reassignedEntryCategoryIds,
          reassignedActivityCategoryIds,
        }) => {
          const trashRec = recordDeletedItem({
            kind: TRASH_ITEM_KINDS.CATEGORY,
            item: category,
            related: {
              descendants,
              reassignedEntryCategoryIds,
              reassignedActivityCategoryIds,
            },
          });
          errorManager.notifyInfo(
            `Catégorie « ${category.label} » supprimée.`,
            6000,
            trashRec
              ? {
                  action: {
                    label: 'Annuler',
                    behaviorTarget: 'notice-undo-delete',
                    onAction: () => handleRestoreDeletedItem(trashRec.id),
                  },
                }
              : {}
          );
        },
      });
    }

    if (m.type === 'template-editor') {
      return renderTemplateEditorModal({
        state,
        modal: m,
        onClose: () => {
          state.modal = null;
          rerender();
        },
        onSaveTemplate: handleSaveTemplate,
      });
    }

    if (m.type === 'template-manual-log') {
      return renderTemplateManualLogModal({
        state,
        modal: m,
        onClose: () => {
          state.modal = null;
          rerender();
        },
        onSubmitManualLog: handleSubmitManualTemplateLog,
      });
    }

    if (m.type === 'activity-process-start-picker') {
      return renderTemplateStartPickerModal({
        state,
        modal: m,
        onClose: () => {
          state.modal = null;
          rerender();
        },
        onStartWithIndex: (_templateId, startIndex, steps) => {
          const activity = (state.activities || []).find(item => item.id === m.activityId);
          state.modal = null;
          if (activity) startActivityProcessRun(activity, {
            ...(m.options || {}),
            startIndex,
            steps,
          });
        },
      });
    }

    if (m.type === 'template-start-picker') {
      return renderTemplateStartPickerModal({
        state,
        modal: m,
        onClose: () => {
          state.modal = null;
          rerender();
        },
        onStartWithIndex: (templateId, startIndex, steps) => {
          state.modal = null;
          handleStartTemplateRunWithOptions(templateId, startIndex, steps);
        },
      });
    }

    if (m.type === 'geo-picker') {
      return renderGeoPickerModal({
        modal: m,
        onClose: () => {
          state.modal = null;
          rerender();
        },
        onConfirmLocation: (loc) => {
          if (typeof m.onConfirm === 'function') {
            m.onConfirm(loc);
          } else {
            state.modal = null;
            rerender();
          }
        },
      });
    }

    if (m.type === 'entry-split') {
      return renderEntrySplitModal({
        state,
        modal: m,
        onClose: () => {
          state.modal = null;
          rerender();
        },
        onSplitEntry: handleSplitEntry,
      });
    }

    if (m.type === 'merge-items') {
      return renderMergeModal({
        state,
        modal: m,
        onClose: () => {
          state.modal = null;
          rerender();
        },
        onSwitchMode: (nextMode) => {
          state.modal = {
            ...m,
            mode: nextMode,
          };
          rerender();
        },
        onSubmitCategoryMerge: handleMergeCategories,
        onSubmitActivityMerge: handleMergeActivities,
      });
    }

    if (m.type === 'category' || m.type === 'rename') {
      const mode = m.type === 'rename' ? 'edit' : 'create';
      return renderCategoryEditorModal({
        state,
        modal: {
          mode,
          categoryId: m.id || null,
          parentId: m.parentId ?? null,
          color: m.color || null,
          label: m.label || '',
        },
        persist,
        rerender,
        onBeforeMutation: (label) => recordUndoCheckpoint(label),
      });
    }

    const overlay = node('div', 'modal-overlay');
    const closeModal = () => {
      state.modal = null;
      if (m.type === 'pwa-ios-guide' || m.type === 'pwa-install-guide') {
        pwaController.closeIOSGuide();
      }
      rerender();
    };

    if (m.type === 'activity-create-mode') {
      const box = node('div', 'modal-box activity-create-mode-modal');
      box.dataset.activityCreateMode = 'true';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', 'Choisir le type d’activité à créer');
      const head = node('div', 'modal-head');
      head.appendChild(node('h2', 'card-title', 'Que souhaitez-vous créer ?'));
      const close = button('×', 'modal-close', 'activity-create-mode-close');
      close.setAttribute('aria-label', 'Fermer');
      close.onclick = closeModal;
      head.appendChild(close);
      box.appendChild(head);
      box.appendChild(node('p', 'muted', 'Choisissez un mode de création. Les deux types d’activité sont enregistrés séparément dans le catalogue.'));
      const choices = node('div', 'activity-create-mode-choices');
      const mainChoice = button('Activité principale', 'activity-create-mode-choice', 'create-main-activity');
      mainChoice.appendChild(node('span', 'activity-create-mode-description', 'Créer une activité autonome, qui pourra servir de chronomètre global.'));
      mainChoice.onclick = () => openActivityCreateMode('main', m.categoryId || null);
      const subChoice = button('Sous-activité', 'activity-create-mode-choice', 'create-sub-activity');
      subChoice.appendChild(node('span', 'activity-create-mode-description', 'Créer une action rattachée obligatoirement à une activité principale.'));
      subChoice.onclick = () => openActivityCreateMode('sub', m.categoryId || null);
      choices.append(mainChoice, subChoice);
      box.appendChild(choices);
      overlay.appendChild(box);
      isolateModalEvents(overlay, box, { onBackdropClose: closeModal });
      return overlay;
    }

    if (m.type === 'master-activity-tutorial') {
      const steps = [
        { title: '1. Démarrer l’activité principale', text: 'Dans « Lancer un chrono par recherche », choisissez « Chrono normal », saisissez l’activité globale (par exemple « Aller à la mosquée »), puis démarrez-la. Son chronomètre mesure toute la durée, du début à la fin.', example: 'Activité principale · Aller à la mosquée', detail: 'Le chronomètre principal reste actif pendant tout le parcours.' },
        { title: '2. Ajouter une sous-activité', text: 'Sans arrêter l’activité principale, sélectionnez « ↳ Sous-activité ». Recherchez une action précise, par exemple « Se laver », puis démarrez-la.', example: 'Sous-activité · Se laver', detail: 'La sous-activité est automatiquement rattachée à l’activité principale en cours.' },
        { title: '3. Mesurer les deux durées séparément', text: 'Les deux chronomètres avancent en même temps : le principal mesure la durée globale et la sous-activité mesure uniquement sa propre durée. Vous pouvez ensuite démarrer une autre sous-activité.', example: 'Aller à la mosquée  00:18:42\n└ Se laver          00:04:10', detail: 'Terminer une sous-activité ne met jamais fin à l’activité principale.' },
        { title: '4. Terminer une sous-activité', text: 'Appuyez sur « Terminer » dans la ligne de la sous-activité. Son temps est enregistré dans l’historique avec le lien vers l’activité principale. Le chronomètre principal continue.', example: '✓ Se laver · enregistré · Dans : Aller à la mosquée', detail: 'Vous pouvez lancer une nouvelle sous-activité tant que le principal tourne.' },
        { title: '5. Terminer l’activité principale', text: 'Lorsque l’ensemble de l’activité est terminé, arrêtez le chronomètre principal. Son temps global est enregistré indépendamment des sous-activités.', example: 'Activité principale · durée totale : 00:32:15', detail: 'Vous retrouvez ensuite le temps global et les durées détaillées dans l’historique.' }
      ];
      const stepIndex = Math.max(0, Math.min(steps.length - 1, Number(m.step) || 0));
      const current = steps[stepIndex];
      const overlay = node('div', 'modal-overlay master-activity-tutorial-overlay');
      const box = node('div', 'modal-box master-activity-tutorial');
      box.dataset.masterActivityTutorial = 'true';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', 'Tutoriel : activité principale et sous-activités');
      const head = node('div', 'modal-head');
      head.appendChild(node('h2', 'card-title', 'Tutoriel · Activité principale'));
      const closeBtn = button('×', 'modal-close', 'master-activity-tutorial-close');
      closeBtn.setAttribute('aria-label', 'Fermer le tutoriel');
      closeBtn.onclick = closeModal;
      head.appendChild(closeBtn);
      box.appendChild(head);
      const progress = node('div', 'master-tutorial-progress');
      progress.setAttribute('aria-label', `Étape ${stepIndex + 1} sur ${steps.length}`);
      for (let idx = 0; idx < steps.length; idx += 1) {
        progress.appendChild(node('span', `master-tutorial-progress-segment${idx <= stepIndex ? ' is-done' : ''}`));
      }
      box.append(progress, node('div', 'master-tutorial-step-count', `Étape ${stepIndex + 1} / ${steps.length}`));
      box.appendChild(node('h3', 'master-tutorial-step-title', current.title));
      box.appendChild(node('p', 'master-tutorial-step-text', current.text));
      const example = node('pre', 'master-tutorial-example', current.example);
      example.setAttribute('aria-label', 'Exemple visuel');
      box.appendChild(example);
      box.appendChild(node('p', 'master-tutorial-detail muted', current.detail));
      const actions = node('div', 'master-tutorial-actions');
      const previous = button('← Précédent', 'secondary', 'master-activity-tutorial-previous');
      previous.disabled = stepIndex === 0;
      previous.onclick = () => { state.modal = { ...m, step: stepIndex - 1 }; rerender(); };
      const next = button(stepIndex === steps.length - 1 ? 'Terminer ✓' : 'Suivant →', 'primary', 'master-activity-tutorial-next');
      next.onclick = () => {
        if (stepIndex === steps.length - 1) { closeModal(); return; }
        state.modal = { ...m, step: stepIndex + 1 };
        rerender();
      };
      actions.append(previous, next);
      box.appendChild(actions);
      overlay.appendChild(box);
      isolateModalEvents(overlay, box, { onBackdropClose: closeModal });
      return overlay;
    }

    if (m.type === 'timer-end-prompt') {
      const box = node('div', 'modal-box timer-end-prompt-modal');
      box.dataset.timerEndPromptModal = 'true';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', `Fin de ${m.activity || 'l’activité'}`);
      const head = node('div', 'modal-head');
      head.appendChild(node('h2', 'card-title', `Fin de « ${m.activity || 'Activité'} » · À lire / dire`));
      const close = button('×', 'modal-close', 'modal-close');
      close.onclick = closeModal;
      head.appendChild(close);
      box.appendChild(head);

      const contentBox = node('div', 'timer-end-prompt-card');
      contentBox.appendChild(node('div', 'timer-content-block-text', m.endContent || ''));
      box.appendChild(contentBox);

      const actions = node('div', 'action-row');
      const okBtn = button('Compris', 'primary', 'timer-end-prompt-modal-close');
      okBtn.onclick = () => {
        lastCompletedEndPrompt = null;
        closeModal();
      };
      const openChronoBtn = button('Ouvrir Chrono', 'secondary', 'timer-end-prompt-open-chrono');
      openChronoBtn.onclick = () => {
        state.modal = null;
        routeManager.navigate('entry');
        rerender();
      };
      actions.append(okBtn, openChronoBtn);
      box.appendChild(actions);

      overlay.appendChild(box);
      isolateModalEvents(overlay, box, { onBackdropClose: closeModal });
      return overlay;
    }

    if (m.type === 'confirm-abandon-timer') {
      const box = node('div', 'modal-box confirm-abandon-modal');
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', 'Confirmer l’abandon du chronomètre');
      const head = node('div', 'modal-head');
      head.appendChild(node('h2', 'card-title', 'Abandonner le chronomètre sans enregistrer ?'));
      const close = button('×', 'modal-close', 'modal-close');
      close.onclick = closeModal;
      head.appendChild(close);
      box.appendChild(head);

      const running = state.activeTimer;
      const elapsedLabel = running ? clock(elapsedSeconds(running)) : '00:00:00';
      box.appendChild(
        node(
          'p',
          'muted',
          running
            ? `Le chronomètre en cours pour « ${running.activity} » (${elapsedLabel}) ne sera pas enregistré dans l’historique.`
            : 'Aucun chronomètre actif.'
        )
      );

      const actions = node('div', 'action-row');
      const confirmBtn = button('Abandonner sans enregistrer', 'danger', 'timer-abandon-confirm');
      confirmBtn.onclick = () => {
        state.modal = null;
        cancelActiveTimer({ confirmed: true, autoResume: m.autoResume });
      };
      const saveInsteadBtn = button('Arrêter & enregistrer', 'primary', 'timer-abandon-save-instead');
      saveInsteadBtn.onclick = () => {
        state.modal = null;
        stopTimer();
      };
      const keepBtn = button('Conserver le chrono', 'secondary', 'timer-abandon-dismiss');
      keepBtn.onclick = closeModal;
      actions.append(saveInsteadBtn, confirmBtn, keepBtn);
      box.appendChild(actions);

      overlay.appendChild(box);
      isolateModalEvents(overlay, box, { onBackdropClose: closeModal });
      return overlay;
    }

    if (m.type === 'timer-transition-conflict') {
      const box = node('div', 'modal-box timer-conflict-modal');
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', 'Un chronomètre est déjà actif');
      const head = node('div', 'modal-head');
      head.appendChild(node('h2', 'card-title', 'Un chronomètre est déjà en cours'));
      const close = button('×', 'modal-close', 'modal-close');
      close.onclick = closeModal;
      head.appendChild(close);
      box.appendChild(head);

      const running = state.activeTimer;
      const req = m.nextRequest || {};
      const nextName = req.activity || 'Nouvelle activité';
      const elapsedLabel = running ? clock(elapsedSeconds(running)) : '00:00:00';

      box.appendChild(
        node(
          'p',
          'muted',
          running
            ? `Chrono actif : « ${running.activity} » (${elapsedLabel}). Que souhaitez-vous faire avant de démarrer « ${nextName} » ?`
            : `Souhaitez-vous démarrer « ${nextName} » ?`
        )
      );

      const dispatchNext = (modeOpts = {}) => {
        state.modal = null;
        if (req.kind === 'activity-process') {
          const procAct = (state.activities || []).find(item => item.id === req.activityId);
          if (procAct) {
            startActivityProcessRun(procAct, {
              ...(req.options || {}),
              ...modeOpts,
            });
          }
          return;
        }
        if (req.kind === 'template-options') {
          handleStartTemplateRunWithOptions(req.templateId, req.startIndex, req.customSteps, {
            ...(req.options || {}),
            ...modeOpts,
          });
          return;
        }
        if (req.kind === 'template') {
          handleStartTemplateRun(req.templateId, {
            ...(req.options || {}),
            ...modeOpts,
          });
          return;
        }
        startTimer(req.activity, req.categoryId, req.date, req.startTime, {
          ...(req.options || {}),
          ...modeOpts,
        });
      };

      const actions = node('div', 'action-row timer-conflict-actions');
      const pauseAndStartBtn = button(
        '⏸ Mettre en pause et démarrer',
        'primary',
        'conflict-pause-and-start'
      );
      pauseAndStartBtn.onclick = () => dispatchNext({ pauseCurrent: true });

      const stopAndStartBtn = button(
        '✓ Arrêter & enregistrer, puis démarrer',
        'secondary',
        'conflict-stop-and-start'
      );
      stopAndStartBtn.onclick = () => dispatchNext({ stopCurrent: true });

      const cancelBtn = button('Annuler', 'secondary', 'conflict-cancel');
      cancelBtn.onclick = closeModal;

      actions.append(pauseAndStartBtn, stopAndStartBtn, cancelBtn);
      box.appendChild(actions);

      if (!m.confirmAbandonStep) {
        const abandonTrigger = button(
          'Abandonner le chrono actif (sans enregistrer)…',
          'small danger',
          'conflict-abandon-step'
        );
        abandonTrigger.onclick = () => {
          state.modal = { ...m, confirmAbandonStep: true };
          rerender();
        };
        box.appendChild(abandonTrigger);
      } else {
        const confirmZone = node('div', 'confirm-abandon-inline');
        confirmZone.appendChild(
          node(
            'p',
            'error',
            running
              ? `Confirmation requise : le temps déjà écoulé sur « ${running.activity} » (${elapsedLabel}) sera définitivement perdu.`
              : 'Confirmation requise.'
          )
        );
        const confirmAbandonBtn = button(
          'Confirmer l’abandon et démarrer',
          'danger',
          'conflict-confirm-abandon'
        );
        confirmAbandonBtn.onclick = () => dispatchNext({ confirmedAbandon: true });
        confirmZone.appendChild(confirmAbandonBtn);
        box.appendChild(confirmZone);
      }

      overlay.appendChild(box);
      isolateModalEvents(overlay, box, { onBackdropClose: closeModal });
      return overlay;
    }

    if (m.type === 'select-category-for-timer') {
      const box = node('div', 'modal-box select-category-timer-modal');
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', 'Choisir une catégorie');
      const head = node('div', 'modal-head');
      head.appendChild(node('h2', 'card-title', 'Catégorie requise pour démarrer'));
      const close = button('×', 'modal-close', 'modal-close');
      close.onclick = closeModal;
      head.appendChild(close);
      box.appendChild(head);

      const pending = m.pendingLaunch || {};
      box.appendChild(
        node(
          'p',
          'muted',
          `L’activité « ${pending.activity || 'Sans nom'} » n’a pas encore de catégorie. Sélectionnez une catégorie pour lancer le chronomètre :`
        )
      );

      const form = document.createElement('form');
      form.dataset.behaviorForm = 'select-category-timer-form';
      const catField = selectCategory(state.categories[0]?.id || '', false);
      catField.select.dataset.behaviorTarget = 'select-category-timer-input';
      form.appendChild(catField.wrap);

      const actions = node('div', 'action-row');
      const startBtn = button('▶ Démarrer avec cette catégorie', 'primary', 'select-category-timer-confirm');
      startBtn.type = 'submit';
      const cancelBtn = button('Annuler', 'secondary', 'select-category-timer-cancel');
      cancelBtn.onclick = closeModal;
      actions.append(startBtn, cancelBtn);
      form.appendChild(actions);

      form.onsubmit = (e) => {
        e.preventDefault();
        const chosenCat = catField.select.value;
        if (!chosenCat || !state.categories.some(c => c.id === chosenCat)) {
          errorManager.handleError(new Error('Veuillez sélectionner une catégorie valide.'), 'timer');
          return;
        }
        state.modal = null;
        if (pending.kind === 'async') {
          handleStartAsyncTimer(pending.activity, chosenCat, pending.options || {});
          return;
        }
        if (pending.kind === 'activity-process') {
          const procAct = (state.activities || []).find(item => item.id === pending.activityId);
          if (procAct) {
            const startIndex = Number.isInteger(pending.options?.startIndex) ? pending.options.startIndex : 0;
            const sourceSteps = Array.isArray(pending.options?.steps) && pending.options.steps.length
              ? pending.options.steps
              : (procAct.steps || []);
            const selectedSteps = sourceSteps.map((step, idx) =>
              idx === startIndex ? { ...step, categoryId: step.categoryId || chosenCat } : step
            );
            const nextSteps = (procAct.steps || []).map(step =>
              step.id === selectedSteps[startIndex]?.id ? { ...step, categoryId: step.categoryId || chosenCat } : step
            );
            const updatedAct = { ...procAct, categoryId: procAct.categoryId || chosenCat, steps: nextSteps };
            state.activities = state.activities.map(item => (item.id === procAct.id ? updatedAct : item));
            startActivityProcessRun(updatedAct, {
              ...(pending.options || {}),
              ...(Array.isArray(pending.options?.steps) ? { steps: selectedSteps } : {}),
            });
          }
          return;
        }
        if (pending.kind === 'template-options' || pending.kind === 'template') {
          const tpl = (state.activityTemplates || []).find(t => t.id === pending.templateId);
          if (tpl && Array.isArray(tpl.steps) && tpl.steps.length) {
            const nextSteps = tpl.steps.map((s, idx) =>
              idx === (pending.startIndex || 0) ? { ...s, categoryId: chosenCat } : s
            );
            state.activityTemplates = state.activityTemplates.map(t =>
              t.id === tpl.id ? { ...t, steps: nextSteps } : t
            );
          }
          if (pending.kind === 'template-options') {
            handleStartTemplateRunWithOptions(
              pending.templateId,
              pending.startIndex,
              pending.customSteps,
              pending.options || {}
            );
          } else {
            handleStartTemplateRun(pending.templateId, pending.options || {});
          }
          return;
        }
        startTimer(pending.activity, chosenCat, pending.date, pending.startTime, pending.options || {});
      };

      box.appendChild(form);
      overlay.appendChild(box);
      isolateModalEvents(overlay, box, { onBackdropClose: closeModal });
      return overlay;
    }

    if (m.type === 'account') {
      const box = node('div', 'modal-box');
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', 'Compte Google (OIDC)');
      const head = node('div', 'modal-head');
      const title = node('h2', 'card-title', 'Compte Google (OIDC)');
      const close = button('×', 'modal-close', 'modal-close');
      close.onclick = closeModal;
      head.append(title, close);
      box.appendChild(head);
      box.appendChild(accountSectionContent());
      overlay.appendChild(box);
      isolateModalEvents(overlay, box, { onBackdropClose: closeModal });
      return overlay;
    }

    if (m.type === 'pwa-ios-guide' || m.type === 'pwa-install-guide') {
      const isIos = m.type === 'pwa-ios-guide';
      const snap = pwaController.getSnapshot();
      const isDesktop = !isIos && snap.platform === 'desktop';
      const box = node('div', 'modal-box');
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      const head = node('div', 'modal-head');
      const title = node(
        'h2',
        'card-title',
        isIos
          ? 'Installer sur iPhone / iPad'
          : isDesktop
            ? 'Installer l’application'
            : 'Installer l’application mobile'
      );
      const close = button('×', 'modal-close', 'modal-close');
      close.onclick = closeModal;
      head.append(title, close);
      box.appendChild(head);

      const list = node('ol', 'mobile-guide-steps');
      if (isIos) {
        list.append(
          node('li', null, 'Ouvrez cette page dans Safari sur votre iPhone ou iPad.'),
          node('li', null, 'Appuyez sur le bouton Partager (carré avec une flèche vers le haut).'),
          node('li', null, 'Faites défiler vers le bas puis appuyez sur « Sur l’écran d’accueil ».')
        );
      } else if (isDesktop) {
        list.append(
          node('li', null, 'Cliquez sur l’icône d’installation dans la barre d’adresse de votre navigateur (Chrome ou Edge).'),
          node('li', null, 'Sélectionnez « Installer Carnet du temps ».'),
          node('li', null, 'L’application fonctionnera hors ligne dans une fenêtre dédiée.')
        );
      } else {
        list.append(
          node('li', null, 'Ouvrez le menu de votre navigateur (⋮ sur Android Chrome/Edge).'),
          node('li', null, 'Sélectionnez « Installer l’application » ou « Ajouter à l’écran d’accueil ».'),
          node('li', null, 'L’application fonctionnera hors ligne avec toutes vos données locales.')
        );
      }
      box.appendChild(list);

      const okBtn = button('Compris', 'primary mobile-guide-close', 'pwa-guide-close');
      okBtn.onclick = closeModal;
      box.appendChild(okBtn);
      overlay.appendChild(box);
      isolateModalEvents(overlay, box, { onBackdropClose: closeModal });
      return overlay;
    }

    if (m.type === 'export-options') {
      const hasSavePicker = typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function';
      const hasDirPicker = typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
      const hasShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
      const hasClipboard = typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function';

      const box = node('div', 'modal-box export-options-modal');
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', 'Exporter les données');

      const head = node('div', 'modal-head');
      const title = node('h2', 'card-title', 'Exporter les données');
      const close = button('×', 'modal-close', 'modal-close');
      close.onclick = closeModal;
      head.append(title, close);
      box.appendChild(head);

      box.appendChild(
        node(
          'p',
          'muted export-summary-line',
          `${state.entries.length} session${state.entries.length > 1 ? 's' : ''} · ${state.activities.length} activité${state.activities.length > 1 ? 's' : ''} · ${state.categories.length} catégorie${state.categories.length > 1 ? 's' : ''}`
        )
      );

      const form = node('form', 'export-options-form');
      form.dataset.behaviorForm = 'export-form';

      const formatWrap = node('div', 'field');
      formatWrap.appendChild(label('Format'));
      const formatSelect = document.createElement('select');
      formatSelect.dataset.behaviorField = 'export-format';
      const jsonOpt = document.createElement('option');
      jsonOpt.value = 'json';
      jsonOpt.textContent = 'JSON — Sauvegarde complète (réimportable)';
      const csvOpt = document.createElement('option');
      csvOpt.value = 'csv';
      csvOpt.textContent = 'CSV — Sessions uniquement (tableur)';
      formatSelect.append(jsonOpt, csvOpt);
      formatSelect.value = m.format === 'csv' ? 'csv' : 'json';
      formatWrap.appendChild(formatSelect);

      const filenameField = input(
        'Nom du fichier',
        'text',
        m.filename || sanitizeExportFilename('', formatSelect.value, today()),
        true,
        'export-filename'
      );

      formatSelect.onchange = () => {
        const nextFmt = formatSelect.value === 'csv' ? 'csv' : 'json';
        m.format = nextFmt;
        filenameField.input.value = sanitizeExportFilename(filenameField.input.value, nextFmt, today());
        m.filename = filenameField.input.value;
      };
      filenameField.input.oninput = () => {
        m.filename = filenameField.input.value;
      };

      const destField = node('div', 'field');
      destField.appendChild(label('Où enregistrer'));
      const destList = node('div', 'export-destination-list');
      destList.setAttribute('role', 'radiogroup');
      destList.setAttribute('aria-label', 'Où enregistrer');

      const destinations = [];
      if (hasSavePicker) {
        destinations.push({
          id: 'picker',
          title: 'Choisir l’emplacement sur l’appareil',
          desc: 'Ouvre la fenêtre « Enregistrer sous » pour choisir le dossier et le nom',
        });
      }
      if (hasDirPicker) {
        destinations.push({
          id: 'directory',
          title: 'Dossier personnalisé sur l’appareil',
          desc: exportDirectoryHandle
            ? `Dossier prêt : ${exportDirectoryHandle.name}`
            : 'Choisissez un dossier cible pour enregistrer directement',
          hasDirectoryPicker: true,
        });
      }
      destinations.push({
        id: 'download',
        title: 'Téléchargement du navigateur',
        desc: 'Enregistre dans le dossier Téléchargements (ou demande selon les réglages)',
      });
      if (hasShare) {
        destinations.push({
          id: 'share',
          title: 'Partager / Enregistrer vers une app',
          desc: 'Envoyer vers Fichiers, Drive, iCloud, e-mail…',
        });
      }
      if (hasClipboard) {
        destinations.push({
          id: 'clipboard',
          title: 'Copier dans le presse-papiers',
          desc: 'Copie le contenu exporté pour le coller où vous voulez',
        });
      }

      let selectedDest = destinations.some(d => d.id === m.destination)
        ? m.destination
        : (hasSavePicker ? 'picker' : 'download');

      const radioInputs = new Map();
      let dirSubEl = null;
      let dirPickBtn = null;

      const pickDirectory = async () => {
        if (!hasDirPicker) return false;
        try {
          const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
          exportDirectoryHandle = handle;
          selectedDest = 'directory';
          m.destination = 'directory';
          const dirRadio = radioInputs.get('directory');
          if (dirRadio) dirRadio.checked = true;
          if (dirSubEl) dirSubEl.textContent = `Dossier prêt : ${handle.name || 'Dossier choisi'}`;
          if (dirPickBtn) dirPickBtn.textContent = 'Changer de dossier';
          return true;
        } catch (err) {
          if (err?.name === 'AbortError') return false;
          if (err?.name === 'SecurityError' || err?.name === 'NotAllowedError') {
            errorManager.handleError(
              new Error('Le sélecteur de dossier système est bloqué dans cet aperçu. Utilisez le téléchargement navigateur ou ouvrez l’application dans un onglet dédié.'),
              'export'
            );
            return false;
          }
          errorManager.handleError(err, 'export');
          return false;
        }
      };

      for (const opt of destinations) {
        const rowLabel = document.createElement('label');
        rowLabel.className = 'export-destination-option';
        rowLabel.dataset.exportDestinationOption = opt.id;

        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = 'export-destination';
        radio.value = opt.id;
        radio.checked = opt.id === selectedDest;
        radio.dataset.behaviorField = 'export-destination';
        radio.onchange = () => {
          if (radio.checked) {
            selectedDest = opt.id;
            m.destination = opt.id;
          }
        };
        radioInputs.set(opt.id, radio);

        const textWrap = node('div', 'export-destination-text');
        textWrap.appendChild(node('strong', 'export-destination-title', opt.title));
        const subEl = node('span', 'muted export-destination-desc', opt.desc);
        textWrap.appendChild(subEl);

        if (opt.hasDirectoryPicker) {
          dirSubEl = subEl;
          const dirActions = node('div', 'export-directory-actions');
          dirPickBtn = button(
            exportDirectoryHandle ? 'Changer de dossier' : 'Choisir un dossier…',
            'small secondary',
            'export-pick-directory'
          );
          dirPickBtn.type = 'button';
          dirPickBtn.onclick = (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            pickDirectory();
          };
          dirActions.appendChild(dirPickBtn);
          textWrap.appendChild(dirActions);
        }

        rowLabel.append(radio, textWrap);
        destList.appendChild(rowLabel);
      }

      destField.appendChild(destList);

      const actionsRow = node('div', 'export-modal-actions');
      const confirmBtn = button('Exporter', 'primary', 'export-confirm');
      confirmBtn.type = 'submit';
      const cancelBtn = button('Annuler', 'secondary', 'export-cancel');
      cancelBtn.type = 'button';
      cancelBtn.onclick = closeModal;
      actionsRow.append(cancelBtn, confirmBtn);

      form.append(formatWrap, filenameField.wrap, destField, actionsRow);
      form.onsubmit = async (ev) => {
        ev.preventDefault();
        const finalFormat = formatSelect.value === 'csv' ? 'csv' : 'json';
        const finalFilename = sanitizeExportFilename(filenameField.input.value, finalFormat, today());
        if (selectedDest === 'directory' && !exportDirectoryHandle) {
          const picked = await pickDirectory();
          if (!picked) return;
        }
        confirmBtn.disabled = true;
        try {
          await performDataExport({
            filename: finalFilename,
            format: finalFormat,
            destination: selectedDest,
          });
        } finally {
          confirmBtn.disabled = false;
        }
      };

      box.appendChild(form);
      overlay.appendChild(box);
      isolateModalEvents(overlay, box, { onBackdropClose: closeModal });
      return overlay;
    }

    if (m.type === 'dashboard-widget-editor') {
      const config = getDashboardConfig();
      const existing = m.mode === 'edit' ? config.widgets.find(w => w.id === m.widgetId) : null;
      const isEdit = Boolean(existing);

      const box = node('div', 'modal-box dashboard-widget-modal');
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      const modalTitleText = isEdit ? 'Configurer le graphique' : 'Ajouter un graphique';
      box.setAttribute('aria-label', modalTitleText);

      const head = node('div', 'modal-head');
      head.appendChild(node('h2', 'card-title', modalTitleText));
      const close = button('×', 'modal-close', 'modal-close');
      close.onclick = closeModal;
      head.appendChild(close);
      box.appendChild(head);

      if (!isEdit) {
        const quickSection = node('div', 'dashboard-modal-presets');
        quickSection.appendChild(node('div', 'dashboard-modal-presets-label', 'Modèles rapides en 1 clic'));
        const chipsWrap = node('div', 'dashboard-modal-preset-chips');
        for (const tpl of QUICK_CHART_TEMPLATES) {
          const tplBtn = button(tpl.label, 'small secondary dashboard-template-card', `quick-tpl-${tpl.id}`);
          tplBtn.dataset.templateId = tpl.id;
          tplBtn.onclick = () => {
            setDashboardConfig(addChartWidget(config, {
              title: tpl.label,
              dataSource: tpl.dataSource,
              chartType: tpl.chartType,
              metric: tpl.metric,
              period: tpl.period || 'global',
              timeGrain: tpl.timeGrain || 'day',
              width: tpl.width,
              categoryFilter: 'global',
              activityFilter: 'global',
              timeFilter: 'global',
            }));
            state.modal = null;
            rerender();
          };
          chipsWrap.appendChild(tplBtn);
        }
        quickSection.appendChild(chipsWrap);
        box.appendChild(quickSection);
      }

      const form = node('form', 'dashboard-widget-form');
      form.dataset.behaviorForm = 'dashboard-widget-form';

      const initialSource = existing?.dataSource || 'weekday';
      const initialChart = existing?.chartType || getDataSourceDef(initialSource).defaultChartType;
      const initialMetric = existing?.metric || 'minutes';
      const initialTitle = existing?.title || getDefaultTitleForChart({
        dataSource: initialSource,
        chartType: initialChart,
        metric: initialMetric,
      });

      const titleField = input('Titre du bloc', 'text', initialTitle, false, 'widget-title');
      titleField.input.dataset.behaviorTarget = 'widget-editor-title';

      const sourceWrap = node('div', 'field');
      sourceWrap.appendChild(label('Source de données'));
      const sourceSelect = document.createElement('select');
      sourceSelect.dataset.behaviorTarget = 'widget-editor-source';
      for (const def of DASHBOARD_DATA_SOURCE_DEFS) {
        const opt = document.createElement('option');
        opt.value = def.id;
        opt.textContent = `${def.label} — ${def.description}`;
        opt.selected = def.id === initialSource;
        sourceSelect.appendChild(opt);
      }
      sourceWrap.appendChild(sourceSelect);

      const chartWrap = node('div', 'field');
      chartWrap.appendChild(label('Type de graphique'));
      const chartSelect = document.createElement('select');
      chartSelect.dataset.behaviorTarget = 'widget-editor-chart-type';
      chartWrap.appendChild(chartSelect);

      const periodWrap = node('div', 'field');
      periodWrap.appendChild(label('Période d’agrégation'));
      const periodSelect = document.createElement('select');
      periodSelect.dataset.behaviorTarget = 'widget-editor-period';
      for (const p of DASHBOARD_WIDGET_PERIOD_DEFS) {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = p.label;
        opt.selected = (existing?.period || 'global') === p.id;
        periodSelect.appendChild(opt);
      }
      periodWrap.appendChild(periodSelect);

      const grainWrap = node('div', 'field');
      grainWrap.appendChild(label('Pas d’agrégation temporelle'));
      const grainSelect = document.createElement('select');
      grainSelect.dataset.behaviorTarget = 'widget-editor-grain';
      for (const g of DASHBOARD_TIME_GRAIN_DEFS) {
        const opt = document.createElement('option');
        opt.value = g.id;
        opt.textContent = g.label;
        opt.selected = (existing?.timeGrain || 'day') === g.id;
        grainSelect.appendChild(opt);
      }
      grainWrap.appendChild(grainSelect);

      const metricWrap = node('div', 'field');
      metricWrap.appendChild(label('Métrique affichée'));
      const metricSelect = document.createElement('select');
      metricSelect.dataset.behaviorTarget = 'widget-editor-metric';
      metricWrap.appendChild(metricSelect);

      function syncCompatibleOptions(selectedSource, preferredChart, preferredMetric) {
        grainWrap.style.display = selectedSource === 'daily' ? 'block' : 'none';

        const compatCharts = getCompatibleChartTypes(selectedSource);
        chartSelect.replaceChildren();
        let nextChart = compatCharts[0]?.id || 'bar';
        for (const cDef of compatCharts) {
          const opt = document.createElement('option');
          opt.value = cDef.id;
          opt.textContent = cDef.label;
          if (cDef.id === preferredChart) nextChart = cDef.id;
          chartSelect.appendChild(opt);
        }
        chartSelect.value = nextChart;

        const compatMetrics = getCompatibleMetrics(selectedSource);
        metricSelect.replaceChildren();
        let nextMetric = compatMetrics[0]?.id || 'minutes';
        for (const mDef of compatMetrics) {
          const opt = document.createElement('option');
          opt.value = mDef.id;
          opt.textContent = mDef.label;
          if (mDef.id === preferredMetric) nextMetric = mDef.id;
          metricSelect.appendChild(opt);
        }
        metricSelect.value = nextMetric;
      }

      syncCompatibleOptions(initialSource, initialChart, initialMetric);

      let titleEditedManually = isEdit;
      titleField.input.oninput = () => {
        titleEditedManually = true;
      };
      sourceSelect.onchange = () => {
        const nextSource = sourceSelect.value;
        syncCompatibleOptions(nextSource, chartSelect.value, metricSelect.value);
        if (!titleEditedManually) {
          titleField.input.value = getDefaultTitleForChart({
            dataSource: nextSource,
            chartType: chartSelect.value,
            metric: metricSelect.value,
            timeGrain: grainSelect.value,
          });
        }
      };

      const catWrap = node('div', 'field');
      catWrap.appendChild(label('Filtre catégorie du graphique'));
      const catSelect = document.createElement('select');
      catSelect.dataset.behaviorTarget = 'widget-editor-category';
      buildDashboardCategoryOptions(catSelect, true);
      catSelect.value = existing?.categoryFilter || 'global';
      catWrap.appendChild(catSelect);

      const actWrap = node('div', 'field');
      actWrap.appendChild(label('Filtre activité du graphique'));
      const actSelect = document.createElement('select');
      actSelect.dataset.behaviorTarget = 'widget-editor-activity';
      buildDashboardActivityOptions(actSelect, true);
      const existingActFilter = existing?.activityFilter || 'global';
      if (existingActFilter !== 'global' && existingActFilter !== 'all' && ![...actSelect.options].some(o => o.value === existingActFilter)) {
        const extraOpt = document.createElement('option');
        extraOpt.value = existingActFilter;
        extraOpt.textContent = existingActFilter;
        actSelect.appendChild(extraOpt);
      }
      actSelect.value = existingActFilter;
      actWrap.appendChild(actSelect);

      const tagWrap = node('div', 'field');
      tagWrap.appendChild(label('Filtre étiquette du graphique'));
      const tagSelect = document.createElement('select');
      tagSelect.dataset.behaviorTarget = 'widget-editor-tag';
      buildDashboardTagOptions(tagSelect, true);
      tagSelect.value = existing?.tagFilter || 'global';
      tagWrap.appendChild(tagSelect);

      const tagPhaseWrap = node('div', 'field');
      tagPhaseWrap.appendChild(label('Phase de l’étiquette'));
      const tagPhaseSelect = document.createElement('select');
      tagPhaseSelect.dataset.behaviorTarget = 'widget-editor-tag-phase';
      buildDashboardPhaseOptions(tagPhaseSelect, true);
      tagPhaseSelect.value = existing?.tagPhaseFilter || 'global';
      tagPhaseWrap.appendChild(tagPhaseSelect);

      const msWrap = node('div', 'field');
      msWrap.appendChild(label('Filtre jalon du graphique'));
      const msSelect = document.createElement('select');
      msSelect.dataset.behaviorTarget = 'widget-editor-milestone';
      buildDashboardMilestoneOptions(msSelect, true);
      msSelect.value = existing?.milestoneFilter || 'global';
      msWrap.appendChild(msSelect);

      const msPhaseWrap = node('div', 'field');
      msPhaseWrap.appendChild(label('Phase du jalon'));
      const msPhaseSelect = document.createElement('select');
      msPhaseSelect.dataset.behaviorTarget = 'widget-editor-milestone-phase';
      buildDashboardPhaseOptions(msPhaseSelect, true);
      msPhaseSelect.value = existing?.milestonePhaseFilter || 'global';
      msPhaseWrap.appendChild(msPhaseSelect);

      const timeWrap = node('div', 'field');
      timeWrap.appendChild(label('Filtre horaire (heure précise / créneau)'));
      const modalTimeControl = buildDashboardTimeFilterControl({
        value: existing?.timeFilter || 'global',
        toleranceMins: existing?.timeToleranceMins ?? 30,
        includeGlobalOption: true,
        selectClass: 'dashboard-inline-select',
        selectTarget: 'widget-editor-time-filter',
        exactTarget: 'widget-editor-time-exact',
        toleranceTarget: 'widget-editor-time-tolerance',
        ariaLabel: 'Filtre horaire du graphique',
      });
      timeWrap.appendChild(modalTimeControl.wrap);

      const widthWrap = node('div', 'field');
      widthWrap.appendChild(label('Largeur sur grand écran'));
      const widthSelect = document.createElement('select');
      widthSelect.dataset.behaviorTarget = 'widget-editor-width';
      for (const [val, txt] of [['half', 'Demi-largeur (2 par ligne)'], ['full', 'Pleine largeur']]) {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = txt;
        opt.selected = (existing?.width || 'half') === val;
        widthSelect.appendChild(opt);
      }
      widthWrap.appendChild(widthSelect);

      const submitBtn = button(
        isEdit ? 'Enregistrer le graphique' : 'Ajouter au tableau de bord',
        'primary',
        'widget-editor-submit'
      );
      submitBtn.type = 'submit';

      form.append(
        titleField.wrap,
        sourceWrap,
        chartWrap,
        periodWrap,
        grainWrap,
        metricWrap,
        catWrap,
        actWrap,
        tagWrap,
        tagPhaseWrap,
        msWrap,
        msPhaseWrap,
        timeWrap,
        widthWrap,
        submitBtn
      );
      form.onsubmit = (e) => {
        e.preventDefault();
        const { timeFilter, timeToleranceMins } = modalTimeControl.getValue();
        const payload = {
          title: titleField.input.value.trim(),
          dataSource: sourceSelect.value,
          chartType: chartSelect.value,
          metric: metricSelect.value,
          period: periodSelect.value,
          timeGrain: grainSelect.value,
          categoryFilter: catSelect.value,
          activityFilter: actSelect.value,
          tagFilter: tagSelect.value,
          tagPhaseFilter: tagPhaseSelect.value,
          milestoneFilter: msSelect.value,
          milestonePhaseFilter: msPhaseSelect.value,
          timeFilter,
          timeToleranceMins,
          width: widthSelect.value,
        };
        if (isEdit) {
          setDashboardConfig(updateDashboardWidget(config, existing.id, payload));
        } else {
          setDashboardConfig(addChartWidget(config, payload));
        }
        state.modal = null;
        rerender();
      };

      box.appendChild(form);
      overlay.appendChild(box);
      isolateModalEvents(overlay, box, { onBackdropClose: closeModal });
      return overlay;
    }

    const isEditActivity = m.mode === 'edit';
    const box = node('div', 'modal-box');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    const head = node('div', 'modal-head');
    const creationMode = isEditActivity ? null : (m.creationMode === 'sub' ? 'sub' : 'main');
    const titleText = isEditActivity
      ? 'Modifier l’activité'
      : (creationMode === 'sub' ? 'Créer une sous-activité' : 'Créer une activité principale');
    box.setAttribute('aria-label', titleText);
    const title = node('h2', 'card-title', titleText);
    const close = button('×', 'modal-close', 'modal-close');
    close.onclick = closeModal;
    head.append(title, close);
    box.appendChild(head);

    const form = node('form');
    form.dataset.behaviorForm = 'activity-form';
    const a = input('Nom', 'text', isEditActivity ? (m.label || '') : '', true, 'label');
    const c = selectCategory(
      isEditActivity ? (m.categoryId ?? null) : (m.categoryId || state.categories[0]?.id),
      isEditActivity && m.categoryId === null
    );

    const parentFieldWrap = node('div', 'field');
    parentFieldWrap.appendChild(label(isEditActivity ? 'Activité principale / parente' : 'Activité principale à laquelle rattacher cette sous-activité'));
    const parentSelect = document.createElement('select');
    parentSelect.dataset.behaviorField = 'activity-parent';
    const noneOpt = document.createElement('option');
    noneOpt.value = '';
    noneOpt.textContent = isEditActivity ? '— Aucune (activité principale) —' : '— Sélectionner une activité principale —';
    noneOpt.selected = !m.parentId;
    parentSelect.appendChild(noneOpt);

    const eligibleParents = state.activities.filter((cand) => {
      if (!cand?.id) return false;
      if (!isEditActivity && creationMode === 'sub' && cand.parentId) return false;
      if (isEditActivity && m.activityId) {
        if (cand.id === m.activityId) return false;
        if (wouldActivityCreateCycle(state.activities, m.activityId, cand.id)) return false;
      }
      return true;
    });
    for (const cand of eligibleParents) {
      const opt = document.createElement('option');
      opt.value = cand.id;
      opt.textContent = formatActivityHierarchyPath(state.activities, cand.id) || cand.label || cand.activity || '';
      opt.selected = m.parentId === cand.id;
      parentSelect.appendChild(opt);
    }
    parentFieldWrap.appendChild(parentSelect);
    parentFieldWrap.hidden = !isEditActivity && creationMode !== 'sub';

    const isActivitiesPage = state.tab === 'activities';
    const alwaysContentField = isActivitiesPage
      ? textareaInput(
          'Contenu permanent (affiché sur tous les chronos)',
          m.content || '',
          'always-content',
          'Ex : Rappel, versets, checklist affichés à chaque chronomètre de cette activité…'
        )
      : null;
    const startContentField = textareaInput(
      'Contenu au début de l’activité (optionnel)',
      m.startContent || '',
      'start-content',
      'Ex : Doua à dire au début, intention, préparation…'
    );
    const endContentField = textareaInput(
      'Contenu à la fin de l’activité (optionnel)',
      m.endContent || '',
      'end-content',
      'Ex : Doua à dire à la fin, bilan, étape suivante…'
    );
    const defaultTargetInput = input(
      'Durée cible par défaut (min, optionnel)',
      'number',
      m.defaultTargetMins || '',
      false,
      'default-target-mins'
    );
    defaultTargetInput.input.min = '1';
    defaultTargetInput.input.max = '720';
    const isAsyncRow = document.createElement('label');
    isAsyncRow.className = 'entry-remember-content-label';
    const isAsyncCheckbox = document.createElement('input');
    isAsyncCheckbox.type = 'checkbox';
    isAsyncCheckbox.checked = Boolean(m.isAsync);
    isAsyncCheckbox.dataset.behaviorField = 'activity-is-async';
    isAsyncRow.append(
      isAsyncCheckbox,
      document.createTextNode('Activité habituellement en parallèle (asynchrone)')
    );

    if (!Array.isArray(m.steps)) m.steps = [];
    const stepsEditor = node('div', 'activity-steps-editor');
    stepsEditor.dataset.activityStepsEditor = 'true';
    const stepsHeader = node('div', 'activity-steps-header');
    stepsHeader.append(
      node('strong', 'activity-steps-title', 'Processus réutilisable · étapes et chronos'),
      node('span', 'muted activity-steps-hint', 'Ajoutez des étapes manuellement ou importez une journée de chronos. Cette activité principale devient le nom du processus.')
    );
    const stepsListEl = node('div', 'activity-steps-list');
    const renderStepsEditorList = () => {
      stepsListEl.replaceChildren();
      m.steps.forEach((step, idx) => {
        const sRow = node('div', 'activity-step-row');
        sRow.dataset.activityStepIndex = String(idx);

        const idxBadge = node('span', 'activity-step-num', `${idx + 1}.`);
        const nameInp = document.createElement('input');
        nameInp.type = 'text';
        nameInp.required = true;
        nameInp.placeholder = `Nom de l’étape ${idx + 1}…`;
        nameInp.value = step.activity || '';
        nameInp.dataset.behaviorField = 'activity-step-name';
        nameInp.oninput = () => { step.activity = nameInp.value; };

        const catSel = document.createElement('select');
        catSel.dataset.behaviorField = 'activity-step-category';
        for (const cat of state.categories) {
          const opt = document.createElement('option');
          opt.value = cat.id;
          opt.textContent = formatCategoryPath(state.categories, cat.id);
          opt.selected = (step.categoryId || c.select.value || state.categories[0]?.id) === cat.id;
          catSel.appendChild(opt);
        }
        catSel.onchange = () => { step.categoryId = catSel.value; };

        const minsInp = document.createElement('input');
        minsInp.type = 'number';
        minsInp.min = '1';
        minsInp.max = '720';
        minsInp.placeholder = 'min';
        minsInp.className = 'activity-step-mins';
        minsInp.value = step.targetMins ? String(step.targetMins) : '';
        minsInp.dataset.behaviorField = 'activity-step-mins';
        minsInp.oninput = () => {
          const n = parseInt(minsInp.value, 10);
          step.targetMins = Number.isFinite(n) && n > 0 ? n : null;
        };

        const actBtns = node('div', 'activity-step-actions');
        const upBtn = button('↑', 'small secondary', 'activity-step-up');
        upBtn.disabled = idx === 0;
        upBtn.onclick = () => {
          if (idx <= 0) return;
          const [moved] = m.steps.splice(idx, 1);
          m.steps.splice(idx - 1, 0, moved);
          renderStepsEditorList();
        };
        const downBtn = button('↓', 'small secondary', 'activity-step-down');
        downBtn.disabled = idx >= m.steps.length - 1;
        downBtn.onclick = () => {
          if (idx >= m.steps.length - 1) return;
          const [moved] = m.steps.splice(idx, 1);
          m.steps.splice(idx + 1, 0, moved);
          renderStepsEditorList();
        };
        const delStepBtn = button('×', 'small danger', 'activity-step-remove');
        delStepBtn.onclick = () => {
          m.steps.splice(idx, 1);
          renderStepsEditorList();
        };
        actBtns.append(upBtn, downBtn, delStepBtn);

        sRow.append(idxBadge, nameInp, catSel, minsInp, actBtns);
        stepsListEl.appendChild(sRow);
      });
    };
    renderStepsEditorList();

    const addStepBtn = button('+ Ajouter une étape au processus', 'small secondary', 'activity-add-step');
    addStepBtn.onclick = () => {
      m.steps.push({
        id: crypto.randomUUID(),
        activity: '',
        categoryId: c.select.value || state.categories[0]?.id || null,
        targetMins: null,
      });
      renderStepsEditorList();
    };
    const processHistoryBuilder = renderActivityProcessHistoryBuilder({
      entries: state.entries,
      categories: state.categories,
      defaultCategoryId: c.select.value || state.categories[0]?.id || null,
      onImport: importedSteps => {
        m.steps = importedSteps;
        renderStepsEditorList();
      },
    });
    stepsEditor.append(stepsHeader, stepsListEl, addStepBtn, processHistoryBuilder);

    const save = button(isEditActivity ? 'Enregistrer les modifications' : 'Enregistrer', undefined, 'activity-save');
    save.type = 'submit';

    form.append(
      a.wrap,
      c.wrap,
      ...(!parentFieldWrap.hidden ? [parentFieldWrap] : []),
      ...(alwaysContentField ? [alwaysContentField.wrap] : []),
      startContentField.wrap,
      endContentField.wrap,
      defaultTargetInput.wrap,
      isAsyncRow,
      stepsEditor,
      save
    );
    form.onsubmit = async e => {
      e.preventDefault();
      const labelVal = a.input.value.trim();
      if (!labelVal) {
        errorManager.handleError(new Error('Veuillez donner un nom à l’activité.'), 'activity');
        getBehaviorTracking()?.tracker.trackFormResult('activity-form', 'error', { object: 'saved_activity', code: 'invalid-label' });
        return;
      }

      const selectedParentId = parentSelect.value ? parentSelect.value : null;
      if (!isEditActivity && creationMode === 'sub' && !selectedParentId) {
        errorManager.handleError(new Error('Sélectionnez une activité principale pour rattacher cette sous-activité.'), 'activity');
        return;
      }
      const alwaysContentVal = alwaysContentField
        ? alwaysContentField.textarea.value.trim()
        : String(m.content || '').trim();
      const startContentVal = startContentField.textarea.value.trim();
      const endContentVal = endContentField.textarea.value.trim();
      const targetMinsVal = normalizeTargetMins(defaultTargetInput.input.value);
      const isAsyncVal = Boolean(isAsyncCheckbox.checked);
      const normalizedSteps = normalizeSavedActivitySteps(m.steps, state.categories);

      if (isEditActivity) {
        let nextSlice;
        try {
          nextSlice = updateActivityAndEntries(
            {
              activities: state.activities,
              entries: state.entries,
              activeTimer: state.activeTimer,
            },
            {
              activityId: m.activityId || null,
              oldLabel: m.oldLabel || '',
              oldCategoryId: m.oldCategoryId ?? null,
              newLabel: labelVal,
              newCategoryId: c.select.value || null,
              newParentId: selectedParentId,
              content: alwaysContentVal,
              startContent: startContentVal,
              endContent: endContentVal,
              steps: normalizedSteps,
            }
          );
        } catch (err) {
          errorManager.handleError(err, 'activity');
          return;
        }
        recordUndoCheckpoint(`Modification « ${labelVal} »`);
        let updatedActivities = nextSlice.activities;
        let updatedActiveTimer = nextSlice.activeTimer;
        // If edited activity was entry-only (not yet in saved activities) and has metadata or parentId or steps, save it
        if (!m.activityId && (selectedParentId || alwaysContentVal || startContentVal || endContentVal || isAsyncVal || targetMinsVal || normalizedSteps.length > 0)) {
          const upserted = upsertActivityContent(
            {
              activities: updatedActivities,
              entries: nextSlice.entries,
              activeTimer: updatedActiveTimer,
            },
            {
              label: labelVal,
              categoryId: c.select.value || null,
              content: alwaysContentVal,
              startContent: startContentVal,
              endContent: endContentVal,
            }
          );
          updatedActivities = upserted.activities;
          updatedActiveTimer = upserted.activeTimer;
        }
        updatedActivities = updatedActivities.map((item) => {
          const isMatch = (m.activityId && item.id === m.activityId)
            || (String(item.label || '').trim().toLowerCase() === labelVal.toLowerCase()
              && (item.categoryId ?? null) === (c.select.value || null));
          if (!isMatch) return item;
          const next = { ...item };
          if (selectedParentId && selectedParentId !== item.id) next.parentId = selectedParentId;
          else delete next.parentId;
          if (isAsyncVal) next.isAsync = true;
          else delete next.isAsync;
          if (targetMinsVal) next.defaultTargetMins = targetMinsVal;
          else delete next.defaultTargetMins;
          if (normalizedSteps.length > 0) next.steps = normalizedSteps;
          else delete next.steps;
          return next;
        });
        state.activities = updatedActivities;
        state.entries = nextSlice.entries;
        state.activeTimer = updatedActiveTimer;
        state.modal = null;
        await persist();
        syncQuickTilesToNative();
        getBehaviorTracking()?.tracker.trackFormResult('activity-form', 'success', { object: 'saved_activity' });
        errorManager.notifySuccess(`Activité « ${labelVal} » modifiée !`);
        rerender();
        return;
      }

      recordUndoCheckpoint(`Ajout « ${labelVal} »`);
      if (selectedParentId) {
        collapsedActivityIds.delete(selectedParentId);
      }
      state.activities = [
        ...state.activities,
        {
          id: crypto.randomUUID(),
          label: labelVal,
          categoryId: c.select.value || null,
          useCount: 1,
          lastUsedAt: new Date().toISOString(),
          ...(selectedParentId ? { parentId: selectedParentId } : {}),
          ...(isAsyncVal ? { isAsync: true } : {}),
          ...(targetMinsVal ? { defaultTargetMins: targetMinsVal } : {}),
          ...(alwaysContentVal ? { content: alwaysContentVal } : {}),
          ...(startContentVal ? { startContent: startContentVal } : {}),
          ...(endContentVal ? { endContent: endContentVal } : {}),
          ...(normalizedSteps.length > 0 ? { steps: normalizedSteps } : {}),
        },
      ];
      state.modal = null;
      await persist();
      syncQuickTilesToNative();
      trackEvent('saved_activity_created', savedActivityCreatedPayload({ hasCategory: Boolean(c.select.value) }));
      getBehaviorTracking()?.tracker.trackFormResult('activity-form', 'success', { object: 'saved_activity' });
      errorManager.notifySuccess(
        selectedParentId ? `Sous-activité « ${labelVal} » ajoutée !` : `Activité « ${labelVal} » ajoutée !`
      );
      rerender();
    };

    box.appendChild(form);
    overlay.appendChild(box);
    isolateModalEvents(overlay, box, { onBackdropClose: closeModal });
    return overlay;
  }

  function setDataActiveCard(nextKey) {
    dataExpandedKey = nextKey || null;
    for (const k of DATA_CARD_KEYS) expandedPanels.delete(k);
    if (nextKey) expandedPanels.add(nextKey);
    const deck = root.querySelector('[data-single-card-deck="data"]');
    syncSingleCardDeck(deck, nextKey);
  }

  function dataCard() {
    const { card: c, body: cardBody } = createCollapsibleCard({
      key: 'data-card',
      title: 'Gestion des données',
      compactLabel: 'Données',
      iconSvg: CARD_ICONS.data,
      className: 'data-card',
      behaviorTarget: 'data-card-toggle',
      forceOpen: dataExpandedKey === 'data-card',
      onToggle: (open) => setDataActiveCard(open ? 'data-card' : null),
    });
    const row = node('div', 'action-row');
    const exp = button('Exporter les données', undefined, 'data-export');
    const imp = button('Importer un fichier', undefined, 'data-import');
    const clear = button('Effacer toutes les données', 'danger', 'data-clear');

    exp.onclick = openExportModal;
    imp.onclick = () => {
      const file = document.createElement('input');
      file.type = 'file';
      file.accept = '.json,application/json';
      file.onchange = () => importData(file);
      file.click();
    };
    clear.onclick = clearData;

    attachTooltip(exp, 'data.export');
    attachTooltip(imp, 'data.import');
    attachTooltip(clear, 'data.trash');
    row.append(exp, imp, clear, createFeatureInfoButton('data.info', 'Aide sur les données et réglages'));

    const hasGeoData = state.entries.some(hasEntryGeoLocations) || Boolean(state.activeTimer?.startLocation || state.activeTimer?.location);
    if (hasGeoData) {
      const clearGeo = button('Effacer les positions GPS', 'secondary', 'data-clear-geo');
      attachTooltip(clearGeo, 'data.clearGeo');
      clearGeo.onclick = handleClearAllGeoLocations;
      row.appendChild(clearGeo);
    }

    cardBody.appendChild(row);
    if (lastExportMeta?.locationLabel) {
      cardBody.appendChild(
        node(
          'p',
          'muted data-last-export-note',
          `Dernier export : ${lastExportMeta.locationLabel}`
        )
      );
    }
    cardBody.appendChild(renderGeoOptInControl());
    cardBody.appendChild(renderGeoThresholdControl());

    const appUsageDataRow = node('div', 'geo-consent-row app-usage-data-row');
    appUsageDataRow.dataset.appUsageDataControl = 'true';
    const appUsageDataLabel = document.createElement('label');
    appUsageDataLabel.className = 'geo-consent-label';
    const appUsageDataCb = document.createElement('input');
    appUsageDataCb.type = 'checkbox';
    appUsageDataCb.checked = Boolean(normalizeAppUsageConfig(state.appUsageConfig, state.categories).enabled);
    appUsageDataCb.dataset.behaviorTarget = 'data-app-usage-toggle';
    appUsageDataCb.onchange = () => handleToggleAppUsageTracking(appUsageDataCb.checked);
    const appUsageDataText = node('span', 'geo-consent-text');
    appUsageDataText.append(
      node('strong', 'geo-consent-title', '⏱ Enregistrer le temps actif passé sur l’application'),
      node('span', 'geo-consent-sub muted', 'Suivi local automatique quand l’onglet est ouvert et actif (configurable depuis l’onglet Chrono)')
    );
    appUsageDataLabel.append(appUsageDataCb, appUsageDataText);
    appUsageDataRow.appendChild(appUsageDataLabel);
    cardBody.appendChild(appUsageDataRow);
    return c;
  }

  const TRASH_KIND_LABELS = {
    entry: 'Entrée',
    activity: 'Activité',
    template: 'Gabarit',
    category: 'Catégorie',
    tag: 'Étiquette',
    milestone: 'Jalon',
  };

  function trashCard() {
    const items = Array.isArray(state.deletedItems) ? state.deletedItems : [];
    const { card: c, body: cardBody } = createCollapsibleCard({
      key: 'trash-card',
      title: 'Corbeille & Restauration',
      compactLabel: 'Corbeille',
      iconSvg: CARD_ICONS.trash,
      badgeText: items.length ? String(items.length) : '',
      className: 'trash-card',
      behaviorTarget: 'trash-card-toggle',
      forceOpen: dataExpandedKey === 'trash-card',
      onToggle: (open) => setDataActiveCard(open ? 'trash-card' : null),
    });
    c.dataset.trashCard = 'true';

    const headerRow = node('div', 'trash-card-header');
    const titleGroup = node('div', 'trash-card-title-group');
    titleGroup.appendChild(
      node(
        'span',
        'muted trash-card-subtitle',
        items.length
          ? `${items.length} suppression${items.length > 1 ? 's' : ''} restaurable${items.length > 1 ? 's' : ''}`
          : 'Historique local (30 jours)'
      )
    );
    headerRow.appendChild(titleGroup);

    headerRow.appendChild(createFeatureInfoButton('data.trash', 'Aide sur la corbeille'));
    if (items.length > 0) {
      const emptyBtn = button('Vider la corbeille', 'small danger', 'trash-empty');
      emptyBtn.onclick = handleEmptyTrash;
      headerRow.appendChild(emptyBtn);
    }
    cardBody.appendChild(headerRow);

    if (!items.length) {
      cardBody.appendChild(
        node(
          'p',
          'empty',
          'Aucune suppression récente. Les entrées, activités, gabarits, étiquettes, jalons ou catégories supprimés peuvent être annulés ou restaurés ici.'
        )
      );
      return c;
    }

    const filterBar = node('div', 'trash-filter-bar');
    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'trash-search-input';
    searchInput.placeholder = 'Rechercher dans la corbeille…';
    searchInput.value = trashSearchQuery;
    searchInput.dataset.behaviorField = 'trash-search';
    searchInput.setAttribute('aria-label', 'Filtrer la corbeille');

    const kindTabs = node('div', 'entry-mode-toggle trash-kind-tabs');
    const kindDefs = [
      { id: 'all', label: 'Tous', target: 'trash-filter-all' },
      { id: TRASH_ITEM_KINDS.ENTRY, label: 'Entrées', target: 'trash-filter-entry' },
      { id: TRASH_ITEM_KINDS.ACTIVITY, label: 'Activités', target: 'trash-filter-activity' },
      { id: TRASH_ITEM_KINDS.TEMPLATE, label: 'Gabarits', target: 'trash-filter-template' },
      { id: TRASH_ITEM_KINDS.CATEGORY, label: 'Catégories', target: 'trash-filter-category' },
      { id: TRASH_ITEM_KINDS.TAG, label: 'Étiquettes', target: 'trash-filter-tag' },
      { id: TRASH_ITEM_KINDS.MILESTONE, label: 'Jalons', target: 'trash-filter-milestone' },
    ];
    const kindBtns = new Map();
    for (const def of kindDefs) {
      const count = def.id === 'all' ? items.length : items.filter(r => r.kind === def.id).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mode-toggle-btn ${trashKindFilter === def.id ? 'active' : ''}`.trim();
      btn.dataset.behaviorTarget = def.target;
      btn.textContent = `${def.label} (${count})`;
      btn.onclick = () => {
        trashKindFilter = def.id;
        renderTrashList();
      };
      kindBtns.set(def.id, btn);
      kindTabs.appendChild(btn);
    }
    filterBar.append(searchInput, kindTabs);

    const selectionStrip = node('div', 'trash-selection-strip');
    const trashMetaText = node('span', 'muted trash-filtered-count', '');
    const trashSelectAllBtn = button('Tout sélectionner', 'small secondary', 'trash-select-all');
    const trashResetBtn = button('Réinitialiser', 'small secondary', 'trash-filter-reset');
    selectionStrip.append(trashMetaText, trashSelectAllBtn, trashResetBtn);

    const { details: trashFiltersDetails, body: trashFiltersBody } = createCollapsibleSubpanel({
      key: 'trash-filters',
      summaryText: 'Filtres & sélection',
      className: 'trash-filters-details',
      behaviorTarget: 'trash-filters-toggle',
    });
    trashFiltersBody.append(filterBar, selectionStrip);
    cardBody.appendChild(trashFiltersDetails);

    const trashBulkHost = node('div', 'trash-bulk-bar-host');
    cardBody.appendChild(trashBulkHost);

    const list = node('div', 'trash-list');
    cardBody.appendChild(list);

    function renderTrashBulkBar(filteredItems) {
      trashBulkHost.replaceChildren();
      const selectedVisible = filteredItems.filter(rec => selectedTrashIds.has(rec.id));
      if (!selectedVisible.length) return;

      const bar = node('div', 'trash-bulk-bar');
      bar.dataset.trashBulkBar = 'true';
      bar.appendChild(
        node(
          'span',
          'trash-bulk-count',
          `${selectedVisible.length} sélectionné${selectedVisible.length > 1 ? 's' : ''}`
        )
      );

      const controls = node('div', 'trash-bulk-controls');
      const restoreGroupBtn = button(
        `Restaurer (${selectedVisible.length})`,
        'small primary',
        'trash-bulk-restore'
      );
      restoreGroupBtn.onclick = () => {
        handleRestoreDeletedItemsGroup(selectedVisible.map(r => r.id));
      };

      const purgeGroupBtn = button(
        `Supprimer définitivement (${selectedVisible.length})`,
        'small danger',
        'trash-bulk-purge'
      );
      purgeGroupBtn.onclick = () => {
        handlePurgeTrashItemsGroup(selectedVisible.map(r => r.id));
      };

      const clearBtn = button('Désélectionner', 'small secondary', 'trash-bulk-clear');
      clearBtn.onclick = () => {
        for (const rec of filteredItems) selectedTrashIds.delete(rec.id);
        renderTrashList();
      };

      controls.append(restoreGroupBtn, purgeGroupBtn, clearBtn);
      bar.appendChild(controls);
      trashBulkHost.appendChild(bar);
    }

    function renderTrashList() {
      for (const [id, btn] of kindBtns.entries()) {
        btn.classList.toggle('active', trashKindFilter === id);
      }

      const filteredItems = filterTrashRecords(items, {
        kindFilter: trashKindFilter,
        searchQuery: trashSearchQuery,
      });
      const hasCustomFilter = Boolean(trashSearchQuery.trim() || trashKindFilter !== 'all');
      trashResetBtn.hidden = !hasCustomFilter;
      trashMetaText.textContent = hasCustomFilter
        ? `${filteredItems.length} / ${items.length} élément${items.length > 1 ? 's' : ''}`
        : `${items.length} élément${items.length > 1 ? 's' : ''}`;

      const visibleIds = filteredItems.map(r => r.id);
      const allSelected = visibleIds.length > 0 && visibleIds.every(id => selectedTrashIds.has(id));
      trashSelectAllBtn.hidden = filteredItems.length === 0;
      trashSelectAllBtn.textContent = allSelected
        ? 'Tout désélectionner'
        : `Tout sélectionner (${filteredItems.length})`;
      trashSelectAllBtn.onclick = () => {
        if (allSelected) {
          for (const id of visibleIds) selectedTrashIds.delete(id);
        } else {
          for (const id of visibleIds) selectedTrashIds.add(id);
        }
        renderTrashList();
      };

      renderTrashBulkBar(filteredItems);
      list.replaceChildren();

      if (!filteredItems.length) {
        list.appendChild(node('p', 'empty', 'Aucun élément dans la corbeille pour ce filtre.'));
        return;
      }

      for (const rec of filteredItems) {
        const isSelected = selectedTrashIds.has(rec.id);
        const row = node('div', `trash-row${isSelected ? ' is-selected' : ''}`);
        row.dataset.trashId = rec.id;
        row.dataset.trashKind = rec.kind;

        const lead = node('div', 'trash-row-lead');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'trash-select-checkbox';
        checkbox.checked = isSelected;
        checkbox.dataset.behaviorField = 'trash-select';
        checkbox.dataset.trashSelectId = rec.id;
        checkbox.setAttribute('aria-label', `Sélectionner ${rec.label}`);
        checkbox.onchange = () => {
          if (checkbox.checked) selectedTrashIds.add(rec.id);
          else selectedTrashIds.delete(rec.id);
          row.classList.toggle('is-selected', checkbox.checked);
          const allSel = visibleIds.length > 0 && visibleIds.every(id => selectedTrashIds.has(id));
          trashSelectAllBtn.textContent = allSel
            ? 'Tout désélectionner'
            : `Tout sélectionner (${visibleIds.length})`;
          renderTrashBulkBar(filteredItems);
        };

        const info = node('div', 'trash-row-info');
        const titleLine = node('div', 'trash-row-title-line');
        titleLine.appendChild(node('span', 'trash-kind-label', TRASH_KIND_LABELS[rec.kind] || 'Élément'));
        titleLine.appendChild(node('strong', 'trash-row-label', rec.label));
        info.appendChild(titleLine);

        const metaParts = [];
        if (rec.subtitle) metaParts.push(rec.subtitle);
        metaParts.push(`Supprimé le ${formatSyncTimestamp(new Date(rec.deletedAt).toISOString())}`);
        info.appendChild(node('div', 'trash-row-meta', metaParts.join(' · ')));

        lead.append(checkbox, info);

        const actions = node('div', 'trash-row-actions');
        const restoreBtn = button('Restaurer', 'small primary', 'trash-restore');
        restoreBtn.dataset.trashRestoreId = rec.id;
        restoreBtn.onclick = () => handleRestoreDeletedItem(rec.id);

        const purgeBtn = button('×', 'small secondary', 'trash-purge');
        purgeBtn.setAttribute('aria-label', `Supprimer définitivement ${rec.label}`);
        purgeBtn.onclick = () => handlePurgeTrashItem(rec.id);

        actions.append(restoreBtn, purgeBtn);
        row.append(lead, actions);
        list.appendChild(row);
      }
    }

    searchInput.addEventListener('input', () => {
      trashSearchQuery = searchInput.value;
      renderTrashList();
    });
    trashResetBtn.onclick = () => {
      trashKindFilter = 'all';
      trashSearchQuery = '';
      searchInput.value = '';
      renderTrashList();
    };

    renderTrashList();
    return c;
  }

  function syncCard() {
    const { card: c, body: cardBody } = createCollapsibleCard({
      key: 'sync-card',
      title: 'Synchronisation multi-appareils',
      className: 'sync-card',
      behaviorTarget: 'sync-card-toggle',
      forceOpen: true,
    });
    const meta = getSyncMeta();
    const p2pSnap = p2pManager.getSnapshot();

    const tabs = node('div', 'entry-mode-toggle sync-mode-tabs');
    const driveTabBtn = document.createElement('button');
    driveTabBtn.type = 'button';
    driveTabBtn.className = `mode-toggle-btn ${syncPanelTab === 'drive' ? 'active' : ''}`.trim();
    driveTabBtn.dataset.behaviorTarget = 'sync-tab-drive';
    driveTabBtn.textContent = '☁️ Google Drive';
    driveTabBtn.onclick = () => {
      syncPanelTab = 'drive';
      updateUiState({ syncPanelTab: 'drive' });
      rerender();
    };

    const p2pTabBtn = document.createElement('button');
    p2pTabBtn.type = 'button';
    p2pTabBtn.className = `mode-toggle-btn ${syncPanelTab === 'p2p' ? 'active' : ''}`.trim();
    p2pTabBtn.dataset.behaviorTarget = 'sync-tab-p2p';
    p2pTabBtn.textContent = p2pSnap.isConnected ? '🔗 P2P (Connecté)' : '🔗 P2P Direct';
    p2pTabBtn.onclick = () => {
      syncPanelTab = 'p2p';
      updateUiState({ syncPanelTab: 'p2p' });
      rerender();
    };

    attachTooltip(driveTabBtn, 'sync.drive');
    attachTooltip(p2pTabBtn, 'sync.p2p');
    tabs.append(driveTabBtn, p2pTabBtn, createFeatureInfoButton('sync.drive', 'Aide sur la synchronisation'));
    cardBody.appendChild(tabs);

    if (syncPanelTab === 'drive') {
      cardBody.appendChild(renderDriveSyncPanel(meta));
    } else {
      cardBody.appendChild(renderP2PSyncPanel(meta, p2pSnap));
    }

    return c;
  }

  function renderDriveSyncPanel(meta) {
    const panel = node('div', 'sync-panel');
    panel.appendChild(
      node(
        'p',
        'muted sync-desc',
        'Sauvegarde et fusion CRDT sans perte dans le dossier privé appDataFolder de votre Google Drive, sans serveur backend.'
      )
    );

    const statusRow = node('div', 'sync-status-row');
    statusRow.appendChild(
      node('span', `sync-status-pill ${meta.lastDriveSyncAt ? 'is-ok' : ''}`.trim(),
        meta.lastDriveSyncAt
          ? `Dernière synchro : ${formatSyncTimestamp(meta.lastDriveSyncAt)}`
          : 'Jamais synchronisé')
    );
    panel.appendChild(statusRow);

    const syncBtn = button(
      driveSyncBusy ? 'Synchronisation Drive…' : 'Synchroniser avec Google Drive',
      'primary sync-action-btn',
      'sync-drive-run'
    );
    syncBtn.disabled = driveSyncBusy;
    syncBtn.onclick = () => handleDriveSync({ silent: false });
    panel.appendChild(syncBtn);

    const autoLabel = document.createElement('label');
    autoLabel.className = 'sync-auto-toggle';
    const autoCheck = document.createElement('input');
    autoCheck.type = 'checkbox';
    autoCheck.checked = Boolean(meta.driveAutoSync);
    autoCheck.onchange = async () => {
      await saveSyncMeta({ driveAutoSync: autoCheck.checked });
      errorManager.notifyInfo(
        autoCheck.checked
          ? 'Synchronisation automatique Drive activée au retour en ligne.'
          : 'Synchronisation automatique Drive désactivée.'
      );
      rerender();
    };
    autoLabel.append(autoCheck, document.createTextNode(' Synchroniser automatiquement au retour en ligne'));
    panel.appendChild(autoLabel);

    if (!authClient.isConfigured()) {
      panel.appendChild(
        node('p', 'muted auth-config-hint', 'Définissez VITE_GOOGLE_CLIENT_ID / GOOGLE_CLIENT_ID pour activer Google Drive.')
      );
    }

    return panel;
  }

  function renderP2PSyncPanel(meta, snap) {
    const panel = node('div', 'sync-panel');
    panel.appendChild(
      node(
        'p',
        'muted sync-desc',
        'Connexion directe navigateur à navigateur via WebRTC DataChannel (zéro cloud, fusion CRDT par identifiant et horodatage).'
      )
    );

    const statusLabelMap = {
      idle: 'Déconnecté',
      creating_offer: 'Génération de l’invitation…',
      awaiting_answer: 'En attente du code réponse',
      awaiting_connection: 'Connexion WebRTC en cours…',
      connected: 'Pair connecté en direct (WebRTC)',
      error: 'Erreur de connexion P2P',
    };

    const statusRow = node('div', 'sync-status-row');
    statusRow.appendChild(
      node(
        'span',
        `sync-status-pill ${snap.isConnected ? 'is-ok' : snap.status === 'error' ? 'is-err' : ''}`.trim(),
        statusLabelMap[snap.status] || 'Déconnecté'
      )
    );
    if (meta.lastP2pSyncAt) {
      statusRow.appendChild(node('span', 'sync-last-time', `Dernière fusion : ${formatSyncTimestamp(meta.lastP2pSyncAt)}`));
    }
    panel.appendChild(statusRow);

    if (snap.lastError) {
      panel.appendChild(node('p', 'error', snap.lastError));
    }

    if (snap.isConnected) {
      const actionRow = node('div', 'action-row');
      const nowBtn = button('Synchroniser maintenant', 'primary', 'p2p-sync-now');
      nowBtn.onclick = () => {
        try {
          p2pManager.syncNow();
          errorManager.notifyInfo('État local envoyé au pair WebRTC.');
        } catch (err) {
          errorManager.handleError(err, 'sync');
        }
      };
      const discBtn = button('Déconnecter P2P', 'danger', 'p2p-disconnect');
      discBtn.onclick = () => {
        p2pManager.disconnect();
        p2pOfferInput = '';
        p2pAnswerInput = '';
        rerender();
      };
      actionRow.append(nowBtn, discBtn);
      panel.appendChild(actionRow);
      return panel;
    }

    const roleTabs = node('div', 'entry-mode-toggle sync-role-tabs');
    const offerRoleBtn = document.createElement('button');
    offerRoleBtn.type = 'button';
    offerRoleBtn.className = `mode-toggle-btn ${p2pRole === 'offer' ? 'active' : ''}`.trim();
    offerRoleBtn.dataset.behaviorTarget = 'p2p-role-offer';
    offerRoleBtn.textContent = '1. Inviter (Appareil A)';
    offerRoleBtn.onclick = () => {
      p2pRole = 'offer';
      rerender();
    };

    const joinRoleBtn = document.createElement('button');
    joinRoleBtn.type = 'button';
    joinRoleBtn.className = `mode-toggle-btn ${p2pRole === 'join' ? 'active' : ''}`.trim();
    joinRoleBtn.dataset.behaviorTarget = 'p2p-role-join';
    joinRoleBtn.textContent = '2. Rejoindre (Appareil B)';
    joinRoleBtn.onclick = () => {
      p2pRole = 'join';
      rerender();
    };
    roleTabs.append(offerRoleBtn, joinRoleBtn);
    panel.appendChild(roleTabs);

    if (p2pRole === 'offer') {
      const createBtn = button(
        snap.status === 'creating_offer' ? 'Création du code…' : 'Créer un code d’invitation',
        'secondary sync-action-btn',
        'p2p-create-offer'
      );
      createBtn.disabled = snap.status === 'creating_offer';
      createBtn.onclick = async () => {
        try {
          await p2pManager.createOffer();
          errorManager.notifyInfo('Code d’invitation P2P prêt à être copié.');
        } catch (err) {
          errorManager.handleError(err, 'sync');
        }
      };
      panel.appendChild(createBtn);

      if (snap.offerCode) {
        panel.appendChild(createTokenOutputBlock('Code d’invitation à copier sur l’Appareil B', snap.offerCode, 'p2p-copy-offer'));

        const ansField = node('div', 'field sync-token-field');
        ansField.appendChild(label('Coller le code réponse reçu de l’Appareil B'));
        const ansArea = document.createElement('textarea');
        ansArea.className = 'sync-token-textarea';
        ansArea.rows = 2;
        ansArea.placeholder = 'TT1:...';
        ansArea.value = p2pAnswerInput;
        ansArea.dataset.behaviorField = 'p2p-answer-input';
        ansArea.oninput = () => {
          p2pAnswerInput = ansArea.value;
        };
        ansField.appendChild(ansArea);
        panel.appendChild(ansField);

        const connectBtn = button('Connecter l’appareil', 'primary sync-action-btn', 'p2p-accept-answer');
        connectBtn.onclick = async () => {
          try {
            await p2pManager.acceptAnswer(p2pAnswerInput);
            errorManager.notifyInfo('Réponse P2P appliquée, ouverture du canal…');
          } catch (err) {
            errorManager.handleError(err, 'sync');
          }
        };
        panel.appendChild(connectBtn);
      }
    } else {
      const offField = node('div', 'field sync-token-field');
      offField.appendChild(label('Coller le code d’invitation (TT1:...) de l’Appareil A'));
      const offArea = document.createElement('textarea');
      offArea.className = 'sync-token-textarea';
      offArea.rows = 2;
      offArea.placeholder = 'TT1:...';
      offArea.value = p2pOfferInput;
      offArea.dataset.behaviorField = 'p2p-offer-input';
      offArea.oninput = () => {
        p2pOfferInput = offArea.value;
      };
      offField.appendChild(offArea);
      panel.appendChild(offField);

      const acceptOfferBtn = button('Générer le code réponse', 'primary sync-action-btn', 'p2p-accept-offer');
      acceptOfferBtn.onclick = async () => {
        try {
          await p2pManager.acceptOfferAndCreateAnswer(p2pOfferInput);
          errorManager.notifyInfo('Code réponse P2P généré : renvoyez-le à l’Appareil A.');
        } catch (err) {
          errorManager.handleError(err, 'sync');
        }
      };
      panel.appendChild(acceptOfferBtn);

      if (snap.answerCode) {
        panel.appendChild(createTokenOutputBlock('Code réponse à renvoyer à l’Appareil A', snap.answerCode, 'p2p-copy-answer'));
      }
    }

    return panel;
  }

  function createTokenOutputBlock(titleText, tokenValue, behaviorTarget) {
    const wrap = node('div', 'sync-token-output');
    wrap.appendChild(label(titleText));
    const ta = document.createElement('textarea');
    ta.className = 'sync-token-textarea';
    ta.rows = 2;
    ta.readOnly = true;
    ta.value = tokenValue;

    const copyBtn = button('Copier le code', 'small secondary', behaviorTarget);
    copyBtn.onclick = async () => {
      try {
        if (navigator?.clipboard?.writeText) {
          await navigator.clipboard.writeText(tokenValue);
        } else {
          ta.select();
          document.execCommand?.('copy');
        }
        errorManager.notifySuccess('Code P2P copié dans le presse-papiers.');
      } catch {
        ta.select();
        errorManager.notifyInfo('Sélectionnez et copiez le code manuellement.');
      }
    };

    wrap.append(ta, copyBtn);
    return wrap;
  }

  function formatSyncTimestamp(isoStr) {
    try {
      const d = new Date(isoStr);
      if (Number.isNaN(d.getTime())) return String(isoStr);
      return d.toLocaleString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return String(isoStr);
    }
  }

  async function handleDriveSync({ silent = false } = {}) {
    if (driveSyncBusy) return;
    driveSyncBusy = true;
    if (!silent) rerender();
    try {
      const result = await driveSyncFn({
        authClient,
        getLocalPayload: getSyncPayload,
        applyMergedPayload: applyMergedSyncState,
      });
      await saveSyncMeta({ lastDriveSyncAt: result.syncedAt });
      trackEvent(ANALYTICS_EVENTS.SYNC_DRIVE_COMPLETED, syncEventPayload('drive_appdata'));
      if (!silent) {
        errorManager.notifySuccess(
          `Google Drive synchronisé (${result.counts.entries} session${result.counts.entries > 1 ? 's' : ''}).`
        );
      }
    } catch (err) {
      if (!silent) {
        errorManager.handleError(err, 'sync');
      }
    } finally {
      driveSyncBusy = false;
      rerender();
    }
  }

  function accountCard() {
    const { card: c, body: cardBody } = createCollapsibleCard({
      key: 'account-card',
      title: 'Compte & Authentification',
      className: 'account-card',
      behaviorTarget: 'account-card-toggle',
      forceOpen: true,
    });
    cardBody.appendChild(accountSectionContent());
    return c;
  }

  function offlineIndicatorBanner() {
    const banner = node('div', 'offline-indicator-banner');
    banner.setAttribute('role', 'status');
    banner.setAttribute('aria-live', 'polite');
    const dot = node('span', 'offline-indicator-dot');
    const text = node('span', null, 'Hors ligne — Données locales sauvegardées');
    banner.append(dot, text);
    return banner;
  }

  async function handlePwaInstallClick() {
    const snap = pwaController.getSnapshot();
    if (snap.canPromptInstall) {
      try {
        const res = await pwaController.promptInstall();
        if (res.outcome === 'dismissed') {
          errorManager.notifyInfo('Installation annulée. Vous pourrez l’installer plus tard.');
        }
      } catch (err) {
        errorManager.handleError(err, 'mobile');
      }
      return;
    }
    if (snap.installMode === 'ios-guide') {
      pwaController.openIOSGuide();
      state.modal = { type: 'pwa-ios-guide' };
      rerender();
      return;
    }
    state.modal = { type: 'pwa-install-guide' };
    rerender();
  }

  function mobileAppCard() {
    const { card: c, body: cardBody } = createCollapsibleCard({
      key: 'mobile-app-card',
      title: 'Application mobile',
      className: 'mobile-app-card',
      behaviorTarget: 'mobile-app-card-toggle',
      forceOpen: true,
    });
    const snap = pwaController.getSnapshot();
    const { isWebBrowser, isPwaReady } = resolvePwaBrowserStatus(snap);
    const wrap = node('div', 'mobile-app-panel');

    const statusRow = node('div', 'mobile-status-row');
    if (snap.isNative) {
      statusRow.appendChild(
        node('span', 'sync-status-pill is-ok', `App native Capacitor (${snap.nativePlatform})`)
      );
    } else if (snap.isInstalled) {
      statusRow.appendChild(
        node('span', 'sync-status-pill is-ok', 'Application installée (PWA)')
      );
    } else if (isWebBrowser) {
      statusRow.appendChild(
        node('span', 'sync-status-pill', isPwaReady ? 'Navigateur Web (PWA prête)' : 'Navigateur Web')
      );
    }
    statusRow.appendChild(
      node(
        'span',
        `sync-status-pill ${snap.isOnline ? 'is-ok' : 'is-err'}`,
        snap.isOnline ? 'En ligne' : 'Hors ligne'
      )
    );
    statusRow.appendChild(createFeatureInfoButton('mobile.info', 'Aide sur l’application mobile et le mode hors ligne'));
    wrap.appendChild(statusRow);

    wrap.appendChild(
      node(
        'p',
        'muted sync-desc',
        snap.isNative
          ? 'Application exécutée dans le conteneur natif Capacitor avec stockage local persistant.'
          : snap.isInstalled
            ? 'Application installée en mode autonome (PWA) avec fonctionnement hors ligne et stockage local persistant.'
            : snap.platform === 'desktop'
              ? 'Installez Carnet du temps sur votre ordinateur (PWA hors ligne) pour un accès rapide avec vos données locales.'
              : 'Installez Carnet du temps sur votre téléphone (PWA hors ligne) ou empaquetez-le en natif Android / iOS avec Capacitor.'
      )
    );

    if (isWebBrowser) {
      const btnLabel = snap.canPromptInstall
        ? 'Installer l’application'
        : snap.installMode === 'ios-guide'
          ? 'Installer sur iPhone / iPad'
          : snap.platform === 'desktop'
            ? 'Installer sur l’ordinateur'
            : 'Installer sur l’écran d’accueil';
      const installBtn = button(btnLabel, 'primary sync-action-btn', 'pwa-install-card');
      installBtn.onclick = handlePwaInstallClick;
      wrap.appendChild(installBtn);
    }

    cardBody.appendChild(wrap);
    return c;
  }

  function quickTilesCard() {
    const { card: c, body: cardBody } = createCollapsibleCard({
      key: 'quick-tiles-card',
      title: 'Tuiles Android & Écran verrouillé',
      className: 'quick-tiles-card',
      behaviorTarget: 'quick-tiles-card-toggle',
      forceOpen: true,
    });
    c.id = 'quick-tiles-card';
    c.dataset.quickTilesCard = 'true';

    if (!isWidgetPageAvailable('tiles', getPageVisibilityEnv())) {
      cardBody.appendChild(
        node(
          'p',
          'muted sync-desc',
          'Les tuiles Réglages rapides et le contrôle sur écran verrouillé sont disponibles uniquement sur appareil mobile Android.'
        )
      );
      return c;
    }

    const availableActivities = collectAvailableTileActivities({
      activities: state.activities,
      entries: state.entries,
      categories: state.categories,
    });
    const config = normalizeQuickTilesConfig(state.quickTilesConfig, {
      categories: state.categories,
      activities: state.activities,
      entries: state.entries,
    });
    state.quickTilesConfig = config;

    const statusRow = node('div', 'quick-tiles-status-row');
    statusRow.appendChild(
      node(
        'span',
        `sync-status-pill ${quickTilesCapabilities.supported ? 'is-ok' : ''}`.trim(),
        quickTilesCapabilities.supported
          ? `TileService Android actif (API ${quickTilesCapabilities.apiLevel})`
          : 'Prêt pour Capacitor Android (API 24+)'
      )
    );
    const configuredCount = config.slots.filter(s => Boolean(s.activity)).length;
    statusRow.appendChild(
      node('span', 'quick-tiles-count-pill', `${configuredCount} / ${config.slots.length} tuiles associées`)
    );
    statusRow.appendChild(createFeatureInfoButton('tiles.info', 'Aide sur les tuiles rapides Android'));
    cardBody.appendChild(statusRow);

    cardBody.appendChild(
      node(
        'p',
        'muted sync-desc',
        'Associez vos activités réelles aux tuiles Réglages rapides Android. Un appui démarre, arrête ou bascule sans ouvrir l’application ni déverrouiller si Android l’autorise.'
      )
    );

    const toolbar = node('div', 'quick-tiles-toolbar');
    const autofillBtn = button('Remplir depuis mes activités fréquentes', 'secondary', 'quick-tiles-autofill');
    autofillBtn.onclick = async () => {
      if (!availableActivities.length) {
        errorManager.notifyInfo('Ajoutez ou enregistrez au moins une activité dans TimeTracker pour remplir les tuiles.');
        return;
      }
      const suggested = suggestFavoriteQuickTiles({
        activities: state.activities,
        entries: state.entries,
        categories: state.categories,
      }, 4);
      await updateQuickTilesConfig((prev) => ({
        ...prev,
        slots: suggested,
      }));
      errorManager.notifySuccess('Tuiles associées à vos activités réelles les plus utilisées.');
    };
    toolbar.appendChild(autofillBtn);

    if (!availableActivities.length) {
      const createActBtn = button('Créer une activité', 'primary', 'quick-tiles-create-activity');
      createActBtn.onclick = () => openActivityCreateModal();
      toolbar.appendChild(createActBtn);
    }
    cardBody.appendChild(toolbar);

    const lockLabel = document.createElement('label');
    lockLabel.className = 'sync-auto-toggle quick-tiles-lock-toggle';
    const lockCheck = document.createElement('input');
    lockCheck.type = 'checkbox';
    lockCheck.dataset.quickTilesLockscreen = 'true';
    lockCheck.checked = Boolean(config.allowOnLockScreen);
    lockCheck.onchange = async () => {
      const checked = lockCheck.checked;
      await updateQuickTilesConfig((prev) => setAllowOnLockScreen(prev, checked));
      errorManager.notifyInfo(
        checked
          ? 'Démarrage et arrêt autorisés depuis l’écran verrouillé (selon politique Android).'
          : 'Déverrouillage exigé avant toute action sur les tuiles.'
      );
    };
    lockLabel.append(lockCheck, document.createTextNode(' Autoriser démarrage / arrêt depuis l’écran verrouillé'));
    cardBody.appendChild(lockLabel);

    if (quickTilesCapabilities.supported && quickTilesCapabilities.lockScreenChronoSupported) {
      const notifRow = node('div', 'quick-tiles-notif-row');
      notifRow.dataset.quickTilesNotifRow = 'true';
      if (quickTilesCapabilities.notificationsEnabled) {
        notifRow.appendChild(
          node('span', 'sync-status-pill is-ok', 'Chrono actif affiché sur l’écran verrouillé')
        );
      } else {
        notifRow.appendChild(
          node('span', 'sync-status-pill', 'Notification écran verrouillé désactivée')
        );
        const notifBtn = button('Afficher le chrono sur l’écran verrouillé', 'secondary small', 'quick-tiles-notif-permission');
        notifBtn.dataset.quickTilesNotifBtn = 'true';
        notifBtn.onclick = async () => {
          const res = await quickTilesBridge.requestNotificationPermission();
          quickTilesCapabilities = await quickTilesBridge.getCapabilities();
          if (res?.granted || quickTilesCapabilities.notificationsEnabled) {
            await pushActiveTimerToNative(state.activeTimer, state.timerUpdatedAt || state.activeTimer?.startTs || Date.now());
            errorManager.notifySuccess('Le chronomètre actif s’affichera sur l’écran verrouillé.');
          } else {
            errorManager.notifyInfo('Activez les notifications de « Carnet du temps » dans les réglages Android pour afficher le chrono sur l’écran verrouillé.');
          }
          rerender();
        };
        notifRow.appendChild(notifBtn);
      }
      cardBody.appendChild(notifRow);
    }

    const slotsList = node('div', 'quick-tiles-slots-list');
    for (const slot of config.slots) {
      const row = node('div', `quick-tile-slot-row ${slot.enabled ? '' : 'is-disabled'}`.trim());
      row.dataset.quickTileSlot = String(slot.slot);

      const isActiveSlot = Boolean(
        slot.activity && isSameTimerTarget(state.activeTimer, slot.activity, slot.categoryId)
      );

      const header = node('div', 'quick-tile-slot-header');
      const titleWrap = node('div', 'quick-tile-slot-title');
      titleWrap.appendChild(node('span', 'quick-tile-slot-index', `Tuile #${slot.slot}`));
      if (slot.activity) {
        titleWrap.appendChild(node('strong', 'quick-tile-slot-label', slot.tileLabel || `TimeTracker — ${slot.activity}`));
        if (slot.categoryId) {
          titleWrap.appendChild(createCategoryBadge(slot.categoryId, state.categories, { showPath: false, size: 'small' }));
        }
        if (isActiveSlot) {
          titleWrap.appendChild(node('span', 'quick-tile-active-badge', 'Chrono actif'));
        }
      } else {
        titleWrap.appendChild(node('span', 'muted quick-tile-slot-empty', 'Non associée'));
      }
      header.appendChild(titleWrap);

      const enabledWrap = document.createElement('label');
      enabledWrap.className = 'quick-tile-enable-toggle';
      const enabledCheck = document.createElement('input');
      enabledCheck.type = 'checkbox';
      enabledCheck.checked = Boolean(slot.enabled);
      enabledCheck.dataset.quickTileSlotToggle = String(slot.slot);
      enabledCheck.setAttribute('aria-label', `Activer la tuile #${slot.slot}`);
      enabledCheck.onchange = async () => {
        const checked = enabledCheck.checked;
        await updateQuickTilesConfig((prev) => toggleQuickTileSlotEnabled(prev, slot.slot, checked));
      };
      enabledWrap.append(enabledCheck, document.createTextNode('Active'));
      header.appendChild(enabledWrap);
      row.appendChild(header);

      const controls = node('div', 'quick-tile-slot-controls');
      const select = document.createElement('select');
      select.className = 'quick-tile-activity-select';
      select.dataset.quickTileSlotSelect = String(slot.slot);
      select.setAttribute('aria-label', `Activité pour la tuile #${slot.slot}`);

      const emptyOpt = document.createElement('option');
      emptyOpt.value = '';
      emptyOpt.textContent = '— Aucune activité —';
      emptyOpt.selected = !slot.activity;
      select.appendChild(emptyOpt);

      let matchedInList = false;
      for (const act of availableActivities) {
        const opt = document.createElement('option');
        opt.value = act.id;
        opt.textContent = `${act.activity} (${act.categoryLabel})`;
        const isSelected = Boolean(
          slot.activity &&
          slot.activity.toLowerCase() === act.activity.toLowerCase()
        );
        if (isSelected) {
          opt.selected = true;
          matchedInList = true;
        }
        select.appendChild(opt);
      }

      if (slot.activity && !matchedInList) {
        const currentOpt = document.createElement('option');
        currentOpt.value = `custom:${slot.activity}`;
        currentOpt.textContent = slot.categoryLabel ? `${slot.activity} (${slot.categoryLabel})` : slot.activity;
        currentOpt.selected = true;
        select.appendChild(currentOpt);
      }

      select.onchange = async () => {
        const chosenId = select.value;
        if (!chosenId) {
          await updateQuickTilesConfig((prev) => clearQuickTileSlot(prev, slot.slot));
          return;
        }
        const chosenAct = availableActivities.find(a => a.id === chosenId);
        if (chosenAct) {
          await updateQuickTilesConfig((prev) => assignActivityToQuickTile(prev, slot.slot, chosenAct));
        }
      };

      controls.appendChild(select);

      if (slot.activity && quickTilesCapabilities.supportsRequestAddTileService) {
        const addBtn = button('Ajouter', 'small secondary', 'quick-tile-add-os');
        addBtn.dataset.quickTileSlotAdd = String(slot.slot);
        addBtn.onclick = async () => {
          const res = await quickTilesBridge.requestAddTile(slot.slot);
          if (res?.status === 'added') {
            errorManager.notifySuccess(`Tuile « ${slot.activity} » ajoutée aux Réglages rapides.`);
          } else if (res?.status === 'already_added') {
            errorManager.notifyInfo(`La tuile « ${slot.activity} » est déjà présente dans vos Réglages rapides.`);
          } else if (res?.message) {
            errorManager.notifyInfo(res.message);
          }
        };
        controls.appendChild(addBtn);
      }

      row.appendChild(controls);
      slotsList.appendChild(row);
    }

    cardBody.appendChild(slotsList);

    cardBody.appendChild(
      node(
        'p',
        'muted quick-tiles-picker-note',
        'Note : la tuile unique « TimeTracker — Choisir » ouvre une liste native lorsqu’il est déverrouillé (mécanisme secondaire ; sur écran verrouillé, Android impose le déverrouillage).'
      )
    );

    return c;
  }

  async function updateQuickTilesConfig(updaterOrConfig) {
    recordUndoCheckpoint('Tuiles rapides');
    const current = normalizeQuickTilesConfig(state.quickTilesConfig, {
      categories: state.categories,
      activities: state.activities,
      entries: state.entries,
    });
    const nextConfig = typeof updaterOrConfig === 'function'
      ? updaterOrConfig(current)
      : updaterOrConfig;
    state.quickTilesConfig = normalizeQuickTilesConfig(nextConfig, {
      categories: state.categories,
      activities: state.activities,
      entries: state.entries,
    });
    dispatchStateAction(() => _stateManager?.actions?.setQuickTilesConfig?.(state.quickTilesConfig));
    await persist();
    await syncQuickTilesToNative();
    rerender();
  }

  async function syncQuickTilesToNative() {
    const config = normalizeQuickTilesConfig(state.quickTilesConfig, {
      categories: state.categories,
      activities: state.activities,
      entries: state.entries,
    });
    state.quickTilesConfig = config;
    const availableActivities = collectAvailableTileActivities({
      activities: state.activities,
      entries: state.entries,
      categories: state.categories,
    });
    await quickTilesBridge.syncConfiguration({
      config,
      availableActivities,
    });
  }

  async function pushActiveTimerToNative(timer, updatedAt = Date.now()) {
    const cat = timer?.categoryId
      ? state.categories.find(c => c.id === timer.categoryId)
      : null;
    const payloadTimer = timer
      ? {
          ...timer,
          categoryLabel: cat?.label || null,
        }
      : null;
    await quickTilesBridge.syncActiveTimer({
      activeTimer: payloadTimer,
      updatedAt,
    });
  }

  async function reconcileFromNative({ openConfigIfRequested = true } = {}) {
    if (destroyed) return false;
    if (reconcileBusy) {
      reconcileQueued = true;
      return false;
    }
    reconcileBusy = true;
    let changed = false;
    try {
      do {
        reconcileQueued = false;
        const snapshot = await quickTilesBridge.getPendingSyncSnapshot();
        const reconciled = reconcileNativeTimerSnapshot({
          state,
          nativeSnapshot: snapshot,
        });

        if (reconciled.changed) {
          changed = true;
          state.entries = reconciled.entries;
          state.activities = reconciled.activities;
          state.activeTimer = reconciled.activeTimer;
          state.timerUpdatedAt = reconciled.timerUpdatedAt;
          if (!state.activeTimer && state.activeTemplateRun?.stepState === 'running') {
            state.activeTemplateRun = pauseTemplateRunAfterManualStop(state.activeTemplateRun);
          }
          dispatchStateAction(() => _stateManager?.actions?.reconcileNativeTimer?.(reconciled));
          await persist();
          if (reconciled.importedEntryIds.length) {
            await quickTilesBridge.acknowledgePendingEntries(reconciled.importedEntryIds);
          }
          rerender();
        } else if (reconciled.importedEntryIds.length) {
          await quickTilesBridge.acknowledgePendingEntries(reconciled.importedEntryIds);
        }

        if (openConfigIfRequested && snapshot?.pendingLaunchAction === 'open_quick_tiles_config') {
          openQuickTilesConfigSection();
        }
      } while (reconcileQueued && !destroyed);
      return changed;
    } catch (err) {
      errorManager.handleError(err, 'sync');
      if (!destroyed) rerender();
      return false;
    } finally {
      reconcileBusy = false;
    }
  }

  function openQuickTilesConfigSection() {
    routeManager.navigate('tiles');
    state.modal = null;
    rerender();
    root.querySelector('#quick-tiles-card')?.scrollIntoView?.({ behavior: 'smooth' });
  }

  function accountSectionContent() {
    const wrap = node('div', 'auth-account-panel');
    if (state.authUser) {
      const profile = node('div', 'auth-profile-row');
      profile.appendChild(createAvatarNode(state.authUser, 'auth-avatar--lg'));

      const details = node('div', 'auth-profile-details');
      details.appendChild(node('strong', 'auth-profile-name', state.authUser.name || 'Utilisateur Google'));
      if (state.authUser.email) {
        details.appendChild(node('span', 'auth-profile-email', state.authUser.email));
      }
      const badges = node('div', 'auth-profile-badges');
      badges.appendChild(node('span', 'auth-protocol-badge', 'OAuth 2.0 / OIDC'));
      if (state.authUser.emailVerified) {
        badges.appendChild(node('span', 'auth-verified-badge', 'Email vérifié'));
      }
      details.appendChild(badges);
      profile.appendChild(details);
      wrap.appendChild(profile);

      wrap.appendChild(
        node(
          'p',
          'muted auth-note',
          'Session vérifiée directement via Google OpenID Connect. Vos activités et saisies restent stockées localement (local-first).'
        )
      );

      const signOutBtn = button(
        authBusy ? 'Déconnexion…' : 'Se déconnecter',
        'secondary auth-signout-btn',
        'auth-google-signout'
      );
      signOutBtn.disabled = authBusy;
      signOutBtn.onclick = handleGoogleSignOut;
      wrap.appendChild(signOutBtn);
      return wrap;
    }

    wrap.appendChild(
      node(
        'p',
        'muted auth-note',
        'Identifiez-vous directement avec Google (OAuth 2.0 / OIDC), sans intermédiaire. L’application reste entièrement utilisable hors ligne.'
      )
    );
    wrap.appendChild(createGoogleSignInButton());

    if (!authClient.isConfigured()) {
      wrap.appendChild(
        node(
          'p',
          'muted auth-config-hint',
          'Client OAuth non configuré dans cet environnement (VITE_GOOGLE_CLIENT_ID / GOOGLE_CLIENT_ID).'
        )
      );
    }
    return wrap;
  }

  function createGoogleSignInButton() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'google-signin-btn';
    btn.dataset.behaviorTarget = 'auth-google-signin';
    btn.disabled = authBusy;

    const icon = document.createElement('span');
    icon.className = 'google-signin-btn__icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18">
      <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"/>
      <path fill="#34A853" d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.04 21.18 7.21 24 12 24Z"/>
      <path fill="#FBBC05" d="M5.03 14.04A7.2 7.2 0 0 1 4.65 12c0-.71.13-1.4.38-2.04V6.82H1.03A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.03 5.18l4-3.14Z"/>
      <path fill="#EA4335" d="M12 4.75c1.79 0 3.4.62 4.67 1.83l3.5-3.5C18.07 1.19 15.3 0 12 0 7.21 0 3.04 2.82 1.03 6.82l4 3.14c.98-2.94 3.73-5.21 6.97-5.21Z"/>
    </svg>`;

    btn.append(icon, node('span', 'google-signin-btn__label', authBusy ? 'Connexion en cours…' : 'Se connecter avec Google'));
    btn.onclick = handleGoogleSignIn;
    return btn;
  }

  function createAvatarNode(user, sizeClass = '') {
    const wrap = node('span', `auth-avatar ${sizeClass}`.trim());
    if (user?.picture) {
      const img = document.createElement('img');
      img.src = user.picture;
      img.alt = user.name || 'Profil Google';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => {
        wrap.replaceChildren(document.createTextNode(getUserInitials(user)));
      };
      wrap.appendChild(img);
    } else {
      wrap.textContent = getUserInitials(user);
    }
    return wrap;
  }

  function getUserInitials(user) {
    const source = String(user?.name || user?.email || 'U').trim();
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return source.slice(0, 2).toUpperCase();
  }

  async function handleGoogleSignIn() {
    if (authBusy) return;
    authBusy = true;
    rerender();
    try {
      const session = await authClient.signIn({ scope: DRIVE_SYNC_SCOPES });
      state.authUser = session.user;
      await saveAuthSession(session);
      if (state.modal?.type === 'account') {
        state.modal = null;
      }
      trackEvent(ANALYTICS_EVENTS.AUTH_SIGNED_IN, authEventPayload());
      errorManager.notifySuccess(`Connecté en tant que ${session.user.name || session.user.email}.`);
    } catch (err) {
      errorManager.handleError(err, 'auth');
    } finally {
      authBusy = false;
      rerender();
    }
  }

  async function handleGoogleSignOut() {
    if (authBusy) return;
    authBusy = true;
    rerender();
    try {
      await authClient.signOut();
      await clearAuthSession();
      state.authUser = null;
      if (state.modal?.type === 'account') {
        state.modal = null;
      }
      trackEvent(ANALYTICS_EVENTS.AUTH_SIGNED_OUT, authEventPayload());
      errorManager.notifyInfo('Session Google déconnectée.');
    } catch (err) {
      errorManager.handleError(err, 'auth');
    } finally {
      authBusy = false;
      rerender();
    }
  }

  function openExportModal() {
    const hasSavePicker = typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function';
    const hasDirPicker = typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
    const preferredFormat = state.uiState?.exportFormat === 'csv' ? 'csv' : 'json';
    const savedDest = state.uiState?.exportDestination;
    let preferredDest = hasSavePicker ? 'picker' : 'download';
    if (savedDest === 'download' || savedDest === 'clipboard') {
      preferredDest = savedDest;
    } else if (savedDest === 'picker' && hasSavePicker) {
      preferredDest = 'picker';
    } else if (savedDest === 'directory' && hasDirPicker) {
      preferredDest = 'directory';
    } else if (savedDest === 'share' && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      preferredDest = 'share';
    }
    state.modal = {
      type: 'export-options',
      format: preferredFormat,
      destination: preferredDest,
      filename: sanitizeExportFilename('', preferredFormat, today()),
    };
    state.error = null;
    rerender();
  }

  async function performDataExport({
    filename,
    format = 'json',
    destination = 'download',
  } = {}) {
    try {
      const safeFormat = format === 'csv' ? 'csv' : 'json';
      const safeFilename = sanitizeExportFilename(filename, safeFormat, today());
      let content;
      let mimeType;
      if (safeFormat === 'csv') {
        content = buildExportCsv({
          entries: state.entries,
          categories: state.categories,
          tags: state.tags || [],
          milestones: state.milestones || [],
        });
        mimeType = 'text/csv;charset=utf-8';
      } else {
        const payload = buildExportPayload({
          entries: state.entries,
          savedActivities: state.activities,
          categories: state.categories,
          tags: state.tags || [],
          milestones: state.milestones || [],
          activityTemplates: state.activityTemplates || [],
        });
        content = JSON.stringify(payload, null, 2);
        mimeType = 'application/json';
      }

      const result = await executeExport({
        content,
        filename: safeFilename,
        format: safeFormat,
        mimeType,
        destination,
        directoryHandle: exportDirectoryHandle,
      });

      if (result.status === 'cancelled') {
        errorManager.notifyInfo('Exportation annulée.');
        return result;
      }

      updateUiState({
        exportFormat: safeFormat,
        exportDestination: result.destination,
      });
      lastExportMeta = {
        filename: result.filename,
        locationLabel: result.locationLabel,
        at: new Date().toISOString(),
      };
      state.modal = null;
      trackEvent(
        'data_exported',
        dataExportedPayload({ entryCount: state.entries.length, categoryCount: state.categories.length })
      );
      if (result.fallbackFrom === 'picker') {
        errorManager.notifySuccess(
          `Téléchargement lancé : « ${result.filename} » (sélecteur système indisponible dans cet aperçu).`
        );
      } else {
        errorManager.notifySuccess(`Sauvegarde exportée : ${result.locationLabel}`);
      }
      rerender();
      return result;
    } catch (err) {
      errorManager.handleError(err, 'export');
      return { status: 'error', error: err };
    }
  }

  async function importData(input) {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const data = parseImportPayload(await file.text());
      recordUndoCheckpoint('Import de données');
      const builtins = state.categories.filter(c => c.builtin);
      const ids = new Set(builtins.map(c => c.id));
      state.entries = data.entries;
      state.activities = data.savedActivities;
      state.categories = [...builtins, ...data.categories.filter(c => !ids.has(c.id))];
      if (Array.isArray(data.tags)) {
        state.tags = normalizeTagsList(data.tags);
      }
      if (Array.isArray(data.milestones)) {
        state.milestones = normalizeMilestonesList(data.milestones);
      }
      if (Array.isArray(data.activityTemplates) && data.activityTemplates.length) {
        state.activityTemplates = normalizeTemplatesList(data.activityTemplates, state.categories);
      }
      await persist();
      syncQuickTilesToNative();
      trackEvent('data_imported', dataImportedPayload({ entryCount: state.entries.length, categoryCount: state.categories.length }));
      getBehaviorTracking()?.tracker.trackFormResult('data-import', 'success', { object: 'data' });
      errorManager.notifySuccess('Données importées avec succès !');
      rerender();
    } catch (e) {
      errorManager.handleError(e, 'import');
      getBehaviorTracking()?.tracker.trackFormResult('data-import', 'error', { object: 'data', code: 'invalid-json' });
      rerender();
    }
  }

  async function clearData() {
    if (!window.confirm('Effacer toutes les données locales ? Cette action est irréversible.')) return;
    try {
      await performCompleteLocalDataReset({
        authClient,
        resetSyncState: resetSyncStateRaw,
      });
      _stateManager?.clearHistory?.();
      fallbackHistoryManager.clear();
      pendingStartEntryByStartTs.clear();
      selectedEntryIds.clear();
      selectedTrashIds.clear();
      collapsedActivityIds.clear();
      expandedCoalescedGroupKeys.clear();
      exportDirectoryHandle = null;
      lastExportMeta = null;
      lastCompletedEndPrompt = null;
      state.entries = [];
      state.activities = [];
      state.categories = DEFAULT_CATEGORIES.map(c => ({ ...c }));
      state.tags = [];
      state.milestones = [];
      state.activityTemplates = [];
      state.deletedItems = [];
      state.activeTemplateRun = null;
      state.activeTimer = null;
      state.pausedTimers = [];
      state.activeAsyncTimers = [];
      state.timerUpdatedAt = Date.now();
      state.quickTilesConfig = createDefaultQuickTilesConfig();
      state.geoTrackingEnabled = false;
      state.appUsageConfig = { ...DEFAULT_APP_USAGE_CONFIG };
      state.appUsageSession = startAppUsageSession({ nowTs: Date.now(), date: today(), startTime: nowTime() });
      manualStartLocationOverride = undefined;
      manualEndLocationOverride = undefined;
      manualLocationsOverride = undefined;
      manualLocationEditingId = null;
      manualMetaEditingId = null;
      manualEntryTags = [];
      manualEntryMilestones = [];
      manualEntryReferenceLinks = [];
      manualEntryIsReference = false;
      manualEntryReferencePhases = [];
      draftSearchTags = [];
      draftSearchMilestones = [];
      draftSearchReferenceLinks = [];
      entriesTagFilter = 'all';
      entriesTagPhaseFilter = 'all';
      entriesMilestoneFilter = 'all';
      entriesMilestonePhaseFilter = 'all';
      tagsCardPhaseFilter = 'all';
      entriesQuickAttachId = null;
      timerQuickAttachOpen = false;
      pausedQuickAttachId = null;
      asyncQuickAttachId = null;
      activitySearchQuery = '';
      searchLaunchMode = 'normal';
      searchCategoryFilter = 'all';
      searchTargetMins = '';
      savedActivitiesFilterQuery = '';
      trashSearchQuery = '';
      trashKindFilter = 'all';
      syncPanelTab = 'drive';
      todaySummaryView = 'grouped';
      todaySummaryExpanded = false;
      todayAgendaFullDay = false;
      dashboardAgendaDate = null;
      dashboardAgendaFullDay = false;
      entriesDateFilter = 'all';
      entriesCategoryFilter = 'all';
      entriesActivityFilter = 'all';
      entriesSearchQuery = '';
      entriesShowAllUnfiltered = false;
      mapCategoryFilter = 'all';
      mapPeriodFilter = 'global';
      mapCustomStart = null;
      mapCustomEnd = null;
      mapPointTypeFilter = 'all';
      mapShowRoutePath = true;
      mapGroupPaths = true;
      mapGroupByDayLocation = true;
      mapPathMaxGapMins = 90;
      mapSelectedPathId = null;
      mapSelectedDayDate = null;
      mapSelectedDayPeriodId = null;
      mapStepMode = false;
      mapStepIndex = 0;
      mapStepCumulative = true;
      mapStepOccurrenceId = null;
      stopMapStepPlayback();
      state.authUser = null;
      state.modal = null;
      state.editingEntryId = null;
      state.error = null;
      state.tab = 'entry';
      state.period = '7';
      state.customStart = null;
      state.customEnd = null;
      state.shortcutCategoryFilter = 'all';
      state.uiState = { ...DEFAULT_UI_STATE };
      await persist();
      await syncQuickTilesToNative();
      await pushActiveTimerToNative(null, state.timerUpdatedAt);
      errorManager.notifyInfo('Toutes les données ont été réinitialisées.');
      rerender();
    } catch (e) {
      errorManager.handleError(e, 'storage');
      rerender();
    }
  }

  function getPausedTimerGroupId() {
    const paused = Array.isArray(state.pausedTimers) ? state.pausedTimers[0] : null;
    return paused?.timerGroupId || paused?.id || null;
  }

  function pushActiveTimerToPausedStack(nowTs = Date.now()) {
    if (!state.activeTimer) return null;
    const basePaused = pauseTimerState(state.activeTimer, nowTs);
    if (!basePaused) return null;
    const groupedPaused = {
      ...basePaused,
      timerGroupId: state.activeTimer.timerGroupId || state.activeTimer.id || crypto.randomUUID(),
    };
    const pausedItem = state.activeTemplateRun?.stepState === 'running'
      ? { ...groupedPaused, pausedTemplateRun: state.activeTemplateRun }
      : groupedPaused;
    if (state.activeTemplateRun?.stepState === 'running') {
      state.activeTemplateRun = null;
    }
    state.pausedTimers = [pausedItem, ...(Array.isArray(state.pausedTimers) ? state.pausedTimers : [])];
    return pausedItem;
  }

  function popAndResumePausedTimer(nowTs = Date.now(), timerId = null) {
    const list = Array.isArray(state.pausedTimers) ? state.pausedTimers : [];
    if (!list.length) return null;
    const idx = timerId ? list.findIndex(item => item.id === timerId) : 0;
    if (idx < 0) return null;
    const target = list[idx];
    const remaining = list.filter((_, i) => i !== idx);
    const { pausedTemplateRun = null, ...rawTimer } = target;
    const resumedTimer = resumeTimerState(rawTimer, nowTs);
    if (!resumedTimer) return null;
    state.activeTimer = resumedTimer;
    state.pausedTimers = remaining;
    if (pausedTemplateRun) {
      state.activeTemplateRun = pausedTemplateRun;
    }
    state.timerUpdatedAt = nowTs;
    return {
      resumedTimer,
      restoredTemplateRun: pausedTemplateRun,
    };
  }

  async function pauseActiveTimer() {
    const t = state.activeTimer;
    if (!t) return false;
    recordUndoCheckpoint(`Mise en pause « ${t.activity} »`);
    const nowTs = Date.now();
    pushActiveTimerToPausedStack(nowTs);
    state.activeTimer = null;
    state.timerUpdatedAt = nowTs;
    const saved = await persistSafelyForAction('timer');
    if (!saved) return false;
    pushActiveTimerToNative(null, nowTs).catch(() => {});
    errorManager.notifyInfo(
      `« ${t.activity} » mis en pause — il reprendra automatiquement à la fin du prochain chrono.`
    );
    rerender();
    return true;
  }

  async function resumePausedTimer(timerId = null) {
    const list = Array.isArray(state.pausedTimers) ? state.pausedTimers : [];
    if (!list.length) return false;
    const target = timerId ? list.find(item => item.id === timerId) : list[0];
    if (!target) return false;
    recordUndoCheckpoint(`Reprise « ${target.activity} »`);
    const nowTs = Date.now();
    const prevActive = state.activeTimer;
    let pausedPrevious = null;
    if (prevActive) {
      pausedPrevious = pauseTimerState(prevActive, nowTs);
      if (pausedPrevious) {
        pausedPrevious = {
          ...pausedPrevious,
          timerGroupId: prevActive.timerGroupId || prevActive.id || crypto.randomUUID(),
        };
      }
      if (pausedPrevious && state.activeTemplateRun?.stepState === 'running') {
        pausedPrevious = { ...pausedPrevious, pausedTemplateRun: state.activeTemplateRun };
      }
      if (state.activeTemplateRun?.stepState === 'running') {
        state.activeTemplateRun = null;
      }
    }
    const resumed = popAndResumePausedTimer(nowTs, target.id);
    if (pausedPrevious) {
      state.pausedTimers = [pausedPrevious, ...(state.pausedTimers || [])];
    }
    lastCompletedEndPrompt = null;
    const saved = await persistSafelyForAction('timer');
    if (!saved) return false;
    pushActiveTimerToNative(state.activeTimer, nowTs).catch(() => {});
    errorManager.notifySuccess(
      prevActive
        ? `« ${resumed?.resumedTimer?.activity || target.activity} » repris (« ${prevActive.activity} » mis en pause).`
        : `« ${resumed?.resumedTimer?.activity || target.activity} » repris !`
    );
    rerender();
    return true;
  }

  async function stopPausedTimer(timerId) {
    const list = Array.isArray(state.pausedTimers) ? state.pausedTimers : [];
    const target = timerId ? list.find(item => item.id === timerId) : list[0];
    if (!target) return false;
    const stopKey = target.id || `paused:${target.activity}:${target.startTs}`;
    if (stoppingTimerIds.has(stopKey)) return false;
    stoppingTimerIds.add(stopKey);
    try {
      recordUndoCheckpoint(`Fin du chrono en pause « ${target.activity} »`);
      const nowTs = Date.now();
      const end = nowTime();
      const endDate = target.date === today() ? target.date : today();
      const closedPauseHistory = Array.isArray(target.pauseHistory)
        ? target.pauseHistory.map((p, idx) =>
            idx === target.pauseHistory.length - 1 && !p.endTs
              ? { ...p, endTs: nowTs }
              : p
          )
        : [];
      const finalPauseSummary = computePauseSummary(closedPauseHistory, {
        pausedMs: target.pausedMs,
        nowTs,
        pausedAt: target.pausedAt,
      });
      const activeMs = getTimerActiveMs(target, nowTs);
      const durationMinutes = elapsedMinutes(target, nowTs);
      const durationSecs = activeMs > 0 ? Math.max(1, Math.floor(activeMs / 1000)) : 0;
      const startLocation = normalizeLocation(target.startLocation ?? target.location);
      const resolvedContents = resolveActivityContentPair(target.activity, target.categoryId ?? target.cat);
      const entry = createTimeEntry({
        id: crypto.randomUUID(),
        activity: target.activity,
        categoryId: target.categoryId ?? target.cat,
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
        startLocation,
        ...(finalPauseSummary.totalPausedMs > 0 ? { pausedMs: finalPauseSummary.totalPausedMs } : {}),
        ...(closedPauseHistory.length > 0 ? { pauseHistory: closedPauseHistory } : {}),
        content: (typeof target.content === 'string' && target.content.trim()) ? target.content.trim() : resolvedContents.content,
        startContent: (typeof target.startContent === 'string' && target.startContent.trim()) ? target.startContent.trim() : resolvedContents.startContent,
        endContent: (typeof target.endContent === 'string' && target.endContent.trim()) ? target.endContent.trim() : resolvedContents.endContent,
        tags: normalizeEntryTagRefs(target.tags),
        milestones: normalizeEntryMilestones(target.milestones),
        referenceLinks: normalizeReferenceLinks(target.referenceLinks),
      });
      const completedEndContent = entry.endContent || '';
      lastCompletedEndPrompt = completedEndContent
        ? {
            activity: target.activity,
            endContent: completedEndContent,
            durationMinutes,
          }
        : null;
      state.pausedTimers = list.filter(item => item !== target);
      state.entries = [entry, ...state.entries];
      const actIdx = state.activities.findIndex(a => (a.label || a.activity) === target.activity);
      if (actIdx >= 0) {
        const usedAtIso = new Date(nowTs).toISOString();
        state.activities = state.activities.map((a, idx) =>
          idx === actIdx
            ? { ...a, useCount: (a.useCount || 0) + 1, lastUsedAt: usedAtIso }
            : a
        );
      }
      if (completedEndContent && state.tab !== 'entry' && !state.modal) {
        state.modal = {
          type: 'timer-end-prompt',
          activity: target.activity,
          endContent: completedEndContent,
          durationMinutes,
        };
      }
      if (state.geoTrackingEnabled && entry.id) {
        captureEntryEndLocationAsync(entry.id);
      }
      rerender();
      const saved = await persistSafelyForAction('timer');
      if (!saved) {
        rerender();
        return false;
      }
      errorManager.notifySuccess(
        `Session « ${target.activity} » enregistrée (${formatDuration(durationMinutes, { durationSecs })}).`
      );
      rerender();
      return true;
    } finally {
      stoppingTimerIds.delete(stopKey);
    }
  }

  async function discardPausedTimer(timerId) {
    const list = Array.isArray(state.pausedTimers) ? state.pausedTimers : [];
    const target = timerId ? list.find(item => item.id === timerId) : list[0];
    if (!target) return false;
    recordUndoCheckpoint(`Suppression chrono en pause « ${target.activity} »`);
    state.pausedTimers = list.filter(item => item !== target);
    const saved = await persistSafelyForAction('timer');
    if (!saved) return false;
    errorManager.notifyInfo(`Chrono en pause « ${target.activity} » supprimé.`);
    rerender();
    return true;
  }

  function requestCancelActiveTimer(options = {}) {
    const t = state.activeTimer;
    if (!t) return false;
    state.modal = {
      type: 'confirm-abandon-timer',
      autoResume: options?.autoResume,
    };
    rerender();
    return true;
  }

  async function startTimer(activity, categoryId, date, startTime, options = {}) {
    const cleanActivity = String(activity || '').trim();
    if (!cleanActivity) {
      errorManager.handleError(new Error('Impossible de démarrer : nom d’activité manquant.'), 'timer');
      rerender();
      return false;
    }

    if (!options?.skipProcessSteps) {
      const processActivity = findProcessActivityCandidate({
        activityId: options?.activityId || null,
        label: cleanActivity,
        categoryId,
      });
      if (processActivity) {
        return startActivityProcessRun(processActivity, options);
      }
    }

    if (!state.categories || !state.categories.length) {
      errorManager.handleError(new Error('Impossible de démarrer : aucune catégorie disponible.'), 'timer');
      rerender();
      return false;
    }

    const hasValidCategory = Boolean(categoryId && state.categories.some(c => c.id === categoryId));
    if (!hasValidCategory) {
      state.modal = {
        type: 'select-category-for-timer',
        pendingLaunch: {
          kind: 'timer',
          activity: cleanActivity,
          date,
          startTime,
          options,
        },
      };
      rerender();
      return false;
    }

    if (
      state.activeTimer
      && !options?.pauseCurrent
      && !options?.stopCurrent
      && !options?.confirmedAbandon
    ) {
      state.modal = {
        type: 'timer-transition-conflict',
        confirmAbandonStep: false,
        nextRequest: {
          kind: 'timer',
          activity: cleanActivity,
          categoryId,
          date,
          startTime,
          options,
        },
      };
      rerender();
      return false;
    }

    recordUndoCheckpoint(`Démarrage « ${cleanActivity} »`);

    const typedContent = typeof options?.content === 'string' ? options.content.trim() : '';
    const typedStart = typeof options?.startContent === 'string' ? options.startContent.trim() : '';
    const typedEnd = typeof options?.endContent === 'string' ? options.endContent.trim() : '';

    let createdActivity = false;
    if (options?.createIfMissing) {
      const ensured = ensureSavedActivity(
        { activities: state.activities, entries: state.entries, activeTimer: state.activeTimer },
        {
          activityId: options?.activityId || null,
          label: cleanActivity,
          categoryId,
          content: typedContent,
          startContent: typedStart,
          endContent: typedEnd,
          rememberContent: Boolean(options?.rememberContent),
        }
      );
      state.activities = ensured.activities;
      createdActivity = ensured.created;
    } else if (options?.rememberContent && (typedContent || typedStart || typedEnd)) {
      const upserted = upsertActivityContent(
        { activities: state.activities, entries: state.entries, activeTimer: state.activeTimer },
        {
          activityId: options?.activityId || null,
          label: cleanActivity,
          categoryId,
          ...(typedContent ? { content: typedContent } : {}),
          ...(typedStart ? { startContent: typedStart } : {}),
          ...(typedEnd ? { endContent: typedEnd } : {}),
        }
      );
      state.activities = upserted.activities;
    }

    const resolved = resolveActivityContentPair(cleanActivity, categoryId, options?.activityId || null);
    const content = typedContent || resolved.content;
    const startContent = typedStart || resolved.startContent;
    const endContent = typedEnd || resolved.endContent;

    const nowTs = Date.now();
    let pausedPrevious = null;
    let stoppedPrevious = null;

    if (state.activeTimer) {
      if (options?.pauseCurrent) {
        pausedPrevious = pushActiveTimerToPausedStack(nowTs);
      } else if (options?.stopCurrent) {
        stoppedPrevious = recordRunningTimerIntoEntries(nowTs, nowTime());
        if (state.activeTemplateRun?.stepState === 'running') {
          const nextRun = pauseTemplateRunAfterManualStop(state.activeTemplateRun);
          state.activeTemplateRun = nextRun || null;
        }
        if (state.geoTrackingEnabled && stoppedPrevious?.entry?.id) {
          captureEntryEndLocationAsync(stoppedPrevious.entry.id);
        }
      } else if (options?.confirmedAbandon) {
        if (state.activeTemplateRun?.stepState === 'running') {
          state.activeTemplateRun = { ...state.activeTemplateRun, stepState: 'ready' };
        }
      }
    }

    const delaySecs = options?.delaySecs !== undefined
      ? Math.max(0, Math.round(Number(options.delaySecs) || 0))
      : getTimerDelaySecs();
    const latestChronologicalEnd = (!pausedPrevious && !options?.confirmedAbandon && options?.startAtNow !== true && delaySecs === 0)
      ? resolveLatestChronologicalTimerEnd(state.entries, nowTs, { sameDayOnly: true })
      : null;
    const startFields = delaySecs > 0
      ? createDelayedStartFields({ nowTs, delaySecs })
      : (latestChronologicalEnd
          ? {
              startTs: latestChronologicalEnd.endTs,
              startTime: latestChronologicalEnd.startTime,
              date: latestChronologicalEnd.date,
              delaySecs: 0,
              startedFromLastEnd: true,
            }
          : {
              startTs: nowTs,
              startTime: startTime || nowTime(),
              date: date || today(),
              delaySecs: 0,
            });

    lastCompletedEndPrompt = null;
    state.activeTimer = createActiveTimer({
      activity: cleanActivity,
      categoryId,
      startTs: startFields.startTs,
      startTime: startFields.startTime,
      date: startFields.date,
      content,
      startContent,
      endContent,
      tags: normalizeEntryTagRefs(options?.tags || []),
      milestones: normalizeEntryMilestones(options?.milestones || []),
      referenceLinks: normalizeReferenceLinks(options?.referenceLinks || []),
      timerGroupId: pausedPrevious?.timerGroupId || getPausedTimerGroupId(),
    });
    state.timerUpdatedAt = nowTs;
    options?.onStarted?.();

    if (state.geoTrackingEnabled) {
      captureTimerLocationAsync(startFields.startTs);
    }
    const saved = await persistSafelyForAction('timer');
    if (!saved) return false;
    if (createdActivity) {
      syncQuickTilesToNative().catch(() => {});
      trackEvent('saved_activity_created');
    }
    pushActiveTimerToNative(state.activeTimer, nowTs).catch(() => {});
    trackEvent('timer_started', timerStartedPayload({
      hasCategory: Boolean(categoryId),
      hasLocation: Boolean(state.geoTrackingEnabled),
    }));
    const delayNote = startFields.delaySecs > 0 ? ` (retard -${formatDelayLabel(startFields.delaySecs)})` : '';
    const chronologyNote = startFields.startedFromLastEnd ? ` (début à la dernière fin : ${startFields.startTime})` : '';
    const transitionNote = pausedPrevious
      ? ` (« ${pausedPrevious.activity} » mis en pause)`
      : (stoppedPrevious
          ? ` (« ${stoppedPrevious.activity} » arrêté et enregistré)`
          : '');
    errorManager.notifySuccess(
      createdActivity
        ? `Activité « ${cleanActivity} » créée et chronomètre lancé${delayNote}${chronologyNote}${transitionNote} !`
        : `Chronomètre lancé pour « ${cleanActivity} »${delayNote}${chronologyNote}${transitionNote}`
    );
    if (!options?.keepTodayOpen) {
      entryExpandedKey = 'entry-timer';
    }
    rerender();
    return true;
  }

  async function cancelActiveTimer(options = {}) {
    const t = state.activeTimer;
    if (!t) return false;
    if (options?.confirmed !== true) {
      return requestCancelActiveTimer(options);
    }
    recordUndoCheckpoint(`Annulation « ${t.activity} »`);
    const nowTs = Date.now();
    state.activeTimer = null;
    state.timerUpdatedAt = nowTs;
    lastCompletedEndPrompt = null;
    let movedToReadyTemplate = false;
    if (state.activeTemplateRun?.stepState === 'running') {
      state.activeTemplateRun = { ...state.activeTemplateRun, stepState: 'ready' };
      movedToReadyTemplate = true;
    }
    const autoResume = options?.autoResume !== false;
    const resumed = (autoResume && !movedToReadyTemplate) ? popAndResumePausedTimer(nowTs) : null;
    const saved = await persistSafelyForAction('timer');
    if (!saved) return false;
    pushActiveTimerToNative(resumed?.resumedTimer || null, nowTs).catch(() => {});
    errorManager.notifyInfo(
      resumed?.resumedTimer
        ? `Chronomètre « ${t.activity} » annulé — reprise automatique de « ${resumed.resumedTimer.activity} ».`
        : `Chronomètre « ${t.activity} » annulé sans enregistrement.`
    );
    rerender();
    return true;
  }

  async function adjustActiveTimerStart(deltaSecs) {
    if (!state.activeTimer) return false;
    const nowTs = Date.now();
    const shifted = shiftActiveTimerStart(state.activeTimer, deltaSecs, nowTs);
    if (!shifted) return false;
    recordUndoCheckpoint(`Ajustement début « ${state.activeTimer.activity} »`);
    state.activeTimer = shifted;
    state.timerUpdatedAt = nowTs;
    const saved = await persistSafelyForAction('timer');
    if (!saved) return false;
    pushActiveTimerToNative(state.activeTimer, nowTs).catch(() => {});
    errorManager.notifyInfo(`Début ajusté à ${shifted.startTime} (${clock(elapsedSeconds(shifted, nowTs))}).`);
    rerender();
    return true;
  }

  async function adjustActiveTimerStartClock(hhmm) {
    if (!state.activeTimer) return false;
    const nowTs = Date.now();
    const shifted = setActiveTimerStartTime(state.activeTimer, hhmm, nowTs);
    if (!shifted) {
      errorManager.handleError(new Error('Heure de début invalide.'), 'timer');
      return false;
    }
    recordUndoCheckpoint(`Ajustement début « ${state.activeTimer.activity} »`);
    state.activeTimer = shifted;
    state.timerUpdatedAt = nowTs;
    const saved = await persistSafelyForAction('timer');
    if (!saved) return false;
    pushActiveTimerToNative(state.activeTimer, nowTs).catch(() => {});
    errorManager.notifyInfo(`Début ajusté à ${shifted.startTime} (${clock(elapsedSeconds(shifted, nowTs))}).`);
    rerender();
    return true;
  }

  async function adjustActiveTimerEnd(deltaSecs) {
    if (!state.activeTimer) return false;
    const nowTs = Date.now();
    const shifted = shiftActiveTimerEnd(state.activeTimer, deltaSecs, nowTs);
    if (!shifted) return false;
    recordUndoCheckpoint(`Ajustement fin « ${state.activeTimer.activity} »`);
    state.activeTimer = shifted;
    state.timerUpdatedAt = nowTs;
    const saved = await persistSafelyForAction('timer');
    if (!saved) return false;
    pushActiveTimerToNative(state.activeTimer, nowTs).catch(() => {});
    const resolved = resolveAdjustedTimerEnd(shifted, nowTs);
    errorManager.notifyInfo(
      shifted.adjustedEndTs
        ? `Fin ajustée à ${resolved.endTime} (${clock(elapsedSeconds(shifted, nowTs))}).`
        : 'Fin réinitialisée sur Maintenant.'
    );
    rerender();
    return true;
  }

  async function adjustActiveTimerEndClock(hhmm) {
    if (!state.activeTimer) return false;
    const nowTs = Date.now();
    const shifted = setActiveTimerEndTime(state.activeTimer, hhmm, nowTs);
    if (!shifted) {
      errorManager.handleError(new Error('Heure de fin invalide.'), 'timer');
      return false;
    }
    recordUndoCheckpoint(`Ajustement fin « ${state.activeTimer.activity} »`);
    state.activeTimer = shifted;
    state.timerUpdatedAt = nowTs;
    const saved = await persistSafelyForAction('timer');
    if (!saved) return false;
    pushActiveTimerToNative(state.activeTimer, nowTs).catch(() => {});
    const resolved = resolveAdjustedTimerEnd(shifted, nowTs);
    errorManager.notifyInfo(`Fin ajustée à ${resolved.endTime} (${clock(elapsedSeconds(shifted, nowTs))}).`);
    rerender();
    return true;
  }

  async function stopTimer(options = {}) {
    const t = state.activeTimer;
    if (!t) return false;
    const stopKey = t.id || `active:${t.activity}:${t.startTs}`;
    if (stoppingTimerIds.has(stopKey)) return false;
    stoppingTimerIds.add(stopKey);
    try {
      recordUndoCheckpoint(`Arrêt « ${t.activity} »`);
      const nowTs = Date.now();
      const recorded = recordRunningTimerIntoEntries(nowTs, nowTime());
      const completedEndContent = recorded?.entry?.endContent
        || (typeof t.endContent === 'string' ? t.endContent.trim() : '')
        || resolveActivityContentPair(t.activity, t.categoryId ?? t.cat).endContent;
      lastCompletedEndPrompt = completedEndContent
        ? {
            activity: t.activity,
            endContent: completedEndContent,
            durationMinutes: recorded?.durationMinutes || 0,
          }
        : null;

      state.activeTimer = null;
      state.timerUpdatedAt = nowTs;

      let nextPausedStepName = null;
      let templateCompletedByStop = false;
      if (state.activeTemplateRun?.stepState === 'running') {
        const nextRun = pauseTemplateRunAfterManualStop(state.activeTemplateRun);
        if (nextRun) {
          state.activeTemplateRun = nextRun;
          nextPausedStepName = nextRun.steps[nextRun.currentIndex]?.activity || null;
        } else {
          state.activeTemplateRun = null;
          templateCompletedByStop = true;
        }
      }

      const autoResume = options?.autoResume !== false;
      const resumed = (autoResume && !nextPausedStepName)
        ? popAndResumePausedTimer(nowTs)
        : null;

      if (completedEndContent && state.tab !== 'entry' && !state.modal) {
        state.modal = {
          type: 'timer-end-prompt',
          activity: t.activity,
          endContent: completedEndContent,
          durationMinutes: recorded?.durationMinutes || 0,
        };
      }

      if (state.geoTrackingEnabled && recorded?.entry?.id) {
        captureEntryEndLocationAsync(recorded.entry.id);
      }

      rerender();
      const saved = await persistSafelyForAction('timer');
      if (!saved) {
        rerender();
        return false;
      }
      pushActiveTimerToNative(resumed?.resumedTimer || null, nowTs).catch(() => {});
      const resumeSuffix = resumed?.resumedTimer
        ? ` — Reprise automatique de « ${resumed.resumedTimer.activity} ».`
        : '';
      const durLabel = formatDuration(recorded?.durationMinutes || 0, {
        durationSecs: recorded?.durationSecs,
      });
      if (nextPausedStepName) {
        errorManager.notifySuccess(
          `Session « ${t.activity} » enregistrée (${durLabel}). Étape suivante prête : « ${nextPausedStepName} ».`
        );
      } else if (templateCompletedByStop) {
        errorManager.notifySuccess(
          `Session « ${t.activity} » enregistrée (${durLabel}). Gabarit terminé !${resumeSuffix}`
        );
      } else {
        errorManager.notifySuccess(
          `Session « ${t.activity} » enregistrée (${durLabel})${resumeSuffix}`
        );
      }
      rerender();
      return true;
    } finally {
      stoppingTimerIds.delete(stopKey);
    }
  }

  function captureAsyncTimerLocationAsync(timerId) {
    if (!timerId || !state.geoTrackingEnabled) {
      return Promise.resolve({ ok: false, location: null, reason: 'disabled' });
    }
    const snapshotTimer = (state.activeAsyncTimers || []).find(t => t.id === timerId);
    const targetStartTs = snapshotTimer?.startTs || null;
    return captureCurrentLocation({ geolocation }).then(async (res) => {
      if (destroyed) return res;
      syncGeoPermissionFromResult(res);
      if (!res.ok || !res.location) return res;
      const idx = (state.activeAsyncTimers || []).findIndex(t => t.id === timerId);
      if (idx >= 0) {
        state.activeAsyncTimers = state.activeAsyncTimers.map(t =>
          t.id === timerId ? { ...t, startLocation: res.location } : t
        );
        await persist().catch(() => {});
        if (state.tab === 'entry' && !state.modal && document.activeElement?.tagName !== 'INPUT') {
          rerender();
        }
        return res;
      }
      if (targetStartTs) {
        const completedEntryId = pendingStartEntryByStartTs.get(targetStartTs);
        pendingStartEntryByStartTs.delete(targetStartTs);
        if (completedEntryId) {
          state.entries = state.entries.map(item =>
            item.id === completedEntryId ? { ...item, startLocation: res.location } : item
          );
          await persist().catch(() => {});
        }
      }
      return res;
    });
  }

  async function handleStartAsyncTimer(activity, categoryId, options = {}) {
    const cleanActivity = String(activity || '').trim();
    if (!cleanActivity) {
      errorManager.handleError(new Error('Nom d’activité manquant.'), 'timer');
      rerender();
      return false;
    }
    if (!state.categories || !state.categories.length) {
      errorManager.handleError(new Error('Impossible de démarrer : aucune catégorie disponible.'), 'timer');
      rerender();
      return false;
    }
    const resolvedCatId = categoryId || (options?.createIfMissing ? state.categories[0]?.id : null);
    if (!resolvedCatId || !state.categories.some(c => c.id === resolvedCatId)) {
      state.modal = {
        type: 'select-category-for-timer',
        pendingLaunch: {
          kind: 'async',
          activity: cleanActivity,
          options,
        },
      };
      rerender();
      return false;
    }

    recordUndoCheckpoint(`Lancement en parallèle « ${cleanActivity} »`);
    const typedContent = typeof options?.content === 'string' ? options.content.trim() : '';
    const typedStart = typeof options?.startContent === 'string' ? options.startContent.trim() : '';
    const typedEnd = typeof options?.endContent === 'string' ? options.endContent.trim() : '';

    let createdActivity = false;
    if (options?.createIfMissing) {
      const ensured = ensureSavedActivity(
        { activities: state.activities, entries: state.entries, activeTimer: state.activeTimer },
        {
          activityId: options?.activityId || null,
          label: cleanActivity,
          categoryId: resolvedCatId,
          content: typedContent,
          startContent: typedStart,
          endContent: typedEnd,
          rememberContent: Boolean(options?.rememberContent),
        }
      );
      state.activities = ensured.activities;
      createdActivity = ensured.created;
    } else if (options?.rememberContent && (typedContent || typedStart || typedEnd)) {
      const upserted = upsertActivityContent(
        { activities: state.activities, entries: state.entries, activeTimer: state.activeTimer },
        {
          activityId: options?.activityId || null,
          label: cleanActivity,
          categoryId: resolvedCatId,
          ...(typedContent ? { content: typedContent } : {}),
          ...(typedStart ? { startContent: typedStart } : {}),
          ...(typedEnd ? { endContent: typedEnd } : {}),
        }
      );
      state.activities = upserted.activities;
    }

    const savedMatch = findSavedActivityMatch(state.activities, {
      activityId: options?.activityId || null,
      label: cleanActivity,
      categoryId: resolvedCatId,
    });
    const resolved = resolveActivityContentPair(cleanActivity, resolvedCatId, options?.activityId || null);
    const targetMins = options?.targetMins !== undefined && options?.targetMins !== null
      ? normalizeTargetMins(options.targetMins)
      : normalizeTargetMins(savedMatch?.defaultTargetMins);

    const nowTs = Date.now();
    const delaySecs = options?.delaySecs !== undefined
      ? Math.max(0, Math.round(Number(options.delaySecs) || 0))
      : getTimerDelaySecs();
    const startFields = delaySecs > 0
      ? createDelayedStartFields({ nowTs, delaySecs })
      : {
          startTs: nowTs,
          startTime: options?.startTime || nowTime(),
          date: options?.date || today(),
          delaySecs: 0,
        };
    const started = startAsyncTimerInList(state.activeAsyncTimers || [], {
      activity: cleanActivity,
      categoryId: resolvedCatId,
      startTs: startFields.startTs,
      startTime: startFields.startTime,
      date: startFields.date,
      targetMins,
      content: typedContent || resolved.content,
      startContent: typedStart || resolved.startContent,
      endContent: typedEnd || resolved.endContent,
      tags: normalizeEntryTagRefs(options?.tags || []),
      milestones: normalizeEntryMilestones(options?.milestones || []),
      referenceLinks: normalizeReferenceLinks(options?.referenceLinks || []),
      parentTimerId: state.activeTimer?.id || null,
      parentActivity: state.activeTimer?.activity || null,
    });
    state.activeAsyncTimers = started.timers;
    if (state.geoTrackingEnabled) {
      captureAsyncTimerLocationAsync(started.timer.id);
    }
    const saved = await persistSafelyForAction('timer');
    if (!saved) return false;
    if (createdActivity) {
      syncQuickTilesToNative().catch(() => {});
      trackEvent('saved_activity_created');
    }
    trackEvent('timer_started', timerStartedPayload({
      hasCategory: Boolean(resolvedCatId),
      hasLocation: Boolean(state.geoTrackingEnabled),
    }));
    errorManager.notifySuccess(
      `En parallèle : « ${cleanActivity} »${targetMins ? ` (cible ${targetMins} min)` : ''} — vous pouvez continuer une autre activité.`
    );
    if (!options?.keepTodayOpen) {
      entryExpandedKey = 'entry-timer';
    }
    rerender();
    return true;
  }

  async function handleStopAsyncTimer(timerId) {
    const target = normalizeAsyncTimersList(state.activeAsyncTimers).find(t => t.id === timerId);
    if (!target) return false;
    recordUndoCheckpoint(`Fin en parallèle « ${target.activity} »`);
    const nowTs = Date.now();
    const res = stopAsyncTimerInList(state.activeAsyncTimers || [], timerId, {
      nowTs,
      endTime: nowTime(),
      endDate: today(),
    });
    if (!res.entry) return false;
    if (!res.entry.startLocation && target.startTs) {
      pendingStartEntryByStartTs.set(target.startTs, res.entry.id);
    }
    state.activeAsyncTimers = res.timers;
    state.entries = [res.entry, ...state.entries];

    const actIdx = state.activities.findIndex(a => (a.label || a.activity) === target.activity);
    if (actIdx >= 0) {
      const usedAtIso = new Date(nowTs).toISOString();
      state.activities = state.activities.map((a, idx) =>
        idx === actIdx
          ? {
              ...a,
              useCount: (a.useCount || 0) + 1,
              lastUsedAt: usedAtIso,
            }
          : a
      );
    }

    if (res.entry.endContent && !state.activeTimer) {
      lastCompletedEndPrompt = {
        activity: target.activity,
        endContent: res.entry.endContent,
        durationMinutes: res.durationMinutes,
      };
    }

    if (state.geoTrackingEnabled) {
      captureEntryEndLocationAsync(res.entry.id);
    }
    const saved = await persistSafelyForAction('timer');
    if (!saved) return false;
    trackEvent('time_entry_created', timeEntryCreatedPayload({
      durationMinutes: res.durationMinutes,
      hasCategory: Boolean(res.entry.categoryId),
      viaTimer: true,
      hasLocation: Boolean(res.entry.startLocation || res.entry.endLocation),
    }));
    errorManager.notifySuccess(
      `Activité parallèle « ${target.activity} » enregistrée (${formatDuration(res.durationMinutes, { durationSecs: res.durationSecs })}).`
    );
    rerender();
    return true;
  }

  async function handleDiscardAsyncTimer(timerId) {
    const res = discardAsyncTimerInList(state.activeAsyncTimers || [], timerId);
    if (!res.discardedTimer) return false;
    recordUndoCheckpoint(`Annulation en parallèle « ${res.discardedTimer.activity} »`);
    state.activeAsyncTimers = res.timers;
    const saved = await persistSafelyForAction('timer');
    if (!saved) return false;
    errorManager.notifyInfo(`Activité en parallèle « ${res.discardedTimer.activity} » annulée.`);
    rerender();
    return true;
  }

  async function handleDemoteActiveTimerToAsync(targetMins = null) {
    if (!state.activeTimer) return false;
    const prevName = state.activeTimer.activity;
    recordUndoCheckpoint(`Passage en parallèle « ${prevName} »`);
    const savedMatch = findSavedActivityMatch(state.activities, {
      label: state.activeTimer.activity,
      categoryId: state.activeTimer.categoryId ?? state.activeTimer.cat ?? null,
    });
    const resolvedTarget = targetMins ?? savedMatch?.defaultTargetMins ?? null;
    const res = demoteActiveTimerToAsync(state.activeTimer, state.activeAsyncTimers || [], {
      targetMins: resolvedTarget,
    });
    state.activeTimer = null;
    state.activeAsyncTimers = res.activeAsyncTimers;
    state.timerUpdatedAt = Date.now();
    if (state.activeTemplateRun?.stepState === 'running') {
      state.activeTemplateRun = { ...state.activeTemplateRun, stepState: 'ready' };
    }
    const saved = await persistSafelyForAction('timer');
    if (!saved) return false;
    pushActiveTimerToNative(null, state.timerUpdatedAt).catch(() => {});
    errorManager.notifyInfo(
      `« ${prevName} » déplacée en parallèle — vous pouvez lancer une autre activité.`
    );
    rerender();
    return true;
  }

  async function handlePromoteAsyncTimerToActive(timerId) {
    recordUndoCheckpoint('Passage au chronomètre principal');
    const res = promoteAsyncTimerToActive(state.activeTimer, state.activeAsyncTimers || [], timerId);
    if (!res.promotedTimer) return false;
    state.activeTimer = res.activeTimer;
    state.activeAsyncTimers = res.activeAsyncTimers;
    state.timerUpdatedAt = Date.now();
    lastCompletedEndPrompt = null;
    const saved = await persistSafelyForAction('timer');
    if (!saved) return false;
    pushActiveTimerToNative(state.activeTimer, state.timerUpdatedAt).catch(() => {});
    errorManager.notifyInfo(
      res.demotedTimer
        ? `« ${res.promotedTimer.activity} » passée au chrono principal et « ${res.demotedTimer.activity} » en parallèle.`
        : `« ${res.promotedTimer.activity} » passée au chrono principal.`
    );
    rerender();
    return true;
  }

  async function handleUpdateAsyncTimerTarget(timerId, targetMins) {
    recordUndoCheckpoint('Durée cible parallèle');
    const res = updateAsyncTimerTargetInList(state.activeAsyncTimers || [], timerId, targetMins);
    if (!res.updatedTimer) return false;
    state.activeAsyncTimers = res.timers;
    const saved = await persistSafelyForAction('timer');
    if (!saved) return false;
    rerender();
    return true;
  }

  function dashboardEntries() {
    const customRange = getDashboardCustomRange();
    const globalCategoryFilter = getDashboardCategoryFilter();
    const globalActivityFilter = getDashboardActivityFilter();
    const globalTagFilter = getDashboardTagFilter();
    const globalTagPhaseFilter = getDashboardTagPhaseFilter();
    const globalMilestoneFilter = getDashboardMilestoneFilter();
    const globalMilestonePhaseFilter = getDashboardMilestonePhaseFilter();
    const globalTimeFilter = getDashboardTimeFilter();
    const globalTimeToleranceMins = getDashboardTimeToleranceMins();
    return filterEntriesByTimeFilter(
      filterEntriesByMilestone(
        filterEntriesByTag(
          filterEntriesByPeriod(
            filterEntriesByActivity(
              filterEntriesByCategorySubtree(state.entries, state.categories, globalCategoryFilter),
              globalActivityFilter
            ),
            state.period,
            today(),
            customRange
          ),
          globalTagFilter,
          globalTagPhaseFilter
        ),
        globalMilestoneFilter,
        globalMilestonePhaseFilter
      ),
      globalTimeFilter,
      globalTimeToleranceMins
    );
  }

  function drawCharts() {
    const d = root.querySelector('#day-chart');
    const h = root.querySelector('#hour-chart');
    const c = root.querySelector('#category-tree-chart');
    const config = getDashboardConfig();
    const customChartNodes = [...root.querySelectorAll('[data-custom-chart-id]')]
      .map(container => {
        const widgetId = container.dataset.customChartId;
        const widget = config.widgets.find(w => w.id === widgetId);
        return widget ? { widget, container } : null;
      })
      .filter(Boolean);

    if ((d && h) || c || customChartNodes.length > 0) {
      renderCharts({
        dayCanvas: d,
        hourCanvas: h,
        categoryTreeContainer: c,
        customCharts: customChartNodes,
        allEntries: state.entries,
        entries: dashboardEntries(),
        period: state.period,
        customRange: getDashboardCustomRange(),
        globalCategoryFilter: getDashboardCategoryFilter(),
        globalActivityFilter: getDashboardActivityFilter(),
        globalTagFilter: getDashboardTagFilter(),
        globalTagPhaseFilter: getDashboardTagPhaseFilter(),
        globalMilestoneFilter: getDashboardMilestoneFilter(),
        globalMilestonePhaseFilter: getDashboardMilestonePhaseFilter(),
        globalTimeFilter: getDashboardTimeFilter(),
        globalTimeToleranceMins: getDashboardTimeToleranceMins(),
        categories: state.categories,
        activities: state.activities,
        tags: state.tags || [],
        milestones: state.milestones || [],
        activeTimer: state.activeTimer,
        activeAsyncTimers: state.activeAsyncTimers,
        pausedTimers: state.pausedTimers,
        agendaDate: dashboardAgendaDate,
        agendaFullDay: dashboardAgendaFullDay,
        onAgendaDateChange: (nextDate) => {
          dashboardAgendaDate = nextDate || null;
          drawCharts();
        },
        onAgendaToggleFullDay: (nextFull) => {
          dashboardAgendaFullDay = Boolean(nextFull);
          drawCharts();
        },
        onAgendaSelectEntry: (entryId) => {
          routeManager.navigate('entry');
          state.editingEntryId = entryId;
          rerender();
          root.querySelector('.entry-form')?.scrollIntoView?.({ behavior: 'smooth' });
        },
        initialCollapsedIds: state.uiState?.collapsedTreeIds ?? null,
        initialSearchQuery: state.uiState?.treeSearchQuery || '',
        onCollapsedChange: (ids) => updateUiState({ collapsedTreeIds: ids }),
        onSearchChange: (query) => updateUiState({ treeSearchQuery: query }),
        onStartActivity: (activityName, categoryId) => {
          startTimer(activityName, categoryId ?? null, today(), nowTime());
        },
        onAddCategory: (parentId) => openCategoryCreateModal(parentId),
        onAddActivity: (categoryId) => openActivityCreateModal(categoryId),
        onEditCategory: (categoryId) => openCategoryEditModal(categoryId),
        onEditActivity: (payload) => openActivityEditModal(payload),
        onMoveCategory: handleMoveCategory,
        onMoveActivity: handleMoveActivity,
      });
    }

    const mapCanvas = root.querySelector('#activity-google-map');
    if (mapCanvas) {
      const globalCategoryFilter = getDashboardCategoryFilter();
      const globalActivityFilter = getDashboardActivityFilter();
      const effectiveMapCat = mapCategoryFilter !== 'all'
        ? mapCategoryFilter
        : (globalCategoryFilter !== 'all' ? globalCategoryFilter : 'all');
      const mapSourceEntries = globalActivityFilter !== 'all'
        ? filterEntriesByActivity(state.entries, globalActivityFilter)
        : state.entries;
      const mapModel = buildActivityMapModel({
        entries: mapSourceEntries,
        categories: state.categories,
        ...getMapPeriodProps(),
        categoryFilter: effectiveMapCat,
        pointTypeFilter: mapPointTypeFilter,
        pathMaxGapMins: mapPathMaxGapMins,
      });
      const activeSequence = resolveActiveStepSequence({
        groupedPaths: mapModel.groupedPaths,
        dailyLocationGroups: mapModel.dailyLocationGroups,
        timelineSteps: mapModel.timelineSteps,
        selectedPathId: mapSelectedPathId,
        selectedDayDate: mapSelectedDayDate,
        selectedOccurrenceId: mapStepOccurrenceId,
      });
      const selectedDayPeriod = mapSelectedDayPeriodId
        ? mapModel.dailyLocationGroups.periods.find(p => p.id === mapSelectedDayPeriodId) || null
        : null;
      const focusCoordinates = selectedDayPeriod?.anchorLocation
        ? {
            latitude: selectedDayPeriod.anchorLocation.latitude,
            longitude: selectedDayPeriod.anchorLocation.longitude,
            endLocation: selectedDayPeriod.endLocation || null,
          }
        : null;
      mountMapFn({
        container: mapCanvas,
        clusters: mapModel.clusters,
        routePath: mapModel.route.path,
        groupedPaths: mapModel.groupedPaths,
        groupPaths: mapGroupPaths,
        selectedPathId: mapSelectedPathId,
        showRoutePath: mapShowRoutePath,
        stepMode: mapStepMode,
        stepList: activeSequence.steps,
        activeStepIndex: mapStepIndex,
        stepCumulative: mapStepCumulative,
        stepColor: activeSequence.color,
        focusClusterId: mapFocusClusterId,
        focusCoordinates,
      });
    }
  }

  function selectCategory(selected, allowEmpty = false) {
    const wrap = node('div', 'field');
    wrap.appendChild(label('Catégorie'));
    const select = document.createElement('select');
    select.dataset.behaviorField = 'category';
    if (allowEmpty) {
      const emptyOpt = document.createElement('option');
      emptyOpt.value = '';
      emptyOpt.textContent = 'Sans catégorie';
      emptyOpt.selected = selected === null || selected === '';
      select.appendChild(emptyOpt);
    }
    for (const c of state.categories) {
      const o = document.createElement('option');
      o.value = c.id;
      o.textContent = formatCategoryPath(state.categories, c.id);
      o.selected = c.id === selected;
      select.appendChild(o);
    }
    wrap.appendChild(select);
    return { wrap, select };
  }

  function input(labelText, type, value, required, fieldRole = null) {
    const wrap = node('div', 'field');
    wrap.appendChild(label(labelText));
    const inp = document.createElement('input');
    inp.type = type;
    inp.value = value ?? '';
    inp.required = required;
    if (fieldRole) inp.dataset.behaviorField = fieldRole;
    wrap.appendChild(inp);
    return { wrap, input: inp };
  }

  function textareaInput(labelText, value, fieldRole = null, placeholder = '') {
    const wrap = node('div', 'field');
    wrap.appendChild(label(labelText));
    const ta = document.createElement('textarea');
    ta.rows = 3;
    ta.value = value ?? '';
    if (placeholder) ta.placeholder = placeholder;
    if (fieldRole) ta.dataset.behaviorField = fieldRole;
    wrap.appendChild(ta);
    return { wrap, textarea: ta };
  }



  function createCollapsibleCard({
    key,
    title,
    compactLabel = '',
    iconSvg = '',
    badgeText = '',
    badgeNode = null,
    className = '',
    behaviorTarget = null,
    forceOpen = false,
    onToggle = null,
  }) {
    const c = node('section', ['card', 'collapsible-card', className].filter(Boolean).join(' '));
    const isOpen = Boolean(forceOpen || (onToggle ? false : expandedPanels.has(key)));
    c.dataset.collapsed = isOpen ? 'false' : 'true';
    c.dataset.collapsibleKey = key;

    const details = document.createElement('details');
    details.className = 'collapsible-card-details';
    details._lastAppliedOpen = isOpen;
    details.open = isOpen;

    const summary = document.createElement('summary');
    summary.className = 'collapsible-card-summary';
    if (behaviorTarget) summary.dataset.behaviorTarget = behaviorTarget;
    summary.setAttribute('aria-label', title);
    summary.title = title;

    const titleSide = node('span', 'collapsible-card-summary-main');
    const chevron = node('span', 'collapsible-chevron', '▸');
    chevron.setAttribute('aria-hidden', 'true');
    titleSide.appendChild(chevron);
    if (iconSvg) {
      const iconEl = node('span', 'collapsible-card-icon');
      iconEl.setAttribute('aria-hidden', 'true');
      iconEl.innerHTML = iconSvg;
      titleSide.appendChild(iconEl);
    }
    const titleEl = node('h2', 'card-title collapsible-card-title', title);
    titleSide.appendChild(titleEl);
    if (compactLabel) {
      titleSide.appendChild(node('span', 'collapsible-card-compact-label', compactLabel));
    }
    summary.appendChild(titleSide);

    if (badgeNode) {
      summary.appendChild(badgeNode);
    } else if (badgeText) {
      summary.appendChild(node('span', 'collapsible-card-badge', badgeText));
    }

    const body = node('div', 'collapsible-card-body');
    const applyToggleState = (nextOpen) => {
      c.dataset.collapsed = nextOpen ? 'false' : 'true';
      if (typeof onToggle === 'function') {
        onToggle(nextOpen, key, c, details);
      } else {
        if (nextOpen) expandedPanels.add(key);
        else expandedPanels.delete(key);
        if (nextOpen) {
          syncSingleCardDeck(c.closest('.single-card-deck'), key);
        }
      }
    };

    summary.onclick = (e) => {
      e.preventDefault();
      const nextOpen = !details.open;
      isSyncingDeck = true;
      details._lastAppliedOpen = nextOpen;
      details.open = nextOpen;
      isSyncingDeck = false;
      applyToggleState(nextOpen);
    };

    details.ontoggle = () => {
      if (isSyncingDeck || !details.isConnected || details.open === details._lastAppliedOpen) {
        return;
      }
      details._lastAppliedOpen = details.open;
      applyToggleState(details.open);
    };

    details.append(summary, body);
    c.appendChild(details);
    return { card: c, body, summary, details };
  }

  function createCollapsibleSubpanel({
    key,
    summaryText,
    className = '',
    behaviorTarget = null,
    forceOpen = false,
  }) {
    const details = document.createElement('details');
    details.className = ['card-sub-details', className].filter(Boolean).join(' ');
    const isOpen = Boolean(forceOpen || expandedPanels.has(key));
    details.open = isOpen;
    details.dataset.collapsed = isOpen ? 'false' : 'true';
    details.dataset.collapsibleSubpanel = key;

    const summary = document.createElement('summary');
    summary.className = 'card-sub-details-summary';
    if (behaviorTarget) summary.dataset.behaviorTarget = behaviorTarget;
    const chevron = node('span', 'collapsible-chevron', '▸');
    chevron.setAttribute('aria-hidden', 'true');
    summary.append(chevron, node('span', 'card-sub-details-title', summaryText));

    const body = node('div', 'card-sub-details-body');
    details.ontoggle = () => {
      if (details.open) expandedPanels.add(key);
      else expandedPanels.delete(key);
      details.dataset.collapsed = details.open ? 'false' : 'true';
    };

    details.append(summary, body);
    return { details, body, summary };
  }

  function iconActionButton({
    svgMarkup,
    ariaLabel,
    title,
    kind = 'small secondary',
    behaviorTarget = null,
  }) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `btn ${kind} entry-icon-btn`.trim();
    if (behaviorTarget) b.dataset.behaviorTarget = behaviorTarget;
    if (ariaLabel) b.setAttribute('aria-label', ariaLabel);
    if (title) b.title = title;
    b.innerHTML = svgMarkup;
    return b;
  }

  function button(text, kind = '', behaviorTarget = null) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `btn ${kind}`.trim();
    b.textContent = text;
    if (behaviorTarget) b.dataset.behaviorTarget = behaviorTarget;
    return b;
  }

  function label(text) {
    return node('label', null, text);
  }

  function node(tag, className, text) {
    const n = document.createElement(tag);
    if (className) n.className = className;
    if (text !== undefined) n.textContent = String(text);
    return n;
  }

  function nowTime() {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function clock(s) {
    return `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  const handleOnlineSync = () => {
    const meta = getSyncMeta();
    if (meta.driveAutoSync && state.authUser && authClient.hasScope?.(DRIVE_APPDATA_SCOPE)) {
      handleDriveSync({ silent: true });
    }
  };
  const handleDesktopShortcut = (e) => {
    const pressedKey = String(e.key || '').toLowerCase();
    const shortcutTag = e.target?.tagName;
    const shortcutEditable = shortcutTag === 'INPUT'
      || shortcutTag === 'TEXTAREA'
      || shortcutTag === 'SELECT'
      || Boolean(e.target?.isContentEditable);

    if (focusMode && !shortcutEditable && !state.modal) {
      if (pressedKey === 'escape') {
        e.preventDefault();
        exitFocusMode();
        return;
      }
      if (pressedKey === ' ' || e.code === 'Space') {
        e.preventDefault();
        if (state.activeTimer) pauseActiveTimer();
        else if (state.pausedTimers?.length) resumePausedTimer(state.pausedTimers[0].id);
        return;
      }
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && pressedKey === 'k') {
      if (state.modal?.type === 'command-palette') {
        e.preventDefault();
        state.modal = null;
        commandPaletteQuery = '';
        commandPaletteActiveIndex = 0;
        rerender();
        return;
      }
      if (!state.modal) {
        e.preventDefault();
        openCommandPalette();
        return;
      }
    }

    const tag = e.target?.tagName;
    const isEditableTarget = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(e.target?.isContentEditable);

    if ((e.ctrlKey || e.metaKey) && !e.altKey && !isEditableTarget && !state.modal) {
      const key = String(e.key || '').toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        performUndo();
        return;
      }
      if ((key === 'y' && !e.shiftKey) || (key === 'z' && e.shiftKey)) {
        e.preventDefault();
        performRedo();
        return;
      }
    }

    if (deviceNavController.getProfile().deviceType !== 'desktop') return;
    const route = resolveRouteShortcutKey(e);
    if (!route) return;
    e.preventDefault();
    routeManager.navigate(route);
  };
  const refreshNativeCapabilitiesOnResume = () => {
    if (!quickTilesBridge.isNativeAndroid || destroyed) return;
    quickTilesBridge.getCapabilities().then((caps) => {
      if (destroyed || !caps) return;
      const changed =
        caps.notificationsEnabled !== quickTilesCapabilities.notificationsEnabled ||
        caps.notificationPermissionState !== quickTilesCapabilities.notificationPermissionState ||
        caps.isDeviceLocked !== quickTilesCapabilities.isDeviceLocked;
      quickTilesCapabilities = caps;
      if (changed) {
        if (caps.notificationsEnabled && state.activeTimer) {
          pushActiveTimerToNative(state.activeTimer, state.timerUpdatedAt || state.activeTimer.startTs || Date.now()).catch(() => {});
        }
        rerender();
      }
    }).catch(() => {});
  };
  const handleAppUsageInteraction = () => {
    if (destroyed) return;
    const cfg = normalizeAppUsageConfig(state.appUsageConfig, state.categories);
    if (!cfg.enabled) return;
    const nowTs = Date.now();
    const wasIdlePaused = Boolean(state.appUsageSession?.idlePaused);
    const wasConfirmed = Boolean(state.appUsageSession?.inputConfirmed);
    if (!wasIdlePaused && nowTs - lastAppUsageInteractionTs < 500) return;
    lastAppUsageInteractionTs = nowTs;
    state.appUsageSession = recordAppUsageInteraction(state.appUsageSession, nowTs, {
      idleTimeoutSecs: cfg.idleTimeoutSecs,
      minInputSecs: cfg.minInputSecs,
    });
    if (wasIdlePaused || (!wasConfirmed && state.appUsageSession?.inputConfirmed)) {
      syncAppUsageClockDom(nowTs);
    }
  };

  const handleAppUsageLeave = () => {
    if (destroyed) return;
    const cfg = normalizeAppUsageConfig(state.appUsageConfig, state.categories);
    if (!cfg.enabled || !state.appUsageSession) return;
    const nowTs = Date.now();
    if (appUsageLeaveInFlight) return;
    if (nowTs - lastAppUsageLeaveTs < 250 && (state.appUsageSession.activeMs || 0) === 0) {
      return;
    }
    lastAppUsageLeaveTs = nowTs;
    const tick = tickAppUsageSession(state.appUsageSession, {
      nowTs,
      isVisible: true,
      idleTimeoutSecs: cfg.idleTimeoutSecs,
      minInputSecs: cfg.minInputSecs,
    });
    state.appUsageSession = tick.session;

    if (cfg.autoRecordOnLeave) {
      const minMs = Math.max(1, cfg.minRecordMins) * 60_000;
      if ((state.appUsageSession.activeMs || 0) >= minMs) {
        appUsageLeaveInFlight = true;
        handleCommitAppUsageNow({ force: false, silent: true, nowTs, skipRerender: true })
          .catch((err) => reportBackgroundPersistenceError(err, 'app-usage'))
          .finally(() => {
            appUsageLeaveInFlight = false;
          });
        return;
      }
    }
    appUsageLeaveInFlight = true;
    persist()
      .catch((err) => reportBackgroundPersistenceError(err, 'app-usage'))
      .finally(() => {
        appUsageLeaveInFlight = false;
      });
  };

  const handleVisibilityReconcile = () => {
    if (focusMode) {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        acquireFocusWakeLock().catch(() => {});
      } else {
        releaseFocusWakeLock().catch(() => {});
      }
    }
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      if (state.appUsageConfig?.enabled && state.appUsageSession) {
        const nowTs = Date.now();
        state.appUsageSession = {
          ...state.appUsageSession,
          lastTickTs: nowTs,
          idlePaused: false,
          inputStreakStartTs: null,
          lastInputTs: null,
          inputConfirmed: false,
        };
        syncAppUsageClockDom(nowTs);
      }
      reconcileFromNative().catch((err) => errorManager.handleError(err, 'sync'));
      refreshNativeCapabilitiesOnResume();
      if (state.geoTrackingEnabled) refreshGeoPermissionStateAsync();
    } else if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      handleAppUsageLeave();
    }
  };
  const handleFocusReconcile = () => {
    reconcileFromNative().catch((err) => errorManager.handleError(err, 'sync'));
    refreshNativeCapabilitiesOnResume();
    if (state.geoTrackingEnabled) refreshGeoPermissionStateAsync();
  };

  const handleMapsQuotaExceeded = () => {
    if (destroyed || mapsQuotaExceeded) return;
    mapsQuotaExceeded = true;
    rerender();
  };

  if (typeof onPersistenceChange === 'function') {
    unsubscribePersistence = onPersistenceChange((status) => {
      if (destroyed) return;
      const hasErr = Boolean(status?.lastError);
      if (hasErr !== persistenceBannerState.hasError || status?.lastError !== persistenceBannerState.message) {
        persistenceBannerState = {
          hasError: hasErr,
          message: status?.lastError || null,
          retrying: false,
        };
        rerender();
      }
    });
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleOnlineSync);
    window.addEventListener('keydown', handleDesktopShortcut);
    window.addEventListener('keydown', handleAppUsageInteraction);
    window.addEventListener('pointerdown', handleAppUsageInteraction);
    window.addEventListener('input', handleAppUsageInteraction);
    window.addEventListener('scroll', handleAppUsageInteraction, { passive: true });
    window.addEventListener('wheel', handleAppUsageInteraction, { passive: true });
    window.addEventListener('mousemove', handleAppUsageInteraction, { passive: true });
    window.addEventListener('focus', handleFocusReconcile);
    window.addEventListener('pagehide', handleAppUsageLeave);
    window.addEventListener('beforeunload', handleAppUsageLeave);
    window.addEventListener('gmp-quota-exceeded', handleMapsQuotaExceeded);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityReconcile);
  }

  // Initialize native Quick Settings bridge & reconcile any background/lockscreen tile events
  Promise.resolve().then(async () => {
    refreshGeoPermissionStateAsync();
    const caps = await quickTilesBridge.getCapabilities();
    if (destroyed) return;
    quickTilesCapabilities = caps;
    await reconcileFromNative();
    await syncQuickTilesToNative();
    await pushActiveTimerToNative(state.activeTimer, state.timerUpdatedAt || state.activeTimer?.startTs || 0);

    const h1 = await quickTilesBridge.addListener('nativeTimerStateChanged', () => {
      reconcileFromNative().catch((err) => errorManager.handleError(err, 'sync'));
    });
    const h2 = await quickTilesBridge.addListener('openQuickTilesConfig', () => {
      openQuickTilesConfigSection();
    });
    if (destroyed) {
      h1?.remove?.();
      h2?.remove?.();
    } else {
      nativeListenerHandles.push(h1, h2);
      rerender();
    }
  }).catch((err) => {
    if (!destroyed) errorManager.handleError(err, 'mobile');
  });

  render();
  return {
    render,
    reconcileFromNative,
    destroy: () => {
      destroyed = true;
      focusMode = false;
      releaseFocusWakeLock().catch(() => {});
      unsubscribePersistence?.();
      unsubscribePersistence = null;
      stopMapStepPlayback();
      clearInterval(ticker);
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnlineSync);
        window.removeEventListener('keydown', handleDesktopShortcut);
        window.removeEventListener('keydown', handleAppUsageInteraction);
        window.removeEventListener('pointerdown', handleAppUsageInteraction);
        window.removeEventListener('input', handleAppUsageInteraction);
        window.removeEventListener('scroll', handleAppUsageInteraction);
        window.removeEventListener('wheel', handleAppUsageInteraction);
        window.removeEventListener('mousemove', handleAppUsageInteraction);
        window.removeEventListener('focus', handleFocusReconcile);
        window.removeEventListener('pagehide', handleAppUsageLeave);
        window.removeEventListener('beforeunload', handleAppUsageLeave);
        window.removeEventListener('gmp-quota-exceeded', handleMapsQuotaExceeded);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityReconcile);
      }
      nativeListenerHandles.forEach(handle => handle?.remove?.());
      nativeListenerHandles.length = 0;
      deviceNavController.destroy();
      viewportKeyboardController.destroy();
      tooltipController.destroy();
      pwaController.destroy();
      p2pManager.disconnect();
      routeManager.destroy();
      categoryManager.destroy();
      destroyActivityMap();
      destroyCharts();
    },
  };
}
