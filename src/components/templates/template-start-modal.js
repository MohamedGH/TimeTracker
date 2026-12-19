import { isolateModalEvents } from '../../core/modal-events.js';
import { flattenTemplateSteps, reorderTemplateSteps } from '../../state/template-actions.js';

function el(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== undefined) n.textContent = String(text);
  return n;
}

function btn(text, kind = '', behaviorTarget = null) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `btn ${kind}`.trim();
  b.textContent = text;
  if (behaviorTarget) b.dataset.behaviorTarget = behaviorTarget;
  return b;
}

function normalizeGroupKey(value) {
  return String(value || '').trim().toLowerCase();
}

function collectChoiceGroups(steps) {
  const groups = new Map();
  for (const step of steps) {
    const key = normalizeGroupKey(step.choiceGroup);
    if (!key) continue;
    if (!groups.has(key)) {
      groups.set(key, { key, label: String(step.choiceGroup).trim(), options: new Map() });
    }
    const optionId = step.choiceOptionId || step.id;
    if (!groups.get(key).options.has(optionId)) {
      groups.get(key).options.set(optionId, {
        id: optionId,
        label: step.choiceOptionLabel || step.activity || 'Option',
      });
    }
  }
  return [...groups.values()].map(group => ({
    ...group,
    options: [...group.options.values()],
  }));
}

function collectOptionalGroups(steps) {
  const groups = new Map();
  for (const step of steps) {
    if (!step.optionalGroupId) continue;
    if (!groups.has(step.optionalGroupId)) {
      groups.set(step.optionalGroupId, {
        id: step.optionalGroupId,
        label: step.optionalLabel || step.activity || 'Étape facultative',
      });
    }
  }
  return [...groups.values()];
}

export function renderTemplateStartPickerModal({
  state,
  modal,
  onClose,
  onStartWithIndex,
}) {
  const templates = Array.isArray(state?.activityTemplates) ? state.activityTemplates : [];
  const template = modal?.template || templates.find(t => t.id === modal?.templateId);
  if (!template) return document.createDocumentFragment();

  const flattenedSteps = flattenTemplateSteps(template, templates);
  let draftSteps = (flattenedSteps.length ? flattenedSteps : template.steps).map((step, i) => ({
    ...step,
    _origIdx: i,
    _included: true,
  }));
  const choiceGroups = collectChoiceGroups(draftSteps);
  const optionalGroups = collectOptionalGroups(draftSteps);
  const choiceSelections = new Map();
  for (const group of choiceGroups) {
    if (group.options.length) choiceSelections.set(group.key, group.options[0].id);
  }
  const optionalSelections = new Set();

  function refreshIncludedFlags() {
    for (const step of draftSteps) {
      let included = true;
      if (step.choiceGroup) {
        const selectedOption = choiceSelections.get(normalizeGroupKey(step.choiceGroup));
        included = (step.choiceOptionId || step.id) === selectedOption;
      }
      if (included && step.optionalGroupId) {
        included = optionalSelections.has(step.optionalGroupId);
      }
      step._included = included;
    }
  }
  refreshIncludedFlags();

  const initialStart = Number.isInteger(modal?.startIndex) && modal.startIndex >= 0 && modal.startIndex < draftSteps.length
    ? modal.startIndex
    : 0;
  let hasExplicitSelection = Number.isInteger(modal?.startIndex) && modal.startIndex > 0;
  let selectedStepId = draftSteps.find(step => step._included && step._origIdx === initialStart)?.id
    || draftSteps.find(step => step._included)?.id
    || null;

  const overlay = el('div', 'modal-overlay');
  const box = el('div', 'modal-box template-start-picker-modal');
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', `Démarrer « ${template.name} »`);

  const head = el('div', 'modal-head');
  head.appendChild(el('h2', 'card-title', `Démarrer : ${template.name}`));
  const closeBtn = btn('×', 'modal-close', 'modal-close');
  closeBtn.onclick = onClose;
  head.appendChild(closeBtn);

  const body = el('div', 'template-modal-body');
  body.appendChild(
    el(
      'p',
      'muted template-modal-desc',
      'Choisissez les variantes à utiliser, activez les étapes facultatives, puis ajustez l’ordre ou le point de départ pour cette session.'
    )
  );

  const selectionPanel = el('div', 'template-start-selection-panel');
  const stepsList = el('div', 'template-start-steps-list');
  const footer = el('div', 'action-row template-modal-footer');
  const cancelBtn = btn('Annuler', 'secondary', 'template-start-cancel');
  cancelBtn.onclick = onClose;
  const startBtn = btn('▶ Lancer', 'primary', 'template-start-confirm');
  footer.append(cancelBtn, startBtn);

  function getIncludedSteps() {
    return draftSteps.filter(step => step._included);
  }

  function ensureValidSelectedStep() {
    const included = getIncludedSteps();
    if (!included.length) {
      selectedStepId = null;
      return;
    }
    if (!hasExplicitSelection || !included.some(step => step.id === selectedStepId)) {
      selectedStepId = included[0].id;
    }
  }

  function updateStartButton() {
    const included = getIncludedSteps();
    const startIdx = included.findIndex(step => step.id === selectedStepId);
    if (!included.length || startIdx < 0) {
      startBtn.disabled = true;
      startBtn.textContent = '▶ Choisissez au moins une étape';
      return;
    }
    startBtn.disabled = false;
    startBtn.textContent = `▶ Lancer à l’étape ${startIdx + 1}`;
  }

  function renderSelectionPanel() {
    selectionPanel.replaceChildren();
    if (choiceGroups.length) {
      selectionPanel.appendChild(el('h3', 'template-start-selection-title', 'Choisir les variantes'));
      choiceGroups.forEach((group, groupIndex) => {
        const card = el('section', 'template-start-choice-card');
        card.appendChild(el('strong', 'template-start-choice-title', group.label));
        const options = el('div', 'template-start-choice-options');
        group.options.forEach(option => {
          const label = el('label', 'template-start-choice-option');
          const radio = document.createElement('input');
          radio.type = 'radio';
          radio.name = `template-choice-${groupIndex}`;
          radio.value = option.id;
          radio.checked = choiceSelections.get(group.key) === option.id;
          radio.dataset.templateChoiceGroup = group.key;
          radio.dataset.templateChoiceOption = option.id;
          radio.onchange = () => {
            choiceSelections.set(group.key, option.id);
            refreshIncludedFlags();
            renderStepsList();
            renderSelectionPanel();
          };
          label.append(radio, el('span', null, option.label));
          options.appendChild(label);
        });
        card.appendChild(options);
        selectionPanel.appendChild(card);
      });
    }

    if (optionalGroups.length) {
      selectionPanel.appendChild(el('h3', 'template-start-selection-title', 'Étapes facultatives'));
      const optionalList = el('div', 'template-start-optional-list');
      optionalGroups.forEach(group => {
        const label = el('label', 'template-start-optional-option');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = optionalSelections.has(group.id);
        checkbox.dataset.templateOptionalGroup = group.id;
        checkbox.onchange = () => {
          if (checkbox.checked) optionalSelections.add(group.id);
          else optionalSelections.delete(group.id);
          refreshIncludedFlags();
          renderStepsList();
          renderSelectionPanel();
        };
        label.append(checkbox, el('span', null, group.label));
        optionalList.appendChild(label);
      });
      selectionPanel.appendChild(optionalList);
    }

    selectionPanel.hidden = choiceGroups.length === 0 && optionalGroups.length === 0;
  }

  function renderStepsList() {
    ensureValidSelectedStep();
    stepsList.replaceChildren();
    const includedCount = getIncludedSteps().length;

    draftSteps.forEach((step, idx) => {
      const isSelected = step._included && step.id === selectedStepId;
      const row = el(
        'div',
        `template-start-step-row ${isSelected ? 'is-selected' : ''} ${!step._included ? 'is-skipped' : ''}`.trim()
      );
      row.dataset.templateStartStepIndex = String(idx);

      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'template-start-index';
      radio.value = String(idx);
      radio.checked = isSelected;
      radio.disabled = !step._included;
      radio.setAttribute('aria-label', `Commencer à l’étape ${step.activity}`);
      radio.onchange = () => {
        if (!step._included) return;
        hasExplicitSelection = true;
        selectedStepId = step.id;
        renderStepsList();
      };

      const info = el('div', 'template-start-step-info');
      info.onclick = () => {
        if (!step._included) return;
        hasExplicitSelection = true;
        selectedStepId = step.id;
        renderStepsList();
      };
      info.appendChild(el('strong', null, `${idx + 1}. ${step.activity}`));
      if (step.sourceTemplateName) {
        info.appendChild(el('span', 'template-substep-origin', ` (${step.sourceTemplateName})`));
      }
      if (step.targetMins) {
        info.appendChild(el('span', 'muted', ` (~${step.targetMins} min)`));
      }

      const controls = el('div', 'template-start-step-controls');
      const upBtn = btn('↑', 'small secondary', 'template-start-move-up');
      upBtn.title = 'Monter';
      upBtn.setAttribute('aria-label', `Monter ${step.activity}`);
      upBtn.disabled = idx === 0;
      upBtn.onclick = (e) => {
        e.stopPropagation();
        draftSteps = reorderTemplateSteps(draftSteps, idx, idx - 1);
        renderStepsList();
      };

      const downBtn = btn('↓', 'small secondary', 'template-start-move-down');
      downBtn.title = 'Descendre';
      downBtn.setAttribute('aria-label', `Descendre ${step.activity}`);
      downBtn.disabled = idx === draftSteps.length - 1;
      downBtn.onclick = (e) => {
        e.stopPropagation();
        draftSteps = reorderTemplateSteps(draftSteps, idx, idx + 1);
        renderStepsList();
      };
      controls.append(upBtn, downBtn);

      if (step.optionalGroupId || step.choiceGroup) {
        controls.appendChild(el(
          'span',
          'template-start-step-mode',
          step.choiceGroup ? `Variante · ${step.choiceGroup}` : 'Facultative'
        ));
      } else {
        const skipToggleBtn = btn(
          step._included ? 'Passer' : 'Inclure',
          `small ${step._included ? 'secondary' : 'primary'}`,
          'template-start-toggle-skip'
        );
        skipToggleBtn.setAttribute('aria-label', step._included ? `Passer ${step.activity}` : `Inclure ${step.activity}`);
        skipToggleBtn.disabled = step._included && includedCount <= 1;
        skipToggleBtn.onclick = (e) => {
          e.stopPropagation();
          if (step._included && includedCount <= 1) return;
          step._included = !step._included;
          renderStepsList();
        };
        controls.appendChild(skipToggleBtn);
      }

      row.append(radio, info, controls);
      stepsList.appendChild(row);
    });

    updateStartButton();
  }

  startBtn.onclick = () => {
    const included = getIncludedSteps();
    if (!included.length) return;
    const startIdx = Math.max(0, included.findIndex(step => step.id === selectedStepId));
    const cleanSteps = included.map(({ _included, _origIdx, ...rest }) => rest);
    onStartWithIndex(template.id, startIdx, cleanSteps);
  };

  renderSelectionPanel();
  renderStepsList();
  body.append(selectionPanel, stepsList, footer);

  box.append(head, body);
  overlay.appendChild(box);
  isolateModalEvents(overlay, box, { onBackdropClose: onClose });
  return overlay;
}
