import type { Reminder } from '@seibi/maintenance-engine/reminders';
import { describe, expect, it } from 'vitest';

import type { ManualReminder } from '@/data/garage/types';
import { t } from '@/data/test-i18n';

import { carStatus, dayLine, dueItems, dueLine, dueTitle, homeSentence, needsAttention, nextItems, RING_SEGMENTS, ringItems, SHORT_TASKS } from './due';

const TODAY = '2026-12-17';
const reminder = (taskCode: string, over: Partial<Reminder> = {}): Reminder => ({
  taskCode,
  status: 'ok',
  interval: { distance: 5000, months: 6 },
  source: 'general',
  severe: false,
  lastDone: null,
  dueReading: null,
  remainingDistance: null,
  dueOn: null,
  expectedOn: null,
  remainingDays: null,
  used: 0.5,
  snoozed: false,
  ...over,
});
const manual = (title: string, dueOn: string): ManualReminder => ({ id: title, title, notes: null, dueOn, doneAt: null, repeatsYearly: false });
const items = (reminders: Reminder[], manuals: ManualReminder[] = []) => dueItems({ reminders, openManualReminders: manuals }, TODAY);
const label = (code: string) => code;

describe('dueItems', () => {
  it('puts the most urgent first and hand-written ones before what is unknown or fine', () => {
    const list = items(
      [reminder('battery', { status: 'unknown' }), reminder('tires'), reminder('brake_fluid', { status: 'soon' }), reminder('engine_oil', { status: 'overdue' })],
      [manual('Seguro', '2027-01-15')],
    );
    expect(list.map((i) => i.status)).toEqual(['overdue', 'soon', 'personal', 'unknown', 'ok']);
  });

  it('shows oil and its filter as one thing while they share a status', () => {
    const together = items([reminder('engine_oil', { status: 'overdue' }), reminder('oil_filter', { status: 'overdue' })]);
    expect(together.map((i) => dueTitle(i, label, t))).toEqual(['Cambio de aceite y filtro']);
    expect(items([reminder('engine_oil', { status: 'ok' }), reminder('oil_filter', { status: 'soon' })])).toHaveLength(2);
  });

  it('leaves snoozed Reminders out', () => {
    expect(items([reminder('engine_oil', { status: 'overdue', snoozed: true })])).toEqual([]);
  });

  it('turns a hand-written Reminder overdue once its day has passed', () => {
    expect(items([], [manual('Seguro', '2026-12-16')])[0].status).toBe('overdue');
    expect(items([], [manual('Seguro', TODAY)])[0].status).toBe('personal');
  });
});

describe('nextItems', () => {
  const unknown = reminder('battery', { status: 'unknown' });
  const fine = reminder('engine_oil');

  it('starts with the one the sentence names when nothing is urgent', () => {
    expect(nextItems(items([unknown, fine]), 3).map((i) => i.id)).toEqual(['engine_oil', 'battery']);
  });

  it('keeps the urgent ones first', () => {
    expect(nextItems(items([unknown, fine, reminder('tires', { status: 'soon' })]), 2).map((i) => i.id)).toEqual(['tires', 'battery']);
  });
});

describe('ringItems', () => {
  it('never draws more than the platform holds, and keeps what is urgent', () => {
    const all = items([
      ...SHORT_TASKS.slice(2, 12).map((code) => reminder(code, { status: 'unknown' })),
      reminder('engine_oil', { status: 'overdue' }),
      reminder('battery'),
      reminder('tires'),
    ]);
    const ring = ringItems(all);
    expect(ring).toHaveLength(RING_SEGMENTS);
    expect(ring[0].status).toBe('overdue');
    expect(ring.filter((i) => i.status === 'ok')).toHaveLength(2);
  });
});

describe('dueLine', () => {
  const line = (r: Partial<Reminder>) => dueLine(items([reminder('engine_oil', r)])[0], 'km', t, TODAY);
  it('says by how much it went over', () => {
    expect(line({ status: 'overdue', remainingDistance: -400 })).toBe('Se pasó por 400 km');
    expect(line({ status: 'overdue', dueOn: '2026-12-01' })).toBe('Se pasó hace 2 semanas');
  });
  it('says whichever comes first, distance or time', () => {
    expect(line({ status: 'soon', remainingDistance: 1200, dueOn: '2027-06-01', expectedOn: '2027-01-10' })).toBe('En 1,200 km');
    expect(line({ status: 'soon', remainingDistance: 4000, dueOn: '2027-01-07', expectedOn: '2027-01-07' })).toBe('En 3 semanas');
  });
  it('speaks of days as a person does', () => {
    expect([0, 1, 5, 21, 75, 400].map((d) => dayLine(d, t))).toEqual(['Hoy', 'Mañana', 'En 5 días', 'En 3 semanas', 'En 2 meses', 'En 1 año']);
  });
});

describe('homeSentence', () => {
  const say = (list: ReturnType<typeof items>, hasMileage = true) => homeSentence({ model: 'Yaris', hasMileage, items: list, measure: 'km' }, label, t, TODAY);
  it('names the one overdue thing and what comes after', () => {
    expect(say(items([reminder('engine_oil', { status: 'overdue' }), reminder('brake_inspection', { status: 'soon' }), reminder('tires', { status: 'soon' })]))).toEqual({
      title: 'Tu Yaris necesita cambio de aceite',
      body: 'Pronto tocan también los frenos y las llantas.',
    });
  });
  it('never says the rest is fine while some of it is unknown', () => {
    const over = reminder('engine_oil', { status: 'overdue' });
    expect(say(items([over, reminder('tires')])).body).toBe('Lo demás va bien.');
    expect(say(items([over, reminder('battery', { status: 'unknown' })])).body).toBe('Completa su ficha y te decimos del resto.');
  });
  it('says where to start when several are overdue', () => {
    expect(say(items([reminder('engine_oil', { status: 'overdue' }), reminder('tires', { status: 'overdue' })])).body).toBe('Hay 2 cosas vencidas. Empieza por el cambio de aceite.');
  });
  it('tells what is next when nothing is overdue', () => {
    expect(say(items([reminder('engine_oil', { status: 'soon', remainingDistance: 800 })]))).toEqual({
      title: 'Tu Yaris va bien',
      body: 'Lo próximo: el cambio de aceite, en 800 km.',
    });
  });
  it('asks for the odometer or the history when Seibi knows nothing yet', () => {
    expect(say([], false).title).toBe('Empecemos con tu Yaris');
    expect(say(items([reminder('battery', { status: 'unknown' })])).title).toBe('Cuéntanos de tu Yaris');
  });
  it('quotes a hand-written Reminder', () => {
    expect(say(items([], [manual('Pagar el seguro', '2026-12-10')])).title).toBe('Se pasó la fecha de «Pagar el seguro»');
  });
});

describe('carStatus', () => {
  it('names the worst status and counts it', () => {
    expect(carStatus(items([reminder('engine_oil', { status: 'overdue' })]), t)).toEqual({ status: 'overdue', label: '1 vencido' });
    expect(carStatus(items([reminder('tires')]), t).label).toBe('Todo al día');
    expect(carStatus(items([reminder('tires', { status: 'unknown' })]), t).status).toBe('unknown');
  });
});

it('counts what needs attention', () => {
  expect(needsAttention(items([reminder('engine_oil', { status: 'overdue' }), reminder('tires'), reminder('battery', { status: 'unknown' })], [manual('Seguro', '2027-01-15')]))).toHaveLength(2);
});
