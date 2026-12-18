// What one Vehicle has to say today: a few lines, on the days that matter,
// so nothing pings every day. Plain functions, no database.

import { daysBetween } from '../../../packages/maintenance-engine/src/days.ts'
import { kmToMeasure, type OdometerMeasure, type UsageRate } from '../../../packages/maintenance-engine/src/odometer.ts'
import type { Reminder } from '../../../packages/maintenance-engine/src/reminders.ts'
import type { Line } from './notification.ts'

/** «500 km o una semana antes»: these days, besides the day the distance is reached. */
const SOON_DAYS = new Set([7, 3, 1])

const A_MONDAY = '2026-01-05'

/**
 * Whether a Reminder is told today: the day it enters the person's notice
 * distance, then 7, 3 and 1 days before; once overdue, that day, three days
 * later and then once a week.
 */
export function shouldNudge(r: Reminder, usage: UsageRate | null, noticeDistance: number, today: string): boolean {
  if (r.snoozed || r.status === 'unknown') return false
  if (r.status === 'overdue') {
    // Over by distance with no day to count from: once a week, by the calendar.
    const since = daysBetween(r.expectedOn ?? A_MONDAY, today)
    return since === 0 || since === 3 || since % 7 === 0
  }
  if (r.remainingDays == null) return false
  if (SOON_DAYS.has(r.remainingDays)) return true
  // Between two readings the distance left is what the usage says: it goes down by `perDay` each day.
  if (r.remainingDistance == null || !usage || usage.perDay <= 0 || r.expectedOn === r.dueOn) return false
  const left = r.remainingDays * usage.perDay
  return left <= noticeDistance && left + usage.perDay > noticeDistance
}

export type Car = {
  id: string
  /** «Toyota Yaris». */
  name: string
  measure: OdometerMeasure
  reminders: readonly Reminder[]
  usage: UsageRate | null
  manual: readonly { id: string; title: string; dueOn: string }[]
  /** Open Appointments: not canceled, with no Service yet. */
  appointments: readonly { scheduledOn: string; shop: string | null }[]
}

type Settings = {
  noticeKm: number
  notifyAppointments: boolean
  taskName: (code: string) => string
  today: string
}

const OIL = 'engine_oil'
const FILTER = 'oil_filter'

export function carLines(car: Car, { noticeKm, notifyAppointments, taskName, today }: Settings): Line[] {
  const lines: Line[] = []
  const notice = kmToMeasure(noticeKm, car.measure)
  const told = car.reminders.filter((r) => shouldNudge(r, car.usage, notice, today))
  // Oil and its filter are changed together, so they are one line, as in the app.
  const oil = told.find((r) => r.taskCode === OIL)
  const filter = told.find((r) => r.taskCode === FILTER)
  const together = oil && filter && oil.status === filter.status
  for (const r of told) {
    if (together && r === filter) continue
    const task = together && r === oil ? 'Cambio de aceite y filtro' : taskName(r.taskCode)
    const when = r.status === 'overdue'
      ? 'ya se pasó'
      : r.remainingDays === 1
      ? 'toca mañana'
      : `toca en ${r.remainingDays} días`
    lines.push({
      rank: r.status === 'overdue' ? 0 : 1,
      text: `${car.name}: ${task}, ${when}`,
      vehicleId: car.id,
      task: r.taskCode,
    })
  }
  for (const m of car.manual) {
    const days = daysBetween(today, m.dueOn)
    if (days !== 0 && days !== 1 && days !== 7) continue
    const when = days === 0 ? 'hoy' : days === 1 ? 'mañana' : 'en una semana'
    lines.push({ rank: 0, text: `${car.name}: ${m.title}, ${when}`, vehicleId: car.id, reminder: m.id })
  }
  if (notifyAppointments) {
    for (const a of car.appointments) {
      if (daysBetween(today, a.scheduledOn) !== 1) continue
      lines.push({
        rank: 0,
        text: `${car.name}: mañana tienes cita${a.shop ? ` en ${a.shop}` : ' en el taller'}`,
        vehicleId: car.id,
      })
    }
  }
  return lines
}
