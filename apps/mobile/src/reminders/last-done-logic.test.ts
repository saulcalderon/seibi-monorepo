import { describe, expect, it } from 'vitest';

import { readingOn, rememberedTask } from './last-done-logic';

const car = { odometer: 50_000, projectedOdometer: 50_000, usage: { perDay: 30, source: 'stated' as const } };

describe('rememberedTask', () => {
  it('remembers the middle of the span and works the odometer back, in round numbers', () => {
    expect(rememberedTask('battery', 'recent', car, '2026-12-17')).toEqual({ taskCode: 'battery', rememberedOn: '2026-09-17', reading: 47_500, unknown: false });
  });
  it('keeps «No sé» as an answer with nothing to count from', () => {
    expect(rememberedTask('battery', 'unknown', car, '2026-12-17')).toEqual({ taskCode: 'battery', rememberedOn: null, reading: null, unknown: true });
  });
  it('leaves the odometer out when the use is not known, and never goes below zero', () => {
    expect(readingOn({ ...car, usage: null }, '2026-01-01', '2026-12-17')).toBeNull();
    expect(readingOn({ ...car, odometer: 100, projectedOdometer: 100 }, '2026-01-01', '2026-12-17')).toBe(0);
  });
});
