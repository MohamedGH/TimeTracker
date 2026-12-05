/**
 * Environment helpers for analytics configuration.
 * Reads GA4 Measurement ID from window.__TIME_TRACKER_ENV__ or import.meta.env.
 */
export function getGa4MeasurementId() {
  if (typeof window !== 'undefined' && window.__TIME_TRACKER_ENV__?.GA4_MEASUREMENT_ID) {
    const raw = String(window.__TIME_TRACKER_ENV__.GA4_MEASUREMENT_ID).trim();
    if (raw) return raw;
  }
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GA4_MEASUREMENT_ID) {
    const raw = String(import.meta.env.VITE_GA4_MEASUREMENT_ID).trim();
    if (raw) return raw;
  }
  return null;
}
