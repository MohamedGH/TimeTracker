/**
 * UI State — Pure functional helpers for normalizing, updating, and persisting
 * session-level UI state (active route, filters, period, collapsed tree nodes).
 */

import { DEFAULT_ROUTE, VALID_ROUTES } from './route-manager.js';
import {
  createDefaultDashboardConfig,
  normalizeDashboardConfig,
} from './dashboard-config.js';

export const VALID_PERIODS = Object.freeze(['today', '7', '30', 'month', 'all', 'custom']);
export const VALID_MAP_PERIOD_FILTERS = Object.freeze(['global', 'today', '7', '30', 'month', 'all', 'custom']);
export const VALID_MAP_PATH_GAPS = Object.freeze([30, 90, 180, 1440]);
export const VALID_ENTRY_MODES = Object.freeze(['timer', 'manual']);
export const VALID_MAP_POINT_TYPES = Object.freeze(['all', 'start', 'end']);
export const VALID_SYNC_TABS = Object.freeze(['drive', 'p2p']);
export const VALID_CATEGORY_FILTERS = Object.freeze(['all', 'roots', 'children']);
export const VALID_EXPORT_FORMATS = Object.freeze(['json', 'csv']);
export const VALID_EXPORT_DESTINATIONS = Object.freeze(['picker', 'directory', 'download', 'share', 'clipboard']);

export const DEFAULT_UI_STATE = Object.freeze({
  tab: DEFAULT_ROUTE,
  period: '7',
  customStart: null,
  customEnd: null,
  shortcutCategoryFilter: 'all',
  entryFormMode: 'timer',
  manualAutoChainLastEnd: false,
  todaySummaryCollapsed: true,
  mapCategoryFilter: 'all',
  mapPeriodFilter: 'global',
  mapCustomStart: null,
  mapCustomEnd: null,
  mapPointTypeFilter: 'all',
  mapShowRoutePath: true,
  mapGroupPaths: true,
  mapGroupByDayLocation: true,
  mapPathMaxGapMins: 90,
  syncPanelTab: 'drive',
  collapsedTreeIds: null,
  treeSearchQuery: '',
  collapsedCategoryIds: null,
  categorySearchQuery: '',
  categoryFilter: 'all',
  categoryColorFilter: null,
  dashboardCategoryFilter: 'all',
  dashboardActivityFilter: 'all',
  dashboardTagFilter: 'all',
  dashboardTagPhaseFilter: 'all',
  dashboardMilestoneFilter: 'all',
  dashboardMilestonePhaseFilter: 'all',
  dashboardTimeFilter: 'all',
  dashboardTimeToleranceMins: 30,
  timerCompareMode: 'auto',
  timerCompareAggregation: 'avg',
  timerComparePeriod: '30',
  timerCompareMatchTimeWindow: true,
  timerCompareToleranceMins: 60,
  fullscreenStartEndMessages: false,
  entriesExpandMilestones: false,
  entriesCoalesceSimilar: false,
  entriesCoalesceMaxGapMins: 15,
  todayExpandMilestones: false,
  todayCoalesceSimilar: false,
  todayCoalesceMaxGapMins: 15,
  timerDelaySecs: 0,
  entryDistanceThresholdMeters: 50,
  dashboardConfig: createDefaultDashboardConfig(),
  exportFormat: 'json',
  exportDestination: null,
});

/**
 * Normalizes text for accent-insensitive, case-insensitive search matching.
 * Pure function: string -> string
 */
export function normalizeSearchText(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Normalizes an optional array of collapsed node IDs (`null` means "not yet customized; use default collapsed").
 * Pure function: (unknown, Set<string>?) -> string[] | null
 */
function normalizeCollapsedIds(rawIds, excludeIds = []) {
  if (rawIds === null || rawIds === undefined) return null;
  if (!Array.isArray(rawIds)) return null;
  const excluded = new Set(excludeIds);
  const unique = [];
  const seen = new Set();
  for (const id of rawIds) {
    if (typeof id !== 'string' || !id || excluded.has(id) || seen.has(id)) continue;
    seen.add(id);
    unique.push(id);
  }
  return unique;
}

/**
 * Normalizes persisted or partial UI state into a safe canonical object.
 * Pure function: (raw) -> UIState
 */
export function normalizeUiState(raw = null) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};

  const tab = VALID_ROUTES.includes(src.tab) ? src.tab : DEFAULT_UI_STATE.tab;
  const period = VALID_PERIODS.includes(src.period) ? src.period : DEFAULT_UI_STATE.period;
  const customStart = typeof src.customStart === 'string' && src.customStart ? src.customStart : null;
  const customEnd = typeof src.customEnd === 'string' && src.customEnd ? src.customEnd : null;
  const shortcutCategoryFilter = typeof src.shortcutCategoryFilter === 'string' && src.shortcutCategoryFilter
    ? src.shortcutCategoryFilter
    : DEFAULT_UI_STATE.shortcutCategoryFilter;
  const entryFormMode = VALID_ENTRY_MODES.includes(src.entryFormMode)
    ? src.entryFormMode
    : DEFAULT_UI_STATE.entryFormMode;
  const manualAutoChainLastEnd = typeof src.manualAutoChainLastEnd === 'boolean'
    ? src.manualAutoChainLastEnd
    : DEFAULT_UI_STATE.manualAutoChainLastEnd;
  const todaySummaryCollapsed = typeof src.todaySummaryCollapsed === 'boolean'
    ? src.todaySummaryCollapsed
    : DEFAULT_UI_STATE.todaySummaryCollapsed;
  const mapCategoryFilter = typeof src.mapCategoryFilter === 'string' && src.mapCategoryFilter
    ? src.mapCategoryFilter
    : DEFAULT_UI_STATE.mapCategoryFilter;
  const mapPeriodFilter = VALID_MAP_PERIOD_FILTERS.includes(src.mapPeriodFilter)
    ? src.mapPeriodFilter
    : DEFAULT_UI_STATE.mapPeriodFilter;
  const mapCustomStart = typeof src.mapCustomStart === 'string' && src.mapCustomStart ? src.mapCustomStart : null;
  const mapCustomEnd = typeof src.mapCustomEnd === 'string' && src.mapCustomEnd ? src.mapCustomEnd : null;
  const mapPointTypeFilter = VALID_MAP_POINT_TYPES.includes(src.mapPointTypeFilter)
    ? src.mapPointTypeFilter
    : DEFAULT_UI_STATE.mapPointTypeFilter;
  const mapShowRoutePath = typeof src.mapShowRoutePath === 'boolean'
    ? src.mapShowRoutePath
    : DEFAULT_UI_STATE.mapShowRoutePath;
  const mapGroupPaths = typeof src.mapGroupPaths === 'boolean'
    ? src.mapGroupPaths
    : DEFAULT_UI_STATE.mapGroupPaths;
  const mapGroupByDayLocation = typeof src.mapGroupByDayLocation === 'boolean'
    ? src.mapGroupByDayLocation
    : DEFAULT_UI_STATE.mapGroupByDayLocation;
  const rawGap = Number(src.mapPathMaxGapMins);
  const mapPathMaxGapMins = VALID_MAP_PATH_GAPS.includes(rawGap)
    ? rawGap
    : DEFAULT_UI_STATE.mapPathMaxGapMins;
  const syncPanelTab = VALID_SYNC_TABS.includes(src.syncPanelTab)
    ? src.syncPanelTab
    : DEFAULT_UI_STATE.syncPanelTab;

  const collapsedTreeIds = normalizeCollapsedIds(src.collapsedTreeIds, ['__root__']);
  const treeSearchQuery = typeof src.treeSearchQuery === 'string' ? src.treeSearchQuery : '';
  const collapsedCategoryIds = normalizeCollapsedIds(src.collapsedCategoryIds);
  const categorySearchQuery = typeof src.categorySearchQuery === 'string' ? src.categorySearchQuery : '';
  const categoryFilter = VALID_CATEGORY_FILTERS.includes(src.categoryFilter)
    ? src.categoryFilter
    : DEFAULT_UI_STATE.categoryFilter;
  const categoryColorFilter = typeof src.categoryColorFilter === 'string' && src.categoryColorFilter
    ? src.categoryColorFilter
    : null;
  const dashboardCategoryFilter = typeof src.dashboardCategoryFilter === 'string' && src.dashboardCategoryFilter
    ? src.dashboardCategoryFilter
    : DEFAULT_UI_STATE.dashboardCategoryFilter;
  const dashboardActivityFilter = typeof src.dashboardActivityFilter === 'string' && src.dashboardActivityFilter.trim()
    ? src.dashboardActivityFilter.trim()
    : DEFAULT_UI_STATE.dashboardActivityFilter;
  const dashboardTagFilter = typeof src.dashboardTagFilter === 'string' && src.dashboardTagFilter.trim()
    ? src.dashboardTagFilter.trim()
    : DEFAULT_UI_STATE.dashboardTagFilter;
  const rawTagPhase = typeof src.dashboardTagPhaseFilter === 'string' ? src.dashboardTagPhaseFilter.trim().toLowerCase() : 'all';
  const dashboardTagPhaseFilter = ['all', 'avant', 'pendant', 'apres'].includes(rawTagPhase)
    ? rawTagPhase
    : DEFAULT_UI_STATE.dashboardTagPhaseFilter;
  const dashboardMilestoneFilter = typeof src.dashboardMilestoneFilter === 'string' && src.dashboardMilestoneFilter.trim()
    ? src.dashboardMilestoneFilter.trim()
    : DEFAULT_UI_STATE.dashboardMilestoneFilter;
  const rawMilestonePhase = typeof src.dashboardMilestonePhaseFilter === 'string'
    ? src.dashboardMilestonePhaseFilter.trim().toLowerCase()
    : 'all';
  const dashboardMilestonePhaseFilter = ['all', 'avant', 'pendant', 'apres'].includes(rawMilestonePhase)
    ? rawMilestonePhase
    : DEFAULT_UI_STATE.dashboardMilestonePhaseFilter;
  const dashboardTimeFilter = typeof src.dashboardTimeFilter === 'string' && src.dashboardTimeFilter.trim()
    ? src.dashboardTimeFilter.trim()
    : DEFAULT_UI_STATE.dashboardTimeFilter;
  const rawTol = Number(src.dashboardTimeToleranceMins);
  const dashboardTimeToleranceMins = Number.isFinite(rawTol) && src.dashboardTimeToleranceMins !== null && src.dashboardTimeToleranceMins !== ''
    ? Math.max(0, Math.min(360, Math.round(rawTol)))
    : DEFAULT_UI_STATE.dashboardTimeToleranceMins;
  const rawCompareMode = typeof src.timerCompareMode === 'string' ? src.timerCompareMode.trim() : 'auto';
  const timerCompareMode = ['auto', 'yesterday', 'periodAvg', 'reference'].includes(rawCompareMode)
    ? rawCompareMode
    : DEFAULT_UI_STATE.timerCompareMode;
  const rawCompareAgg = typeof src.timerCompareAggregation === 'string' ? src.timerCompareAggregation.trim() : 'avg';
  const timerCompareAggregation = ['avg', 'median', 'last'].includes(rawCompareAgg)
    ? rawCompareAgg
    : DEFAULT_UI_STATE.timerCompareAggregation;
  const rawComparePeriod = typeof src.timerComparePeriod === 'string' ? src.timerComparePeriod.trim() : '30';
  const timerComparePeriod = ['7', '14', '30', '90', 'all'].includes(rawComparePeriod)
    ? rawComparePeriod
    : DEFAULT_UI_STATE.timerComparePeriod;
  const timerCompareMatchTimeWindow = typeof src.timerCompareMatchTimeWindow === 'boolean'
    ? src.timerCompareMatchTimeWindow
    : DEFAULT_UI_STATE.timerCompareMatchTimeWindow;
  const rawCompareTol = Number(src.timerCompareToleranceMins);
  const timerCompareToleranceMins = Number.isFinite(rawCompareTol) && src.timerCompareToleranceMins !== null && src.timerCompareToleranceMins !== ''
    ? Math.max(0, Math.min(360, Math.round(rawCompareTol)))
    : DEFAULT_UI_STATE.timerCompareToleranceMins;
  const fullscreenStartEndMessages = typeof src.fullscreenStartEndMessages === 'boolean'
    ? src.fullscreenStartEndMessages
    : DEFAULT_UI_STATE.fullscreenStartEndMessages;
  const entriesExpandMilestones = typeof src.entriesExpandMilestones === 'boolean'
    ? src.entriesExpandMilestones
    : DEFAULT_UI_STATE.entriesExpandMilestones;
  const entriesCoalesceSimilar = typeof src.entriesCoalesceSimilar === 'boolean'
    ? src.entriesCoalesceSimilar
    : DEFAULT_UI_STATE.entriesCoalesceSimilar;
  const rawEntriesGap = Number(src.entriesCoalesceMaxGapMins);
  const entriesCoalesceMaxGapMins = Number.isFinite(rawEntriesGap) && src.entriesCoalesceMaxGapMins !== null && src.entriesCoalesceMaxGapMins !== ''
    ? Math.max(0, Math.min(180, Math.round(rawEntriesGap)))
    : DEFAULT_UI_STATE.entriesCoalesceMaxGapMins;
  const todayExpandMilestones = typeof src.todayExpandMilestones === 'boolean'
    ? src.todayExpandMilestones
    : DEFAULT_UI_STATE.todayExpandMilestones;
  const todayCoalesceSimilar = typeof src.todayCoalesceSimilar === 'boolean'
    ? src.todayCoalesceSimilar
    : DEFAULT_UI_STATE.todayCoalesceSimilar;
  const rawTodayGap = Number(src.todayCoalesceMaxGapMins);
  const todayCoalesceMaxGapMins = Number.isFinite(rawTodayGap) && src.todayCoalesceMaxGapMins !== null && src.todayCoalesceMaxGapMins !== ''
    ? Math.max(0, Math.min(180, Math.round(rawTodayGap)))
    : DEFAULT_UI_STATE.todayCoalesceMaxGapMins;
  const rawDelay = Number(src.timerDelaySecs);
  const timerDelaySecs = Number.isFinite(rawDelay)
    ? Math.max(0, Math.min(43200, Math.round(rawDelay)))
    : DEFAULT_UI_STATE.timerDelaySecs;
  const rawDistThresh = Number(src.entryDistanceThresholdMeters);
  const entryDistanceThresholdMeters = Number.isFinite(rawDistThresh) && src.entryDistanceThresholdMeters !== null && src.entryDistanceThresholdMeters !== ''
    ? Math.max(0, Math.round(rawDistThresh))
    : DEFAULT_UI_STATE.entryDistanceThresholdMeters;
  const dashboardConfig = normalizeDashboardConfig(src.dashboardConfig);
  const exportFormat = VALID_EXPORT_FORMATS.includes(src.exportFormat)
    ? src.exportFormat
    : DEFAULT_UI_STATE.exportFormat;
  const exportDestination = VALID_EXPORT_DESTINATIONS.includes(src.exportDestination)
    ? src.exportDestination
    : DEFAULT_UI_STATE.exportDestination;

  return {
    tab,
    period,
    customStart,
    customEnd,
    shortcutCategoryFilter,
    entryFormMode,
    manualAutoChainLastEnd,
    todaySummaryCollapsed,
    mapCategoryFilter,
    mapPeriodFilter,
    mapCustomStart,
    mapCustomEnd,
    mapPointTypeFilter,
    mapShowRoutePath,
    mapGroupPaths,
    mapGroupByDayLocation,
    mapPathMaxGapMins,
    syncPanelTab,
    collapsedTreeIds,
    treeSearchQuery,
    collapsedCategoryIds,
    categorySearchQuery,
    categoryFilter,
    categoryColorFilter,
    dashboardCategoryFilter,
    dashboardActivityFilter,
    dashboardTagFilter,
    dashboardTagPhaseFilter,
    dashboardMilestoneFilter,
    dashboardMilestonePhaseFilter,
    dashboardTimeFilter,
    dashboardTimeToleranceMins,
    timerCompareMode,
    timerCompareAggregation,
    timerComparePeriod,
    timerCompareMatchTimeWindow,
    timerCompareToleranceMins,
    fullscreenStartEndMessages,
    entriesExpandMilestones,
    entriesCoalesceSimilar,
    entriesCoalesceMaxGapMins,
    todayExpandMilestones,
    todayCoalesceSimilar,
    todayCoalesceMaxGapMins,
    timerDelaySecs,
    entryDistanceThresholdMeters,
    dashboardConfig,
    exportFormat,
    exportDestination,
  };
}

/**
 * Merges a UI state patch cleanly with an existing UI state object.
 * Pure function: (prev, patch) -> UIState
 */
export function mergeUiState(prev = null, patch = null) {
  const base = normalizeUiState(prev);
  if (!patch || typeof patch !== 'object') return base;
  return normalizeUiState({ ...base, ...patch });
}
