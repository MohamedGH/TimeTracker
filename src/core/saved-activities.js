/** Canonical saved activities reference a category node at any depth. */
export function normalizeContentText(value) {
  if (typeof value !== 'string') return '';
  return value.trim();
}

const BLOCKED_APP_URL_SCHEMES = new Set([
  'javascript',
  'data',
  'vbscript',
  'file',
  'about',
  'blob',
]);

/**
 * Validates and sanitizes an optional external app / web URL for launching on timer start.
 * Allows https:, http:, mailto:, tel:, and explicit native app deep-link schemes (e.g. obsidian://, spotify:, myapp://).
 * Blocks dangerous schemes (javascript:, data:, vbscript:, file:, about:, blob:) and control characters.
 * Pure function.
 */
export function sanitizeExternalAppUrl(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return '';
  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.charCodeAt(i);
    if (code < 32 || code === 127 || /\s/.test(trimmed[i])) return '';
  }

  const colonIdx = trimmed.indexOf(':');
  if (colonIdx <= 0) return '';
  const schemeRaw = trimmed.slice(0, colonIdx);
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]{0,30}$/.test(schemeRaw)) return '';
  const scheme = schemeRaw.toLowerCase();
  if (BLOCKED_APP_URL_SCHEMES.has(scheme)) return '';

  if (scheme === 'http' || scheme === 'https') {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
      if (!parsed.hostname) return '';
      return parsed.toString();
    } catch {
      return '';
    }
  }

  const afterColon = trimmed.slice(colonIdx + 1);
  if (!afterColon || afterColon === '//') return '';
  return trimmed;
}

export function normalizeAppLabel(value) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, 120);
}

export function normalizeSavedActivitySteps(rawSteps = [], categories = []) {
  if (!Array.isArray(rawSteps)) return [];
  const hasCategories = Array.isArray(categories) && categories.length > 0;
  const catIds = hasCategories ? new Set(categories.map(c => c?.id).filter(Boolean)) : null;
  return rawSteps
    .map((step) => {
      if (!step || typeof step !== 'object') return null;
      const activity = String(step.activity ?? step.label ?? step.name ?? '').trim();
      if (!activity) return null;
      const rawCat = step.categoryId ?? step.cat ?? null;
      const categoryId = rawCat && (!catIds || catIds.has(rawCat)) ? String(rawCat) : null;
      const parsedMins = Number(step.targetMins ?? step.mins);
      const targetMins = Number.isFinite(parsedMins) && parsedMins > 0 ? Math.round(parsedMins) : null;
      const notes = typeof step.notes === 'string' ? step.notes.trim() : '';
      return {
        id: typeof step.id === 'string' && step.id.trim() ? step.id.trim() : crypto.randomUUID(),
        activity,
        categoryId,
        targetMins,
        ...(notes ? { notes } : {}),
      };
    })
    .filter(Boolean);
}

export function normalizeSavedActivity(activity, categories = []) {
  if (!activity || typeof activity !== 'object') return null;
  const categoryId = activity.categoryId ?? null;
  if (categoryId && !categories.some(category => category.id === categoryId)) return null;
  const content = normalizeContentText(activity.content);
  const startContent = normalizeContentText(activity.startContent);
  const endContent = normalizeContentText(activity.endContent);
  const launchAppUrl = sanitizeExternalAppUrl(activity.launchAppUrl);
  const launchAppLabel = normalizeAppLabel(activity.launchAppLabel);
  const autoLaunchApp = Boolean(launchAppUrl) && activity.autoLaunchApp !== false;
  const fullscreenContent = Boolean(activity.fullscreenContent);
  const rawTarget = activity.defaultTargetMins;
  const parsedTarget = rawTarget !== null && rawTarget !== undefined && rawTarget !== ''
    ? Math.round(Number(rawTarget))
    : NaN;
  const defaultTargetMins = Number.isFinite(parsedTarget) && parsedTarget > 0 ? parsedTarget : null;
  const steps = normalizeSavedActivitySteps(activity.steps, categories);
  return {
    id: String(activity.id ?? crypto.randomUUID()),
    label: String(activity.label ?? activity.activity ?? '').trim(),
    categoryId,
    ...(activity.parentId ? { parentId: String(activity.parentId) } : {}),
    ...(content ? { content } : {}),
    ...(startContent ? { startContent } : {}),
    ...(endContent ? { endContent } : {}),
    ...(launchAppUrl ? { launchAppUrl, autoLaunchApp } : {}),
    ...(launchAppUrl && launchAppLabel ? { launchAppLabel } : {}),
    ...(fullscreenContent ? { fullscreenContent: true } : {}),
    ...(activity.isAsync ? { isAsync: true } : {}),
    ...(defaultTargetMins ? { defaultTargetMins } : {}),
    ...(steps.length > 0 ? { steps } : {}),
  };
}

/** One-way compatibility migration for legacy saved activities. */
export function migrateSavedActivities(activities = [], categories = [], subCategories = []) {
  const subByLegacyPair = new Map();
  for (const item of subCategories) {
    if (!item?.catId || !item?.label) continue;
    const migrated = categories.find(category =>
      category.parentId === item.catId && category.label === String(item.label).trim()
    );
    if (migrated) subByLegacyPair.set(`${item.catId}::${item.label}`, migrated.id);
  }

  const categoryIds = new Set(categories.map(category => String(category.id)));
  const categoryLabels = new Set(
    categories
      .map(category => String(category.label || '').trim().toLowerCase())
      .filter(Boolean),
  );

  return activities.map(activity => {
    if (!activity || typeof activity !== 'object') return null;

    const rawLabel = String(activity.label ?? activity.name ?? activity.activity ?? '').trim();
    const legacyId = activity.id == null ? '' : String(activity.id);

    // Legacy exports from older builds could contain category records in
    // savedActivities. Never migrate those records back into the activity list.
    // This is intentionally done during import, so a fresh import cannot
    // recreate the bug after the runtime cleanup has already run.
    if (!rawLabel || rawLabel.toLowerCase() === 'sans catégorie' || categoryIds.has(legacyId) || categoryLabels.has(rawLabel.toLowerCase())) {
      return null;
    }

    const categoryId = activity.categoryId
      ?? (activity.sub ? subByLegacyPair.get(`${activity.cat}::${activity.sub}`) : null)
      ?? (activity.cat && categories.some(category => category.id === activity.cat) ? activity.cat : null)
      ?? null;
    const { cat: _cat, sub: _sub, subCategoryId: _subCategoryId, name: _name, count: _count, ...rest } = activity;
    return normalizeSavedActivity({ ...rest, label: rawLabel, categoryId }, categories);
  }).filter(Boolean);
}