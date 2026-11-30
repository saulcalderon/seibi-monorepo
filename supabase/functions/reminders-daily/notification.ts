// The daily notification: what it says, and how it goes out as Web Push (the
// PWA) and through Expo (the native app).

import type { ExpoMessage } from '../_shared/expoPush.ts'

/** How urgent a line is: 0 overdue or due now, 1 soon, 2 a mileage update. */
export type Rank = 0 | 1 | 2

/** One thing due, on one Vehicle. */
export type Line = { rank: Rank; text: string; vehicleId: string }

export type Notification = {
  title: string
  body: string
  /** Where the PWA opens. */
  url: string
  /** The Vehicle of the most urgent line: the native app opens it. */
  vehicleId: string
}

/** Delivery is retried for 12 hours, on both paths. */
const TTL_SECONDS = 60 * 60 * 12

/** The Android channel the app creates (apps/mobile/src/push/device.ts). */
export const ANDROID_CHANNEL = 'reminders'

export function buildNotification(lines: Line[]): Notification | null {
  if (lines.length === 0) return null
  const sorted = [...lines].sort((a, b) => a.rank - b.rank)
  return {
    title: sorted.length === 1 ? 'Seibi' : `Seibi · ${sorted.length} avisos`,
    body: sorted.slice(0, 3).map((l) => l.text).join('\n'),
    url: sorted[0].rank === 2 ? '/home?action=mileage' : '/avisos',
    vehicleId: sorted[0].vehicleId,
  }
}

/** The PWA's service worker reads exactly these three fields. */
export function webPushPayload(n: Notification): string {
  return JSON.stringify({ title: n.title, body: n.body, url: n.url })
}

export function expoMessages(n: Notification, tokens: string[]): ExpoMessage[] {
  return tokens.map((to) => ({
    to,
    title: n.title,
    body: n.body,
    data: { vehicleId: n.vehicleId },
    sound: 'default',
    channelId: ANDROID_CHANNEL,
    ttl: TTL_SECONDS,
  }))
}

export type WebPushSubscription = { id: string; endpoint: string; p256dh: string; auth: string }

type WebPushDeps = {
  /** `webpush.sendNotification`. */
  send(
    sub: { endpoint: string; keys: { p256dh: string; auth: string } },
    payload: string,
    options: { TTL: number },
  ): Promise<unknown>
  /** Deletes a `push_subscriptions` row. */
  remove(id: string): PromiseLike<unknown>
}

/** Sends to each browser subscription; one the push service says is gone (404, 410) is deleted. */
export async function sendWebPush(subs: WebPushSubscription[], payload: string, deps: WebPushDeps): Promise<number> {
  let sent = 0
  for (const s of subs) {
    try {
      await deps.send({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: TTL_SECONDS })
      sent++
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode
      if (status === 404 || status === 410) await deps.remove(s.id)
      else console.error('push failed', status, err)
    }
  }
  return sent
}
