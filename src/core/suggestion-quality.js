import { normalizeSearchText } from './ui-state.js';

const VALID_SOURCES = new Set(['personal', 'behavior']);
const VALID_VERDICTS = new Set(['useful', 'false_positive']);
const VALID_KINDS = new Set([
  'time_habit',
  'routine',
  'frequent_activity',
  'usual_category',
  'usage_mode',
  'workflow',
  'abandonment',
  'repetition',
  'unknown',
]);
const MAX_FEEDBACK_RECORDS = 500;
const DAY_MS = 86_400_000;

function parseIsoDateDays(value) {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const timestamp = Date.UTC(year, month - 1, day);
  const date = new Date(timestamp);
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) return null;
  return Math.floor(timestamp / DAY_MS);
}

function dateFromDays(days) {
  return new Date(days * DAY_MS).toISOString().slice(0, 10);
}

function safeConfidenceScore(value) {
  if (value === null || value === undefined || value === '') return null;
  const score = Number(value);
  return Number.isFinite(score) ? Math.max(0, Math.min(1, score)) : null;
}

/**
 * Keeps only anonymous, bounded feedback fields. No suggestion title, activity
 * name, category label, free text, account identifier or DOM content is stored.
 */
export function normalizeSuggestionFeedback(records = []) {
  if (!Array.isArray(records)) return [];
  return records
    .slice(-MAX_FEEDBACK_RECORDS)
    .map((record) => {
      if (!record || typeof record !== 'object') return null;
      const source = VALID_SOURCES.has(record.source) ? record.source : null;
      const verdict = VALID_VERDICTS.has(record.verdict) ? record.verdict : null;
      const kind = VALID_KINDS.has(record.kind) ? record.kind : 'unknown';
      const timestamp = typeof record.recordedAt === 'string' && Number.isFinite(Date.parse(record.recordedAt))
        ? new Date(record.recordedAt).toISOString()
        : null;
      if (!source || !verdict || !timestamp) return null;
      return {
        source,
        kind,
        verdict,
        confidenceScore: safeConfidenceScore(record.confidenceScore),
        confidenceLevel: ['faible', 'moyenne', 'élevée'].includes(record.confidenceLevel)
          ? record.confidenceLevel
          : null,
        recordedAt: timestamp,
      };
    })
    .filter(Boolean);
}

/**
 * Precision here means user-declared relevance among explicitly evaluated
 * suggestions, not the mathematical accuracy of all generated suggestions.
 */
export function buildSuggestionQualityMetrics(feedback = [], currentSuggestions = []) {
  const evaluated = normalizeSuggestionFeedback(feedback);
  const usefulCount = evaluated.filter(item => item.verdict === 'useful').length;
  const falsePositiveCount = evaluated.filter(item => item.verdict === 'false_positive').length;
  const ratedCount = usefulCount + falsePositiveCount;
  const confidenceScores = evaluated
    .map(item => item.confidenceScore)
    .filter(Number.isFinite);
  const averageConfidence = confidenceScores.length
    ? confidenceScores.reduce((sum, score) => sum + score, 0) / confidenceScores.length
    : null;

  const byKindMap = new Map();
  for (const item of evaluated) {
    if (!byKindMap.has(item.kind)) {
      byKindMap.set(item.kind, { kind: item.kind, rated: 0, useful: 0, falsePositive: 0 });
    }
    const group = byKindMap.get(item.kind);
    group.rated += 1;
    if (item.verdict === 'useful') group.useful += 1;
    else group.falsePositive += 1;
  }

  const confidenceDistribution = {
    faible: 0,
    moyenne: 0,
    élevée: 0,
  };
  for (const item of Array.isArray(currentSuggestions) ? currentSuggestions : []) {
    const level = item?.confidence?.level;
    if (Object.hasOwn(confidenceDistribution, level)) confidenceDistribution[level] += 1;
  }

  const confidenceFeedback = {
    faible: { rated: 0, useful: 0, falsePositive: 0 },
    moyenne: { rated: 0, useful: 0, falsePositive: 0 },
    élevée: { rated: 0, useful: 0, falsePositive: 0 },
  };
  for (const item of evaluated) {
    if (!Object.hasOwn(confidenceFeedback, item.confidenceLevel)) continue;
    const group = confidenceFeedback[item.confidenceLevel];
    group.rated += 1;
    if (item.verdict === 'useful') group.useful += 1;
    else group.falsePositive += 1;
  }
  const highConfidenceFalsePositives = confidenceFeedback.élevée.falsePositive;

  const usefulConfidence = evaluated.filter(item => item.verdict === 'useful' && Number.isFinite(item.confidenceScore));
  const falsePositiveConfidence = evaluated.filter(item => item.verdict === 'false_positive' && Number.isFinite(item.confidenceScore));
  const mean = items => items.length
    ? items.reduce((sum, item) => sum + item.confidenceScore, 0) / items.length
    : null;

  return {
    ratedCount,
    usefulCount,
    falsePositiveCount,
    precisionRate: ratedCount ? usefulCount / ratedCount : null,
    falsePositiveRate: ratedCount ? falsePositiveCount / ratedCount : null,
    averageConfidence,
    confidenceSampleCount: confidenceScores.length,
    confidenceDistribution,
    confidenceFeedback,
    highConfidenceFalsePositiveCount: highConfidenceFalsePositives,
    highConfidenceFalsePositiveRate: confidenceFeedback.élevée.rated
      ? highConfidenceFalsePositives / confidenceFeedback.élevée.rated
      : null,
    confidenceByVerdict: {
      useful: mean(usefulConfidence),
      falsePositive: mean(falsePositiveConfidence),
    },
    byKind: [...byKindMap.values()].sort((a, b) => b.rated - a.rated || a.kind.localeCompare(b.kind)),
    recentFeedback: evaluated.slice(-12).reverse(),
  };
}

/**
 * Compares the last eight rolling weeks of primary time entries. App-observation
 * telemetry is excluded so automatic computer-usage records do not distort
 * personal activity habits.
 */
export function buildHabitEvolution(entries = [], {
  referenceDate = null,
  weeks = 8,
  topLimit = 4,
} = {}) {
  const safeWeeks = Math.max(2, Math.min(16, Math.floor(Number(weeks) || 8)));
  const safeLimit = Math.max(1, Math.min(8, Math.floor(Number(topLimit) || 4)));
  const referenceDays = parseIsoDateDays(referenceDate) ?? parseIsoDateDays(
    new Date().toISOString().slice(0, 10),
  );
  const buckets = Array.from({ length: safeWeeks }, (_, index) => {
    const endDays = referenceDays - ((safeWeeks - index - 1) * 7);
    const startDays = endDays - 6;
    return {
      startDate: dateFromDays(startDays),
      endDate: dateFromDays(endDays),
      label: new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(new Date(startDays * DAY_MS)),
      sessions: 0,
      minutes: 0,
    };
  });

  const activityMap = new Map();
  const startDays = referenceDays - (safeWeeks * 7) + 1;
  for (const entry of Array.isArray(entries) ? entries : []) {
    const dateDays = parseIsoDateDays(entry?.date);
    if (dateDays === null || dateDays < startDays || dateDays > referenceDays) continue;
    if (entry?.entryKind === 'app_observation' || entry?.appUsage === true || entry?.provenance?.kind === 'app_observation') continue;
    const activityName = String(entry?.activity || '').trim();
    const key = normalizeSearchText(activityName);
    if (!key) continue;

    const weekIndex = Math.floor((referenceDays - dateDays) / 7);
    if (weekIndex < 0 || weekIndex >= safeWeeks) continue;
    const rawMinutes = Number(entry?.mins);
    const minutes = Number.isFinite(rawMinutes) ? Math.max(0, rawMinutes) : 0;
    const bucket = buckets[safeWeeks - weekIndex - 1];
    bucket.sessions += 1;
    bucket.minutes += minutes;

    if (!activityMap.has(key)) {
      activityMap.set(key, {
        name: activityName,
        totalSessions: 0,
        totalMinutes: 0,
        weekly: Array.from({ length: safeWeeks }, () => ({ sessions: 0, minutes: 0 })),
      });
    }
    const activity = activityMap.get(key);
    activity.totalSessions += 1;
    activity.totalMinutes += minutes;
    activity.weekly[safeWeeks - weekIndex - 1].sessions += 1;
    activity.weekly[safeWeeks - weekIndex - 1].minutes += minutes;
    if (activityName.length > activity.name.length) activity.name = activityName;
  }

  const activityTrends = [...activityMap.values()]
    .map((activity) => {
      const midpoint = Math.floor(safeWeeks / 2);
      const previousSessions = activity.weekly.slice(0, midpoint).reduce((sum, week) => sum + week.sessions, 0);
      const recentSessions = activity.weekly.slice(midpoint).reduce((sum, week) => sum + week.sessions, 0);
      const previousMinutes = activity.weekly.slice(0, midpoint).reduce((sum, week) => sum + week.minutes, 0);
      const recentMinutes = activity.weekly.slice(midpoint).reduce((sum, week) => sum + week.minutes, 0);
      const changePercent = previousSessions > 0
        ? Math.round(((recentSessions - previousSessions) / previousSessions) * 100)
        : null;
      return {
        name: activity.name,
        totalSessions: activity.totalSessions,
        totalMinutes: activity.totalMinutes,
        weekly: activity.weekly,
        previousSessions,
        recentSessions,
        previousMinutes,
        recentMinutes,
        changePercent,
        direction: previousSessions === 0
          ? (recentSessions > 0 ? 'new' : 'stable')
          : recentSessions > previousSessions
            ? 'up'
            : recentSessions < previousSessions
              ? 'down'
              : 'stable',
      };
    })
    .sort((a, b) => b.totalMinutes - a.totalMinutes || b.totalSessions - a.totalSessions)
    .slice(0, safeLimit);

  return {
    weeks: buckets,
    totalSessions: buckets.reduce((sum, week) => sum + week.sessions, 0),
    totalMinutes: buckets.reduce((sum, week) => sum + week.minutes, 0),
    activities: activityTrends,
    periodDays: safeWeeks * 7,
  };
}
