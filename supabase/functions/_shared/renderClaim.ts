// Decides who draws a render. A claim is one conditional write, so two people
// adding the same car at once never pay for two drawings.

import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import type { Car } from './carImage.ts'
import type { Claim } from './carRender.ts'

export const MAX_RENDER_ATTEMPTS = 3
/** A pending render untouched for this long lost its worker (an Edge Function lives at most 400 s). */
export const LOST_AFTER_MS = 7 * 60_000

type Row = { id: string; status: string; attempts: number; updated_at: string }

/** What to do with a render that already exists. */
export function nextStep(row: Pick<Row, 'status' | 'attempts' | 'updated_at'>, now: number): 'wait' | 'draw' | 'give-up' {
  const lost = row.status === 'pending' && now - Date.parse(row.updated_at) > LOST_AFTER_MS
  if (row.status !== 'failed' && !lost) return 'wait'
  if (row.attempts < MAX_RENDER_ATTEMPTS) return 'draw'
  return lost ? 'give-up' : 'wait'
}

export async function claimRender(
  db: SupabaseClient,
  key: string,
  car: Car,
  now = Date.now(),
): Promise<{ renderId: string; claim: Claim | null }> {
  const { data: created, error: insertError } = await db
    .from('model_renders')
    .upsert({
      render_key: key,
      brand: car.brand,
      model: car.model,
      year: car.year,
      color: car.color,
      body_type: car.bodyType,
      attempts: 1,
    }, { onConflict: 'render_key', ignoreDuplicates: true })
    .select('id')
  if (insertError) throw insertError
  if (created?.length) return { renderId: created[0].id, claim: { id: created[0].id, render_key: key, attempts: 1 } }

  const { data, error } = await db
    .from('model_renders')
    .select('id, status, attempts, updated_at')
    .eq('render_key', key)
    .single()
  if (error) throw error
  const row = data as Row
  const step = nextStep(row, now)
  if (step === 'wait') return { renderId: row.id, claim: null }

  const attempts = step === 'draw' ? row.attempts + 1 : row.attempts
  const { data: won, error: claimError } = await db
    .from('model_renders')
    .update(step === 'draw'
      ? { status: 'pending', attempts, error: null }
      : { status: 'failed', error: 'the worker was cut off' })
    .eq('id', row.id)
    .eq('status', row.status)
    .eq('attempts', row.attempts)
    .eq('updated_at', row.updated_at)
    .select('id')
  if (claimError) throw claimError
  return { renderId: row.id, claim: step === 'draw' && won?.length ? { id: row.id, render_key: key, attempts } : null }
}
