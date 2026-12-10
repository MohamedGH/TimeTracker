/**
 * Geolocation & Spatial Activity Domain Module.
 * Pure functional utilities for coordinate normalization (startLocation / endLocation
 * + legacy location compatibility), non-blocking single-shot Web & Capacitor GPS capture,
 * period/category/point-type filtering, spatial clustering, and standard Google Maps URLs.
 */

import { filterEntriesByPeriod, formatDuration } from '../statistics.js';
import { getDescendants } from '../category-tree.js';
import { addDays, parseTime, today } from '../time.js';

const EARTH_RADIUS_METERS = 6371000;
const DEFAULT_CLUSTER_RADIUS_METERS = 45;

/**
 * Extracts raw { lat, lng } numbers from either `{ latitude, longitude }` or `{ lat, lng }`.
 * Pure function.
 */
export function extractLatLng(loc) {
  if (!loc || typeof loc !== 'object') return null;
  const lat = typeof loc.latitude === 'number' ? loc.latitude : loc.lat;
  const lng = typeof loc.longitude === 'number' ? loc.longitude : loc.lng;
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

/**
 * Validates raw coordinate objects cleanly without coercing empty strings.
 * Accepts both `{ latitude, longitude }` and `{ lat, lng }`.
 * Pure function.
 */
export function isValidCoordinates(loc) {
  const pair = extractLatLng(loc);
  if (!pair) return false;
  return pair.lat >= -90 && pair.lat <= 90 && pair.lng >= -180 && pair.lng <= 180;
}

/**
 * Normalizes coordinate into canonical TimeTracker format:
 * `{ latitude, longitude, accuracy?, capturedAt?, source }`.
 * Rounds coordinates to 6 decimal places (~11 cm precision).
 * Pure function.
 */
export function normalizeLocation(loc) {
  const pair = extractLatLng(loc);
  if (!pair || !isValidCoordinates(loc)) return null;

  const latitude = Math.round(pair.lat * 1e6) / 1e6;
  const longitude = Math.round(pair.lng * 1e6) / 1e6;
  const accuracy = typeof loc.accuracy === 'number' && Number.isFinite(loc.accuracy) && loc.accuracy >= 0
    ? Math.round(loc.accuracy)
    : null;
  const capturedAt = typeof loc.capturedAt === 'string' && loc.capturedAt.trim()
    ? loc.capturedAt.trim()
    : null;
  const label = typeof loc.label === 'string' && loc.label.trim()
    ? loc.label.trim()
    : null;
  const source = loc.source === 'manual' ? 'manual' : 'gps';

  return {
    latitude,
    longitude,
    ...(accuracy !== null ? { accuracy } : {}),
    ...(capturedAt ? { capturedAt } : {}),
    ...(label ? { label } : {}),
    source,
  };
}

/**
 * Converts a normalized or legacy location into a Google Maps POJO `{ lat, lng }`.
 * Pure function.
 */
export function toLatLngLiteral(loc) {
  const normalized = normalizeLocation(loc);
  if (!normalized) return null;
  return { lat: normalized.latitude, lng: normalized.longitude };
}

/**
 * Formats coordinates into compact readable text (e.g., "50.6292, 3.0573").
 * Pure function.
 */
export function formatCoordinates(loc, decimals = 4) {
  const normalized = normalizeLocation(loc);
  if (!normalized) return '';
  return `${normalized.latitude.toFixed(decimals)}, ${normalized.longitude.toFixed(decimals)}`;
}

/**
 * Builds a standard Google Maps URL supporting multi-point waypoints and directions.
 * Pure function.
 */
export function buildGoogleMapsUrl(startLoc, endLoc = null, locations = []) {
  const normLocs = (Array.isArray(locations) && locations.length > 0 ? locations : [startLoc, endLoc].filter(Boolean))
    .map(normalizeLocation)
    .filter(Boolean);

  if (normLocs.length >= 2) {
    const origin = `${normLocs[0].latitude},${normLocs[0].longitude}`;
    const destination = `${normLocs[normLocs.length - 1].latitude},${normLocs[normLocs.length - 1].longitude}`;
    if (normLocs.length > 2) {
      const waypoints = normLocs.slice(1, -1).map(l => `${l.latitude},${l.longitude}`).join('|');
      return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}&waypoints=${encodeURIComponent(waypoints)}`;
    }
    return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}`;
  }
  const target = normLocs[0] || normalizeLocation(startLoc) || normalizeLocation(endLoc);
  if (!target) return null;
  return `https://www.google.com/maps/search/?api=1&query=${target.latitude},${target.longitude}`;
}

/**
 * Calculates great-circle distance in meters using the Haversine formula.
 * Pure function.
 */
export function haversineMeters(a, b) {
  const pa = extractLatLng(a);
  const pb = extractLatLng(b);
  if (!pa || !pb || !isValidCoordinates(a) || !isValidCoordinates(b)) return Infinity;
  const toRad = deg => (deg * Math.PI) / 180;
  const dLat = toRad(pb.lat - pa.lat);
  const dLng = toRad(pb.lng - pa.lng);
  const lat1 = toRad(pa.lat);
  const lat2 = toRad(pb.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Resolves startLocation, endLocation, and locations array from any entry.
 * Pure function.
 */
export function resolveEntryGeoLocations(entry) {
  const rawLocs = Array.isArray(entry?.locations) ? entry.locations.map(normalizeLocation).filter(Boolean) : [];
  const startLocation = normalizeLocation(entry?.startLocation ?? entry?.location ?? (rawLocs[0] || null));
  const endLocation = normalizeLocation(entry?.endLocation ?? (rawLocs.length > 1 ? rawLocs[rawLocs.length - 1] : null));

  let locations = rawLocs;
  if (locations.length === 0) {
    if (startLocation) locations.push(startLocation);
    if (endLocation && (!startLocation || haversineMeters(startLocation, endLocation) >= 1)) {
      locations.push(endLocation);
    }
  }

  return { startLocation, endLocation, locations };
}

/**
 * Returns whether an entry has at least one valid coordinate.
 * Pure function.
 */
export function hasEntryGeoLocations(entry) {
  const { startLocation, endLocation, locations } = resolveEntryGeoLocations(entry);
  return Boolean(startLocation || endLocation || (Array.isArray(locations) && locations.length > 0));
}

/**
 * Returns a copy of the entry with all geographic fields removed.
 * Pure function.
 */
export function stripEntryGeoLocations(entry) {
  if (!entry || typeof entry !== 'object') return entry;
  const { startLocation: _s, endLocation: _e, location: _l, ...rest } = entry;
  return rest;
}

function classifyGeoError(err) {
  const code = Number(err?.code);
  const msg = String(err?.message || '').toLowerCase();
  if (msg.includes('permissions policy') || msg.includes('feature policy')) return 'policy-blocked';
  if (msg.includes('secure origin') || msg.includes('only secure')) return 'insecure-origin';
  if (code === 1 || msg.includes('denied') || msg.includes('permission')) return 'denied';
  if (code === 3 || msg.includes('timeout')) return 'timeout';
  if (msg.includes('not implemented') || msg.includes('unsupported')) return 'unsupported';
  return 'unavailable';
}

function isRunningInIframe() {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

/**
 * Inspects current geolocation permission status without triggering a prompt.
 * Returns `{ state, inIframe, isSecureContext }`.
 */
export async function getGeoPermissionState({
  geolocation = typeof navigator !== 'undefined' ? navigator.geolocation : null,
  permissionsApi = typeof navigator !== 'undefined' ? navigator.permissions : null,
  isNativePlatformFn = null,
  capacitorGeolocation = null,
} = {}) {
  const inIframe = isRunningInIframe();
  const isSecureContext = typeof window === 'undefined' ? true : window.isSecureContext !== false;
  const globalCap = typeof window !== 'undefined' ? window.Capacitor : null;
  const isNative = typeof isNativePlatformFn === 'function'
    ? Boolean(isNativePlatformFn())
    : Boolean(globalCap?.isNativePlatform?.());

  if (isNative || capacitorGeolocation) {
    try {
      let plugin = capacitorGeolocation;
      if (!plugin) {
        const mod = await import('@capacitor/geolocation');
        plugin = mod?.Geolocation || null;
      }
      if (plugin && typeof plugin.checkPermissions === 'function') {
        const perm = await plugin.checkPermissions();
        const raw = perm?.location || perm?.coarseLocation;
        if (raw === 'granted' || raw === 'denied') {
          return { state: raw, inIframe: false, isSecureContext: true };
        }
        return { state: 'prompt', inIframe: false, isSecureContext: true };
      }
    } catch {
      // fall through to web checks
    }
  }

  if (!isSecureContext) {
    return { state: 'insecure-origin', inIframe, isSecureContext };
  }
  if (!geolocation || typeof geolocation.getCurrentPosition !== 'function') {
    return { state: 'unsupported', inIframe, isSecureContext };
  }

  if (permissionsApi && typeof permissionsApi.query === 'function') {
    try {
      const status = await permissionsApi.query({ name: 'geolocation' });
      if (status?.state === 'granted' || status?.state === 'denied' || status?.state === 'prompt') {
        return { state: status.state, inIframe, isSecureContext };
      }
    } catch {
      // Safari / older WebViews may throw on permissions.query({ name: 'geolocation' })
    }
  }

  return { state: 'prompt', inIframe, isSecureContext };
}

async function captureNativeCapacitorLocation({
  timeoutMs,
  enableHighAccuracy,
  maximumAgeMs,
  nowIso,
  capacitorGeolocation,
}) {
  let plugin = capacitorGeolocation;
  if (!plugin) {
    const mod = await import('@capacitor/geolocation');
    plugin = mod?.Geolocation || null;
  }
  if (!plugin || typeof plugin.getCurrentPosition !== 'function') {
    return { ok: false, location: null, reason: 'unsupported' };
  }

  if (typeof plugin.checkPermissions === 'function') {
    const perm = await plugin.checkPermissions();
    const state = perm?.location || perm?.coarseLocation;
    if (state === 'denied') {
      return { ok: false, location: null, reason: 'denied' };
    }
    if ((state === 'prompt' || state === 'prompt-with-rationale') && typeof plugin.requestPermissions === 'function') {
      const req = await plugin.requestPermissions();
      const nextState = req?.location || req?.coarseLocation;
      if (nextState === 'denied') {
        return { ok: false, location: null, reason: 'denied' };
      }
    }
  }

  const pos = await plugin.getCurrentPosition({
    enableHighAccuracy: Boolean(enableHighAccuracy),
    timeout: Math.max(500, Number(timeoutMs) || 6500),
    maximumAge: Math.max(0, Number(maximumAgeMs) || 0),
  });

  const normalized = normalizeLocation({
    latitude: pos?.coords?.latitude,
    longitude: pos?.coords?.longitude,
    accuracy: pos?.coords?.accuracy,
    capturedAt: nowIso(),
    source: 'gps',
  });
  if (!normalized) {
    return { ok: false, location: null, reason: 'unavailable' };
  }
  return { ok: true, location: normalized, reason: 'ok' };
}

/**
 * Captures a single-shot GPS position without throwing or blocking caller control flow.
 * Uses Capacitor Geolocation on native Android/iOS when available, and Web Geolocation API on browser.
 * Never uses `watchPosition()`. Always resolves with `{ ok, location, reason }`.
 */
export async function captureCurrentLocation({
  geolocation = typeof navigator !== 'undefined' ? navigator.geolocation : null,
  isNativePlatformFn = null,
  capacitorGeolocation = null,
  timeoutMs = 6500,
  enableHighAccuracy = true,
  maximumAgeMs = 60000,
  nowIso = () => new Date().toISOString(),
} = {}) {
  const globalCap = typeof window !== 'undefined' ? window.Capacitor : null;
  let isNative = false;
  if (typeof isNativePlatformFn === 'function') {
    isNative = Boolean(isNativePlatformFn());
  } else if (globalCap && typeof globalCap.isNativePlatform === 'function') {
    isNative = Boolean(globalCap.isNativePlatform());
  } else if (!geolocation) {
    try {
      const { Capacitor } = await import('@capacitor/core');
      isNative = Boolean(Capacitor?.isNativePlatform?.());
    } catch {
      isNative = false;
    }
  }

  if (isNative || capacitorGeolocation) {
    try {
      const nativeResult = await captureNativeCapacitorLocation({
        timeoutMs,
        enableHighAccuracy,
        maximumAgeMs,
        nowIso,
        capacitorGeolocation,
      });
      if (nativeResult.ok || nativeResult.reason === 'denied' || nativeResult.reason === 'timeout') {
        return nativeResult;
      }
    } catch (err) {
      const reason = classifyGeoError(err);
      if (reason === 'denied' || reason === 'timeout') {
        return { ok: false, location: null, reason };
      }
      // Fall back to Web geolocation if native plugin threw unavailable
    }
  }

  if (typeof window !== 'undefined' && window.isSecureContext === false) {
    return { ok: false, location: null, reason: 'insecure-origin' };
  }

  if (!geolocation || typeof geolocation.getCurrentPosition !== 'function') {
    return { ok: false, location: null, reason: 'unsupported' };
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(guardTimer);
      resolve(result);
    };

    const guardTimer = setTimeout(() => {
      finish({ ok: false, location: null, reason: 'timeout' });
    }, Math.max(500, Number(timeoutMs) || 6500) + 150);

    try {
      geolocation.getCurrentPosition(
        (pos) => {
          const normalized = normalizeLocation({
            latitude: pos?.coords?.latitude,
            longitude: pos?.coords?.longitude,
            accuracy: pos?.coords?.accuracy,
            capturedAt: nowIso(),
            source: 'gps',
          });
          if (!normalized) {
            finish({ ok: false, location: null, reason: 'unavailable' });
            return;
          }
          finish({ ok: true, location: normalized, reason: 'ok' });
        },
        (err) => {
          finish({ ok: false, location: null, reason: classifyGeoError(err) });
        },
        {
          enableHighAccuracy: Boolean(enableHighAccuracy),
          timeout: Math.max(500, Number(timeoutMs) || 6500),
          maximumAge: Math.max(0, Number(maximumAgeMs) || 0),
        }
      );
    } catch {
      finish({ ok: false, location: null, reason: 'unavailable' });
    }
  });
}

/**
 * Filters entries by dashboard period, optional category hierarchy, point type, and valid location.
 * Pure function.
 */
export function filterGeolocatedEntries(
  entries = [],
  period = '7',
  refDate = today(),
  { categoryId = 'all', categories = [], pointType = 'all', customRange = null } = {}
) {
  const periodEntries = filterEntriesByPeriod(entries, period, refDate, customRange);

  let allowedCategoryIds = null;
  if (categoryId && categoryId !== 'all' && categoryId !== '__uncategorized__') {
    const descendants = getDescendants(categories, categoryId).map(c => c.id);
    allowedCategoryIds = new Set([categoryId, ...descendants]);
  }

  return periodEntries
    .filter((entry) => {
      const { startLocation, endLocation } = resolveEntryGeoLocations(entry);
      if (pointType === 'start' && !startLocation) return false;
      if (pointType === 'end' && !endLocation) return false;
      if (!startLocation && !endLocation) return false;

      if (categoryId === '__uncategorized__') {
        return !entry.categoryId;
      }
      if (allowedCategoryIds) {
        return Boolean(entry.categoryId && allowedCategoryIds.has(entry.categoryId));
      }
      return true;
    })
    .map((entry) => {
      const { startLocation, endLocation } = resolveEntryGeoLocations(entry);
      return {
        ...entry,
        ...(startLocation ? { startLocation } : {}),
        ...(endLocation ? { endLocation } : {}),
      };
    });
}

/**
 * Expands filtered entries into individual geo point records (`start` and `end`)
 * so both start and stop positions can be distinguished on the map and in clusters.
 * Pure function.
 */
export function extractLocationPoints(entries = [], categories = [], { pointType = 'all' } = {}) {
  const categoryMap = new Map((Array.isArray(categories) ? categories : []).map(c => [c.id, c]));
  const points = [];

  for (const entry of entries) {
    const { startLocation, endLocation } = resolveEntryGeoLocations(entry);
    const cat = entry.categoryId ? categoryMap.get(entry.categoryId) : null;
    const base = {
      entryId: entry.id,
      activity: String(entry.activity || 'Activité').trim() || 'Activité',
      categoryId: entry.categoryId ?? null,
      categoryLabel: cat?.label || 'Sans catégorie',
      color: cat?.color || '#948C7E',
      date: entry.date || '',
      start: entry.start || '',
      end: entry.end || '',
      mins: Math.max(0, Number(entry.mins) || 0),
      formattedDuration: formatDuration(Math.max(0, Number(entry.mins) || 0)),
      googleMapsUrl: buildGoogleMapsUrl(startLocation, endLocation),
    };

    if (startLocation && (pointType === 'all' || pointType === 'start')) {
      points.push({
        ...base,
        pointId: `${entry.id}::start`,
        kind: 'start',
        kindLabel: 'Démarrage',
        location: startLocation,
        latitude: startLocation.latitude,
        longitude: startLocation.longitude,
        accuracy: startLocation.accuracy ?? null,
        capturedAt: startLocation.capturedAt ?? null,
        pointMapsUrl: buildGoogleMapsUrl(startLocation),
      });
    }

    if (endLocation && (pointType === 'all' || pointType === 'end')) {
      points.push({
        ...base,
        pointId: `${entry.id}::end`,
        kind: 'end',
        kindLabel: 'Arrêt',
        location: endLocation,
        latitude: endLocation.latitude,
        longitude: endLocation.longitude,
        accuracy: endLocation.accuracy ?? null,
        capturedAt: endLocation.capturedAt ?? null,
        pointMapsUrl: buildGoogleMapsUrl(endLocation),
      });
    }
  }

  return points.sort((a, b) => {
    const ka = `${a.date}T${a.start}`;
    const kb = `${b.date}T${b.start}`;
    if (ka !== kb) return kb.localeCompare(ka);
    return a.kind === 'end' ? -1 : 1;
  });
}

/**
 * Groups nearby geolocated points (within ~45 m) into uncluttered markers while
 * clearly distinguishing Démarrage (`start`), Arrêt (`end`), and combined (`both`) points.
 * Pure function.
 */
export function clusterOrGroupLocations(
  entries = [],
  categories = [],
  { radiusMeters = DEFAULT_CLUSTER_RADIUS_METERS, pointType = 'all' } = {}
) {
  const categoryMap = new Map((Array.isArray(categories) ? categories : []).map(c => [c.id, c]));
  const points = extractLocationPoints(entries, categories, { pointType });

  const rawClusters = [];
  for (const pt of points) {
    let target = null;
    for (const cluster of rawClusters) {
      if (haversineMeters(cluster.anchor, pt.location) <= radiusMeters) {
        target = cluster;
        break;
      }
    }
    if (!target) {
      target = { anchor: pt.location, points: [] };
      rawClusters.push(target);
    }
    target.points.push(pt);
  }

  return rawClusters.map((cluster, idx) => {
    const count = cluster.points.length;
    const sumLat = cluster.points.reduce((s, p) => s + p.latitude, 0);
    const sumLng = cluster.points.reduce((s, p) => s + p.longitude, 0);
    const latitude = Math.round((sumLat / count) * 1e6) / 1e6;
    const longitude = Math.round((sumLng / count) * 1e6) / 1e6;

    const startCount = cluster.points.filter(p => p.kind === 'start').length;
    const endCount = cluster.points.filter(p => p.kind === 'end').length;
    const markerRole = startCount > 0 && endCount > 0 ? 'both' : (endCount > 0 ? 'end' : 'start');
    const roleLabel = markerRole === 'both'
      ? 'Démarrage & Arrêt'
      : markerRole === 'end'
        ? 'Arrêt'
        : 'Démarrage';

    // Deduplicate unique sessions for duration/category totals
    const uniqueEntriesMap = new Map();
    for (const pt of cluster.points) {
      if (!uniqueEntriesMap.has(pt.entryId)) {
        uniqueEntriesMap.set(pt.entryId, pt);
      }
    }
    const uniqueSessions = [...uniqueEntriesMap.values()];
    const totalMins = uniqueSessions.reduce((s, e) => s + e.mins, 0);

    const catTotals = new Map();
    const actMap = new Map();

    for (const session of uniqueSessions) {
      const catKey = session.categoryId || '__uncategorized__';
      catTotals.set(catKey, (catTotals.get(catKey) || 0) + session.mins);

      const actKey = `${session.activity.toLowerCase()}::${catKey}`;
      if (!actMap.has(actKey)) {
        const cat = session.categoryId ? categoryMap.get(session.categoryId) : null;
        actMap.set(actKey, {
          name: session.activity,
          categoryId: session.categoryId ?? null,
          categoryLabel: cat?.label || 'Sans catégorie',
          color: cat?.color || '#948C7E',
          count: 0,
          totalMins: 0,
        });
      }
      const actItem = actMap.get(actKey);
      actItem.count += 1;
      actItem.totalMins += session.mins;
    }

    const dominantCatEntry = [...catTotals.entries()].sort((a, b) => b[1] - a[1])[0];
    const dominantCatId = dominantCatEntry && dominantCatEntry[0] !== '__uncategorized__'
      ? dominantCatEntry[0]
      : null;
    const dominantCat = dominantCatId ? categoryMap.get(dominantCatId) : null;
    const color = dominantCat?.color || '#948C7E';
    const primaryCategoryLabel = dominantCat?.label || 'Sans catégorie';

    const activitiesBreakdown = [...actMap.values()]
      .map(item => ({
        ...item,
        formattedTotal: formatDuration(item.totalMins),
      }))
      .sort((a, b) => b.totalMins - a.totalMins || b.count - a.count);

    const primaryActivity = activitiesBreakdown[0]?.name || primaryCategoryLabel;
    const glyphText = count > 1
      ? String(count > 99 ? '99+' : count)
      : (markerRole === 'end' ? '■' : '▶');

    const latest = cluster.points[0];
    return {
      id: `geo_cluster_${idx}_${latitude}_${longitude}`,
      latitude,
      longitude,
      lat: latitude,
      lng: longitude,
      markerRole,
      roleLabel,
      startCount,
      endCount,
      pointCount: count,
      sessionCount: uniqueSessions.length,
      totalMins,
      formattedTotal: formatDuration(totalMins),
      primaryCategoryId: dominantCatId,
      primaryCategoryLabel,
      primaryActivity,
      color,
      glyphText,
      activitiesBreakdown,
      points: cluster.points,
      entries: uniqueSessions.map(s => ({
        id: s.entryId,
        activity: s.activity,
        categoryId: s.categoryId,
        date: s.date,
        start: s.start,
        end: s.end,
        mins: s.mins,
      })),
      latestDate: latest?.date || '',
      latestTime: latest?.start || '',
      coordinatesLabel: formatCoordinates({ latitude, longitude }, 4),
      googleMapsUrl: buildGoogleMapsUrl({ latitude, longitude }),
    };
  });
}

/**
 * Builds an ordered chronological path across startLocation and endLocation coordinates.
 * Consecutive points closer than 25m are collapsed into one stop.
 * Pure function.
 */
export function buildGeoRoutePath(entries = [], { minStepMeters = 25 } = {}) {
  const ordered = [...entries]
    .filter(hasEntryGeoLocations)
    .sort((a, b) => {
      const ka = `${a.date || ''}T${a.start || ''}`;
      const kb = `${b.date || ''}T${b.start || ''}`;
      return ka.localeCompare(kb);
    });

  const path = [];
  let totalDistanceMeters = 0;

  const pushPoint = (loc) => {
    const literal = toLatLngLiteral(loc);
    if (!literal) return;
    const prev = path[path.length - 1];
    if (!prev) {
      path.push(literal);
      return;
    }
    const dist = haversineMeters(prev, literal);
    if (dist >= minStepMeters) {
      totalDistanceMeters += dist;
      path.push(literal);
    }
  };

  for (const entry of ordered) {
    const { startLocation, endLocation } = resolveEntryGeoLocations(entry);
    if (startLocation) pushPoint(startLocation);
    if (endLocation) pushPoint(endLocation);
  }

  return {
    path,
    stopsCount: path.length,
    totalDistanceMeters: Math.round(totalDistanceMeters),
  };
}

const PATH_PALETTE = Object.freeze([
  '#3F7068',
  '#B3833C',
  '#4D6F8C',
  '#8C4D46',
  '#6A5A8C',
  '#3E7A56',
]);

function normalizePathStepName(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function parseEntryTimeRangeMs(entry) {
  if (!entry || typeof entry.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) {
    return null;
  }
  const startClock = parseTime(entry.start);
  const endClock = parseTime(entry.end);
  if (startClock === null || endClock === null) return null;
  let endDate = entry.date;
  if (typeof entry.endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(entry.endDate) && entry.endDate >= entry.date) {
    endDate = entry.endDate;
    if (endDate === entry.date && endClock < startClock) {
      endDate = addDays(entry.date, 1);
    }
  } else if (endClock < startClock) {
    endDate = addDays(entry.date, 1);
  }
  const [sy, sm, sd] = entry.date.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd, Math.floor(startClock / 60), startClock % 60);
  const endMs = Date.UTC(ey, em - 1, ed, Math.floor(endClock / 60), endClock % 60);
  return {
    startMs,
    endMs: Math.max(startMs, endMs),
    startDate: entry.date,
    endDate,
  };
}

function buildMultiStopGoogleMapsUrl(path = []) {
  if (!Array.isArray(path) || path.length === 0) return null;
  if (path.length === 1) {
    return buildGoogleMapsUrl({ latitude: path[0].lat, longitude: path[0].lng });
  }
  const origin = path[0];
  const destination = path[path.length - 1];
  const waypoints = path.slice(1, -1).slice(0, 8);
  const wpParam = waypoints.length > 0
    ? `&waypoints=${waypoints.map(p => `${p.lat},${p.lng}`).join('|')}`
    : '';
  return `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}&destination=${destination.lat},${destination.lng}${wpParam}`;
}

function enrichOrderedSteps(orderedItems = [], categoryMap = new Map(), minStepMeters = 25) {
  const cumulativePath = [];
  let prevLastPoint = null;

  const pushUniquePoint = (targetArr, literal) => {
    if (!literal) return false;
    const prev = targetArr[targetArr.length - 1];
    if (!prev || haversineMeters(prev, literal) >= minStepMeters) {
      targetArr.push(literal);
      return true;
    }
    return false;
  };

  return orderedItems.map((item, idx) => {
    const entry = item.entry || item;
    const geo = item.geo || resolveEntryGeoLocations(entry);
    const cat = entry.categoryId ? categoryMap.get(entry.categoryId) : null;
    const startLatLng = toLatLngLiteral(geo.startLocation);
    const endLatLng = toLatLngLiteral(geo.endLocation);

    const stepPoints = [];
    if (startLatLng) stepPoints.push(startLatLng);
    if (endLatLng && (!startLatLng || haversineMeters(startLatLng, endLatLng) >= minStepMeters)) {
      stepPoints.push(endLatLng);
    }

    const distanceMeters = startLatLng && endLatLng
      ? Math.round(haversineMeters(startLatLng, endLatLng))
      : 0;
    const firstStepPoint = stepPoints[0] || null;
    const transitionDistanceMeters = prevLastPoint && firstStepPoint
      ? Math.round(haversineMeters(prevLastPoint, firstStepPoint))
      : 0;

    for (const pt of stepPoints) {
      pushUniquePoint(cumulativePath, pt);
    }
    if (stepPoints.length > 0) {
      prevLastPoint = stepPoints[stepPoints.length - 1];
    }

    const mins = Math.max(0, Number(entry.mins) || 0);
    const anchorLocation = geo.startLocation || geo.endLocation || null;
    const googleMapsUrl = buildGoogleMapsUrl(geo.startLocation, geo.endLocation);

    return {
      index: idx,
      stepNumber: idx + 1,
      entryId: entry.id,
      activity: String(entry.activity || 'Activité').trim() || 'Activité',
      categoryId: entry.categoryId ?? null,
      categoryLabel: cat?.label || 'Sans catégorie',
      color: cat?.color || '#948C7E',
      date: entry.date || '',
      start: entry.start || '',
      end: entry.end || '',
      mins,
      formattedDuration: formatDuration(mins),
      startLocation: geo.startLocation,
      endLocation: geo.endLocation,
      anchorLocation,
      points: stepPoints,
      distanceMeters,
      transitionDistanceMeters,
      stepSegmentPath: [...stepPoints],
      pathThroughStep: [...cumulativePath],
      googleMapsUrl,
    };
  });
}

function sortEntriesChronologically(entries = []) {
  return (Array.isArray(entries) ? entries : [])
    .filter(hasEntryGeoLocations)
    .map((entry) => ({
      entry,
      times: parseEntryTimeRangeMs(entry),
      geo: resolveEntryGeoLocations(entry),
    }))
    .sort((a, b) => {
      if (a.times && b.times && a.times.startMs !== b.times.startMs) {
        return a.times.startMs - b.times.startMs;
      }
      const ka = `${a.entry.date || ''}T${a.entry.start || ''}`;
      const kb = `${b.entry.date || ''}T${b.entry.start || ''}`;
      return ka.localeCompare(kb);
    });
}

/**
 * Builds an ordered step-by-step sequence across geolocated entries for interactive playback on the map.
 * Pure function.
 */
export function buildGeoTimelineSteps(entries = [], categories = [], { minStepMeters = 25 } = {}) {
  const categoryMap = new Map((Array.isArray(categories) ? categories : []).map(c => [c.id, c]));
  const ordered = sortEntriesChronologically(entries);
  if (!ordered.length) return [];
  return enrichOrderedSteps(ordered, categoryMap, minStepMeters);
}

/**
 * Chains chronologically successive geolocated activities into paths and groups
 * identical activity-sequence paths together (e.g., repeated "Trajet -> Bureau -> Retour").
 * Pure function.
 */
export function buildGroupedActivityPaths(
  entries = [],
  categories = [],
  { maxGapMins = 90, minStepMeters = 25 } = {}
) {
  const categoryMap = new Map((Array.isArray(categories) ? categories : []).map(c => [c.id, c]));
  const ordered = sortEntriesChronologically(entries);

  if (!ordered.length) return [];

  const chains = [];
  const gapLimitMs = Math.max(0, Number(maxGapMins) || 90) * 60_000;

  for (const item of ordered) {
    const prevChain = chains[chains.length - 1];
    let canAppend = false;

    if (prevChain) {
      const prevLast = prevChain[prevChain.length - 1];
      if (maxGapMins >= 1440) {
        canAppend = Boolean(item.entry.date && item.entry.date === prevLast.entry.date);
      } else if (prevLast.times && item.times) {
        const gapMs = item.times.startMs - prevLast.times.endMs;
        // Allow small overlap (-5 min) up to maxGapMins
        canAppend = gapMs >= -5 * 60_000 && gapMs <= gapLimitMs;
      } else if (item.entry.date && item.entry.date === prevLast.entry.date) {
        canAppend = true;
      }
    }

    if (canAppend) {
      prevChain.push(item);
    } else {
      chains.push([item]);
    }
  }

  const builtChains = chains.map((chainItems, idx) => {
    const pathInfo = buildGeoRoutePath(chainItems.map(c => c.entry), { minStepMeters });
    const steps = enrichOrderedSteps(chainItems, categoryMap, minStepMeters);

    const totalMins = steps.reduce((sum, s) => sum + s.mins, 0);
    const sequenceKey = steps.map(s => normalizePathStepName(s.activity)).join(' -> ');
    const sequenceLabel = steps.map(s => s.activity).join(' → ');
    const firstStep = steps[0];
    const lastStep = steps[steps.length - 1];

    return {
      chainId: `chain_${idx}_${firstStep.date}_${firstStep.start}`,
      sequenceKey,
      sequenceLabel,
      steps,
      stepsCount: steps.length,
      totalMins,
      formattedTotal: formatDuration(totalMins),
      date: firstStep.date,
      start: firstStep.start,
      end: lastStep.end,
      path: pathInfo.path,
      stopsCount: pathInfo.stopsCount,
      distanceMeters: pathInfo.totalDistanceMeters,
      googleMapsUrl: buildMultiStopGoogleMapsUrl(pathInfo.path),
    };
  });

  // Group chains sharing the same successive activity sequence
  const groupsByKey = new Map();
  for (const chain of builtChains) {
    if (!groupsByKey.has(chain.sequenceKey)) {
      groupsByKey.set(chain.sequenceKey, []);
    }
    groupsByKey.get(chain.sequenceKey).push(chain);
  }

  return [...groupsByKey.entries()]
    .map(([sequenceKey, occurrences], groupIdx) => {
      const latestFirst = [...occurrences].sort((a, b) =>
        `${b.date}T${b.start}`.localeCompare(`${a.date}T${a.start}`)
      );
      const representative = latestFirst[0];
      const totalMins = occurrences.reduce((sum, o) => sum + o.totalMins, 0);
      const totalDistanceMeters = occurrences.reduce((sum, o) => sum + o.distanceMeters, 0);
      const avgMins = Math.round(totalMins / occurrences.length);
      const avgDistanceMeters = Math.round(totalDistanceMeters / occurrences.length);
      const paths = occurrences.map(o => o.path).filter(p => p.length >= 2);
      const stepLabels = representative.steps.map(s => s.activity);

      return {
        id: `grouped_path_${groupIdx}_${sequenceKey.slice(0, 40)}`,
        sequenceKey,
        title: representative.sequenceLabel,
        stepLabels,
        stepsCount: representative.stepsCount,
        occurrencesCount: occurrences.length,
        occurrences: latestFirst,
        totalMins,
        formattedTotal: formatDuration(totalMins),
        avgMins,
        formattedAvg: formatDuration(avgMins),
        totalDistanceMeters,
        avgDistanceMeters,
        color: PATH_PALETTE[groupIdx % PATH_PALETTE.length],
        paths,
        hasDrawablePath: paths.length > 0,
        latestDate: representative.date,
        latestRange: `${representative.start}–${representative.end}`,
        googleMapsUrl: representative.googleMapsUrl,
      };
    })
    .sort((a, b) => {
      if (b.stepsCount !== a.stepsCount) return b.stepsCount - a.stepsCount;
      if (b.occurrencesCount !== a.occurrencesCount) return b.occurrencesCount - a.occurrencesCount;
      return b.totalMins - a.totalMins;
    });
}

/**
 * Groups geolocated activities within the same calendar day into contiguous
 * location-period episodes (e.g. consecutive activities at the same place
 * before a position change occurs, separated from moves or subsequent stays).
 * Pure function.
 */
export function buildDailyLocationPeriodGroups(
  entries = [],
  categories = [],
  { radiusMeters = 75, minStepMeters = 25 } = {}
) {
  const categoryMap = new Map((Array.isArray(categories) ? categories : []).map(c => [c.id, c]));
  const ordered = sortEntriesChronologically(entries);
  if (!ordered.length) return { days: [], periods: [] };

  const rawDaysMap = new Map();

  for (const item of ordered) {
    const { entry, geo } = item;
    const date = entry.date || '';
    if (!rawDaysMap.has(date)) {
      rawDaysMap.set(date, []);
    }
    const daySegments = rawDaysMap.get(date);

    const startLoc = geo.startLocation || geo.endLocation;
    const endLoc = geo.endLocation || geo.startLocation;
    const moveDistance = geo.startLocation && geo.endLocation
      ? Math.round(haversineMeters(geo.startLocation, geo.endLocation))
      : 0;
    const isMove = Boolean(geo.startLocation && geo.endLocation && moveDistance > radiusMeters);

    const lastSeg = daySegments[daySegments.length - 1];
    if (
      !isMove &&
      lastSeg &&
      lastSeg.kind === 'stay' &&
      startLoc &&
      haversineMeters(lastSeg.anchor, startLoc) <= radiusMeters
    ) {
      lastSeg.items.push(item);
      lastSeg.latSum += startLoc.latitude;
      lastSeg.lngSum += startLoc.longitude;
      lastSeg.anchor = {
        latitude: Math.round((lastSeg.latSum / lastSeg.items.length) * 1e6) / 1e6,
        longitude: Math.round((lastSeg.lngSum / lastSeg.items.length) * 1e6) / 1e6,
      };
    } else {
      const anchor = startLoc || endLoc;
      daySegments.push({
        date,
        kind: isMove ? 'move' : 'stay',
        anchor,
        latSum: anchor ? anchor.latitude : 0,
        lngSum: anchor ? anchor.longitude : 0,
        startLocation: geo.startLocation || anchor,
        endLocation: isMove ? geo.endLocation : null,
        moveDistance: isMove ? moveDistance : 0,
        items: [item],
      });
    }
  }

  const sortedDates = [...rawDaysMap.keys()].sort((a, b) => b.localeCompare(a));
  const days = [];
  const allPeriods = [];

  for (const date of sortedDates) {
    const rawSegs = rawDaysMap.get(date);
    const cumulativePath = [];
    const pushUniquePoint = (literal) => {
      if (!literal) return;
      const prev = cumulativePath[cumulativePath.length - 1];
      if (!prev || haversineMeters(prev, literal) >= minStepMeters) {
        cumulativePath.push(literal);
      }
    };

    const periods = rawSegs.map((seg, idx) => {
      const totalMins = seg.items.reduce((sum, it) => sum + Math.max(0, Number(it.entry.mins) || 0), 0);
      const firstEntry = seg.items[0].entry;
      const lastEntry = seg.items[seg.items.length - 1].entry;
      const start = firstEntry.start || '';
      const end = lastEntry.end || '';

      const catTotals = new Map();
      const actSummaryMap = new Map();
      const detailedEntries = seg.items.map((it) => {
        const e = it.entry;
        const mins = Math.max(0, Number(e.mins) || 0);
        const catKey = e.categoryId || '__uncategorized__';
        catTotals.set(catKey, (catTotals.get(catKey) || 0) + mins);
        const actName = String(e.activity || 'Activité').trim() || 'Activité';
        const actKey = `${normalizePathStepName(actName)}::${catKey}`;
        const cat = e.categoryId ? categoryMap.get(e.categoryId) : null;

        if (!actSummaryMap.has(actKey)) {
          actSummaryMap.set(actKey, {
            name: actName,
            categoryId: e.categoryId ?? null,
            categoryLabel: cat?.label || 'Sans catégorie',
            color: cat?.color || '#948C7E',
            count: 0,
            totalMins: 0,
          });
        }
        const actRec = actSummaryMap.get(actKey);
        actRec.count += 1;
        actRec.totalMins += mins;

        return {
          id: e.id,
          activity: actName,
          categoryId: e.categoryId ?? null,
          categoryLabel: cat?.label || 'Sans catégorie',
          color: cat?.color || '#948C7E',
          date: e.date || date,
          start: e.start || '',
          end: e.end || '',
          mins,
          formattedDuration: formatDuration(mins),
          startLocation: it.geo.startLocation,
          endLocation: it.geo.endLocation,
        };
      });

      const dominantCatEntry = [...catTotals.entries()].sort((a, b) => b[1] - a[1])[0];
      const dominantCatId = dominantCatEntry && dominantCatEntry[0] !== '__uncategorized__'
        ? dominantCatEntry[0]
        : null;
      const dominantCat = dominantCatId ? categoryMap.get(dominantCatId) : null;
      const color = dominantCat?.color || (seg.kind === 'move' ? '#8B93A1' : '#3F7068');
      const primaryCategoryLabel = dominantCat?.label || 'Sans catégorie';

      const activitiesSummary = [...actSummaryMap.values()].map(item => ({
        ...item,
        formattedTotal: formatDuration(item.totalMins),
      }));
      const activitiesTitle = activitiesSummary
        .map(a => (a.count > 1 ? `${a.name} (${a.count}×)` : a.name))
        .join(' → ');

      const anchorLiteral = toLatLngLiteral(seg.anchor);
      const endLiteral = seg.kind === 'move' ? toLatLngLiteral(seg.endLocation) : null;
      const stepPoints = [];
      if (anchorLiteral) stepPoints.push(anchorLiteral);
      if (endLiteral && (!anchorLiteral || haversineMeters(anchorLiteral, endLiteral) >= minStepMeters)) {
        stepPoints.push(endLiteral);
      }
      for (const pt of stepPoints) {
        pushUniquePoint(pt);
      }

      const kindLabel = seg.kind === 'move' ? 'Déplacement' : 'Sur place';
      const periodId = `day_loc_period_${date}_${idx}_${start}`;
      const coordinatesLabel = seg.anchor ? formatCoordinates(seg.anchor, 4) : '';
      const googleMapsUrl = buildGoogleMapsUrl(seg.anchor, seg.kind === 'move' ? seg.endLocation : null);

      const step = {
        index: idx,
        stepNumber: idx + 1,
        entryId: periodId,
        activity: `${kindLabel} · ${activitiesTitle}`,
        categoryId: dominantCatId,
        categoryLabel: primaryCategoryLabel,
        color,
        date,
        start,
        end,
        mins: totalMins,
        formattedDuration: formatDuration(totalMins),
        startLocation: seg.anchor,
        endLocation: seg.endLocation,
        anchorLocation: seg.anchor,
        points: stepPoints,
        distanceMeters: seg.moveDistance,
        transitionDistanceMeters: 0,
        stepSegmentPath: [...stepPoints],
        pathThroughStep: [...cumulativePath],
        googleMapsUrl,
      };

      const periodObj = {
        id: periodId,
        date,
        periodIndexInDay: idx + 1,
        kind: seg.kind,
        kindLabel,
        start,
        end,
        timeRange: start && end ? `${start}–${end}` : (start || end || ''),
        totalMins,
        formattedTotal: formatDuration(totalMins),
        entriesCount: detailedEntries.length,
        entries: detailedEntries,
        activitiesSummary,
        activitiesTitle,
        primaryCategoryId: dominantCatId,
        primaryCategoryLabel,
        color,
        anchorLocation: seg.anchor,
        endLocation: seg.endLocation,
        coordinatesLabel,
        distanceMeters: seg.moveDistance,
        googleMapsUrl,
        step,
      };

      allPeriods.push(periodObj);
      return periodObj;
    });

    const dayTotalMins = periods.reduce((sum, p) => sum + p.totalMins, 0);
    const stayCount = periods.filter(p => p.kind === 'stay').length;
    const moveCount = periods.filter(p => p.kind === 'move').length;
    let stayToStayJumpsCount = 0;
    for (let i = 1; i < periods.length; i += 1) {
      if (periods[i - 1].kind === 'stay' && periods[i].kind === 'stay') {
        stayToStayJumpsCount += 1;
      }
    }
    const positionChangesCount = moveCount + stayToStayJumpsCount;

    days.push({
      date,
      totalMins: dayTotalMins,
      formattedTotal: formatDuration(dayTotalMins),
      periodsCount: periods.length,
      stayCount,
      positionChangesCount,
      periods,
      steps: periods.map(p => p.step),
    });
  }

  return { days, periods: allPeriods };
}

/**
 * Computes summary coverage statistics for the dashboard map header.
 * Pure function.
 */
export function computeGeoStats({
  allEntries = [],
  periodEntries = [],
  geolocatedPeriodEntries = [],
  clusters = [],
} = {}) {
  const totalPeriodEntries = periodEntries.length;
  const geolocatedPeriodEntriesCount = geolocatedPeriodEntries.length;
  const totalGeolocatedMinutes = geolocatedPeriodEntries.reduce(
    (sum, e) => sum + Math.max(0, Number(e.mins) || 0),
    0
  );
  const coveragePercent = totalPeriodEntries > 0
    ? Math.round((geolocatedPeriodEntriesCount / totalPeriodEntries) * 100)
    : 0;
  const totalAllGeolocatedCount = allEntries.filter(hasEntryGeoLocations).length;

  let startPointsCount = 0;
  let endPointsCount = 0;
  for (const entry of geolocatedPeriodEntries) {
    const { startLocation, endLocation } = resolveEntryGeoLocations(entry);
    if (startLocation) startPointsCount += 1;
    if (endLocation) endPointsCount += 1;
  }

  return {
    totalPeriodEntries,
    geolocatedPeriodEntriesCount,
    totalGeolocatedMinutes,
    formattedGeolocatedTotal: formatDuration(totalGeolocatedMinutes),
    coveragePercent,
    placesCount: clusters.length,
    startPointsCount,
    endPointsCount,
    totalAllGeolocatedCount,
  };
}

/**
 * Computes total distance in meters for a time entry from its GPS locations or start/end points.
 * Pure function.
 */
export function computeEntryDistanceMeters(entry) {
  if (!entry) return 0;
  const geo = resolveEntryGeoLocations(entry);
  const locs = Array.isArray(geo.locations) && geo.locations.length > 0
    ? geo.locations
    : [geo.startLocation, geo.endLocation].filter(Boolean);
  if (locs.length < 2) {
    const start = toLatLngLiteral(geo.startLocation);
    const end = toLatLngLiteral(geo.endLocation);
    if (start && end) return Math.round(haversineMeters(start, end));
    return 0;
  }
  let total = 0;
  for (let i = 0; i < locs.length - 1; i++) {
    const p1 = toLatLngLiteral(locs[i]);
    const p2 = toLatLngLiteral(locs[i + 1]);
    if (p1 && p2) total += haversineMeters(p1, p2);
  }
  return Math.round(total);
}

/**
 * Computes average speed in km/h for a time entry given distance in meters and entry duration.
 * Pure function.
 */
export function computeEntrySpeedKmh(entry, distanceMeters = null) {
  const dist = distanceMeters !== null && Number.isFinite(distanceMeters) ? distanceMeters : computeEntryDistanceMeters(entry);
  if (dist <= 0) return 0;
  const mins = Math.max(0.1, Number(entry?.mins) || 0);
  const hours = mins / 60;
  if (hours <= 0) return 0;
  const km = dist / 1000;
  return Math.round((km / hours) * 10) / 10;
}
