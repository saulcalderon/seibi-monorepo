import type { Reminder } from '@seibi/maintenance-engine/reminders';
import { describe, expect, it } from 'vitest';

import { detailTab, latestReadings, planGroups, planNote, recordProgress } from './detail-logic';

const task = (taskCode: string, patch: Partial<Reminder> = {}) => ({ taskCode, status: 'ok', source: 'general', ...patch }) as Reminder;

describe('detailTab', () => {
  it('opens on Historial and still understands the old names', () => {
    expect(detailTab(undefined)).toBe('historial');
    expect(detailTab('plan')).toBe('plan');
    expect(detailTab('mantenimiento')).toBe('plan');
    expect(detailTab('datos')).toBe('ficha');
    expect(detailTab('nope')).toBe('historial');
  });
});

describe('recordProgress', () => {
  const car = { plate: null, color: 'white', odometer: 1000, usage: null };
  it('counts what is known, and «No sé» as an answer', () => {
    const reminders = [task('a', { status: 'unknown', unknownReason: 'ask' }), task('b', { status: 'unknown', unknownReason: 'dont_know' }), task('c'), task('d')];
    expect(recordProgress({ ...car, reminders })).toBe(65);
  });
  it('is 100 only when nothing is missing', () => {
    const full = { plate: 'P 1', color: 'red', odometer: 1, usage: { perDay: 1, source: 'stated' as const } };
    expect(recordProgress({ ...full, reminders: [task('a')] })).toBe(100);
    const almost = Array.from({ length: 40 }, (_, i) => task(`t${i}`));
    expect(recordProgress({ ...full, reminders: [...almost, task('x', { status: 'unknown', unknownReason: 'ask' })] })).toBe(95);
  });
});

describe('latestReadings', () => {
  it('goes by date, then by number', () => {
    const readings = [
      { id: '1', reading: 100, recordedOn: '2026-01-01' },
      { id: '2', reading: 300, recordedOn: '2026-02-01' },
      { id: '3', reading: 350, recordedOn: '2026-02-01' },
    ];
    expect(latestReadings(readings, 2).map((r) => r.id)).toEqual(['3', '2']);
  });
});

describe('the Plan', () => {
  it('splits cited and general tasks', () => {
    const groups = planGroups([task('a', { source: 'model' }), task('b')]);
    expect([groups.model.length, groups.general.length]).toEqual([1, 1]);
  });
  it('offers to search only when nothing was published or found', () => {
    expect(planNote({ scheduleSource: 'pending', schedule: null })).toBe('pending');
    expect(planNote({ scheduleSource: 'model', schedule: null })).toBe('found');
    expect(planNote({ scheduleSource: 'general', schedule: null })).toBe('search');
  });
});
