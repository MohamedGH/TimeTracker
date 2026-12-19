import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  normalizeActivityTemplate,
  validateActivityTemplate,
  saveActivityTemplate,
  wouldTemplateCreateCycle,
  flattenTemplateSteps,
  computeTemplateSummary,
  startTemplateRun,
  resolveTemplateSteps,
  buildEntriesFromTemplate,
} from '../src/state/template-actions.js';
import { createStateManager } from '../src/core/state-manager.js';
import { createUI } from '../src/ui.js';
import { buildExportPayload, parseImportPayload } from '../src/core/import-export.js';

const CATEGORIES = [
  { id: 'transport', label: 'Transport', color: '#8B93A1', parentId: null, builtin: true },
  { id: 'etude', label: 'Étude', color: '#3F7068', parentId: null, builtin: true },
  { id: 'autre', label: 'Autre', color: '#948C7E', parentId: null, builtin: true },
];

describe('Nested Templates (gabarits dans des gabarits) domain logic', () => {
  it('detects direct and indirect cycles cleanly', () => {
    const tA = normalizeActivityTemplate({
      id: 'tpl-a',
      name: 'Gabarit A',
      steps: [{ id: 's1', activity: 'Étape A', categoryId: 'etude', targetMins: 10 }],
    }, CATEGORIES);
    const tB = normalizeActivityTemplate({
      id: 'tpl-b',
      name: 'Gabarit B',
      steps: [{ id: 's2', type: 'template', templateId: 'tpl-a', activity: 'Gabarit A' }],
    }, CATEGORIES);
    const templates = [tA, tB];

    // Self cycle
    expect(wouldTemplateCreateCycle(templates, 'tpl-a', 'tpl-a')).toBe(true);
    // Indirect cycle: A -> B -> A
    expect(wouldTemplateCreateCycle(templates, 'tpl-a', 'tpl-b')).toBe(true);
    // Safe direction: C -> B -> A
    expect(wouldTemplateCreateCycle(templates, 'tpl-c', 'tpl-b')).toBe(false);

    const invalid = validateActivityTemplate(
      {
        id: 'tpl-a',
        name: 'Gabarit A',
        steps: [{ type: 'template', templateId: 'tpl-b', activity: 'Gabarit B' }],
      },
      { allTemplates: templates }
    );
    expect(invalid.valid).toBe(false);
    expect(invalid.error).toContain('s’inclure lui-même');
  });

  it('recursively flattens nested templates for summaries, runs, and manual entries', () => {
    const prep = normalizeActivityTemplate({
      id: 'tpl-prep',
      name: 'Préparation',
      steps: [
        { id: 'p1', activity: 'Préparer sac', categoryId: 'autre', targetMins: 5 },
        { id: 'p2', activity: 'Trajet', categoryId: 'transport', targetMins: 15 },
      ],
    }, CATEGORIES);

    const core = normalizeActivityTemplate({
      id: 'tpl-core',
      name: 'Séance étude',
      steps: [
        { id: 'c1', type: 'template', templateId: 'tpl-prep', activity: 'Préparation' },
        { id: 'c2', activity: 'Révision', categoryId: 'etude', targetMins: 40 },
      ],
    }, CATEGORIES);

    const fullDay = normalizeActivityTemplate({
      id: 'tpl-full',
      name: 'Matinée complète',
      steps: [
        { id: 'f1', type: 'template', templateId: 'tpl-core', activity: 'Séance étude' },
        { id: 'f2', activity: 'Pause thé', categoryId: 'autre', targetMins: 10 },
      ],
    }, CATEGORIES);

    const allTemplates = [prep, core, fullDay];

    const flattened = flattenTemplateSteps(fullDay, allTemplates);
    expect(flattened.map(s => s.activity)).toEqual([
      'Préparer sac',
      'Trajet',
      'Révision',
      'Pause thé',
    ]);
    expect(flattened[0].sourceTemplateName).toBe('Préparation');
    expect(flattened[2].sourceTemplateName).toBe('Séance étude');
    expect(flattened[3].sourceTemplateName).toBeUndefined();

    expect(computeTemplateSummary(fullDay, allTemplates)).toMatchObject({
      stepCount: 4,
      totalMins: 70,
      hasNested: true,
    });

    const started = startTemplateRun(fullDay, { allTemplates, startIndex: 1 });
    expect(started.run.steps).toHaveLength(4);
    expect(started.firstStep.activity).toBe('Trajet');

    const manualEntries = buildEntriesFromTemplate(fullDay, {
      allTemplates,
      date: '2026-12-01',
      startTime: '08:00',
    });
    expect(manualEntries.map(e => `${e.start}-${e.end} ${e.activity}`)).toEqual([
      '08:00-08:05 Préparer sac',
      '08:05-08:20 Trajet',
      '08:20-09:00 Révision',
      '09:00-09:10 Pause thé',
    ]);

    // Round-trip JSON export/import keeps nested steps intact
    const exported = buildExportPayload({
      entries: [],
      savedActivities: [],
      categories: CATEGORIES,
      activityTemplates: allTemplates,
    });
    const reimported = parseImportPayload(JSON.stringify(exported));
    expect(reimported.activityTemplates).toHaveLength(3);
    const reimportedFull = reimported.activityTemplates.find(t => t.id === 'tpl-full');
    expect(reimportedFull.steps[0].type).toBe('template');
    expect(reimportedFull.steps[0].templateId).toBe('tpl-core');
  });

  it('resolves optional steps and mutually exclusive nested-template variants per run', () => {
    const walk = normalizeActivityTemplate({
      id: 'tpl-walk',
      name: 'Trajet à pied',
      steps: [
        { id: 'walk-step', activity: 'Marcher', categoryId: 'transport', targetMins: 12 },
      ],
    }, CATEGORIES);
    const car = normalizeActivityTemplate({
      id: 'tpl-car',
      name: 'Trajet en voiture',
      steps: [
        { id: 'car-step', activity: 'Conduire', categoryId: 'transport', targetMins: 8 },
        { id: 'park-step', activity: 'Se garer', categoryId: 'transport', targetMins: 3 },
      ],
    }, CATEGORIES);

    const saved = saveActivityTemplate([walk, car], {
      id: 'tpl-mosque',
      name: 'Aller à la mosquée',
      steps: [
        {
          id: 'walk-option',
          type: 'template',
          templateId: 'tpl-walk',
          activity: 'Trajet à pied',
          inclusionMode: 'choice',
          choiceGroup: 'Mode de trajet',
        },
        {
          id: 'car-option',
          type: 'template',
          templateId: 'tpl-car',
          activity: 'Trajet en voiture',
          inclusionMode: 'choice',
          choiceGroup: 'Mode de trajet',
        },
        {
          id: 'priere-option',
          activity: 'Prière',
          categoryId: 'autre',
          targetMins: 20,
          inclusionMode: 'optional',
        },
      ],
    }, CATEGORIES);
    const parent = saved.template;
    const allTemplates = saved.templates;
    const flattened = flattenTemplateSteps(parent, allTemplates);

    expect(flattened.map(step => step.activity)).toEqual([
      'Marcher',
      'Conduire',
      'Se garer',
      'Prière',
    ]);
    expect(flattened[0]).toMatchObject({
      choiceGroup: 'Mode de trajet',
      choiceOptionId: 'walk-option',
      choiceOptionLabel: 'Trajet à pied',
    });
    expect(flattened[3]).toMatchObject({
      optionalGroupId: 'priere-option',
      optionalLabel: 'Prière',
    });

    const defaultSteps = resolveTemplateSteps(flattened);
    expect(defaultSteps.map(step => step.activity)).toEqual(['Marcher']);

    const carAndPrayer = resolveTemplateSteps(flattened, {
      choiceSelections: { 'mode de trajet': 'car-option' },
      optionalGroupIds: ['priere-option'],
    });
    expect(carAndPrayer.map(step => step.activity)).toEqual(['Conduire', 'Se garer', 'Prière']);

    const started = startTemplateRun(parent, {
      allTemplates,
      steps: carAndPrayer,
    });
    expect(started.run.steps.map(step => step.activity)).toEqual(['Conduire', 'Se garer', 'Prière']);
    expect(started.firstStep.activity).toBe('Conduire');

    const manualEntries = buildEntriesFromTemplate(parent, {
      allTemplates,
      date: '2026-12-19',
      startTime: '08:00',
      choiceSelections: { 'mode de trajet': 'car-option' },
      optionalGroupIds: ['priere-option'],
    });
    expect(manualEntries.map(entry => entry.activity)).toEqual(['Conduire', 'Se garer', 'Prière']);

    const defaultEntries = buildEntriesFromTemplate(parent, {
      allTemplates,
      date: '2026-12-19',
      startTime: '08:00',
    });
    expect(defaultEntries.map(entry => entry.activity)).toEqual(['Marcher']);
  });

  it('requires at least two named options in an alternative group', () => {
    expect(() => saveActivityTemplate([], {
      name: 'Choix incomplet',
      steps: [
        {
          id: 'one-option',
          activity: 'À pied',
          categoryId: 'transport',
          inclusionMode: 'choice',
          choiceGroup: 'Mode de trajet',
        },
      ],
    }, CATEGORIES)).toThrow(/au moins deux options/i);
  });

  it('prevents creating a template whose nested reference no longer exists', () => {
    expect(() =>
      saveActivityTemplate(
        [],
        {
          name: 'Orphelin',
          steps: [{ type: 'template', templateId: 'missing-id', activity: 'Introuvable' }],
        },
        CATEGORIES
      )
    ).toThrow(/introuvable/i);
  });
});

describe('UI integration: creating and running nested templates', () => {
  beforeEach(() => {
    window.localStorage.setItem('time-analytics-consent', 'false');
    window.location.hash = '#templates';
  });

  it('embeds an existing template inside a new template via modal, previews flattened steps, and runs them sequentially', async () => {
    const childTemplate = normalizeActivityTemplate({
      id: 'tpl-child',
      name: 'Trajet + Installation',
      steps: [
        { id: 's1', activity: 'Marche', categoryId: 'transport', targetMins: 10 },
        { id: 's2', activity: 'Installer bureau', categoryId: 'autre', targetMins: 5 },
      ],
    }, CATEGORIES);

    const root = document.createElement('div');
    document.body.replaceChildren(root);
    const persist = vi.fn().mockResolvedValue(undefined);
    const stateManager = createStateManager({
      initialState: {
        entries: [],
        activities: [],
        categories: CATEGORIES,
        activityTemplates: [childTemplate],
        activeTemplateRun: null,
        activeTimer: null,
        pausedTimers: [],
        tab: 'templates',
      },
      persistFn: persist,
    });
    const ui = createUI({
      root,
      state: stateManager.getState(),
      stateManager,
      persist,
      authClient: { isConfigured: () => false, signOut: async () => {} },
    });

    // Open template editor modal
    root.querySelector('[data-behavior-target="template-create-open"]').click();
    const modal = root.querySelector('.template-editor-modal');
    expect(modal).toBeTruthy();

    const nameInput = modal.querySelector('[data-template-field="name"]');
    nameInput.value = 'Session Bibliothèque';
    nameInput.dispatchEvent(new Event('input', { bubbles: true }));

    // Clear default empty rows down to 1 step, fill it as "Révision"
    const removeBtns = modal.querySelectorAll('[data-behavior-target="template-step-remove"]');
    if (removeBtns.length > 1) removeBtns[0].click();

    const stepAct = modal.querySelector('[data-template-step-activity]');
    stepAct.value = 'Révision intense';
    stepAct.dispatchEvent(new Event('input', { bubbles: true }));
    const stepMins = modal.querySelector('[data-template-step-mins]');
    stepMins.value = '45';
    stepMins.dispatchEvent(new Event('input', { bubbles: true }));

    // Add the nested child template
    const nestedSelect = modal.querySelector('[data-template-add-nested-select]');
    expect(nestedSelect).toBeTruthy();
    nestedSelect.value = 'tpl-child';
    modal.querySelector('[data-behavior-target="template-add-nested"]').click();

    // Move nested template step before "Révision intense"
    const moveUpBtns = modal.querySelectorAll('[data-behavior-target="template-step-up"]');
    moveUpBtns[1].click();

    await vi.waitFor(() => {
      expect(modal.querySelector('.template-subtemplate-pill')).toBeTruthy();
      expect(modal.textContent).toContain('3 activités');
      expect(modal.textContent).toContain('Marche → Installer bureau → Révision intense');
    });

    modal.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await vi.waitFor(() => {
      expect(stateManager.getState().activityTemplates).toHaveLength(2);
    });

    const parentRow = [...root.querySelectorAll('.template-row')]
      .find(row => row.textContent.includes('Session Bibliothèque'));
    expect(parentRow).toBeTruthy();
    expect(parentRow.textContent).toContain('3 étapes');
    expect(parentRow.textContent).toContain('~1 h');
    expect(parentRow.textContent).toContain('[Gabarit] Trajet + Installation');

    // Launch parent template -> runs flattened step 1: "Marche" -> "Installer bureau" -> "Révision intense"
    parentRow.querySelector('[data-behavior-target="template-start"]').click();
    await vi.waitFor(() => {
      expect(stateManager.getState().activeTimer?.activity).toBe('Marche');
      expect(stateManager.getState().activeTemplateRun?.steps.map(s => s.activity)).toEqual([
        'Marche',
        'Installer bureau',
        'Révision intense',
      ]);
    });

    ui.destroy();
    root.remove();
  });
});
