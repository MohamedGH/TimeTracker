import { describe, expect, it } from 'vitest';
import {
  buildHabitEvolution,
  buildSuggestionQualityMetrics,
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
    ]);

    expect(normalized).toHaveLength(1);
    expect(normalized[0]).toEqual({
      source: 'personal',
      kind: 'time_habit',
      verdict: 'useful',
      confidenceScore: 0.83,
      confidenceLevel: 'élevée',
      recordedAt: '2026-12-10T12:00:00.000Z',
    });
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
      { kind: 'time_habit', rated: 2, useful: 1, falsePositive: 1 },
      { kind: 'workflow', rated: 1, useful: 1, falsePositive: 0 },
    ]));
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
