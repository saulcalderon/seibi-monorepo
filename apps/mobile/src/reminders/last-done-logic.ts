// «¿Cuándo fue la última vez?»: the rough answers, and what Seibi remembers for each.
import { addMonths, daysBetween } from '@seibi/maintenance-engine/days';

import type { VehicleView } from '@/data/garage/types';
import type { RememberedTask } from '@/data/reminder/mutations';

/** Each answer stands for the middle of its span. */
export const LAST_DONE = [
  { id: 'recent', months: 3 },
  { id: 'months', months: 9 },
  { id: 'year', months: 15 },
  { id: 'unknown', months: null },
] as const;

export type LastDoneId = (typeof LAST_DONE)[number]['id'];

type Car = Pick<VehicleView, 'odometer' | 'projectedOdometer' | 'usage'>;

/** A worked-out reading is rounded to this, so it never reads as one somebody saw. */
const ROUND = 500;

/** Roughly the odometer on an earlier day, from how much the car is driven; null when that is not known. */
export function readingOn(car: Car, day: string, today: string): number | null {
  const now = car.projectedOdometer ?? car.odometer;
  if (now == null || !car.usage) return null;
  return Math.max(0, Math.round((now - car.usage.perDay * daysBetween(day, today)) / ROUND) * ROUND);
}

export function rememberedTask(taskCode: string, id: LastDoneId, car: Car, today: string): RememberedTask {
  const { months } = LAST_DONE.find((a) => a.id === id)!;
  if (months === null) return { taskCode, rememberedOn: null, reading: null, unknown: true };
  const day = addMonths(today, -months);
  return { taskCode, rememberedOn: day, reading: readingOn(car, day, today), unknown: false };
}
