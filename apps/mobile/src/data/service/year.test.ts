import { describe, expect, it } from 'vitest';

import type { EstimateResult } from '@/data/estimate/schemas';

import { dealershipPrice, yearMoney } from './year';

const item = (taskCode: string | null) => ({ id: '1', taskCode, name: 'x', cost: null, partBrand: null, partNumber: null });
const service = (performedOn: string, totalCost: number | null, ...codes: (string | null)[]) => ({ performedOn, totalCost, items: codes.map(item) });
const estimate = (taskCode: string, min: number | null) => ({
  taskCode,
  vehicleId: 'yaris',
  result: { found: true, total_dealership: min === null ? null : { min, max: min + 20 } } as EstimateResult,
});

describe('dealershipPrice', () => {
  it('takes the low end, and the oil filter as part of the oil change', () => {
    expect(dealershipPrice(service('2026-01-20', 42, 'engine_oil', 'oil_filter'), 'yaris', [estimate('engine_oil', 65)])).toBe(65);
  });
  it('is unknown when any part has no dealership price, or belongs to another car', () => {
    expect(dealershipPrice(service('2026-01-20', 42, 'engine_oil', 'tires'), 'yaris', [estimate('engine_oil', 65)])).toBeNull();
    expect(dealershipPrice(service('2026-01-20', 42, 'engine_oil'), 'accent', [estimate('engine_oil', 65)])).toBeNull();
    expect(dealershipPrice(service('2026-01-20', 42, null), 'yaris', [estimate('engine_oil', 65)])).toBeNull();
    expect(dealershipPrice(service('2026-01-20', 42, 'engine_oil'), 'yaris', [estimate('engine_oil', null)])).toBeNull();
  });
});

describe('yearMoney', () => {
  it('adds up this year only, and never saves a negative amount', () => {
    const services = [service('2026-06-30', 35, 'tires'), service('2026-05-03', 185, 'engine_oil'), service('2026-01-20', 42, 'engine_oil'), service('2025-12-30', 99, 'engine_oil')];
    const money = yearMoney({ id: 'yaris', services }, [estimate('engine_oil', 65)], '2026-12-17');
    expect(money.invested).toBe(262);
    expect(money.saved).toBe(23);
    expect(money.steps).toHaveLength(12);
    expect(money.steps.at(-1)).toBe(1);
  });
  it('is all zeros with nothing paid', () => {
    expect(yearMoney({ id: 'yaris', services: [] }, [], '2026-03-17')).toEqual({ invested: 0, saved: 0, steps: [0, 0, 0] });
  });
});
