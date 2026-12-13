import { describe, expect, it } from 'vitest';
import {
  applySuggestionLearning,
  buildHabitEvolution,
  buildSuggestionLearningProfile,
  buildSuggestionQualityMetrics,
  filterSuggestionFeedback,
  normalizeSuggestionFeedback,
} from '../src/core/suggestion-quality.js';

describe('normalizeSuggestionFeedback', () => {
  it('keeps only bounded, anonymous fields with allowed verdicts and sources', () => {
    const normalized = normalizeSuggestionFeedback([
      {
        source: 'personal',
        kind: 'time_habit',
        verdict: 'useful',
        confidenceScore: 0.83,
        confidenceLevel: 'élevée',
        recordedAt: '2026-12-10T12:00:00.000Z',
        activity: 'Texte privé qui ne doit pas être conservé',
        title: 'Une suggestion personnelle',
      },
      { source: 'external', kind: 'routine', verdict: 'useful', recordedAt: '2026-12-10T12:00:00Z' },
      { source: 'behavior', kind: 'workflow', verdict: 'maybe', recordedAt: '2026-12-10T12:00:00Z' },
      { source: 'behavior', kind: 'repetition', verdict: 'false_positive', recordedAt: 'invalid' },
      { source: 'personal', kind: 'time_habit', verdict: 'not_now', recordedAt: '2026-12-10T12:01:00Z' },
    ]);

    expect(normalized).toHaveLength(2);
    expect(normalized[0]).toEqual({
      source: 'personal',
      kind: 'time_habit',
      verdict: 'useful',
      confidenceScore: 0.83,
      confidenceLevel: 'élevée',
      recordedAt: '2026-12-10T12:00:00.000Z',
    });
    expect(normalized[1]).toMatchObject({ source: 'personal', kind: 'time_habit', verdict: 'not_now' });
    expect(JSON.stringify(normalized)).not.toContain('Texte privé');
  });

  it('does not turn a missing confidence score into zero confidence', () => {
    const normalized = normalizeSuggestionFeedback([
      { source: 'personal', kind: 'time_habit', verdict: 'useful', confidenceScore: null, recordedAt: '2026-12-10T12:00:00Z' },
      { source: 'personal', kind: 'time_habit', verdict: 'useful', confidenceScore: '', recordedAt: '2026-12-10T12:01:00Z' },
      { source: 'personal', kind: 'time_habit', verdict: 'useful', confidenceScore: 0.75, recordedAt: '2026-12-10T12:02:00Z' },
    ]);
    const metrics = buildSuggestionQualityMetrics(normalized);
    expect(metrics.confidenceSampleCount).toBe(1);
    expect(metrics.averageConfidence).toBe(0.75);
    expect(normalizeSuggestionFeedback([
      { source: 'personal', kind: 'time_habit', verdict: 'useful', confidenceScore: null, confidenceLevel: null, recordedAt: '2026-12-10T12:03:00Z' },
    ])[0].confidenceLevel).toBeNull();
  });

  it('retains only the most recent 500 evaluations', () => {
    const records = Array.from({ length: 520 }, (_, index) => ({
      source: 'personal',
      kind: 'frequent_activity',
      verdict: 'useful',
      recordedAt: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(),
    }));
    expect(normalizeSuggestionFeedback(records)).toHaveLength(500);
  });
});

describe('buildSuggestionQualityMetrics', () => {
  const feedback = [
    { source: 'personal', kind: 'time_habit', verdict: 'useful', confidenceScore: 0.8, confidenceLevel: 'élevée', recordedAt: '2026-12-10T10:00:00Z' },
    { source: 'personal', kind: 'time_habit', verdict: 'false_positive', confidenceScore: 0.6, confidenceLevel: 'moyenne', recordedAt: '2026-12-10T11:00:00Z' },
    { source: 'behavior', kind: 'workflow', verdict: 'useful', confidenceScore: 0.4, confidenceLevel: 'faible', recordedAt: '2026-12-11T10:00:00Z' },
  ];

  it('calculates declared relevance only from explicit votes, not unreviewed suggestions', () => {
    const metrics = buildSuggestionQualityMetrics(feedback, [
      { confidence: { level: 'élevée' } },
      { confidence: { level: 'moyenne' } },
      { confidence: { level: 'faible' } },
      { status: 'no_trend' },
    ]);

    expect(metrics.ratedCount).toBe(3);
    expect(metrics.usefulCount).toBe(2);
    expect(metrics.falsePositiveCount).toBe(1);
    expect(metrics.precisionRate).toBeCloseTo(2 / 3);
    expect(metrics.falsePositiveRate).toBeCloseTo(1 / 3);
    expect(metrics.averageConfidence).toBeCloseTo(0.6);
    expect(metrics.confidenceDistribution).toEqual({ faible: 1, moyenne: 1, élevée: 1 });
    expect(metrics.byKind).toEqual(expect.arrayContaining([
      { kind: 'time_habit', rated: 2, useful: 1, falsePositive: 1, deferred: 0 },
      { kind: 'workflow', rated: 1, useful: 1, falsePositive: 0, deferred: 0 },
    ]));
  });

  it('keeps deferred suggestions separate from relevance and confidence metrics', () => {
    const metrics = buildSuggestionQualityMetrics([
      { source: 'personal', kind: 'time_habit', verdict: 'useful', confidenceScore: 0.8, confidenceLevel: 'élevée', recordedAt: '2026-12-10T10:00:00Z' },
      { source: 'personal', kind: 'time_habit', verdict: 'false_positive', confidenceScore: 0.6, confidenceLevel: 'moyenne', recordedAt: '2026-12-10T11:00:00Z' },
      { source: 'personal', kind: 'time_habit', verdict: 'not_now', confidenceScore: 0.9, confidenceLevel: 'élevée', recordedAt: '2026-12-10T12:00:00Z' },
    ]);

    expect(metrics.ratedCount).toBe(2);
    expect(metrics.feedbackTotalCount).toBe(3);
    expect(metrics.deferredCount).toBe(1);
    expect(metrics.precisionRate).toBe(0.5);
    expect(metrics.averageConfidence).toBeCloseTo(0.7);
    expect(metrics.confidenceFeedback.élevée).toEqual({ rated: 1, useful: 1, falsePositive: 0 });
    expect(metrics.byKind[0]).toEqual({
      kind: 'time_habit',
      rated: 2,
      useful: 1,
      falsePositive: 1,
      deferred: 1,
    });
  });

  it('tracks high-confidence false positives separately for calibration', () => {
    const metrics = buildSuggestionQualityMetrics([
      { source: 'personal', kind: 'time_habit', verdict: 'useful', confidenceScore: 0.9, confidenceLevel: 'élevée', recordedAt: '2026-12-10T12:00:00Z' },
      { source: 'behavior', kind: 'workflow', verdict: 'false_positive', confidenceScore: 0.88, confidenceLevel: 'élevée', recordedAt: '2026-12-10T12:01:00Z' },
      { source: 'personal', kind: 'routine', verdict: 'false_positive', confidenceScore: 0.5, confidenceLevel: 'moyenne', recordedAt: '2026-12-10T12:02:00Z' },
    ]);

    expect(metrics.highConfidenceFalsePositiveCount).toBe(1);
    expect(metrics.highConfidenceFalsePositiveRate).toBe(0.5);
    expect(metrics.confidenceFeedback.élevée).toEqual({ rated: 2, useful: 1, falsePositive: 1 });
    expect(metrics.confidenceFeedback.moyenne).toEqual({ rated: 1, useful: 0, falsePositive: 1 });
    expect(metrics.recentFeedback).toHaveLength(3);
  });

  it('returns null rates when there are no explicit evaluations', () => {
    const metrics = buildSuggestionQualityMetrics([], []);
    expect(metrics.ratedCount).toBe(0);
    expect(metrics.precisionRate).toBeNull();
    expect(metrics.falsePositiveRate).toBeNull();
    expect(metrics.averageConfidence).toBeNull();
  });
});

describe('adaptive suggestion learning', () => {
  const makeFeedback = (verdict, count, source = 'personal') => Array.from({ length: count }, (_, index) => ({
    source,
    kind: 'time_habit',
    verdict,
    confidenceScore: 0.72,
    confidenceLevel: 'élevée',
    recordedAt: new Date(Date.UTC(2026, 11, 1 + index, 10)).toISOString(),
  }));

  const suggestion = {
    id: 'time_habit_test',
    kind: 'time_habit',
    status: 'observation',
    title: 'Créneau de 8h',
    occurrences: 4,
    sessionCount: 3,
    confidence: { score: 0.72, level: 'élevée', label: 'Élevée' },
  };

  it('waits for at least three evaluations before applying a confidence adjustment', () => {
    const feedback = makeFeedback('false_positive', 2);
    const profile = buildSuggestionLearningProfile(feedback, 'personal');
    const [learned] = applySuggestionLearning([suggestion], feedback, 'personal');

    expect(profile.adjustedKinds).toHaveLength(0);
    expect(learned.confidence).toEqual(suggestion.confidence);
    expect(learned.learning).toMatchObject({
      active: false,
      rated: 2,
      required: 3,
      reason: 'sample_too_small',
    });
  });

  it('lowers confidence after repeated false positives while preserving the suggestion', () => {
    const feedback = makeFeedback('false_positive', 5);
    const [learned] = applySuggestionLearning([suggestion], feedback, 'personal');

    expect(learned.id).toBe(suggestion.id);
    expect(learned.title).toBe(suggestion.title);
    expect(learned.confidence.score).toBeLessThan(suggestion.confidence.score);
    expect(learned.confidence.level).toBe('moyenne');
    expect(learned.learning).toMatchObject({
      active: true,
      rated: 5,
      useful: 0,
      falsePositive: 5,
      baselineScore: 0.72,
      adjustment: expect.any(Number),
    });
  });

  it('raises confidence after consistent positive evaluations without exceeding 1', () => {
    const feedback = makeFeedback('useful', 8);
    const [learned] = applySuggestionLearning([
      { ...suggestion, confidence: { score: 0.99, level: 'élevée', label: 'Élevée' } },
    ], feedback, 'personal');

    expect(learned.confidence.score).toBe(1);
    expect(learned.learning.adjustment).toBeGreaterThan(0);
  });

  it('never promotes a confidence tier beyond the base engine evidence gate', () => {
    const feedback = makeFeedback('useful', 8).map(item => ({ ...item, kind: 'usage_mode' }));
    const [learned] = applySuggestionLearning([{
      ...suggestion,
      kind: 'usage_mode',
      occurrences: 8,
      sessionCount: 8,
      confidence: { score: 0.7, level: 'moyenne', label: 'Moyenne' },
    }], feedback, 'personal');

    expect(learned.confidence.score).toBeGreaterThan(0.7);
    expect(learned.confidence.level).toBe('moyenne');
  });

  it('does not use deferred votes as positive or negative learning evidence', () => {
    const feedback = [
      ...makeFeedback('false_positive', 2),
      ...makeFeedback('not_now', 8),
    ];
    const profile = buildSuggestionLearningProfile(feedback, 'personal');
    const [learned] = applySuggestionLearning([suggestion], feedback, 'personal');

    expect(profile.kinds.time_habit).toMatchObject({
      rated: 2,
      falsePositive: 2,
      deferred: 8,
      active: false,
    });
    expect(learned.learning.active).toBe(false);
  });

  it('keeps feedback source profiles independent', () => {
    const feedback = makeFeedback('false_positive', 5, 'personal');
    const [personal] = applySuggestionLearning([suggestion], feedback, 'personal');
    const [behavior] = applySuggestionLearning([suggestion], feedback, 'behavior');

    expect(personal.learning.active).toBe(true);
    expect(behavior.learning.active).toBe(false);
    expect(behavior.confidence).toEqual(suggestion.confidence);
  });

  it('does not alter no-trend or insufficient-data status suggestions', () => {
    const feedback = makeFeedback('false_positive', 5);
    const [status] = applySuggestionLearning([{
      ...suggestion,
      status: 'no_trend',
    }], feedback, 'personal');

    expect(status.confidence).toEqual(suggestion.confidence);
    expect(status.learning.active).toBe(false);
  });
});

describe('filterSuggestionFeedback', () => {
  it('filters by source and rolling period without changing the source records', () => {
    const now = Date.parse('2026-12-13T10:00:00.000Z');
    const feedback = [
      { source: 'personal', kind: 'time_habit', verdict: 'useful', recordedAt: '2026-12-10T10:00:00Z' },
      { source: 'behavior', kind: 'workflow', verdict: 'false_positive', recordedAt: '2026-12-11T10:00:00Z' },
      { source: 'personal', kind: 'routine', verdict: 'false_positive', recordedAt: '2026-09-01T10:00:00Z' },
    ];

    expect(filterSuggestionFeedback(feedback, {
      source: 'personal',
      periodDays: 30,
      referenceTime: now,
    })).toHaveLength(1);
    expect(filterSuggestionFeedback(feedback, {
      source: 'all',
      periodDays: 'all',
      referenceTime: now,
    })).toHaveLength(3);
    expect(feedback).toHaveLength(3);
  });
});

describe('buildHabitEvolution', () => {
  it('aggregates eight rolling weeks and compares activity sessions across two halves', () => {
    const entries = [
      { id: 'old-1', activity: 'Écriture', date: '2026-10-25', mins: 30 },
      { id: 'old-2', activity: 'ECRITURE', date: '2026-10-26', mins: 40 },
      { id: 'recent-1', activity: 'Ecriture', date: '2026-12-08', mins: 60 },
      { id: 'recent-2', activity: 'ÉCRITURE', date: '2026-12-09', mins: 45 },
      { id: 'observation', activity: 'Usage application', date: '2026-12-10', mins: 120, appUsage: true },
      { id: 'future', activity: 'Futur', date: '2026-12-20', mins: 90 },
      { id: 'bad-date', activity: 'Invalide', date: '12/12/2026', mins: 20 },
      { id: 'infinite', activity: 'Écriture', date: '2026-12-10', mins: Infinity },
      { id: 'nested-observation', activity: 'Observation navigateur', date: '2026-12-10', mins: 30, provenance: { kind: 'app_observation' } },
    ];

    const result = buildHabitEvolution(entries, {
      referenceDate: '2026-12-12',
      weeks: 8,
    });

    expect(result.weeks).toHaveLength(8);
    expect(result.totalSessions).toBe(5);
    expect(result.totalMinutes).toBe(175);
    expect(result.activities).toHaveLength(1);
    expect(result.activities[0].name).toBe('Écriture');
    expect(result.activities[0].previousSessions).toBe(2);
    expect(result.activities[0].recentSessions).toBe(3);
    expect(result.activities[0].direction).toBe('up');
    expect(result.activities[0].changePercent).toBe(50);
  });

  it('clamps the requested week count and handles empty history', () => {
    const result = buildHabitEvolution([], { referenceDate: '2026-12-12', weeks: 99 });
    expect(result.weeks).toHaveLength(16);
    expect(result.totalSessions).toBe(0);
    expect(result.activities).toEqual([]);
  });
});
