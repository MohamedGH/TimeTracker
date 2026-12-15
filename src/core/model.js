import { migrateCategoryTree } from './category-tree.js';
import { migrateEntriesToCategoryId } from './entry-migration.js';
import { isValidCoordinates, normalizeLocation } from './geo/geo-location.js';
import {
  ENTRY_KINDS,
  isAppObservationEntry,
  normalizeNavigationContext,
  normalizeProvenance,
} from './entry-provenance.js';
import { isValidEntryTagsField, normalizeEntryTagRefs, normalizeTagsList } from './tags.js';
import {
  isValidEntryMilestonesField,
  normalizeEntryMilestones,
  normalizeMilestonesList,
} from './milestones.js';
import {
  isValidReferenceLinksField,
  isValidReferencePhasesField,
  normalizeReferenceLinks,
  normalizeReferencePhases,
} from './reference-times.js';

export const DEFAULT_CATEGORIES = Object.freeze([
  { id: 'travail', label: 'Travail', color: '#4A5A75', parentId: null, builtin: true },
  { id: 'sommeil', label: 'Sommeil', color: '#5B4E7E', parentId: null, builtin: true },
  { id: 'loisirs', label: 'Loisirs', color: '#C98A3D', parentId: null, builtin: true },
  { id: 'sport', label: 'Sport', color: '#5C7A5E', parentId: null, builtin: true },
  { id: 'social', label: 'Social', color: '#B5697A', parentId: null, builtin: true },
  { id: 'transport', label: 'Transport', color: '#8B93A1', parentId: null, builtin: true },
  { id: 'etude', label: 'Étude', color: '#3F7068', parentId: null, builtin: true },
  { id: 'autre', label: 'Autre', color: '#948C7E', parentId: null, builtin: true },
]);

export function slugify(value) {
  return String(value ?? '').trim().toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

export function isValidEntry(entry) {
  return Boolean(entry && typeof entry.id === 'string' && typeof entry.activity === 'string' &&
    (entry.categoryId === null || typeof entry.categoryId === 'string') && typeof entry.date === 'string' &&
    typeof entry.start === 'string' && typeof entry.end === 'string' && Number.isFinite(entry.mins) && entry.mins >= 0 &&
    (entry.durationSecs === undefined || entry.durationSecs === null || (Number.isFinite(Number(entry.durationSecs)) && Number(entry.durationSecs) >= 0)) &&
    (entry.viaTimer === undefined || typeof entry.viaTimer === 'boolean') &&
    (entry.isAsync === undefined || typeof entry.isAsync === 'boolean') &&
    (entry.parallelWith === undefined || entry.parallelWith === null || typeof entry.parallelWith === 'string') &&
    (entry.parallelEntryId === undefined || entry.parallelEntryId === null || typeof entry.parallelEntryId === 'string') &&
    (entry.appUsage === undefined || typeof entry.appUsage === 'boolean') &&
    (entry.entryKind === undefined || entry.entryKind === ENTRY_KINDS.PRIMARY || entry.entryKind === ENTRY_KINDS.APP_OBSERVATION) &&
    (entry.provenance === undefined || entry.provenance === null || (typeof entry.provenance === 'object' && !Array.isArray(entry.provenance))) &&
    (entry.navigationContext === undefined || entry.navigationContext === null || Array.isArray(entry.navigationContext)) &&
    (entry.startLocation === undefined || entry.startLocation === null || isValidCoordinates(entry.startLocation)) &&
    (entry.endLocation === undefined || entry.endLocation === null || isValidCoordinates(entry.endLocation)) &&
    (entry.location === undefined || entry.location === null || isValidCoordinates(entry.location)) &&
    (entry.content === undefined || entry.content === null || typeof entry.content === 'string') &&
    (entry.startContent === undefined || entry.startContent === null || typeof entry.startContent === 'string') &&
    (entry.endContent === undefined || entry.endContent === null || typeof entry.endContent === 'string') &&
    isValidEntryTagsField(entry.tags) &&
    isValidEntryMilestonesField(entry.milestones) &&
    (entry.isReference === undefined || typeof entry.isReference === 'boolean') &&
    isValidReferencePhasesField(entry.referencePhases) &&
    isValidReferenceLinksField(entry.referenceLinks) &&
    (entry.processId === undefined || entry.processId === null || typeof entry.processId === 'string') &&
    (entry.processName === undefined || entry.processName === null || typeof entry.processName === 'string') &&
    (entry.processRunId === undefined || entry.processRunId === null || typeof entry.processRunId === 'string') &&
    (entry.processStepId === undefined || entry.processStepId === null || typeof entry.processStepId === 'string') &&
    (entry.processStepIndex === undefined || entry.processStepIndex === null || (Number.isInteger(Number(entry.processStepIndex)) && Number(entry.processStepIndex) >= 0)));
}

export function normalizeEntries(value, categories = [], legacySubCategories = []) {
  if (!Array.isArray(value)) return [];
  return migrateEntriesToCategoryId(value, categories, legacySubCategories)
    .filter(isValidEntry)
    .map(entry => {
      const normalizedStart = normalizeLocation(entry.startLocation ?? entry.location);
      const normalizedEnd = normalizeLocation(entry.endLocation);
      const content = typeof entry.content === 'string' ? entry.content.trim() : '';
      const startContent = typeof entry.startContent === 'string' ? entry.startContent.trim() : '';
      const endContent = typeof entry.endContent === 'string' ? entry.endContent.trim() : '';
      const parallelWith = entry.isAsync === true && typeof entry.parallelWith === 'string' ? entry.parallelWith.trim() : '';
      const parallelEntryId = entry.isAsync === true && typeof entry.parallelEntryId === 'string' ? entry.parallelEntryId.trim() : '';
      const isObservation = isAppObservationEntry(entry);
      const entryKind = entry.entryKind === ENTRY_KINDS.PRIMARY || entry.entryKind === ENTRY_KINDS.APP_OBSERVATION
        ? entry.entryKind
        : (isObservation ? ENTRY_KINDS.APP_OBSERVATION : undefined);
      const provenance = normalizeProvenance(entry.provenance, {
        defaultKind: entryKind || undefined,
        defaultSource: entry.appUsage === true ? 'app_usage' : undefined,
      });
      const navigationContext = normalizeNavigationContext(entry.navigationContext);
      const hasDurationSecs = entry.durationSecs !== undefined && entry.durationSecs !== null
        && Number.isFinite(Number(entry.durationSecs)) && Number(entry.durationSecs) >= 0;
      const durationSecs = hasDurationSecs ? Math.round(Number(entry.durationSecs)) : null;
      const tags = normalizeEntryTagRefs(entry.tags);
      const milestones = normalizeEntryMilestones(entry.milestones);
      const isReference = entry.isReference === true;
      const referencePhases = isReference ? normalizeReferencePhases(entry.referencePhases) : [];
      const referenceLinks = normalizeReferenceLinks(entry.referenceLinks);
      const {
        location: _rawLocation,
        startLocation: _rawStart,
        endLocation: _rawEnd,
        content: _rawContent,
        startContent: _rawStartContent,
        endContent: _rawEndContent,
        parallelWith: _rawParallelWith,
        parallelEntryId: _rawParallelEntryId,
        entryKind: _rawKind,
        provenance: _rawProvenance,
        navigationContext: _rawNavContext,
        durationSecs: _rawDurationSecs,
        tags: _rawTags,
        milestones: _rawMilestones,
        isReference: _rawIsRef,
        referencePhases: _rawRefPhases,
        referenceLinks: _rawRefLinks,
        ...rest
      } = entry;
      return {
        ...rest,
        activity: entry.activity.trim(),
        categoryId: entry.categoryId ?? null,
        mins: Math.max(0, Number(entry.mins)),
        ...(durationSecs !== null ? { durationSecs } : {}),
        ...(typeof entry.viaTimer === 'boolean' ? { viaTimer: entry.viaTimer } : {}),
        ...(entry.isAsync === true ? { isAsync: true } : {}),
        ...(parallelWith ? { parallelWith } : {}),
        ...(parallelEntryId ? { parallelEntryId } : {}),
        ...(entry.appUsage === true ? { appUsage: true } : {}),
        ...(entryKind ? { entryKind } : {}),
        ...(provenance ? { provenance } : {}),
        ...(navigationContext ? { navigationContext } : {}),
        ...(normalizedStart ? { startLocation: normalizedStart } : {}),
        ...(normalizedEnd ? { endLocation: normalizedEnd } : {}),
        ...(content ? { content } : {}),
        ...(startContent ? { startContent } : {}),
        ...(endContent ? { endContent } : {}),
        ...(tags.length > 0 ? { tags } : {}),
        ...(milestones.length > 0 ? { milestones } : {}),
        ...(isReference ? { isReference: true } : {}),
        ...(referencePhases.length > 0 ? { referencePhases } : {}),
        ...(referenceLinks.length > 0 ? { referenceLinks } : {}),
      };
    });
}

export function normalizeList(value) { return Array.isArray(value) ? value : []; }

export function validateBackup(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Format de sauvegarde invalide.');
  const legacyCategories = normalizeList(data.customCategories);
  const legacySubCategories = normalizeList(data.subCategories);
  const suppliedCategories = Array.isArray(data.categories) ? data.categories : legacyCategories;
  const categories = migrateCategoryTree([...DEFAULT_CATEGORIES, ...suppliedCategories],
    Array.isArray(data.categories) ? [] : legacySubCategories);
  return {
    version: Math.max(2, Number(data.version) || 1),
    entries: normalizeEntries(data.entries, categories, legacySubCategories),
    savedActivities: normalizeList(data.savedActivities),
    categories,
    tags: normalizeTagsList(data.tags),
    milestones: normalizeMilestonesList(data.milestones),
    activityTemplates: normalizeList(data.activityTemplates),
  };
}