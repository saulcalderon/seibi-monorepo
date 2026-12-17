import { describe, expect, it } from 'vitest';

import { FIRST_YEAR, lastYear, rulerYear } from './year-ruler-logic';

describe('rulerYear', () => {
  it('takes the nearest year, and never leaves the ruler when it bounces', () => {
    expect(rulerYear(0, 60, 2027)).toBe(FIRST_YEAR);
    expect(rulerYear(60 * 39 + 20, 60, 2027)).toBe(2019);
    expect(rulerYear(-40, 60, 2027)).toBe(FIRST_YEAR);
    expect(rulerYear(99_999, 60, 2027)).toBe(2027);
  });

  it("goes up to next year's models", () => {
    expect(lastYear(new Date(2026, 11, 17))).toBe(2027);
  });
});
