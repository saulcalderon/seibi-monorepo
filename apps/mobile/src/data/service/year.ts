// What a car has cost this year, and what its Services saved against the
// dealership's price. Plain functions over data the app already has.
import type { Estimate } from '@/data/estimate/queries';
import type { ServiceRecord } from '@/data/garage/types';

export interface YearMoney {
  /** Everything paid in this calendar year. */
  invested: number;
  /**
   * What was paid below the dealership's price. Only Services whose every
   * task has a dealership price in one of the person's Estimates count, and
   * against the low end of that price, so it never claims too much.
   */
  saved: number;
  /** How `saved` (or `invested`, when nothing was saved) grew, month by month, January first: 0 to 1. */
  steps: number[];
}

type Priced = Pick<Estimate, 'taskCode' | 'vehicleId' | 'result'>;

/** The oil filter is part of an oil change, so it has no price of its own beside one. */
function pricedTasks(service: Pick<ServiceRecord, 'items'>): string[] | null {
  const codes = service.items.map((i) => i.taskCode);
  if (codes.length === 0 || codes.some((c) => c === null)) return null;
  const tasks = [...new Set(codes as string[])];
  return tasks.includes('engine_oil') ? tasks.filter((c) => c !== 'oil_filter') : tasks;
}

/** What the dealership would have charged at least, or null when Seibi doesn't know every part of it. */
export function dealershipPrice(service: Pick<ServiceRecord, 'items'>, vehicleId: string, estimates: readonly Priced[]): number | null {
  const tasks = pricedTasks(service);
  if (!tasks) return null;
  let sum = 0;
  for (const code of tasks) {
    const price = estimates.find((e) => e.taskCode === code && e.vehicleId === vehicleId && e.result.found && e.result.total_dealership);
    if (!price?.result.total_dealership) return null;
    sum += price.result.total_dealership.min;
  }
  return sum;
}

export function yearMoney(
  vehicle: { id: string; services: readonly Pick<ServiceRecord, 'performedOn' | 'totalCost' | 'items'>[] },
  estimates: readonly Priced[],
  today: string,
): YearMoney {
  const year = today.slice(0, 4);
  const invested = Array<number>(12).fill(0);
  const saved = Array<number>(12).fill(0);
  for (const service of vehicle.services) {
    if (service.performedOn.slice(0, 4) !== year || service.totalCost == null) continue;
    const month = Number(service.performedOn.slice(5, 7)) - 1;
    invested[month] += service.totalCost;
    const dealer = dealershipPrice(service, vehicle.id, estimates);
    if (dealer !== null) saved[month] += Math.max(0, dealer - service.totalCost);
  }
  const total = (list: number[]) => Math.round(list.reduce((a, b) => a + b, 0));
  const shown = total(saved) > 0 ? saved : invested;
  const top = shown.reduce((a, b) => a + b, 0);
  let run = 0;
  const steps = shown.slice(0, Number(today.slice(5, 7))).map((value) => {
    run += value;
    return top > 0 ? run / top : 0;
  });
  return { invested: total(invested), saved: total(saved), steps };
}
