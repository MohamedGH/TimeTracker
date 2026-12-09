/**
 * Activity Suggestions Helper — Reusable interactive activity suggestions
 * attached to activity text inputs, filtered by both entered text and selected category/subcategory.
 */

import { getDescendants, compareFrenchLabels, formatCategoryPath } from './category-tree.js';
import { getUsualCategoryForActivity } from './suggestions-engine.js';
import { disableNativeDatalistPopup } from './viewport-keyboard.js';
import { normalizeSearchText } from './ui-state.js';

export function attachActivitySuggestionsToInput({
  input,
  categorySelect,
  categories = [],
  activities = [],
  entries = [],
  container = null,
  maxVisible = 10,
  canAutoSetCategory = null,
  allowCrossCategoryFallback = true,
  onSelect,
  onProgrammaticCategoryChange,
} = {}) {
  if (!input || !categorySelect) return () => {};

  const safeCategories = Array.isArray(categories) ? categories : [];
  const safeActivities = Array.isArray(activities) ? activities : [];
  const safeEntries = Array.isArray(entries) ? entries : [];

  const listId = `activity-suggestions-${crypto.randomUUID()}`;
  const datalist = document.createElement('datalist');
  datalist.id = listId;
  input.setAttribute('list', listId);
  disableNativeDatalistPopup(input);

  const visibleList = document.createElement('div');
  visibleList.className = 'activity-suggestions';
  if (container && typeof container.appendChild === 'function') {
    input.after(datalist);
    container.appendChild(visibleList);
  } else {
    input.after(datalist, visibleList);
  }

  // Build unified candidate directory once per attachment (saved activities + historical entries)
  const candidatesByKey = new Map();
  for (const a of safeActivities) {
    const name = String(a?.label || a?.name || a?.activity || '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const categoryId = a.categoryId ?? a.cat ?? null;
    const useCount = Math.max(0, Number(a.useCount) || 0);
    if (!candidatesByKey.has(key)) {
      candidatesByKey.set(key, {
        name,
        normName: normalizeSearchText(name),
        categoryId,
        useCount,
      });
    }
  }
  for (const e of safeEntries) {
    const name = String(e?.activity || '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const existing = candidatesByKey.get(key);
    const categoryId = e.categoryId ?? e.cat ?? null;
    if (!existing) {
      candidatesByKey.set(key, {
        name,
        normName: normalizeSearchText(name),
        categoryId,
        useCount: 1,
      });
    } else {
      existing.useCount += 1;
      if (!existing.categoryId && categoryId) existing.categoryId = categoryId;
    }
  }

  const allCandidates = [...candidatesByKey.values()].map(item => {
    const catPath = item.categoryId ? formatCategoryPath(safeCategories, item.categoryId) : '';
    return {
      ...item,
      catPath,
      normCatPath: normalizeSearchText(catPath),
    };
  });

  const applyProgrammaticCategory = (catId) => {
    if (!catId || !safeCategories.some(c => c.id === catId)) return;
    if (categorySelect.value === catId) return;
    onProgrammaticCategoryChange?.(catId);
    categorySelect.value = catId;
    categorySelect.dispatchEvent(new Event('change', { bubbles: true }));
  };

  const scoreMatch = (item, query) => {
    if (!query) return 0;
    if (item.normName === query) return 4;
    if (item.normName.startsWith(query)) return 3;
    if (item.normName.includes(query)) return 2;
    if (item.normCatPath && item.normCatPath.includes(query)) return 1;
    return 0;
  };

  const sortRanked = (list, query) => {
    return [...list].sort((a, b) => {
      if (query) {
        const sDiff = scoreMatch(b, query) - scoreMatch(a, query);
        if (sDiff !== 0) return sDiff;
      }
      if (b.useCount !== a.useCount) return b.useCount - a.useCount;
      return compareFrenchLabels(a.name, b.name);
    });
  };

  const createChip = (item, { showCategory = false, forceSetCategory = false } = {}) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `btn small secondary activity-suggestion-select${showCategory ? ' is-cross-category' : ''}`;
    chip.dataset.suggestionName = item.name;
    if (item.categoryId) chip.dataset.suggestionCategoryId = item.categoryId;
    chip.textContent = showCategory && item.catPath
      ? `${item.name} (${item.catPath})`
      : item.name;
    chip.onclick = () => {
      input.value = item.name;
      input.focus();
      const targetCatId = item.categoryId || getUsualCategoryForActivity(item.name, safeEntries, safeActivities);
      if (forceSetCategory && targetCatId) {
        applyProgrammaticCategory(targetCatId);
      } else if (targetCatId && (!categorySelect.value || canAutoSetCategory?.() !== false)) {
        applyProgrammaticCategory(targetCatId);
      }
      onSelect?.(item.name, item);
      refresh();
    };
    return chip;
  };

  const refresh = () => {
    const selectedId = categorySelect.value || '';
    const rawQuery = String(input.value || '').trim();
    const query = normalizeSearchText(rawQuery);
    datalist.replaceChildren();
    visibleList.replaceChildren();

    const allowed = selectedId
      ? new Set([selectedId, ...getDescendants(safeCategories, selectedId).map(x => x.id)])
      : null;

    const primaryRaw = allCandidates.filter((item) => {
      if (allowed && (!item.categoryId || !allowed.has(item.categoryId))) return false;
      if (query && scoreMatch(item, query) <= 0) return false;
      return true;
    });
    const primaryMatches = sortRanked(primaryRaw, query);

    if (primaryMatches.length > 0) {
      const cap = Math.max(1, Number(maxVisible) || 10);
      for (const item of primaryMatches.slice(0, cap)) {
        const option = document.createElement('option');
        option.value = item.name;
        datalist.appendChild(option);
        visibleList.appendChild(
          createChip(item, { showCategory: !selectedId && Boolean(item.catPath) })
        );
      }
      return;
    }

    // Fallback: if a category is selected AND user typed text that matches activities in other categories
    if (selectedId && query && allowCrossCategoryFallback) {
      const fallbackRaw = allCandidates.filter(item =>
        (!item.categoryId || !allowed.has(item.categoryId)) && scoreMatch(item, query) > 0
      );
      const fallbackMatches = sortRanked(fallbackRaw, query);
      if (fallbackMatches.length > 0) {
        const hint = document.createElement('p');
        hint.className = 'muted activity-suggestions-fallback-hint';
        hint.textContent = `Aucune dans cette catégorie pour « ${rawQuery} » — autres catégories :`;
        visibleList.appendChild(hint);

        const cap = Math.max(1, Math.min(6, Number(maxVisible) || 10));
        for (const item of fallbackMatches.slice(0, cap)) {
          const option = document.createElement('option');
          option.value = item.name;
          datalist.appendChild(option);
          visibleList.appendChild(createChip(item, { showCategory: true, forceSetCategory: true }));
        }
        return;
      }
    }

    if (query) {
      const info = document.createElement('p');
      info.className = 'muted';
      info.textContent = `Aucune suggestion existante pour « ${rawQuery} ». Appuyez sur Entrée ou enregistrez pour créer.`;
      visibleList.appendChild(info);
    } else if (!selectedId) {
      const p = document.createElement('p');
      p.className = 'muted';
      p.textContent = 'Choisissez une catégorie ou commencez à taper un nom d’activité.';
      visibleList.appendChild(p);
    } else {
      const p = document.createElement('p');
      p.className = 'muted';
      p.textContent = 'Aucune activité enregistrée pour cette catégorie.';
      visibleList.appendChild(p);
    }
  };

  const handleCategoryChange = () => refresh();
  const handleInput = () => {
    const val = input.value.trim();
    if (val && (!categorySelect.value || canAutoSetCategory?.() !== false)) {
      const usualCatId = getUsualCategoryForActivity(val, safeEntries, safeActivities);
      if (usualCatId && categorySelect.value !== usualCatId) {
        applyProgrammaticCategory(usualCatId);
      }
    }
    onSelect?.(input.value, null);
    refresh();
  };

  categorySelect.addEventListener('change', handleCategoryChange);
  input.addEventListener('input', handleInput);
  refresh();

  return () => {
    categorySelect.removeEventListener('change', handleCategoryChange);
    input.removeEventListener('input', handleInput);
    datalist.remove();
    visibleList.remove();
  };
}
