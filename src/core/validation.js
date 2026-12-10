import { isValidCoordinates } from './geo/geo-location.js';
import { validateCategoryTree } from './category-tree.js';
import { ENTRY_KINDS } from './entry-provenance.js';
import { sanitizeExternalAppUrl } from './saved-activities.js';
import { isValidEntryTagsField, isValidTag } from './tags.js';
import { isValidEntryMilestonesField, isValidMilestone } from './milestones.js';
import { isValidReferenceLinksField, isValidReferencePhasesField } from './reference-times.js';

export const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
export const MAX_IMPORT_ITEMS = 50000;
export const MAX_IMPORT_CATEGORIES = 5000;
export const MAX_IMPORT_TEMPLATES = 5000;
export const MAX_IMPORT_TAGS = 2000;
export const MAX_IMPORT_MILESTONES = 2000;
export const MAX_OBJECT_DEPTH = 32;
export const MAX_DURATION_MINS = 525600;

const FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Iterative object graph safety guard: blocks prototype-pollution keys,
 * excessive nesting depth, and circular object graphs without recursion overflow.
 */
export function hasSafeObjectStructure(root, maxDepth = MAX_OBJECT_DEPTH) {
  if (root === null || typeof root !== 'object') return true;
  const stack = [{ node: root, depth: 0, phase: 'enter' }];
  const ancestors = new Set();

  while (stack.length > 0) {
    const frame = stack.pop();
    const { node, depth, phase } = frame;
    if (node === null || typeof node !== 'object') continue;

    if (phase === 'exit') {
      ancestors.delete(node);
      continue;
    }

    if (depth > maxDepth) return false;
    if (ancestors.has(node)) return false;

    if (!Array.isArray(node)) {
      const ownKeys = Object.getOwnPropertyNames(node);
      for (let i = 0; i < ownKeys.length; i += 1) {
        if (FORBIDDEN_OBJECT_KEYS.has(ownKeys[i])) return false;
      }
    }

    ancestors.add(node);
    stack.push({ node, depth, phase: 'exit' });

    if (Array.isArray(node)) {
      if (node.length > MAX_IMPORT_ITEMS * 2) return false;
      for (let i = node.length - 1; i >= 0; i -= 1) {
        const child = node[i];
        if (child !== null && typeof child === 'object') {
          stack.push({ node: child, depth: depth + 1, phase: 'enter' });
        }
      }
    } else {
      const values = Object.values(node);
      for (let i = values.length - 1; i >= 0; i -= 1) {
        const child = values[i];
        if (child !== null && typeof child === 'object') {
          stack.push({ node: child, depth: depth + 1, phase: 'enter' });
        }
      }
    }
  }

  return true;
}

/** Runtime validation for imported/persisted TimeTracker data. */
export function isString(value) { return typeof value === 'string'; }
export function isFiniteNumber(value) { return typeof value === 'number' && Number.isFinite(value); }
export function isTime(value) { return isString(value) && /^([01]\d|2[0-3]):[0-5]\d$/.test(value); }
export function isDate(value) {
  if (!isString(value) || !/^(\d{4})-(\d{2})-(\d{2})$/.test(value)) return false;
  const [, year, month, day] = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const parsed = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return parsed.getUTCFullYear() === Number(year)
    && parsed.getUTCMonth() === Number(month) - 1
    && parsed.getUTCDate() === Number(day);
}

function isValidProvenanceField(value) {
  if (value === undefined || value === null) return true;
  if (typeof value !== 'object' || Array.isArray(value)) return false;
  if (value.kind !== undefined && value.kind !== ENTRY_KINDS.PRIMARY && value.kind !== ENTRY_KINDS.APP_OBSERVATION) {
    return false;
  }
  if (value.source !== undefined && value.source !== null && (!isString(value.source) || value.source.length > 100)) {
    return false;
  }
  if (value.automatic !== undefined && typeof value.automatic !== 'boolean') return false;
  if (value.appName !== undefined && value.appName !== null && (!isString(value.appName) || value.appName.length > 200)) {
    return false;
  }
  return true;
}

function isValidNavigationContextField(value) {
  if (value === undefined || value === null) return true;
  if (!Array.isArray(value) || value.length > 200) return false;
  return value.every(item => (
    item
    && typeof item === 'object'
    && !Array.isArray(item)
    && (item.url === undefined || item.url === null || (isString(item.url) && item.url.length <= 2048))
    && (item.title === undefined || item.title === null || (isString(item.title) && item.title.length <= 500))
    && (item.domain === undefined || item.domain === null || (isString(item.domain) && item.domain.length <= 255))
    && (item.visitedAt === undefined || item.visitedAt === null || isString(item.visitedAt) || isFiniteNumber(item.visitedAt))
  ));
}

export function isTimeEntry(value) {
  return Boolean(
    value
    && typeof value === 'object'
    && !Array.isArray(value)
    && isString(value.id)
    && value.id.trim().length > 0
    && value.id.length <= 200
    && isString(value.activity)
    && value.activity.length <= 500
    && (value.categoryId === null || (isString(value.categoryId) && value.categoryId.length <= 200))
    && isDate(value.date)
    && (value.endDate === undefined || value.endDate === null || isDate(value.endDate))
    && isTime(value.start)
    && isTime(value.end)
    && isFiniteNumber(value.mins)
    && value.mins >= 0
    && value.mins <= MAX_DURATION_MINS
    && (value.viaTimer === undefined || typeof value.viaTimer === 'boolean')
    && (value.isAsync === undefined || typeof value.isAsync === 'boolean')
    && (value.parallelWith === undefined || value.parallelWith === null || (isString(value.parallelWith) && value.parallelWith.length <= 500))
    && (value.parallelEntryId === undefined || value.parallelEntryId === null || (isString(value.parallelEntryId) && value.parallelEntryId.length <= 200))
    && (value.appUsage === undefined || typeof value.appUsage === 'boolean')
    && (value.entryKind === undefined || value.entryKind === ENTRY_KINDS.PRIMARY || value.entryKind === ENTRY_KINDS.APP_OBSERVATION)
    && isValidProvenanceField(value.provenance)
    && isValidNavigationContextField(value.navigationContext)
    && (value.startLocation === undefined || value.startLocation === null || isValidCoordinates(value.startLocation))
    && (value.endLocation === undefined || value.endLocation === null || isValidCoordinates(value.endLocation))
    && (value.location === undefined || value.location === null || isValidCoordinates(value.location))
    && isValidEntryTagsField(value.tags)
    && isValidEntryMilestonesField(value.milestones)
    && (value.isReference === undefined || typeof value.isReference === 'boolean')
    && isValidReferencePhasesField(value.referencePhases)
    && isValidReferenceLinksField(value.referenceLinks)
  );
}

export function isSavedActivity(value) {
  return Boolean(
    value
    && typeof value === 'object'
    && !Array.isArray(value)
    && isString(value.id)
    && value.id.trim().length > 0
    && value.id.length <= 200
    && isString(value.label)
    && value.label.length <= 500
    && (value.categoryId === null || (isString(value.categoryId) && value.categoryId.length <= 200))
    && (value.parentId === undefined || value.parentId === null || (isString(value.parentId) && value.parentId.length <= 200 && value.parentId !== value.id))
    && (value.isAsync === undefined || typeof value.isAsync === 'boolean')
    && (value.autoLaunchApp === undefined || typeof value.autoLaunchApp === 'boolean')
    && (value.fullscreenContent === undefined || typeof value.fullscreenContent === 'boolean')
    && (
      value.launchAppUrl === undefined
      || value.launchAppUrl === null
      || value.launchAppUrl === ''
      || (isString(value.launchAppUrl) && value.launchAppUrl.length <= 2048 && Boolean(sanitizeExternalAppUrl(value.launchAppUrl)))
    )
    && (
      value.launchAppLabel === undefined
      || value.launchAppLabel === null
      || (isString(value.launchAppLabel) && value.launchAppLabel.length <= 200)
    )
    && (
      value.defaultTargetMins === undefined
      || value.defaultTargetMins === null
      || (isFiniteNumber(value.defaultTargetMins) && value.defaultTargetMins > 0 && value.defaultTargetMins <= MAX_DURATION_MINS)
    )
  );
}

export function isTag(value) {
  return isValidTag(value);
}

export function isMilestone(value) {
  return isValidMilestone(value);
}

export function isCategory(value) {
  return Boolean(
    value
    && typeof value === 'object'
    && !Array.isArray(value)
    && isString(value.id)
    && value.id.trim().length > 0
    && value.id.length <= 200
    && isString(value.label)
    && value.label.length <= 200
    && (value.color === null || (isString(value.color) && value.color.length <= 50))
    && (value.parentId === null || value.parentId === undefined || (isString(value.parentId) && value.parentId.length <= 200 && value.parentId !== value.id))
  );
}

export function isActivityTemplate(value) {
  return Boolean(
    value
    && typeof value === 'object'
    && !Array.isArray(value)
    && isString(value.id)
    && value.id.trim().length > 0
    && value.id.length <= 200
    && isString(value.name)
    && value.name.length <= 300
    && Array.isArray(value.steps)
    && value.steps.length <= 500
    && value.steps.every(step => (
      step
      && typeof step === 'object'
      && !Array.isArray(step)
      && isString(step.activity)
      && step.activity.length <= 500
      && (step.categoryId === null || step.categoryId === undefined || isString(step.categoryId))
      && (step.templateId === null || step.templateId === undefined || (isString(step.templateId) && step.templateId !== value.id))
      && (
        step.targetMins === undefined
        || step.targetMins === null
        || (isFiniteNumber(step.targetMins) && step.targetMins > 0 && step.targetMins <= MAX_DURATION_MINS)
      )
    ))
  );
}

function findDuplicateId(items) {
  const seen = new Set();
  for (const item of items) {
    if (!item || typeof item !== 'object' || !isString(item.id)) continue;
    if (seen.has(item.id)) return item.id;
    seen.add(item.id);
  }
  return null;
}

function validateSavedActivityHierarchy(activities) {
  const byId = new Map(activities.map(a => [a.id, a]));
  for (const activity of activities) {
    if (activity.parentId && !byId.has(activity.parentId)) {
      throw new Error('Hiérarchie d’activités enregistrées invalide.');
    }
    const visited = new Set([activity.id]);
    let current = activity;
    let steps = 0;
    while (current?.parentId) {
      if (visited.has(current.parentId) || steps > activities.length) {
        throw new Error('Cycle détecté dans la hiérarchie des activités enregistrées.');
      }
      visited.add(current.parentId);
      current = byId.get(current.parentId);
      steps += 1;
    }
  }
}

function validateTemplateCycles(templates) {
  const byId = new Map(templates.map(t => [t.id, t]));
  const state = new Map(); // 0/undefined = unvisited, 1 = visiting, 2 = visited

  for (const tpl of templates) {
    if (state.get(tpl.id) === 2) continue;
    const stack = [{ id: tpl.id, phase: 'enter' }];
    while (stack.length > 0) {
      const frame = stack.pop();
      if (frame.phase === 'exit') {
        state.set(frame.id, 2);
        continue;
      }
      const mark = state.get(frame.id) || 0;
      if (mark === 2) continue;
      if (mark === 1) {
        throw new Error('Cycle détecté dans les gabarits d’activité.');
      }
      state.set(frame.id, 1);
      stack.push({ id: frame.id, phase: 'exit' });
      const node = byId.get(frame.id);
      if (!node || !Array.isArray(node.steps)) continue;
      for (const step of node.steps) {
        if (step?.templateId) {
          const nextMark = state.get(step.templateId) || 0;
          if (nextMark === 1) {
            throw new Error('Cycle détecté dans les gabarits d’activité.');
          }
          if (nextMark === 0 && byId.has(step.templateId)) {
            stack.push({ id: step.templateId, phase: 'enter' });
          }
        }
      }
    }
  }
}

export function validateImportData(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Format JSON invalide.');
  if (!hasSafeObjectStructure(value)) throw new Error('Structure JSON non sécurisée.');

  if (value.version !== undefined) {
    const rawVersion = Number(value.version);
    if (!Number.isFinite(rawVersion) || rawVersion < 1 || rawVersion > 100) {
      throw new Error('Version de sauvegarde invalide.');
    }
  }

  const entries = value.entries ?? [];
  const savedActivities = value.savedActivities ?? [];
  const categories = value.categories ?? [];
  const tags = value.tags ?? [];
  const milestones = value.milestones ?? [];
  const activityTemplates = value.activityTemplates ?? [];

  if (!Array.isArray(entries) || entries.length > MAX_IMPORT_ITEMS || !entries.every(isTimeEntry)) {
    throw new Error('Entrées de temps invalides.');
  }
  if (!Array.isArray(savedActivities) || savedActivities.length > MAX_IMPORT_ITEMS || !savedActivities.every(isSavedActivity)) {
    throw new Error('Activités enregistrées invalides.');
  }
  if (!Array.isArray(categories) || categories.length > MAX_IMPORT_CATEGORIES || !categories.every(isCategory)) {
    throw new Error('Catégories invalides.');
  }
  if (!Array.isArray(tags) || tags.length > MAX_IMPORT_TAGS || !tags.every(isTag)) {
    throw new Error('Étiquettes invalides.');
  }
  if (!Array.isArray(milestones) || milestones.length > MAX_IMPORT_MILESTONES || !milestones.every(isMilestone)) {
    throw new Error('Jalons invalides.');
  }
  if (!Array.isArray(activityTemplates) || activityTemplates.length > MAX_IMPORT_TEMPLATES || !activityTemplates.every(isActivityTemplate)) {
    throw new Error('Gabarits d’activité invalides.');
  }

  if (findDuplicateId(categories)) throw new Error('Identifiants de catégories dupliqués.');
  if (findDuplicateId(tags)) throw new Error('Identifiants d’étiquettes dupliqués.');
  if (findDuplicateId(milestones)) throw new Error('Identifiants de jalons dupliqués.');
  if (findDuplicateId(entries)) throw new Error('Identifiants d’entrées dupliqués.');
  if (findDuplicateId(savedActivities)) throw new Error('Identifiants d’activités enregistrées dupliqués.');
  if (findDuplicateId(activityTemplates)) throw new Error('Identifiants de gabarits dupliqués.');

  if (!validateCategoryTree(categories)) {
    throw new Error('Hiérarchie de catégories invalide ou cyclique.');
  }

  const ids = new Set(categories.map(category => category.id));
  if (entries.some(entry => entry.categoryId && !ids.has(entry.categoryId))) throw new Error('Catégorie d’une entrée introuvable.');
  if (savedActivities.some(activity => activity.categoryId && !ids.has(activity.categoryId))) throw new Error('Catégorie d’une activité enregistrée introuvable.');

  validateSavedActivityHierarchy(savedActivities);
  validateTemplateCycles(activityTemplates);

  return {
    version: Math.max(2, Number(value.version) || 1),
    entries,
    savedActivities,
    categories,
    tags,
    milestones,
    activityTemplates,
  };
}
