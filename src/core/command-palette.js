import { normalizeSearchText } from './ui-state.js';

const DEFAULT_LIMIT = 28;

/**
 * Filter command palette items with accent-insensitive, case-insensitive,
 * token-based matching. Every query token must occur in searchable text.
 */
export function filterCommandPaletteItems(items, query = '', { limit = DEFAULT_LIMIT } = {}) {
  const safeItems = Array.isArray(items)
    ? items.filter(item => item && typeof item.label === 'string' && typeof item.action === 'function')
    : [];
  const rawLimit = Number(limit);
  const maxItems = Number.isFinite(rawLimit) ? Math.max(0, Math.floor(rawLimit)) : DEFAULT_LIMIT;
  if (maxItems === 0) return [];

  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return safeItems.slice(0, maxItems);

  const terms = normalizedQuery.split(/\s+/).filter(Boolean);
  return safeItems
    .map((item, index) => {
      const label = normalizeSearchText(item.label);
      const searchableText = normalizeSearchText([
        item.label,
        item.description,
        item.keywords,
      ].filter(Boolean).join(' '));

      if (!terms.every(term => searchableText.includes(term))) return null;

      let score = 0;
      if (label === normalizedQuery) score += 1000;
      else if (label.startsWith(normalizedQuery)) score += 500;
      else if (label.includes(normalizedQuery)) score += 250;

      for (const term of terms) {
        if (label === term) score += 180;
        else if (label.startsWith(term)) score += 90;
        else if (label.split(/\s+/).some(word => word.startsWith(term))) score += 60;
        else if (label.includes(term)) score += 35;
        else score += 5;
      }

      return { item, index, score };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, maxItems)
    .map(result => result.item);
}

/** Move the active selection and wrap at either end of the result list. */
export function moveCommandPaletteSelection(currentIndex, direction, itemCount) {
  const count = Math.max(0, Math.floor(Number(itemCount) || 0));
  if (count === 0) return 0;
  const current = Number.isFinite(Number(currentIndex)) ? Math.trunc(Number(currentIndex)) : 0;
  const step = Number(direction) < 0 ? -1 : 1;
  return ((current + step) % count + count) % count;
}
