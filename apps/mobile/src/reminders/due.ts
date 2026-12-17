// What a Vehicle has coming up, as one list: the engine's derived Reminders
// and the hand-written ones («Personal»). Inicio's ring and «Próximos»,
// Avisos and the Vehicle detail all draw it, so a status always means the
// same thing in the same colour. Plain functions, no React Native.
import { daysBetween } from '@seibi/maintenance-engine/days';
import type { OdometerMeasure } from '@seibi/maintenance-engine/odometer';
import type { Reminder, ReminderStatus } from '@seibi/maintenance-engine/reminders';
import type { TFunction } from 'i18next';

import type { ManualReminder, VehicleView } from '@/data/garage/types';
import { formatNumber, isoDate, relativeDaysLead } from '@/lib/format';

export type DueStatus = ReminderStatus | 'personal';

export interface DueItem {
  id: string;
  status: DueStatus;
  /** The Maintenance task, or null for a hand-written Reminder. */
  taskCode: string | null;
  reminder: Reminder | null;
  manual: ManualReminder | null;
  /** Oil and its filter, shown as one thing because they are changed together. */
  withFilter: boolean;
  /** How full its ring is, 0 to 1: the closer to due, the fuller. */
  fill: number;
}

const RANK: Record<DueStatus, number> = { overdue: 0, soon: 1, personal: 2, unknown: 3, ok: 4 };

/** A hand-written Reminder's ring starts filling this many days before its day. */
const PERSONAL_SPAN = 90;

function fromReminder(r: Reminder): DueItem {
  const fill = r.status === 'unknown' ? 0 : r.status === 'overdue' ? 1 : Math.min(0.98, Math.max(0.04, r.used));
  return { id: r.taskCode, status: r.status, taskCode: r.taskCode, reminder: r, manual: null, withFilter: false, fill };
}

function fromManual(m: ManualReminder, today: string): DueItem {
  const left = daysBetween(today, m.dueOn);
  const status: DueStatus = left < 0 ? 'overdue' : 'personal';
  return { id: `manual-${m.id}`, status, taskCode: null, reminder: null, manual: m, withFilter: false, fill: Math.min(1, Math.max(0.06, 1 - left / PERSONAL_SPAN)) };
}

/** The oil filter goes with the oil while neither is more urgent than the other. */
function joinOilAndFilter(items: DueItem[]): DueItem[] {
  const oil = items.find((i) => i.taskCode === 'engine_oil');
  const filter = items.find((i) => i.taskCode === 'oil_filter');
  if (!oil || !filter || oil.status !== filter.status) return items;
  return items.filter((i) => i !== filter).map((i) => (i === oil ? { ...i, withFilter: true } : i));
}

/** When it is expected, for sorting inside a status. */
const when = (i: DueItem) => i.manual?.dueOn ?? i.reminder?.expectedOn ?? '9999';

type Car = Pick<VehicleView, 'reminders' | 'openManualReminders'>;

/**
 * Everything a Vehicle has coming up, most urgent first: overdue, soon,
 * hand-written, unknown, then up to date. Snoozed Reminders are left out:
 * Avisos keeps them in «Pospuestos» (`snoozedItems`).
 */
export function dueItems(vehicle: Car, today = isoDate()): DueItem[] {
  const derived = joinOilAndFilter(vehicle.reminders.filter((r) => !r.snoozed).map(fromReminder));
  const manual = vehicle.openManualReminders.map((m) => fromManual(m, today));
  return [...derived, ...manual].sort((a, b) => RANK[a.status] - RANK[b.status] || (when(a) < when(b) ? -1 : when(a) > when(b) ? 1 : 0));
}

/** «Pospuestos»: the Reminders put off, as the rest are listed. */
export const snoozedItems = (vehicle: Pick<Car, 'reminders'>): DueItem[] => joinOilAndFilter(vehicle.reminders.filter((r) => r.snoozed).map(fromReminder));

/** Both, to find one by its task wherever it is. */
export const allItems = (vehicle: Car): DueItem[] => [...dueItems(vehicle), ...snoozedItems(vehicle)];

/** What needs attention or has a day coming: the count beside «Próximos». */
export function needsAttention(items: readonly DueItem[]) {
  return items.filter((i) => i.status === 'overdue' || i.status === 'soon' || i.status === 'personal');
}

/** The platform has room for six segments; with more, the least urgent are left out. */
export const RING_SEGMENTS = 6;

/**
 * Its segments: what matters most first, then what is up to date, then
 * «Sin dato», so what the person told us is at the front and never hidden
 * behind the car. Never more «Sin dato» than half of the ring.
 */
export function ringItems(items: readonly DueItem[]): DueItem[] {
  const urgent = needsAttention(items);
  const unknown = items.filter((i) => i.status === 'unknown');
  const ok = items.filter((i) => i.status === 'ok');
  const room = Math.max(0, RING_SEGMENTS - urgent.length);
  const okShown = ok.slice(0, Math.max(room - unknown.length, Math.ceil(room / 2)));
  return [...urgent.slice(0, RING_SEGMENTS), ...okShown, ...unknown.slice(0, room - okShown.length)];
}

/**
 * Inicio's short list: the most urgent ones. With nothing urgent it starts
 * with the next one that has a date, the same one the sentence above it names.
 */
export function nextItems(items: readonly DueItem[], count: number): DueItem[] {
  const next = needsAttention(items).length === 0 ? items.find((i) => i.status === 'ok') : undefined;
  return (next ? [next, ...items.filter((i) => i !== next)] : [...items]).slice(0, count);
}

/** Its words: «Cambio de aceite y filtro», the hand-written title, or the task's name. */
export function dueTitle(item: DueItem, label: (taskCode: string) => string, t: TFunction): string {
  if (item.manual) return item.manual.title;
  if (item.withFilter) return t('due.oilAndFilter');
  return label(item.taskCode ?? '');
}

/** Where it stands, as one short line: «Se pasó por 400 km», «En 1,200 km», «En 3 semanas». */
export function dueLine(item: DueItem, measure: OdometerMeasure, t: TFunction, today = isoDate()): string {
  if (item.manual) return dayLine(daysBetween(today, item.manual.dueOn), t);
  const r = item.reminder;
  if (!r || r.status === 'unknown') return r?.unknownReason === 'dont_know' ? t('due.unknownDontKnow') : t('due.unknownAsk');
  const byDistance = r.remainingDistance;
  const byDays = r.dueOn ? daysBetween(today, r.dueOn) : null;
  if (r.status === 'overdue') {
    if (byDistance != null && byDistance <= 0) {
      return byDistance === 0 ? t('due.now') : t('due.overBy', { distance: formatNumber(-byDistance), measure });
    }
    return byDays != null ? dayLine(byDays, t) : t('due.now');
  }
  // Whichever comes first is the one that matters.
  const timeFirst = byDays != null && (byDistance == null || (r.expectedOn != null && r.expectedOn === r.dueOn));
  if (timeFirst || byDistance == null) return byDays == null ? t('due.fine') : dayLine(byDays, t);
  return t('due.inDistance', { distance: formatNumber(byDistance), measure });
}

/** Days as a person says them: weeks up to two months, then months. */
export function dayLine(days: number, t: TFunction): string {
  if (days < -1) return t('due.overSince', { span: daySpan(-days, t) });
  if (days >= 14) return t('relative.inCapital', { span: daySpan(days, t) });
  const text = relativeDaysLead(days, t);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function daySpan(days: number, t: TFunction): string {
  if (days < 14) return t('due.days', { count: days });
  if (days < 60) return t('due.weeks', { count: Math.round(days / 7) });
  if (days < 345) return t('due.months', { count: Math.round(days / 30.4) });
  return t('due.years', { count: Math.round(days / 365) });
}

/** The tasks with their own short words in es.json (`taskShort`). */
export const SHORT_TASKS = [
  'engine_oil',
  'oil_filter',
  'air_filter',
  'cabin_filter',
  'fuel_filter',
  'spark_plugs',
  'brake_inspection',
  'brake_pads_front',
  'brake_pads_rear',
  'brake_fluid',
  'coolant',
  'transmission_fluid',
  'differential_fluid',
  'power_steering_fluid',
  'timing_belt',
  'drive_belt',
  'tire_rotation',
  'wheel_alignment',
  'tires',
  'battery',
  'wiper_blades',
  'ac_service',
  'suspension_inspection',
  'general_inspection',
] as const;

type ShortTask = (typeof SHORT_TASKS)[number];
const isShort = (code: string | null): code is ShortTask => SHORT_TASKS.includes(code as ShortTask);

/** With its article, inside a sentence: «el cambio de aceite». */
function withArticle(item: DueItem, label: (code: string) => string, t: TFunction) {
  if (isShort(item.taskCode)) return t(`taskShort.${item.taskCode}.the`);
  return `«${item.manual?.title ?? label(item.taskCode ?? '')}»`;
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/**
 * Inicio's sentence: how the car is, in words, and the one line after it.
 * It says what to do first, never only a number.
 */
export function homeSentence(
  { model, hasMileage, items, measure }: { model: string; hasMileage: boolean; items: readonly DueItem[]; measure: OdometerMeasure },
  label: (code: string) => string,
  t: TFunction,
  today = isoDate(),
): { title: string; body: string } {
  if (!hasMileage) return { title: t('home.say.start', { model }), body: t('home.say.startBody') };
  const over = items.filter((i) => i.status === 'overdue');
  const soon = items.filter((i) => i.status === 'soon');
  const list = (some: readonly DueItem[]) =>
    some.length > 1
      ? t('home.say.two', { first: withArticle(some[0], label, t), second: withArticle(some[1], label, t) })
      : withArticle(some[0], label, t);

  if (over.length > 1) {
    return { title: t('home.say.overdueMany', { model }), body: t('home.say.overdueManyBody', { count: over.length, first: withArticle(over[0], label, t) }) };
  }
  if (over.length === 1) {
    const [first] = over;
    const title = isShort(first.taskCode)
      ? t('home.say.overdue', { model, need: t(`taskShort.${first.taskCode}.need`) })
      : t('home.say.overdueOther', { title: first.manual?.title ?? label(first.taskCode ?? '') });
    const body = soon.length > 0 ? t(soon.length > 1 ? 'home.say.alsoSoonMany' : 'home.say.alsoSoon', { tasks: list(soon) }) : t(items.some((i) => i.status === 'unknown') ? 'home.say.restUnknown' : 'home.say.restFine');
    return { title, body };
  }
  const dated = items.filter((i) => i.status !== 'unknown');
  if (dated.length === 0) return { title: t('home.say.unknown', { model }), body: t('home.say.unknownBody') };
  const next = dated[0];
  return {
    title: t(soon.length > 0 ? 'home.say.soon' : 'home.say.fine', { model }),
    body: t('home.say.next', { task: withArticle(next, label, t), when: lowerFirst(dueLine(next, measure, t, today)) }),
  };
}

/** A Vehicle's status in two words, for a list of cars: «1 vencido», «2 por vencer», «Todo al día». */
export function carStatus(items: readonly DueItem[], t: TFunction): { status: 'overdue' | 'soon' | 'ok' | 'unknown'; label: string } {
  const over = items.filter((i) => i.status === 'overdue').length;
  if (over > 0) return { status: 'overdue', label: t('due.car.overdue', { count: over }) };
  const soon = items.filter((i) => i.status === 'soon').length;
  if (soon > 0) return { status: 'soon', label: t('due.car.soon', { count: soon }) };
  if (items.some((i) => i.status === 'ok')) return { status: 'ok', label: t('due.car.ok') };
  return { status: 'unknown', label: t('due.car.unknown') };
}
