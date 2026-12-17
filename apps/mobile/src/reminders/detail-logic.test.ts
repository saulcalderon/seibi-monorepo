import type { Reminder } from '@seibi/maintenance-engine/reminders';
import { describe, expect, it } from 'vitest';

import type { VehicleView } from '@/data/garage/types';
import { t } from '@/data/test-i18n';

import { appointmentFor, codesOf, gauge, snoozedUntil, snoozeOptions, whyText } from './detail-logic';
import type { DueItem } from './due';

const TODAY = '2026-12-09';
const yaris = { brand: 'Toyota', model: 'Yaris', measure: 'km', odometer: 84_250, projectedOdometer: 84_250 } as VehicleView;

const reminder = (patch: Partial<Reminder> = {}): Reminder => ({
  taskCode: 'engine_oil',
  status: 'overdue',
  interval: { distance: 10_000, months: 12 },
  source: 'model',
  severe: false,
  lastDone: { performedOn: '2026-01-20', reading: 73_850, remembered: false },
  dueReading: 83_850,
  remainingDistance: -400,
  dueOn: '2027-01-20',
  expectedOn: TODAY,
  remainingDays: 0,
  used: 1.04,
  snoozed: false,
  ...patch,
});
const item = (patch: Partial<Reminder> = {}): DueItem => ({ id: 'x', status: 'overdue', taskCode: 'engine_oil', reminder: reminder(patch), manual: null, withFilter: true, fill: 1 });

describe('gauge', () => {
  it('says how far past the odometer is', () => {
    const g = gauge(item(), yaris, t, TODAY)!;
    expect(g).toMatchObject({ label: 'Se pasó por', value: '400', unit: 'km', from: { value: '73,850', caption: 'último' }, to: { value: '84,250', caption: 'hoy' } });
    expect(g.over).toBeGreaterThan(0);
    expect(g.used + g.over).toBeCloseTo(1);
  });
  it('goes by time when time comes first', () => {
    const g = gauge(item({ status: 'soon', remainingDistance: 4000, dueReading: 88_250, dueOn: '2026-12-30', expectedOn: '2026-12-30', remainingDays: 21 }), yaris, t, TODAY)!;
    expect(g).toMatchObject({ label: 'Faltan', value: '3', unit: 'semanas', over: 0, to: { caption: 'toca' } });
  });
  it('has nothing to measure without a last time', () => {
    expect(gauge(item({ status: 'unknown', lastDone: null }), yaris, t, TODAY)).toBeNull();
  });
});

describe('whyText', () => {
  it('names who asks for it, how often and the last time', () => {
    expect(whyText(item(), yaris, t)).toBe('Toyota pide hacerlo cada 10,000 km o 12 meses. El último fue a los 73,850 km, el 20 de enero.');
  });
  it('says a remembered last time is only about right', () => {
    expect(whyText(item({ lastDone: { performedOn: '2026-01-20', reading: 73_500, remembered: true } }), yaris, t)).toContain('El último fue cerca del 20 de enero, con unos 73,500 km.');
  });
});

describe('snoozing', () => {
  it('offers a week, a month and 500 km', () => {
    expect(snoozeOptions(yaris, t, TODAY).map((o) => [o.id, o.until])).toEqual([
      ['week', '16 dic'],
      ['month', '9 ene 2027'],
      ['distance', '84,750'],
    ]);
  });
  it('leaves the distance out without an odometer, and rounds it in miles', () => {
    expect(snoozeOptions({ ...yaris, odometer: null, projectedOdometer: null }, t, TODAY)).toHaveLength(2);
    expect(snoozeOptions({ ...yaris, measure: 'mi' }, t, TODAY)[2].value).toBe('300');
  });
  it('says when it comes back', () => {
    expect(snoozedUntil({ snoozedUntil: '2026-12-16', snoozedUntilReading: null }, 'km', t, TODAY)).toBe('Vuelve el 16 dic');
    expect(snoozedUntil({ snoozedUntil: null, snoozedUntilReading: 84_750 }, 'km', t, TODAY)).toBe('Vuelve a los 84,750 km');
  });
});

describe('appointmentFor', () => {
  it('finds the Appointment of any of its tasks', () => {
    const a = { id: 'a', taskCodes: ['oil_filter'] };
    expect(appointmentFor({ upcomingAppointments: [a] as never }, codesOf(item()))).toBe(a);
    expect(appointmentFor({ upcomingAppointments: [a] as never }, ['battery'])).toBeNull();
  });
});
