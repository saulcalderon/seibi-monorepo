// Run: cd supabase/functions && deno test --allow-env

import { deepStrictEqual, equal } from 'node:assert/strict'
import type { Reminder } from '../../../packages/maintenance-engine/src/reminders.ts'
import { type Car, carLines, shouldNudge } from './nudges.ts'

const TODAY = '2026-12-17'
const reminder = (over: Partial<Reminder> = {}): Reminder => ({
  taskCode: 'engine_oil',
  status: 'ok',
  interval: { distance: 5000, months: 6 },
  source: 'general',
  severe: false,
  lastDone: null,
  dueReading: null,
  remainingDistance: 900,
  dueOn: '2027-06-01',
  expectedOn: '2027-01-01',
  remainingDays: 15,
  used: 0.8,
  snoozed: false,
  ...over,
})
const usage = { perDay: 30, source: 'stated' as const }
const told = (over: Partial<Reminder>, notice = 500) => shouldNudge(reminder(over), usage, notice, TODAY)

Deno.test('told the day it enters the notice distance, and not the days around it', () => {
  // 30 km a day: 16 days are 480 km, 17 are 510.
  equal(told({ remainingDays: 17 }), false)
  equal(told({ remainingDays: 16 }), true)
  equal(told({ remainingDays: 15 }), false)
  equal(told({ remainingDays: 10 }, 300), true)
})

Deno.test('told 7, 3 and 1 days before', () => {
  deepStrictEqual([8, 7, 3, 2, 1].map((remainingDays) => told({ remainingDays })), [false, true, true, false, true])
})

Deno.test('one due by its date does not count the distance', () => {
  equal(told({ remainingDays: 16, dueOn: '2027-01-02', expectedOn: '2027-01-02' }), false)
})

Deno.test('overdue: that day, three days later, then once a week', () => {
  const since = (expectedOn: string) => told({ status: 'overdue', expectedOn, remainingDays: -1 })
  deepStrictEqual(
    ['2026-12-17', '2026-12-16', '2026-12-14', '2026-12-10', '2026-12-11'].map(since),
    [true, false, true, true, false],
  )
})

Deno.test('overdue with no day to count from: once a week', () => {
  const on = (today: string) => shouldNudge(reminder({ status: 'overdue', expectedOn: null }), null, 500, today)
  deepStrictEqual(['2026-12-14', '2026-12-17', '2026-12-21'].map(on), [true, false, true])
})

Deno.test('never while snoozed', () => {
  equal(told({ remainingDays: 7, snoozed: true }), false)
})

const car: Car = {
  id: 'v1',
  name: 'Toyota Yaris',
  measure: 'km',
  usage,
  reminders: [],
  manual: [],
  appointments: [{ scheduledOn: '2026-12-18', shop: 'Taller Hnos. Pérez' }, { scheduledOn: '2026-12-20', shop: null }],
}
const settings = { noticeKm: 500, notifyAppointments: true, taskName: (code: string) => code, today: TODAY }

Deno.test('the day before an Appointment, unless it is turned off', () => {
  deepStrictEqual(carLines(car, settings).map((l) => l.text), ['Toyota Yaris: mañana tienes cita en Taller Hnos. Pérez'])
  deepStrictEqual(carLines(car, { ...settings, notifyAppointments: false }), [])
})

Deno.test('oil and its filter are one line, and each line names what it is about', () => {
  const lines = carLines({
    ...car,
    appointments: [],
    reminders: [reminder({ remainingDays: 7 }), reminder({ taskCode: 'oil_filter', remainingDays: 7 })],
    manual: [{ id: 'r1', title: 'Pagar el seguro', dueOn: '2026-12-18' }],
  }, settings)
  deepStrictEqual(lines, [
    { rank: 1, text: 'Toyota Yaris: Cambio de aceite y filtro, toca en 7 días', vehicleId: 'v1', task: 'engine_oil' },
    { rank: 0, text: 'Toyota Yaris: Pagar el seguro, mañana', vehicleId: 'v1', reminder: 'r1' },
  ])
})
