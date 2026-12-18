// The scene behind a car as React Native can draw it: `backgroundImage`
// gradients from the theme's `scene` colours and the Vehicle's paint. Raw
// colours live here, in the theme, so screens only call these functions.
import { paints, skies, type PaintSwatch, type Scene } from './palettes';

type Rgb = readonly [number, number, number];

/** A paint code Seibi knows; silver when the Vehicle has none or another one. */
export function paintCode(code: string | null | undefined): PaintSwatch {
  return code && code in paints ? (code as PaintSwatch) : 'silver';
}

/** The paint's swatch. */
export function paintHex(code: string | null | undefined): string {
  return paints[paintCode(code)];
}

function rgba([r, g, b]: Rgb, alpha: number) {
  return `rgba(${r}, ${g}, ${b}, ${Math.round(alpha * 1000) / 1000})`;
}

/**
 * The sky at the top of a screen: a cool light from the left and a warm one
 * from the right, tinted by the paint. `strength` is how present it is
 * (1 on Inicio, less on lists). It fades to fully clear, so the screen's own
 * ground shows through.
 */
export function sky(scene: Scene, paint: string | null | undefined, strength = 1) {
  const [cool, warm] = skies[paintCode(paint)];
  const k = scene.sky * strength;
  return [
    `radial-gradient(86% 58% at 12% 0%, ${rgba(cool, 0.95 * k)} 0%, ${rgba(cool, 0)} 100%)`,
    `radial-gradient(70% 46% at 104% 30%, ${rgba(warm, 0.85 * k)} 0%, ${rgba(warm, 0)} 100%)`,
  ].join(', ');
}

/** The studio light behind the car. */
export function halo(scene: Scene) {
  const [r, g, b, a] = scene.halo;
  return `radial-gradient(50% 50% at 50% 50%, ${rgba([r, g, b], a)} 0%, ${rgba([r, g, b], a * 0.72)} 46%, ${rgba([r, g, b], 0)} 100%)`;
}

/** The dark line where the tyres meet the platform. */
export function contact(scene: Scene) {
  const [r, g, b, a] = scene.contact;
  return `radial-gradient(50% 50% at 50% 50%, ${rgba([r, g, b], a)} 0%, ${rgba([r, g, b], a * 0.5)} 55%, ${rgba([r, g, b], 0)} 100%)`;
}

/** A colour that fades in from clear, top to bottom: content slides under the tab bar. */
export function fadeUp(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const c: Rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return `linear-gradient(180deg, ${rgba(c, 0)} 0%, ${rgba(c, 0.94)} 62%, ${rgba(c, 1)} 100%)`;
}

/** A card that turns into a status's soft fill towards an edge. */
export function wash(from: string, to: string, direction: 'down' | 'up' = 'down') {
  return `linear-gradient(${direction === 'down' ? 180 : 0}deg, ${from} 30%, ${to} 100%)`;
}
