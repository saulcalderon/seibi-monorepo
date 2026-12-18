// «¿Cuánto manejas por semana?»: the four answers of the first run and of the Ficha.
import { kmToMeasure, type OdometerMeasure } from '@seibi/maintenance-engine/odometer';

/** Each answer's limits in km a week, and the number Seibi works with for it. */
export const WEEKLY_OPTIONS = [
  { id: 'low', from: null, to: 150, km: 100 },
  { id: 'medium', from: 150, to: 300, km: 225 },
  { id: 'high', from: 300, to: 500, km: 400 },
  { id: 'top', from: 500, to: null, km: 650 },
] as const;

export type WeeklyOption = (typeof WEEKLY_OPTIONS)[number]['id'];

/** Round numbers in the car's measure: 150 km reads «100 mi», never «93 mi». */
export function weeklyLimit(km: number, measure: OdometerMeasure) {
  return measure === 'km' ? km : Math.round(kmToMeasure(km, measure) / 50) * 50;
}

/** What is stored for an answer, in the car's measure. */
export const weeklyDistance = (id: WeeklyOption, measure: OdometerMeasure) => Math.round(kmToMeasure(WEEKLY_OPTIONS.find((o) => o.id === id)!.km, measure));

/** The answer a stored distance falls in. */
export function weeklyOption(distance: number, measure: OdometerMeasure): WeeklyOption {
  const km = measure === 'km' ? distance : distance * 1.609344;
  return (WEEKLY_OPTIONS.find((o) => o.to !== null && km < o.to) ?? WEEKLY_OPTIONS[3]).id;
}
