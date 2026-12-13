import { normalizeSearchText } from './ui-state.js';

const VALID_SOURCES = new Set(['personal', 'behavior']);
const VALID_VERDICTS = new Set(['useful', 'false_positive', 'not_now']);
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
  const deferredCount = evaluated.filter(item => item.verdict === 'not_now').length;
  const ratedCount = usefulCount + falsePositiveCount;
  const scoredFeedback = evaluated.filter(item => item.verdict !== 'not_now');
  const confidenceScores = scoredFeedback
    .map(item => item.confidenceScore)
    .filter(Number.isFinite);
  const averageConfidence = confidenceScores.length
    ? confidenceScores.reduce((sum, score) => sum + score, 0) / confidenceScores.length
    : null;

  const byKindMap = new Map();
  for (const item of evaluated) {
    if (!byKindMap.has(item.kind)) {
      byKindMap.set(item.kind, { kind: item.kind, rated: 0, useful: 0, falsePositive: 0, deferred: 0 });
    }
    const group = byKindMap.get(item.kind);
    if (item.verdict === 'not_now') {
      group.deferred += 1;
      continue;
    }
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
    if (item.verdict === 'not_now' || !Object.hasOwn(confidenceFeedback, item.confidenceLevel)) continue;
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
    deferredCount,
    feedbackTotalCount: evaluated.length,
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

export const SUGGESTION_LEARNING_MIN_FEEDBACK = 3;
const SUGGESTION_LEARNING_MAX_ADJUSTMENT = 0.12;
const SUGGESTION_LEARNING_PRIOR_PER_VERDICT = 2;

/**
 * Builds a conservative, explainable per-kind feedback profile.
 * A neutral beta prior prevents one or two votes from swinging confidence.
 */
export function buildSuggestionLearningProfile(feedback = [], source = 'personal') {
  const safeSource = VALID_SOURCES.has(source) ? source : 'personal';
  const evaluated = normalizeSuggestionFeedback(feedback)
    .filter(item => item.source === safeSource);
  const groups = new Map();

  for (const item of evaluated) {
    if (!groups.has(item.kind)) {
      groups.set(item.kind, { kind: item.kind, rated: 0, useful: 0, falsePositive: 0, deferred: 0 });
    }
    const group = groups.get(item.kind);
    if (item.verdict === 'not_now') {
      group.deferred += 1;
      continue;
    }
    group.rated += 1;
    if (item.verdict === 'useful') group.useful += 1;
    else group.falsePositive += 1;
  }

  const kinds = {};
  const adjustedKinds = [];
  for (const group of groups.values()) {
    const { rated, useful, falsePositive } = group;
    const posteriorUsefulRate = (
      useful + SUGGESTION_LEARNING_PRIOR_PER_VERDICT
    ) / (
      rated + (SUGGESTION_LEARNING_PRIOR_PER_VERDICT * 2)
    );
    const reliability = rated / (rated + SUGGESTION_LEARNING_PRIOR_PER_VERDICT);
    const rawAdjustment = (posteriorUsefulRate - 0.5) * 0.3 * reliability;
    const adjustment = rated >= SUGGESTION_LEARNING_MIN_FEEDBACK
      ? Math.max(
        -SUGGESTION_LEARNING_MAX_ADJUSTMENT,
        Math.min(SUGGESTION_LEARNING_MAX_ADJUSTMENT, rawAdjustment),
      )
      : 0;
    const profile = {
      kind: group.kind,
      rated,
      useful,
      falsePositive,
      deferred: group.deferred,
      posteriorUsefulRate,
      reliability,
      adjustment: Number(adjustment.toFixed(3)),
      active: rated >= SUGGESTION_LEARNING_MIN_FEEDBACK,
    };
    kinds[group.kind] = profile;
    if (profile.active) adjustedKinds.push(profile);
  }

  return {
    source: safeSource,
    totalEvaluations: evaluated.length,
    ratedEvaluations: evaluated.reduce((sum, item) => sum + (item.verdict === 'not_now' ? 0 : 1), 0),
    deferredEvaluations: evaluated.filter(item => item.verdict === 'not_now').length,
    minFeedback: SUGGESTION_LEARNING_MIN_FEEDBACK,
    adjustedKinds: adjustedKinds.sort((a, b) => b.rated - a.rated),
    kinds,
  };
}

function resolveLearnedConfidence(score, baselineLevel) {
  const normalized = Math.max(0, Math.min(1, Number(score) || 0));
  const levels = [
    { level: 'faible', label: 'Faible', rank: 0 },
    { level: 'moyenne', label: 'Moyenne', rank: 1 },
    { level: 'élevée', label: 'Élevée', rank: 2 },
  ];
  const baseline = levels.find(item => item.level === baselineLevel) || levels[0];
  const scoreRank = normalized >= 0.72 ? 2 : normalized >= 0.45 ? 1 : 0;
  // Feedback may lower a confidence tier, but can never bypass the original
  // engine's occurrence/day-diversity gates to promote one.
  const resolved = levels[Math.min(baseline.rank, scoreRank)];
  return {
    score: Number(normalized.toFixed(2)),
    level: resolved.level,
    label: resolved.label,
  };
}

/**
 * Adjusts confidence for eligible suggestions only. Suggestions and their
 * ranking are preserved: learning can soften overconfident signals, not hide
 * useful options or create new activity hypotheses.
 */
export function applySuggestionLearning(suggestions = [], feedback = [], source = 'personal') {
  const profile = buildSuggestionLearningProfile(feedback, source);
  return (Array.isArray(suggestions) ? suggestions : []).map((suggestion) => {
    const rawConfidence = suggestion?.confidence;
    const kind = VALID_KINDS.has(suggestion?.kind) ? suggestion.kind : 'unknown';
    const kindProfile = profile.kinds[kind];
    const baselineScore = safeConfidenceScore(rawConfidence?.score);
    if (
      !rawConfidence
      || baselineScore === null
      || !kindProfile?.active
      || suggestion.status === 'insufficient_data'
      || suggestion.status === 'no_trend'
    ) {
      return {
        ...suggestion,
        learning: {
          active: false,
          kind,
          rated: kindProfile?.rated || 0,
          required: profile.minFeedback,
          baselineScore,
          adjustment: 0,
          reason: kindProfile ? 'sample_too_small' : 'no_feedback',
        },
      };
    }

    const adjustedScore = Math.max(
      0,
      Math.min(1, baselineScore + kindProfile.adjustment),
    );
    return {
      ...suggestion,
      confidence: resolveLearnedConfidence(adjustedScore, rawConfidence.level),
      learning: {
        active: true,
        kind,
        rated: kindProfile.rated,
        useful: kindProfile.useful,
        falsePositive: kindProfile.falsePositive,
        required: profile.minFeedback,
        baselineScore,
        baselineLevel: rawConfidence.level || null,
        adjustment: kindProfile.adjustment,
        adjustedScore: Number(adjustedScore.toFixed(2)),
        posteriorUsefulRate: Number(kindProfile.posteriorUsefulRate.toFixed(3)),
        reliability: Number(kindProfile.reliability.toFixed(3)),
      },
    };
  });
}

/** Filters visible feedback without changing the persistent history or learning profile. */
export function filterSuggestionFeedback(feedback = [], {
  source = 'all',
  periodDays = 'all',
  referenceTime = Date.now(),
} = {}) {
  const records = normalizeSuggestionFeedback(feedback);
  const validSource = source === 'personal' || source === 'behavior' ? source : 'all';
  const period = periodDays === 'all' ? null : Math.max(1, Number(periodDays) || 90);
  const cutoff = period === null ? null : referenceTime - (period * DAY_MS);

  return records.filter((item) => {
    if (validSource !== 'all' && item.source !== validSource) return false;
    if (cutoff === null) return true;
    return Date.parse(item.recordedAt) >= cutoff;
  });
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
