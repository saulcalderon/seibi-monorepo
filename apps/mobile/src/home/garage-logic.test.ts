import type { Reminder } from '@seibi/maintenance-engine/reminders';
import { describe, expect, it } from 'vitest';

import { t } from '@/data/test-i18n';

import type { Appointment, ManualReminder } from '@/data/garage/types';

import { agendaItems, garageStatus, mileageHint, pageAt, statusFocus, stepIndex, usedPercent } from './garage-logic';

function reminder(taskCode: string, status: Reminder['status'], used: number, snoozed = false): Reminder {
  return {
    taskCode,
    status,
    interval: { distance: 5000, months: 6 },
    source: 'general',
    severe: false,
    lastDone: null,
    dueReading: null,
    remainingDistance: null,
    dueOn: null,
    expectedOn: null,
    remainingDays: null,
    used,
    snoozed,
  };
}

describe('garageStatus', () => {
  it('is «Todo al día» when every known Reminder is ok', () => {
    const status = garageStatus([reminder('engine_oil', 'ok', 0.3), reminder('battery', 'unknown', 0)]);
    expect(status.known.map((r) => r.taskCode)).toEqual(['engine_oil']);
    expect(status.attention).toBe(0);
    expect(status.overdue).toBe(false);
  });

  it('has no cards when nothing is known (no Services yet)', () => {
    const status = garageStatus([reminder('engine_oil', 'unknown', 0), reminder('battery', 'unknown', 0)]);
    expect(status.known).toEqual([]);
  });

  it('puts overdue first, then soon, then the most used, and leaves snoozed ones out', () => {
    const status = garageStatus([
      reminder('air_filter', 'ok', 0.2),
      reminder('tire_rotation', 'soon', 0.92),
      reminder('engine_oil', 'overdue', 1.3),
      reminder('brake_fluid', 'ok', 0.7),
      reminder('coolant', 'overdue', 1.1, true),
    ]);
    expect(status.known.map((r) => r.taskCode)).toEqual(['engine_oil', 'tire_rotation', 'brake_fluid', 'air_filter']);
    expect(status.attention).toBe(2);
    expect(status.overdue).toBe(true);
  });
});

describe('usedPercent', () => {
  it('fills an overdue bar and clamps the rest', () => {
    expect(usedPercent({ status: 'overdue', used: 0.4 })).toBe(100);
    expect(usedPercent({ status: 'soon', used: 0.926 })).toBe(93);
    expect(usedPercent({ status: 'ok', used: -0.2 })).toBe(0);
  });
});

describe('mileageHint', () => {
  it('says nothing when no reading is due', () => {
    expect(mileageHint({ due: false, nextOn: '2026-11-20' }, t)).toBeNull();
  });

  it('explains each reason, as the PWA', () => {
    expect(mileageHint({ due: true, reason: 'no_readings', daysSinceLast: null }, t)).toBe(
      'Lo necesitamos para calcular tus próximos mantenimientos.',
    );
    expect(mileageHint({ due: true, reason: 'no_usage', daysSinceLast: 8 }, t)).toBe('Con otra lectura sabremos cuánto lo usas.');
    expect(mileageHint({ due: true, reason: 'stale', daysSinceLast: 40 }, t)).toBe('Tu último registro fue hace 40 días.');
  });
});

describe('carousel steps', () => {
  it('wraps around at both ends', () => {
    expect(stepIndex(0, -1, 3)).toBe(2);
    expect(stepIndex(2, 1, 3)).toBe(0);
    expect(stepIndex(1, 1, 3)).toBe(2);
    expect(stepIndex(0, 1, 0)).toBe(0);
  });

  it('reads the page a scroll rests on', () => {
    expect(pageAt(0, 369, 2)).toBe(0);
    expect(pageAt(369, 369, 2)).toBe(1);
    expect(pageAt(400, 369, 2)).toBe(1);
    expect(pageAt(2000, 369, 2)).toBe(1);
    expect(pageAt(-30, 369, 2)).toBe(0);
    expect(pageAt(100, 0, 2)).toBe(0);
  });
});

const appointment = (id: string, scheduledOn: string, shop: string | null): Appointment => ({
  id,
  scheduledOn,
  shop,
  notes: null,
  taskCodes: [],
  serviceId: null,
  canceledAt: null,
});
const manual = (id: string, dueOn: string, title: string): ManualReminder => ({ id, title, notes: null, dueOn, doneAt: null });

describe('agendaItems («Próximos»)', () => {
  it('merges Appointments and open manual Reminders, soonest first', () => {
    const items = agendaItems({
      upcomingAppointments: [appointment('a1', '2026-12-10', 'Taller Central'), appointment('a2', '2026-12-02', null)],
      openManualReminders: [manual('m1', '2026-12-05', 'Renovar el marchamo'), manual('m2', '2026-12-20', 'Cambiar plumillas')],
    });
    expect(items.map((i) => i.id)).toEqual(['appointment-a2', 'reminder-m1', 'appointment-a1', 'reminder-m2']);
    expect(items.map((i) => i.kind)).toEqual(['appointment', 'reminder', 'appointment', 'reminder']);
    expect(items.map((i) => i.when)).toEqual(['2026-12-02', '2026-12-05', '2026-12-10', '2026-12-20']);
  });

  it('titles an Appointment by its Shop, trimmed, and leaves it null without one (the screen says «Cita en el taller»)', () => {
    const items = agendaItems({
      upcomingAppointments: [appointment('a1', '2026-12-01', '  Taller Central  '), appointment('a2', '2026-12-02', '   '), appointment('a3', '2026-12-03', null)],
      openManualReminders: [manual('m1', '2026-12-04', 'Renovar el marchamo')],
    });
    expect(items.map((i) => i.title)).toEqual(['Taller Central', null, null, 'Renovar el marchamo']);
  });

  it('keeps an Appointment before a Reminder on the same day', () => {
    const items = agendaItems({
      upcomingAppointments: [appointment('a1', '2026-12-05', null)],
      openManualReminders: [manual('m1', '2026-12-05', 'Revisar llantas')],
    });
    expect(items.map((i) => i.id)).toEqual(['appointment-a1', 'reminder-m1']);
  });

  it('is empty when there is nothing upcoming (the section hides)', () => {
    expect(agendaItems({ upcomingAppointments: [], openManualReminders: [] })).toEqual([]);
  });
});

describe('statusFocus («N por atender»)', () => {
  it('opens the overdue group when anything is overdue, else the soon group', () => {
    expect(statusFocus({ attention: 3, overdue: true })).toBe('overdue');
    expect(statusFocus({ attention: 2, overdue: false })).toBe('soon');
  });

  it('opens nothing when all is up to date («Todo al día» is plain text)', () => {
    expect(statusFocus({ attention: 0, overdue: false })).toBeNull();
  });
});
