/**
 * Activity Map Component — Interactive Google Map displaying geolocated TimeTracker
 * start/stop positions filtered by period, category, and point type (`start` / `end`),
 * with spatial clustering, chronological route lines, reusable InfoWindow popups,
 * and standard Google Maps URL fallbacks when API key is missing or invalid.
 */

import {
  filterGeolocatedEntries,
  clusterOrGroupLocations,
  buildGeoRoutePath,
  buildGroupedActivityPaths,
  computeGeoStats,
} from '../../core/geo/geo-location.js';
import {
  GOOGLE_MAPS_USAGE_ATTRIBUTION_ID,
  getGoogleMapsApiKey,
  getGoogleMapsMapId,
  loadGoogleMapsLibraries,
} from '../../core/geo/maps-loader.js';
import { filterEntriesByPeriod } from '../../core/statistics.js';
import { getContrastYIQ } from '../../core/category-palette.js';

let activeMapController = null;

const PERIOD_LABELS = {
  today: 'Aujourd’hui',
  '7': '7 jours',
  '30': '30 jours',
  month: 'Ce mois',
  all: 'Tout',
  custom: 'Personnalisée',
};

const MAP_PERIOD_OPTIONS = [
  { id: 'global', label: 'Période globale' },
  { id: 'today', label: 'Aujourd’hui' },
  { id: '7', label: '7 derniers jours' },
  { id: '30', label: '30 derniers jours' },
  { id: 'month', label: 'Ce mois' },
  { id: 'all', label: 'Tout l’historique' },
  { id: 'custom', label: 'Personnalisée…' },
];

const PATH_GAP_OPTIONS = [
  { value: 30, label: '30 min max' },
  { value: 90, label: '1 h 30 max' },
  { value: 180, label: '3 h max' },
  { value: 1440, label: 'Même journée' },
];

const POINT_TYPE_LABELS = {
  all: 'Toutes positions',
  start: 'Démarrages',
  end: 'Arrêts',
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function buildInfoWindowNodes(cluster) {
  const header = el('div', 'map-infowindow-header');
  const dot = el('span', 'map-infowindow-dot');
  dot.style.backgroundColor = cluster.color;
  const title = el('strong', 'map-infowindow-title', cluster.primaryActivity);
  const roleBadge = el('span', `map-infowindow-role is-${cluster.markerRole}`, cluster.roleLabel);
  header.append(dot, title, roleBadge);

  const body = el('div', 'map-infowindow-body');
  const summary = el(
    'div',
    'map-infowindow-summary',
    `${cluster.primaryCategoryLabel} · ${cluster.formattedTotal} (${cluster.sessionCount} session${cluster.sessionCount > 1 ? 's' : ''})`
  );
  body.appendChild(summary);

  const actList = el('ul', 'map-infowindow-activities');
  for (const act of cluster.activitiesBreakdown.slice(0, 5)) {
    const li = el('li', 'map-infowindow-activity-item');
    const nameSpan = el('span', null, `${act.name} (${act.count}×)`);
    const durSpan = el('strong', null, act.formattedTotal);
    li.append(nameSpan, durSpan);
    actList.appendChild(li);
  }
  body.appendChild(actList);

  const recentLabel = el('div', 'map-infowindow-recent-title', 'Détails des sessions');
  body.appendChild(recentLabel);

  const recentList = el('ul', 'map-infowindow-sessions');
  for (const pt of cluster.points.slice(0, 5)) {
    const li = el('li', 'map-infowindow-session-item');
    const accLabel = Number.isFinite(pt.accuracy) ? ` · ±${pt.accuracy} m` : '';
    li.textContent = `[${pt.kindLabel}] ${pt.date} · ${pt.start}–${pt.end} · ${pt.activity} (${pt.formattedDuration}${accLabel})`;
    recentList.appendChild(li);
  }
  body.appendChild(recentList);

  const footer = el('div', 'map-infowindow-footer');
  footer.appendChild(el('span', 'map-infowindow-coords', `GPS : ${cluster.coordinatesLabel}`));
  if (cluster.googleMapsUrl) {
    const extLink = document.createElement('a');
    extLink.href = cluster.googleMapsUrl;
    extLink.target = '_blank';
    extLink.rel = 'noopener noreferrer';
    extLink.className = 'map-infowindow-ext-link';
    extLink.textContent = 'Ouvrir dans Google Maps ↗';
    footer.appendChild(extLink);
  }
  body.appendChild(footer);

  return { header, body };
}

function formatDistanceLabel(meters) {
  if (!Number.isFinite(meters) || meters <= 0) return '';
  if (meters < 1000) return `${meters} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatPeriodDisplayLabel(effectivePeriod, effectiveCustomRange) {
  if (effectivePeriod === 'custom') {
    const start = effectiveCustomRange?.start || '';
    const end = effectiveCustomRange?.end || '';
    if (start && end) return `${start} → ${end}`;
    if (start) return `Depuis ${start}`;
    if (end) return `Jusqu’au ${end}`;
    return PERIOD_LABELS.custom;
  }
  return PERIOD_LABELS[effectivePeriod] || String(effectivePeriod);
}

function resolvePinStyle(cluster) {
  if (cluster.markerRole === 'end') {
    return {
      background: '#232821',
      borderColor: cluster.color,
      glyphText: cluster.glyphText,
      glyphColor: '#F5F0E4',
      scale: cluster.pointCount > 1 ? 1.15 : 1,
    };
  }
  if (cluster.markerRole === 'both') {
    return {
      background: cluster.color,
      borderColor: '#B3833C',
      glyphText: cluster.glyphText,
      glyphColor: getContrastYIQ(cluster.color),
      scale: 1.18,
    };
  }
  return {
    background: cluster.color,
    borderColor: '#1E241E',
    glyphText: cluster.glyphText,
    glyphColor: getContrastYIQ(cluster.color),
    scale: cluster.pointCount > 1 ? 1.15 : 1,
  };
}

/**
 * Destroys any currently mounted Google Map instance, markers, polylines, and InfoWindow.
 */
export function destroyActivityMap() {
  if (!activeMapController) return;
  try {
    activeMapController.destroy();
  } catch {
    // ignore cleanup failures
  }
  activeMapController = null;
}

/**
 * Computes the complete view-model for the map card cleanly in pure JS.
 * Pure function.
 */
export function buildActivityMapModel({
  entries = [],
  categories = [],
  period = '7',
  periodFilter = 'global',
  customRange = null,
  mapCustomRange = null,
  categoryFilter = 'all',
  pointTypeFilter = 'all',
  pathMaxGapMins = 90,
  refDate,
} = {}) {
  const effectivePeriod = periodFilter && periodFilter !== 'global' ? periodFilter : period;
  const effectiveCustomRange = effectivePeriod === 'custom'
    ? (periodFilter === 'custom' ? mapCustomRange : customRange)
    : null;

  const periodEntries = filterEntriesByPeriod(entries, effectivePeriod, refDate, effectiveCustomRange);
  const geolocatedEntries = filterGeolocatedEntries(entries, effectivePeriod, refDate, {
    categoryId: categoryFilter,
    categories,
    pointType: pointTypeFilter,
    customRange: effectiveCustomRange,
  });
  const clusters = clusterOrGroupLocations(geolocatedEntries, categories, {
    pointType: pointTypeFilter,
  });
  const route = buildGeoRoutePath(geolocatedEntries);
  const groupedPaths = buildGroupedActivityPaths(geolocatedEntries, categories, {
    maxGapMins: pathMaxGapMins,
  });
  const stats = computeGeoStats({
    allEntries: entries,
    periodEntries,
    geolocatedPeriodEntries: geolocatedEntries,
    clusters,
  });

  return {
    period: effectivePeriod,
    effectivePeriod,
    periodFilter,
    effectiveCustomRange,
    periodLabel: formatPeriodDisplayLabel(effectivePeriod, effectiveCustomRange),
    categoryFilter,
    pointTypeFilter,
    periodEntries,
    geolocatedEntries,
    clusters,
    route,
    groupedPaths,
    stats,
  };
}

/**
 * Renders the Dashboard Activity Map Card DOM node (and exposes data needed for mounting).
 */
export function renderActivityMapCard({
  entries = [],
  categories = [],
  period = '7',
  periodFilter = 'global',
  customRange = null,
  mapCustomRange = null,
  categoryFilter = 'all',
  pointTypeFilter = 'all',
  showRoutePath = true,
  groupPaths = true,
  pathMaxGapMins = 90,
  selectedPathId = null,
  geoTrackingEnabled = false,
  mapsQuotaExceeded = false,
  focusClusterId = null,
  onToggleGeoTracking = () => {},
  onChangePeriodFilter = () => {},
  onChangeMapCustomRange = () => {},
  onChangeCategoryFilter = () => {},
  onChangePointTypeFilter = () => {},
  onToggleRoutePath = () => {},
  onToggleGroupPaths = () => {},
  onChangePathMaxGapMins = () => {},
  onSelectGroupedPath = () => {},
  onSelectPeriodAll = () => {},
} = {}) {
  const model = buildActivityMapModel({
    entries,
    categories,
    period,
    periodFilter,
    customRange,
    mapCustomRange,
    categoryFilter,
    pointTypeFilter,
    pathMaxGapMins,
  });

  const apiKey = getGoogleMapsApiKey();
  const canRenderInteractiveMap = Boolean(apiKey && !mapsQuotaExceeded);
  const card = el('section', 'card activity-map-card');
  card.dataset.activityMapCard = 'true';
  card.dataset.period = String(model.effectivePeriod);
  card.dataset.mapPeriodFilter = String(periodFilter);

  // Header
  const head = el('div', 'activity-map-header');
  const titleGroup = el('div', 'activity-map-title-group');
  titleGroup.append(
    el('h2', 'card-title', 'Carte des activités'),
    el(
      'span',
      'activity-map-subtitle',
      `${model.periodLabel} · ${model.stats.placesCount} lieu${model.stats.placesCount > 1 ? 'x' : ''} · ${model.stats.geolocatedPeriodEntriesCount} session${model.stats.geolocatedPeriodEntriesCount > 1 ? 's' : ''} (${model.stats.startPointsCount} départ${model.stats.startPointsCount > 1 ? 's' : ''}, ${model.stats.endPointsCount} arrêt${model.stats.endPointsCount > 1 ? 's' : ''})`
    )
  );

  const geoSwitchBtn = document.createElement('button');
  geoSwitchBtn.type = 'button';
  geoSwitchBtn.className = `btn small geo-consent-pill-btn ${geoTrackingEnabled ? 'is-enabled' : ''}`.trim();
  geoSwitchBtn.dataset.behaviorTarget = 'map-geo-toggle';
  geoSwitchBtn.setAttribute('aria-pressed', String(Boolean(geoTrackingEnabled)));
  geoSwitchBtn.textContent = geoTrackingEnabled
    ? '📍 Position auto : Active'
    : '📍 Position auto : Inactive';
  geoSwitchBtn.title = 'Enregistrer automatiquement la position de mes activités';
  geoSwitchBtn.onclick = () => onToggleGeoTracking(!geoTrackingEnabled);

  head.append(titleGroup, geoSwitchBtn);
  card.appendChild(head);

  // Controls row: period filter + category filter + custom date range + point type + paths grouping
  const controls = el('div', 'activity-map-controls');

  const filtersGrid = el('div', 'activity-map-filters-grid');

  // Map-level period selector
  const periodWrap = el('div', 'activity-map-filter-wrap');
  const periodLabelEl = el('label', 'activity-map-filter-label', 'Période');
  periodLabelEl.htmlFor = 'activity-map-period-filter';
  const periodSelect = document.createElement('select');
  periodSelect.id = 'activity-map-period-filter';
  periodSelect.className = 'activity-map-select';
  periodSelect.dataset.behaviorTarget = 'map-period-filter';

  for (const optDef of MAP_PERIOD_OPTIONS) {
    const opt = document.createElement('option');
    opt.value = optDef.id;
    opt.textContent = optDef.id === 'global'
      ? `Période globale (${PERIOD_LABELS[period] || period})`
      : optDef.label;
    opt.selected = periodFilter === optDef.id;
    periodSelect.appendChild(opt);
  }
  periodSelect.onchange = () => onChangePeriodFilter(periodSelect.value);
  periodWrap.append(periodLabelEl, periodSelect);
  filtersGrid.appendChild(periodWrap);

  // Category filter
  const catWrap = el('div', 'activity-map-filter-wrap');
  const catLabel = el('label', 'activity-map-filter-label', 'Catégorie');
  catLabel.htmlFor = 'activity-map-category-filter';
  const catSelect = document.createElement('select');
  catSelect.id = 'activity-map-category-filter';
  catSelect.className = 'activity-map-select';
  catSelect.dataset.behaviorTarget = 'map-category-filter';

  const allOpt = document.createElement('option');
  allOpt.value = 'all';
  allOpt.textContent = 'Toutes les catégories';
  allOpt.selected = categoryFilter === 'all';
  catSelect.appendChild(allOpt);

  for (const cat of categories) {
    const opt = document.createElement('option');
    opt.value = cat.id;
    opt.textContent = cat.label;
    opt.selected = categoryFilter === cat.id;
    catSelect.appendChild(opt);
  }

  const uncatOpt = document.createElement('option');
  uncatOpt.value = '__uncategorized__';
  uncatOpt.textContent = 'Sans catégorie';
  uncatOpt.selected = categoryFilter === '__uncategorized__';
  catSelect.appendChild(uncatOpt);

  catSelect.onchange = () => onChangeCategoryFilter(catSelect.value);
  catWrap.append(catLabel, catSelect);
  filtersGrid.appendChild(catWrap);

  controls.appendChild(filtersGrid);

  // Custom date range inputs when map period is 'custom'
  if (periodFilter === 'custom') {
    const customRow = el('div', 'activity-map-custom-range');
    const startWrap = el('label', 'activity-map-custom-field');
    startWrap.appendChild(el('span', 'activity-map-filter-label', 'Du'));
    const startInput = document.createElement('input');
    startInput.type = 'date';
    startInput.className = 'activity-map-date-input';
    startInput.dataset.behaviorField = 'map-custom-start';
    startInput.value = mapCustomRange?.start || '';
    startWrap.appendChild(startInput);

    const endWrap = el('label', 'activity-map-custom-field');
    endWrap.appendChild(el('span', 'activity-map-filter-label', 'Au'));
    const endInput = document.createElement('input');
    endInput.type = 'date';
    endInput.className = 'activity-map-date-input';
    endInput.dataset.behaviorField = 'map-custom-end';
    endInput.value = mapCustomRange?.end || '';
    endWrap.appendChild(endInput);

    const handleDateChange = () => {
      onChangeMapCustomRange({
        start: startInput.value || null,
        end: endInput.value || null,
      });
    };
    startInput.onchange = handleDateChange;
    endInput.onchange = handleDateChange;

    customRow.append(startWrap, endWrap);
    controls.appendChild(customRow);
  }

  const toggleGroup = el('div', 'activity-map-toggle-group');

  // Point role filter chips
  const roleFilterGroup = el('div', 'activity-map-role-filters');
  roleFilterGroup.setAttribute('role', 'group');
  roleFilterGroup.setAttribute('aria-label', 'Filtrer par type de position');
  for (const key of ['all', 'start', 'end']) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `btn small ${pointTypeFilter === key ? 'active' : 'secondary'}`.trim();
    btn.dataset.behaviorTarget = `map-point-filter-${key}`;
    btn.textContent = POINT_TYPE_LABELS[key];
    btn.onclick = () => onChangePointTypeFilter(key);
    roleFilterGroup.appendChild(btn);
  }
  toggleGroup.appendChild(roleFilterGroup);

  const hasAnyDrawableRoute = model.route.stopsCount >= 2 || model.groupedPaths.some(gp => gp.hasDrawablePath);
  if (hasAnyDrawableRoute) {
    const routeBtn = document.createElement('button');
    routeBtn.type = 'button';
    routeBtn.className = `btn small ${showRoutePath ? 'primary' : 'secondary'}`.trim();
    routeBtn.dataset.behaviorTarget = 'map-route-toggle';
    routeBtn.setAttribute('aria-pressed', String(Boolean(showRoutePath)));
    const dist = formatDistanceLabel(model.route.totalDistanceMeters);
    routeBtn.textContent = showRoutePath
      ? `Trajet affiché${dist ? ` (${dist})` : ''}`
      : 'Afficher le trajet';
    routeBtn.onclick = () => onToggleRoutePath(!showRoutePath);
    toggleGroup.appendChild(routeBtn);
  }

  // Group successive paths toggle & max gap selector
  const groupPathsBtn = document.createElement('button');
  groupPathsBtn.type = 'button';
  groupPathsBtn.className = `btn small ${groupPaths ? 'primary' : 'secondary'}`.trim();
  groupPathsBtn.dataset.behaviorTarget = 'map-group-paths-toggle';
  groupPathsBtn.setAttribute('aria-pressed', String(Boolean(groupPaths)));
  groupPathsBtn.textContent = model.groupedPaths.length > 0
    ? `Chemins regroupés (${model.groupedPaths.length})`
    : 'Chemins regroupés';
  groupPathsBtn.title = 'Enchaîner les activités successives et regrouper les chemins identiques';
  groupPathsBtn.onclick = () => onToggleGroupPaths(!groupPaths);
  toggleGroup.appendChild(groupPathsBtn);

  if (groupPaths) {
    const gapSelect = document.createElement('select');
    gapSelect.className = 'activity-map-select activity-map-gap-select';
    gapSelect.dataset.behaviorTarget = 'map-path-gap-select';
    gapSelect.setAttribute('aria-label', 'Intervalle maximal entre activités successives');
    for (const gapOpt of PATH_GAP_OPTIONS) {
      const opt = document.createElement('option');
      opt.value = String(gapOpt.value);
      opt.textContent = gapOpt.label;
      opt.selected = Number(pathMaxGapMins) === gapOpt.value;
      gapSelect.appendChild(opt);
    }
    gapSelect.onchange = () => onChangePathMaxGapMins(Number(gapSelect.value) || 90);
    toggleGroup.appendChild(gapSelect);
  }

  if (model.clusters.length > 0 && canRenderInteractiveMap) {
    const recenterBtn = document.createElement('button');
    recenterBtn.type = 'button';
    recenterBtn.className = 'btn small secondary';
    recenterBtn.dataset.behaviorTarget = 'map-recenter';
    recenterBtn.textContent = 'Recentrer';
    recenterBtn.onclick = () => activeMapController?.fitAllBounds?.();
    toggleGroup.appendChild(recenterBtn);
  }

  controls.appendChild(toggleGroup);
  card.appendChild(controls);

  // Legend when geolocated points exist
  if (model.clusters.length > 0) {
    const legend = el('div', 'activity-map-legend');
    legend.append(
      el('span', 'activity-map-legend-item is-start', '▶ Position de démarrage'),
      el('span', 'activity-map-legend-item is-end', '■ Position d’arrêt'),
      el('span', 'activity-map-legend-item is-both', '● Lieux regroupés')
    );
    card.appendChild(legend);
  }

  // Empty state or Google Map Canvas
  if (!model.clusters.length) {
    const emptyBox = el('div', 'activity-map-empty');
    emptyBox.dataset.activityMapEmpty = 'true';
    const hasHistoryElsewhere = model.stats.totalAllGeolocatedCount > 0 && model.effectivePeriod !== 'all';
    const msg = hasHistoryElsewhere
      ? `Aucune session géolocalisée sur la période « ${model.periodLabel} » (${model.stats.totalAllGeolocatedCount} sur l’historique complet).`
      : 'Aucune activité géolocalisée pour cette période. Activez « Enregistrer automatiquement la position de mes activités » pour situer vos sessions.';
    emptyBox.appendChild(el('p', 'muted', msg));

    const emptyActions = el('div', 'activity-map-empty-actions');
    if (!geoTrackingEnabled) {
      const enableBtn = document.createElement('button');
      enableBtn.type = 'button';
      enableBtn.className = 'btn small primary';
      enableBtn.dataset.behaviorTarget = 'map-enable-geo-cta';
      enableBtn.textContent = '📍 Activer l’enregistrement de position';
      enableBtn.onclick = () => onToggleGeoTracking(true);
      emptyActions.appendChild(enableBtn);
    }
    if (hasHistoryElsewhere) {
      const allPeriodBtn = document.createElement('button');
      allPeriodBtn.type = 'button';
      allPeriodBtn.className = 'btn small secondary';
      allPeriodBtn.dataset.behaviorTarget = 'map-show-all-period';
      allPeriodBtn.textContent = 'Afficher toute la période (Tout)';
      allPeriodBtn.onclick = () => onSelectPeriodAll();
      emptyActions.appendChild(allPeriodBtn);
    }
    if (emptyActions.childElementCount > 0) {
      emptyBox.appendChild(emptyActions);
    }
    card.appendChild(emptyBox);
  } else {
    if (!canRenderInteractiveMap) {
      let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
      for (const cl of model.clusters) {
        if (Number.isFinite(cl.latitude) && Number.isFinite(cl.longitude)) {
          minLat = Math.min(minLat, cl.latitude);
          maxLat = Math.max(maxLat, cl.latitude);
          minLng = Math.min(minLng, cl.longitude);
          maxLng = Math.max(maxLng, cl.longitude);
        }
      }
      if (minLat > maxLat) {
        minLat = 48.8; maxLat = 48.9; minLng = 2.3; maxLng = 2.4;
      } else {
        const dLat = Math.max(0.01, (maxLat - minLat) * 0.2);
        const dLng = Math.max(0.01, (maxLng - minLng) * 0.2);
        minLat -= dLat; maxLat += dLat; minLng -= dLng; maxLng += dLng;
      }
      const bboxStr = `${minLng},${minLat},${maxLng},${maxLat}`;
      const osmEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bboxStr)}&layer=mapnik`;

      const mapStage = el('div', 'activity-map-stage');
      if (!apiKey) {
        mapStage.dataset.activityMapMissingKey = 'true';
      }
      const iframe = document.createElement('iframe');
      iframe.className = 'activity-map-fallback-iframe';
      iframe.title = 'Carte OpenStreetMap des activités';
      iframe.src = osmEmbedUrl;
      iframe.style.cssText = 'width:100%;height:340px;border:0;border-radius:var(--radius-sm);';
      mapStage.appendChild(iframe);
      card.appendChild(mapStage);
    } else {
      const mapStage = el('div', 'activity-map-stage');
      const mapCanvas = el('div', 'activity-map-canvas');
      mapCanvas.id = 'activity-google-map';
      mapCanvas.dataset.activityMapCanvas = 'true';
      mapCanvas.setAttribute('role', 'region');
      mapCanvas.setAttribute('aria-label', 'Carte interactive Google Maps des activités');
      mapStage.appendChild(mapCanvas);

      const statusLine = el('div', 'activity-map-status', 'Chargement de Google Maps…');
      statusLine.dataset.activityMapStatus = 'true';
      mapStage.appendChild(statusLine);
      card.appendChild(mapStage);
    }

    // Grouped successive activity paths section
    if (groupPaths && model.groupedPaths.length > 0) {
      const pathsSection = el('div', 'activity-map-paths-section');
      pathsSection.dataset.mapGroupedPaths = 'true';
      const pathsHeading = el(
        'h3',
        'chart-title activity-map-places-title',
        `Chemins regroupés — activités successives (${model.groupedPaths.length})`
      );
      pathsSection.appendChild(pathsHeading);

      const pathsList = el('div', 'activity-map-paths-list');
      for (const gp of model.groupedPaths) {
        const isSelected = selectedPathId === gp.id;
        const pathCard = el('div', `activity-map-path-card ${isSelected ? 'is-selected' : ''}`.trim());
        pathCard.dataset.groupedPathId = gp.id;

        const selectBtn = document.createElement('button');
        selectBtn.type = 'button';
        selectBtn.className = 'activity-map-path-select-btn';
        selectBtn.dataset.behaviorTarget = 'map-grouped-path-select';
        selectBtn.setAttribute('aria-pressed', String(isSelected));

        const left = el('div', 'activity-map-place-left');
        const swatch = el('span', 'activity-map-path-swatch');
        swatch.style.backgroundColor = gp.color;
        const textWrap = el('div', 'activity-map-place-text');

        const titleRow = el('div', 'activity-map-path-title-row');
        titleRow.appendChild(el('strong', 'activity-map-place-name', gp.title));
        if (gp.occurrencesCount > 1) {
          titleRow.appendChild(el('span', 'activity-map-path-badge', `${gp.occurrencesCount}×`));
        }

        const avgDist = formatDistanceLabel(gp.avgDistanceMeters);
        const metaParts = [
          `${gp.stepsCount} étape${gp.stepsCount > 1 ? 's' : ''}`,
          avgDist ? `~${avgDist}${gp.occurrencesCount > 1 ? ' moy.' : ''}` : null,
          `${gp.latestDate} (${gp.latestRange})`,
        ].filter(Boolean);
        const sub = el('span', 'activity-map-place-meta', metaParts.join(' · '));
        textWrap.append(titleRow, sub);
        left.append(swatch, textWrap);

        const right = el('div', 'activity-map-place-right');
        right.appendChild(el('strong', 'activity-map-place-duration', gp.formattedAvg));
        if (gp.occurrencesCount > 1) {
          right.appendChild(el('span', 'activity-map-place-date', `Total ${gp.formattedTotal}`));
        }

        selectBtn.append(left, right);
        selectBtn.onclick = () => {
          const nextSelected = isSelected ? null : gp.id;
          activeMapController?.focusPath?.(nextSelected);
          onSelectGroupedPath(nextSelected);
        };
        pathCard.appendChild(selectBtn);

        if (gp.googleMapsUrl) {
          const extLink = document.createElement('a');
          extLink.href = gp.googleMapsUrl;
          extLink.target = '_blank';
          extLink.rel = 'noopener noreferrer';
          extLink.className = 'activity-map-external-link';
          extLink.dataset.behaviorTarget = 'map-grouped-path-external-link';
          extLink.textContent = 'Trajet Maps ↗';
          extLink.title = `Ouvrir l’itinéraire « ${gp.title} » dans Google Maps`;
          pathCard.appendChild(extLink);
        }

        pathsList.appendChild(pathCard);
      }
      pathsSection.appendChild(pathsList);
      card.appendChild(pathsSection);
    }

    // Interactive places summary list (always available, includes standard Google Maps external link)
    const placesHeading = el(
      'h3',
      'chart-title activity-map-places-title',
      `Lieux enregistrés (${model.clusters.length})`
    );
    card.appendChild(placesHeading);

    const placesList = el('div', 'activity-map-places-list');
    for (const cluster of model.clusters) {
      const itemWrap = el('div', `activity-map-place-card ${focusClusterId === cluster.id ? 'is-focused' : ''}`.trim());
      itemWrap.dataset.geoClusterId = cluster.id;

      const focusBtn = document.createElement('button');
      focusBtn.type = 'button';
      focusBtn.className = 'activity-map-place-focus-btn';
      focusBtn.dataset.behaviorTarget = 'map-place-focus';

      const left = el('div', 'activity-map-place-left');
      const dot = el('span', 'activity-map-place-dot');
      dot.style.backgroundColor = cluster.color;
      const textWrap = el('div', 'activity-map-place-text');
      const primary = el('strong', 'activity-map-place-name', `${cluster.primaryActivity} · ${cluster.roleLabel}`);
      const sub = el(
        'span',
        'activity-map-place-meta',
        `${cluster.primaryCategoryLabel} · ${cluster.sessionCount} session${cluster.sessionCount > 1 ? 's' : ''} · ${cluster.coordinatesLabel}`
      );
      textWrap.append(primary, sub);
      left.append(dot, textWrap);

      const right = el('div', 'activity-map-place-right');
      right.append(
        el('strong', 'activity-map-place-duration', cluster.formattedTotal),
        el('span', 'activity-map-place-date', cluster.latestDate)
      );

      focusBtn.append(left, right);
      focusBtn.onclick = () => {
        activeMapController?.focusCluster?.(cluster.id);
        placesList.querySelectorAll('.activity-map-place-card').forEach(node => {
          node.classList.toggle('is-focused', node.dataset.geoClusterId === cluster.id);
        });
      };
      itemWrap.appendChild(focusBtn);

      if (cluster.googleMapsUrl) {
        const extLink = document.createElement('a');
        extLink.href = cluster.googleMapsUrl;
        extLink.target = '_blank';
        extLink.rel = 'noopener noreferrer';
        extLink.className = 'activity-map-external-link';
        extLink.dataset.behaviorTarget = 'map-external-link';
        extLink.textContent = 'Google Maps ↗';
        extLink.title = `Ouvrir ${cluster.coordinatesLabel} dans Google Maps`;
        itemWrap.appendChild(extLink);
      }

      placesList.appendChild(itemWrap);
    }
    card.appendChild(placesList);
  }

  // Terms & privacy disclosure footer
  const footerNote = el(
    'p',
    'activity-map-privacy-note',
    'Vos coordonnées GPS restent locales sur cet appareil (option révocable et effaçable à tout moment, aucun envoi vers Google Analytics). Cartographie via Google Maps.'
  );
  card.appendChild(footerNote);

  return { card, model, apiKey };
}

/**
 * Mounts Google Maps onto `[data-activity-map-canvas]` using modern Maps JS libraries
 * (`AdvancedMarkerElement`, `PinElement`, `InfoWindow`, `Polyline`).
 */
export async function mountActivityMap({
  container,
  clusters = [],
  routePath = [],
  groupedPaths = [],
  groupPaths = false,
  selectedPathId = null,
  showRoutePath = true,
  focusClusterId = null,
  apiKey = getGoogleMapsApiKey(),
  mapId = getGoogleMapsMapId(),
  loadLibrariesFn = loadGoogleMapsLibraries,
} = {}) {
  destroyActivityMap();
  if (!container || !clusters.length || !apiKey) return null;

  const statusNode = container.parentElement?.querySelector('[data-activity-map-status]');
  let unmounted = false;
  const markerEntries = new Map();
  let map = null;
  let infoWindow = null;
  let polylines = [];
  let boundsInstance = null;
  let LatLngBoundsCtorRef = null;

  const controller = {
    focusCluster(clusterId) {
      const target = markerEntries.get(clusterId);
      if (!target || !map) return;
      map.panTo({ lat: target.cluster.latitude, lng: target.cluster.longitude });
      if ((map.getZoom() ?? 0) < 15) {
        map.setZoom(15);
      }
      if (infoWindow) {
        const { header, body } = buildInfoWindowNodes(target.cluster);
        infoWindow.setHeaderContent?.(header);
        infoWindow.setContent(body);
        infoWindow.open({ map, anchor: target.marker, shouldFocus: false });
      }
    },
    focusPath(pathId) {
      if (!map) return;
      if (!pathId) {
        controller.fitAllBounds();
        return;
      }
      const targetGroup = groupedPaths.find(gp => gp.id === pathId);
      if (!targetGroup || !targetGroup.paths?.length) return;
      const coords = targetGroup.paths.flat();
      if (coords.length === 1) {
        map.panTo(coords[0]);
        map.setZoom(15);
        return;
      }
      if (typeof LatLngBoundsCtorRef === 'function') {
        const pathBounds = new LatLngBoundsCtorRef();
        for (const pt of coords) {
          pathBounds.extend?.(pt);
        }
        map.fitBounds(pathBounds, 48);
      }
    },
    fitAllBounds() {
      if (!map) return;
      if (clusters.length === 1) {
        map.panTo({ lat: clusters[0].latitude, lng: clusters[0].longitude });
        map.setZoom(15);
        return;
      }
      if (boundsInstance) {
        map.fitBounds(boundsInstance, 48);
      }
    },
    destroy() {
      unmounted = true;
      try {
        infoWindow?.close?.();
      } catch {
        // ignore
      }
      for (const { marker } of markerEntries.values()) {
        marker.map = null;
      }
      markerEntries.clear();
      for (const line of polylines) {
        line.setMap(null);
      }
      polylines = [];
      map = null;
      infoWindow = null;
      LatLngBoundsCtorRef = null;
    },
  };

  activeMapController = controller;

  try {
    const { coreLib, mapsLib, markerLib } = await loadLibrariesFn({ apiKey, language: 'fr', region: 'FR' });
    if (unmounted) return null;

    const { Map: GoogleMap, InfoWindow, Polyline } = mapsLib;
    const { AdvancedMarkerElement, PinElement } = markerLib;
    LatLngBoundsCtorRef = coreLib?.LatLngBounds || mapsLib?.LatLngBounds || window.google?.maps?.LatLngBounds;

    const initialCenter = { lat: clusters[0].latitude, lng: clusters[0].longitude };

    map = new GoogleMap(container, {
      center: initialCenter,
      zoom: clusters.length === 1 ? 15 : 12,
      mapId: mapId || 'DEMO_MAP_ID',
      gestureHandling: 'cooperative',
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true,
      internalUsageAttributionIds: [GOOGLE_MAPS_USAGE_ATTRIBUTION_ID],
    });

    infoWindow = new InfoWindow({
      maxWidth: 330,
      ariaLabel: 'Détails des activités à cet emplacement',
    });

    if (typeof LatLngBoundsCtorRef === 'function') {
      boundsInstance = new LatLngBoundsCtorRef();
    }

    for (const cluster of clusters) {
      const position = { lat: cluster.latitude, lng: cluster.longitude };
      boundsInstance?.extend?.(position);

      const pin = new PinElement(resolvePinStyle(cluster));

      const marker = new AdvancedMarkerElement({
        map,
        position,
        title: `${cluster.roleLabel} · ${cluster.primaryActivity} (${cluster.formattedTotal})`,
      });
      if (typeof marker.append === 'function') {
        marker.append(pin);
      } else {
        marker.content = pin;
      }

      marker.addListener('click', () => {
        const { header, body } = buildInfoWindowNodes(cluster);
        infoWindow.setHeaderContent?.(header);
        infoWindow.setContent(body);
        infoWindow.open({ map, anchor: marker, shouldFocus: false });
      });

      markerEntries.set(cluster.id, { cluster, marker });
    }

    if (showRoutePath && typeof Polyline === 'function') {
      const drawableGrouped = groupPaths && Array.isArray(groupedPaths)
        ? groupedPaths.filter(gp => gp.hasDrawablePath)
        : [];
      if (drawableGrouped.length > 0) {
        const groupsToDraw = selectedPathId
          ? drawableGrouped.filter(gp => gp.id === selectedPathId)
          : drawableGrouped;
        for (const gp of groupsToDraw) {
          for (const subPath of gp.paths) {
            if (!Array.isArray(subPath) || subPath.length < 2) continue;
            polylines.push(new Polyline({
              path: subPath,
              geodesic: true,
              strokeColor: gp.color || '#3F7068',
              strokeOpacity: selectedPathId === gp.id ? 0.92 : 0.78,
              strokeWeight: selectedPathId === gp.id ? 4 : 3,
              map,
            }));
          }
        }
      } else if (Array.isArray(routePath) && routePath.length >= 2) {
        polylines.push(new Polyline({
          path: routePath,
          geodesic: true,
          strokeColor: '#3F7068',
          strokeOpacity: 0.78,
          strokeWeight: 3,
          map,
        }));
      }
    }

    if (focusClusterId && markerEntries.has(focusClusterId)) {
      controller.focusCluster(focusClusterId);
    } else if (selectedPathId) {
      controller.focusPath(selectedPathId);
    } else if (clusters.length > 1 && boundsInstance) {
      map.fitBounds(boundsInstance, 48);
    }

    if (statusNode) {
      statusNode.remove();
    }

    return controller;
  } catch (err) {
    if (statusNode && !unmounted) {
      statusNode.replaceChildren();
      const errMsg = el(
        'div',
        'activity-map-error-box',
        `Impossible d’afficher la carte Google Maps (${err?.message || 'clé invalide ou erreur réseau'}). Vous pouvez ouvrir les positions dans Google Maps depuis la liste ci-dessous.`
      );
      statusNode.appendChild(errMsg);
      statusNode.classList.add('is-error');
    }
    return null;
  }
}
