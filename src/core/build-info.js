const WORKFLOW_ACTIONS_URL = 'https://github.com/MohamedGH/TimeTracker/actions/workflows/ui-regression.yml';

export function normalizeWorkflowRunNumber(value) {
  const candidate = String(value ?? '').trim();
  if (!/^\d+$/.test(candidate)) return '0';
  return Number.isSafeInteger(Number(candidate)) ? candidate : '0';
}

/**
 * Mounts the current GitHub Actions run number outside #app so UI rerenders,
 * navigation changes, and Focus mode cannot remove it.
 */
export function mountWorkflowRunFooter({ documentRef = document, runNumber } = {}) {
  if (!documentRef?.body) return null;

  const normalizedNumber = normalizeWorkflowRunNumber(runNumber);
  let footer = documentRef.querySelector('[data-workflow-run-footer]');

  if (!footer) {
    footer = documentRef.createElement('footer');
    footer.className = 'workflow-run-footer';
    footer.dataset.workflowRunFooter = 'true';
    footer.style.cssText = [
      'width: 100%',
      'display: flex',
      'justify-content: center',
      'align-items: center',
      'min-height: 34px',
      'padding: 8px 16px 12px',
      'text-align: center',
      'font-size: 10px',
      'line-height: 1.4',
      'letter-spacing: 0.035em',
      'color: var(--ink-subtle, #666e63)',
      'background: transparent',
    ].join(';');

    const link = documentRef.createElement('a');
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.style.cssText = 'color: inherit; text-decoration: none;';
    footer.appendChild(link);
    documentRef.body.appendChild(footer);
  }

  const link = footer.querySelector('a');
  link.href = WORKFLOW_ACTIONS_URL;
  link.textContent = normalizedNumber === '0'
    ? 'Workflow GitHub Actions n° 0 · build local'
    : \`Workflow GitHub Actions n° \${normalizedNumber}\`;
  link.setAttribute('aria-label', normalizedNumber === '0'
    ? 'Aucun workflow GitHub Actions pour cette compilation locale'
    : \`Ouvrir les exécutions GitHub Actions, workflow numéro \${normalizedNumber}\`);
  footer.dataset.workflowRunNumber = normalizedNumber;
  footer.title = normalizedNumber === '0'
    ? 'Compilation locale : aucun numéro GitHub Actions associé.'
    : \`Version construite par le workflow GitHub Actions numéro \${normalizedNumber}.\`;

  return footer;
}
