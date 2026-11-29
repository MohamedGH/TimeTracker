import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createUI } from '../src/ui.js';
import { createStateManager } from '../src/core/state-manager.js';
import {
  filterGeolocatedEntries,
  buildGeoTimelineSteps,
  buildGroupedActivityPaths,
} from '../src/core/geo/geo-location.js';
import {
  buildActivityMapModel,
  renderActivityMapCard,
  mountActivityMap,
  destroyActivityMap,
  resolveActiveStepSequence,
} from '../src/components/map/activity-map.js';
import { normalizeUiState, DEFAULT_UI_STATE } from '../src/core/ui-state.js';

const CATEGORIES = [
  { id: 'transport', label: 'Transport', color: '#8B93A1', parentId: null, builtin: true },
  { id: 'informatique', label: 'Informatique', color: '#3F7068', parentId: null, builtin: true },
  { id: 'autre', label: 'Autre', color: '#948C7E', parentId: null, builtin: true },
];

const flushAsync = () => new Promise(resolve => setTimeout(resolve, 10));

function createBaseState(overrides = {}) {
  return {
    entries: [],
    activities: [],
    categories: CATEGORIES.map(c => ({ ...c })),
    activityTemplates: [],
    activeTemplateRun: null,
    activeTimer: null,
    timerUpdatedAt: 0,
    quickTilesConfig: null,
    geoTrackingEnabled: false,
    authUser: null,
    tab: 'dashboard',
    period: '7',
    customStart: null,
    customEnd: null,
    editingEntryId: null,
    modal: null,
    error: null,
    notice: null,
    ...overrides,
  };
}

function mountUI(initialOverrides = {}, { mountMapFn = vi.fn().mockResolvedValue(null) } = {}) {
  const root = document.createElement('div');
  document.body.replaceChildren(root);
  const persist = vi.fn().mockResolvedValue(undefined);
  const stateManager = createStateManager({
    initialState: createBaseState(initialOverrides),
    persistFn: persist,
  });
  const state = stateManager.getState();
  const ui = createUI({
    root,
    state,
    stateManager,
    persist,
    mountMapFn,
    quickTilesBridgeFactory: () => ({
      isNativeAndroid: false,
      getCapabilities: vi.fn().mockResolvedValue({ supported: false, platform: 'web', maxSlots: 6 }),
      getPendingSyncSnapshot: vi.fn().mockResolvedValue({}),
      syncConfiguration: vi.fn().mockResolvedValue(undefined),
      syncActiveTimer: vi.fn().mockResolvedValue(undefined),
      acknowledgePendingEntries: vi.fn().mockResolvedValue(undefined),
      addListener: vi.fn().mockResolvedValue({ remove: () => {} }),
    }),
  });
  return { root, state, stateManager, persist, ui, mountMapFn };
}

describe('Geo-location customRange & buildGroupedActivityPaths', () => {
  it('filters geolocated entries with customRange dates', () => {
    const entries = [
      {
        id: 'e1',
        activity: 'Marche',
        categoryId: 'transport',
        date: '2026-11-10',
        start: '08:00',
        end: '08:30',
        mins: 30,
        startLocation: { latitude: 48.8566, longitude: 2.3522 },
      },
      {
        id: 'e2',
        activity: 'Travail',
        categoryId: 'informatique',
        date: '2026-11-20',
        start: '09:00',
        end: '12:00',
        mins: 180,
        startLocation: { latitude: 48.86, longitude: 2.34 },
      },
      {
        id: 'e3',
        activity: 'Course',
        categoryId: 'autre',
        date: '2026-11-28',
        start: '17:00',
        end: '17:45',
        mins: 45,
        startLocation: { latitude: 48.87, longitude: 2.33 },
      },
    ];

    const filtered = filterGeolocatedEntries(entries, 'custom', '2026-11-29', {
      customRange: { start: '2026-11-15', end: '2026-11-25' },
    });
    expect(filtered.map(e => e.id)).toEqual(['e2']);
  });

  it('chains successive geolocated activities within maxGapMins and groups identical sequences', () => {
    const entries = [
      // Day 1 morning: Marche (08:00-08:30) -> Bureau (08:40-12:00)
      {
        id: 'd1-walk',
        activity: 'Marche',
        categoryId: 'transport',
        date: '2026-11-24',
        start: '08:00',
        end: '08:30',
        mins: 30,
        startLocation: { latitude: 48.8500, longitude: 2.3500 },
        endLocation: { latitude: 48.8600, longitude: 2.3600 },
      },
      {
        id: 'd1-work',
        activity: 'Bureau',
        categoryId: 'informatique',
        date: '2026-11-24',
        start: '08:40',
        end: '12:00',
        mins: 200,
        startLocation: { latitude: 48.8605, longitude: 2.3605 },
        endLocation: { latitude: 48.8650, longitude: 2.3650 },
      },
      // Day 1 evening after a 5h30 gap (> 90m): Course (17:30-18:00)
      {
        id: 'd1-shop',
        activity: 'Course',
        categoryId: 'autre',
        date: '2026-11-24',
        start: '17:30',
        end: '18:00',
        mins: 30,
        startLocation: { latitude: 48.8700, longitude: 2.3300 },
        endLocation: { latitude: 48.8720, longitude: 2.3320 },
      },
      // Day 2 morning: same sequence Marche (08:15-08:45) -> Bureau (09:00-12:15)
      {
        id: 'd2-walk',
        activity: 'marche',
        categoryId: 'transport',
        date: '2026-11-25',
        start: '08:15',
        end: '08:45',
        mins: 30,
        startLocation: { latitude: 48.8500, longitude: 2.3500 },
        endLocation: { latitude: 48.8600, longitude: 2.3600 },
      },
      {
        id: 'd2-work',
        activity: 'Bureau',
        categoryId: 'informatique',
        date: '2026-11-25',
        start: '09:00',
        end: '12:15',
        mins: 195,
        startLocation: { latitude: 48.8605, longitude: 2.3605 },
        endLocation: { latitude: 48.8650, longitude: 2.3650 },
      },
    ];

    const grouped90 = buildGroupedActivityPaths(entries, CATEGORIES, { maxGapMins: 90 });
    expect(grouped90).toHaveLength(2);

    const commuteGroup = grouped90.find(g => g.stepsCount === 2);
    expect(commuteGroup).toBeTruthy();
    expect(commuteGroup.occurrencesCount).toBe(2);
    expect(commuteGroup.title).toContain('→');
    expect(commuteGroup.totalMins).toBe(455); // (30+200) + (30+195)
    expect(commuteGroup.avgMins).toBe(228);
    expect(commuteGroup.paths).toHaveLength(2);
    expect(commuteGroup.googleMapsUrl).toContain('https://www.google.com/maps/dir/?api=1&origin=');

    const shopGroup = grouped90.find(g => g.stepsCount === 1);
    expect(shopGroup).toBeTruthy();
    expect(shopGroup.occurrencesCount).toBe(1);

    // With same-day chaining (maxGapMins = 1440), Day 1 chains Marche -> Bureau -> Course
    const groupedSameDay = buildGroupedActivityPaths(entries, CATEGORIES, { maxGapMins: 1440 });
    const threeStepGroup = groupedSameDay.find(g => g.stepsCount === 3);
    expect(threeStepGroup).toBeTruthy();
    expect(threeStepGroup.stepLabels).toEqual(['Marche', 'Bureau', 'Course']);
  });
});

describe('Activity Map Period Filter & Grouped Paths UI + Google Maps Polylines', () => {
  beforeEach(() => {
    destroyActivityMap();
    delete window.__TIME_TRACKER_ENV__;
  });

  afterEach(() => {
    destroyActivityMap();
    delete window.__TIME_TRACKER_ENV__;
  });

  it('builds map model with per-map periodFilter and custom range, and renders grouped paths + multi-polyline Google Map', async () => {
    window.__TIME_TRACKER_ENV__ = { GOOGLE_MAPS_API_KEY: 'AIzaMockKey' };

    const entries = [
      {
        id: 'old-1',
        activity: 'Marche',
        categoryId: 'transport',
        date: '2026-10-05',
        start: '08:00',
        end: '08:25',
        mins: 25,
        startLocation: { latitude: 48.85, longitude: 2.35 },
        endLocation: { latitude: 48.86, longitude: 2.36 },
      },
      {
        id: 'old-2',
        activity: 'Bureau',
        categoryId: 'informatique',
        date: '2026-10-05',
        start: '08:35',
        end: '11:35',
        mins: 180,
        startLocation: { latitude: 48.861, longitude: 2.361 },
        endLocation: { latitude: 48.866, longitude: 2.366 },
      },
      {
        id: 'recent-1',
        activity: 'Course',
        categoryId: 'autre',
        date: '2026-11-28',
        start: '17:00',
        end: '17:30',
        mins: 30,
        startLocation: { latitude: 48.87, longitude: 2.33 },
        endLocation: { latitude: 48.875, longitude: 2.335 },
      },
    ];

    const customModel = buildActivityMapModel({
      entries,
      categories: CATEGORIES,
      period: 'today',
      periodFilter: 'custom',
      mapCustomRange: { start: '2026-10-01', end: '2026-10-10' },
      refDate: '2026-11-29',
    });
    expect(customModel.effectivePeriod).toBe('custom');
    expect(customModel.geolocatedEntries.map(e => e.id)).toEqual(['old-1', 'old-2']);
    expect(customModel.groupedPaths).toHaveLength(1);
    expect(customModel.groupedPaths[0].stepsCount).toBe(2);

    const polylineInstances = [];
    class FakeMap {
      constructor(container, options) {
        this.container = container;
        this.options = options;
        this.zoom = options.zoom;
        this.panTo = vi.fn();
        this.setZoom = vi.fn(z => { this.zoom = z; });
        this.getZoom = vi.fn(() => this.zoom);
        this.fitBounds = vi.fn();
      }
    }
    class FakeInfoWindow {
      constructor() {
        this.setHeaderContent = vi.fn();
        this.setContent = vi.fn();
        this.open = vi.fn();
        this.close = vi.fn();
      }
    }
    class FakePinElement {}
    class FakeAdvancedMarkerElement {
      constructor(options) {
        this.map = options.map;
        this.append = vi.fn();
        this.addListener = vi.fn();
      }
    }
    class FakePolyline {
      constructor(options) {
        this.options = options;
        this.setMap = vi.fn();
        polylineInstances.push(this);
      }
    }
    class FakeLatLngBounds {
      constructor() { this.points = []; }
      extend(pt) { this.points.push(pt); }
    }

    const { card, model } = renderActivityMapCard({
      entries,
      categories: CATEGORIES,
      period: '7',
      periodFilter: 'all',
      groupPaths: true,
      pathMaxGapMins: 90,
    });

    expect(card.querySelector('[data-behavior-target="map-period-filter"]')).toBeTruthy();
    expect(card.querySelector('[data-behavior-target="map-group-paths-toggle"]')).toBeTruthy();
    expect(card.querySelector('[data-behavior-target="map-path-gap-select"]')).toBeTruthy();
    expect(card.querySelectorAll('[data-behavior-target="map-grouped-path-select"]')).toHaveLength(2);

    const container = card.querySelector('[data-activity-map-canvas="true"]');
    const controller = await mountActivityMap({
      container,
      clusters: model.clusters,
      routePath: model.route.path,
      groupedPaths: model.groupedPaths,
      groupPaths: true,
      showRoutePath: true,
      loadLibrariesFn: async () => ({
        coreLib: { LatLngBounds: FakeLatLngBounds },
        mapsLib: { Map: FakeMap, InfoWindow: FakeInfoWindow, Polyline: FakePolyline },
        markerLib: { AdvancedMarkerElement: FakeAdvancedMarkerElement, PinElement: FakePinElement },
      }),
    });

    expect(controller).toBeTruthy();
    // 2 grouped paths -> 2 distinct colored polylines
    expect(polylineInstances).toHaveLength(2);
    expect(polylineInstances[0].options.strokeColor).not.toBe(polylineInstances[1].options.strokeColor);

    // Focusing a specific grouped path calls fitBounds on its coordinates
    controller.focusPath(model.groupedPaths[0].id);
    expect(controller).toBeTruthy();

    destroyActivityMap();
    expect(polylineInstances[0].setMap).toHaveBeenCalledWith(null);
    expect(polylineInstances[1].setMap).toHaveBeenCalledWith(null);
  });

  it('persists map period filter, custom dates, and path grouping settings in uiState via Dashboard card', async () => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const oldDate = '2026-09-10';
    const entries = [
      {
        id: 'old-walk',
        activity: 'Marche',
        categoryId: 'transport',
        date: oldDate,
        start: '08:00',
        end: '08:30',
        mins: 30,
        startLocation: { latitude: 48.85, longitude: 2.35 },
        endLocation: { latitude: 48.86, longitude: 2.36 },
      },
      {
        id: 'old-work',
        activity: 'Travail',
        categoryId: 'informatique',
        date: oldDate,
        start: '08:40',
        end: '11:40',
        mins: 180,
        startLocation: { latitude: 48.861, longitude: 2.361 },
        endLocation: { latitude: 48.866, longitude: 2.366 },
      },
      {
        id: 'today-work',
        activity: 'Travail',
        categoryId: 'informatique',
        date: todayIso,
        start: '09:00',
        end: '10:00',
        mins: 60,
        startLocation: { latitude: 48.87, longitude: 2.33 },
      },
    ];

    const { root, state, ui } = mountUI({
      tab: 'dashboard',
      period: 'today',
      entries,
    });

    // Global period is 'today', so initially map shows 1 place (today-work)
    const mapCard1 = root.querySelector('[data-activity-map-card="true"]');
    expect(mapCard1.dataset.period).toBe('today');
    expect(root.querySelectorAll('.activity-map-place-card')).toHaveLength(1);

    // Switch map period filter directly to 'all' — global period remains 'today'
    const periodSel = root.querySelector('[data-behavior-target="map-period-filter"]');
    periodSel.value = 'all';
    periodSel.dispatchEvent(new Event('change', { bubbles: true }));
    await flushAsync();

    expect(state.period).toBe('today');
    expect(state.uiState.mapPeriodFilter).toBe('all');
    expect(root.querySelector('[data-activity-map-card="true"]').dataset.period).toBe('all');
    expect(root.querySelectorAll('[data-behavior-target="map-grouped-path-select"]').length).toBeGreaterThanOrEqual(2);

    // Switch map period filter to 'custom' and verify custom date inputs render and filter
    const periodSel2 = root.querySelector('[data-behavior-target="map-period-filter"]');
    periodSel2.value = 'custom';
    periodSel2.dispatchEvent(new Event('change', { bubbles: true }));
    await flushAsync();

    const startInput = root.querySelector('[data-behavior-field="map-custom-start"]');
    const endInput = root.querySelector('[data-behavior-field="map-custom-end"]');
    expect(startInput).toBeTruthy();
    expect(endInput).toBeTruthy();

    startInput.value = '2026-09-01';
    startInput.dispatchEvent(new Event('change', { bubbles: true }));
    const endInput2 = root.querySelector('[data-behavior-field="map-custom-end"]');
    endInput2.value = '2026-09-15';
    endInput2.dispatchEvent(new Event('change', { bubbles: true }));
    await flushAsync();

    expect(state.uiState.mapCustomStart).toBe('2026-09-01');
    expect(state.uiState.mapCustomEnd).toBe('2026-09-15');
    // Only old-walk + old-work remain -> 1 grouped path "Marche → Travail"
    const pathButtons = root.querySelectorAll('[data-behavior-target="map-grouped-path-select"]');
    expect(pathButtons).toHaveLength(1);
    expect(pathButtons[0].textContent).toContain('Marche → Travail');

    // Click to select the grouped path
    pathButtons[0].click();
    await flushAsync();
    expect(root.querySelector('.activity-map-path-card.is-selected')).toBeTruthy();

    // Change max gap & toggle grouping off
    const gapSel = root.querySelector('[data-behavior-target="map-path-gap-select"]');
    gapSel.value = '30';
    gapSel.dispatchEvent(new Event('change', { bubbles: true }));
    await flushAsync();
    expect(state.uiState.mapPathMaxGapMins).toBe(30);

    const groupToggle = root.querySelector('[data-behavior-target="map-group-paths-toggle"]');
    groupToggle.click();
    await flushAsync();
    expect(state.uiState.mapGroupPaths).toBe(false);
    expect(root.querySelector('[data-map-grouped-paths="true"]')).toBeNull();

    // Verify ui-state normalization defaults & overrides
    expect(normalizeUiState({}).mapPeriodFilter).toBe(DEFAULT_UI_STATE.mapPeriodFilter);
    expect(normalizeUiState({ mapPeriodFilter: 'invalid', mapPathMaxGapMins: 999 })).toMatchObject({
      mapPeriodFilter: 'global',
      mapPathMaxGapMins: 90,
    });

    ui.destroy();
  });
});

describe('Step-by-step activity chaining on the Map', () => {
  beforeEach(() => {
    destroyActivityMap();
    delete window.__TIME_TRACKER_ENV__;
  });

  afterEach(() => {
    destroyActivityMap();
    delete window.__TIME_TRACKER_ENV__;
    vi.useRealTimers();
  });

  it('builds chronological timelineSteps and resolves grouped path vs timeline sequences cleanly', () => {
    const entries = [
      {
        id: 's2',
        activity: 'Bureau',
        categoryId: 'informatique',
        date: '2026-11-28',
        start: '09:00',
        end: '12:00',
        mins: 180,
        startLocation: { latitude: 48.86, longitude: 2.36 },
        endLocation: { latitude: 48.865, longitude: 2.365 },
      },
      {
        id: 's1',
        activity: 'Marche',
        categoryId: 'transport',
        date: '2026-11-28',
        start: '08:00',
        end: '08:30',
        mins: 30,
        startLocation: { latitude: 48.85, longitude: 2.35 },
        endLocation: { latitude: 48.86, longitude: 2.36 },
      },
    ];

    const steps = buildGeoTimelineSteps(entries, CATEGORIES);
    expect(steps).toHaveLength(2);
    expect(steps[0].stepNumber).toBe(1);
    expect(steps[0].activity).toBe('Marche');
    expect(steps[0].pathThroughStep).toHaveLength(2);
    expect(steps[1].stepNumber).toBe(2);
    expect(steps[1].activity).toBe('Bureau');
    // Cumulative path chains step 1 -> step 2 (deduplicating matching transition point)
    expect(steps[1].pathThroughStep).toHaveLength(3);
    expect(steps[1].stepSegmentPath).toHaveLength(2);

    const grouped = buildGroupedActivityPaths(entries, CATEGORIES, { maxGapMins: 90 });
    expect(grouped).toHaveLength(1);
    const seqGrouped = resolveActiveStepSequence({
      groupedPaths: grouped,
      timelineSteps: steps,
      selectedPathId: grouped[0].id,
    });
    expect(seqGrouped.source).toBe('groupedPath');
    expect(seqGrouped.steps.map(s => s.activity)).toEqual(['Marche', 'Bureau']);

    const seqTimeline = resolveActiveStepSequence({
      groupedPaths: grouped,
      timelineSteps: steps,
      selectedPathId: null,
    });
    expect(seqTimeline.source).toBe('timeline');
    expect(seqTimeline.steps).toHaveLength(2);
  });

  it('mounts numbered step pins and cumulative vs single-step polylines on Google Maps in stepMode', async () => {
    window.__TIME_TRACKER_ENV__ = { GOOGLE_MAPS_API_KEY: 'AIzaMockKey' };

    const pinInstances = [];
    const polylineInstances = [];
    const infoWindowInstances = [];

    class FakeMap {
      constructor(container, options) {
        this.options = options;
        this.zoom = options.zoom;
        this.panTo = vi.fn();
        this.setZoom = vi.fn(z => { this.zoom = z; });
        this.getZoom = vi.fn(() => this.zoom);
        this.fitBounds = vi.fn();
      }
    }
    class FakeInfoWindow {
      constructor() {
        this.setHeaderContent = vi.fn();
        this.setContent = vi.fn();
        this.open = vi.fn();
        this.close = vi.fn();
        infoWindowInstances.push(this);
      }
    }
    class FakePinElement {
      constructor(options) {
        this.options = options;
        pinInstances.push(this);
      }
    }
    class FakeAdvancedMarkerElement {
      constructor(options) {
        this.map = options.map;
        this.append = vi.fn();
        this.replaceChildren = vi.fn();
        this.addListener = vi.fn();
      }
    }
    class FakePolyline {
      constructor(options) {
        this.options = options;
        this.setMap = vi.fn();
        polylineInstances.push(this);
      }
    }
    class FakeLatLngBounds {
      constructor() { this.points = []; }
      extend(pt) { this.points.push(pt); }
    }

    const entries = [
      {
        id: 'step-1',
        activity: 'Marche',
        categoryId: 'transport',
        date: '2026-11-28',
        start: '08:00',
        end: '08:30',
        mins: 30,
        startLocation: { latitude: 48.85, longitude: 2.35 },
        endLocation: { latitude: 48.86, longitude: 2.36 },
      },
      {
        id: 'step-2',
        activity: 'Bureau',
        categoryId: 'informatique',
        date: '2026-11-28',
        start: '08:40',
        end: '12:00',
        mins: 200,
        startLocation: { latitude: 48.86, longitude: 2.36 },
        endLocation: { latitude: 48.87, longitude: 2.37 },
      },
    ];

    const { card, model } = renderActivityMapCard({
      entries,
      categories: CATEGORIES,
      periodFilter: 'all',
      stepMode: true,
      stepIndex: 0,
      stepCumulative: true,
    });
    expect(card.querySelector('[data-map-stepper="true"]')).toBeTruthy();

    const container = card.querySelector('[data-activity-map-canvas="true"]');
    const controller = await mountActivityMap({
      container,
      clusters: model.clusters,
      stepMode: true,
      stepList: model.timelineSteps,
      activeStepIndex: 0,
      stepCumulative: true,
      loadLibrariesFn: async () => ({
        coreLib: { LatLngBounds: FakeLatLngBounds },
        mapsLib: { Map: FakeMap, InfoWindow: FakeInfoWindow, Polyline: FakePolyline },
        markerLib: { AdvancedMarkerElement: FakeAdvancedMarkerElement, PinElement: FakePinElement },
      }),
    });

    expect(controller).toBeTruthy();
    // Initial numbered pins (1 & 2) + applyStepVisuals update
    const glyphs = pinInstances.map(p => p.options.glyphText);
    expect(glyphs).toContain('1');
    expect(glyphs).toContain('2');
    expect(infoWindowInstances[0].open).toHaveBeenCalled();

    // Advance to step 2 cumulatively -> active chained polyline covers all 3 points
    controller.focusStep(1, { cumulative: true });
    const latestActiveLine = polylineInstances[polylineInstances.length - 1];
    expect(latestActiveLine.options.path).toHaveLength(3);

    // Switch to non-cumulative -> active polyline covers only step 2's 2 points
    controller.focusStep(1, { cumulative: false });
    const singleStepLine = polylineInstances[polylineInstances.length - 1];
    expect(singleStepLine.options.path).toHaveLength(2);

    destroyActivityMap();
  });

  it('supports stepping through timeline or grouped path occurrences interactively in Dashboard UI', async () => {
    const entries = [
      // Day 1: Marche -> Bureau
      {
        id: 'd1-1',
        activity: 'Marche',
        categoryId: 'transport',
        date: '2026-11-26',
        start: '08:00',
        end: '08:30',
        mins: 30,
        startLocation: { latitude: 48.85, longitude: 2.35 },
        endLocation: { latitude: 48.86, longitude: 2.36 },
      },
      {
        id: 'd1-2',
        activity: 'Bureau',
        categoryId: 'informatique',
        date: '2026-11-26',
        start: '08:40',
        end: '12:00',
        mins: 200,
        startLocation: { latitude: 48.861, longitude: 2.361 },
        endLocation: { latitude: 48.866, longitude: 2.366 },
      },
      // Day 2: Marche -> Bureau
      {
        id: 'd2-1',
        activity: 'Marche',
        categoryId: 'transport',
        date: '2026-11-27',
        start: '08:15',
        end: '08:45',
        mins: 30,
        startLocation: { latitude: 48.85, longitude: 2.35 },
        endLocation: { latitude: 48.86, longitude: 2.36 },
      },
      {
        id: 'd2-2',
        activity: 'Bureau',
        categoryId: 'informatique',
        date: '2026-11-27',
        start: '09:00',
        end: '12:15',
        mins: 195,
        startLocation: { latitude: 48.861, longitude: 2.361 },
        endLocation: { latitude: 48.866, longitude: 2.366 },
      },
    ];

    window.__TIME_TRACKER_ENV__ = { GOOGLE_MAPS_API_KEY: 'AIzaMockKey' };
    const mountMapFn = vi.fn().mockResolvedValue(null);
    const { root, ui } = mountUI({
      tab: 'dashboard',
      period: 'all',
      entries,
    }, { mountMapFn });

    // Toggle step-by-step mode on full timeline (4 steps)
    const stepToggle = root.querySelector('[data-behavior-target="map-step-mode-toggle"]');
    expect(stepToggle).toBeTruthy();
    stepToggle.click();
    await flushAsync();

    expect(root.querySelector('[data-map-stepper="true"]')).toBeTruthy();
    expect(root.querySelector('.activity-map-stepper-current').textContent).toContain('Étape 1 / 4 · Marche');
    expect(mountMapFn.mock.calls.at(-1)[0]).toMatchObject({
      stepMode: true,
      activeStepIndex: 0,
      stepCumulative: true,
    });

    // Click Suivant
    root.querySelector('[data-behavior-target="map-step-next"]').click();
    await flushAsync();
    expect(root.querySelector('.activity-map-stepper-current').textContent).toContain('Étape 2 / 4 · Bureau');

    // Jump via step chip #3 (index 2)
    root.querySelectorAll('[data-behavior-target="map-step-chip"]')[2].click();
    await flushAsync();
    expect(root.querySelector('.activity-map-stepper-current').textContent).toContain('Étape 3 / 4 · Marche');

    // Toggle cumulative vs single step
    root.querySelector('[data-behavior-target="map-step-cumulative-toggle"]').click();
    await flushAsync();
    expect(root.querySelector('[data-behavior-target="map-step-cumulative-toggle"]').textContent).toBe('Étape seule');

    // Click "Suivre ▶" on the grouped path ("Marche → Bureau", 2 occurrences)
    root.querySelector('[data-behavior-target="map-grouped-path-play"]').click();
    await flushAsync();
    expect(root.querySelector('.activity-map-stepper-title').textContent).toContain('Parcours : Marche → Bureau');
    expect(root.querySelector('.activity-map-stepper-current').textContent).toContain('Étape 1 / 2 · Marche');

    // Occurrence selector is visible because there are 2 days
    const occSelect = root.querySelector('[data-behavior-target="map-step-occurrence-select"]');
    expect(occSelect).toBeTruthy();
    expect(occSelect.options).toHaveLength(2);
    occSelect.selectedIndex = 1;
    occSelect.value = occSelect.options[1].value;
    occSelect.dispatchEvent(new Event('change', { bubbles: true }));
    await flushAsync();
    expect(root.querySelector('.activity-map-stepper-meta').textContent).toContain('2026-11-26');

    ui.destroy();
    delete window.__TIME_TRACKER_ENV__;
  });
});

