// Run: cd supabase/functions && deno test --allow-env

import { deepStrictEqual, equal } from 'node:assert/strict'
import { buildNotification, expoMessages, type Line, sendWebPush, webPushPayload } from './notification.ts'

const COROLLA = '0b6f0d7e-1111-4c3b-9a55-000000000001'
const HILUX = '0b6f0d7e-2222-4c3b-9a55-000000000002'

const lines: Line[] = [
  { rank: 2, text: 'Actualiza el kilometraje de tu Toyota Corolla', vehicleId: COROLLA },
  { rank: 1, text: 'Toyota Corolla: Rotación de llantas en 7 días', vehicleId: COROLLA },
  { rank: 0, text: 'Toyota Hilux: Cambio de aceite está vencido', vehicleId: HILUX },
  { rank: 0, text: 'Toyota Hilux: Revisar frenos mañana', vehicleId: HILUX },
]

Deno.test('nothing due: no notification', () => {
  equal(buildNotification([]), null)
})

Deno.test('the most urgent lines lead, at most three, and the first one names the Vehicle', () => {
  deepStrictEqual(buildNotification(lines), {
    title: 'Seibi · 4 avisos',
    body: 'Toyota Hilux: Cambio de aceite está vencido\n' +
      'Toyota Hilux: Revisar frenos mañana\n' +
      'Toyota Corolla: Rotación de llantas en 7 días',
    url: '/avisos',
    data: { vehicleId: HILUX, screen: 'avisos' },
  })
})

Deno.test('a single one opens its Reminder, or its Vehicle when it has none', () => {
  deepStrictEqual(buildNotification([{ ...lines[2], task: 'engine_oil' }])!.data, { vehicleId: HILUX, task: 'engine_oil' })
  deepStrictEqual(buildNotification([{ ...lines[3], reminder: 'r1' }])!.data, { vehicleId: HILUX, reminder: 'r1' })
  deepStrictEqual(buildNotification([lines[0]])!.data, { vehicleId: COROLLA })
})

Deno.test('Web Push keeps its payload: title, body and url only, as before SEI-47', () => {
  const only = buildNotification([lines[0]])!
  equal(
    webPushPayload(only),
    '{"title":"Seibi","body":"Actualiza el kilometraje de tu Toyota Corolla","url":"/home?action=mileage"}',
  )
})

Deno.test('Expo gets one message per phone, with the Vehicle to open', () => {
  const n = buildNotification(lines)!
  deepStrictEqual(expoMessages(n, ['ExponentPushToken[a]', 'ExponentPushToken[b]']), [
    {
      to: 'ExponentPushToken[a]',
      title: 'Seibi · 4 avisos',
      body: n.body,
      data: { vehicleId: HILUX, screen: 'avisos' },
      sound: 'default',
      channelId: 'reminders',
      ttl: 43200,
    },
    {
      to: 'ExponentPushToken[b]',
      title: 'Seibi · 4 avisos',
      body: n.body,
      data: { vehicleId: HILUX, screen: 'avisos' },
      sound: 'default',
      channelId: 'reminders',
      ttl: 43200,
    },
  ])
})

Deno.test('Web Push: a gone subscription (404, 410) is deleted, other errors keep it', async () => {
  const subs = [
    { id: 's1', endpoint: 'https://push.example/1', p256dh: 'k', auth: 'a' },
    { id: 's2', endpoint: 'https://push.example/2', p256dh: 'k', auth: 'a' },
    { id: 's3', endpoint: 'https://push.example/3', p256dh: 'k', auth: 'a' },
    { id: 's4', endpoint: 'https://push.example/4', p256dh: 'k', auth: 'a' },
  ]
  const sentTo: Array<{ endpoint: string; payload: string; ttl: number }> = []
  const removed: string[] = []
  const status: Record<string, number> = { s2: 410, s3: 404, s4: 500 }

  const sent = await sendWebPush(subs, '{"title":"Seibi"}', {
    send: async (sub, payload, options) => {
      sentTo.push({ endpoint: sub.endpoint, payload, ttl: options.TTL })
      const code = status[subs.find((s) => s.endpoint === sub.endpoint)!.id]
      if (code) throw Object.assign(new Error('push error'), { statusCode: code })
    },
    remove: async (id) => {
      removed.push(id)
    },
  })

  equal(sent, 1)
  deepStrictEqual(removed, ['s2', 's3'])
  deepStrictEqual(sentTo[0], { endpoint: 'https://push.example/1', payload: '{"title":"Seibi"}', ttl: 43200 })
  equal(sentTo.length, 4)
})
