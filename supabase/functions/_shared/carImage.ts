// The car's image (a Model render), made with OpenAI: one realistic cut-out
// per brand, model, year and paint, always at the same angle (SEI-87, SEI-91).
// Sunburst draws a model the first time; Flare repaints it in other colours.

import { ACCENT_ANGLE_WEBP, COROLLA_ANGLE_WEBP } from './angleImages.ts'
import { normalizeKey } from './keys.ts'
import { respond } from './openai.ts'

export const RENDER_BUCKET = 'vehicle-renders'
export const DRAW_MODEL = Deno.env.get('OPENAI_IMAGE_MODEL') ?? 'gpt-image-2.6-sunburst'
export const REPAINT_MODEL = Deno.env.get('OPENAI_REPAINT_MODEL') ?? 'gpt-image-2.6-flare'

const SIZE = '1536x784'
const IMAGE_TIMEOUT_MS = 100_000
/** Marks the images of this pipeline; the fal posters before it have no prefix. */
const KEY_PREFIX = 'v2'

/** Paint codes the app offers; stored on vehicles.color. */
export const PAINT_WORDS: Record<string, string> = {
  white: 'solid white',
  black: 'solid black',
  silver: 'metallic silver',
  gray: 'metallic dark gray',
  red: 'metallic red',
  blue: 'metallic blue',
  green: 'dark green metallic',
  yellow: 'solid yellow',
  orange: 'metallic orange',
  brown: 'metallic brown',
  beige: 'metallic beige',
  gold: 'metallic gold',
  burgundy: 'metallic burgundy',
}

const BODY_WORDS: Record<string, string> = {
  sedan: 'four-door sedan',
  hatchback: 'five-door hatchback',
  suv: 'five-door SUV',
  pickup: 'pickup truck with an open cargo bed',
  van: 'van',
  minivan: 'minivan',
  coupe: 'two-door coupe',
  wagon: 'station wagon',
}

export type Car = { brand: string; model: string; year: number; color: string; bodyType: string | null }

export function paintCode(color: string | null): string {
  const code = (color ?? '').toLowerCase()
  return code in PAINT_WORDS ? code : 'silver'
}

/** Every paint of one model starts with this. */
export function modelKey(brand: string, model: string, year: number): string {
  return [KEY_PREFIX, normalizeKey(brand), normalizeKey(model), year].join('_')
}

export function renderKey(brand: string, model: string, year: number, color: string): string {
  return `${modelKey(brand, model, year)}_${color}`
}

function carName(car: Car) {
  const body = car.bodyType ? ` ${BODY_WORDS[car.bodyType] ?? ''}` : ''
  return `${car.year} ${car.brand} ${car.model}${body}`.trimEnd()
}

/** The angle image must show another car, or the model copies it. */
export function angleImage(car: Pick<Car, 'model'>): string {
  return normalizeKey(car.model).includes('accent') ? COROLLA_ANGLE_WEBP : ACCENT_ANGLE_WEBP
}

export function drawPrompt(car: Car, guided: boolean): string {
  const angle =
    'use it only for the camera angle, lens, height, scale in the frame and soft studio lighting. Do not copy its body, grille, lights, wheels or color.'
  return [
    `Studio product photograph of a ${carName(car)} (Latin America market) in ${PAINT_WORDS[car.color] ?? PAINT_WORDS.silver} paint. ` +
    `${guided ? 'Image 1' : 'The reference image'} shows a DIFFERENT car: ${angle}`,
    guided
      ? 'Image 2 is a real photo that shows the correct front for this model and year: copy the shape of its headlights, grille, hood, bumper and emblem exactly. Ignore its color, dirt, damage, license plate, stickers, accessories, people, background and camera angle.'
      : 'Show the exact factory model and year: correct body shape, proportions, number of doors, grille, headlights, bumper and standard wheels.',
    'Front three-quarter view with the front of the car pointing to the right of the frame, camera slightly above bumper height, whole car visible and centered, filling about 94% of the width, all wheels level and pointing straight.',
    "Dark tinted windows, nobody inside. Blank dark license plate with no text. Only the car maker's own badge, no other text or watermark.",
    'Isolated on a fully transparent background: no floor, no shadow, no reflection, no scenery.',
  ].join('\n')
}

export function repaintPrompt(color: string): string {
  return `Change only the paint of this car to ${PAINT_WORDS[color] ?? PAINT_WORDS.silver}. Keep everything else exactly the same: body, angle, size, position, lights, grille, wheels, windows, reflections and transparent background.`
}

type InputImage = { bytes: Uint8Array; type: 'image/png' | 'image/webp' | 'image/jpeg' }

async function editImage(model: string, prompt: string, images: InputImage[]): Promise<Uint8Array> {
  const key = Deno.env.get('OPENAI_API_KEY')
  if (!key) throw new Error('OPENAI_API_KEY is not set')
  const form = new FormData()
  for (
    const [name, value] of Object.entries({
      model,
      prompt,
      size: SIZE,
      quality: 'high',
      background: 'transparent',
      output_format: 'png',
    })
  ) form.append(name, value)
  images.forEach((image, i) =>
    form.append('image[]', new Blob([image.bytes as BlobPart], { type: image.type }), `${i}.${image.type.slice(6)}`)
  )
  const res = await fetch(`${Deno.env.get('OPENAI_BASE_URL') ?? 'https://api.openai.com/v1'}/images/edits`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}` },
    body: form,
    signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`openai image ${res.status}: ${(await res.text()).slice(0, 300)}`)
  const body = (await res.json()) as { data?: Array<{ b64_json?: string }> }
  const image = body.data?.[0]?.b64_json
  if (!image) throw new Error('openai image: no image in the answer')
  return fromBase64(image)
}

/** Draws a model for the first time. `guide` is a real photo of the right version. */
export function drawCar(car: Car, guide?: InputImage): Promise<Uint8Array> {
  const angle: InputImage = { bytes: fromBase64(angleImage(car)), type: 'image/webp' }
  return editImage(DRAW_MODEL, drawPrompt(car, Boolean(guide)), guide ? [angle, guide] : [angle])
}

/** Repaints an image this pipeline already made. */
export function repaintCar(image: Uint8Array, color: string): Promise<Uint8Array> {
  return editImage(REPAINT_MODEL, repaintPrompt(color), [{ bytes: image, type: 'image/png' }])
}

export type Look = {
  body_type: string
  one_complete_car: boolean
  front_points_right: boolean
  extra_text: boolean
}

/** Why a drawn image can't be used, or null when it can. */
export function lookProblem(look: Look, bodyType: string | null): string | null {
  if (!look.one_complete_car) return 'not one complete car'
  if (!look.front_points_right) return 'the front does not point right'
  if (look.extra_text) return 'it has text on it'
  // An SUV and a wagon, or a hatchback, are often told apart only by name.
  const near = [['suv', 'wagon', 'hatchback'], ['van', 'minivan']]
  if (bodyType && look.body_type !== bodyType && !near.some((n) => n.includes(bodyType) && n.includes(look.body_type))) {
    return `drawn as a ${look.body_type}, expected a ${bodyType}`
  }
  return null
}

/** Looks at a drawn image the way a person would, before anyone sees it. */
export async function inspectCar(image: Uint8Array): Promise<Look> {
  const { data } = await respond<Look>({
    instructions:
      'You check product images of cars. Answer only from what the image shows. extra_text is true only for words, letters or watermarks that are not the maker emblem or a model badge.',
    input: [{
      role: 'user',
      content: [
        { type: 'input_text', text: 'Describe this car image.' },
        { type: 'input_image', image_url: `data:image/png;base64,${toBase64(image)}`, detail: 'low' },
      ],
    }],
    schemaName: 'car_image',
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['body_type', 'one_complete_car', 'front_points_right', 'extra_text'],
      properties: {
        body_type: { type: 'string', enum: Object.keys(BODY_WORDS) },
        one_complete_car: { type: 'boolean' },
        front_points_right: { type: 'boolean' },
        extra_text: { type: 'boolean' },
      },
    },
    webSearch: false,
    timeoutMs: 30_000,
  })
  return data
}

function fromBase64(text: string): Uint8Array {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0))
}

function toBase64(bytes: Uint8Array): string {
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(text)
}
