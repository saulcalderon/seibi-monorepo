// Run: cd supabase/functions && deno test --allow-env

import { deepStrictEqual, equal } from 'node:assert/strict'
import {
  applyTickets,
  checkReceipts,
  EXPO_PUSH_URL,
  EXPO_RECEIPTS_URL,
  type ExpoMessage,
  type PushTokenStore,
  sendExpoPush,
} from './expoPush.ts'

type Call = { url: string; headers: Record<string, string>; body: unknown }

/** A fetch that records each call and answers with `reply(body)`. */
function fakeFetch(reply: (body: unknown, url: string) => Response) {
  const calls: Call[] = []
  const fetch = ((input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body))
    calls.push({ url: String(input), headers: init?.headers as Record<string, string>, body })
    return Promise.resolve(reply(body, String(input)))
  }) as typeof globalThis.fetch
  return { fetch, calls }
}

function message(to: string): ExpoMessage {
  return {
    to,
    title: 'Seibi',
    body: 'Corolla: Cambio de aceite está vencido',
    data: { vehicleId: 'v1', url: '/avisos' },
    sound: 'default',
    channelId: 'reminders',
    ttl: 43200,
  }
}

const okTickets = (body: unknown) =>
  Response.json({ data: (body as unknown[]).map((_, i) => ({ status: 'ok', id: `r-${i}` })) })

function memoryStore(rows: Array<{ token: string; receiptId?: string }>): PushTokenStore & {
  rows: Array<{ token: string; receiptId?: string }>
} {
  return {
    rows,
    async removeTokens(tokens) {
      this.rows = this.rows.filter((r) => !tokens.includes(r.token))
    },
    async saveReceipts(pairs) {
      for (const { token, receiptId } of pairs) {
        const row = this.rows.find((r) => r.token === token)
        if (row) row.receiptId = receiptId
      }
    },
    async pendingReceipts() {
      return this.rows.filter((r) => r.receiptId).map((r) => ({ token: r.token, receiptId: r.receiptId! }))
    },
    async clearReceipts(receiptIds) {
      for (const r of this.rows) if (r.receiptId && receiptIds.includes(r.receiptId)) delete r.receiptId
    },
  }
}

Deno.test('messages go to Expo in batches of at most 100, in order', async () => {
  const { fetch, calls } = fakeFetch(okTickets)
  const tokens = Array.from({ length: 205 }, (_, i) => `ExponentPushToken[${i}]`)

  const results = await sendExpoPush(tokens.map(message), { fetch })

  deepStrictEqual(calls.map((c) => (c.body as unknown[]).length), [100, 100, 5])
  equal(calls.every((c) => c.url === EXPO_PUSH_URL), true)
  equal(results.length, 205)
  deepStrictEqual(results[204], { token: 'ExponentPushToken[204]', status: 'ok', receiptId: 'r-4' })
})

Deno.test('the access token is sent only when there is one', async () => {
  const without = fakeFetch(okTickets)
  await sendExpoPush([message('ExponentPushToken[a]')], { fetch: without.fetch })
  equal(without.calls[0].headers.Authorization, undefined)

  const withToken = fakeFetch(okTickets)
  await sendExpoPush([message('ExponentPushToken[a]')], { fetch: withToken.fetch, accessToken: 'secret' })
  equal(withToken.calls[0].headers.Authorization, 'Bearer secret')
})

Deno.test('a ticket saying DeviceNotRegistered deletes that token at once; the others keep their receipt', async () => {
  const { fetch } = fakeFetch(() =>
    Response.json({
      data: [
        { status: 'ok', id: 'r-a' },
        {
          status: 'error',
          message: '"ExponentPushToken[b]" is not a registered push notification recipient',
          details: { error: 'DeviceNotRegistered', expoPushToken: 'ExponentPushToken[b]' },
        },
        { status: 'error', message: 'Rate exceeded', details: { error: 'MessageRateExceeded' } },
      ],
    })
  )
  const store = memoryStore([
    { token: 'ExponentPushToken[a]' },
    { token: 'ExponentPushToken[b]' },
    { token: 'ExponentPushToken[c]' },
  ])

  const results = await sendExpoPush(
    ['ExponentPushToken[a]', 'ExponentPushToken[b]', 'ExponentPushToken[c]'].map(message),
    { fetch },
  )
  const counts = await applyTickets(results, store)

  deepStrictEqual(counts, { sent: 1, removed: 1 })
  deepStrictEqual(store.rows, [
    { token: 'ExponentPushToken[a]', receiptId: 'r-a' },
    { token: 'ExponentPushToken[c]' },
  ])
})

Deno.test('a batch Expo rejects as a whole fails its tokens without deleting them, and the next batch still goes', async () => {
  let call = 0
  const { fetch } = fakeFetch((body) => {
    call++
    if (call === 1) return Response.json({ errors: [{ code: 'INTERNAL_SERVER_ERROR', message: 'boom' }] }, { status: 500 })
    return okTickets(body)
  })
  const tokens = Array.from({ length: 101 }, (_, i) => `ExponentPushToken[${i}]`)
  const store = memoryStore(tokens.map((token) => ({ token })))

  const results = await sendExpoPush(tokens.map(message), { fetch })
  const counts = await applyTickets(results, store)

  deepStrictEqual(counts, { sent: 1, removed: 0 })
  equal(store.rows.length, 101)
  equal(results[0].status, 'failed')
})

Deno.test('receipts: DeviceNotRegistered deletes the token, every read receipt is cleared', async () => {
  const { fetch, calls } = fakeFetch(() =>
    Response.json({
      data: {
        'r-a': { status: 'ok' },
        'r-b': { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } },
        'r-c': { status: 'error', message: 'bad creds', details: { error: 'InvalidCredentials' } },
      },
    })
  )
  const store = memoryStore([
    { token: 'ExponentPushToken[a]', receiptId: 'r-a' },
    { token: 'ExponentPushToken[b]', receiptId: 'r-b' },
    { token: 'ExponentPushToken[c]', receiptId: 'r-c' },
    { token: 'ExponentPushToken[d]', receiptId: 'r-d' }, // not ready or expired: Expo leaves it out
    { token: 'ExponentPushToken[e]' },
  ])

  const counts = await checkReceipts(store, { fetch })

  equal(calls[0].url, EXPO_RECEIPTS_URL)
  deepStrictEqual(calls[0].body, { ids: ['r-a', 'r-b', 'r-c', 'r-d'] })
  deepStrictEqual(counts, { checked: 4, removed: 1 })
  deepStrictEqual(store.rows, [
    { token: 'ExponentPushToken[a]' },
    { token: 'ExponentPushToken[c]' },
    { token: 'ExponentPushToken[d]' },
    { token: 'ExponentPushToken[e]' },
  ])
})

Deno.test('receipts are asked for at most 1000 at a time', async () => {
  const { fetch, calls } = fakeFetch(() => Response.json({ data: {} }))
  const store = memoryStore(
    Array.from({ length: 1001 }, (_, i) => ({ token: `ExponentPushToken[${i}]`, receiptId: `r-${i}` })),
  )

  await checkReceipts(store, { fetch })

  deepStrictEqual(calls.map((c) => (c.body as { ids: string[] }).ids.length), [1000, 1])
})

Deno.test('no pending receipts: Expo is not called', async () => {
  const { fetch, calls } = fakeFetch(() => Response.json({ data: {} }))
  deepStrictEqual(await checkReceipts(memoryStore([]), { fetch }), { checked: 0, removed: 0 })
  equal(calls.length, 0)
})
