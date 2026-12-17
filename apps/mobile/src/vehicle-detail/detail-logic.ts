// The Vehicle detail's rules, as plain functions.
import type { Reminder } from '@seibi/maintenance-engine/reminders';

import type { MileageRecord, VehicleView } from '@/data/garage/types';

/** Historial · Plan · Ficha. */
export type DetailTab = 'historial' | 'plan' | 'ficha';
export const DETAIL_TABS: readonly DetailTab[] = ['historial', 'plan', 'ficha'];

/** The `tab` in a link. Notifications and links from before the redesign still say `mantenimiento`, `uso` or `datos`. */
export function detailTab(raw: string | string[] | undefined): DetailTab {
  if (raw === 'plan' || raw === 'mantenimiento') return 'plan';
  if (raw === 'ficha' || raw === 'uso' || raw === 'datos') return 'ficha';
  return 'historial';
}

/**
 * How complete what Seibi knows about a car is, 0 to 100 in steps of 5: its
 * Plate, paint, odometer and use, and for each Maintenance task the last
 * time. «No sé» is an answer, so it counts.
 */
export function recordProgress(vehicle: Pick<VehicleView, 'plate' | 'color' | 'odometer' | 'usage' | 'reminders'>): number {
  const known = [
    Boolean(vehicle.plate),
    Boolean(vehicle.color),
    vehicle.odometer != null,
    vehicle.usage != null,
    ...vehicle.reminders.map((r) => !needsAnswer(r)),
  ];
  const share = known.filter(Boolean).length / known.length;
  if (share === 1) return 100;
  return Math.min(95, Math.max(5, Math.round((share * 100) / 5) * 5));
}

/** A task whose last time nobody has told Seibi. */
export const needsAnswer = (r: Pick<Reminder, 'status' | 'unknownReason'>) => r.status === 'unknown' && r.unknownReason !== 'dont_know';

/** The latest Mileage readings: by date, then by number, at most `limit`. */
export function latestReadings(readings: readonly MileageRecord[], limit: number): MileageRecord[] {
  return [...readings].sort((a, b) => (a.recordedOn === b.recordedOn ? b.reading - a.reading : a.recordedOn < b.recordedOn ? 1 : -1)).slice(0, limit);
}

/** The Plan: the tasks with a cited interval, then the ones on the general recommendation. */
export function planGroups(reminders: readonly Reminder[]) {
  return {
    model: reminders.filter((r) => r.source === 'model'),
    general: reminders.filter((r) => r.source === 'general'),
  };
}

export type PlanNote = 'pending' | 'found' | 'general' | 'search';

/** What the Plan says about where it comes from: being looked up, found, none published, or worth searching again. */
export function planNote(vehicle: Pick<VehicleView, 'scheduleSource' | 'schedule'>): PlanNote {
  if (vehicle.scheduleSource === 'pending') return 'pending';
  if (vehicle.scheduleSource === 'model') return 'found';
  return vehicle.schedule?.status === 'general' ? 'general' : 'search';
}
