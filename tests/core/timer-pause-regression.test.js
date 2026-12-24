import { describe, expect, it } from 'vitest';
import {
  createActiveTimer,
  pauseTimerState,
  resumeTimerState,
  resolveAdjustedTimerStart,
  formatLocalDateAndClock,
  getTimerActiveMs,
  timerToEntry,
} from '../../src/core/timer.js';

function makeTimer() {
  const startTs = new Date(2026, 11, 23, 8, 0, 0, 0).getTime();
  const start = formatLocalDateAndClock(startTs);
  return createActiveTimer({
    id: 'pause-regression',
    activity: 'Travail',
    categoryId: 'work',
    startTs,
    startTime: start.startTime,
    date: start.date,
  });
}

describe('pause / reprise regression', () => {
  it('uses the exact latest resume timestamp as the adjusted start', () => {
    const initial = makeTimer();
    const paused = pauseTimerState(initial, initial.startTs + 5 * 60_000);
    const resumedAt = initial.startTs + 15 * 60_000 + 23_000;
    const resumed = resumeTimerState(paused, resumedAt);
    const adjusted = resolveAdjustedTimerStart(resumed);

    expect(adjusted.resumeTs).toBe(resumedAt);
    expect(adjusted.startTime).toBe(formatLocalDateAndClock(resumedAt).startTime);
    expect(adjusted.resumeTime).toBe(formatLocalDateAndClock(resumedAt).startTime);
    expect(getTimerActiveMs(resumed, initial.startTs + 20 * 60_000)).toBe(10 * 60_000 - 23_000);
  });

  it('keeps the most recent resume after several pause cycles', () => {
    const initial = makeTimer();
    const firstPause = pauseTimerState(initial, initial.startTs + 5 * 60_000);
    const firstResumeTs = initial.startTs + 10 * 60_000;
    const firstResume = resumeTimerState(firstPause, firstResumeTs);
    const secondPause = pauseTimerState(firstResume, initial.startTs + 20 * 60_000);
    const secondResumeTs = initial.startTs + 30 * 60_000 + 7_000;
    const secondResume = resumeTimerState(secondPause, secondResumeTs);
    const adjusted = resolveAdjustedTimerStart(secondResume);

    expect(adjusted.resumeTs).toBe(secondResumeTs);
    expect(adjusted.resumeTime).toBe(formatLocalDateAndClock(secondResumeTs).startTime);
    expect(secondResume.pauseHistory).toHaveLength(2);
    expect(secondResume.pausedMs).toBe(15 * 60_000 + 7_000);
  });

  it('closes an open pause at stop time without counting it as active time', () => {
    const initial = makeTimer();
    const pausedAt = initial.startTs + 5 * 60_000;
    const paused = pauseTimerState(initial, pausedAt);
    const stoppedAt = initial.startTs + 20 * 60_000;
    const entry = timerToEntry(paused, null, null, 'entry-pause-regression', null, stoppedAt);

    expect(entry.end).toBe(formatLocalDateAndClock(stoppedAt).startTime);
    expect(entry.durationSecs).toBe(5 * 60);
    expect(entry.pauseHistory).toEqual([{ startTs: pausedAt, endTs: stoppedAt }]);
    expect(entry.pausedMs).toBe(15 * 60_000);
  });
});
