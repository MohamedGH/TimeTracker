function element(tag, className = '', text = undefined) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}

function formatMinutes(value) {
  const mins = Math.max(0, Math.round(Number(value) || 0));
  const hours = Math.floor(mins / 60);
  const rest = mins % 60;
  if (!hours) return rest + ' min';
  return rest ? hours + ' h ' + rest + ' min' : hours + ' h';
}

function formatDay(value) {
  const parts = String(value || '').split('-');
  return parts.length === 3 ? parts[2] + '/' + parts[1] + '/' + parts[0] : String(value || '');
}

function chronologically(a, b) {
  return String(a.date || '').localeCompare(String(b.date || ''))
    || String(a.start || '').localeCompare(String(b.start || ''))
    || String(a.end || '').localeCompare(String(b.end || ''));
}

/**
 * Small history importer embedded in the saved-activity editor.
 * It converts already-recorded timer sessions from one selected day into reusable
 * process steps, preserving the chronological order and observed durations.
 */
export function renderActivityProcessHistoryBuilder({
  entries = [],
  categories = [],
  defaultCategoryId = null,
  onImport = () => {},
} = {}) {
  const timedEntries = (Array.isArray(entries) ? entries : [])
    .filter(entry => entry?.viaTimer === true && entry?.activity && entry?.date && entry?.entryKind !== 'app_observation')
    .slice()
    .sort(chronologically);
  const dates = [...new Set(timedEntries.map(entry => entry.date))].sort((a, b) => b.localeCompare(a));
  const root = element('section', 'process-history-builder');
  root.dataset.processHistoryBuilder = 'true';

  const header = element('div', 'process-history-builder-header');
  header.append(
    element('strong', '', 'Générer les étapes depuis les chronos'),
    element('span', 'muted', 'Sélectionnez une journée enregistrée pour reconstruire le déroulement du processus.')
  );
  root.appendChild(header);

  if (!dates.length) {
    root.appendChild(element('p', 'muted process-history-empty', 'Aucun chrono enregistré disponible. Enregistrez quelques chronos, puis revenez ici pour les importer.'));
    return root;
  }

  const categoryById = new Map((Array.isArray(categories) ? categories : []).map(category => [category.id, category]));
  const controls = element('div', 'process-history-controls');
  const dateField = element('label', 'process-history-date-field');
  dateField.appendChild(element('span', 'muted', 'Journée source'));
  const dateSelect = document.createElement('select');
  dateSelect.dataset.processHistoryDate = 'true';
  dates.forEach(date => {
    const option = document.createElement('option');
    option.value = date;
    option.textContent = formatDay(date);
    dateSelect.appendChild(option);
  });
  dateSelect.value = dates[0];
  dateField.appendChild(dateSelect);

  const selectionMeta = element('span', 'muted process-history-selection-count');
  controls.append(dateField, selectionMeta);
  root.appendChild(controls);

  const list = element('div', 'process-history-entry-list');
  const footer = element('div', 'process-history-footer');
  const selectAll = element('button', 'btn small secondary', 'Tout sélectionner');
  selectAll.type = 'button';
  selectAll.dataset.processHistorySelectAll = 'true';
  const importButton = element('button', 'btn small primary', 'Importer comme étapes');
  importButton.type = 'button';
  importButton.dataset.processHistoryImport = 'true';
  footer.append(selectAll, importButton);
  root.append(list, footer);

  let selectedIds = new Set();

  function getCurrentDayEntries() {
    return timedEntries.filter(entry => entry.date === dateSelect.value);
  }

  function selectedEntries() {
    return getCurrentDayEntries().filter(entry => selectedIds.has(entry.id));
  }

  function updateSelection() {
    const selected = selectedEntries();
    selectionMeta.textContent = selected.length + ' / ' + getCurrentDayEntries().length + ' chronos sélectionnés';
    importButton.textContent = 'Importer ' + selected.length + ' étape' + (selected.length > 1 ? 's' : '');
    importButton.disabled = selected.length === 0;
    selectAll.textContent = selected.length === getCurrentDayEntries().length
      ? 'Tout désélectionner'
      : 'Tout sélectionner';
  }

  function renderEntries() {
    list.replaceChildren();
    const currentEntries = getCurrentDayEntries();
    if (!selectedIds.size) selectedIds = new Set(currentEntries.map(entry => entry.id));
    currentEntries.forEach(entry => {
      const row = element('label', 'process-history-entry');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = selectedIds.has(entry.id);
      checkbox.dataset.processHistoryEntry = entry.id;
      const detail = element('span', 'process-history-entry-detail');
      const title = element('strong', '', entry.activity);
      const category = categoryById.get(entry.categoryId);
      const meta = [entry.start && entry.end ? entry.start + '–' + entry.end : '', category?.label || 'Sans catégorie', formatMinutes(entry.mins)]
        .filter(Boolean)
        .join(' · ');
      detail.append(title, element('span', 'muted', meta));
      row.append(checkbox, detail);
      checkbox.onchange = () => {
        if (checkbox.checked) selectedIds.add(entry.id);
        else selectedIds.delete(entry.id);
        updateSelection();
      };
      list.appendChild(row);
    });
    updateSelection();
  }

  dateSelect.onchange = () => {
    selectedIds = new Set(getCurrentDayEntries().map(entry => entry.id));
    renderEntries();
  };
  selectAll.onclick = () => {
    const currentEntries = getCurrentDayEntries();
    selectedIds = selectedIds.size === currentEntries.length
      ? new Set()
      : new Set(currentEntries.map(entry => entry.id));
    renderEntries();
  };
  importButton.onclick = () => {
    const chosen = selectedEntries().slice().sort(chronologically);
    if (!chosen.length) return;
    const steps = chosen.map(entry => ({
      id: crypto.randomUUID(),
      activity: String(entry.activity || '').trim(),
      categoryId: entry.categoryId || defaultCategoryId || null,
      targetMins: Math.max(1, Math.round(Number(entry.mins) || 1)),
    }));
    onImport(steps);
  };

  renderEntries();
  return root;
}
