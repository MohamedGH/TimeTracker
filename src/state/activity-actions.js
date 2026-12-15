/**
 * Pure functional mutations for updating activities and synchronizing
 * matching time entries and active timer references.
 */

import { formatCategoryPath, getDescendants, compareFrenchLabels } from '../core/category-tree.js';
import { getCategoryColor } from '../core/category-palette.js';
import { normalizeSearchText } from '../core/ui-state.js';
import { normalizeSavedActivitySteps } from '../core/saved-activities.js';

export function activityToTemplate(activity, categories = []) {
  if (!activity || typeof activity !== 'object') return null;
  const fallbackCat = activity.categoryId ?? activity.cat ?? null;
  const rawSteps = Array.isArray(activity.steps) ? activity.steps : [];
  const steps = normalizeSavedActivitySteps(
    rawSteps.map(step => ({
      ...step,
      categoryId: step?.categoryId ?? step?.cat ?? fallbackCat,
    })),
    categories
  );
  if (!steps.length) return null;
  const name = String(activity.label ?? activity.name ?? activity.activity ?? '').trim();
  if (!name) return null;
  const actId = activity.id ? String(activity.id) : name.toLowerCase().replace(/\s+/g, '-');
  return {
    id: `activity-tpl:${actId}`,
    sourceActivityId: activity.id || null,
    name,
    steps,
  };
}

function normalizeKey(value) {
  return String(value || '').trim().toLowerCase();
}

function activityLabel(item) {
  return String(item?.label || item?.name || item?.activity || '').trim();
}

function cleanContent(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function findSavedActivityMatch(activities = [], { activityId = null, label = '', categoryId = undefined } = {}) {
  const safe = Array.isArray(activities) ? activities : [];
  if (activityId) {
    const byId = safe.find(item => item?.id === activityId);
    if (byId) return byId;
  }
  const key = normalizeKey(label);
  if (!key) return null;
  if (categoryId !== undefined) {
    const exactCat = safe.find(item =>
      normalizeKey(activityLabel(item)) === key
      && (item.categoryId ?? item.cat ?? null) === (categoryId ?? null)
    );
    if (exactCat) return exactCat;
  }
  return safe.find(item => normalizeKey(activityLabel(item)) === key) || null;
}

export function getActivityChildren(activities = [], parentId = null) {
  const safe = Array.isArray(activities) ? activities : [];
  const targetParent = parentId || null;
  return safe
    .filter(item => (item?.parentId || null) === targetParent)
    .sort((a, b) => compareFrenchLabels(activityLabel(a), activityLabel(b)));
}

export function getActivityRoots(activities = []) {
  const safe = Array.isArray(activities) ? activities : [];
  const ids = new Set(safe.map(item => item?.id).filter(Boolean));
  return safe
    .filter(item => !item?.parentId || !ids.has(item.parentId) || item.parentId === item.id)
    .sort((a, b) => compareFrenchLabels(activityLabel(a), activityLabel(b)));
}

export function getActivityAncestors(activities = [], activityId) {
  const safe = Array.isArray(activities) ? activities : [];
  const byId = new Map(safe.filter(item => item?.id).map(item => [item.id, item]));
  const result = [];
  const visited = new Set([activityId]);
  let current = byId.get(activityId);
  while (current?.parentId && !visited.has(current.parentId)) {
    visited.add(current.parentId);
    const parent = byId.get(current.parentId);
    if (!parent) break;
    result.unshift(parent);
    current = parent;
  }
  return result;
}

export function getActivityDescendants(activities = [], activityId) {
  const safe = Array.isArray(activities) ? activities : [];
  if (!activityId) return [];
  const childrenByParent = new Map();
  for (const item of safe) {
    if (!item?.id) continue;
    const pKey = item.parentId || null;
    if (!childrenByParent.has(pKey)) childrenByParent.set(pKey, []);
    childrenByParent.get(pKey).push(item);
  }
  const result = [];
  const visited = new Set([activityId]);
  const queue = [activityId];
  while (queue.length) {
    const parentId = queue.shift();
    for (const child of childrenByParent.get(parentId) || []) {
      if (!child?.id || visited.has(child.id)) continue;
      visited.add(child.id);
      result.push(child);
      queue.push(child.id);
    }
  }
  return result;
}

export function wouldActivityCreateCycle(activities = [], activityId, newParentId) {
  if (!newParentId) return false;
  if (!activityId) return false;
  if (activityId === newParentId) return true;
  return getActivityDescendants(activities, activityId).some(item => item.id === newParentId);
}

export function formatActivityHierarchyPath(activities = [], activityId, separator = ' › ') {
  const safe = Array.isArray(activities) ? activities : [];
  const self = safe.find(item => item?.id === activityId);
  if (!self) return '';
  return [...getActivityAncestors(safe, activityId), self]
    .map(item => activityLabel(item))
    .filter(Boolean)
    .join(separator);
}

export function deleteSavedActivityState(activities = [], activityId) {
  const safe = Array.isArray(activities) ? activities : [];
  if (!activityId) return safe;
  const target = safe.find(item => item?.id === activityId);
  const fallbackParentId = target?.parentId || null;
  return safe
    .filter(item => item?.id !== activityId)
    .map(item => {
      if ((item?.parentId || null) !== activityId) return item;
      const next = { ...item };
      if (fallbackParentId && fallbackParentId !== item.id) {
        next.parentId = fallbackParentId;
      } else {
        delete next.parentId;
      }
      return next;
    });
}

/**
 * Computes direct and rolled-up durations/counts for every saved activity.
 * Parent activity totalMins = directMins + sum(all descendant sub-activities' directMins).
 * Pure function: ({ activities, entries }) -> Map<string, Rollup>
 */
export function computeActivityRollups({ activities = [], entries = [] } = {}) {
  const safeActivities = Array.isArray(activities) ? activities.filter(item => item?.id) : [];
  const safeEntries = Array.isArray(entries) ? entries : [];

  const byExactKey = new Map();
  const byLabel = new Map();
  for (const act of safeActivities) {
    const lbl = normalizeKey(activityLabel(act));
    if (!lbl) continue;
    const cat = act.categoryId ?? act.cat ?? null;
    const composite = `${cat || ''}::${lbl}`;
    if (!byExactKey.has(composite)) byExactKey.set(composite, act);
    if (!byLabel.has(lbl)) byLabel.set(lbl, act);
  }

  const directStats = new Map(
    safeActivities.map(act => [act.id, { directMins: 0, directCount: 0 }])
  );

  for (const entry of safeEntries) {
    const lbl = normalizeKey(entry?.activity);
    if (!lbl) continue;
    const cat = entry?.categoryId ?? entry?.cat ?? null;
    const matched = byExactKey.get(`${cat || ''}::${lbl}`) || byLabel.get(lbl) || null;
    if (!matched) continue;
    const bucket = directStats.get(matched.id);
    if (!bucket) continue;
    bucket.directMins += Math.max(0, Number(entry?.mins) || 0);
    bucket.directCount += 1;
  }

  const rollups = new Map();
  for (const act of safeActivities) {
    const direct = directStats.get(act.id) || { directMins: 0, directCount: 0 };
    const directChildren = getActivityChildren(safeActivities, act.id);
    const descendants = getActivityDescendants(safeActivities, act.id);
    let subMins = 0;
    let subCount = 0;
    for (const desc of descendants) {
      const descStats = directStats.get(desc.id);
      if (!descStats) continue;
      subMins += descStats.directMins;
      subCount += descStats.directCount;
    }
    const totalMins = direct.directMins + subMins;
    const totalCount = direct.directCount + subCount;
    rollups.set(act.id, {
      id: act.id,
      directMins: direct.directMins,
      directCount: direct.directCount,
      subMins,
      subCount,
      totalMins,
      totalCount,
      directAvgMins: direct.directCount > 0 ? Math.round(direct.directMins / direct.directCount) : null,
      totalAvgMins: totalCount > 0 ? Math.round(totalMins / totalCount) : null,
      childrenCount: directChildren.length,
      descendantsCount: descendants.length,
      hasChildren: directChildren.length > 0,
    });
  }

  return rollups;
}

/**
 * Aggregates recorded timer entries by their owning process and step.
 * Entries without an explicit processId are intentionally excluded: activity-name
 * matching would incorrectly attribute unrelated work to a process.
 */
export function computeProcessUsageRollups({ activities = [], entries = [] } = {}) {
  const processes = (Array.isArray(activities) ? activities : [])
    .filter(activity => activity?.id && Array.isArray(activity.steps) && activity.steps.length > 0);
  const stepOrderByProcess = new Map();
  const result = new Map(processes.map(activity => {
    const stepsByKey = new Map();
    const stepOrder = new Map();
    activity.steps.forEach((step, index) => {
      const key = step.id || ('step:' + index);
      stepOrder.set(key, index);
      stepsByKey.set(key, {
        id: key,
        index,
        activity: String(step.activity || '').trim(),
        totalMins: 0,
        entryCount: 0,
      });
    });
    stepOrderByProcess.set(activity.id, stepOrder);
    return [activity.id, {
      processId: activity.id,
      processName: activityLabel(activity),
      totalMins: 0,
      entryCount: 0,
      runIds: new Set(),
      stepsByKey,
      lastDate: null,
    }];
  }));

  for (const entry of (Array.isArray(entries) ? entries : [])) {
    if (!entry?.processId) continue;
    const rollup = result.get(entry.processId);
    if (!rollup) continue;
    const mins = Math.max(0, Number(entry.mins) || 0);
    rollup.totalMins += mins;
    rollup.entryCount += 1;
    rollup.runIds.add(entry.processRunId || ('entry:' + String(entry.id || rollup.entryCount)));
    if (entry.date && (!rollup.lastDate || entry.date > rollup.lastDate)) rollup.lastDate = entry.date;

    const rawIndex = Number(entry.processStepIndex);
    const stepIndex = Number.isInteger(rawIndex) && rawIndex >= 0 ? rawIndex : Number.MAX_SAFE_INTEGER;
    const configuredIndex = stepOrderByProcess.get(entry.processId)?.get(entry.processStepId);
    const resolvedIndex = Number.isInteger(configuredIndex) ? configuredIndex : stepIndex;
    const stepKey = entry.processStepId || (String(resolvedIndex) + ':' + normalizeKey(entry.activity));
    if (!rollup.stepsByKey.has(stepKey)) {
      rollup.stepsByKey.set(stepKey, {
        id: entry.processStepId || stepKey,
        index: resolvedIndex,
        activity: String(entry.activity || '').trim(),
        totalMins: 0,
        entryCount: 0,
      });
    }
    const step = rollup.stepsByKey.get(stepKey);
    step.totalMins += mins;
    step.entryCount += 1;
  }

  for (const rollup of result.values()) {
    rollup.runCount = rollup.runIds.size;
    rollup.steps = [...rollup.stepsByKey.values()]
      .sort((left, right) => left.index - right.index || left.activity.localeCompare(right.activity, 'fr'));
    delete rollup.runIds;
    delete rollup.stepsByKey;
  }
  return result;
}

/**
 * Updates an activity's label, category, parentId, and optional start/end content across saved activities,
 * time entries, and any matching active timer.
 * Pure function: (stateSlice, editPayload) -> nextStateSlice
 */
export function updateActivityAndEntries(
  { activities = [], entries = [], activeTimer = null } = {},
  {
    activityId = null,
    oldLabel = '',
    oldCategoryId = null,
    newLabel,
    newCategoryId = null,
    newParentId = undefined,
    content = undefined,
    startContent = undefined,
    endContent = undefined,
    steps = undefined,
  } = {}
) {
  const trimmedLabel = String(newLabel ?? '').trim();
  if (!trimmedLabel) {
    throw new Error('Le nom de l’activité ne peut pas être vide.');
  }

  const oldKey = normalizeKey(oldLabel);
  const oldCat = oldCategoryId || null;
  const nextCat = newCategoryId || null;
  const hasContentUpdate = content !== undefined;
  const hasStartContentUpdate = startContent !== undefined;
  const hasEndContentUpdate = endContent !== undefined;
  const hasStepsUpdate = steps !== undefined;
  const nextContent = hasContentUpdate ? cleanContent(content) : undefined;
  const nextStartContent = hasStartContentUpdate ? cleanContent(startContent) : undefined;
  const nextEndContent = hasEndContentUpdate ? cleanContent(endContent) : undefined;
  const nextSteps = hasStepsUpdate ? normalizeSavedActivitySteps(steps) : undefined;

  const hasParentUpdate = newParentId !== undefined;
  const resolvedParentId = hasParentUpdate
    ? (newParentId ? String(newParentId).trim() : null)
    : undefined;
  if (hasParentUpdate && activityId && resolvedParentId && wouldActivityCreateCycle(activities, activityId, resolvedParentId)) {
    throw new Error('Une activité ne peut pas être placée dans l’une de ses sous-activités.');
  }

  let matchedSaved = false;
  const updatedActivities = (Array.isArray(activities) ? activities : []).map(item => {
    const itemCat = item.categoryId ?? item.cat ?? null;
    const isIdMatch = Boolean(activityId && item.id === activityId);
    const isNameCatMatch = Boolean(
      oldKey
      && normalizeKey(activityLabel(item)) === oldKey
      && itemCat === oldCat
    );

    if (isIdMatch || isNameCatMatch) {
      matchedSaved = true;
      const updated = {
        ...item,
        label: trimmedLabel,
        categoryId: nextCat,
      };
      if (hasParentUpdate) {
        if (resolvedParentId && resolvedParentId !== item.id) {
          updated.parentId = resolvedParentId;
        } else {
          delete updated.parentId;
        }
      }
      if (hasContentUpdate) {
        if (nextContent) updated.content = nextContent;
        else delete updated.content;
      }
      if (hasStartContentUpdate) {
        if (nextStartContent) updated.startContent = nextStartContent;
        else delete updated.startContent;
      }
      if (hasEndContentUpdate) {
        if (nextEndContent) updated.endContent = nextEndContent;
        else delete updated.endContent;
      }
      if (hasStepsUpdate) {
        if (nextSteps.length > 0) updated.steps = nextSteps;
        else delete updated.steps;
      }
      return updated;
    }
    return item;
  });

  // Deduplicate saved activities if renaming merged two entries in the same category
  const seen = new Set();
  const nextActivities = [];
  for (const item of updatedActivities) {
    const key = `${normalizeKey(activityLabel(item))}::${item.categoryId ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    nextActivities.push(item);
  }

  // If the activity was only from entries and wasn't in saved activities yet, keep entries updated;
  // don't force-create a saved activity unless one existed, or keep behavior predictable.
  const matchKey = oldKey || (matchedSaved ? normalizeKey(activityLabel(activities.find(a => a.id === activityId))) : '');

  const nextEntries = (Array.isArray(entries) ? entries : []).map(entry => {
    const entryKey = normalizeKey(entry.activity);
    const entryCat = entry.categoryId ?? null;
    if (matchKey && entryKey === matchKey && entryCat === oldCat) {
      return {
        ...entry,
        activity: trimmedLabel,
        categoryId: nextCat,
      };
    }
    return entry;
  });

  let nextActiveTimer = activeTimer;
  if (
    activeTimer
    && matchKey
    && normalizeKey(activeTimer.activity) === matchKey
    && (activeTimer.categoryId ?? activeTimer.cat ?? null) === oldCat
  ) {
    nextActiveTimer = {
      ...activeTimer,
      activity: trimmedLabel,
      categoryId: nextCat,
    };
    if (hasContentUpdate) {
      if (nextContent) nextActiveTimer.content = nextContent;
      else delete nextActiveTimer.content;
    }
    if (hasStartContentUpdate) {
      if (nextStartContent) nextActiveTimer.startContent = nextStartContent;
      else delete nextActiveTimer.startContent;
    }
    if (hasEndContentUpdate) {
      if (nextEndContent) nextActiveTimer.endContent = nextEndContent;
      else delete nextActiveTimer.endContent;
    }
  }

  return {
    activities: nextActivities,
    entries: nextEntries,
    activeTimer: nextActiveTimer,
  };
}

/**
 * Defines or updates persistent content on a saved activity (creating the saved record
 * if needed when any content is non-empty) and synchronizes any matching active timer.
 */
export function upsertActivityContent(
  { activities = [], entries = [], activeTimer = null } = {},
  {
    activityId = null,
    label = '',
    categoryId = null,
    content = undefined,
    startContent = undefined,
    endContent = undefined,
  } = {}
) {
  const safeActivities = Array.isArray(activities) ? activities : [];
  const trimmedLabel = String(label || '').trim();
  if (!trimmedLabel) {
    return { activities: safeActivities, entries, activeTimer };
  }

  const matched = findSavedActivityMatch(safeActivities, {
    activityId,
    label: trimmedLabel,
    categoryId,
  });

  if (matched) {
    return updateActivityAndEntries(
      { activities: safeActivities, entries, activeTimer },
      {
        activityId: matched.id,
        oldLabel: activityLabel(matched),
        oldCategoryId: matched.categoryId ?? matched.cat ?? null,
        newLabel: activityLabel(matched) || trimmedLabel,
        newCategoryId: matched.categoryId ?? matched.cat ?? categoryId ?? null,
        content,
        startContent,
        endContent,
      }
    );
  }

  const nextContent = cleanContent(content);
  const nextStart = cleanContent(startContent);
  const nextEnd = cleanContent(endContent);
  if (!nextContent && !nextStart && !nextEnd) {
    return { activities: safeActivities, entries, activeTimer };
  }

  const newRecord = {
    id: crypto.randomUUID(),
    label: trimmedLabel,
    categoryId: categoryId ?? null,
    useCount: 1,
    lastUsedAt: new Date().toISOString(),
    ...(nextContent ? { content: nextContent } : {}),
    ...(nextStart ? { startContent: nextStart } : {}),
    ...(nextEnd ? { endContent: nextEnd } : {}),
  };

  let nextActiveTimer = activeTimer;
  if (
    activeTimer
    && normalizeKey(activeTimer.activity) === normalizeKey(trimmedLabel)
    && (activeTimer.categoryId ?? activeTimer.cat ?? null) === (categoryId ?? null)
  ) {
    nextActiveTimer = {
      ...activeTimer,
      ...(content !== undefined ? (nextContent ? { content: nextContent } : {}) : {}),
      ...(startContent !== undefined ? (nextStart ? { startContent: nextStart } : {}) : {}),
      ...(endContent !== undefined ? (nextEnd ? { endContent: nextEnd } : {}) : {}),
    };
    if (content !== undefined && !nextContent) delete nextActiveTimer.content;
    if (startContent !== undefined && !nextStart) delete nextActiveTimer.startContent;
    if (endContent !== undefined && !nextEnd) delete nextActiveTimer.endContent;
  }

  return {
    activities: [...safeActivities, newRecord],
    entries,
    activeTimer: nextActiveTimer,
  };
}

/**
 * Ensures a saved activity exists when creating a session/timer (if missing),
 * optionally persisting associated permanent/start/end content.
 */
export function ensureSavedActivity(
  { activities = [], entries = [], activeTimer = null } = {},
  {
    activityId = null,
    label = '',
    categoryId = null,
    content = undefined,
    startContent = undefined,
    endContent = undefined,
    rememberContent = true,
    durationMins = null,
  } = {}
) {
  const safeActivities = Array.isArray(activities) ? activities : [];
  const trimmedLabel = String(label || '').trim();
  if (!trimmedLabel) {
    return { activities: safeActivities, entries, activeTimer, created: false, activity: null };
  }

  const matched = findSavedActivityMatch(safeActivities, {
    activityId,
    label: trimmedLabel,
    categoryId,
  });

  if (matched) {
    const nextContent = cleanContent(content);
    const nextStart = cleanContent(startContent);
    const nextEnd = cleanContent(endContent);
    if (rememberContent && (nextContent || nextStart || nextEnd)) {
      const updated = updateActivityAndEntries(
        { activities: safeActivities, entries, activeTimer },
        {
          activityId: matched.id,
          oldLabel: activityLabel(matched),
          oldCategoryId: matched.categoryId ?? matched.cat ?? null,
          newLabel: activityLabel(matched) || trimmedLabel,
          newCategoryId: matched.categoryId ?? matched.cat ?? categoryId ?? null,
          ...(nextContent ? { content: nextContent } : {}),
          ...(nextStart ? { startContent: nextStart } : {}),
          ...(nextEnd ? { endContent: nextEnd } : {}),
        }
      );
      const updatedAct = updated.activities.find(a => a.id === matched.id) || matched;
      return { ...updated, created: false, activity: updatedAct };
    }
    return { activities: safeActivities, entries, activeTimer, created: false, activity: matched };
  }

  const nextContent = rememberContent ? cleanContent(content) : '';
  const nextStart = rememberContent ? cleanContent(startContent) : '';
  const nextEnd = rememberContent ? cleanContent(endContent) : '';

  const newRecord = {
    id: crypto.randomUUID(),
    label: trimmedLabel,
    categoryId: categoryId ?? null,
    useCount: 1,
    lastUsedAt: new Date().toISOString(),
    avgDurationMins: Number.isFinite(durationMins) && durationMins > 0 ? Math.round(durationMins) : null,
    ...(nextContent ? { content: nextContent } : {}),
    ...(nextStart ? { startContent: nextStart } : {}),
    ...(nextEnd ? { endContent: nextEnd } : {}),
  };

  let nextActiveTimer = activeTimer;
  if (
    rememberContent
    && (nextContent || nextStart || nextEnd)
    && activeTimer
    && normalizeKey(activeTimer.activity) === normalizeKey(trimmedLabel)
    && (activeTimer.categoryId ?? activeTimer.cat ?? null) === (categoryId ?? null)
  ) {
    nextActiveTimer = {
      ...activeTimer,
      ...(nextContent ? { content: nextContent } : {}),
      ...(nextStart ? { startContent: nextStart } : {}),
      ...(nextEnd ? { endContent: nextEnd } : {}),
    };
  }

  return {
    activities: [...safeActivities, newRecord],
    entries,
    activeTimer: nextActiveTimer,
    created: true,
    activity: newRecord,
  };
}

/**
 * Moves an activity (and its matching entries / active timer) to another category.
 * Pure function: (stateSlice, movePayload) -> nextStateSlice
 */
export function moveActivity(
  stateSlice = {},
  {
    activityId = null,
    label = '',
    oldCategoryId = null,
    newCategoryId = null,
  } = {}
) {
  const sourceCat = oldCategoryId || null;
  const targetCat = newCategoryId || null;
  if (sourceCat === targetCat) {
    return {
      activities: Array.isArray(stateSlice.activities) ? stateSlice.activities : [],
      entries: Array.isArray(stateSlice.entries) ? stateSlice.entries : [],
      activeTimer: stateSlice.activeTimer ?? null,
    };
  }

  return updateActivityAndEntries(stateSlice, {
    activityId,
    oldLabel: label,
    oldCategoryId: sourceCat,
    newLabel: label,
    newCategoryId: targetCat,
  });
}

function maxIsoTimestamp(a, b) {
  if (!a) return b || null;
  if (!b) return a || null;
  return String(a) >= String(b) ? a : b;
}

function mergeActivityMetadata(primary, secondary) {
  const countA = Number.isFinite(Number(primary?.useCount)) ? Math.max(0, Number(primary.useCount)) : 0;
  const countB = Number.isFinite(Number(secondary?.useCount)) ? Math.max(0, Number(secondary.useCount)) : 0;
  const avgA = Number(primary?.avgDurationMins);
  const avgB = Number(secondary?.avgDurationMins);
  let avgDurationMins = primary?.avgDurationMins ?? secondary?.avgDurationMins ?? null;
  if (Number.isFinite(avgA) && avgA > 0 && Number.isFinite(avgB) && avgB > 0 && (countA + countB) > 0) {
    avgDurationMins = Math.round(((avgA * countA) + (avgB * countB)) / (countA + countB));
  } else if (Number.isFinite(avgA) && avgA > 0) {
    avgDurationMins = avgA;
  } else if (Number.isFinite(avgB) && avgB > 0) {
    avgDurationMins = avgB;
  }

  const content = cleanContent(primary?.content) || cleanContent(secondary?.content);
  const startContent = cleanContent(primary?.startContent) || cleanContent(secondary?.startContent);
  const endContent = cleanContent(primary?.endContent) || cleanContent(secondary?.endContent);
  const mergedSteps = Array.isArray(primary?.steps) && primary.steps.length
    ? primary.steps
    : (Array.isArray(secondary?.steps) && secondary.steps.length ? secondary.steps : []);

  return {
    useCount: Math.max(1, countA + countB),
    lastUsedAt: maxIsoTimestamp(primary?.lastUsedAt, secondary?.lastUsedAt),
    avgDurationMins,
    ...(content ? { content } : {}),
    ...(startContent ? { startContent } : {}),
    ...(endContent ? { endContent } : {}),
    ...(mergedSteps.length > 0 ? { steps: mergedSteps } : {}),
  };
}

function buildCategoryPathLabel(categories, categoryId) {
  if (!categoryId) return 'Sans catégorie';
  const byId = new Map((Array.isArray(categories) ? categories : []).map(c => [c.id, c]));
  const parts = [];
  const visited = new Set();
  let cursor = byId.get(categoryId);
  while (cursor && !visited.has(cursor.id)) {
    visited.add(cursor.id);
    parts.unshift(cursor.label);
    cursor = cursor.parentId ? byId.get(cursor.parentId) : null;
  }
  return parts.length ? parts.join(' › ') : 'Sans catégorie';
}

export function buildActivityCompositeKey(label, categoryId = null) {
  return `${categoryId || ''}::${normalizeKey(label)}`;
}

/**
 * Collects all distinct activities across saved activities and logged entries,
 * keyed by (categoryId, normalizedLabel), for selection in merge/management UIs.
 * Pure function: ({ activities, entries, categories }) -> Array<MergeableActivity>
 */
export function collectMergeableActivities({
  activities = [],
  entries = [],
  categories = [],
} = {}) {
  const categoryIds = new Set((Array.isArray(categories) ? categories : []).map(c => c.id));
  const byKey = new Map();

  for (const act of (Array.isArray(activities) ? activities : [])) {
    const label = activityLabel(act);
    if (!label) continue;
    const rawCat = act.categoryId ?? act.cat ?? null;
    const categoryId = rawCat && categoryIds.has(rawCat) ? rawCat : null;
    const key = buildActivityCompositeKey(label, categoryId);
    if (!byKey.has(key)) {
      byKey.set(key, {
        key,
        activityId: act.id || null,
        label,
        categoryId,
        categoryPath: buildCategoryPathLabel(categories, categoryId),
        entryCount: 0,
        useCount: Number.isFinite(Number(act.useCount)) ? Math.max(0, Number(act.useCount)) : 1,
        isSaved: true,
      });
    }
  }

  for (const entry of (Array.isArray(entries) ? entries : [])) {
    const label = String(entry?.activity || '').trim();
    if (!label) continue;
    const rawCat = entry.categoryId ?? null;
    const categoryId = rawCat && categoryIds.has(rawCat) ? rawCat : null;
    const key = buildActivityCompositeKey(label, categoryId);
    const existing = byKey.get(key);
    if (existing) {
      existing.entryCount += 1;
      continue;
    }
    byKey.set(key, {
      key,
      activityId: null,
      label,
      categoryId,
      categoryPath: buildCategoryPathLabel(categories, categoryId),
      entryCount: 1,
      useCount: 1,
      isSaved: false,
    });
  }

  return [...byKey.values()].sort((a, b) => (
    compareFrenchLabels(a.label, b.label)
    || compareFrenchLabels(a.categoryPath, b.categoryPath)
  ));
}

function resolveMergeEndpoint(endpoint, activities = []) {
  if (!endpoint || typeof endpoint !== 'object') {
    return { activityId: null, label: '', categoryId: null };
  }
  const byId = endpoint.activityId
    ? (Array.isArray(activities) ? activities : []).find(a => a.id === endpoint.activityId)
    : null;
  const label = String(endpoint.label ?? (byId ? activityLabel(byId) : '')).trim();
  const categoryId = endpoint.categoryId !== undefined
    ? (endpoint.categoryId || null)
    : (byId?.categoryId ?? byId?.cat ?? null);
  return {
    activityId: endpoint.activityId || byId?.id || null,
    label,
    categoryId,
  };
}

function matchesActivityTarget(candidateLabel, candidateCat, targetLabel, targetCat) {
  return normalizeKey(candidateLabel) === normalizeKey(targetLabel)
    && (candidateCat || null) === (targetCat || null);
}

/**
 * Validates whether source activity can be merged into target activity.
 * Pure function.
 */
export function validateActivityMerge(activities = [], source = null, target = null) {
  const src = resolveMergeEndpoint(source, activities);
  const dst = resolveMergeEndpoint(target, activities);

  if (!src.label || !dst.label) {
    return {
      valid: false,
      error: 'Veuillez sélectionner une activité source et une activité cible.',
      source: src,
      target: dst,
    };
  }

  const sameLabelAndCat = matchesActivityTarget(src.label, src.categoryId, dst.label, dst.categoryId);
  const distinctSavedIds = Boolean(src.activityId && dst.activityId && src.activityId !== dst.activityId);
  if (sameLabelAndCat && !distinctSavedIds) {
    return {
      valid: false,
      error: 'Veuillez choisir deux activités différentes à fusionner.',
      source: src,
      target: dst,
    };
  }

  return {
    valid: true,
    error: null,
    source: src,
    target: dst,
  };
}

/**
 * Computes a read-only impact summary before merging two activities.
 * Pure function.
 */
export function computeActivityMergeImpact(
  { activities = [], entries = [], activeTimer = null, quickTilesConfig = null } = {},
  { source, target } = {}
) {
  const check = validateActivityMerge(activities, source, target);
  if (!check.valid) {
    return {
      valid: false,
      error: check.error,
      source: check.source,
      target: check.target,
      entriesCount: 0,
      savedActivitiesMerged: 0,
      affectsActiveTimer: false,
      quickTilesCount: 0,
    };
  }

  const { source: src, target: dst } = check;
  const safeEntries = Array.isArray(entries) ? entries : [];
  const safeActivities = Array.isArray(activities) ? activities : [];

  const entriesCount = safeEntries.filter(entry =>
    matchesActivityTarget(entry.activity, entry.categoryId ?? null, src.label, src.categoryId)
  ).length;

  const savedActivitiesMerged = safeActivities.filter(item =>
    (src.activityId && item.id === src.activityId)
    || matchesActivityTarget(activityLabel(item), item.categoryId ?? item.cat ?? null, src.label, src.categoryId)
  ).length;

  const affectsActiveTimer = Boolean(
    activeTimer
    && matchesActivityTarget(
      activeTimer.activity,
      activeTimer.categoryId ?? activeTimer.cat ?? null,
      src.label,
      src.categoryId
    )
  );

  const quickTilesCount = Array.isArray(quickTilesConfig?.slots)
    ? quickTilesConfig.slots.filter(slot =>
        slot?.activity
        && matchesActivityTarget(slot.activity, slot.categoryId ?? null, src.label, src.categoryId)
      ).length
    : 0;

  return {
    valid: true,
    error: null,
    source: src,
    target: dst,
    entriesCount,
    savedActivitiesMerged,
    affectsActiveTimer,
    quickTilesCount,
  };
}

/**
 * Merges a source activity into a target activity across saved activities,
 * time entries, active timer, and Android Quick Tiles configuration.
 * Pure function: (stateSlice, { source, target }) -> nextStateSlice
 */
export function mergeActivitiesState(
  {
    activities = [],
    entries = [],
    activeTimer = null,
    quickTilesConfig = null,
    categories = [],
  } = {},
  { source, target } = {}
) {
  const safeActivities = Array.isArray(activities) ? activities : [];
  const safeEntries = Array.isArray(entries) ? entries : [];
  const safeCategories = Array.isArray(categories) ? categories : [];

  const impact = computeActivityMergeImpact(
    { activities: safeActivities, entries: safeEntries, activeTimer, quickTilesConfig },
    { source, target }
  );
  if (!impact.valid) {
    throw new Error(impact.error);
  }

  const { source: src, target: dst } = impact;

  const nextEntries = safeEntries.map(entry => (
    matchesActivityTarget(entry.activity, entry.categoryId ?? null, src.label, src.categoryId)
      ? {
          ...entry,
          activity: dst.label,
          categoryId: dst.categoryId,
        }
      : entry
  ));

  const isSourceSaved = item =>
    Boolean(src.activityId && item.id === src.activityId)
    || matchesActivityTarget(activityLabel(item), item.categoryId ?? item.cat ?? null, src.label, src.categoryId);

  const isTargetSaved = item =>
    Boolean(dst.activityId && item.id === dst.activityId)
    || matchesActivityTarget(activityLabel(item), item.categoryId ?? item.cat ?? null, dst.label, dst.categoryId);

  const sourceSavedItems = safeActivities.filter(isSourceSaved);
  const targetSavedItem = safeActivities.find(item => isTargetSaved(item) && !sourceSavedItems.some(s => s.id === item.id))
    || safeActivities.find(isTargetSaved)
    || null;

  const mergedMeta = sourceSavedItems.reduce(
    (acc, item) => mergeActivityMetadata(acc, item),
    targetSavedItem || {}
  );

  const nextActivitiesRaw = [];
  const sourceIds = new Set(sourceSavedItems.map(s => s.id));

  if (targetSavedItem) {
    for (const item of safeActivities) {
      if (item.id === targetSavedItem.id) {
        nextActivitiesRaw.push({
          ...item,
          label: dst.label,
          categoryId: dst.categoryId,
          ...mergedMeta,
        });
      } else if (!sourceIds.has(item.id)) {
        nextActivitiesRaw.push(item);
      }
    }
  } else if (sourceSavedItems.length > 0) {
    const primarySource = sourceSavedItems[0];
    for (const item of safeActivities) {
      if (item.id === primarySource.id) {
        nextActivitiesRaw.push({
          ...item,
          label: dst.label,
          categoryId: dst.categoryId,
          ...mergedMeta,
        });
      } else if (!sourceIds.has(item.id)) {
        nextActivitiesRaw.push(item);
      }
    }
  } else {
    nextActivitiesRaw.push(...safeActivities);
  }

  // Reparent any sub-activities that pointed to a merged source activity
  const survivingTargetId = targetSavedItem?.id || sourceSavedItems[0]?.id || null;
  const reparentedActivitiesRaw = nextActivitiesRaw.map(item => {
    if (!item?.parentId || !sourceIds.has(item.parentId)) return item;
    const next = { ...item };
    if (
      survivingTargetId
      && survivingTargetId !== item.id
      && !wouldActivityCreateCycle(nextActivitiesRaw, item.id, survivingTargetId)
    ) {
      next.parentId = survivingTargetId;
    } else {
      delete next.parentId;
    }
    return next;
  });

  // Ensure uniqueness by (normalizedLabel, categoryId, parentId)
  const seenKeys = new Set();
  const nextActivities = [];
  for (const item of reparentedActivitiesRaw) {
    const k = `${buildActivityCompositeKey(activityLabel(item), item.categoryId ?? item.cat ?? null)}::${item.parentId || ''}`;
    if (seenKeys.has(k)) continue;
    seenKeys.add(k);
    nextActivities.push(item);
  }

  const nextActiveTimer = (
    activeTimer
    && matchesActivityTarget(
      activeTimer.activity,
      activeTimer.categoryId ?? activeTimer.cat ?? null,
      src.label,
      src.categoryId
    )
  )
    ? {
        ...activeTimer,
        activity: dst.label,
        categoryId: dst.categoryId,
      }
    : activeTimer;

  const targetCategoryObj = dst.categoryId
    ? safeCategories.find(c => c.id === dst.categoryId) || null
    : null;

  const nextQuickTilesConfig = quickTilesConfig && Array.isArray(quickTilesConfig.slots)
    ? {
        ...quickTilesConfig,
        slots: quickTilesConfig.slots.map(slot => (
          slot?.activity
          && matchesActivityTarget(slot.activity, slot.categoryId ?? null, src.label, src.categoryId)
            ? {
                ...slot,
                activity: dst.label,
                categoryId: dst.categoryId,
                categoryLabel: targetCategoryObj?.label ?? (dst.categoryId ? slot.categoryLabel : null),
                tileLabel: `TimeTracker — ${dst.label}`,
              }
            : slot
        )),
      }
    : quickTilesConfig;

  return {
    activities: nextActivities,
    entries: nextEntries,
    activeTimer: nextActiveTimer,
    quickTilesConfig: nextQuickTilesConfig,
    summary: {
      sourceLabel: src.label,
      sourceCategoryId: src.categoryId,
      targetLabel: dst.label,
      targetCategoryId: dst.categoryId,
      entriesCount: impact.entriesCount,
      savedActivitiesMerged: impact.savedActivitiesMerged,
      affectsActiveTimer: impact.affectsActiveTimer,
      quickTilesCount: impact.quickTilesCount,
    },
  };
}

/**
 * Collects a unified directory of ALL activities (saved catalog + historical entry-only activities),
 * enriched with rollups, fallback start/end/permanent texts from entries, parallel flags,
 * category metadata, and usage dates.
 * Pure function.
 */
export function collectAllActivitiesDirectory({
  activities = [],
  entries = [],
  categories = [],
} = {}) {
  const safeActivities = Array.isArray(activities) ? activities.filter(Boolean) : [];
  const safeEntries = Array.isArray(entries) ? entries.filter(Boolean) : [];
  const safeCategories = Array.isArray(categories) ? categories : [];
  const categoryMap = new Map(safeCategories.map(c => [c.id, c]));
  const rollups = computeActivityRollups({ activities: safeActivities, entries: safeEntries });

  const entryStatsByKey = new Map();
  const entryStatsByLabel = new Map();
  for (const entry of safeEntries) {
    const label = String(entry.activity || '').trim();
    if (!label) continue;
    const rawCat = entry.categoryId ?? null;
    const categoryId = rawCat && categoryMap.has(rawCat) ? rawCat : null;
    const composite = buildActivityCompositeKey(label, categoryId);
    const labelKey = normalizeKey(label);

    const accumulate = (map, mapKey) => {
      if (!map.has(mapKey)) {
        map.set(mapKey, {
          label,
          categoryId,
          entryCount: 0,
          totalMins: 0,
          lastUsedDate: '',
          hasAsyncEntry: false,
          content: '',
          startContent: '',
          endContent: '',
        });
      }
      const bucket = map.get(mapKey);
      bucket.entryCount += 1;
      bucket.totalMins += Math.max(0, Number(entry.mins) || 0);
      if (entry.date && (!bucket.lastUsedDate || entry.date > bucket.lastUsedDate)) {
        bucket.lastUsedDate = entry.date;
      }
      if (entry.isAsync) bucket.hasAsyncEntry = true;
      if (!bucket.content && entry.content) bucket.content = cleanContent(entry.content);
      if (!bucket.startContent && entry.startContent) bucket.startContent = cleanContent(entry.startContent);
      if (!bucket.endContent && entry.endContent) bucket.endContent = cleanContent(entry.endContent);
    };

    accumulate(entryStatsByKey, composite);
    accumulate(entryStatsByLabel, labelKey);
  }

  const matchedEntryKeys = new Set();
  const items = [];

  for (const act of safeActivities) {
    const label = activityLabel(act);
    if (!label) continue;
    const rawCat = act.categoryId ?? act.cat ?? null;
    const categoryId = rawCat && categoryMap.has(rawCat) ? rawCat : null;
    const composite = buildActivityCompositeKey(label, categoryId);
    const labelKey = normalizeKey(label);
    matchedEntryKeys.add(composite);
    const entryStats = entryStatsByKey.get(composite) || entryStatsByLabel.get(labelKey) || null;
    const rollup = rollups.get(act.id) || {
      directMins: 0,
      directCount: 0,
      subMins: 0,
      subCount: 0,
      totalMins: 0,
      totalCount: 0,
      childrenCount: 0,
      descendantsCount: 0,
      hasChildren: false,
    };
    const cat = categoryId ? categoryMap.get(categoryId) : null;
    const categoryPath = categoryId
      ? (formatCategoryPath(safeCategories, categoryId) || cat?.label || 'Catégorie')
      : 'Sans catégorie';
    const hierarchyPath = act.id ? formatActivityHierarchyPath(safeActivities, act.id) : label;
    const content = cleanContent(act.content) || entryStats?.content || '';
    const startContent = cleanContent(act.startContent) || entryStats?.startContent || '';
    const endContent = cleanContent(act.endContent) || entryStats?.endContent || '';
    const lastUsedDate = entryStats?.lastUsedDate
      || (act.lastUsedAt ? String(act.lastUsedAt).slice(0, 10) : '');

    const steps = normalizeSavedActivitySteps(act.steps, safeCategories);
    items.push({
      id: act.id || null,
      key: `saved::${act.id || composite}`,
      label,
      categoryId,
      categoryPath,
      categoryColor: categoryId ? getCategoryColor(cat || categoryId, safeCategories) : '#8B93A1',
      parentId: act.parentId || null,
      hierarchyPath: hierarchyPath || label,
      isSaved: true,
      isAsync: Boolean(act.isAsync || entryStats?.hasAsyncEntry),
      isAsyncDefault: Boolean(act.isAsync),
      defaultTargetMins: Number(act.defaultTargetMins) > 0 ? Math.round(Number(act.defaultTargetMins)) : null,
      steps,
      stepCount: steps.length,
      isProcessTemplate: steps.length > 0,
      useCount: Math.max(Number(act.useCount) || 0, rollup.totalCount || 0),
      entryCount: rollup.totalCount,
      totalMins: rollup.totalMins,
      directMins: rollup.directMins,
      subMins: rollup.subMins,
      lastUsedDate,
      content,
      startContent,
      endContent,
      raw: act,
      rollup,
    });
  }

  for (const [composite, stats] of entryStatsByKey.entries()) {
    if (matchedEntryKeys.has(composite)) continue;
    const cat = stats.categoryId ? categoryMap.get(stats.categoryId) : null;
    const categoryPath = stats.categoryId
      ? (formatCategoryPath(safeCategories, stats.categoryId) || cat?.label || 'Catégorie')
      : 'Sans catégorie';
    items.push({
      id: null,
      key: `history::${composite}`,
      label: stats.label,
      categoryId: stats.categoryId,
      categoryPath,
      categoryColor: stats.categoryId ? getCategoryColor(cat || stats.categoryId, safeCategories) : '#8B93A1',
      parentId: null,
      hierarchyPath: stats.label,
      isSaved: false,
      isAsync: Boolean(stats.hasAsyncEntry),
      isAsyncDefault: false,
      defaultTargetMins: null,
      useCount: stats.entryCount,
      entryCount: stats.entryCount,
      totalMins: stats.totalMins,
      directMins: stats.totalMins,
      subMins: 0,
      lastUsedDate: stats.lastUsedDate,
      content: stats.content,
      startContent: stats.startContent,
      endContent: stats.endContent,
      raw: null,
      rollup: {
        directMins: stats.totalMins,
        directCount: stats.entryCount,
        subMins: 0,
        subCount: 0,
        totalMins: stats.totalMins,
        totalCount: stats.entryCount,
        childrenCount: 0,
        descendantsCount: 0,
        hasChildren: false,
      },
    });
  }

  return items.sort((a, b) => (
    compareFrenchLabels(a.label, b.label)
    || compareFrenchLabels(a.hierarchyPath, b.hierarchyPath)
  ));
}

/**
 * Filters and sorts items produced by collectAllActivitiesDirectory according to user filters.
 * Pure function.
 */
export function filterActivitiesDirectory(
  items = [],
  {
    query = '',
    categoryFilter = 'all',
    modeFilter = 'all', // 'all' | 'parallel' | 'standard'
    contentFilter = 'all', // 'all' | 'with-start-end' | 'with-any-content'
    originFilter = 'all', // 'all' | 'saved' | 'history'
    sortBy = 'hierarchy', // 'hierarchy' | 'duration' | 'count' | 'recent' | 'alpha'
    categories = [],
  } = {}
) {
  const safeItems = Array.isArray(items) ? items : [];
  const safeCategories = Array.isArray(categories) ? categories : [];
  const q = normalizeSearchText(query);

  let allowedCategoryIds = null;
  if (categoryFilter && categoryFilter !== 'all' && categoryFilter !== '__uncategorized__') {
    const descIds = getDescendants(safeCategories, categoryFilter).map(c => c.id);
    allowedCategoryIds = new Set([categoryFilter, ...descIds]);
  }

  const filtered = safeItems.filter((item) => {
    if (!item) return false;

    if (originFilter === 'saved' && !item.isSaved) return false;
    if (originFilter === 'history' && item.isSaved) return false;

    if (categoryFilter === '__uncategorized__') {
      if (item.categoryId) return false;
    } else if (allowedCategoryIds) {
      if (!item.categoryId || !allowedCategoryIds.has(item.categoryId)) return false;
    }

    if (modeFilter === 'parallel' && !item.isAsync) return false;
    if (modeFilter === 'standard' && item.isAsync) return false;

    if (contentFilter === 'with-start-end' && !item.startContent && !item.endContent) return false;
    if (contentFilter === 'with-any-content' && !item.content && !item.startContent && !item.endContent) return false;

    if (q) {
      const haystack = normalizeSearchText([
        item.label,
        item.categoryPath,
        item.hierarchyPath,
        item.content,
        item.startContent,
        item.endContent,
      ].filter(Boolean).join(' '));
      if (!haystack.includes(q)) return false;
    }

    return true;
  });

  if (sortBy === 'duration') {
    filtered.sort((a, b) => b.totalMins - a.totalMins || b.entryCount - a.entryCount || compareFrenchLabels(a.label, b.label));
  } else if (sortBy === 'count') {
    filtered.sort((a, b) => b.entryCount - a.entryCount || b.totalMins - a.totalMins || compareFrenchLabels(a.label, b.label));
  } else if (sortBy === 'recent') {
    filtered.sort((a, b) => (b.lastUsedDate || '').localeCompare(a.lastUsedDate || '') || b.entryCount - a.entryCount || compareFrenchLabels(a.label, b.label));
  } else if (sortBy === 'alpha' || sortBy === 'hierarchy') {
    filtered.sort((a, b) => compareFrenchLabels(a.label, b.label) || compareFrenchLabels(a.hierarchyPath, b.hierarchyPath));
  }

  return filtered;
}


