import { describe, expect, it } from 'vitest';

import { WEEKLY_OPTIONS, weeklyDistance, weeklyLimit, weeklyOption } from './weekly';

describe('weekly distance', () => {
  it('stores a number that falls back in its own answer, in both measures', () => {
    for (const measure of ['km', 'mi'] as const) {
      for (const { id } of WEEKLY_OPTIONS) expect(weeklyOption(weeklyDistance(id, measure), measure)).toBe(id);
    }
  });
  it('shows round limits in miles', () => {
    expect(weeklyLimit(150, 'km')).toBe(150);
    expect([150, 300, 500].map((km) => weeklyLimit(km, 'mi'))).toEqual([100, 200, 300]);
  });
});
