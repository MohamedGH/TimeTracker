import {
  MAX_IMPORT_BYTES,
  MAX_IMPORT_ITEMS,
  MAX_IMPORT_CATEGORIES,
  MAX_IMPORT_TEMPLATES,
  MAX_IMPORT_TAGS,
  MAX_IMPORT_MILESTONES,
  hasSafeObjectStructure,
  validateImportData,
} from './validation.js';
import { migrateBackupToCategoryTree } from './category-migration.js';
import { formatEntryTagsSummary, normalizeTagsList } from './tags.js';
import { formatEntryMilestonesSummary, normalizeMilestonesList } from './milestones.js';

export const VALID_EXPORT_FORMATS = Object.freeze(['json', 'csv']);
export const VALID_EXPORT_DESTINATIONS = Object.freeze([
  'picker',
  'directory',
  'download',
  'share',
  'clipboard',
]);

export function buildExportPayload({
  entries = [],
  savedActivities = [],
  categories = [],
  customCategories = [],
  subCategories = [],
  tags = [],
  milestones = [],
  activityTemplates = [],
}) {
  const canonicalCategories = categories.length ? categories : [...customCategories, ...subCategories];
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    entries: entries.map(({ cat: _cat, sub: _sub, ...entry }) => ({ ...entry, categoryId: entry.categoryId ?? null })),
    savedActivities: savedActivities.map(({ cat: _cat, sub: _sub, subCategoryId: _subCategoryId, ...activity }) => ({ ...activity, categoryId: activity.categoryId ?? null })),
    categories: canonicalCategories,
    tags: normalizeTagsList(tags),
    milestones: normalizeMilestonesList(milestones),
    activityTemplates: Array.isArray(activityTemplates) ? activityTemplates : [],
  };
}

function assertPreMigrationArraySafe(items, label, maxLen) {
  if (items === undefined) return;
  if (!Array.isArray(items)) {
    throw new Error(`${label} invalide.`);
  }
  if (items.length > maxLen) {
    throw new Error(`${label} dépasse la taille maximale autorisée.`);
  }
  const seenIds = new Set();
  for (const item of items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error(`${label} contient un élément malformé.`);
    }
    if (typeof item.id === 'string') {
      if (seenIds.has(item.id)) {
        throw new Error(`Identifiant dupliqué dans ${label}.`);
      }
      seenIds.add(item.id);
    }
  }
}

export function parseImportPayload(raw) {
  let parsed;
  if (typeof raw === 'string') {
    if (raw.length > MAX_IMPORT_BYTES) {
      throw new Error('Le fichier JSON dépasse la taille maximale autorisée (10 Mo).');
    }
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error('Le fichier JSON est invalide.');
    }
  } else {
    parsed = raw;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Format JSON invalide.');
  }
  if (!hasSafeObjectStructure(parsed)) {
    throw new Error('Structure JSON non sécurisée.');
  }

  assertPreMigrationArraySafe(parsed.categories, 'categories', MAX_IMPORT_CATEGORIES);
  assertPreMigrationArraySafe(parsed.customCategories, 'customCategories', MAX_IMPORT_CATEGORIES);
  assertPreMigrationArraySafe(parsed.subCategories, 'subCategories', MAX_IMPORT_CATEGORIES);
  assertPreMigrationArraySafe(parsed.tags, 'tags', MAX_IMPORT_TAGS);
  assertPreMigrationArraySafe(parsed.milestones, 'milestones', MAX_IMPORT_MILESTONES);
  assertPreMigrationArraySafe(parsed.entries, 'entries', MAX_IMPORT_ITEMS);
  assertPreMigrationArraySafe(parsed.savedActivities, 'savedActivities', MAX_IMPORT_ITEMS);
  assertPreMigrationArraySafe(parsed.activities, 'activities', MAX_IMPORT_ITEMS);
  assertPreMigrationArraySafe(parsed.activityTemplates, 'activityTemplates', MAX_IMPORT_TEMPLATES);
  assertPreMigrationArraySafe(parsed.templates, 'templates', MAX_IMPORT_TEMPLATES);

  const normalizedTemplatesSource = Array.isArray(parsed.activityTemplates)
    ? parsed.activityTemplates
    : parsed.templates;

  const migrated = migrateBackupToCategoryTree(
    normalizedTemplatesSource !== undefined && parsed.activityTemplates === undefined
      ? { ...parsed, activityTemplates: normalizedTemplatesSource }
      : parsed
  );
  if (parsed.tags !== undefined && migrated.tags === undefined) {
    migrated.tags = parsed.tags;
  }
  if (parsed.milestones !== undefined && migrated.milestones === undefined) {
    migrated.milestones = parsed.milestones;
  }
  return validateImportData(migrated);
}

export function sanitizeExportFilename(rawName, format = 'json', fallbackDate = '') {
  const safeFormat = format === 'csv' ? 'csv' : 'json';
  const defaultDate = fallbackDate || new Date().toISOString().slice(0, 10);
  const withoutControls = Array.from(String(rawName ?? ''))
    .filter(ch => ch.charCodeAt(0) >= 32)
    .join('');
  const cleaned = withoutControls
    .replace(/[/\\:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.(json|csv)$/i, '')
    .replace(/^\.+|\.+$/g, '')
    .trim();
  const base = cleaned || `carnet-du-temps-${defaultDate}`;
  return `${base}.${safeFormat}`;
}

export function escapeCsvCell(value) {
  const raw = String(value ?? '');
  const trimmedLeading = raw.replace(/^ +/, '');
  const hasFormulaPrefix = /^[=+\-@\t\r]/.test(raw) || /^[=+\-@]/.test(trimmedLeading);
  const neutralized = hasFormulaPrefix ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function buildExportCsv({ entries = [], categories = [], tags = [], milestones = [] } = {}) {
  const catMap = new Map();
  for (const cat of (Array.isArray(categories) ? categories : [])) {
    if (cat?.id) catMap.set(cat.id, cat.label || cat.id);
  }
  const safeTags = normalizeTagsList(tags);
  const safeMilestones = normalizeMilestonesList(milestones);
  const header = ['Date', 'Début', 'Fin', 'Durée (min)', 'Activité', 'Catégorie', 'En parallèle', 'Source', 'Note', 'Étiquettes', 'Jalons', 'Temps de référence'];
  const rows = [header.map(escapeCsvCell).join(',')];
  for (const entry of (Array.isArray(entries) ? entries : [])) {
    if (!entry) continue;
    const catLabel = entry.categoryId ? (catMap.get(entry.categoryId) || entry.categoryId) : 'Sans catégorie';
    const tagsLabel = formatEntryTagsSummary(entry, safeTags);
    const milestonesLabel = formatEntryMilestonesSummary(entry, safeMilestones);
    const refParts = [];
    if (entry.isReference) refParts.push('Référence');
    if (Array.isArray(entry.referenceLinks) && entry.referenceLinks.length > 0) {
      refParts.push(`${entry.referenceLinks.length} lien(s)`);
    }
    const source = entry.appUsage
      ? 'Temps actif app'
      : entry.viaTimer === true
        ? 'Chrono'
        : 'Manuel';
    const row = [
      entry.date || '',
      entry.start || '',
      entry.end || '',
      Number.isFinite(Number(entry.mins)) ? String(Math.round(Number(entry.mins))) : '0',
      entry.activity || '',
      catLabel,
      entry.isAsync ? (entry.parallelWith ? `Oui (${entry.parallelWith})` : 'Oui') : 'Non',
      source,
      entry.content || '',
      tagsLabel,
      milestonesLabel,
      refParts.join(' · '),
    ];
    rows.push(row.map(escapeCsvCell).join(','));
  }
  return `\uFEFF${rows.join('\r\n')}`;
}

function triggerBrowserDownload({ content, filename, mimeType, doc, urlApi }) {
  const blob = new Blob([content], { type: mimeType });
  const a = doc.createElement('a');
  const objectUrl = urlApi.createObjectURL(blob);
  a.href = objectUrl;
  a.download = filename;
  a.click();
  setTimeout(() => urlApi.revokeObjectURL(objectUrl), 0);
}

export async function executeExport({
  content,
  filename,
  format = 'json',
  mimeType = format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json',
  destination = 'download',
  directoryHandle = null,
  win = typeof window !== 'undefined' ? window : null,
  doc = typeof document !== 'undefined' ? document : null,
  nav = typeof navigator !== 'undefined' ? navigator : null,
  urlApi = typeof URL !== 'undefined' ? URL : null,
} = {}) {
  const safeFormat = format === 'csv' ? 'csv' : 'json';
  const safeName = sanitizeExportFilename(filename, safeFormat);

  if (destination === 'picker') {
    if (typeof win?.showSaveFilePicker === 'function') {
      try {
        const handle = await win.showSaveFilePicker({
          suggestedName: safeName,
          types: [
            safeFormat === 'csv'
              ? { description: 'Fichier CSV (tableur)', accept: { 'text/csv': ['.csv'] } }
              : { description: 'Sauvegarde JSON TimeTracker', accept: { 'application/json': ['.json'] } },
          ],
        });
        const writable = await handle.createWritable();
        await writable.write(content);
        await writable.close();
        return {
          status: 'saved',
          destination: 'picker',
          filename: handle.name || safeName,
          locationLabel: handle.name || safeName,
        };
      } catch (err) {
        if (err?.name === 'AbortError') {
          return { status: 'cancelled', destination: 'picker', filename: safeName };
        }
        const isPickerBlocked = err?.name === 'SecurityError' || err?.name === 'NotAllowedError';
        if (!isPickerBlocked) {
          throw err;
        }
        triggerBrowserDownload({ content, filename: safeName, mimeType, doc, urlApi });
        return {
          status: 'saved',
          destination: 'download',
          fallbackFrom: 'picker',
          filename: safeName,
          locationLabel: `Téléchargements/${safeName}`,
        };
      }
    }
    triggerBrowserDownload({ content, filename: safeName, mimeType, doc, urlApi });
    return {
      status: 'saved',
      destination: 'download',
      fallbackFrom: 'picker',
      filename: safeName,
      locationLabel: `Téléchargements/${safeName}`,
    };
  }

  if (destination === 'directory') {
    if (!directoryHandle || typeof directoryHandle.getFileHandle !== 'function') {
      throw new Error('Veuillez d’abord choisir un dossier de destination.');
    }
    try {
      if (typeof directoryHandle.queryPermission === 'function') {
        const perm = await directoryHandle.queryPermission({ mode: 'readwrite' });
        if (perm !== 'granted' && typeof directoryHandle.requestPermission === 'function') {
          const nextPerm = await directoryHandle.requestPermission({ mode: 'readwrite' });
          if (nextPerm !== 'granted') {
            throw new Error('L’accès en écriture au dossier sélectionné a été refusé.');
          }
        }
      }
      const fileHandle = await directoryHandle.getFileHandle(safeName, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(content);
      await writable.close();
      const folderName = directoryHandle.name || 'Dossier choisi';
      return {
        status: 'saved',
        destination: 'directory',
        filename: safeName,
        locationLabel: `${folderName}/${safeName}`,
      };
    } catch (err) {
      if (err?.name === 'AbortError') {
        return { status: 'cancelled', destination: 'directory', filename: safeName };
      }
      throw err;
    }
  }

  if (destination === 'share') {
    if (typeof nav?.share !== 'function') {
      throw new Error('Le partage système n’est pas disponible sur cet appareil.');
    }
    try {
      const file = typeof File === 'function'
        ? new File([content], safeName, { type: mimeType })
        : null;
      const canShareFiles = file && (typeof nav.canShare !== 'function' || nav.canShare({ files: [file] }));
      if (canShareFiles) {
        await nav.share({ title: safeName, files: [file] });
      } else {
        await nav.share({ title: safeName, text: content });
      }
      return {
        status: 'saved',
        destination: 'share',
        filename: safeName,
        locationLabel: 'Partage système',
      };
    } catch (err) {
      if (err?.name === 'AbortError') {
        return { status: 'cancelled', destination: 'share', filename: safeName };
      }
      throw err;
    }
  }

  if (destination === 'clipboard') {
    if (typeof nav?.clipboard?.writeText !== 'function') {
      throw new Error('L’accès au presse-papiers n’est pas disponible.');
    }
    await nav.clipboard.writeText(content);
    return {
      status: 'saved',
      destination: 'clipboard',
      filename: safeName,
      locationLabel: 'Presse-papiers',
    };
  }

  triggerBrowserDownload({ content, filename: safeName, mimeType, doc, urlApi });
  return {
    status: 'saved',
    destination: 'download',
    filename: safeName,
    locationLabel: `Téléchargements/${safeName}`,
  };
}
