// Starts or reuses the Model render for a Vehicle: one cut-out image per
// brand, model, year and paint, made with OpenAI (SEI-91). Answers at once
// and draws in the background, about 30 to 90 seconds. The app calls it again
// while a render is pending, which also restarts one whose worker was cut off.

import { type Car, paintCode, renderKey } from '../_shared/carImage.ts'
import { type Claim, renderCar } from '../_shared/carRender.ts'
import { handler, json, readJson } from '../_shared/http.ts'
import { claimRender } from '../_shared/renderClaim.ts'
import { adminClient, ownedVehicle, requireUser } from '../_shared/supabase.ts'

declare const EdgeRuntime: { waitUntil(work: Promise<unknown>): void } | undefined

Deno.serve(handler(async (req) => {
  await requireUser(req)
  const { vehicleId } = await readJson<{ vehicleId: string }>(req)
  const vehicle = await ownedVehicle(req, vehicleId)
  if (!Deno.env.get('OPENAI_API_KEY')) {
    // Not configured: the app keeps the body-type silhouette.
    return json(req, { renderId: null, status: 'unavailable' }, 200)
  }
  const db = adminClient()
  const car: Car = {
    brand: vehicle.brand.trim(),
    model: vehicle.model.trim(),
    year: vehicle.year,
    color: paintCode(vehicle.color),
    bodyType: vehicle.body_type,
  }
  const { renderId, claim } = await claimRender(db, renderKey(car.brand, car.model, car.year, car.color), car)

  if (vehicle.render_id !== renderId) {
    const { error } = await db.from('vehicles').update({ render_id: renderId }).eq('id', vehicle.id)
    if (error) throw error
  }

  if (claim) inBackground(renderCar(db, claim satisfies Claim, car))
  return json(req, { renderId }, 202)
}))

function inBackground(work: Promise<void>) {
  if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(work)
}
