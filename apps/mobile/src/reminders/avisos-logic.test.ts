import type { Reminder, ReminderStatus } from '@seibi/maintenance-engine/reminders';
import { describe, expect, it } from 'vitest';

import type { VehicleView } from '@/data/garage/types';

import { allClear, avisos, knowsNothing } from './avisos-logic';

const reminder = (taskCode: string, status: ReminderStatus, expectedOn: string | null = null, snoozed = false) =>
  ({ taskCode, status, expectedOn, used: 0.5, snoozed, unknownReason: status === 'unknown' ? 'ask' : null }) as unknown as Reminder;

const car = (id: string, patch: Partial<VehicleView> = {}) =>
  ({ id, model: id, plate: 'P1', color: 'white', odometer: 1, usage: {}, reminders: [], openManualReminders: [], upcomingAppointments: [], pastAppointments: [], ...patch }) as unknown as VehicleView;

const codes = (entries: { item: { taskCode: string | null }; vehicle: { id: string } }[]) => entries.map((e) => `${e.vehicle.id}:${e.item.taskCode}`);
const TODAY = '2026-12-17';

describe('avisos', () => {
  it('mixes the cars by how urgent and how soon each thing is', () => {
    const a = car('a', { reminders: [reminder('battery', 'soon', '2027-01-20'), reminder('engine_oil', 'overdue', '2026-12-01')] });
    const b = car('b', { reminders: [reminder('tires', 'soon', '2027-01-05'), reminder('coolant', 'unknown'), reminder('spark_plugs', 'ok', '2027-09-01')] });
    const lists = avisos([a, b], TODAY);
    expect(codes(lists.overdue)).toEqual(['a:engine_oil']);
    expect(codes(lists.coming)).toEqual(['b:tires', 'a:battery']);
    expect(codes(lists.later)).toEqual(['b:spark_plugs', 'b:coolant']);
  });
  it('keeps the snoozed ones apart', () => {
    const lists = avisos([car('a', { reminders: [reminder('engine_oil', 'overdue', null, true)] })], TODAY);
    expect(lists.overdue).toEqual([]);
    expect(codes(lists.snoozed)).toEqual(['a:engine_oil']);
  });
  it('lists only the cars with something left to tell', () => {
    const lists = avisos([car('a', { reminders: [reminder('battery', 'unknown')] }), car('b', { reminders: [reminder('battery', 'ok')] })], TODAY);
    expect(lists.incomplete.map((i) => i.vehicle.id)).toEqual(['a']);
  });
});

describe('allClear and knowsNothing', () => {
  it('is all clear only with something known and nothing due', () => {
    expect(allClear(avisos([car('a', { reminders: [reminder('battery', 'ok'), reminder('tires', 'unknown')] })], TODAY))).toBe(true);
    expect(allClear(avisos([car('a', { reminders: [reminder('battery', 'ok'), reminder('tires', 'soon')] })], TODAY))).toBe(false);
  });
  it('never calls a car it knows nothing about up to date', () => {
    const lists = avisos([car('a', { reminders: [reminder('battery', 'unknown')] })], TODAY);
    expect(allClear(lists)).toBe(false);
    expect(knowsNothing(lists)).toBe(true);
  });
});
