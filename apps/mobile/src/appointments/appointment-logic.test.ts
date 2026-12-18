import { describe, expect, it } from 'vitest';

import type { VehicleView } from '@/data/garage/types';

import { dayChoices, knownShops, sameTasks } from './appointment-logic';

describe('dayChoices', () => {
  it('offers tomorrow, Saturday and Monday', () => {
    // A Wednesday.
    expect(dayChoices('2026-12-09')).toEqual(['2026-12-10', '2026-12-12', '2026-12-14']);
  });
  it('never repeats tomorrow when it is one of them', () => {
    // A Friday: tomorrow is Saturday.
    expect(dayChoices('2026-12-11')).toEqual(['2026-12-12', '2026-12-14', '2026-12-19']);
  });
});

describe('knownShops', () => {
  it('lists the latest ones once, this car first', () => {
    const other = { id: 'b', services: [{ shop: 'Mazda', performedOn: '2026-12-01' }], appointments: [] } as unknown as VehicleView;
    const car = {
      id: 'a',
      services: [{ shop: 'Hnos. Pérez', performedOn: '2026-01-20' }, { shop: ' Hnos. Pérez ', performedOn: '2026-05-20' }, { shop: null, performedOn: '2026-06-01' }],
      appointments: [{ shop: 'Autofácil', scheduledOn: '2026-03-01' }],
    } as unknown as VehicleView;
    expect(knownShops([other, car], 'a')).toEqual(['Hnos. Pérez', 'Autofácil']);
    expect(knownShops([other, car], 'b')).toEqual(['Mazda', 'Hnos. Pérez']);
  });
});

describe('sameTasks', () => {
  it('ignores the order', () => {
    expect(sameTasks(['a', 'b'], ['b', 'a'])).toBe(true);
    expect(sameTasks(['a'], ['a', 'b'])).toBe(false);
  });
});
