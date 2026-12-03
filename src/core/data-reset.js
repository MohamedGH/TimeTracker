import { clearAllData, clearBehaviorEvents } from './storage.js';
import { resetIdentifiers } from './behavior/ids.js';
import { resetBehaviorTracking } from './behavior/index.js';

/**
 * Performs a complete, non-external local data reset for TimeTracker:
 * - clears all IndexedDB stores belonging to the app (`kv` and `behavior-events`)
 * - resets pseudonymous behavior identifiers and stops/clears in-memory behavior tracking
 * - signs out the Google session if provided
 * - resets CRDT tombstones and sync metadata snapshots so nothing stale is re-persisted
 */
export async function performCompleteLocalDataReset({
  authClient = null,
  resetSyncState = null,
} = {}) {
  resetBehaviorTracking();
  await clearAllData();
  await clearBehaviorEvents();
  resetIdentifiers();

  if (typeof authClient?.signOut === 'function') {
    await authClient.signOut();
  }

  if (typeof resetSyncState === 'function') {
    await resetSyncState();
  }
}
