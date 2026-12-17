import { describe, expect, it } from 'vitest';

import { t } from '@/data/test-i18n';

import { mileageHint } from './home-logic';

describe('mileageHint', () => {
  it('asks only when a reading is due, and says why', () => {
    expect(mileageHint({ due: false, nextOn: null }, t)).toBeNull();
    expect(mileageHint({ due: true, reason: 'stale', daysSinceLast: 20 }, t)).toContain('20 días');
    expect(mileageHint({ due: true, reason: 'no_usage', daysSinceLast: 8 }, t)).toBe('Con otra lectura sabremos cuánto lo usas.');
  });
});
