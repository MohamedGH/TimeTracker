import { describe, expect, it, vi } from 'vitest';
import { createTimeEntry, isTimeEntry } from '../src/core/time-entry.js';
import { normalizeEntries } from '../src/core/model.js';
import { normalizeActiveTemplateRun } from '../src/state/template-actions.js';
import { computeProcessUsageRollups } from '../src/state/activity-actions.js';
import { renderActivityProcessHistoryBuilder } from '../src/components/activities/process-history-builder.js';
import { renderTemplateStartPickerModal } from '../src/components/templates/template-start-modal.js';

describe('reusable activity processes', () => {
  it('persists process, run and step identifiers on timer entries', () => {
    const entry = createTimeEntry({
      id: 'entry-1', activity: 'Préparer le poste', categoryId: 'travail',
      date: '2026-12-15', start: '08:00', end: '08:20', mins: 20, viaTimer: true,
      processId: 'process-1', processName: 'Ouverture boutique', processRunId: 'run-1',
      processStepId: 'step-1', processStepIndex: 0,
    });
    expect(isTimeEntry(entry)).toBe(true);
    expect(normalizeEntries([entry])[0]).toMatchObject({
      processId: 'process-1', processName: 'Ouverture boutique', processRunId: 'run-1',
      processStepId: 'step-1', processStepIndex: 0,
    });
  });

  it('keeps the process identity when an active sequence is normalized after reload', () => {
    const run = normalizeActiveTemplateRun({
      templateId: 'activity-tpl:process-1', templateName: 'Ouverture boutique', currentIndex: 1,
      steps: [
        { id: 'step-1', activity: 'Préparer le poste', categoryId: 'travail' },
        { id: 'step-2', activity: 'Ouvrir la caisse', categoryId: 'travail' },
      ],
      startedAt: '2026-12-15T08:00:00.000Z', stepState: 'running', completedEntriesCount: 1,
      processId: 'process-1', processName: 'Ouverture boutique', processRunId: 'run-1',
    });
    expect(run).toMatchObject({
      processId: 'process-1', processName: 'Ouverture boutique',
      processRunId: 'run-1', currentIndex: 1,
    });
  });

  it('reports time and runs only against explicit process links in definition order', () => {
    const activities = [{
      id: 'process-1', label: 'Ouverture boutique',
      steps: [
        { id: 'step-1', activity: 'Préparer le poste', categoryId: 'travail' },
        { id: 'step-2', activity: 'Ouvrir la caisse', categoryId: 'travail' },
      ],
    }];
    const entries = [
      { id: 'e1', activity: 'Préparer le poste', date: '2026-12-15', mins: 20, processId: 'process-1', processRunId: 'run-1', processStepId: 'step-1', processStepIndex: 1 },
      { id: 'e2', activity: 'Ouvrir la caisse', date: '2026-12-15', mins: 10, processId: 'process-1', processRunId: 'run-1', processStepId: 'step-2', processStepIndex: 0 },
      { id: 'e3', activity: 'Préparer le poste', date: '2026-12-14', mins: 15, processId: 'process-1', processRunId: 'run-2', processStepId: 'step-1', processStepIndex: 1 },
      { id: 'e4', activity: 'Préparer le poste', date: '2026-12-15', mins: 500 },
    ];
    const report = computeProcessUsageRollups({ activities, entries }).get('process-1');
    expect(report.totalMins).toBe(45);
    expect(report.entryCount).toBe(3);
    expect(report.runCount).toBe(2);
    expect(report.steps).toEqual([
      expect.objectContaining({ id: 'step-1', activity: 'Préparer le poste', totalMins: 35, entryCount: 2, index: 0 }),
      expect.objectContaining({ id: 'step-2', activity: 'Ouvrir la caisse', totalMins: 10, entryCount: 1, index: 1 }),
    ]);
  });

  it('imports selected chronos from one day in chronological order as process steps', () => {
    const onImport = vi.fn();
    const builder = renderActivityProcessHistoryBuilder({
      categories: [{ id: 'travail', label: 'Travail' }], defaultCategoryId: 'travail',
      entries: [
        { id: 'late', activity: 'Contrôle qualité', categoryId: 'travail', date: '2026-12-15', start: '10:00', end: '10:30', mins: 30, viaTimer: true },
        { id: 'early', activity: 'Préparer le poste', categoryId: 'travail', date: '2026-12-15', start: '09:00', end: '09:15', mins: 15, viaTimer: true },
        { id: 'manual', activity: 'Saisie manuelle', categoryId: 'travail', date: '2026-12-15', start: '08:00', end: '08:45', mins: 45, viaTimer: false },
      ],
      onImport,
    });
    expect(builder.querySelectorAll('[data-process-history-entry]')).toHaveLength(2);
    builder.querySelector('[data-process-history-import]').click();
    expect(onImport).toHaveBeenCalledTimes(1);
    expect(onImport.mock.calls[0][0].map(step => [step.activity, step.targetMins])).toEqual([
      ['Préparer le poste', 15], ['Contrôle qualité', 30],
    ]);
  });

  it('opens a saved activity process in the step picker and returns the selected order', () => {
    const onStartWithIndex = vi.fn();
    const template = {
      id: 'activity-tpl:process-1', name: 'Ouverture boutique',
      steps: [
        { id: 'step-1', activity: 'Préparer le poste', categoryId: 'travail' },
        { id: 'step-2', activity: 'Ouvrir la caisse', categoryId: 'travail' },
      ],
    };
    const modal = renderTemplateStartPickerModal({
      state: { activityTemplates: [] },
      modal: { template },
      onClose: vi.fn(),
      onStartWithIndex,
    });
    expect(modal.textContent).toContain('Démarrer : Ouverture boutique');
    modal.querySelector('[data-behavior-target="template-start-confirm"]').click();
    expect(onStartWithIndex).toHaveBeenCalledTimes(1);
    const [receivedTemplateId, receivedStartIndex, receivedSteps] = onStartWithIndex.mock.calls[0];
    expect([receivedTemplateId, receivedStartIndex]).toEqual([template.id, 0]);
    expect(receivedSteps).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'step-1', activity: 'Préparer le poste', categoryId: 'travail' }),
      expect.objectContaining({ id: 'step-2', activity: 'Ouvrir la caisse', categoryId: 'travail' }),
    ]));
  });
});
