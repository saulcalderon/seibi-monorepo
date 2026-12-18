// Run: cd supabase/functions && deno test --allow-env

import { equal, match, notEqual, ok } from 'node:assert/strict'
import { angleImage, type Car, drawCar, drawPrompt, lookProblem, modelKey, paintCode, renderKey, repaintCar } from './carImage.ts'

const CAR: Car = { brand: 'Toyota', model: 'Corolla', year: 2020, color: 'red', bodyType: 'sedan' }

/** Answers every request with one tiny image and records what was sent. */
async function withOpenAI(run: () => Promise<unknown>) {
  const before = Deno.env.get('OPENAI_API_KEY')
  const real = globalThis.fetch
  const sent: Array<{ url: string; form: FormData }> = []
  Deno.env.set('OPENAI_API_KEY', 'test-key')
  globalThis.fetch = ((url: string, init: RequestInit) => {
    sent.push({ url: String(url), form: init.body as FormData })
    return Promise.resolve(Response.json({ data: [{ b64_json: btoa('png') }] }))
  }) as typeof fetch
  try {
    await run()
  } finally {
    globalThis.fetch = real
    if (before === undefined) Deno.env.delete('OPENAI_API_KEY')
    else Deno.env.set('OPENAI_API_KEY', before)
  }
  return sent
}

Deno.test('every paint of a model shares its key, and no key matches an old fal poster', () => {
  const key = renderKey('Toyota', 'Corolla Cross', 2020, 'red')
  equal(key, 'v2_toyota_corolla-cross_2020_red')
  ok(key.startsWith(`${modelKey('Toyota', 'Corolla Cross', 2020)}_`))
  equal(paintCode('unknown'), 'silver')
})

Deno.test('a drawing is one transparent Sunburst edit that names the car, its body and paint', async () => {
  const [call, ...rest] = await withOpenAI(() => drawCar(CAR))
  equal(rest.length, 0)
  match(call.url, /\/images\/edits$/)
  equal(call.form.get('model'), 'gpt-image-2.6-sunburst')
  equal(call.form.get('background'), 'transparent')
  equal(call.form.getAll('image[]').length, 1)
  match(String(call.form.get('prompt')), /2020 Toyota Corolla four-door sedan .* metallic red paint/)
})

Deno.test('a guide photo goes second, and the prompt says to copy only the front from it', async () => {
  const guide = { bytes: new Uint8Array([1]), type: 'image/jpeg' as const }
  const [call] = await withOpenAI(() => drawCar(CAR, guide))
  equal(call.form.getAll('image[]').length, 2)
  match(drawPrompt(CAR, true), /Image 2 is a real photo/)
  ok(!drawPrompt(CAR, false).includes('Image 2'))
})

Deno.test('another paint is a Flare edit of the image that exists', async () => {
  const [call] = await withOpenAI(() => repaintCar(new Uint8Array([1]), 'blue'))
  equal(call.form.get('model'), 'gpt-image-2.6-flare')
  match(String(call.form.get('prompt')), /only the paint of this car to metallic blue/)
})

Deno.test('the angle image never shows the car being drawn', () => {
  notEqual(angleImage({ model: 'Accent' }), angleImage({ model: 'Yaris' }))
})

Deno.test('a drawing with the wrong body, a cropped car or text is refused', () => {
  const good = { body_type: 'sedan', one_complete_car: true, front_points_right: true, extra_text: false }
  equal(lookProblem(good, 'sedan'), null)
  equal(lookProblem(good, null), null)
  match(lookProblem(good, 'hatchback')!, /drawn as a sedan/)
  match(lookProblem({ ...good, one_complete_car: false }, 'sedan')!, /complete/)
  match(lookProblem({ ...good, front_points_right: false }, 'sedan')!, /right/)
  match(lookProblem({ ...good, extra_text: true }, 'sedan')!, /text/)
  equal(lookProblem({ ...good, body_type: 'wagon' }, 'suv'), null)
})
