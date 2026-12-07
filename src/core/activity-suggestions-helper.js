/**
 * Activity Suggestions Helper — Reusable interactive activity suggestions
 * attached directly underneath activity text inputs, filtered by selected category/subcategory.
 */

import { getDescendants, compareFrenchLabels } from './category-tree.js';
import { getUsualCategoryForActivity } from './suggestions-engine.js';
import { disableNativeDatalistPopup } from './viewport-keyboard.js';
import { normalizeSearchText } from './ui-state.js';

export function attachActivitySuggestionsToInput({
  input,
  categorySelect,
  categories = [],
  activities = [],
  entries = [],
  onSelect,
} = {}) {
  if (!input || !categorySelect) return () => {};

  const listId = `activity-suggestions-${crypto.randomUUID()}`;
  const datalist = document.createElement('datalist');
  datalist.id = listId;
  input.setAttribute('list', listId);
  disableNativeDatalistPopup(input);

  const visibleList = document.createElement('div');
  visibleList.className = 'activity-suggestions';
  input.after(datalist, visibleList);

  const refresh = () => {
    const selectedId = categorySelect.value;
    const rawQuery = String(input.value || '').trim();
    const query = normalizeSearchText(rawQuery);
    datalist.replaceChildren();
    visibleList.replaceChildren();

    const allowed = selectedId
      ? new Set([selectedId, ...getDescendants(categories, selectedId).map(x => x.id)])
      : null;
    const seen = new Set();
    const matches = [];

    for (const a of (Array.isArray(activities) ? activities : [])) {
      const name = String(a.label || a.name || a.activity || '').trim();
      const categoryId = a.categoryId ?? a.cat;
      if (!name || seen.has(name.toLowerCase())) continue;
      if (allowed && (!categoryId || !allowed.has(categoryId))) continue;
      if (query && !normalizeSearchText(name).includes(query)) continue;
      seen.add(name.toLowerCase());
      matches.push(name);
    }

    matches.sort(compareFrenchLabels);

    for (const e of (Array.isArray(entries) ? entries : [])) {
      const name = String(e.activity || '').trim();
      if (!name || seen.has(name.toLowerCase())) continue;
      if (allowed && (!e.categoryId || !allowed.has(e.categoryId))) continue;
      if (query && !normalizeSearchText(name).includes(query)) continue;
      seen.add(name.toLowerCase());
      matches.push(name);
    }

    if (!matches.length) {
      if (query) {
        const info = document.createElement('p');
        info.className = 'muted';
        info.textContent = `Aucune suggestion existante pour « ${query} ». Appuyez sur Entrée ou enregistrez pour créer.`;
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
      return;
    }

    for (const name of matches.slice(0, 6)) {
      const option = document.createElement('option');
      option.value = name;
      datalist.appendChild(option);

      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'btn small secondary activity-suggestion-select';
      chip.textContent = name;
      chip.onclick = () => {
        input.value = name;
        input.focus();
        const catId = getUsualCategoryForActivity(name, entries, activities);
        if (catId && categorySelect.value !== catId) {
          categorySelect.value = catId;
          categorySelect.dispatchEvent(new Event('change', { bubbles: true }));
        }
        onSelect?.(name);
        refresh();
      };
      visibleList.appendChild(chip);
    }
  };

  const handleCategoryChange = () => refresh();
  const handleInput = () => {
    const val = input.value.trim();
    if (val) {
      const usualCatId = getUsualCategoryForActivity(val, entries, activities);
      if (usualCatId && categorySelect.value !== usualCatId) {
        categorySelect.value = usualCatId;
        categorySelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
    onSelect?.(input.value);
    refresh();
  };

  categorySelect.addEventListener('change', handleCategoryChange);
  input.addEventListener('input', handleInput);
  refresh();

  return () => {
    categorySelect.removeEventListener('change', handleCategoryChange);
    input.removeEventListener('remove', handleInput);
    datalist.remove();
    visibleList.remove();
  };
}
