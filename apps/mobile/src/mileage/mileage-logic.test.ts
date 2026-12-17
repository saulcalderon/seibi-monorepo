import { describe, expect, it } from 'vitest';

import { suspiciousJump } from './mileage-logic';

describe('suspiciousJump', () => {
  it('asks about one digit too many, not about a long trip or a first reading', () => {
    expect(suspiciousJump(842_500, 84_250)).toBe(758_250);
    expect(suspiciousJump(90_000, 84_250)).toBeNull();
    expect(suspiciousJump(842_500, null)).toBeNull();
    expect(suspiciousJump(80_000, 84_250)).toBeNull();
  });
});
