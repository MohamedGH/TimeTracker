import './app.css';
import './ui-refresh.css';
import { createAppState } from './app-state.js';
import { createUI } from './ui.js';
import { installCategorySelectors } from './category-selector.js';
import { initAnalytics, hasConsentDecision } from './core/analytics/index.js';
import { initBehaviorTracking } from './core/behavior/index.js';
import { registerAppServiceWorker } from './core/mobile/index.js';
import { installMapsQuotaListener } from './core/geo/index.js';
import { mountWorkflowRunFooter } from './core/build-info.js';
import { mountTutorialCentre } from './core/tutorials.js';

installMapsQuotaListener();

async function bootstrap() {
  const root = document.getElementById('app');
  if (!root) throw new Error('Conteneur #app introuvable.');
  mountWorkflowRunFooter({ runNumber: import.meta.env.VITE_GITHUB_RUN_NUMBER });
  mountTutorialCentre();
  try {
    registerAppServiceWorker({
      importer: () => import('virtual:pwa-register'),
    }).catch(() => {});
    // Consent-gated and safe even if GA4 is unconfigured (see
    // core/analytics/analytics.js). If no consent decision exists yet,
    // createUI() shows a consent banner and calls initAnalytics() /
    // initBehaviorTracking() itself once the person responds.
    if (hasConsentDecision()) initBehaviorTracking({ root });
    if (hasConsentDecision()) initAnalytics();
    const {
      state,
      stateManager,
      persist,
      saveAuthSession,
      clearAuthSession,
      getSyncPayload,
      applyMergedSyncState,
      getSyncMeta,
      saveSyncMeta,
      resetSyncState,
      getPersistenceStatus,
      onPersistenceChange,
    } = await createAppState();
    createUI({
      root,
      state,
      stateManager,
      persist,
      saveAuthSession,
      clearAuthSession,
      getSyncPayload,
      applyMergedSyncState,
      getSyncMeta,
      saveSyncMeta,
      resetSyncState,
      getPersistenceStatus,
      onPersistenceChange,
    });
    installCategorySelectors(root);
  } catch (error) {
    root.replaceChildren();
    const box = document.createElement('div');
    box.className = 'startup-error';
    const title = document.createElement('h1');
    title.textContent = 'TimeTracker ne peut pas démarrer';
    const message = document.createElement('p');
    message.textContent = error?.message || 'Une erreur inattendue est survenue.';
    box.append(title, message);
    root.appendChild(box);
    console.error(error);
  }
}

bootstrap();

