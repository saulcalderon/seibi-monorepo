// What a Reminder's page says and offers, as plain functions.
import { addDays, addMonths, daysBetween } from '@seibi/maintenance-engine/days';
import { kmToMeasure, type OdometerMeasure } from '@seibi/maintenance-engine/odometer';
import type { TFunction } from 'i18next';

import type { Appointment, VehicleView } from '@/data/garage/types';
import type { ReminderStatePatch } from '@/data/reminder/mutations';
import { intervalText } from '@/data/reminder/text';
import { formatDay, formatNumber, isoDate, measureLabel } from '@/lib/format';

import { daySpan, type DueItem } from './due';

export interface Gauge {
  /** «Se pasó por», «Faltan». */
  label: string;
  value: string;
  unit: string;
  /** The share of the arc drawn in ink, and in red after it: 0 to 1, together at most 1. */
  used: number;
  over: number;
  /** What each end of the arc stands for. */
  from: { value: string; caption: string } | null;
  to: { value: string; caption: string } | null;
}

/** «3 semanas» in two parts, so the number can be large. */
function spanParts(days: number, t: TFunction) {
  const [value, ...unit] = daySpan(Math.abs(days), t).split(' ');
  return { value, unit: unit.join(' ') };
}

/** The arc never shows less than this in red, or it would not be seen. */
const MIN_OVER = 0.06;

function shares(used: number) {
  if (used <= 1) return { used: Math.max(0.02, used), over: 0 };
  const over = Math.min(0.5, Math.max(MIN_OVER, 1 - 1 / used));
  return { used: 1 - over, over };
}

/** The dial of a Reminder whose last time is known: by distance or by time, whichever comes first. Null when there is nothing to measure. */
export function gauge(item: DueItem, vehicle: Pick<VehicleView, 'measure' | 'projectedOdometer' | 'odometer'>, t: TFunction, today = isoDate()): Gauge | null {
  const r = item.reminder;
  if (item.manual || !r?.lastDone) return null;
  const last = r.lastDone;
  const days = r.dueOn ? daysBetween(today, r.dueOn) : null;
  const byDistance = r.remainingDistance != null && last.reading != null && r.dueReading != null;
  const distanceOver = byDistance && r.remainingDistance! <= 0;
  const timeFirst = !byDistance || (!distanceOver && days != null && (r.expectedOn === r.dueOn || days <= 0));

  if (!timeFirst) {
    const left = r.remainingDistance!;
    const now = Math.round(vehicle.projectedOdometer ?? vehicle.odometer ?? 0);
    return {
      label: t(left < 0 ? 'gauge.over' : left === 0 ? 'gauge.now' : 'gauge.left'),
      value: formatNumber(Math.abs(left)),
      unit: measureLabel(vehicle.measure),
      ...shares((now - last.reading!) / Math.max(1, r.dueReading! - last.reading!)),
      from: { value: formatNumber(last.reading!), caption: t('gauge.last') },
      to: left <= 0 ? { value: formatNumber(now), caption: t('gauge.today') } : { value: formatNumber(r.dueReading!), caption: t('gauge.due') },
    };
  }
  if (days == null || !r.dueOn) return null;
  const total = Math.max(1, daysBetween(last.performedOn, r.dueOn));
  return {
    label: t(days < 0 ? 'gauge.over' : days === 0 ? 'gauge.now' : 'gauge.left'),
    ...spanParts(days, t),
    ...shares(daysBetween(last.performedOn, today) / total),
    from: { value: formatDay(last.performedOn), caption: t('gauge.last') },
    to: days <= 0 ? { value: formatDay(today), caption: t('gauge.today') } : { value: formatDay(r.dueOn), caption: t('gauge.due') },
  };
}

/** «Por qué»: who asks for it, how often, and when it was last done. */
export function whyText(item: DueItem, vehicle: Pick<VehicleView, 'brand' | 'model' | 'measure'>, t: TFunction): string {
  const r = item.reminder;
  if (!r) return '';
  const interval = intervalText(r, vehicle.measure, t);
  const every = interval ? interval.charAt(0).toLowerCase() + interval.slice(1) : '';
  const who = t(r.source === 'model' ? 'why.model' : 'why.general', { brand: vehicle.brand, every });
  if (!r.lastDone) return `${who} ${t('why.unknown')}`;
  const day = formatDay(r.lastDone.performedOn, 'long');
  const last =
    r.lastDone.reading != null
      ? t(r.lastDone.remembered ? 'why.lastAtAbout' : 'why.lastAt', { reading: formatNumber(r.lastDone.reading), measure: measureLabel(vehicle.measure), day })
      : t(r.lastDone.remembered ? 'why.lastAbout' : 'why.lastOn', { day });
  return `${who} ${last}${r.severe ? ` ${t('why.severe')}` : ''}`;
}

/** The task codes a thing due covers: oil and its filter go together. */
export function codesOf(item: DueItem): string[] {
  if (!item.taskCode) return [];
  return item.withFilter ? ['engine_oil', 'oil_filter'] : [item.taskCode];
}

/** The coming Appointment for any of these tasks, the soonest first. */
export function appointmentFor(vehicle: Pick<VehicleView, 'upcomingAppointments'>, codes: readonly string[]): Appointment | null {
  return vehicle.upcomingAppointments.find((a) => a.taskCodes.some((c) => codes.includes(c))) ?? null;
}

export interface SnoozeOption {
  id: 'week' | 'month' | 'distance';
  value: string;
  unit: string;
  /** «16 dic» or «84,750». */
  until: string;
  patch: Pick<ReminderStatePatch, 'snoozed_until' | 'snoozed_until_reading'>;
}

/** «Posponer»: a week, a month, or 500 km from where the car is now. Without an odometer, only the first two. */
export function snoozeOptions(vehicle: Pick<VehicleView, 'measure' | 'odometer' | 'projectedOdometer'>, t: TFunction, today = isoDate()): SnoozeOption[] {
  const week = addDays(today, 7);
  const month = addMonths(today, 1);
  const options: SnoozeOption[] = [
    { id: 'week', value: '1', unit: t('snooze.week'), until: formatDay(week), patch: { snoozed_until: week, snoozed_until_reading: null } },
    { id: 'month', value: '1', unit: t('snooze.month'), until: formatDay(month), patch: { snoozed_until: month, snoozed_until_reading: null } },
  ];
  const now = vehicle.projectedOdometer ?? vehicle.odometer;
  if (now == null) return options;
  const distance = snoozeDistance(vehicle.measure);
  const reading = Math.round((now + distance) / 10) * 10;
  return [...options, { id: 'distance', value: formatNumber(distance), unit: measureLabel(vehicle.measure), until: formatNumber(reading), patch: { snoozed_until: null, snoozed_until_reading: reading } }];
}

const snoozeDistance = (measure: OdometerMeasure) => (measure === 'km' ? 500 : Math.round(kmToMeasure(500, measure) / 50) * 50);

/** A snoozed Reminder says when it comes back. */
export function snoozedUntil(state: { snoozedUntil: string | null; snoozedUntilReading: number | null } | undefined, measure: OdometerMeasure, t: TFunction, today = isoDate()): string {
  if (state?.snoozedUntil && state.snoozedUntil >= today) return t('snooze.untilDay', { day: formatDay(state.snoozedUntil) });
  if (state?.snoozedUntilReading != null) return t('snooze.untilReading', { reading: formatNumber(state.snoozedUntilReading), measure: measureLabel(measure) });
  return t('snooze.snoozed');
}
