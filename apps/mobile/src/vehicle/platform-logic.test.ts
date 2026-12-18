import { describe, expect, it } from 'vitest';

import { frontSegment, segmentOffset, segmentPath, settleTurn } from './platform-logic';

describe('the platform', () => {
  it('puts the first segment in front and the next ones to each side', () => {
    expect([0, 1, 2, 3].map((i) => segmentOffset(i, 6))).toEqual([0, 60, -60, 120]);
  });

  it('covers every place once, whatever the count', () => {
    for (const n of [1, 2, 3, 4, 5, 6]) {
      const places = Array.from({ length: n }, (_, i) => Math.round((((segmentOffset(i, n) % 360) + 360) % 360) * 100));
      expect(new Set(places).size).toBe(n);
    }
  });

  it('knows which segment is in front after a turn', () => {
    expect(frontSegment(6, 0)).toBe(0);
    expect(frontSegment(6, -60)).toBe(1);
    expect(frontSegment(6, 60)).toBe(2);
    expect(frontSegment(6, 360)).toBe(0);
  });

  it('settles on a whole segment', () => {
    expect(settleTurn(50, 0, 6)).toBe(60);
    expect(settleTurn(10, 0, 6)).toBe(0);
    expect(settleTurn(10, 400, 6)).toBe(60);
  });

  it('draws an arc, the long way round for a single segment', () => {
    expect(segmentPath(0, 6, 0)).toMatch(/^M[\d.]+ [\d.]+A168 33 0 0 1 [\d.]+ [\d.]+$/);
    expect(segmentPath(0, 1, 0)).toContain('A168 33 0 1 1');
  });
});
