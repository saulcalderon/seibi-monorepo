// The platform's geometry: a turntable seen from the front, its rim cut in
// one segment per Reminder with the most urgent one in front. Worklets, so
// the ring can turn on the UI thread.

/** The drawing's own box and the rim's ellipse inside it. Not layout. */
export const PLATFORM = { width: 390, height: 104, cx: 195, cy: 43, rx: 168, ry: 33 } as const;

/** Where segment `i` rests, in degrees from the front: 0, then one to each side. */
export function segmentOffset(i: number, count: number): number {
  'worklet';
  const step = 360 / Math.max(1, count);
  return i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2) * step;
}

/** Segment `i` of `count` as an SVG path, with the platform turned by `turn` degrees. */
export function segmentPath(i: number, count: number, turn: number): string {
  'worklet';
  const n = Math.max(1, count);
  const step = 360 / n;
  const gap = Math.min(7, step * 0.12);
  // 90° is the front: y grows downwards.
  const center = 90 + segmentOffset(i, n) + turn;
  const from = ((center - step / 2 + gap / 2) * Math.PI) / 180;
  const to = ((center + step / 2 - gap / 2) * Math.PI) / 180;
  const { cx, cy, rx, ry } = PLATFORM;
  const x = (a: number) => Math.round((cx + rx * Math.cos(a)) * 10) / 10;
  const y = (a: number) => Math.round((cy + ry * Math.sin(a)) * 10) / 10;
  return `M${x(from)} ${y(from)}A${rx} ${ry} 0 ${step - gap > 180 ? 1 : 0} 1 ${x(to)} ${y(to)}`;
}

/** The segment nearest to the front with the platform turned by `turn` degrees. */
export function frontSegment(count: number, turn: number): number {
  'worklet';
  let best = 0;
  let distance = 999;
  for (let i = 0; i < count; i += 1) {
    const at = segmentOffset(i, count) + turn;
    const d = Math.abs(((((at + 180) % 360) + 360) % 360) - 180);
    if (d < distance) {
      distance = d;
      best = i;
    }
  }
  return best;
}

/** The turn the platform settles on: a whole number of segments, carried a little by the flick. */
export function settleTurn(turn: number, velocity: number, count: number): number {
  'worklet';
  const step = 360 / Math.max(1, count);
  return Math.round((turn + velocity * 0.12) / step) * step;
}
