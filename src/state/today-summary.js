import { filterEntriesByPeriod, formatDuration, getEntryDurationSeconds } from '../core/statistics.js';
import { partitionEntriesByKind, isAppObservationEntry } from '../core/entry-provenance.js';
import { today } from '../core/time.js';
import { elapsedSeconds, computePauseSummary } from '../core/timer.js';
import { normalizeAsyncTimersList, computeAsyncTimerProgress } from './async-timer-actions.js';
import { normalizeEntryTagRefs } from '../core/tags.js';
import { normalizeEntryMilestones } from '../core/milestones.js';
import { normalizeReferenceLinks, normalizeReferencePhases } from '../core/reference-times.js';
import {
  computeActivityRollups,
  getActivityRoots,
  getActivityDescendants,
  findSavedActivityMatch,
} from './activity-actions.js';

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
  activities = [],
  categories = [],
  activeTimer = null,
  activeAsyncTimers = [],
  appUsageConfig = null,
  appUsageSession = null,
  refDate,
  todayDate,
  nowTs,
  nowMs,
} = {}) {
  const resolvedRefDate = refDate || todayDate || today();
  const resolvedNowTs = Number.isFinite(Number(nowTs))
    ? Number(nowTs)
    : (Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now());
  const categoryList = Array.isArray(categories) ? categories : [];
  const activityList = Array.isArray(activities) ? activities : [];
  const categoryMap = new Map(categoryList.map(c => [c.id, c]));
  const activityById = new Map(activityList.filter(a => a?.id).map(a => [a.id, a]));
  const todaySegments = filterEntriesByPeriod(
    Array.isArray(entries) ? entries : [],
    'today',
    resolvedRefDate
  );

  const { primaryEntries: todayPrimarySegments, observationEntries: todayObservationSegments } = partitionEntriesByKind(todaySegments);

  let recordedMins = 0;
  let recordedSecs = 0;
  const observationMins = todayObservationSegments.reduce((sum, seg) => sum + Math.max(0, Number(seg.mins) || 0), 0);
  const byCategory = new Map();
  const byActivity = new Map();

  for (const seg of todayPrimarySegments) {
    const mins = Math.max(0, Number(seg.mins) || 0);
    const secs = getEntryDurationSeconds(seg);
    recordedMins += mins;
    recordedSecs += secs;

    const catInfo = resolveCategoryInfo(seg.categoryId ?? seg.cat ?? null, categoryMap);
    const catKey = catInfo.id || '__uncategorized__';
    if (!byCategory.has(catKey)) {
      byCategory.set(catKey, {
        id: catInfo.id,
        label: catInfo.label,
        color: catInfo.color,
        mins: 0,
        secs: 0,
        count: 0,
      });
    }
    const catBucket = byCategory.get(catKey);
    catBucket.mins += mins;
    catBucket.secs += secs;
    catBucket.count += 1;

    const rawName = String(seg.activity || '').trim() || 'Activité';
    const actKey = rawName.toLowerCase();
    const savedMatch = findSavedActivityMatch(activityList, {
      label: rawName,
      categoryId: catInfo.id,
    });
    const segPauseSummary = computePauseSummary(seg.pauseHistory, { pausedMs: seg.pausedMs });
    if (!byActivity.has(actKey)) {
      const parentAct = savedMatch?.parentId ? activityById.get(savedMatch.parentId) : null;
      byActivity.set(actKey, {
        name: rawName,
        categoryId: catInfo.id,
        categoryLabel: catInfo.label,
        categoryColor: catInfo.color,
        parentId: parentAct?.id || null,
        parentName: parentAct ? String(parentAct.label || parentAct.activity || '').trim() : null,
        mins: 0,
        secs: 0,
        pausedMs: 0,
        pauseCount: 0,
        count: 0,
        firstStart: seg.start || '',
        latestEnd: seg.end || '',
        latestStartMinutes: Number.isFinite(seg.startMinutes) ? seg.startMinutes : 0,
        content: String(savedMatch?.content || seg.content || '').trim(),
        startContent: String(savedMatch?.startContent || seg.startContent || '').trim(),
        endContent: String(savedMatch?.endContent || seg.endContent || '').trim(),
        hasAsync: Boolean(seg.isAsync),
        parallelWith: seg.parallelWith ? String(seg.parallelWith).trim() : '',
      });
    }
    const actBucket = byActivity.get(actKey);
    actBucket.mins += mins;
    actBucket.secs += secs;
    actBucket.pausedMs += segPauseSummary.totalPausedMs;
    actBucket.pauseCount += segPauseSummary.pauseCount;
    actBucket.count += 1;
    if (!actBucket.content && seg.content) actBucket.content = String(seg.content).trim();
    if (!actBucket.startContent && seg.startContent) actBucket.startContent = String(seg.startContent).trim();
    if (!actBucket.endContent && seg.endContent) actBucket.endContent = String(seg.endContent).trim();
    if (seg.isAsync) actBucket.hasAsync = true;
    if (!actBucket.parallelWith && seg.parallelWith) actBucket.parallelWith = String(seg.parallelWith).trim();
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
  if (activeTimer && (!activeTimer.date || activeTimer.date === resolvedRefDate)) {
    const secs = elapsedSeconds(activeTimer, resolvedNowTs);
    const catInfo = resolveCategoryInfo(activeTimer.categoryId ?? activeTimer.cat ?? null, categoryMap);
    liveItems.push({
      kind: 'primary',
      activity: activeTimer.activity,
      categoryId: catInfo.id,
      categoryLabel: catInfo.label,
      categoryColor: catInfo.color,
      elapsedSecs: secs,
      startTime: activeTimer.startTime || '',
      tags: normalizeEntryTagRefs(activeTimer.tags),
      milestones: normalizeEntryMilestones(activeTimer.milestones),
      referenceLinks: normalizeReferenceLinks(activeTimer.referenceLinks),
    });
  }

  for (const asyncTimer of normalizeAsyncTimersList(activeAsyncTimers)) {
    if (asyncTimer.date && asyncTimer.date !== resolvedRefDate) continue;
    const progress = computeAsyncTimerProgress(asyncTimer, resolvedNowTs);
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
      tags: normalizeEntryTagRefs(asyncTimer.tags),
      milestones: normalizeEntryMilestones(asyncTimer.milestones),
      referenceLinks: normalizeReferenceLinks(asyncTimer.referenceLinks),
    });
  }

  const appUsageActiveMs = appUsageConfig?.enabled && appUsageSession?.date === resolvedRefDate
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
    .filter(c => c.mins > 0 || c.secs > 0)
    .sort((a, b) => b.secs - a.secs || b.mins - a.mins)
    .map(c => ({
      ...c,
      sharePct: recordedSecs > 0
        ? Math.round((c.secs / recordedSecs) * 1000) / 10
        : (recordedMins > 0 ? Math.round((c.mins / recordedMins) * 1000) / 10 : 0),
      formattedDuration: formatDuration(c.mins, { durationSecs: c.secs }),
    }));

  const activityGroups = [...byActivity.values()]
    .sort((a, b) => b.secs - a.secs || b.mins - a.mins || b.latestStartMinutes - a.latestStartMinutes)
    .map(item => {
      const pauseSecs = item.pausedMs > 0 ? Math.max(1, Math.floor(item.pausedMs / 1000)) : 0;
      const pauseMins = Math.floor(item.pausedMs / 60000);
      return {
        ...item,
        formattedPauseDuration: item.pausedMs > 0
          ? formatDuration(pauseMins, { durationSecs: pauseSecs })
          : '',
        sharePct: recordedSecs > 0
          ? Math.round((item.secs / recordedSecs) * 1000) / 10
          : (recordedMins > 0 ? Math.round((item.mins / recordedMins) * 1000) / 10 : 0),
        formattedDuration: formatDuration(item.mins, { durationSecs: item.secs }),
        isLive: liveActivityKeys.has(item.name.toLowerCase()),
      };
    });

  const todayRollups = activityList.length > 0
    ? computeActivityRollups({ activities: activityList, entries: todayPrimarySegments })
    : new Map();
  const parentRollups = getActivityRoots(activityList)
    .map((parentAct) => {
      const rollup = todayRollups.get(parentAct.id);
      if (!rollup || !rollup.hasChildren || rollup.totalMins <= 0) return null;
      const catInfo = resolveCategoryInfo(parentAct.categoryId ?? parentAct.cat ?? null, categoryMap);
      const children = getActivityDescendants(activityList, parentAct.id)
        .map((desc) => {
          const descRollup = todayRollups.get(desc.id);
          if (!descRollup || descRollup.directMins <= 0) return null;
          return {
            id: desc.id,
            name: String(desc.label || desc.activity || '').trim(),
            mins: descRollup.directMins,
            count: descRollup.directCount,
            formattedDuration: formatDuration(descRollup.directMins),
          };
        })
        .filter(Boolean);
      return {
        id: parentAct.id,
        name: String(parentAct.label || parentAct.activity || '').trim(),
        categoryId: catInfo.id,
        categoryLabel: catInfo.label,
        categoryColor: catInfo.color,
        directMins: rollup.directMins,
        subMins: rollup.subMins,
        totalMins: rollup.totalMins,
        totalCount: rollup.totalCount,
        formattedDuration: formatDuration(rollup.totalMins),
        sharePct: recordedMins > 0 ? Math.round((rollup.totalMins / recordedMins) * 1000) / 10 : 0,
        children,
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.totalMins - a.totalMins);

  const timeline = [...todaySegments]
    .sort((a, b) => {
      const diffStart = (Number(b.startMinutes) || 0) - (Number(a.startMinutes) || 0);
      if (diffStart !== 0) return diffStart;
      return (Number(b.endMinutes) || 0) - (Number(a.endMinutes) || 0);
    })
    .map(seg => {
      const catInfo = resolveCategoryInfo(seg.categoryId ?? seg.cat ?? null, categoryMap);
      const savedMatch = findSavedActivityMatch(activityList, {
        label: seg.activity,
        categoryId: catInfo.id,
      });
      const segSecs = getEntryDurationSeconds(seg);
      const pauseSum = computePauseSummary(seg.pauseHistory, { pausedMs: seg.pausedMs });
      return {
        id: seg.id,
        date: seg.date || resolvedRefDate,
        endDate: seg.endDate || seg.date || resolvedRefDate,
        activity: seg.activity,
        categoryId: catInfo.id,
        categoryLabel: catInfo.label,
        categoryColor: catInfo.color,
        start: seg.start,
        end: seg.end,
        startMinutes: seg.startMinutes,
        endMinutes: seg.endMinutes,
        mins: Math.max(0, Number(seg.mins) || 0),
        durationSecs: segSecs,
        formattedDuration: formatDuration(seg.mins, { durationSecs: segSecs }),
        pausedMs: pauseSum.totalPausedMs,
        pauseCount: pauseSum.pauseCount,
        pauseHistory: seg.pauseHistory,
        formattedPauseDuration: pauseSum.totalPausedMs > 0
          ? formatDuration(pauseSum.totalPausedMins, { durationSecs: pauseSum.totalPausedSecs })
          : '',
        isAsync: Boolean(seg.isAsync),
        parallelWith: seg.parallelWith ? String(seg.parallelWith).trim() : '',
        appUsage: Boolean(seg.appUsage),
        isAppObservation: isAppObservationEntry(seg),
        content: String(seg.content || savedMatch?.content || '').trim(),
        startContent: String(seg.startContent || savedMatch?.startContent || '').trim(),
        endContent: String(seg.endContent || savedMatch?.endContent || '').trim(),
        tags: normalizeEntryTagRefs(seg.tags),
        milestones: normalizeEntryMilestones(seg.milestones),
        isReference: Boolean(seg.isReference),
        referencePhases: normalizeReferencePhases(seg.referencePhases),
        referenceLinks: normalizeReferenceLinks(seg.referenceLinks),
      };
    });

  return {
    refDate: resolvedRefDate,
    recordedMins,
    recordedSecs,
    formattedRecorded: formatDuration(recordedMins, { durationSecs: recordedSecs }),
    observationMins,
    formattedObservation: formatDuration(observationMins),
    observationCount: todayObservationSegments.length,
    sessionCount: todayPrimarySegments.length,
    activityCount: activityGroups.length,
    liveCount: liveItems.length,
    liveItems,
    categorySlices,
    activityGroups,
    parentRollups,
    timeline,
  };
}
