import { describe, expect, it } from 'vitest';

import { paints, scenes, skies } from './palettes';
import { paintCode, paintHex, sky } from './scene';

describe('paint', () => {
  it('falls back to silver for no paint or an unknown code', () => {
    expect(paintHex(null)).toBe(paints.silver);
    expect(paintCode('teal')).toBe('silver');
    expect(paintHex('red')).toBe(paints.red);
  });

  it('has a sky for every preset', () => {
    expect(Object.keys(skies).sort()).toEqual(Object.keys(paints).sort());
  });
});

describe('sky', () => {
  it('layers the cool light over the warm one', () => {
    expect(sky(scenes.light, 'white')).toBe(
      'radial-gradient(86% 58% at 12% 0%, rgba(178, 208, 255, 0.95) 0%, rgba(178, 208, 255, 0) 100%), ' +
        'radial-gradient(70% 46% at 104% 30%, rgba(255, 210, 178, 0.85) 0%, rgba(255, 210, 178, 0) 100%)',
    );
  });

  it('gets quieter with strength', () => {
    expect(sky(scenes.light, 'white', 0.5)).toContain('rgba(178, 208, 255, 0.475)');
  });
});
