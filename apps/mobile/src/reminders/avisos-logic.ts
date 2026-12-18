// What Avisos lists, as plain functions: one car or all of them together.
import type { Appointment, VehicleView } from '@/data/garage/types';
import { recordProgress } from '@/vehicle-detail/detail-logic';

import { dueItems, snoozedItems, type DueItem } from './due';

export interface Entry {
  item: DueItem;
  vehicle: VehicleView;
}

export interface VisitEntry {
  appointment: Appointment;
  vehicle: VehicleView;
}

export interface Avisos {
  /** «¿Ya fuiste al taller?»: the day went by and nothing was recorded. */
  past: VisitEntry[];
  overdue: Entry[];
  /** Due soon, and the hand-written ones with their day. */
  coming: Entry[];
  visits: VisitEntry[];
  /** Unknown and up to date. */
  later: Entry[];
  snoozed: Entry[];
  /** Cars whose record still has something to tell. */
  incomplete: { vehicle: VehicleView; progress: number }[];
}

const RANK = { overdue: 0, soon: 1, personal: 2, ok: 3, unknown: 4 } as const;
const when = ({ item }: Entry) => item.manual?.dueOn ?? item.reminder?.expectedOn ?? '9999';

/** Cars mixed by how soon each thing comes, whichever car it belongs to. */
const sorted = (entries: Entry[]) => entries.sort((a, b) => RANK[a.item.status] - RANK[b.item.status] || when(a).localeCompare(when(b)));

export function avisos(vehicles: readonly VehicleView[], today?: string): Avisos {
  const all = sorted(vehicles.flatMap((vehicle) => dueItems(vehicle, today).map((item) => ({ item, vehicle }))));
  return {
    past: vehicles.flatMap((vehicle) => vehicle.pastAppointments.map((appointment) => ({ vehicle, appointment }))),
    overdue: all.filter((e) => e.item.status === 'overdue'),
    coming: all.filter((e) => e.item.status === 'soon' || e.item.status === 'personal'),
    visits: vehicles
      .flatMap((vehicle) => vehicle.upcomingAppointments.map((appointment) => ({ vehicle, appointment })))
      .sort((a, b) => a.appointment.scheduledOn.localeCompare(b.appointment.scheduledOn)),
    later: all.filter((e) => e.item.status === 'ok' || e.item.status === 'unknown'),
    snoozed: vehicles.flatMap((vehicle) => snoozedItems(vehicle).map((item) => ({ item, vehicle }))),
    incomplete: vehicles.map((vehicle) => ({ vehicle, progress: recordProgress(vehicle) })).filter((v) => v.progress < 100),
  };
}

/** Nothing asks for anything: only then does «Todo al día» show. A car Seibi knows nothing about is not up to date. */
export function allClear({ past, overdue, coming, later }: Avisos): boolean {
  return past.length === 0 && overdue.length === 0 && !coming.some((e) => e.item.status === 'soon') && later.some((e) => e.item.status === 'ok');
}

/** Everything is «Sin dato»: the one useful thing is to tell Seibi when. */
export function knowsNothing({ past, overdue, coming, later }: Avisos): boolean {
  return past.length === 0 && overdue.length === 0 && coming.length === 0 && later.length > 0 && later.every((e) => e.item.status === 'unknown');
}
