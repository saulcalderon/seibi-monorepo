import { describe, expect, it } from 'vitest';

import { cityOptions, ownCity } from './cities';

describe('cityOptions', () => {
  it('starts with the largest, and keeps a chosen one in sight', () => {
    expect(cityOptions('SV', '', '')[0]).toBe('San Salvador');
    expect(cityOptions('SV', '', 'Metapán')[0]).toBe('Metapán');
    expect(cityOptions('SV', '', 'San Salvador').filter((c) => c === 'San Salvador')).toHaveLength(1);
  });

  it('finds a city without its accents', () => {
    expect(cityOptions('SV', 'cuscatlan', '')).toEqual(['Antiguo Cuscatlán', 'Nuevo Cuscatlán']);
  });
});

describe('ownCity', () => {
  it('offers what was typed only when the list does not have it', () => {
    expect(ownCity('SV', 'Juayúa')).toBe('Juayúa');
    expect(ownCity('SV', 'santa ana')).toBeNull();
    expect(ownCity('SV', 'J')).toBeNull();
  });
});
