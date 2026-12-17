/**
 * Every colour and shadow in Seibi, as plain data. Values come from
 * the «· Claro» screens in Paper (docs/DESIGN.md → Color), SEI-90).
 *
 * This file has no imports on purpose: the contrast check
 * (scripts/check-contrast.ts) reads it directly with Node, and fails on a
 * text pair below WCAG 2.2 AA. Components never import it; they read the same roles
 * from the Unistyles theme (`theme.colors.ink`), so no hex is written outside
 * `src/theme/`.
 *
 * Translucent colours use `rgba()`, the same values as the PWA's
 * `rgb(r g b / a%)`.
 */

export interface Palette {
  /** Brand accent for non-text: focus rings, active indicators, icons. */
  accent: string;
  /** The Android [+]'s fill (white glyph). */
  accentStrong: string;
  /** Accent-coloured text and links. */
  accentText: string;
  /** Brand-tinted backgrounds. */
  accentSoft: string;
  /** Screen background. */
  bg: string;
  /** Cards, sheets. */
  surface: string;
  /** Nested surfaces, hover rows. */
  surface2: string;
  /** Controls, tracks, skeletons. */
  surface3: string;
  /** Primary text. */
  ink: string;
  /** Secondary text. */
  muted: string;
  /** Tertiary text, chevrons. */
  subtle: string;
  /** Hairlines, card borders. */
  line: string;
  /** Inverse surfaces. */
  inverse: string;
  /** Text on `inverse`. */
  onInverse: string;
  /** Secondary text on `inverse` (`text-on-inverse/70`): the [+] sheet's first action. */
  onInverseMuted: string;
  /** A translucent circle on `inverse` (`bg-on-inverse/15`): the [+] sheet's first action's icon. */
  onInverseSoft: string;
  /** The glyph on `accentStrong`: the Android [+]. */
  onAccent: string;
  /** Reminder status «Al día»: dots, bars, icons. */
  ok: string;
  okSoft: string;
  /** «Al día» text, on surfaces and on `okSoft` badges. */
  okText: string;
  /** Reminder status «Por vencer»: rings, dots and bars, always beside its word. Icons take `soonText`. */
  soon: string;
  soonSoft: string;
  /** «Por vencer» text, on surfaces and on `soonSoft` badges. */
  soonText: string;
  /** Reminder status «Vencido»: dots, bars, icons. */
  overdue: string;
  overdueSoft: string;
  /** «Vencido» text, on surfaces, on `bg` and on `overdueSoft` badges. */
  overdueText: string;
  /** Reminder status unknown (no last Service known): rings and dots, always beside its word. */
  unknown: string;
  unknownSoft: string;
  /** Unknown-status text; the base colour already passes AA, so it is the same. */
  unknownText: string;
}

/** The two shadows. React Native's `boxShadow` (New Architecture) takes these strings. */
export interface Shadows {
  /** Cards and selected segments. */
  card: string;
  /** Floating controls and sheets. */
  float: string;
}

/**
 * Colours of the vector art (the isotype, the body-type silhouettes), which
 * keep the PWA's own values: they are drawings, not UI roles, and none of
 * them carries text.
 */
export interface Art {
  /** The isotype's S and its four accent ticks (`--seibi-mark-accent`). */
  logoAccent: string;
  /** Its neutral ticks, which follow the theme (`--seibi-mark-tick`). */
  logoTick: string;
  /** The neutral ticks when the isotype sits on a light or a dark surface whatever the theme. */
  logoTickOnLight: string;
  logoTickOnDark: string;
  /** A silhouette's paint when the Vehicle has none (the PWA's `paintHex(null)`, silver). */
  carPaint: string;
  /** Its outline, windows, tyres, rims and hubs. */
  carOutline: string;
  carGlass: string;
  carTire: string;
  carRim: string;
  carHub: string;
  /** The ground shadow under it (`fill-ink/10`). */
  carGround: string;
  /** The sheen gradient: light at the top, dark at the bottom. */
  carSheenLight: string;
  carSheenDark: string;
  /** The wordmark's square dot over the «ı» (`bg-[#e0464f]` in the PWA's Lockup). */
  wordmarkDot: string;
  /**
   * Google's sign-in button, light style, as Google's branding guidelines
   * fix it: fill, 1 pt inside stroke, text, and the four colours of the «G».
   * Not Seibi's roles: they never change with the theme.
   */
  googleFill: string;
  googleStroke: string;
  googleText: string;
  googleBlue: string;
  googleGreen: string;
  googleYellow: string;
  googleRed: string;
  /**
   * The 13 paint presets a Vehicle can have (`vehicles.color`), as the PWA
   * draws them (`apps/app/src/lib/paint.ts`): the Vehicle form's swatches and
   * a silhouette's paint. They never carry text.
   */
  paint: Record<PaintSwatch, string>;
  /** A swatch's hairline, so white and beige show on a white surface (`ring-black/10`). */
  paintRing: string;
  /** The check on the chosen swatch: dark on the light paints, white on the rest. */
  paintCheckOnLight: string;
  paintCheckOnDark: string;
}

/** The paint codes (`src/lib/paint.ts` → `PAINT_CODES`), kept here too so this file has no imports. */
export type PaintSwatch =
  | 'white'
  | 'silver'
  | 'gray'
  | 'black'
  | 'red'
  | 'burgundy'
  | 'blue'
  | 'green'
  | 'yellow'
  | 'orange'
  | 'brown'
  | 'beige'
  | 'gold';

/**
 * Claro (SEI-90): the showroom. A near-white ground with a hint of violet,
 * white cards, black actions, and colour only for the four statuses and the
 * violet accent. Values from the approved screens in Paper («· Claro»).
 */
export const light: Palette = {
  accent: '#5b45e0',
  accentStrong: '#5b45e0',
  accentText: '#5b45e0',
  accentSoft: '#efedfb',
  bg: '#f6f5fa',
  surface: '#ffffff',
  surface2: '#f8f7fc',
  surface3: '#efedf6',
  ink: '#121417',
  muted: '#565b65',
  subtle: '#656a75',
  line: '#e6e3ee',
  inverse: '#121417',
  onInverse: '#ffffff',
  onInverseMuted: '#d4d0e2',
  onInverseSoft: 'rgba(255, 255, 255, 0.16)',
  onAccent: '#ffffff',
  ok: '#178a55',
  okSoft: '#e3f5ec',
  okText: '#11663e',
  soon: '#e08a00',
  soonSoft: '#fdf1dc',
  soonText: '#8a5200',
  overdue: '#d0342a',
  overdueSoft: '#fde8e6',
  overdueText: '#bc2c23',
  unknown: '#9a9ea8',
  unknownSoft: '#efedf6',
  unknownText: '#656a75',
};

/**
 * Night: the same roles on a near-black violet ground. Not art-directed yet
 * (dark mode is deprioritized, Saúl 2026-12-16): it only has to be legible,
 * so the app opens in Claro unless the person picks another theme.
 */
export const night: Palette = {
  accent: '#8f7dff',
  accentStrong: '#5b45e0',
  accentText: '#a99bff',
  accentSoft: 'rgba(143, 125, 255, 0.18)',
  bg: '#0f0e14',
  surface: '#1a1922',
  surface2: '#211f2b',
  surface3: '#2a2836',
  ink: '#f4f3f9',
  muted: '#b0adbd',
  subtle: '#9a97a8',
  line: 'rgba(244, 243, 249, 0.1)',
  inverse: '#f4f3f9',
  onInverse: '#121417',
  onInverseMuted: 'rgba(18, 20, 23, 0.72)',
  onInverseSoft: 'rgba(18, 20, 23, 0.12)',
  onAccent: '#ffffff',
  ok: '#3ccf8a',
  okSoft: 'rgba(60, 207, 138, 0.14)',
  okText: '#3ccf8a',
  soon: '#f2b544',
  soonSoft: 'rgba(242, 181, 68, 0.14)',
  soonText: '#f2b544',
  overdue: '#ff6b5e',
  overdueSoft: 'rgba(255, 107, 94, 0.15)',
  overdueText: '#ff7d72',
  unknown: '#a3a0b1',
  unknownSoft: 'rgba(163, 160, 177, 0.14)',
  unknownText: '#b0adbd',
};

export const palettes = { light, night } as const;

export type PaletteName = keyof typeof palettes;

export const shadows: Record<PaletteName, Shadows> = {
  light: {
    card: '0 8px 26px rgba(40, 30, 90, 0.07)',
    float: '0 10px 30px rgba(30, 20, 70, 0.15)',
  },
  night: {
    card: 'inset 0 1px 0 rgba(255, 255, 255, 0.04), 0 10px 28px rgba(0, 0, 0, 0.35)',
    float: '0 16px 44px rgba(0, 0, 0, 0.55)',
  },
};

/** The art's colours that don't change with the theme (apps/app/src/components). */
const CAR = {
  carPaint: '#c3c7cd',
  carOutline: 'rgba(0, 0, 0, 0.18)',
  carGlass: '#1d2430',
  carTire: '#15161a',
  carRim: '#b9bec6',
  carHub: '#3a3d44',
  carSheenLight: '#ffffff',
  carSheenDark: '#000000',
};
const LOGO = { logoAccent: '#ec3a27', logoTickOnLight: '#1f1f1f', logoTickOnDark: '#ffffff', wordmarkDot: '#e0464f' };
/** developers.google.com/identity/branding-guidelines: the light button and the standard «G». */
const GOOGLE = {
  googleFill: '#ffffff',
  googleStroke: '#747775',
  googleText: '#1f1f1f',
  googleBlue: '#4285f4',
  googleGreen: '#34a853',
  googleYellow: '#fbbc05',
  googleRed: '#ea4335',
};

/** The PWA's `PAINTS` (apps/app/src/lib/paint.ts), the same in every theme. */
const PAINT = {
  paint: {
    white: '#f4f5f7',
    silver: '#c3c7cd',
    gray: '#6d7178',
    black: '#16171a',
    red: '#c8261d',
    burgundy: '#6b1a24',
    blue: '#1f4f9a',
    green: '#2f6b45',
    yellow: '#e9c030',
    orange: '#e8702a',
    brown: '#6b4a32',
    beige: '#d8c7a6',
    gold: '#b8964d',
  },
  paintRing: 'rgba(0, 0, 0, 0.1)',
  paintCheckOnLight: '#000000',
  paintCheckOnDark: '#ffffff',
} satisfies Pick<Art, 'paint' | 'paintRing' | 'paintCheckOnLight' | 'paintCheckOnDark'>;

export const art: Record<PaletteName, Art> = {
  light: { ...LOGO, ...CAR, ...GOOGLE, ...PAINT, logoTick: LOGO.logoTickOnLight, carGround: 'rgba(20, 21, 23, 0.1)' },
  night: { ...LOGO, ...CAR, ...GOOGLE, ...PAINT, logoTick: LOGO.logoTickOnDark, carGround: 'rgba(242, 244, 247, 0.1)' },
};

/**
 * The 13 paint presets stored on `vehicles.color` (English codes), with the
 * swatch the PWA draws (apps/app/src/lib/paint.ts). Labels live in es.json
 * under `paint.<code>`. Car art and paint presets stay as they are (SEI-51).
 */
export const paints = {
  white: '#f4f5f7',
  silver: '#c3c7cd',
  gray: '#6d7178',
  black: '#16171a',
  red: '#c8261d',
  burgundy: '#6b1a24',
  blue: '#1f4f9a',
  green: '#2f6b45',
  yellow: '#e9c030',
  orange: '#e8702a',
  brown: '#6b4a32',
  beige: '#d8c7a6',
  gold: '#b8964d',
} as const;

/**
 * The scene behind the car (Claro): the two lights of the sky, the studio
 * light behind the car, the platform and its segments. Drawing colours only:
 * none of them carries text, so the contrast check skips all but `control`.
 * `src/theme/scene.ts` builds the gradients from these.
 */
export interface Scene {
  /** A quiet control's pressed fill. Its fill is `surface3`. */
  controlPressed: string;
  /** Tracks of bars and rings. */
  track: string;
  /** An idle pager dot. */
  dot: string;
  /** How strong the sky's two lights are, 0 to 1. */
  sky: number;
  /** The studio light behind the car, as r, g, b and alpha. */
  halo: readonly [number, number, number, number];
  /** The platform's top, from its back edge to its front edge. */
  top: readonly [string, string];
  /** Its side, left to right at 0, 35, 62 and 100 %. */
  side: readonly [string, string, string, string];
  /** The line around the top. */
  rim: string;
  /** The shadow on the floor under it, as r, g, b and alpha. */
  floor: readonly [number, number, number, number];
  /** The car's contact shadow on the platform, as r, g, b and alpha. */
  contact: readonly [number, number, number, number];
  /** A segment with nothing to say: an unknown Reminder, and one switched off. */
  segUnknown: string;
  segOff: string;
}

export const scenes: Record<PaletteName, Scene> = {
  light: {
    controlPressed: '#e4e0ee',
    track: '#e4e0ee',
    dot: '#cfcadb',
    sky: 1,
    halo: [255, 255, 255, 1],
    top: ['#ffffff', '#ece8f5'],
    side: ['#cfc9e0', '#f3f0fa', '#e2ddee', '#c6bfda'],
    rim: '#ffffff',
    floor: [42, 31, 92, 0.2],
    contact: [24, 18, 54, 0.34],
    segUnknown: '#b9b4c9',
    segOff: '#d9d5e5',
  },
  night: {
    controlPressed: '#353244',
    track: '#353244',
    dot: '#4b475c',
    sky: 0.22,
    halo: [160, 150, 255, 0.16],
    top: ['#34313f', '#24222e'],
    side: ['#1b1923', '#3a3747', '#2d2a38', '#17151e'],
    rim: '#4b475c',
    floor: [0, 0, 0, 0.5],
    contact: [0, 0, 0, 0.5],
    segUnknown: '#6d687f',
    segOff: '#4b475c',
  },
};

/**
 * The sky's two lights for each paint, as r, g, b: the screen behind a car
 * takes a hint of it (Paper: white is blue and peach, red is rose and peach).
 */
export const skies: Record<PaintSwatch, readonly [readonly [number, number, number], readonly [number, number, number]]> = {
  white: [[178, 208, 255], [255, 210, 178]],
  silver: [[186, 204, 238], [230, 224, 222]],
  gray: [[176, 190, 216], [220, 214, 222]],
  black: [[172, 178, 212], [218, 202, 220]],
  red: [[255, 186, 182], [255, 216, 186]],
  burgundy: [[240, 188, 198], [250, 214, 200]],
  blue: [[140, 178, 255], [186, 210, 255]],
  green: [[176, 222, 196], [226, 232, 190]],
  yellow: [[255, 228, 160], [255, 214, 186]],
  orange: [[255, 206, 168], [255, 224, 180]],
  brown: [[232, 208, 190], [240, 222, 206]],
  beige: [[240, 226, 200], [232, 222, 226]],
  gold: [[244, 220, 170], [238, 216, 206]],
};
