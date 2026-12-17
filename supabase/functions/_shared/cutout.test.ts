// Run: cd supabase/functions && deno test --allow-env

import { equal, ok, throws } from 'node:assert/strict'
import { decode, encode } from 'npm:fast-png@7.0.1'
import { FRAME_ASPECT, frameCar, frameFor } from './cutout.ts'

/** A transparent image with one solid box standing in for the car. */
function picture(width: number, height: number, car: { left: number; top: number; width: number; height: number }, stray = 0) {
  const data = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const inside = x >= car.left && x < car.left + car.width && y >= car.top && y < car.top + car.height
      data.set(inside ? [200, 10, 10, 255] : [255, 255, 255, stray], (y * width + x) * 4)
    }
  }
  return encode({ width, height, data, channels: 4, depth: 8 })
}

function solidBox(png: Uint8Array) {
  const { width, height, data } = decode(png)
  let left = width, right = -1, top = height, bottom = -1, faint = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * 4 + 3]
      if (alpha > 0 && alpha < 128) faint++
      if (alpha < 128) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  return { width, height, faint, carWidth: right - left + 1, carHeight: bottom - top + 1, left, bottomGap: height - 1 - bottom }
}

Deno.test('cars drawn at different sizes and places end at the same scale and ground line', () => {
  const boxes = [
    { left: 20, top: 60, width: 260, height: 100 },
    { left: 70, top: 10, width: 180, height: 70 },
  ].map((car) => solidBox(frameCar(picture(300, 170, car))))
  for (const box of boxes) {
    equal(box.width / box.height, FRAME_ASPECT)
    ok(Math.abs(box.carWidth / box.width - 0.92) < 0.01, `car share ${box.carWidth / box.width}`)
    ok(Math.abs(box.bottomGap / box.height - 0.04) < 0.01, `ground gap ${box.bottomGap / box.height}`)
  }
})

Deno.test('a tall car is fitted by its height, so it never touches the top', () => {
  const frame = frameFor({ width: 100, height: 80 })
  ok(frame.top > 0)
  ok(80 / frame.height <= 0.901)
})

Deno.test('faint stray pixels around the car are cleared', () => {
  const box = solidBox(frameCar(picture(300, 170, { left: 20, top: 60, width: 260, height: 100 }, 20)))
  equal(box.faint, 0)
})

Deno.test('an image with a background, or with almost nothing in it, is refused', () => {
  throws(() => frameCar(picture(300, 170, { left: 0, top: 0, width: 300, height: 170 })), /not a cut-out car/)
  throws(() => frameCar(picture(300, 170, { left: 5, top: 5, width: 20, height: 20 })), /not a cut-out car/)
})
