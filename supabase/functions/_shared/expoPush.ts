// Expo Push Service: send to native phones and read the receipts.
// https://docs.expo.dev/push-notifications/sending-notifications/

export const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send'
export const EXPO_RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts'

/** Expo takes at most 100 messages per send and 1000 ids per receipts request. */
const SEND_BATCH = 100
const RECEIPTS_BATCH = 1000

export type ExpoMessage = {
  to: string
  title: string
  body: string
  data: Record<string, unknown>
  sound: 'default'
  /** The Android channel the app creates (apps/mobile/src/push/device.ts). */
  channelId: string
  /** Seconds Expo and the platform keep trying to deliver. */
  ttl: number
}

export type TicketResult =
  | { token: string; status: 'ok'; receiptId: string }
  /** The phone no longer takes push for this app: its token is deleted. */
  | { token: string; status: 'unregistered' }
  /** Anything else (rate limits, Expo down): the token stays. */
  | { token: string; status: 'failed'; error: string }

type Options = {
  fetch?: typeof globalThis.fetch
  /** `EXPO_ACCESS_TOKEN`, needed once enhanced push security is on in the Expo project. */
  accessToken?: string
}

type ExpoError = { status: 'error'; message?: string; details?: { error?: string } }
type Ticket = { status: 'ok'; id: string } | ExpoError
type Receipt = { status: 'ok' } | ExpoError

const UNREGISTERED = 'DeviceNotRegistered'

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

async function post(url: string, body: unknown, options: Options): Promise<unknown> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  }
  if (options.accessToken) headers.Authorization = `Bearer ${options.accessToken}`
  const res = await (options.fetch ?? globalThis.fetch)(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  })
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new Error(`expo ${res.status}: ${JSON.stringify(json)}`)
  return json
}

/**
 * Sends every message, 100 per request. One result per message, in order.
 * A batch Expo rejects as a whole fails its messages and the rest still go.
 */
export async function sendExpoPush(messages: ExpoMessage[], options: Options = {}): Promise<TicketResult[]> {
  const results: TicketResult[] = []
  for (const batch of chunk(messages, SEND_BATCH)) {
    let tickets: Ticket[]
    try {
      const json = (await post(EXPO_PUSH_URL, batch, options)) as { data?: Ticket[] }
      tickets = json.data ?? []
    } catch (err) {
      for (const m of batch) results.push({ token: m.to, status: 'failed', error: String(err) })
      continue
    }
    batch.forEach((m, i) => {
      const ticket = tickets[i]
      if (ticket?.status === 'ok') results.push({ token: m.to, status: 'ok', receiptId: ticket.id })
      else if (ticket?.details?.error === UNREGISTERED) results.push({ token: m.to, status: 'unregistered' })
      else {
        const error = ticket ? ticket.details?.error ?? ticket.message ?? 'error' : 'no ticket'
        results.push({ token: m.to, status: 'failed', error })
      }
    })
  }
  return results
}

/** Where the tokens live (`push_tokens`), so the rules here are tested without a database. */
export type PushTokenStore = {
  removeTokens(tokens: string[]): Promise<void>
  saveReceipts(pairs: Array<{ token: string; receiptId: string }>): Promise<void>
  pendingReceipts(): Promise<Array<{ token: string; receiptId: string }>>
  clearReceipts(receiptIds: string[]): Promise<void>
}

/**
 * After a send: tokens Expo says are gone are deleted now; the others keep
 * their ticket's receipt id for `checkReceipts`.
 */
export async function applyTickets(
  results: TicketResult[],
  store: PushTokenStore,
): Promise<{ sent: number; removed: number }> {
  const gone = results.filter((r) => r.status === 'unregistered').map((r) => r.token)
  const ok = results.flatMap((r) => (r.status === 'ok' ? [{ token: r.token, receiptId: r.receiptId }] : []))
  const failed = results.flatMap((r) => (r.status === 'failed' ? [r.error] : []))
  if (failed.length > 0) console.error('expo push failed', failed.length, [...new Set(failed)])
  if (gone.length > 0) await store.removeTokens(gone)
  if (ok.length > 0) await store.saveReceipts(ok)
  return { sent: ok.length, removed: gone.length }
}

/**
 * Reads the receipts of the last send. A token whose receipt says
 * DeviceNotRegistered is deleted. Every receipt asked for is cleared, also
 * one Expo no longer has: it is not asked for twice.
 */
export async function checkReceipts(
  store: PushTokenStore,
  options: Options = {},
): Promise<{ checked: number; removed: number }> {
  const pending = await store.pendingReceipts()
  const gone: string[] = []
  const checked: string[] = []
  for (const batch of chunk(pending, RECEIPTS_BATCH)) {
    let receipts: Record<string, Receipt>
    try {
      const json = (await post(EXPO_RECEIPTS_URL, { ids: batch.map((p) => p.receiptId) }, options)) as {
        data?: Record<string, Receipt>
      }
      receipts = json.data ?? {}
    } catch (err) {
      // Kept for the next try.
      console.error('expo receipts failed', err)
      continue
    }
    for (const { token, receiptId } of batch) {
      checked.push(receiptId)
      const receipt = receipts[receiptId]
      if (receipt?.status !== 'error') continue
      if (receipt.details?.error === UNREGISTERED) gone.push(token)
      else console.error('expo receipt error', receipt.details?.error ?? receipt.message)
    }
  }
  if (gone.length > 0) await store.removeTokens(gone)
  if (checked.length > 0) await store.clearReceipts(checked)
  return { checked: checked.length, removed: gone.length }
}
