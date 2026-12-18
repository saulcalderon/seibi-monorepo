// Makes one car image and stores it. vehicle-render claims the row first, so
// only one worker draws it; every write here checks that claim, so a worker
// that was given up on can't overwrite the one that replaced it.

import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { type Car, drawCar, inspectCar, lookProblem, modelKey, RENDER_BUCKET, repaintCar } from './carImage.ts'
import { frameCar } from './cutout.ts'

/** Drawings tried in one run before the render fails. */
const DRAWS_PER_RUN = 2

export type Claim = { id: string; render_key: string; attempts: number }

/** The outside calls, replaceable in tests. */
export const tools = { drawCar, inspectCar, repaintCar, frameCar }

/** A finished image of the same model in another paint, if there is one. */
async function otherPaint(db: SupabaseClient, car: Car, key: string): Promise<Uint8Array | null> {
  const { data, error } = await db
    .from('model_renders')
    .select('poster_path')
    .like('render_key', `${modelKey(car.brand, car.model, car.year).replaceAll('_', '\\_')}\\_%`)
    .neq('render_key', key)
    .eq('status', 'ready')
    .order('created_at')
    .limit(1)
  if (error) throw error
  const path = data?.[0]?.poster_path as string | undefined
  if (!path) return null
  const file = await db.storage.from(RENDER_BUCKET).download(path)
  return file.data ? new Uint8Array(await file.data.arrayBuffer()) : null
}

async function makeImage(db: SupabaseClient, car: Car, key: string): Promise<Uint8Array> {
  const base = await otherPaint(db, car, key)
  if (base) {
    try {
      return tools.frameCar(await tools.repaintCar(base, car.color))
    } catch (error) {
      // Drawing it from scratch still works.
      console.error('car image: repaint failed', key, error)
    }
  }
  let problem = 'no image'
  for (let draw = 1; draw <= DRAWS_PER_RUN; draw++) {
    try {
      const image = tools.frameCar(await tools.drawCar(car))
      const found = lookProblem(await tools.inspectCar(image), car.bodyType)
      if (!found) return image
      problem = found
    } catch (error) {
      problem = error instanceof Error ? error.message : 'draw failed'
    }
    console.error('car image: drawing refused', key, draw, problem)
  }
  throw new Error(problem)
}

/** Draws, stores and marks the render `ready`, or marks it `failed`. Never throws. */
export async function renderCar(db: SupabaseClient, claim: Claim, car: Car): Promise<void> {
  const finish = (values: Record<string, unknown>) =>
    db
      .from('model_renders')
      .update(values)
      .eq('id', claim.id)
      .eq('status', 'pending')
      .eq('attempts', claim.attempts)
  try {
    const image = await makeImage(db, car, claim.render_key)
    const path = `${claim.render_key}/car-${claim.attempts}.png`
    const { error: uploadError } = await db.storage
      .from(RENDER_BUCKET)
      .upload(path, image, { contentType: 'image/png', upsert: true, cacheControl: '31536000' })
    if (uploadError) throw uploadError
    const { error } = await finish({ status: 'ready', poster_path: path, error: null })
    if (error) throw error
  } catch (error) {
    console.error('car image failed', claim.render_key, error)
    await finish({ status: 'failed', error: (error instanceof Error ? error.message : 'failed').slice(0, 500) })
  }
}
