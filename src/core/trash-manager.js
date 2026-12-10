/**
 * Trash Manager — Pure functional soft-delete & undelete domain engine for TimeTracker.
 * Supports restoring deleted time entries, saved activities, activity templates, and categories
 * (including cascade-deleted subcategories and prior category assignments), while touching
 * CRDT timestamps so restored items clear older tombstones and sync back across devices.
 */

import { touchItem } from './sync/crdt-merge.js';
import { normalizeSearchText } from './ui-state.js';

export const TRASH_ITEM_KINDS = Object.freeze({
  ENTRY: 'entry',
  ACTIVITY: 'activity',
  TEMPLATE: 'template',
  CATEGORY: 'category',
  TAG: 'tag',
  MILESTONE: 'milestone',
});

export const DEFAULT_MAX_TRASH_ITEMS = 50;
export const DEFAULT_TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

function cloneData(value) {
  if (value === null || value === undefined) return value;
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(value);
    } catch {
      // Fallback below
    }
  }
  return JSON.parse(JSON.stringify(value));
}

function resolveRecordLabel(kind, item, related) {
  if (kind === TRASH_ITEM_KINDS.ENTRY) {
    return String(item?.activity || 'Entrée sans nom').trim();
  }
  if (kind === TRASH_ITEM_KINDS.ACTIVITY) {
    return String(item?.label || item?.name || item?.activity || 'Activité').trim();
  }
  if (kind === TRASH_ITEM_KINDS.TEMPLATE) {
    return String(item?.name || 'Gabarit').trim();
  }
  if (kind === TRASH_ITEM_KINDS.CATEGORY) {
    const base = String(item?.label || 'Catégorie').trim();
    const descCount = Array.isArray(related?.descendants) ? related.descendants.length : 0;
    return descCount > 0 ? `${base} (+${descCount} sous-catégorie${descCount > 1 ? 's' : ''})` : base;
  }
  if (kind === TRASH_ITEM_KINDS.TAG) {
    return String(item?.label || 'Étiquette').trim();
  }
  if (kind === TRASH_ITEM_KINDS.MILESTONE) {
    return String(item?.label || 'Jalon').trim();
  }
  return 'Élément';
}

function resolveRecordSubtitle(kind, item) {
  if (kind === TRASH_ITEM_KINDS.ENTRY) {
    const parts = [item?.date, item?.start && item?.end ? `${item.start}–${item.end}` : null].filter(Boolean);
    return parts.join(' · ');
  }
  if (kind === TRASH_ITEM_KINDS.TEMPLATE) {
    const count = Array.isArray(item?.steps) ? item.steps.length : 0;
    return `${count} étape${count > 1 ? 's' : ''}`;
  }
  if (kind === TRASH_ITEM_KINDS.TAG) {
    return item?.defaultPhase ? `Phase par défaut : ${item.defaultPhase}` : 'Étiquette';
  }
  if (kind === TRASH_ITEM_KINDS.MILESTONE) {
    return item?.defaultPhase ? `Phase par défaut : ${item.defaultPhase}` : 'Jalon';
  }
  return '';
}

/**
 * Creates an immutable trash record for a deleted entity.
 * Pure function: ({ kind, item, related, deletedAt, id }) -> TrashRecord | null
 */
export function createTrashRecord({
  kind,
  item,
  related = null,
  deletedAt = Date.now(),
  id = null,
} = {}) {
  if (!item || typeof item !== 'object' || !Object.values(TRASH_ITEM_KINDS).includes(kind)) {
    return null;
  }

  const safeDeletedAt = Number.isFinite(Number(deletedAt)) && Number(deletedAt) > 0
    ? Number(deletedAt)
    : Date.now();
  const clonedItem = cloneData(item);
  const clonedRelated = related ? cloneData(related) : null;

  return {
    id: id || `trash_${safeDeletedAt}_${Math.random().toString(36).slice(2, 8)}`,
    kind,
    label: resolveRecordLabel(kind, clonedItem, clonedRelated),
    subtitle: resolveRecordSubtitle(kind, clonedItem),
    deletedAt: safeDeletedAt,
    item: clonedItem,
    related: clonedRelated,
  };
}

/**
 * Normalizes, prunes expired entries, and caps trash list length.
 * Pure function: (rawList, options) -> TrashRecord[]
 */
export function normalizeTrashList(
  raw,
  {
    nowMs = Date.now(),
    maxItems = DEFAULT_MAX_TRASH_ITEMS,
    maxAgeMs = DEFAULT_TRASH_RETENTION_MS,
  } = {}
) {
  if (!Array.isArray(raw)) return [];
  const validKinds = new Set(Object.values(TRASH_ITEM_KINDS));
  const seen = new Set();

  return raw
    .filter((rec) => {
      if (!rec || typeof rec !== 'object' || !rec.id || seen.has(rec.id)) return false;
      if (!validKinds.has(rec.kind) || !rec.item || typeof rec.item !== 'object') return false;
      const deletedAt = Number(rec.deletedAt);
      if (!Number.isFinite(deletedAt) || deletedAt <= 0) return false;
      if (maxAgeMs > 0 && (nowMs - deletedAt) > maxAgeMs) return false;
      seen.add(rec.id);
      return true;
    })
    .map((rec) => ({
      ...rec,
      label: String(rec.label || resolveRecordLabel(rec.kind, rec.item, rec.related)),
      subtitle: String(rec.subtitle ?? resolveRecordSubtitle(rec.kind, rec.item)),
      deletedAt: Number(rec.deletedAt),
      item: cloneData(rec.item),
      related: rec.related ? cloneData(rec.related) : null,
    }))
    .sort((a, b) => b.deletedAt - a.deletedAt)
    .slice(0, Math.max(1, maxItems));
}

/**
 * Prepends a new trash record and enforces retention limits.
 * Pure function: (trashList, record, options) -> TrashRecord[]
 */
export function pushTrashRecord(trashList = [], record, options = {}) {
  if (!record || !record.id) {
    return normalizeTrashList(trashList, options);
  }
  const current = Array.isArray(trashList) ? trashList : [];
  return normalizeTrashList([record, ...current], options);
}

/**
 * Prepends multiple trash records and enforces retention limits.
 * Pure function: (trashList, records, options) -> TrashRecord[]
 */
export function pushTrashRecords(trashList = [], records = [], options = {}) {
  const current = Array.isArray(trashList) ? trashList : [];
  const validRecords = Array.isArray(records)
    ? records.filter(rec => rec && rec.id)
    : [];
  if (!validRecords.length) {
    return normalizeTrashList(current, options);
  }
  return normalizeTrashList([...validRecords, ...current], options);
}

/**
 * Permanently removes a record from the trash list.
 * Pure function: (trashList, trashId) -> TrashRecord[]
 */
export function removeTrashRecord(trashList = [], trashId) {
  if (!Array.isArray(trashList) || !trashId) return Array.isArray(trashList) ? trashList : [];
  return trashList.filter(rec => rec?.id !== trashId);
}

/**
 * Permanently removes a group of records from the trash list.
 * Pure function: (trashList, trashIds) -> TrashRecord[]
 */
export function removeTrashRecords(trashList = [], trashIds = []) {
  if (!Array.isArray(trashList)) return [];
  const idSet = new Set(Array.isArray(trashIds) ? trashIds.filter(Boolean) : []);
  if (idSet.size === 0) return trashList;
  return trashList.filter(rec => !idSet.has(rec?.id));
}

/**
 * Filters trash records by kind ('all' | TRASH_ITEM_KINDS) and accent-insensitive text query.
 * Pure function: (trashList, { kindFilter, searchQuery }) -> TrashRecord[]
 */
export function filterTrashRecords(trashList = [], { kindFilter = 'all', searchQuery = '' } = {}) {
  const list = Array.isArray(trashList) ? trashList : [];
  const validKind = kindFilter && kindFilter !== 'all' ? kindFilter : null;
  const normalizedQuery = normalizeSearchText(searchQuery);

  return list.filter((rec) => {
    if (!rec || typeof rec !== 'object') return false;
    if (validKind && rec.kind !== validKind) return false;
    if (normalizedQuery) {
      const kindText = rec.kind === TRASH_ITEM_KINDS.ENTRY
        ? 'entree'
        : rec.kind === TRASH_ITEM_KINDS.ACTIVITY
          ? 'activite'
          : rec.kind === TRASH_ITEM_KINDS.TEMPLATE
            ? 'gabarit'
            : rec.kind === TRASH_ITEM_KINDS.CATEGORY
              ? 'categorie'
              : rec.kind === TRASH_ITEM_KINDS.TAG
                ? 'etiquette'
                : rec.kind === TRASH_ITEM_KINDS.MILESTONE
                  ? 'jalon'
                  : '';
      const haystack = normalizeSearchText([
        rec.label,
        rec.subtitle,
        rec.item?.content,
        kindText,
      ].filter(Boolean).join(' '));
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

/**
 * Returns the most recently deleted trash record, or null.
 * Pure function: (trashList) -> TrashRecord | null
 */
export function findLastTrashRecord(trashList = []) {
  if (!Array.isArray(trashList) || !trashList.length) return null;
  return trashList[0] || null;
}

/**
 * Restores a trash record into the application state slice.
 * Touches updatedAt timestamps via `touchItem` so CRDT merge clears tombstones automatically.
 * Pure function: (stateSlice, trashId, { nowMs }) -> { nextState, restoredRecord }
 */
export function restoreTrashRecord(stateSlice = {}, trashId, { nowMs = Date.now() } = {}) {
  const deletedItems = Array.isArray(stateSlice.deletedItems) ? stateSlice.deletedItems : [];
  const record = trashId
    ? deletedItems.find(rec => rec?.id === trashId) || null
    : findLastTrashRecord(deletedItems);

  if (!record) {
    return {
      nextState: stateSlice,
      restoredRecord: null,
    };
  }

  const remainingTrash = removeTrashRecord(deletedItems, record.id);
  const categories = Array.isArray(stateSlice.categories) ? stateSlice.categories : [];
  const entries = Array.isArray(stateSlice.entries) ? stateSlice.entries : [];
  const activities = Array.isArray(stateSlice.activities) ? stateSlice.activities : [];
  const tags = Array.isArray(stateSlice.tags) ? stateSlice.tags : [];
  const milestones = Array.isArray(stateSlice.milestones) ? stateSlice.milestones : [];
  const activityTemplates = Array.isArray(stateSlice.activityTemplates) ? stateSlice.activityTemplates : [];
  const categoryIdSet = new Set(categories.map(c => c.id));

  if (record.kind === TRASH_ITEM_KINDS.ENTRY) {
    const rawEntry = cloneData(record.item);
    const validCatId = rawEntry.categoryId && categoryIdSet.has(rawEntry.categoryId)
      ? rawEntry.categoryId
      : null;
    const restoredEntry = touchItem({ ...rawEntry, categoryId: validCatId }, nowMs);
    const nextEntries = entries.some(e => e.id === restoredEntry.id)
      ? entries.map(e => (e.id === restoredEntry.id ? restoredEntry : e))
      : [restoredEntry, ...entries];

    return {
      nextState: {
        ...stateSlice,
        entries: nextEntries,
        deletedItems: remainingTrash,
      },
      restoredRecord: record,
    };
  }

  if (record.kind === TRASH_ITEM_KINDS.ACTIVITY) {
    const rawActivity = cloneData(record.item);
    const validCatId = rawActivity.categoryId && categoryIdSet.has(rawActivity.categoryId)
      ? rawActivity.categoryId
      : null;
    const validParentId = rawActivity.parentId && activities.some(a => a.id === rawActivity.parentId)
      ? rawActivity.parentId
      : null;
    const baseRestored = { ...rawActivity, categoryId: validCatId };
    if (validParentId) baseRestored.parentId = validParentId;
    else delete baseRestored.parentId;
    const restoredActivity = touchItem(baseRestored, nowMs);
    const nextActivities = activities.some(a => a.id === restoredActivity.id)
      ? activities.map(a => (a.id === restoredActivity.id ? restoredActivity : a))
      : [...activities, restoredActivity];

    return {
      nextState: {
        ...stateSlice,
        activities: nextActivities,
        deletedItems: remainingTrash,
      },
      restoredRecord: record,
    };
  }

  if (record.kind === TRASH_ITEM_KINDS.TEMPLATE) {
    const rawTemplate = cloneData(record.item);
    const sanitizedSteps = Array.isArray(rawTemplate.steps)
      ? rawTemplate.steps.map((step) => ({
          ...step,
          categoryId: step.categoryId && categoryIdSet.has(step.categoryId) ? step.categoryId : null,
        }))
      : [];
    const restoredTemplate = touchItem({ ...rawTemplate, steps: sanitizedSteps }, nowMs);
    const nextTemplates = activityTemplates.some(t => t.id === restoredTemplate.id)
      ? activityTemplates.map(t => (t.id === restoredTemplate.id ? restoredTemplate : t))
      : [restoredTemplate, ...activityTemplates];

    return {
      nextState: {
        ...stateSlice,
        activityTemplates: nextTemplates,
        deletedItems: remainingTrash,
      },
      restoredRecord: record,
    };
  }

  if (record.kind === TRASH_ITEM_KINDS.CATEGORY) {
    const rootCat = cloneData(record.item);
    const descendants = Array.isArray(record.related?.descendants)
      ? cloneData(record.related.descendants)
      : [];
    const restoredPool = [rootCat, ...descendants];
    const restoredIdSet = new Set(restoredPool.map(c => c.id));
    const availableAfterRestore = new Set([...categoryIdSet, ...restoredIdSet]);

    const touchedCategories = restoredPool.map((cat) => {
      const parentExists = Boolean(cat.parentId && availableAfterRestore.has(cat.parentId));
      return touchItem(
        {
          ...cat,
          parentId: parentExists ? cat.parentId : null,
        },
        nowMs
      );
    });

    const nextCategoriesById = new Map(categories.map(c => [c.id, c]));
    for (const cat of touchedCategories) {
      nextCategoriesById.set(cat.id, cat);
    }
    const nextCategories = [...nextCategoriesById.values()];

    // Re-associate entries/activities whose categoryId was cleared during deletion
    const entryCatMap = record.related?.reassignedEntryCategoryIds || {};
    const nextEntries = entries.map((entry) => {
      const prevCat = entryCatMap[entry.id];
      if (!prevCat || (entry.categoryId ?? null) !== null) return entry;
      return restoredIdSet.has(prevCat) ? touchItem({ ...entry, categoryId: prevCat }, nowMs) : entry;
    });

    const actCatMap = record.related?.reassignedActivityCategoryIds || {};
    const nextActivities = activities.map((act) => {
      const prevCat = actCatMap[act.id];
      if (!prevCat || (act.categoryId ?? null) !== null) return act;
      return restoredIdSet.has(prevCat) ? touchItem({ ...act, categoryId: prevCat }, nowMs) : act;
    });

    return {
      nextState: {
        ...stateSlice,
        categories: nextCategories,
        entries: nextEntries,
        activities: nextActivities,
        deletedItems: remainingTrash,
      },
      restoredRecord: record,
    };
  }

  if (record.kind === TRASH_ITEM_KINDS.TAG) {
    const rawTag = cloneData(record.item);
    const restoredTag = touchItem(rawTag, nowMs);
    const nextTags = tags.some(t => t.id === restoredTag.id)
      ? tags.map(t => (t.id === restoredTag.id ? restoredTag : t))
      : [...tags, restoredTag];

    const restoredEntryRefs = record.related?.removedEntryTagRefs || {};
    const nextEntries = entries.map((entry) => {
      const removedRefs = restoredEntryRefs[entry.id];
      if (!Array.isArray(removedRefs) || !removedRefs.length) return entry;
      const existing = Array.isArray(entry.tags) ? entry.tags : [];
      const merged = [...existing];
      for (const ref of removedRefs) {
        if (!merged.some(r => r.tagId === ref.tagId && r.phase === ref.phase)) {
          merged.push(ref);
        }
      }
      return touchItem({ ...entry, tags: merged }, nowMs);
    });

    return {
      nextState: {
        ...stateSlice,
        tags: nextTags,
        entries: nextEntries,
        deletedItems: remainingTrash,
      },
      restoredRecord: record,
    };
  }

  if (record.kind === TRASH_ITEM_KINDS.MILESTONE) {
    const rawMilestone = cloneData(record.item);
    const restoredMilestone = touchItem(rawMilestone, nowMs);
    const nextMilestones = milestones.some(m => m.id === restoredMilestone.id)
      ? milestones.map(m => (m.id === restoredMilestone.id ? restoredMilestone : m))
      : [...milestones, restoredMilestone];

    const restoredEntryRefs = record.related?.removedEntryMilestoneRefs || {};
    const nextEntries = entries.map((entry) => {
      const removedRefs = restoredEntryRefs[entry.id];
      if (!Array.isArray(removedRefs) || !removedRefs.length) return entry;
      const existing = Array.isArray(entry.milestones) ? entry.milestones : [];
      const merged = [...existing];
      for (const ref of removedRefs) {
        if (!merged.some(r => r.id && ref.id && r.id === ref.id)) {
          merged.push(ref);
        }
      }
      return touchItem({ ...entry, milestones: merged }, nowMs);
    });

    return {
      nextState: {
        ...stateSlice,
        milestones: nextMilestones,
        entries: nextEntries,
        deletedItems: remainingTrash,
      },
      restoredRecord: record,
    };
  }

  return {
    nextState: {
      ...stateSlice,
      deletedItems: remainingTrash,
    },
    restoredRecord: null,
  };
}

const RESTORE_KIND_PRIORITY = Object.freeze({
  [TRASH_ITEM_KINDS.CATEGORY]: 0,
  [TRASH_ITEM_KINDS.TAG]: 1,
  [TRASH_ITEM_KINDS.MILESTONE]: 1,
  [TRASH_ITEM_KINDS.ACTIVITY]: 2,
  [TRASH_ITEM_KINDS.TEMPLATE]: 3,
  [TRASH_ITEM_KINDS.ENTRY]: 4,
});

/**
 * Restores multiple trash records in one pass (categories before entries/activities).
 * Pure function: (stateSlice, trashIds, { nowMs }) -> { nextState, restoredRecords }
 */
export function restoreTrashRecords(stateSlice = {}, trashIds = [], { nowMs = Date.now() } = {}) {
  const uniqueIds = [...new Set(Array.isArray(trashIds) ? trashIds.filter(Boolean) : [])];
  if (!uniqueIds.length) {
    return { nextState: stateSlice, restoredRecords: [] };
  }
  const deletedItems = Array.isArray(stateSlice.deletedItems) ? stateSlice.deletedItems : [];
  const byId = new Map(deletedItems.map(r => [r.id, r]));
  const orderedIds = uniqueIds
    .filter(id => byId.has(id))
    .sort((a, b) => {
      const ra = byId.get(a);
      const rb = byId.get(b);
      const pa = RESTORE_KIND_PRIORITY[ra?.kind] ?? 99;
      const pb = RESTORE_KIND_PRIORITY[rb?.kind] ?? 99;
      return pa - pb;
    });

  let current = stateSlice;
  const restoredRecords = [];
  for (const id of orderedIds) {
    const res = restoreTrashRecord(current, id, { nowMs });
    if (res.restoredRecord) {
      current = res.nextState;
      restoredRecords.push(res.restoredRecord);
    }
  }
  return { nextState: current, restoredRecords };
}

