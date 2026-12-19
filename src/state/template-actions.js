/**
 * Pure functional domain module for Activity Sequence Templates ("Gabarits d'activité").
 * Supports manual creation, extraction from recorded time entries, and sequential timer execution.
 */

import { createTimeEntry } from '../core/time-entry.js';

function normalizeKey(value) {
  return String(value || '').trim().toLowerCase();
}

function generateId() {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function addMinutesToTime(hhmm, offsetMins) {
  const match = String(hhmm || '').match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!match) return { time: '00:00', overflowed: false };
  const base = Number(match[1]) * 60 + Number(match[2]);
  const total = Math.max(0, base + Math.max(0, Math.round(Number(offsetMins) || 0)));
  if (total >= 24 * 60) {
    const wrapped = total % (24 * 60);
    return {
      time: `${String(Math.floor(wrapped / 60)).padStart(2, '0')}:${String(wrapped % 60).padStart(2, '0')}`,
      overflowed: true,
    };
  }
  return {
    time: `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`,
    overflowed: false,
  };
}

/**
 * Normalizes a single template step into canonical form.
 * Pure function.
 */
export function normalizeTemplateStep(step = {}, categories = []) {
  const isSubTemplate = step?.type === 'template' && typeof step?.templateId === 'string' && step.templateId.trim();
  const templateId = isSubTemplate ? step.templateId.trim() : null;
  const activity = String(step?.activity ?? step?.templateName ?? step?.label ?? '').trim();
  const rawCategoryId = isSubTemplate ? null : (step?.categoryId ?? step?.cat ?? null);
  const hasCategories = Array.isArray(categories) && categories.length > 0;
  const categoryIds = hasCategories ? new Set(categories.map(c => c.id)) : null;
  const categoryId = rawCategoryId && (!categoryIds || categoryIds.has(rawCategoryId))
    ? String(rawCategoryId)
    : null;
  const parsedMins = Number(step?.targetMins ?? step?.mins);
  const targetMins = Number.isFinite(parsedMins) && parsedMins > 0
    ? Math.round(parsedMins)
    : null;
  const sourceTemplateId = typeof step?.sourceTemplateId === 'string' && step.sourceTemplateId.trim()
    ? step.sourceTemplateId.trim()
    : null;
  const sourceTemplateName = typeof step?.sourceTemplateName === 'string' && step.sourceTemplateName.trim()
    ? step.sourceTemplateName.trim()
    : null;
  const inclusionMode = step?.inclusionMode === 'optional' || step?.inclusionMode === 'choice'
    ? step.inclusionMode
    : 'required';
  const choiceGroup = inclusionMode === 'choice' && typeof step?.choiceGroup === 'string'
    ? step.choiceGroup.trim()
    : '';

  return {
    id: typeof step?.id === 'string' && step.id ? step.id : generateId(),
    ...(isSubTemplate ? { type: 'template', templateId } : {}),
    activity,
    categoryId,
    targetMins,
    ...(inclusionMode !== 'required' ? { inclusionMode } : {}),
    ...(inclusionMode === 'choice' && choiceGroup ? { choiceGroup } : {}),
    ...(sourceTemplateId ? { sourceTemplateId } : {}),
    ...(sourceTemplateName ? { sourceTemplateName } : {}),
  };
}

/**
 * Normalizes a complete activity template. Returns null if invalid.
 * Pure function.
 */
export function normalizeActivityTemplate(raw, categories = []) {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : null;
  const name = String(raw.name || '').trim();
  const rawSteps = Array.isArray(raw.steps) ? raw.steps : [];
  const steps = rawSteps
    .map(step => normalizeTemplateStep(step, categories))
    .filter(step => Boolean(step.activity));

  if (!id || !name || !steps.length) return null;

  const useCount = Number.isFinite(Number(raw.useCount)) ? Math.max(0, Math.round(Number(raw.useCount))) : 0;
  const updatedAt = Number.isFinite(Number(raw.updatedAt)) && Number(raw.updatedAt) > 0
    ? Number(raw.updatedAt)
    : Date.now();

  return {
    id,
    name,
    steps,
    createdAt: typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : new Date(updatedAt).toISOString(),
    updatedAt,
    useCount,
    lastUsedAt: typeof raw.lastUsedAt === 'string' && raw.lastUsedAt ? raw.lastUsedAt : null,
  };
}

/**
 * Normalizes an array of persisted templates.
 * Pure function.
 */
export function normalizeTemplatesList(list = [], categories = []) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const normalized = normalizeActivityTemplate(item, categories);
    if (!normalized || seen.has(normalized.id)) continue;
    seen.add(normalized.id);
    out.push(normalized);
  }
  return out;
}

/**
 * Normalizes an active template run session.
 * Pure function.
 */
export function normalizeActiveTemplateRun(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const templateId = typeof raw.templateId === 'string' && raw.templateId ? raw.templateId : null;
  const templateName = String(raw.templateName || '').trim();
  const steps = (Array.isArray(raw.steps) ? raw.steps : [])
    .map(step => normalizeTemplateStep(step))
    .filter(step => Boolean(step.activity));
  if (!templateId || !templateName || !steps.length) return null;

  const rawIndex = Number(raw.currentIndex);
  const currentIndex = Number.isInteger(rawIndex) && rawIndex >= 0 && rawIndex < steps.length
    ? rawIndex
    : 0;
  const stepState = raw.stepState === 'ready' ? 'ready' : 'running';
  const completedEntriesCount = Number.isFinite(Number(raw.completedEntriesCount))
    ? Math.max(0, Math.round(Number(raw.completedEntriesCount)))
    : currentIndex;
  const processId = typeof raw.processId === 'string' && raw.processId.trim() ? raw.processId.trim() : null;
  const processName = typeof raw.processName === 'string' && raw.processName.trim() ? raw.processName.trim() : null;
  const processRunId = typeof raw.processRunId === 'string' && raw.processRunId.trim() ? raw.processRunId.trim() : null;

  return {
    templateId,
    templateName,
    currentIndex,
    steps,
    startedAt: typeof raw.startedAt === 'string' && raw.startedAt ? raw.startedAt : new Date().toISOString(),
    stepState,
    completedEntriesCount,
    ...(processId ? { processId } : {}),
    ...(processName ? { processName } : {}),
    ...(processRunId ? { processRunId } : {}),
  };
}

/**
 * Checks whether including `childTemplateId` inside `parentTemplateId` would create a cycle.
 * Pure function.
 */
export function wouldTemplateCreateCycle(templates = [], parentTemplateId, childTemplateId) {
  if (!childTemplateId) return false;
  if (parentTemplateId && parentTemplateId === childTemplateId) return true;
  if (!parentTemplateId) return false;

  const byId = new Map((Array.isArray(templates) ? templates : []).filter(t => t?.id).map(t => [t.id, t]));
  const visited = new Set();
  const stack = [childTemplateId];

  while (stack.length > 0) {
    const currentId = stack.pop();
    if (!currentId || visited.has(currentId)) continue;
    if (currentId === parentTemplateId) return true;
    visited.add(currentId);
    const currentTpl = byId.get(currentId);
    if (!currentTpl || !Array.isArray(currentTpl.steps)) continue;
    for (const step of currentTpl.steps) {
      if (step?.type === 'template' && step.templateId) {
        stack.push(step.templateId);
      }
    }
  }
  return false;
}

/**
 * Recursively flattens a template (expanding nested sub-templates) into executable activity steps.
 * Guards against cycles and deleted references.
 * Pure function.
 */
export function flattenTemplateSteps(
  template,
  allTemplates = [],
  { maxDepth = 16 } = {}
) {
  if (!template || !Array.isArray(template.steps)) return [];
  const byId = new Map((Array.isArray(allTemplates) ? allTemplates : []).filter(t => t?.id).map(t => [t.id, t]));
  if (template.id && !byId.has(template.id)) {
    byId.set(template.id, template);
  }

  const out = [];

  function walk(tpl, lineageIds, pathPrefix, parentMeta = null, depth = 0) {
    if (!tpl || !Array.isArray(tpl.steps) || depth > maxDepth) return;
    for (let idx = 0; idx < tpl.steps.length; idx += 1) {
      const rawStep = tpl.steps[idx];
      const step = normalizeTemplateStep(rawStep);
      const stepKey = step.id || `step_${idx}`;
      const flatId = pathPrefix ? `${pathPrefix}::${stepKey}` : stepKey;
      const selectionMeta = {
        optionalGroupId: parentMeta?.optionalGroupId
          || (step.inclusionMode === 'optional' ? flatId : null),
        optionalLabel: parentMeta?.optionalLabel
          || (step.inclusionMode === 'optional' ? step.activity : null),
        choiceGroup: parentMeta?.choiceGroup
          || (step.inclusionMode === 'choice' ? step.choiceGroup : null),
        choiceOptionId: parentMeta?.choiceOptionId
          || (step.inclusionMode === 'choice' ? flatId : null),
        choiceOptionLabel: parentMeta?.choiceOptionLabel
          || (step.inclusionMode === 'choice' ? step.activity : null),
      };

      if (step.type === 'template' && step.templateId) {
        if (lineageIds.has(step.templateId)) continue;
        const child = byId.get(step.templateId);
        if (!child) continue;
        const nextLineage = new Set(lineageIds);
        nextLineage.add(child.id);
        walk(
          child,
          nextLineage,
          flatId,
          {
            id: child.id,
            name: child.name || step.activity || 'Gabarit',
            sourceTemplateId: child.id,
            sourceTemplateName: child.name || step.activity || 'Gabarit',
            ...selectionMeta,
          },
          depth + 1
        );
      } else if (step.activity) {
        out.push({
          id: flatId,
          activity: step.activity,
          categoryId: step.categoryId ?? null,
          targetMins: step.targetMins ?? null,
          ...(parentMeta?.sourceTemplateId
            ? { sourceTemplateId: parentMeta.sourceTemplateId, sourceTemplateName: parentMeta.sourceTemplateName }
            : {}),
          ...(selectionMeta.optionalGroupId
            ? { optionalGroupId: selectionMeta.optionalGroupId, optionalLabel: selectionMeta.optionalLabel || step.activity }
            : {}),
          ...(selectionMeta.choiceGroup && selectionMeta.choiceOptionId
            ? {
                choiceGroup: selectionMeta.choiceGroup,
                choiceOptionId: selectionMeta.choiceOptionId,
                choiceOptionLabel: selectionMeta.choiceOptionLabel || step.activity,
              }
            : {}),
        });
      }
    }
  }

  const initialLineage = new Set();
  if (template.id) initialLineage.add(template.id);
  walk(template, initialLineage, '', null, 0);
  return out;
}

/**
 * Resolves optional and mutually exclusive steps for one execution.
 * By default, optional groups are excluded and the first option of each choice
 * group is selected. Explicit selections can be supplied for a specific run.
 */
export function resolveTemplateSteps(
  flattenedSteps = [],
  { optionalGroupIds = [], choiceSelections = {} } = {}
) {
  const steps = Array.isArray(flattenedSteps) ? flattenedSteps : [];
  const selectedOptionalGroups = new Set(
    optionalGroupIds instanceof Set
      ? [...optionalGroupIds]
      : (Array.isArray(optionalGroupIds) ? optionalGroupIds : [])
  );
  const defaultChoices = new Map();

  for (const step of steps) {
    const groupKey = normalizeKey(step?.choiceGroup);
    const optionId = step?.choiceOptionId || step?.id;
    if (groupKey && optionId && !defaultChoices.has(groupKey)) {
      defaultChoices.set(groupKey, optionId);
    }
  }

  return steps.filter((step) => {
    if (step?.optionalGroupId && !selectedOptionalGroups.has(step.optionalGroupId)) {
      return false;
    }
    const groupKey = normalizeKey(step?.choiceGroup);
    if (groupKey) {
      const optionId = step?.choiceOptionId || step?.id;
      const explicitChoice = choiceSelections && (
        Object.prototype.hasOwnProperty.call(choiceSelections, groupKey)
        || Object.prototype.hasOwnProperty.call(choiceSelections, step.choiceGroup)
      )
        ? (choiceSelections[groupKey] ?? choiceSelections[step.choiceGroup])
        : undefined;
      const selectedOption = explicitChoice || defaultChoices.get(groupKey);
      if (optionId !== selectedOption) return false;
    }
    return true;
  });
}

/**
 * Computes summary stats for a template including any nested templates./**
 * Computes summary stats for a template including any nested templates.
 * Pure function.
 */
export function computeTemplateSummary(template, allTemplates = []) {
  const directSteps = Array.isArray(template?.steps) ? template.steps : [];
  const flattenedSteps = flattenTemplateSteps(template, allTemplates);
  const defaultSteps = resolveTemplateSteps(flattenedSteps);
  const nestedCount = directSteps.filter(s => s?.type === 'template' && s?.templateId).length;
  const optionalCount = new Set(flattenedSteps.map(s => s.optionalGroupId).filter(Boolean)).size;
  const choiceGroupCount = new Set(flattenedSteps.map(s => normalizeKey(s.choiceGroup)).filter(Boolean)).size;
  const totalMins = defaultSteps.reduce((sum, step) => sum + (Number(step.targetMins) || 0), 0);
  return {
    directStepCount: directSteps.length,
    stepCount: defaultSteps.length,
    availableStepCount: flattenedSteps.length,
    optionalCount,
    choiceGroupCount,
    nestedCount,
    hasNested: nestedCount > 0,
    totalMins,
    flattenedSteps,
  };
}

/**
 * Validates template draft fields before saving.
 * Pure function: ({ id, name, steps, allTemplates }) -> { valid, error, normalizedName, normalizedSteps }
 */
export function validateActivityTemplate(
  { id = null, name = '', steps = [], allTemplates = undefined } = {},
  options = {}
) {
  const normalizedName = String(name || '').trim();
  if (!normalizedName) {
    return {
      valid: false,
      error: 'Veuillez donner un nom au gabarit.',
      normalizedName: '',
      normalizedSteps: [],
    };
  }

  const rawSteps = Array.isArray(steps) ? steps : [];
  if (!rawSteps.length) {
    return {
      valid: false,
      error: 'Ajoutez au moins une étape au gabarit.',
      normalizedName,
      normalizedSteps: [],
    };
  }

  const resolvedAllTemplates = allTemplates !== undefined ? allTemplates : options?.allTemplates;
  const hasTemplateContext = Array.isArray(resolvedAllTemplates);
  const safeTemplates = hasTemplateContext ? resolvedAllTemplates : [];
  const byId = new Map(safeTemplates.filter(t => t?.id).map(t => [t.id, t]));
  const normalizedSteps = [];

  for (const step of rawSteps) {
    const normalized = normalizeTemplateStep(step);
    if (normalized.inclusionMode === 'choice' && !normalized.choiceGroup) {
      return {
        valid: false,
        error: 'Nommez le groupe de variantes pour chaque option.',
        normalizedName,
        normalizedSteps: [],
      };
    }
    if (normalized.type === 'template') {
      if (hasTemplateContext) {
        if (wouldTemplateCreateCycle(safeTemplates, id, normalized.templateId)) {
          return {
            valid: false,
            error: 'Un gabarit ne peut pas s’inclure lui-même directement ou indirectement.',
            normalizedName,
            normalizedSteps: [],
          };
        }
        const child = byId.get(normalized.templateId);
        if (!child) {
          return {
            valid: false,
            error: 'Un sous-gabarit sélectionné est introuvable.',
            normalizedName,
            normalizedSteps: [],
          };
        }
        normalized.activity = child.name;
      }
      if (!normalized.activity) {
        normalized.activity = 'Sous-gabarit';
      }
      normalizedSteps.push(normalized);
      continue;
    }

    if (!normalized.activity) {
      return {
        valid: false,
        error: 'Chaque étape du gabarit doit contenir un nom d’activité.',
        normalizedName,
        normalizedSteps: [],
      };
    }
    normalizedSteps.push(normalized);
  }

  const choiceCounts = new Map();
  for (const step of normalizedSteps) {
    if (step.inclusionMode !== 'choice' || !step.choiceGroup) continue;
    const key = normalizeKey(step.choiceGroup);
    choiceCounts.set(key, (choiceCounts.get(key) || 0) + 1);
  }
  if ([...choiceCounts.values()].some(count => count < 2)) {
    return {
      valid: false,
      error: 'Chaque groupe de variantes doit contenir au moins deux options.',
      normalizedName,
      normalizedSteps: [],
    };
  }

  return {
    valid: true,
    error: null,
    normalizedName,
    normalizedSteps,
  };
}

/**
 * Reorders a step inside a step list without mutating the source array.
 * Pure function.
 */
export function reorderTemplateSteps(steps = [], fromIndex, toIndex) {
  const list = Array.isArray(steps) ? [...steps] : [];
  if (
    fromIndex < 0
    || toIndex < 0
    || fromIndex >= list.length
    || toIndex >= list.length
    || fromIndex === toIndex
  ) {
    return list;
  }
  const [moved] = list.splice(fromIndex, 1);
  list.splice(toIndex, 0, moved);
  return list;
}

/**
 * Creates or updates a template in an array of templates.
 * Pure function.
 */
export function saveActivityTemplate(templates = [], input = {}, categories = [], nowMs = Date.now()) {
  const list = Array.isArray(templates) ? templates : [];
  const check = validateActivityTemplate({
    ...input,
    allTemplates: list,
  });
  if (!check.valid) {
    throw new Error(check.error);
  }

  const existing = input.id ? list.find(t => t.id === input.id) : null;
  const nowIso = new Date(nowMs).toISOString();

  const normalizedSteps = check.normalizedSteps.map(step => normalizeTemplateStep(step, categories));

  const template = {
    id: existing?.id || input.id || generateId(),
    name: check.normalizedName,
    steps: normalizedSteps,
    createdAt: existing?.createdAt || nowIso,
    updatedAt: Math.max(nowMs, (Number(existing?.updatedAt) || 0) + 1),
    useCount: existing?.useCount || 0,
    lastUsedAt: existing?.lastUsedAt || null,
  };

  const nextTemplates = existing
    ? list.map(t => (t.id === existing.id ? template : t))
    : [template, ...list];

  return {
    templates: nextTemplates,
    template,
    isEdit: Boolean(existing),
  };
}

/**
 * Removes a template by id.
 * Pure function.
 */
export function deleteActivityTemplate(templates = [], templateId) {
  const list = Array.isArray(templates) ? templates : [];
  return list.filter(t => t.id !== templateId);
}

/**
 * Records template execution metadata (`useCount` & `lastUsedAt`).
 * Pure function.
 */
export function recordTemplateUse(templates = [], templateId, nowMs = Date.now()) {
  const list = Array.isArray(templates) ? templates : [];
  const nowIso = new Date(nowMs).toISOString();
  return list.map(t => (
    t.id === templateId
      ? {
          ...t,
          useCount: (Number(t.useCount) || 0) + 1,
          lastUsedAt: nowIso,
          updatedAt: Math.max(nowMs, (Number(t.updatedAt) || 0) + 1),
        }
      : t
  ));
}

function compareEntriesChronological(a, b) {
  const dateA = String(a?.date || '');
  const dateB = String(b?.date || '');
  if (dateA !== dateB) return dateA.localeCompare(dateB);
  const startA = String(a?.start || '');
  const startB = String(b?.start || '');
  if (startA !== startB) return startA.localeCompare(startB);
  return String(a?.end || '').localeCompare(String(b?.end || ''));
}

/**
 * Builds an ordered template draft directly from recorded time entries.
 * Entries are sorted chronologically (date asc, start asc).
 * Pure function.
 */
export function buildTemplateFromEntries({
  name = '',
  entries = [],
  categories = [],
  collapseConsecutiveDuplicates = false,
  includeDurations = true,
} = {}) {
  const sorted = (Array.isArray(entries) ? entries : [])
    .filter(entry => entry && String(entry.activity || '').trim())
    .slice()
    .sort(compareEntriesChronological);

  if (!sorted.length) {
    throw new Error('Sélectionnez au moins une session enregistrée pour créer un gabarit.');
  }

  const categoryIds = new Set((Array.isArray(categories) ? categories : []).map(c => c.id));
  const rawSteps = [];
  const sourceEntryIds = [];

  for (const entry of sorted) {
    sourceEntryIds.push(entry.id);
    const activity = String(entry.activity || '').trim();
    const categoryId = entry.categoryId && (!categoryIds.size || categoryIds.has(entry.categoryId))
      ? entry.categoryId
      : null;
    const mins = Number(entry.mins);
    const targetMins = includeDurations && Number.isFinite(mins) && mins > 0
      ? Math.round(mins)
      : null;

    const prev = rawSteps[rawSteps.length - 1];
    if (
      collapseConsecutiveDuplicates
      && prev
      && normalizeKey(prev.activity) === normalizeKey(activity)
      && (prev.categoryId || null) === (categoryId || null)
    ) {
      if (includeDurations) {
        prev.targetMins = (prev.targetMins || 0) + (targetMins || 0) || null;
      }
      continue;
    }

    rawSteps.push({
      id: generateId(),
      activity,
      categoryId,
      targetMins,
    });
  }

  const trimmedName = String(name || '').trim();
  const previewNames = rawSteps.slice(0, 3).map(s => s.activity).join(' → ');
  const suggestedName = trimmedName || (rawSteps.length > 3 ? `${previewNames}…` : previewNames);

  return {
    name: suggestedName,
    steps: rawSteps,
    sourceEntryIds,
  };
}

/**
 * Groups recorded entries by date in chronological order for easy template creation from history.
 * Pure function.
 */
export function collectEntrySequencesByDate(entries = [], { minSteps = 1 } = {}) {
  const byDate = new Map();
  for (const entry of (Array.isArray(entries) ? entries : [])) {
    if (!entry?.date || !String(entry.activity || '').trim()) continue;
    if (!byDate.has(entry.date)) byDate.set(entry.date, []);
    byDate.get(entry.date).push(entry);
  }

  const days = [];
  for (const [date, dayEntries] of byDate.entries()) {
    const sorted = dayEntries.slice().sort(compareEntriesChronological);
    if (sorted.length < minSteps) continue;
    const totalMins = sorted.reduce((sum, e) => sum + (Number(e.mins) || 0), 0);
    const previewParts = sorted.slice(0, 3).map(e => String(e.activity || '').trim());
    const summaryLabel = sorted.length > 3
      ? `${previewParts.join(' → ')} → …`
      : previewParts.join(' → ');

    days.push({
      date,
      entries: sorted,
      totalMins,
      summaryLabel,
    });
  }

  days.sort((a, b) => b.date.localeCompare(a.date));
  return days;
}

/**
 * Detects recurring consecutive sequences of activities in recorded entries.
 * Useful to automatically propose routines (e.g. Mosquée trajet -> Mosquée prière -> Doha).
 * Pure function.
 */
export function detectRecurringSequences(
  entries = [],
  { minLength = 2, maxLength = 5, minOccurrences = 2 } = {}
) {
  const days = collectEntrySequencesByDate(entries, { minSteps: minLength });
  const buckets = new Map();

  for (const day of days) {
    const seq = day.entries;
    const seenKeysToday = new Set();

    for (let start = 0; start < seq.length; start += 1) {
      for (let len = minLength; len <= maxLength && start + len <= seq.length; len += 1) {
        const slice = seq.slice(start, start + len);
        const signature = slice
          .map(e => `${normalizeKey(e.activity)}::${e.categoryId || ''}`)
          .join('|');
        if (seenKeysToday.has(signature)) continue;
        seenKeysToday.add(signature);

        if (!buckets.has(signature)) {
          buckets.set(signature, {
            signature,
            length: len,
            dates: [],
            samples: [],
          });
        }
        const bucket = buckets.get(signature);
        bucket.dates.push(day.date);
        bucket.samples.push(slice);
      }
    }
  }

  const candidates = [...buckets.values()]
    .filter(b => b.dates.length >= minOccurrences);

  // Prune shorter sub-sequences completely covered by a longer candidate on identical occurrences
  const filtered = candidates.filter((cand) => {
    const candDateSig = cand.dates.slice().sort().join(',');
    return !candidates.some((other) => (
      other.length > cand.length
      && other.dates.length >= cand.dates.length
      && other.signature.includes(cand.signature)
      && other.dates.slice().sort().join(',') === candDateSig
    ));
  });

  return filtered
    .map((bucket) => {
      const steps = [];
      for (let i = 0; i < bucket.length; i += 1) {
        const first = bucket.samples[0][i];
        const minsList = bucket.samples
          .map(sample => Number(sample[i]?.mins))
          .filter(m => Number.isFinite(m) && m > 0);
        const avgMins = minsList.length
          ? Math.round(minsList.reduce((a, b) => a + b, 0) / minsList.length)
          : null;

        steps.push({
          id: generateId(),
          activity: String(first.activity || '').trim(),
          categoryId: first.categoryId || null,
          targetMins: avgMins,
        });
      }

      const suggestedName = steps.map(s => s.activity).join(' → ');
      const totalAvgMins = steps.reduce((sum, s) => sum + (s.targetMins || 0), 0);

      return {
        id: bucket.signature,
        suggestedName,
        steps,
        occurrences: bucket.dates.length,
        dates: bucket.dates.slice().sort((a, b) => b.localeCompare(a)),
        totalAvgMins,
      };
    })
    .sort((a, b) => (
      b.occurrences - a.occurrences
      || b.steps.length - a.steps.length
      || b.totalAvgMins - a.totalAvgMins
    ))
    .slice(0, 6);
}

/**
 * Starts a template run from step 0.
 * Pure function.
 */
export function startTemplateRun(
  template,
  { startedAt = new Date().toISOString(), startIndex = 0, steps = null, allTemplates = [] } = {}
) {
  const hasCustomSteps = Array.isArray(steps) && steps.length > 0;
  const resolvedSteps = hasCustomSteps
    ? steps
    : resolveTemplateSteps(flattenTemplateSteps(template, allTemplates));
  const sourceTemplate = { ...template, steps: resolvedSteps };
  const normalized = normalizeActivityTemplate(sourceTemplate);
  if (!normalized || !normalized.steps.length) {
    throw new Error('Ce gabarit ne contient aucune étape valide.');
  }

  const rawIndex = Number(startIndex);
  const currentIndex = Number.isInteger(rawIndex) && rawIndex >= 0 && rawIndex < normalized.steps.length
    ? rawIndex
    : 0;

  const run = {
    templateId: normalized.id,
    templateName: normalized.name,
    currentIndex,
    steps: normalized.steps.map(step => ({ ...step })),
    startedAt,
    stepState: 'running',
    completedEntriesCount: currentIndex,
  };

  return {
    run,
    firstStep: run.steps[currentIndex],
  };
}

/**
 * Advances an active template run to the next step, or completes it when on the final step.
 * Pure function.
 */
export function advanceTemplateRun(run, { recordedStep = true } = {}) {
  const normalized = normalizeActiveTemplateRun(run);
  if (!normalized) {
    return {
      completed: true,
      nextRun: null,
      nextStep: null,
      totalCompleted: 0,
    };
  }

  const nextCompleted = normalized.completedEntriesCount + (recordedStep ? 1 : 0);
  const nextIndex = normalized.currentIndex + 1;

  if (nextIndex >= normalized.steps.length) {
    return {
      completed: true,
      nextRun: null,
      nextStep: null,
      totalCompleted: nextCompleted,
    };
  }

  const nextRun = {
    ...normalized,
    currentIndex: nextIndex,
    stepState: 'running',
    completedEntriesCount: nextCompleted,
  };

  return {
    completed: false,
    nextRun,
    nextStep: nextRun.steps[nextIndex],
    totalCompleted: nextCompleted,
  };
}

/**
 * Transitions an active run to 'ready' for the next step when the user stops the timer directly
 * (or finishes the run if the stopped timer was on the final step).
 * Pure function.
 */
export function pauseTemplateRunAfterManualStop(run) {
  const normalized = normalizeActiveTemplateRun(run);
  if (!normalized) return null;

  const nextCompleted = normalized.completedEntriesCount + 1;
  const nextIndex = normalized.currentIndex + 1;
  if (nextIndex >= normalized.steps.length) {
    return null;
  }

  return {
    ...normalized,
    currentIndex: nextIndex,
    stepState: 'ready',
    completedEntriesCount: nextCompleted,
  };
}

/**
 * Resumes a paused/ready template run on its current step.
 * Pure function.
 */
export function resumeReadyTemplateRun(run) {
  const normalized = normalizeActiveTemplateRun(run);
  if (!normalized) return null;
  return {
    nextRun: {
      ...normalized,
      stepState: 'running',
    },
    currentStep: normalized.steps[normalized.currentIndex],
  };
}

/**
 * Skips the current step while paused in 'ready' state without launching or logging it.
 * Pure function.
 */
export function skipReadyTemplateStep(run) {
  const normalized = normalizeActiveTemplateRun(run);
  if (!normalized) {
    return {
      completed: true,
      nextRun: null,
      nextStep: null,
      skippedStep: null,
      totalCompleted: 0,
    };
  }

  const skippedStep = normalized.steps[normalized.currentIndex] || null;
  const nextIndex = normalized.currentIndex + 1;
  if (nextIndex >= normalized.steps.length) {
    return {
      completed: true,
      nextRun: null,
      nextStep: null,
      skippedStep,
      totalCompleted: normalized.completedEntriesCount,
    };
  }

  const nextRun = {
    ...normalized,
    currentIndex: nextIndex,
    stepState: 'ready',
  };

  return {
    completed: false,
    nextRun,
    nextStep: nextRun.steps[nextIndex],
    skippedStep,
    totalCompleted: normalized.completedEntriesCount,
  };
}

/**
 * Skips (removes) an upcoming step from an active template run without modifying the saved template.
 * When stepState is 'ready', stepIndex may also equal currentIndex.
 * Pure function.
 */
export function skipUpcomingTemplateStep(run, stepIndex) {
  const normalized = normalizeActiveTemplateRun(run);
  if (!normalized) return { completed: true, nextRun: null, skippedStep: null, totalCompleted: 0 };

  const minIndex = normalized.stepState === 'ready'
    ? normalized.currentIndex
    : normalized.currentIndex + 1;
  const idx = Number(stepIndex);
  if (!Number.isInteger(idx) || idx < minIndex || idx >= normalized.steps.length) {
    return {
      completed: false,
      nextRun: normalized,
      skippedStep: null,
      totalCompleted: normalized.completedEntriesCount,
    };
  }

  const skippedStep = normalized.steps[idx];
  const nextSteps = normalized.steps.filter((_, i) => i !== idx);

  if (nextSteps.length === 0 || normalized.currentIndex >= nextSteps.length) {
    return {
      completed: true,
      nextRun: null,
      skippedStep,
      totalCompleted: normalized.completedEntriesCount,
    };
  }

  return {
    completed: false,
    nextRun: {
      ...normalized,
      steps: nextSteps,
    },
    skippedStep,
    totalCompleted: normalized.completedEntriesCount,
  };
}

/**
 * Reorders/moves steps within the remaining portion of an active template run.
 * Pure function.
 */
export function reorderTemplateRunSteps(run, fromIndex, toIndex) {
  const normalized = normalizeActiveTemplateRun(run);
  if (!normalized) return null;

  const minIndex = normalized.stepState === 'ready'
    ? normalized.currentIndex
    : normalized.currentIndex + 1;
  const from = Number(fromIndex);
  const to = Number(toIndex);
  if (
    !Number.isInteger(from)
    || !Number.isInteger(to)
    || from < minIndex
    || to < minIndex
    || from >= normalized.steps.length
    || to >= normalized.steps.length
    || from === to
  ) {
    return { nextRun: normalized, movedStep: null };
  }

  const movedStep = normalized.steps[from];
  const nextSteps = reorderTemplateSteps(normalized.steps, from, to);
  return {
    nextRun: {
      ...normalized,
      steps: nextSteps,
    },
    movedStep,
  };
}

/**
 * Swaps the current step of an active template run with an upcoming step at targetIndex.
 * Pure function.
 */
export function swapCurrentTemplateStep(run, targetIndex) {
  const normalized = normalizeActiveTemplateRun(run);
  if (!normalized) return null;

  const target = Number(targetIndex);
  const current = normalized.currentIndex;
  if (!Number.isInteger(target) || target <= current || target >= normalized.steps.length) {
    return {
      nextRun: normalized,
      previousStep: normalized.steps[current] || null,
      nextCurrentStep: normalized.steps[current] || null,
      swapped: false,
    };
  }

  const nextSteps = normalized.steps.map(step => ({ ...step }));
  const previousStep = nextSteps[current];
  const nextCurrentStep = nextSteps[target];
  nextSteps[current] = nextCurrentStep;
  nextSteps[target] = previousStep;

  return {
    nextRun: {
      ...normalized,
      steps: nextSteps,
    },
    previousStep,
    nextCurrentStep,
    swapped: true,
  };
}

/**
 * Computes UI view model for a template execution run.
 * Pure function.
 */
export function computeTemplateRunProgress(run) {
  const normalized = normalizeActiveTemplateRun(run);
  if (!normalized) return null;

  const totalSteps = normalized.steps.length;
  const currentStep = normalized.steps[normalized.currentIndex];
  const nextStep = normalized.currentIndex + 1 < totalSteps
    ? normalized.steps[normalized.currentIndex + 1]
    : null;

  return {
    templateId: normalized.templateId,
    templateName: normalized.templateName,
    currentIndex: normalized.currentIndex,
    stepNumber: normalized.currentIndex + 1,
    totalSteps,
    isLastStep: normalized.currentIndex === totalSteps - 1,
    stepState: normalized.stepState,
    completedEntriesCount: normalized.completedEntriesCount,
    currentStep,
    nextStep,
    completedSteps: normalized.steps.slice(0, normalized.currentIndex),
    upcomingSteps: normalized.steps.slice(normalized.currentIndex + 1),
  };
}

/**
 * Builds sequential time entries from a template starting at a given date & time
 * (for manual batch logging without running a live timer).
 * Pure function.
 */
export function buildEntriesFromTemplate(
  template,
  {
    date,
    startTime = '08:00',
    fallbackMins = 15,
    allTemplates = [],
    optionalGroupIds = [],
    choiceSelections = {},
  } = {}
) {
  const flattened = resolveTemplateSteps(
    flattenTemplateSteps(template, allTemplates),
    { optionalGroupIds, choiceSelections }
  );
  const normalized = normalizeActivityTemplate(
    template ? { ...template, steps: flattened } : null
  );
  if (!normalized) {
    throw new Error('Gabarit invalide.');
  }
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('Date invalide pour la saisie du gabarit.');
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) {
    throw new Error('Heure de début invalide.');
  }

  let cursorTime = startTime;
  const created = [];
  const defaultDuration = Math.max(1, Math.round(Number(fallbackMins) || 15));

  for (const step of normalized.steps) {
    const duration = step.targetMins && step.targetMins > 0 ? step.targetMins : defaultDuration;
    const { time: endTime } = addMinutesToTime(cursorTime, duration);
    created.push(createTimeEntry({
      id: generateId(),
      activity: step.activity,
      categoryId: step.categoryId || null,
      date,
      start: cursorTime,
      end: endTime,
      mins: duration,
      viaTimer: false,
    }));
    cursorTime = endTime;
  }

  return created;
}

/**
 * Reassigns category references inside templates when two categories are merged.
 * Pure function.
 */
export function reassignCategoryInTemplates(templates = [], sourceId, targetId) {
  if (!sourceId || !Array.isArray(templates)) return Array.isArray(templates) ? templates : [];
  const nextTarget = targetId || null;
  let changed = false;

  const updated = templates.map((tpl) => {
    const hasMatch = Array.isArray(tpl?.steps) && tpl.steps.some(s => (s.categoryId ?? null) === sourceId);
    if (!hasMatch) return tpl;
    changed = true;
    return {
      ...tpl,
      steps: tpl.steps.map(s => (
        (s.categoryId ?? null) === sourceId ? { ...s, categoryId: nextTarget } : s
      )),
      updatedAt: Math.max(Date.now(), (Number(tpl.updatedAt) || 0) + 1),
    };
  });

  return changed ? updated : templates;
}

/**
 * Reassigns activity references inside templates when two activities are merged.
 * Pure function.
 */
export function reassignActivityInTemplates(templates = [], source = {}, target = {}) {
  const srcKey = normalizeKey(source?.label);
  const srcCat = source?.categoryId ?? null;
  const dstLabel = String(target?.label || '').trim();
  const dstCat = target?.categoryId ?? null;
  if (!srcKey || !dstLabel || !Array.isArray(templates)) return Array.isArray(templates) ? templates : [];

  let changed = false;
  const updated = templates.map((tpl) => {
    const hasMatch = Array.isArray(tpl?.steps) && tpl.steps.some(
      s => normalizeKey(s.activity) === srcKey && (s.categoryId ?? null) === srcCat
    );
    if (!hasMatch) return tpl;
    changed = true;
    return {
      ...tpl,
      steps: tpl.steps.map(s => (
        normalizeKey(s.activity) === srcKey && (s.categoryId ?? null) === srcCat
          ? { ...s, activity: dstLabel, categoryId: dstCat }
          : s
      )),
      updatedAt: Math.max(Date.now(), (Number(tpl.updatedAt) || 0) + 1),
    };
  });

  return changed ? updated : templates;
}
