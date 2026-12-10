/**
 * Customizable Dashboard Configuration — Pure functional domain model for TimeTracker.
 * Defines available data sources, chart types, metrics, layout presets, and pure mutations.
 */

export const DASHBOARD_WIDGET_KINDS = Object.freeze({
  KPI: 'kpi',
  COMPARE: 'compare',
  TAGS: 'tags',
  MILESTONES: 'milestones',
  CHART: 'chart',
  MAP: 'map',
  CATEGORY_TREE: 'categoryTree',
  INSIGHTS: 'insights',
});

export const DASHBOARD_CHART_TYPES = Object.freeze({
  BAR: 'bar',
  STACKED_BAR: 'stackedBar',
  HORIZONTAL_BAR: 'horizontalBar',
  LINE: 'line',
  AREA: 'area',
  DONUT: 'donut',
  RADAR: 'radar',
  HEATMAP: 'heatmap',
  TREEMAP: 'treemap',
  AGENDA: 'agenda',
  GANTT: 'gantt',
  TABLE: 'table',
});

export const DASHBOARD_CHART_TYPE_DEFS = Object.freeze([
  { id: 'bar', label: 'Barres verticales' },
  { id: 'stackedBar', label: 'Barres empilées' },
  { id: 'horizontalBar', label: 'Barres horizontales' },
  { id: 'line', label: 'Courbe' },
  { id: 'area', label: 'Aire' },
  { id: 'donut', label: 'Anneau (Donut)' },
  { id: 'radar', label: 'Radar' },
  { id: 'heatmap', label: 'Carte thermique' },
  { id: 'treemap', label: 'Treemap' },
  { id: 'agenda', label: 'Agenda horaire' },
  { id: 'gantt', label: 'Diagramme de Gantt' },
  { id: 'table', label: 'Tableau chiffré' },
]);

export const DASHBOARD_DATA_SOURCES = Object.freeze({
  DAILY: 'daily',
  CATEGORIES: 'categories',
  SUBCATEGORIES: 'subcategories',
  ACTIVITIES: 'activities',
  TAGS: 'tags',
  MILESTONES: 'milestones',
  HOURLY: 'hourly',
  AGENDA: 'agenda',
  GANTT: 'gantt',
  WEEKDAY: 'weekday',
  HEATMAP: 'heatmap',
  MODE: 'mode',
  DURATION_BUCKETS: 'durationBuckets',
});

export const DASHBOARD_DATA_SOURCE_DEFS = Object.freeze([
  {
    id: 'daily',
    label: 'Évolution temporelle',
    description: 'Évolution agrégée ou par session, selon la période et l’heure',
    defaultChartType: 'stackedBar',
    compatibleCharts: ['stackedBar', 'bar', 'line', 'area', 'table'],
    compatibleMetrics: ['minutes', 'count', 'avg', 'max'],
  },
  {
    id: 'categories',
    label: 'Catégories principales',
    description: 'Répartition par catégorie racine (sous-catégories incluses)',
    defaultChartType: 'donut',
    compatibleCharts: ['donut', 'horizontalBar', 'bar', 'treemap', 'radar', 'table'],
    compatibleMetrics: ['minutes', 'count', 'avg', 'max'],
  },
  {
    id: 'subcategories',
    label: 'Catégories & sous-catégories',
    description: 'Temps direct par catégorie et sous-catégorie',
    defaultChartType: 'horizontalBar',
    compatibleCharts: ['horizontalBar', 'donut', 'bar', 'treemap', 'table'],
    compatibleMetrics: ['minutes', 'count', 'avg', 'max'],
  },
  {
    id: 'activities',
    label: 'Activités fréquentes',
    description: 'Classement des activités les plus suivies',
    defaultChartType: 'horizontalBar',
    compatibleCharts: ['horizontalBar', 'bar', 'donut', 'treemap', 'table'],
    compatibleMetrics: ['minutes', 'count', 'avg', 'max'],
  },
  {
    id: 'tags',
    label: 'Statistiques par étiquette',
    description: 'Répartition et temps par étiquette (avant, pendant, après)',
    defaultChartType: 'horizontalBar',
    compatibleCharts: ['horizontalBar', 'bar', 'donut', 'treemap', 'radar', 'table'],
    compatibleMetrics: ['minutes', 'count', 'avg', 'max'],
  },
  {
    id: 'milestones',
    label: 'Statistiques par jalon',
    description: 'Occurrences, durées et répartition par jalon (avant, pendant, après)',
    defaultChartType: 'horizontalBar',
    compatibleCharts: ['horizontalBar', 'bar', 'donut', 'treemap', 'radar', 'table'],
    compatibleMetrics: ['minutes', 'count', 'avg', 'max'],
  },
  {
    id: 'hourly',
    label: 'Heures de la journée',
    description: 'Distribution horaire de 00h à 23h',
    defaultChartType: 'area',
    compatibleCharts: ['area', 'line', 'bar', 'radar', 'table'],
    compatibleMetrics: ['minutes', 'count', 'max'],
  },
  {
    id: 'agenda',
    label: 'Agenda de la journée',
    description: 'Visualisation horaire des sessions sur une frise agenda',
    defaultChartType: 'agenda',
    compatibleCharts: ['agenda', 'gantt', 'table'],
    compatibleMetrics: ['minutes', 'count'],
  },
  {
    id: 'gantt',
    label: 'Diagramme de Gantt',
    description: 'Chronologie horizontale des activités et sessions parallèles',
    defaultChartType: 'gantt',
    compatibleCharts: ['gantt', 'agenda', 'table'],
    compatibleMetrics: ['minutes', 'count'],
  },
  {
    id: 'weekday',
    label: 'Jours de la semaine',
    description: 'Rythme hebdomadaire du lundi au dimanche',
    defaultChartType: 'radar',
    compatibleCharts: ['radar', 'bar', 'line', 'donut', 'table'],
    compatibleMetrics: ['minutes', 'count', 'avg', 'max'],
  },
  {
    id: 'heatmap',
    label: 'Matrice Jour × Créneau',
    description: 'Intensité par jour de la semaine et moment de journée',
    defaultChartType: 'heatmap',
    compatibleCharts: ['heatmap', 'table'],
    compatibleMetrics: ['minutes', 'count', 'max'],
  },
  {
    id: 'mode',
    label: 'Chrono vs Saisie manuelle',
    description: 'Part des sessions enregistrées au chrono ou saisies à la main',
    defaultChartType: 'donut',
    compatibleCharts: ['donut', 'bar', 'horizontalBar', 'table'],
    compatibleMetrics: ['minutes', 'count', 'avg', 'max'],
  },
  {
    id: 'durationBuckets',
    label: 'Durée des sessions',
    description: 'Répartition par tranches (<15 min, 15-30, 30-60, 1-2h, >2h)',
    defaultChartType: 'bar',
    compatibleCharts: ['bar', 'horizontalBar', 'donut', 'table'],
    compatibleMetrics: ['count', 'minutes'],
  },
]);

export const DASHBOARD_METRICS = Object.freeze({
  MINUTES: 'minutes',
  COUNT: 'count',
  AVG: 'avg',
  MAX: 'max',
});

export const DASHBOARD_METRIC_DEFS = Object.freeze([
  { id: 'minutes', label: 'Durée totale' },
  { id: 'count', label: 'Nombre de sessions' },
  { id: 'avg', label: 'Durée moyenne' },
  { id: 'max', label: 'Durée maximale' },
]);

export const DASHBOARD_TIME_GRAINS = Object.freeze({
  RAW: 'raw',
  DAY: 'day',
  WEEK: 'week',
  MONTH: 'month',
  CUMULATIVE: 'cumulative',
});

export const DASHBOARD_TIME_GRAIN_DEFS = Object.freeze([
  { id: 'raw', label: 'Non agrégé (par session)' },
  { id: 'day', label: 'Agrégé par jour' },
  { id: 'week', label: 'Agrégé par semaine' },
  { id: 'month', label: 'Agrégé par mois' },
  { id: 'cumulative', label: 'Progression cumulée' },
]);

export const DASHBOARD_TIME_FILTER_PRESETS = Object.freeze([
  { id: 'all', label: 'Toutes les heures' },
  { id: 'exact', label: 'Heure précise (± marge)' },
  { id: 'morning', label: 'Matin (06h–12h)' },
  { id: 'afternoon', label: 'Après-midi (12h–18h)' },
  { id: 'evening', label: 'Soir (18h–24h)' },
  { id: 'night', label: 'Nuit (00h–06h)' },
  ...Array.from({ length: 24 }, (_, h) => {
    const hh = String(h).padStart(2, '0');
    const nextHh = String((h + 1) % 24).padStart(2, '0');
    return { id: `hour:${hh}`, label: `${hh}h–${nextHh}h` };
  }),
]);

export const DASHBOARD_TIME_TOLERANCE_OPTIONS = Object.freeze([
  { mins: 0, label: 'Exacte (0 min)' },
  { mins: 15, label: '±15 min' },
  { mins: 30, label: '±30 min' },
  { mins: 45, label: '±45 min' },
  { mins: 60, label: '±1 h' },
  { mins: 120, label: '±2 h' },
]);

export const DASHBOARD_WIDGET_PERIOD_DEFS = Object.freeze([
  { id: 'global', label: 'Période globale' },
  { id: 'today', label: 'Aujourd’hui' },
  { id: '7', label: '7 derniers jours' },
  { id: '14', label: '14 derniers jours' },
  { id: '30', label: '30 derniers jours' },
  { id: 'month', label: 'Ce mois' },
  { id: '90', label: '3 mois (90j)' },
  { id: 'all', label: 'Tout l’historique' },
]);

export const DASHBOARD_WIDGET_WIDTHS = Object.freeze(['half', 'full']);

export const BUILTIN_WIDGET_LABELS = Object.freeze({
  kpi: 'Indicateurs clés',
  compare: 'Comparaison (hier / moyenne)',
  tags: 'Statistiques par étiquette',
  milestones: 'Statistiques par jalon',
  map: 'Carte des lieux d’activité',
  categoryTree: 'Arborescence Catégories & Activités',
  insights: 'Observations & Suggestions',
});

export const DASHBOARD_PRESETS = Object.freeze([
  {
    id: 'standard',
    label: 'Vue équilibrée',
    widgets: [
      { id: 'w-kpi', kind: 'kpi', width: 'full', visible: true },
      { id: 'w-compare', kind: 'compare', width: 'full', visible: true },
      {
        id: 'w-agenda',
        kind: 'chart',
        title: 'Agenda de la journée',
        dataSource: 'agenda',
        chartType: 'agenda',
        metric: 'minutes',
        period: 'today',
        categoryFilter: 'global',
        width: 'full',
        visible: true,
      },
      {
        id: 'w-gantt',
        kind: 'chart',
        title: 'Diagramme de Gantt',
        dataSource: 'gantt',
        chartType: 'gantt',
        metric: 'minutes',
        period: '7',
        categoryFilter: 'global',
        width: 'full',
        visible: true,
      },
      {
        id: 'w-daily',
        kind: 'chart',
        title: 'Temps par jour',
        dataSource: 'daily',
        chartType: 'stackedBar',
        metric: 'minutes',
        categoryFilter: 'global',
        width: 'half',
        visible: true,
      },
      {
        id: 'w-categories',
        kind: 'chart',
        title: 'Répartition par catégorie',
        dataSource: 'categories',
        chartType: 'donut',
        metric: 'minutes',
        categoryFilter: 'global',
        width: 'half',
        visible: true,
      },
      {
        id: 'w-hourly',
        kind: 'chart',
        title: 'Répartition horaire',
        dataSource: 'hourly',
        chartType: 'area',
        metric: 'minutes',
        categoryFilter: 'global',
        width: 'half',
        visible: true,
      },
      {
        id: 'w-activities',
        kind: 'chart',
        title: 'Activités principales',
        dataSource: 'activities',
        chartType: 'horizontalBar',
        metric: 'minutes',
        categoryFilter: 'global',
        width: 'half',
        visible: true,
      },
      { id: 'w-tags', kind: 'tags', width: 'full', visible: true },
      { id: 'w-milestones', kind: 'milestones', width: 'full', visible: true },
      { id: 'w-map', kind: 'map', width: 'full', visible: true },
      { id: 'w-tree', kind: 'categoryTree', width: 'full', visible: true },
      { id: 'w-insights', kind: 'insights', width: 'full', visible: false },
    ],
  },
  {
    id: 'analytics',
    label: 'Analyse approfondie',
    widgets: [
      { id: 'w-kpi', kind: 'kpi', width: 'full', visible: true },
      { id: 'w-compare', kind: 'compare', width: 'full', visible: true },
      {
        id: 'w-agenda',
        kind: 'chart',
        title: 'Agenda de la journée',
        dataSource: 'agenda',
        chartType: 'agenda',
        metric: 'minutes',
        period: 'today',
        categoryFilter: 'global',
        width: 'full',
        visible: true,
      },
      {
        id: 'w-gantt',
        kind: 'chart',
        title: 'Diagramme de Gantt',
        dataSource: 'gantt',
        chartType: 'gantt',
        metric: 'minutes',
        period: '7',
        categoryFilter: 'global',
        width: 'full',
        visible: true,
      },
      {
        id: 'w-daily',
        kind: 'chart',
        title: 'Tendance quotidienne par catégorie',
        dataSource: 'daily',
        chartType: 'stackedBar',
        metric: 'minutes',
        categoryFilter: 'global',
        width: 'half',
        visible: true,
      },
      {
        id: 'w-weekday',
        kind: 'chart',
        title: 'Rythme hebdomadaire',
        dataSource: 'weekday',
        chartType: 'radar',
        metric: 'minutes',
        categoryFilter: 'global',
        width: 'half',
        visible: true,
      },
      {
        id: 'w-heatmap',
        kind: 'chart',
        title: 'Matrice Jour × Créneau horaire',
        dataSource: 'heatmap',
        chartType: 'heatmap',
        metric: 'minutes',
        categoryFilter: 'global',
        width: 'full',
        visible: true,
      },
      {
        id: 'w-treemap',
        kind: 'chart',
        title: 'Poids relatif des catégories',
        dataSource: 'categories',
        chartType: 'treemap',
        metric: 'minutes',
        categoryFilter: 'global',
        width: 'half',
        visible: true,
      },
      {
        id: 'w-mode',
        kind: 'chart',
        title: 'Chronomètre vs Saisie manuelle',
        dataSource: 'mode',
        chartType: 'donut',
        metric: 'count',
        categoryFilter: 'global',
        width: 'half',
        visible: true,
      },
      {
        id: 'w-durations',
        kind: 'chart',
        title: 'Distribution des durées de session',
        dataSource: 'durationBuckets',
        chartType: 'bar',
        metric: 'count',
        categoryFilter: 'global',
        width: 'half',
        visible: true,
      },
      {
        id: 'w-table',
        kind: 'chart',
        title: 'Tableau détaillé des activités',
        dataSource: 'activities',
        chartType: 'table',
        metric: 'minutes',
        categoryFilter: 'global',
        width: 'half',
        visible: true,
      },
      { id: 'w-tags', kind: 'tags', width: 'full', visible: true },
      { id: 'w-milestones', kind: 'milestones', width: 'full', visible: true },
      { id: 'w-insights', kind: 'insights', width: 'full', visible: false },
    ],
  },
  {
    id: 'minimal',
    label: 'Essentiel & Synthèse',
    widgets: [
      { id: 'w-kpi', kind: 'kpi', width: 'full', visible: true },
      { id: 'w-compare', kind: 'compare', width: 'full', visible: true },
      {
        id: 'w-categories',
        kind: 'chart',
        title: 'Catégories principales',
        dataSource: 'categories',
        chartType: 'donut',
        metric: 'minutes',
        categoryFilter: 'global',
        width: 'half',
        visible: true,
      },
      {
        id: 'w-daily',
        kind: 'chart',
        title: 'Évolution par jour',
        dataSource: 'daily',
        chartType: 'bar',
        metric: 'minutes',
        categoryFilter: 'global',
        width: 'half',
        visible: true,
      },
      {
        id: 'w-activities',
        kind: 'chart',
        title: 'Top activités',
        dataSource: 'activities',
        chartType: 'horizontalBar',
        metric: 'minutes',
        categoryFilter: 'global',
        width: 'full',
        visible: true,
      },
      { id: 'w-tags', kind: 'tags', width: 'full', visible: true },
      { id: 'w-milestones', kind: 'milestones', width: 'full', visible: true },
    ],
  },
]);

export const QUICK_CHART_TEMPLATES = Object.freeze([
  {
    id: 'tpl-daily-agenda',
    label: 'Agenda horaire du jour',
    dataSource: 'agenda',
    chartType: 'agenda',
    metric: 'minutes',
    period: 'today',
    width: 'full',
  },
  {
    id: 'tpl-gantt-timeline',
    label: 'Diagramme de Gantt (Chronologie)',
    dataSource: 'gantt',
    chartType: 'gantt',
    metric: 'minutes',
    period: '7',
    width: 'full',
  },
  {
    id: 'tpl-activity-evolution',
    label: 'Évolution détaillée (par session / heure)',
    dataSource: 'daily',
    chartType: 'line',
    metric: 'minutes',
    timeGrain: 'raw',
    width: 'full',
  },
  {
    id: 'tpl-daily-cumulative',
    label: 'Progression cumulée (Courbe)',
    dataSource: 'daily',
    chartType: 'area',
    metric: 'minutes',
    timeGrain: 'cumulative',
    width: 'half',
  },
  {
    id: 'tpl-weekly-bars',
    label: 'Évolution par semaine',
    dataSource: 'daily',
    chartType: 'bar',
    metric: 'minutes',
    timeGrain: 'week',
    width: 'half',
  },
  {
    id: 'tpl-monthly-trend',
    label: 'Historique mensuel',
    dataSource: 'daily',
    chartType: 'bar',
    metric: 'minutes',
    period: 'all',
    timeGrain: 'month',
    width: 'half',
  },
  {
    id: 'tpl-weekday-radar',
    label: 'Rythme semaine (Radar)',
    dataSource: 'weekday',
    chartType: 'radar',
    metric: 'minutes',
    width: 'half',
  },
  {
    id: 'tpl-heatmap',
    label: 'Carte thermique Jour × Heure',
    dataSource: 'heatmap',
    chartType: 'heatmap',
    metric: 'minutes',
    width: 'full',
  },
  {
    id: 'tpl-treemap',
    label: 'Treemap catégories',
    dataSource: 'categories',
    chartType: 'treemap',
    metric: 'minutes',
    width: 'half',
  },
  {
    id: 'tpl-mode-donut',
    label: 'Chrono vs Manuel',
    dataSource: 'mode',
    chartType: 'donut',
    metric: 'count',
    width: 'half',
  },
  {
    id: 'tpl-duration-buckets',
    label: 'Durées des sessions',
    dataSource: 'durationBuckets',
    chartType: 'bar',
    metric: 'count',
    width: 'half',
  },
  {
    id: 'tpl-activities-table',
    label: 'Tableau des activités',
    dataSource: 'activities',
    chartType: 'table',
    metric: 'minutes',
    width: 'full',
  },
  {
    id: 'tpl-tags-bar',
    label: 'Temps par étiquette (Barres)',
    dataSource: 'tags',
    chartType: 'horizontalBar',
    metric: 'minutes',
    width: 'half',
  },
  {
    id: 'tpl-tags-table',
    label: 'Tableau des étiquettes & phases',
    dataSource: 'tags',
    chartType: 'table',
    metric: 'minutes',
    width: 'full',
  },
  {
    id: 'tpl-milestones-bar',
    label: 'Temps par jalon (Barres)',
    dataSource: 'milestones',
    chartType: 'horizontalBar',
    metric: 'minutes',
    width: 'half',
  },
  {
    id: 'tpl-milestones-table',
    label: 'Tableau des jalons & phases',
    dataSource: 'milestones',
    chartType: 'table',
    metric: 'minutes',
    width: 'full',
  },
]);

const SOURCE_MAP = new Map(DASHBOARD_DATA_SOURCE_DEFS.map(def => [def.id, def]));
const CHART_MAP = new Map(DASHBOARD_CHART_TYPE_DEFS.map(def => [def.id, def]));
const METRIC_MAP = new Map(DASHBOARD_METRIC_DEFS.map(def => [def.id, def]));
const TIME_GRAIN_MAP = new Map(DASHBOARD_TIME_GRAIN_DEFS.map(def => [def.id, def]));
const WIDGET_PERIOD_MAP = new Map(DASHBOARD_WIDGET_PERIOD_DEFS.map(def => [def.id, def]));

export function getDataSourceDef(dataSource) {
  return SOURCE_MAP.get(dataSource) || DASHBOARD_DATA_SOURCE_DEFS[0];
}

export function getChartTypeDef(chartType) {
  return CHART_MAP.get(chartType) || DASHBOARD_CHART_TYPE_DEFS[0];
}

export function getMetricDef(metric) {
  return METRIC_MAP.get(metric) || DASHBOARD_METRIC_DEFS[0];
}

const VALID_TIME_GRAINS = ['raw', 'day', 'week', 'month', 'cumulative'];

function normalizeWidgetTimeFilter(raw) {
  if (typeof raw !== 'string') return 'global';
  const trimmed = raw.trim();
  if (!trimmed) return 'global';
  if (['global', 'all', 'morning', 'afternoon', 'evening', 'night'].includes(trimmed)) return trimmed;
  if (/^hour:(?:[01]?\d|2[0-3])$/.test(trimmed)) {
    return `hour:${String(Number(trimmed.slice(5))).padStart(2, '0')}`;
  }
  if (/^(?:exact:)?([01]?\d|2[0-3]):[0-5]\d$/.test(trimmed)) {
    const timePart = trimmed.startsWith('exact:') ? trimmed.slice(6) : trimmed;
    const [hh, mm] = timePart.split(':');
    return `exact:${String(Number(hh)).padStart(2, '0')}:${mm}`;
  }
  if (/^range:([01]?\d|2[0-3]):[0-5]\d-([01]?\d|2[0-3]):[0-5]\d$/.test(trimmed)) {
    return trimmed;
  }
  return 'global';
}

function normalizeWidgetTimeTolerance(raw) {
  if (raw === '' || raw === null || raw === undefined) return 30;
  const num = Number(raw);
  if (!Number.isFinite(num)) return 30;
  return Math.max(0, Math.min(360, Math.round(num)));
}

export function getTimeGrainDef(grain) {
  return TIME_GRAIN_MAP.get(grain) || TIME_GRAIN_MAP.get('day') || DASHBOARD_TIME_GRAIN_DEFS[0];
}

export function getWidgetPeriodDef(period) {
  return WIDGET_PERIOD_MAP.get(period) || DASHBOARD_WIDGET_PERIOD_DEFS[0];
}

export function getCompatibleChartTypes(dataSource) {
  const def = getDataSourceDef(dataSource);
  return def.compatibleCharts.map(id => getChartTypeDef(id));
}

export function getCompatibleMetrics(dataSource) {
  const def = getDataSourceDef(dataSource);
  return def.compatibleMetrics.map(id => getMetricDef(id));
}

export function resolveCompatibleChartType(dataSource, preferredChartType) {
  const def = getDataSourceDef(dataSource);
  if (def.compatibleCharts.includes(preferredChartType)) {
    return preferredChartType;
  }
  return def.defaultChartType;
}

export function resolveCompatibleMetric(dataSource, preferredMetric) {
  const def = getDataSourceDef(dataSource);
  if (def.compatibleMetrics.includes(preferredMetric)) {
    return preferredMetric;
  }
  return def.compatibleMetrics[0];
}

export function getDefaultTitleForChart({ dataSource, chartType: _chartType, metric, timeGrain }) {
  const srcDef = getDataSourceDef(dataSource);
  if (dataSource === 'daily') {
    if (timeGrain === 'raw') return 'Évolution détaillée (par session)';
    if (timeGrain === 'cumulative') return 'Progression cumulée du temps';
    if (timeGrain === 'week') return 'Temps par semaine';
    if (timeGrain === 'month') return 'Temps par mois';
    if (metric === 'count') return 'Sessions par jour';
    if (metric === 'avg') return 'Moyenne par jour';
    if (metric === 'max') return 'Session max par jour';
    return 'Temps par jour';
  }
  if (dataSource === 'gantt' || _chartType === 'gantt') {
    return 'Diagramme de Gantt';
  }
  if (dataSource === 'agenda') {
    return 'Agenda de la journée';
  }
  if (metric === 'count') return `${srcDef.label} (sessions)`;
  if (metric === 'avg') return `${srcDef.label} (moyenne)`;
  if (metric === 'max') return `${srcDef.label} (durée max)`;
  return srcDef.label;
}

function normalizeWidget(raw, idx) {
  if (!raw || typeof raw !== 'object') return null;
  const kind = Object.values(DASHBOARD_WIDGET_KINDS).includes(raw.kind) ? raw.kind : null;
  if (!kind) return null;

  const id = typeof raw.id === 'string' && raw.id.trim()
    ? raw.id.trim()
    : `w-${kind}-${idx + 1}`;
  const width = DASHBOARD_WIDGET_WIDTHS.includes(raw.width)
    ? raw.width
    : (kind === 'chart' ? 'half' : 'full');
  const visible = raw.visible !== false;

  if (kind !== DASHBOARD_WIDGET_KINDS.CHART) {
    return { id, kind, width, visible };
  }

  const dataSource = SOURCE_MAP.has(raw.dataSource) ? raw.dataSource : DASHBOARD_DATA_SOURCES.DAILY;
  const chartType = resolveCompatibleChartType(dataSource, raw.chartType);
  const metric = resolveCompatibleMetric(dataSource, raw.metric);
  const period = typeof raw.period === 'string' && raw.period.trim()
    ? raw.period.trim()
    : 'global';
  const timeGrain = VALID_TIME_GRAINS.includes(raw.timeGrain)
    ? raw.timeGrain
    : 'day';
  const categoryFilter = typeof raw.categoryFilter === 'string' && raw.categoryFilter.trim()
    ? raw.categoryFilter.trim()
    : 'global';
  const activityFilter = typeof raw.activityFilter === 'string' && raw.activityFilter.trim()
    ? raw.activityFilter.trim()
    : 'global';
  const tagFilter = typeof raw.tagFilter === 'string' && raw.tagFilter.trim()
    ? raw.tagFilter.trim()
    : 'global';
  const tagPhaseFilter = typeof raw.tagPhaseFilter === 'string' && raw.tagPhaseFilter.trim()
    ? raw.tagPhaseFilter.trim()
    : 'global';
  const milestoneFilter = typeof raw.milestoneFilter === 'string' && raw.milestoneFilter.trim()
    ? raw.milestoneFilter.trim()
    : 'global';
  const milestonePhaseFilter = typeof raw.milestonePhaseFilter === 'string' && raw.milestonePhaseFilter.trim()
    ? raw.milestonePhaseFilter.trim()
    : 'global';
  const timeFilter = normalizeWidgetTimeFilter(raw.timeFilter);
  const timeToleranceMins = normalizeWidgetTimeTolerance(raw.timeToleranceMins);
  const title = typeof raw.title === 'string' && raw.title.trim()
    ? raw.title.trim()
    : getDefaultTitleForChart({ dataSource, chartType, metric, timeGrain });

  return {
    id,
    kind,
    title,
    dataSource,
    chartType,
    metric,
    period,
    timeGrain,
    categoryFilter,
    activityFilter,
    tagFilter,
    tagPhaseFilter,
    milestoneFilter,
    milestonePhaseFilter,
    timeFilter,
    timeToleranceMins,
    width,
    visible,
  };
}

export function createDefaultDashboardConfig() {
  const preset = DASHBOARD_PRESETS[0];
  return {
    presetId: preset.id,
    widgets: preset.widgets.map(w => ({ ...w })),
  };
}

export function normalizeDashboardConfig(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.widgets) || raw.widgets.length === 0) {
    return createDefaultDashboardConfig();
  }

  const seenIds = new Set();
  const widgets = [];
  raw.widgets.forEach((w, idx) => {
    const norm = normalizeWidget(w, idx);
    if (!norm || seenIds.has(norm.id)) return;
    seenIds.add(norm.id);
    widgets.push(norm);
  });

  if (!widgets.length) {
    return createDefaultDashboardConfig();
  }

  if (!widgets.some(w => w.kind === DASHBOARD_WIDGET_KINDS.COMPARE)) {
    const kpiIdx = widgets.findIndex(w => w.kind === DASHBOARD_WIDGET_KINDS.KPI);
    widgets.splice(kpiIdx >= 0 ? kpiIdx + 1 : 0, 0, {
      id: 'w-compare',
      kind: DASHBOARD_WIDGET_KINDS.COMPARE,
      width: 'full',
      visible: true,
    });
  }

  if (!widgets.some(w => w.kind === DASHBOARD_WIDGET_KINDS.TAGS)) {
    const mapIdx = widgets.findIndex(w => w.kind === DASHBOARD_WIDGET_KINDS.MAP);
    const insertAt = mapIdx >= 0 ? mapIdx : widgets.length;
    widgets.splice(insertAt, 0, {
      id: 'w-tags',
      kind: DASHBOARD_WIDGET_KINDS.TAGS,
      width: 'full',
      visible: true,
    });
  }

  if (!widgets.some(w => w.kind === DASHBOARD_WIDGET_KINDS.MILESTONES)) {
    const tagsIdx = widgets.findIndex(w => w.kind === DASHBOARD_WIDGET_KINDS.TAGS);
    const mapIdx = widgets.findIndex(w => w.kind === DASHBOARD_WIDGET_KINDS.MAP);
    const insertAt = tagsIdx >= 0 ? tagsIdx + 1 : (mapIdx >= 0 ? mapIdx : widgets.length);
    widgets.splice(insertAt, 0, {
      id: 'w-milestones',
      kind: DASHBOARD_WIDGET_KINDS.MILESTONES,
      width: 'full',
      visible: true,
    });
  }

  const presetId = typeof raw.presetId === 'string' && raw.presetId.trim()
    ? raw.presetId.trim()
    : 'custom';

  return {
    presetId,
    widgets,
  };
}

export function applyDashboardPreset(presetId) {
  const preset = DASHBOARD_PRESETS.find(p => p.id === presetId) || DASHBOARD_PRESETS[0];
  return {
    presetId: preset.id,
    widgets: preset.widgets.map(w => ({ ...w })),
  };
}

export function addChartWidget(config, widgetInput = {}) {
  const base = normalizeDashboardConfig(config);
  const dataSource = SOURCE_MAP.has(widgetInput.dataSource)
    ? widgetInput.dataSource
    : DASHBOARD_DATA_SOURCES.CATEGORIES;
  const chartType = resolveCompatibleChartType(dataSource, widgetInput.chartType);
  const metric = resolveCompatibleMetric(dataSource, widgetInput.metric);
  const id = typeof widgetInput.id === 'string' && widgetInput.id.trim()
    ? widgetInput.id.trim()
    : `w-chart-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const timeGrain = VALID_TIME_GRAINS.includes(widgetInput.timeGrain)
    ? widgetInput.timeGrain
    : 'day';
  const title = typeof widgetInput.title === 'string' && widgetInput.title.trim()
    ? widgetInput.title.trim()
    : getDefaultTitleForChart({ dataSource, chartType, metric, timeGrain });
  const width = DASHBOARD_WIDGET_WIDTHS.includes(widgetInput.width) ? widgetInput.width : 'half';
  const period = typeof widgetInput.period === 'string' && widgetInput.period.trim()
    ? widgetInput.period.trim()
    : 'global';
  const categoryFilter = typeof widgetInput.categoryFilter === 'string' && widgetInput.categoryFilter.trim()
    ? widgetInput.categoryFilter.trim()
    : 'global';
  const activityFilter = typeof widgetInput.activityFilter === 'string' && widgetInput.activityFilter.trim()
    ? widgetInput.activityFilter.trim()
    : 'global';
  const tagFilter = typeof widgetInput.tagFilter === 'string' && widgetInput.tagFilter.trim()
    ? widgetInput.tagFilter.trim()
    : 'global';
  const tagPhaseFilter = typeof widgetInput.tagPhaseFilter === 'string' && widgetInput.tagPhaseFilter.trim()
    ? widgetInput.tagPhaseFilter.trim()
    : 'global';
  const milestoneFilter = typeof widgetInput.milestoneFilter === 'string' && widgetInput.milestoneFilter.trim()
    ? widgetInput.milestoneFilter.trim()
    : 'global';
  const milestonePhaseFilter = typeof widgetInput.milestonePhaseFilter === 'string' && widgetInput.milestonePhaseFilter.trim()
    ? widgetInput.milestonePhaseFilter.trim()
    : 'global';
  const timeFilter = normalizeWidgetTimeFilter(widgetInput.timeFilter);
  const timeToleranceMins = normalizeWidgetTimeTolerance(widgetInput.timeToleranceMins);

  const newWidget = {
    id,
    kind: DASHBOARD_WIDGET_KINDS.CHART,
    title,
    dataSource,
    chartType,
    metric,
    period,
    timeGrain,
    categoryFilter,
    activityFilter,
    tagFilter,
    tagPhaseFilter,
    milestoneFilter,
    milestonePhaseFilter,
    timeFilter,
    timeToleranceMins,
    width,
    visible: true,
  };

  // Insert right after the last chart or KPI so new charts appear prominently above map/insights if present
  const widgets = [...base.widgets];
  const insertAt = widgets.reduce((pos, w, idx) => (
    w.kind === DASHBOARD_WIDGET_KINDS.KPI || w.kind === DASHBOARD_WIDGET_KINDS.CHART ? idx + 1 : pos
  ), 0);
  widgets.splice(insertAt, 0, newWidget);

  return {
    presetId: 'custom',
    widgets,
  };
}

export function updateDashboardWidget(config, widgetId, patch = {}) {
  const base = normalizeDashboardConfig(config);
  let changed = false;
  const widgets = base.widgets.map((w) => {
    if (w.id !== widgetId) return w;
    changed = true;
    if (w.kind !== DASHBOARD_WIDGET_KINDS.CHART) {
      return {
        ...w,
        ...(DASHBOARD_WIDGET_WIDTHS.includes(patch.width) ? { width: patch.width } : {}),
        ...(typeof patch.visible === 'boolean' ? { visible: patch.visible } : {}),
      };
    }

    const nextSource = SOURCE_MAP.has(patch.dataSource) ? patch.dataSource : w.dataSource;
    const dataSourceChanged = nextSource !== w.dataSource;
    const nextChartType = resolveCompatibleChartType(
      nextSource,
      patch.chartType ?? (dataSourceChanged ? getDataSourceDef(nextSource).defaultChartType : w.chartType)
    );
    const nextMetric = resolveCompatibleMetric(nextSource, patch.metric ?? w.metric);
    const nextPeriod = typeof patch.period === 'string' && patch.period.trim()
      ? patch.period.trim()
      : (w.period || 'global');
    const nextTimeGrain = VALID_TIME_GRAINS.includes(patch.timeGrain)
      ? patch.timeGrain
      : (w.timeGrain || 'day');
    const nextTimeFilter = patch.timeFilter !== undefined
      ? normalizeWidgetTimeFilter(patch.timeFilter)
      : (w.timeFilter || 'global');
    const nextTimeToleranceMins = patch.timeToleranceMins !== undefined
      ? normalizeWidgetTimeTolerance(patch.timeToleranceMins)
      : (w.timeToleranceMins ?? 30);

    let nextTitle = w.title;
    if (typeof patch.title === 'string') {
      nextTitle = patch.title.trim() || getDefaultTitleForChart({
        dataSource: nextSource,
        chartType: nextChartType,
        metric: nextMetric,
        timeGrain: nextTimeGrain,
      });
    } else if (dataSourceChanged && w.title === getDefaultTitleForChart({
      dataSource: w.dataSource,
      chartType: w.chartType,
      metric: w.metric,
      timeGrain: w.timeGrain,
    })) {
      nextTitle = getDefaultTitleForChart({
        dataSource: nextSource,
        chartType: nextChartType,
        metric: nextMetric,
        timeGrain: nextTimeGrain,
      });
    }

    return {
      ...w,
      title: nextTitle,
      dataSource: nextSource,
      chartType: nextChartType,
      metric: nextMetric,
      period: nextPeriod,
      timeGrain: nextTimeGrain,
      categoryFilter: typeof patch.categoryFilter === 'string' && patch.categoryFilter.trim()
        ? patch.categoryFilter.trim()
        : w.categoryFilter,
      activityFilter: typeof patch.activityFilter === 'string' && patch.activityFilter.trim()
        ? patch.activityFilter.trim()
        : (w.activityFilter || 'global'),
      tagFilter: typeof patch.tagFilter === 'string' && patch.tagFilter.trim()
        ? patch.tagFilter.trim()
        : (w.tagFilter || 'global'),
      tagPhaseFilter: typeof patch.tagPhaseFilter === 'string' && patch.tagPhaseFilter.trim()
        ? patch.tagPhaseFilter.trim()
        : (w.tagPhaseFilter || 'global'),
      milestoneFilter: typeof patch.milestoneFilter === 'string' && patch.milestoneFilter.trim()
        ? patch.milestoneFilter.trim()
        : (w.milestoneFilter || 'global'),
      milestonePhaseFilter: typeof patch.milestonePhaseFilter === 'string' && patch.milestonePhaseFilter.trim()
        ? patch.milestonePhaseFilter.trim()
        : (w.milestonePhaseFilter || 'global'),
      timeFilter: nextTimeFilter,
      timeToleranceMins: nextTimeToleranceMins,
      width: DASHBOARD_WIDGET_WIDTHS.includes(patch.width) ? patch.width : w.width,
      visible: typeof patch.visible === 'boolean' ? patch.visible : w.visible,
    };
  });

  if (!changed) return base;
  return {
    presetId: 'custom',
    widgets,
  };
}

export function duplicateDashboardWidget(config, widgetId) {
  const base = normalizeDashboardConfig(config);
  const idx = base.widgets.findIndex(w => w.id === widgetId);
  if (idx < 0 || base.widgets[idx].kind !== DASHBOARD_WIDGET_KINDS.CHART) return base;
  const source = base.widgets[idx];
  const copy = {
    ...source,
    id: `w-chart-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    title: `${source.title} (copie)`,
  };
  const widgets = [...base.widgets];
  widgets.splice(idx + 1, 0, copy);
  return {
    presetId: 'custom',
    widgets,
  };
}

export function removeDashboardWidget(config, widgetId) {
  const base = normalizeDashboardConfig(config);
  const target = base.widgets.find(w => w.id === widgetId);
  if (!target) return base;

  // Built-in structural sections are hidden rather than permanently erased so users can re-enable them easily
  if (target.kind !== DASHBOARD_WIDGET_KINDS.CHART) {
    return updateDashboardWidget(base, widgetId, { visible: false });
  }

  return {
    presetId: 'custom',
    widgets: base.widgets.filter(w => w.id !== widgetId),
  };
}

export function moveDashboardWidget(config, widgetId, direction) {
  const base = normalizeDashboardConfig(config);
  const idx = base.widgets.findIndex(w => w.id === widgetId);
  if (idx < 0) return base;

  const delta = direction < 0 ? -1 : 1;
  // Find nearest visible neighbor when moving in visible layout, or direct neighbor
  let targetIdx = idx + delta;
  while (targetIdx >= 0 && targetIdx < base.widgets.length && !base.widgets[targetIdx].visible) {
    targetIdx += delta;
  }
  if (targetIdx < 0 || targetIdx >= base.widgets.length) return base;

  const widgets = [...base.widgets];
  const [moved] = widgets.splice(idx, 1);
  widgets.splice(targetIdx, 0, moved);
  return {
    presetId: 'custom',
    widgets,
  };
}
