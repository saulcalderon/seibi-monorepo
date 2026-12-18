// The decisions of «Agendar cita» as plain functions, so they run in the
// unit tests (the form is src/appointments/appointment-form.tsx).
import { addDays } from '@seibi/maintenance-engine/days';
import type { Reminder } from '@seibi/maintenance-engine/reminders';

import type { VehicleView } from '@/data/garage/types';
import { orderedTaskCodes, type MaintenanceTask } from '@/data/task/catalog';
import { dayToDate } from '@/lib/format';

const SATURDAY = 6;
const MONDAY = 1;

/** The days offered at once: tomorrow and the next two Saturdays or Mondays, when people take a car to the Shop. */
export function dayChoices(today: string): string[] {
  const days = [addDays(today, 1)];
  for (let n = 2; days.length < 3; n += 1) {
    const day = addDays(today, n);
    if ([SATURDAY, MONDAY].includes(dayToDate(day).getDay())) days.push(day);
  }
  return days;
}

/**
 * The Maintenance tasks «¿Para qué es?» offers: the ones the form was opened
 * for, then the Vehicle's overdue and soon ones, then the common ones and
 * the rest of the catalog. The order never moves as chips are tapped.
 */
export function taskChoices({ reminders, openedWith, tasks }: { reminders: readonly Pick<Reminder, 'taskCode' | 'status'>[]; openedWith: readonly string[]; tasks: readonly MaintenanceTask[] }) {
  const due = reminders.filter((r) => r.status === 'overdue' || r.status === 'soon').map((r) => r.taskCode);
  return orderedTaskCodes([...openedWith, ...due], tasks);
}

/** The shops already used, newest first: this car's own, then the other cars'. */
export function knownShops(vehicles: readonly Pick<VehicleView, 'id' | 'services' | 'appointments'>[], vehicleId: string, limit = 2): string[] {
  const visits = vehicles.flatMap((v) =>
    [...v.services.map((s) => ({ shop: s.shop, day: s.performedOn })), ...v.appointments.map((a) => ({ shop: a.shop, day: a.scheduledOn }))].map((visit) => ({ ...visit, mine: v.id === vehicleId })),
  );
  const names = visits.sort((a, b) => Number(b.mine) - Number(a.mine) || b.day.localeCompare(a.day)).flatMap((v) => (v.shop?.trim() ? [v.shop.trim()] : []));
  return [...new Set(names)].slice(0, limit);
}

/** Whether two sets of chosen tasks are the same, whatever order they were tapped in. */
export function sameTasks(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((code) => b.includes(code));
}
