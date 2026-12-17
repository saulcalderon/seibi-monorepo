// Cleans a generated car image so every car sits the same way in the app:
// faint stray pixels cleared, and the car framed at one scale on one ground
// line. The frame changes size instead of the car, so nothing is resampled.

import { decode, encode } from 'npm:fast-png@7.0.1'

/** Width ÷ height of every car image. The app lays the car out with the same number. */
export const FRAME_ASPECT = 2
/** The car's share of the frame: as wide as this, or as tall, whichever comes first. */
const CAR_WIDTH = 0.92
const CAR_HEIGHT = 0.9
/** Empty space under the wheels, as a share of the frame's height. */
const GROUND_GAP = 0.04

/** Alpha below this is a stray pixel, not the car. */
const STRAY_ALPHA = 38
/** Alpha from here up counts as the car when measuring it. */
const SOLID_ALPHA = 128
/** A cut-out car covers about half the image; far outside this is something else. */
const MIN_COVER = 0.15
const MAX_COVER = 0.85

export type Box = { left: number; top: number; width: number; height: number }

type Rgba = { width: number; height: number; data: Uint8Array }

/** Clears stray pixels in place and measures the car. Throws when it isn't a cut-out car. */
export function cleanAndMeasure(image: Rgba): Box {
  const { width, height, data } = image
  let left = width, right = -1, top = height, bottom = -1, solid = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4 + 3
      const alpha = data[i]
      if (alpha < STRAY_ALPHA) {
        data[i] = data[i - 1] = data[i - 2] = data[i - 3] = 0
        continue
      }
      data[i] = Math.round(((alpha - STRAY_ALPHA) * 255) / (255 - STRAY_ALPHA))
      if (alpha < SOLID_ALPHA) continue
      solid++
      if (x < left) left = x
      if (x > right) right = x
      if (y < top) top = y
      if (y > bottom) bottom = y
    }
  }
  const cover = solid / (width * height)
  if (cover < MIN_COVER || cover > MAX_COVER) {
    throw new Error(`not a cut-out car: ${Math.round(cover * 100)}% of the image is solid`)
  }
  return { left, top, width: right - left + 1, height: bottom - top + 1 }
}

/** The frame that shows a car of this size at the shared scale, and where the car goes in it. */
export function frameFor(car: { width: number; height: number }) {
  const width = Math.ceil(Math.max(car.width / CAR_WIDTH, (car.height / CAR_HEIGHT) * FRAME_ASPECT) / 2) * 2
  const height = width / FRAME_ASPECT
  return {
    width,
    height,
    left: Math.round((width - car.width) / 2),
    top: Math.round(height * (1 - GROUND_GAP)) - car.height,
  }
}

/** Takes OpenAI's transparent PNG and returns the PNG the app shows. */
export function frameCar(png: Uint8Array): Uint8Array {
  const source = decode(png)
  if (source.channels !== 4 || source.depth !== 8) {
    throw new Error(`expected an 8-bit image with transparency, got ${source.channels} channels`)
  }
  const image = { width: source.width, height: source.height, data: source.data as Uint8Array }
  const car = cleanAndMeasure(image)
  const frame = frameFor(car)
  const data = new Uint8Array(frame.width * frame.height * 4)
  for (let y = 0; y < car.height; y++) {
    const from = ((car.top + y) * image.width + car.left) * 4
    data.set(image.data.subarray(from, from + car.width * 4), ((frame.top + y) * frame.width + frame.left) * 4)
  }
  return encode({ width: frame.width, height: frame.height, data, channels: 4, depth: 8 })
}
