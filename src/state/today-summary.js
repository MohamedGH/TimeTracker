import { filterEntriesByPeriod, formatDuration } from '../core/statistics.js';
import { today } from '../core/time.js';
import { elapsedSeconds } from '../core/timer.js';
import { normalizeAsyncTimersList, computeAsyncTimerProgress } from './async-timer-actions.js';

function resolveCategoryInfo(categoryId, categoryMap) {
  if (!categoryId) {
    return { id: null, label: 'Sans catégorie', color: '#948C7E' };
  }
  const cat = categoryMap.get(categoryId);
  if (!cat) {
    return { id: categoryId, label: 'Sans catégorie', color: '#948C7E' };
  }
  return {
    id: cat.id,
    label: cat.label || 'Sans catégorie',
    color: cat.color || '#6E7F72',
  };
}

export function buildTodaySummary({
  entries = [],
  categories = [],
  activeTimer = null,
  activeAsyncTimers = [],
  appUsageConfig = null,
  appUsageSession = null,
  refDate = today(),
  nowTs = Date.now(),
} = {}) {
  const categoryList = Array.isArray(categories) ? categories : [];
  const categoryMap = new Map(categoryList.map(c => [c.id, c]));
  const todaySegments = filterEntriesByPeriod(
    Array.isArray(entries) ? entries : [],
    'today',
    refDate
  );

  let recordedMins = 0;
  const byCategory = new Map();
  const byActivity = new Map();

  for (const seg of todaySegments) {
    const mins = Math.max(0, Number(seg.mins) || 0);
    recordedMins += mins;

    const catInfo = resolveCategoryInfo(seg.categoryId ?? seg.cat ?? null, categoryMap);
    const catKey = catInfo.id || '__uncategorized__';
    if (!byCategory.has(catKey)) {
      byCategory.set(catKey, {
        id: catInfo.id,
        label: catInfo.label,
        color: catInfo.color,
        mins: 0,
        count: 0,
      });
    }
    const catBucket = byCategory.get(catKey);
    catBucket.mins += mins;
    catBucket.count += 1;

    const rawName = String(seg.activity || '').trim() || 'Activité';
    const actKey = rawName.toLowerCase();
    if (!byActivity.has(actKey)) {
      byActivity.set(actKey, {
        name: rawName,
        categoryId: catInfo.id,
        categoryLabel: catInfo.label,
        categoryColor: catInfo.color,
        mins: 0,
        count: 0,
        firstStart: seg.start || '',
        latestEnd: seg.end || '',
        latestStartMinutes: Number.isFinite(seg.startMinutes) ? seg.startMinutes : 0,
      });
    }
    const actBucket = byActivity.get(actKey);
    actBucket.mins += mins;
    actBucket.count += 1;
    if (seg.start && (!actBucket.firstStart || seg.start < actBucket.firstStart)) {
      actBucket.firstStart = seg.start;
    }
    const segStartMins = Number.isFinite(seg.startMinutes) ? seg.startMinutes : 0;
    if (segStartMins >= actBucket.latestStartMinutes) {
      actBucket.latestStartMinutes = segStartMins;
      actBucket.latestEnd = seg.end || actBucket.latestEnd;
      actBucket.categoryId = catInfo.id;
      actBucket.categoryLabel = catInfo.label;
      actBucket.categoryColor = catInfo.color;
    }
  }

  const liveItems = [];
  if (activeTimer && (!activeTimer.date || activeTimer.date === refDate)) {
    const secs = elapsedSeconds(activeTimer, nowTs);
    const catInfo = resolveCategoryInfo(activeTimer.categoryId ?? activeTimer.cat ?? null, categoryMap);
    liveItems.push({
      kind: 'primary',
      activity: activeTimer.activity,
      categoryId: catInfo.id,
      categoryLabel: catInfo.label,
      categoryColor: catInfo.color,
      elapsedSecs: secs,
      startTime: activeTimer.startTime || '',
    });
  }

  for (const asyncTimer of normalizeAsyncTimersList(activeAsyncTimers)) {
    if (asyncTimer.date && asyncTimer.date !== refDate) continue;
    const progress = computeAsyncTimerProgress(asyncTimer, nowTs);
    const catInfo = resolveCategoryInfo(asyncTimer.categoryId ?? asyncTimer.cat ?? null, categoryMap);
    liveItems.push({
      kind: 'async',
      id: asyncTimer.id,
      activity: asyncTimer.activity,
      categoryId: catInfo.id,
      categoryLabel: catInfo.label,
      categoryColor: catInfo.color,
      elapsedSecs: progress.elapsedSecs,
      startTime: asyncTimer.startTime || '',
    });
  }

  const appUsageActiveMs = appUsageConfig?.enabled && appUsageSession?.date === refDate
    ? Math.max(0, Number(appUsageSession.activeMs) || 0)
    : 0;
  if (appUsageActiveMs >= 60_000) {
    const catInfo = resolveCategoryInfo(appUsageConfig.categoryId ?? null, categoryMap);
    liveItems.push({
      kind: 'app-usage',
      activity: appUsageConfig.activity || 'Temps actif sur l’application',
      categoryId: catInfo.id,
      categoryLabel: catInfo.label,
      categoryColor: catInfo.color,
      elapsedSecs: Math.floor(appUsageActiveMs / 1000),
      startTime: appUsageSession?.startTime || '',
    });
  }

  const liveActivityKeys = new Set(liveItems.map(item => String(item.activity || '').trim().toLowerCase()));

  const categorySlices = [...byCategory.values()]
    .filter(c => c.mins > 0)
    .sort((a, b) => b.mins - a.mins)
    .map(c => ({
      ...c,
      sharePct: recordedMins > 0 ? Math.round((c.mins / recordedMins) * 1000) / 10 : 0,
      formattedDuration: formatDuration(c.mins),
    }));

  const activityGroups = [...byActivity.values()]
    .sort((a, b) => b.mins - a.mins || b.latestStartMinutes - a.latestStartMinutes)
    .map(item => ({
      ...item,
      sharePct: recordedMins > 0 ? Math.round((item.mins / recordedMins) * 1000) / 10 : 0,
      formattedDuration: formatDuration(item.mins),
      isLive: liveActivityKeys.has(item.name.toLowerCase()),
    }));

  const timeline = [...todaySegments]
    .sort((a, b) => {
      const diffStart = (Number(b.startMinutes) || 0) - (Number(a.startMinutes) || 0);
      if (diffStart !== 0) return diffStart;
      return (Number(b.endMinutes) || 0) - (Number(a.endMinutes) || 0);
    })
    .map(seg => {
      const catInfo = resolveCategoryInfo(seg.categoryId ?? seg.cat ?? null, categoryMap);
      return {
        id: seg.id,
        activity: seg.activity,
        categoryId: catInfo.id,
        categoryLabel: catInfo.label,
        categoryColor: catInfo.color,
        start: seg.start,
        end: seg.end,
        mins: Math.max(0, Number(seg.mins) || 0),
        formattedDuration: formatDuration(seg.mins),
        isAsync: Boolean(seg.isAsync),
        appUsage: Boolean(seg.appUsage),
      };
    });

  return {
    refDate,
    recordedMins,
    formattedRecorded: formatDuration(recordedMins),
    sessionCount: todaySegments.length,
    activityCount: activityGroups.length,
    liveCount: liveItems.length,
    liveItems,
    categorySlices,
    activityGroups,
    timeline,
  };
}
