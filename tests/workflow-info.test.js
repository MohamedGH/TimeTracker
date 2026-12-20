import { beforeEach, describe, expect, it } from 'vitest';
import { mountWorkflowRunFooter, normalizeWorkflowRunNumber } from '../src/core/build-info.js';

describe('GitHub Actions workflow number footer', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
  });

  it('displays the exact numeric workflow run number and links to workflow history', () => {
    const footer = mountWorkflowRunFooter({ runNumber: '80' });

    expect(footer.textContent).toContain('Workflow GitHub Actions n° 80');
    expect(footer.dataset.workflowRunNumber).toBe('80');
    expect(footer.querySelector('a').href).toBe(
      'https://github.com/MohamedGH/TimeTracker/actions/workflows/ui-regression.yml'
    );
    expect(document.body.contains(footer)).toBe(true);
  });

  it('keeps one footer and updates its number when mounted again', () => {
    const first = mountWorkflowRunFooter({ runNumber: '81' });
    const second = mountWorkflowRunFooter({ runNumber: '82' });

    expect(second).toBe(first);
    expect(document.querySelectorAll('[data-workflow-run-footer]')).toHaveLength(1);
    expect(second.textContent).toContain('Workflow GitHub Actions n° 82');
  });

  it('uses an explicit local-build marker rather than displaying a fake workflow number', () => {
    const footer = mountWorkflowRunFooter({ runNumber: undefined });

    expect(footer.textContent).toContain('Workflow GitHub Actions n° 0 · build local');
    expect(footer.dataset.workflowRunNumber).toBe('0');
  });

  it.each(['', 'abc', '-4', '1.5', '9007199254740992'])(
    'normalizes invalid workflow run number %s to local marker 0',
    (value) => {
      expect(normalizeWorkflowRunNumber(value)).toBe('0');
    }
  );

  it('preserves valid workflow numbers as displayed strings', () => {
    expect(normalizeWorkflowRunNumber('00042')).toBe('00042');
  });
});
