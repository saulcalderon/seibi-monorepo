// Run: cd supabase/functions && deno test --allow-env

import { deepStrictEqual, equal, match } from 'node:assert/strict'
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import type { Car, Look } from './carImage.ts'
import { renderCar, tools } from './carRender.ts'
import { LOST_AFTER_MS, nextStep } from './renderClaim.ts'

const CAR: Car = { brand: 'Toyota', model: 'Yaris', year: 2019, color: 'white', bodyType: 'hatchback' }
const CLAIM = { id: 'render-1', render_key: 'v2_toyota_yaris_2019_white', attempts: 2 }
const GOOD: Look = { body_type: 'hatchback', one_complete_car: true, front_points_right: true, extra_text: false }
const bytes = (text: string) => new TextEncoder().encode(text)

/** A database with, or without, a finished image of the same model in another paint. */
function fakeDb(otherPaint: boolean) {
  const uploads: Array<{ path: string; body: string }> = []
  const updates: Array<{ values: Record<string, unknown>; filters: Record<string, unknown> }> = []
  const select = {
    like: () => select,
    neq: () => select,
    eq: () => select,
    order: () => select,
    limit: () => Promise.resolve({ data: otherPaint ? [{ poster_path: 'v2_toyota_yaris_2019_red/car-1.png' }] : [], error: null }),
  }
  const db = {
    storage: {
      from: () => ({
        download: () => Promise.resolve({ data: new Blob(['red car']), error: null }),
        upload: (path: string, body: Uint8Array) => {
          uploads.push({ path, body: new TextDecoder().decode(body) })
          return Promise.resolve({ error: null })
        },
      }),
    },
    from: () => ({
      select: () => select,
      update: (values: Record<string, unknown>) => {
        const entry = { values, filters: {} as Record<string, unknown> }
        updates.push(entry)
        const builder = {
          eq: (column: string, value: unknown) => {
            entry.filters[column] = value
            return builder
          },
          then: (resolve: (v: { error: null }) => unknown) => Promise.resolve({ error: null }).then(resolve),
        }
        return builder
      },
    }),
  }
  return { db: db as unknown as SupabaseClient, uploads, updates }
}

async function withTools(fake: Partial<typeof tools>, run: () => Promise<void>) {
  const real = { ...tools }
  Object.assign(tools, { frameCar: (b: Uint8Array) => b }, fake)
  try {
    await run()
  } finally {
    Object.assign(tools, real)
  }
}

Deno.test('a drawn car is stored and the render becomes ready, only for the worker that claimed it', async () => {
  const { db, uploads, updates } = fakeDb(false)
  await withTools({ drawCar: () => Promise.resolve(bytes('car')), inspectCar: () => Promise.resolve(GOOD) }, () => renderCar(db, CLAIM, CAR))
  deepStrictEqual(uploads, [{ path: 'v2_toyota_yaris_2019_white/car-2.png', body: 'car' }])
  deepStrictEqual(updates, [{
    values: { status: 'ready', poster_path: 'v2_toyota_yaris_2019_white/car-2.png', error: null },
    filters: { id: 'render-1', status: 'pending', attempts: 2 },
  }])
})

Deno.test('another paint of a model that exists is repainted, not drawn again', async () => {
  const { db, uploads } = fakeDb(true)
  await withTools({
    repaintCar: (image, color) => Promise.resolve(bytes(`${new TextDecoder().decode(image)} now ${color}`)),
    drawCar: () => Promise.reject(new Error('should not draw')),
  }, () => renderCar(db, CLAIM, CAR))
  equal(uploads[0].body, 'red car now white')
})

Deno.test('a drawing with the wrong body is drawn once more', async () => {
  const { db, uploads } = fakeDb(false)
  let draws = 0
  await withTools({
    drawCar: () => Promise.resolve(bytes(`car ${++draws}`)),
    inspectCar: () => Promise.resolve(draws === 1 ? { ...GOOD, body_type: 'sedan' } : GOOD),
  }, () => renderCar(db, CLAIM, CAR))
  equal(uploads[0].body, 'car 2')
})

Deno.test('two wrong drawings fail the render with the reason, and nothing is stored', async () => {
  const { db, uploads, updates } = fakeDb(false)
  await withTools({
    drawCar: () => Promise.resolve(bytes('car')),
    inspectCar: () => Promise.resolve({ ...GOOD, body_type: 'sedan' }),
  }, () => renderCar(db, CLAIM, CAR))
  equal(uploads.length, 0)
  equal(updates[0].values.status, 'failed')
  match(String(updates[0].values.error), /drawn as a sedan/)
})

Deno.test('a render is drawn again after a failure or a lost worker, three times at most', () => {
  const now = Date.parse('2026-12-17T12:00:00Z')
  const at = (ms: number) => new Date(now - ms).toISOString()
  equal(nextStep({ status: 'ready', attempts: 1, updated_at: at(LOST_AFTER_MS * 2) }, now), 'wait')
  equal(nextStep({ status: 'pending', attempts: 1, updated_at: at(20_000) }, now), 'wait')
  equal(nextStep({ status: 'pending', attempts: 1, updated_at: at(LOST_AFTER_MS + 1) }, now), 'draw')
  equal(nextStep({ status: 'failed', attempts: 2, updated_at: at(0) }, now), 'draw')
  equal(nextStep({ status: 'failed', attempts: 3, updated_at: at(0) }, now), 'wait')
  equal(nextStep({ status: 'pending', attempts: 3, updated_at: at(LOST_AFTER_MS + 1) }, now), 'give-up')
})
