/**
 * The tokens both themes share: spacing, radius, the type scale and the font
 * families. Values from docs/DESIGN.md. Plain data with no imports, like
 * `palettes.ts`: scripts/check-tokens.mjs reads it with Node to name the
 * token for a raw value.
 */

/** The 4 pt grid (Tailwind's unit in the PWA): `space[n]` is `n × 4`. */
export const space = {
  0: 0,
  0.5: 2,
  1: 4,
  1.5: 6,
  2: 8,
  2.5: 10,
  3: 12,
  3.5: 14,
  4: 16,
  /** Tailwind's `px-4.5`: the medium Button's side padding. */
  4.5: 18,
  5: 20,
  6: 24,
  7: 28,
  8: 32,
  9: 36,
  10: 40,
  11: 44,
  12: 48,
  14: 56,
  16: 64,
} as const;

/** Corner radii, from the values the PWA uses. Pair with `borderCurve: 'continuous'`. */
export const radius = {
  xs: 4,
  sm: 6,
  md: 10,
  /** Small icon tiles. */
  lg: 14,
  /** Icon tiles, date tiles. */
  xl: 16,
  /** Fields and keypad keys. */
  '2xl': 20,
  /** Options and quick actions. */
  '3xl': 22,
  /** Cards. */
  card: 26,
  /** Sheets. */
  sheet: 34,
  pill: 999,
} as const;

/**
 * Font family names as `useFonts` registers them in `src/app/_layout.tsx`:
 * IBM Plex Sans, one file per weight, so pick the weight with the family,
 * never with `fontWeight`. `display` is for headings; numbers use the same
 * family with tabular figures.
 */
export const fonts = {
  display: 'IBMPlexSans_600SemiBold',
  sans: {
    400: 'IBMPlexSans_400Regular',
    500: 'IBMPlexSans_500Medium',
    600: 'IBMPlexSans_600SemiBold',
  },
} as const;

function step(fontSize: number, lineHeight: number, tracking = 0) {
  return { fontSize, lineHeight, letterSpacing: Math.round(fontSize * tracking * 100) / 100 };
}

/**
 * The type scale, from the Claro screens. The larger the step, the tighter
 * it tracks. Text grows with the system text size, so never give text a
 * fixed height.
 */
export const typeScale = {
  caption: step(12, 16),
  footnote: step(13, 18),
  subhead: step(14, 19),
  body: step(16, 23),
  /** Buttons, field values and row titles (600). */
  headline: step(17, 22, -0.005),
  title3: step(20, 25, -0.02),
  /** Section and sheet titles. */
  title2: step(22, 27, -0.02),
  title1: step(26, 31, -0.025),
  /** A screen's title and Inicio's sentence. */
  largeTitle: step(32, 36, -0.03),
  display: step(40, 42, -0.04),
  /** The odometer on Inicio. */
  odometer: step(46, 50, -0.045),
  /** The one number a sheet or a first-run step is about. */
  figure: step(60, 66, -0.05),
} as const;

export type TypeStep = keyof typeof typeScale;

/**
 * Fixed sizes (pt) of the UI kit's controls and art, from the PWA's
 * components (docs/DESIGN.md → Components). Heights are `minHeight`, never
 * `height`: a control grows with its text.
 */
export const size = {
  /** The minimum touch target. Anything smaller gets `hitSlop` up to it. */
  target: 44,
  /** Button heights. They are pills, so the radius is half of it. */
  control: { sm: 36, md: 44, lg: 56 },
  /** Text, number and select fields. */
  field: 60,
  chip: 46,
  /** Status badges: `h-7`. */
  badge: 28,
  /** A segment inside its 4 pt track: 48 pt tall together. */
  segment: 40,
  /** A tappable list row. */
  row: 64,
  /** Icon tiles: in a settings row, in a list row, and over an empty state. */
  tile: { sm: 34, md: 46, lg: 60 },
  /** Icon sides: `quick` in chips and small tiles, `nav` in the tab bar. */
  icon: { xs: 14, sm: 16, quick: 18, md: 20, nav: 22, lg: 24, xl: 28 },
  /** A Reminder's ring: in a list row, and on Avisos' urgent card. `stroke` is its line. */
  ring: { md: 52, lg: 66, stroke: 4.5 },
  /** A progress bar's track. */
  track: 8,
  /** The track a price range sits on. */
  priceTrack: 12,
  /** The Asistente's suggestions: the first, with the car in it, and the two under it. */
  offer: { large: 186, small: 154 },
  /** A card in the [+] sheet's grid, under the first action (`min-h-28`). */
  quickAction: 112,
  /** The car's year on its ruler: the room a year takes, the ruler's height and the mark over it. */
  ruler: { year: 60, height: 46, needle: 4 },
  /** «¿Cuánto manejas por semana?»: the bars, from the least to the most. */
  weeklyBars: { low: 104, medium: 158, high: 216, top: 284 },
  /** The first run's bar of steps: each step's line. */
  stepBar: 5,
  /** A status dot beside a label: `size-1.5` (a pending task on a Service's task chip). */
  dot: 6,
  /** The longest comfortable line for centred body text: `max-w-[18rem]`. */
  readable: 288,
  /** The isotype's height. Its width follows its 658 × 444 proportions. */
  logo: { sm: 24, md: 44, lg: 72 },
  /** A body-type silhouette's width; its height follows its 240 × 96 proportions. */
  silhouette: { sm: 136, lg: 240 },
  /** A Vehicle's picture on its Mi flota card: `h-16 w-24`. */
  thumb: { width: 96, height: 64 },
  /** A paint swatch in the Vehicle form: `size-10`, with `hitSlop` up to `target`. */
  swatch: 40,
  /** A still hero image's height: the Vehicle on the sign-in screen (`h-48`). */
  hero: 192,
  /** How far down the light at the top of a screen reaches. */
  sky: 620,
  /** The header's avatar, which opens Perfil: `size-9`, with `hitSlop` up to `target`. */
  avatar: 44,
  /** The picture or initials on Perfil's card: `size-16`. */
  profileAvatar: 92,
  /** The floating tab bar and the [+] beside it. */
  tabBar: 62,
  /** The red dot on Avisos' tab. */
  alertDot: 10,
  /** Borders: the PWA's `ring-1` around fields and cards, `ring-2` on focus. */
  border: { thin: 1, focus: 2 },
  /**
   * The font size of the space Text hangs after its words on Android, so a
   * line is never cut (docs/DESIGN.md → Text that fits). Archivo's space is
   * 0.2 em, so 1.2 pt: wider than the pixel lost to rounding, too thin to see.
   */
  hangingSpace: 6,
  /**
   * Inicio's stage (Garage v3, `h-[316px]`): the card the Vehicles page
   * through, and the floor under its text where the Vehicle stands. Both are
   * minimums, so the stage grows when the text above the Vehicle does.
   */
  stage: { height: 316, floor: 220 },
  /** The pager's dots: 6 pt round, the active one 18 pt wide (`h-1.5 w-1.5`, `w-[18px]`). */
  pagerDot: { side: 6, active: 18 },
  /** A status card's interval bar on Inicio (`h-1`). */
  bar: 4,
  /** The first run's confirmation check (`size-16`). */
  firstRunCheck: 64,
  /** An Estimate's three confidence bars, each `h-3 w-1.5`. */
  confidenceBar: { width: 6, height: 12 },
  /** The question and the waiting line on Estimados, and the chat's bubbles, take at most this share of the row (`max-w-[85%]`). */
  bubble: '85%',
  /** The chat's question field grows with its text up to this height, then scrolls (`max-h-32`). */
  composerMax: 128,
} as const;

/** Opacities for states. Colours never change opacity for any other reason. */
export const opacity = {
  disabled: 0.5,
  /** Danger and inverse buttons, which have no pressed colour of their own. */
  pressed: 0.85,
  /** The low point of a skeleton's pulse. */
  skeleton: 0.55,
  /** The low point of the chat's typing dots (`opacity: [0.3, 1, 0.3]`). */
  typing: 0.3,
} as const;

/**
 * Motion, for Reanimated (docs/DESIGN.md → Motion). With Reduce Motion on,
 * none of it runs: components check `useReducedMotion()` first.
 */
export const motion = {
  /** Press feedback on buttons and chips: lands on press-in. */
  press: { duration: 120, scale: 0.97 },
  /** A car driving onto its platform, and its own image fading in over the stand-in. */
  car: { enter: 700, fade: 350 },
  /** A screen's main block rising into place. */
  section: 420,
  /** A tab opening or closing around its name. */
  tab: 260,
  /** The platform settling on a segment after a drag, and the car's lean springing back. */
  platform: { settle: 520, lean: { damping: 14, stiffness: 180 } },
  /** A Reminder's ring filling when it first shows. */
  ring: { fill: 900 },
  /** The skeleton's pulse, one way (it then reverses). */
  skeleton: { duration: 900 },
  /** A progress bar filling to its value on mount (the PWA's 0.7 s). */
  progress: { duration: 700 },
  /** The first run: the pause after choosing an answer before the next question, and the confirmation's entrance. */
  firstRun: { chosen: 180, confirmFade: 350, checkDelay: 120 },
  /** An Estimate's result rising into place (the PWA's 0.35 s). */
  estimate: { duration: 350 },
  /** The chat's three typing dots: each pulses once a second (half of it each way), the next 150 ms later (the PWA's). */
  typing: { duration: 500, stagger: 150 },
  /** Cubic-bézier control points: `cubicBezier(...motion.curve.out)`. */
  curve: {
    /** A long, soft landing: cars, rings and numbers. */
    glide: [0.16, 1, 0.3, 1],
    /** Strong ease-out, for press feedback. */
    out: [0.23, 1, 0.32, 1],
    /** The PWA's `--ease-smooth`: screen transitions and the progress fill. */
    smooth: [0.33, 1, 0.68, 1],
    /** The PWA's `--ease-spring`: small overshoots. */
    spring: [0.34, 1.4, 0.64, 1],
    /** Garage paint and accent crossfade. */
    paint: [0.2, 0.7, 0.2, 1],
  },
} as const;

/**
 * The system text scale from which rows stack instead of squeezing side by
 * side: iOS's accessibility sizes start near 1.35×, Android's largest
 * settings reach 2×.
 */
export const largeTextScale = 1.35;

/**
 * How far an icon grows with the system text size. Icons beside text grow
 * with it (as SF Symbols do in Apple's apps) up to twice their size; icons
 * in a fixed box (tiles, icon buttons) keep their size.
 */
export const maxIconScale = 2;
