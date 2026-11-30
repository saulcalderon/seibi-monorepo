// Daily: compute each user's Reminders and send one notification when
// something needs attention: as Web Push to the PWA and through Expo to the
// native app (SEI-47). Called by pg_cron with the cron secret (verify_jwt off).
// Uses the same engine as the app. Half an hour later pg_cron calls it again
// with {"receipts": true} to read Expo's receipts and delete dead tokens.

import webpush from 'npm:web-push@3.6.7'
import {
  computeReminders,
  effectiveSchedule,
  type GeneralTask,
  type Reminder,
  type TaskInterval,
} from '../../../packages/maintenance-engine/src/reminders.ts'
import { mileagePrompt } from '../../../packages/maintenance-engine/src/mileagePrompt.ts'
import { daysBetween } from '../../../packages/maintenance-engine/src/days.ts'
import { applyTickets, checkReceipts, type PushTokenStore, sendExpoPush } from '../_shared/expoPush.ts'
import { timingSafeEqual } from '../_shared/keys.ts'
import { adminClient } from '../_shared/supabase.ts'
import { buildNotification, expoMessages, type Line, sendWebPush, webPushPayload } from './notification.ts'

const TIMEZONE = { SV: 'America/El_Salvador', US: 'America/Chicago' } as const
const SOON_NUDGE_DAYS = new Set([30, 14, 7, 3, 1])

function todayIn(country: 'SV' | 'US' | null): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE[country ?? 'SV'],
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

/** Nudge on a few days only, so a Reminder does not ping every day. */
function shouldNudge(r: Reminder, today: string): boolean {
  if (r.snoozed) return false
  if (r.status === 'overdue') {
    const since = r.expectedOn ? daysBetween(r.expectedOn, today) : 0
    return since % 3 === 0
  }
  if (r.status === 'soon') return r.remainingDays != null && SOON_NUDGE_DAYS.has(r.remainingDays)
  return false
}

Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET') ?? ''
  const given = req.headers.get('x-cron-secret') ?? ''
  if (!secret || !timingSafeEqual(given, secret)) return new Response('forbidden', { status: 403 })

  const db = adminClient()
  const tokenStore = pushTokenStore(db)
  const expoOptions = { accessToken: Deno.env.get('EXPO_ACCESS_TOKEN') || undefined }

  const input = await req.json().catch(() => ({}))
  if (input?.receipts === true) return Response.json(await checkReceipts(tokenStore, expoOptions))

  // Without VAPID keys the PWA gets nothing; the native app still does.
  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY')
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY')
  const webPushReady = Boolean(publicKey && privateKey)
  if (webPushReady) webpush.setVapidDetails('mailto:hola@seibiapp.com', publicKey!, privateKey!)
  else console.error('vapid keys missing: Web Push skipped')

  const [{ data: subs, error }, { data: phones, error: phonesError }] = await Promise.all([
    webPushReady
      ? db.from('push_subscriptions').select('id, user_id, endpoint, p256dh, auth')
      : Promise.resolve({ data: [], error: null }),
    db.from('push_tokens').select('user_id, token'),
  ])
  if (error) throw error
  if (phonesError) throw phonesError
  const byUser = new Map<string, NonNullable<typeof subs>>()
  for (const s of subs ?? []) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s])
  const tokensByUser = new Map<string, string[]>()
  for (const p of phones ?? []) tokensByUser.set(p.user_id, [...(tokensByUser.get(p.user_id) ?? []), p.token])
  const users = new Set([...byUser.keys(), ...tokensByUser.keys()])
  if (users.size === 0) return Response.json({ users: 0, sent: 0, expoSent: 0, expoRemoved: 0 })

  const { data: tasks } = await db
    .from('maintenance_tasks')
    .select('code, plain_name, general_distance_km, general_months')
  const general: GeneralTask[] = (tasks ?? []).map((t) => ({
    code: t.code,
    generalDistanceKm: t.general_distance_km,
    generalMonths: t.general_months,
  }))
  const taskName = new Map((tasks ?? []).map((t) => [t.code, t.plain_name as string]))

  let sent = 0
  let expoSent = 0
  let expoRemoved = 0
  for (const userId of users) {
    const { data: profile } = await db
      .from('profiles')
      .select('notifications_enabled, country')
      .eq('user_id', userId)
      .maybeSingle()
    if (profile && !profile.notifications_enabled) continue
    const today = todayIn(profile?.country ?? null)

    const { data: vehicles } = await db
      .from('vehicles')
      .select(`
        id, brand, model, odometer_measure,
        schedule:maintenance_schedules(status, items:maintenance_schedule_items(*)),
        readings:mileage_readings(reading, recorded_on),
        services(performed_on, deleted_at, reading:mileage_readings(reading), items:service_items(task_code)),
        routines(round_trip_distance, days_per_week),
        states:reminder_states(task_code, last_unknown, snoozed_until, remembered_on, remembered_reading),
        reminders(title, due_on, done_at, deleted_at)
      `)
      .eq('user_id', userId)
      .is('deleted_at', null)

    const lines: Line[] = []
    for (const v of vehicles ?? []) {
      const name = `${v.brand} ${v.model}`
      // deno-lint-ignore no-explicit-any
      const schedule = v.schedule as any
      const modelItems: TaskInterval[] | null = schedule?.status === 'ready'
        ? // deno-lint-ignore no-explicit-any
          schedule.items.map((i: any) => ({
            taskCode: i.task_code,
            distanceKm: i.distance_km,
            months: i.months,
            severeDistanceKm: i.severe_distance_km,
            severeMonths: i.severe_months,
          }))
        : null
      const readings = (v.readings ?? []).map((r) => ({ reading: r.reading, recordedOn: r.recorded_on }))
      const { reminders, usage } = computeReminders({
        measure: v.odometer_measure,
        schedule: effectiveSchedule(modelItems, general),
        readings,
        // deno-lint-ignore no-explicit-any
        events: (v.services ?? []).filter((s: any) => !s.deleted_at).flatMap((s: any) =>
          (s.items ?? []).filter((i: any) => i.task_code).map((i: any) => ({
            taskCode: i.task_code,
            performedOn: s.performed_on,
            reading: s.reading?.reading ?? null,
          }))
        ),
        routines: (v.routines ?? []).map((r) => ({
          roundTripDistance: Number(r.round_trip_distance),
          daysPerWeek: r.days_per_week,
        })),
        states: (v.states ?? []).map((s) => ({
          taskCode: s.task_code,
          lastUnknown: s.last_unknown,
          snoozedUntil: s.snoozed_until,
          rememberedOn: s.remembered_on,
          rememberedReading: s.remembered_reading,
        })),
        today,
      })

      for (const r of reminders) {
        if (!shouldNudge(r, today)) continue
        const task = taskName.get(r.taskCode) ?? r.taskCode
        lines.push(
          r.status === 'overdue'
            ? { rank: 0, text: `${name}: ${task} está vencido`, vehicleId: v.id }
            : { rank: 1, text: `${name}: ${task} en ${r.remainingDays} días`, vehicleId: v.id },
        )
      }
      for (const m of v.reminders ?? []) {
        if (m.done_at || m.deleted_at) continue
        const days = daysBetween(today, m.due_on)
        if (days === 0 || days === 1 || days === 7) {
          lines.push({
            rank: 0,
            text: `${name}: ${m.title} ${days === 0 ? 'hoy' : days === 1 ? 'mañana' : 'en una semana'}`,
            vehicleId: v.id,
          })
        }
      }
      const prompt = mileagePrompt(readings, usage, v.odometer_measure, today)
      if (prompt.due && (prompt.daysSinceLast == null || prompt.daysSinceLast % 7 === 0)) {
        lines.push({ rank: 2, text: `Actualiza el kilometraje de tu ${name}`, vehicleId: v.id })
      }
    }

    const notification = buildNotification(lines)
    if (!notification) continue

    sent += await sendWebPush(byUser.get(userId) ?? [], webPushPayload(notification), {
      send: (sub, payload, options) => webpush.sendNotification(sub, payload, options),
      remove: (id) => db.from('push_subscriptions').delete().eq('id', id),
    })

    const tokens = tokensByUser.get(userId) ?? []
    if (tokens.length > 0) {
      const counts = await applyTickets(await sendExpoPush(expoMessages(notification, tokens), expoOptions), tokenStore)
      expoSent += counts.sent
      expoRemoved += counts.removed
    }
  }

  return Response.json({ users: users.size, sent, expoSent, expoRemoved })
})

/** `push_tokens` through the service role. Long id lists go 100 at a time, to keep each URL short. */
function pushTokenStore(db: ReturnType<typeof adminClient>): PushTokenStore {
  const check = ({ error }: { error: unknown }) => {
    if (error) throw error
  }
  const inChunks = async (values: string[], run: (part: string[]) => PromiseLike<{ error: unknown }>) => {
    for (let i = 0; i < values.length; i += 100) check(await run(values.slice(i, i + 100)))
  }
  return {
    async removeTokens(tokens) {
      await inChunks(tokens, (part) => db.from('push_tokens').delete().in('token', part))
    },
    async saveReceipts(pairs) {
      for (const { token, receiptId } of pairs) {
        check(await db.from('push_tokens').update({ receipt_id: receiptId }).eq('token', token))
      }
    },
    async pendingReceipts() {
      const { data, error } = await db.from('push_tokens').select('token, receipt_id').not('receipt_id', 'is', null)
      if (error) throw error
      return (data ?? []).map((r) => ({ token: r.token as string, receiptId: r.receipt_id as string }))
    },
    async clearReceipts(receiptIds) {
      await inChunks(receiptIds, (part) => db.from('push_tokens').update({ receipt_id: null }).in('receipt_id', part))
    },
  }
}
