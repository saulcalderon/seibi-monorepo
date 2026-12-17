// The { ios, android } symbol map and the SVG fallback for filled icons on
// Android are adapted from Paradero's src/components/icon.tsx (MIT License,
// Copyright (c) 2026 Croma and the Paradero contributors).
import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import type { ColorValue } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import Svg, { Path } from 'react-native-svg';

import type { size } from '@/theme/tokens';

/**
 * Every icon Seibi draws: an SF Symbol on iOS and a Material Symbol on
 * Android, one entry per meaning. It replaces the PWA's Lucide icons (the
 * Lucide name is in each comment). Material Symbols ships outline glyphs
 * only, so a filled icon gives Android an SVG path instead (`androidPath`,
 * from Google's Material Icons, Apache License 2.0).
 *
 * Not mapped, on purpose: `LoaderCircle` (a spinner: `ActivityIndicator`),
 * `Rotate3d` (the 3D viewer, removed in SEI-48), and `Signal` and `Wifi` (the
 * phone status bar drawn inside the Intro's animation, which the port drops).
 */
export const icons = {
  // Navigation and chrome
  home: { ios: 'house', android: 'home' }, // House, Home
  vehicle: { ios: 'car', android: 'directions_car' }, // CarFront
  reminders: { ios: 'bell', android: 'notifications' }, // Bell
  estimates: { ios: 'minus.forwardslash.plus', android: 'calculate' }, // Calculator
  assistant: { ios: 'bubble.left', android: 'chat_bubble' },
  newQuestion: { ios: 'square.and.pencil', android: 'edit_square' },
  share: { ios: 'square.and.arrow.up', android: 'share' },
  backspace: { ios: 'delete.left', android: 'backspace' },
  mail: { ios: 'envelope', android: 'mail' },
  appearance: { ios: 'sun.max', android: 'light_mode' },
  money: { ios: 'dollarsign.circle', android: 'monetization_on' },
  eye: { ios: 'eye', android: 'visibility' },
  tag: { ios: 'tag', android: 'sell' },
  lock: { ios: 'lock', android: 'lock' },
  add: { ios: 'plus', android: 'add' }, // Plus
  close: { ios: 'xmark', android: 'close' }, // X
  back: { ios: 'chevron.left', android: 'chevron_left' }, // ChevronLeft
  forward: { ios: 'chevron.right', android: 'chevron_right' }, // ChevronRight
  expand: { ios: 'chevron.down', android: 'expand_more' }, // ChevronDown
  next: { ios: 'arrow.right', android: 'arrow_forward' }, // ArrowRight
  send: { ios: 'arrow.up', android: 'arrow_upward' }, // ArrowUp
  more: { ios: 'ellipsis', android: 'more_horiz' }, // (menus)
  search: { ios: 'magnifyingglass', android: 'search' }, // Search
  noResults: { ios: 'text.magnifyingglass', android: 'search_off' }, // SearchX
  external: { ios: 'arrow.up.right.square', android: 'open_in_new' }, // ExternalLink
  // Actions
  check: { ios: 'checkmark', android: 'check' }, // Check
  edit: { ios: 'pencil', android: 'edit' }, // Pencil
  delete: { ios: 'trash', android: 'delete' }, // Trash2
  archive: { ios: 'archivebox', android: 'archive' }, // Archive
  restore: { ios: 'tray.and.arrow.up', android: 'unarchive' }, // ArchiveRestore
  refresh: { ios: 'arrow.clockwise', android: 'refresh' }, // RefreshCw
  undo: { ios: 'arrow.counterclockwise', android: 'undo' }, // RotateCcw
  attach: { ios: 'paperclip', android: 'attach_file' }, // Paperclip
  camera: { ios: 'camera', android: 'photo_camera' }, // Camera
  photo: { ios: 'photo.on.rectangle', android: 'photo_library' }, // Images: «Elegir de la galería»
  signOut: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout' }, // LogOut
  // Domain
  service: { ios: 'wrench.adjustable', android: 'build' }, // Wrench
  mileage: { ios: 'gauge.with.dots.needle.67percent', android: 'speed' }, // Gauge
  addReminder: { ios: 'bell.badge', android: 'add_alert' }, // BellPlus
  remindersOn: { ios: 'bell.and.waves.left.and.right', android: 'notifications_active' }, // BellRing
  remindersOff: { ios: 'bell.slash', android: 'notifications_off' }, // BellOff
  addAppointment: { ios: 'calendar.badge.plus', android: 'calendar_add_on' }, // CalendarPlus
  appointment: { ios: 'calendar.badge.clock', android: 'event_upcoming' }, // CalendarClock
  calendar: { ios: 'calendar', android: 'calendar_today' }, // Calendar
  history: { ios: 'clock.arrow.circlepath', android: 'history' }, // History
  route: { ios: 'point.topleft.down.to.point.bottomright.curvepath', android: 'route' }, // Route
  location: { ios: 'mappin.and.ellipse', android: 'location_on' }, // MapPin
  dealer: { ios: 'building.2', android: 'apartment' }, // Building2
  shop: { ios: 'storefront', android: 'storefront' }, // Store
  receipt: { ios: 'receipt', android: 'receipt_long' }, // ReceiptText
  chat: { ios: 'message', android: 'chat_bubble' }, // MessageCircle
  sparkles: { ios: 'sparkles', android: 'auto_awesome' }, // Sparkles
  celebrate: { ios: 'party.popper', android: 'celebration' }, // PartyPopper
  knowledge: { ios: 'graduationcap', android: 'school' }, // GraduationCap
  // Perfil
  person: { ios: 'person', android: 'person' }, // UserRound
  theme: { ios: 'paintpalette', android: 'palette' }, // Palette
  privacy: { ios: 'checkmark.shield', android: 'verified_user' }, // ShieldCheck
  document: { ios: 'doc.text', android: 'description' }, // FileText
  guide: { ios: 'book', android: 'menu_book' }, // BookOpen
  plan: { ios: 'crown', android: 'workspace_premium' }, // Crown
  // Status and feedback
  info: { ios: 'info.circle', android: 'info' }, // Info
  help: { ios: 'questionmark.circle', android: 'help' }, // CircleHelp
  alert: { ios: 'exclamationmark.circle', android: 'error' }, // CircleAlert
  warning: { ios: 'exclamationmark.triangle', android: 'warning' }, // TriangleAlert
  success: { ios: 'checkmark.circle', android: 'check_circle' }, // CircleCheck
  clock: { ios: 'clock', android: 'schedule' }, // Clock
  // Filled, for toasts: Android draws these with SVG.
  successFill: {
    ios: 'checkmark.circle.fill',
    androidPath: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z',
  },
  alertFill: {
    ios: 'exclamationmark.circle.fill',
    androidPath: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z',
  },
  // Maintenance tasks. The parts no system symbol shows are drawn (`path`, a 1.7 line in a 24 box).
  engineOil: { path: 'M3 12.5h3.2l1.6-1.8h3.4l1 1.8 6.2-2.3 1 1.2-5.7 6.100H8L6.8 15.500H3zM9.4 10.700V9M8 9h2.800M21.3 14.600c.6.9.9 1.5.9 2a.9.9 0 0 1-1.8 0c0-.5.3-1.1.9-2z' },
  fluid: { ios: 'drop.halffull', android: 'opacity' }, // Droplets: brake and power-steering fluid
  oilFilter: { ios: 'line.3.horizontal.decrease', android: 'filter_alt' }, // Filter
  airFilter: { path: 'M5 7h14a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM7.2 7v10M10.4 7v10M13.6 7v10M16.8 7v10' },
  cabinFilter: { ios: 'air.conditioner.horizontal', android: 'mode_fan' }, // AirVent
  fuelFilter: { ios: 'fuelpump', android: 'local_gas_station' }, // Fuel
  sparkPlugs: { ios: 'bolt', android: 'bolt' }, // Zap
  brakeInspection: { ios: 'doc.text.magnifyingglass', android: 'manage_search' }, // ScanSearch
  brakePads: { path: 'M12 6.500a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11zM12 9.200v3.400M12 14.700v.1M5 6.500a8.5 8.5 0 0 0 0 11M19 6.500a8.5 8.5 0 0 1 0 11' },
  coolant: { ios: 'thermometer.medium', android: 'device_thermostat' }, // Thermometer
  transmission: { ios: 'gearshape', android: 'settings' }, // Cog
  timingBelt: { ios: 'timer', android: 'timer' }, // Timer
  driveBelt: { ios: 'cable.connector', android: 'cable' }, // Cable
  tireRotation: { ios: 'arrow.trianglehead.clockwise', android: 'rotate_right' }, // RotateCw
  alignment: { ios: 'scope', android: 'my_location' }, // Crosshair
  tires: { path: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6zM12 4v5M12 15v5M4 12h5M15 12h5' },
  battery: { path: 'M4.5 7.500h15a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zM7 7.500v-2h3v2M14 7.500v-2h3v2M6.5 12.500h3M8 11v3M14.5 12.500h3' },
  wipers: { ios: 'cloud.rain', android: 'rainy' }, // CloudRain
  airConditioning: { ios: 'snowflake', android: 'ac_unit' }, // Snowflake
  suspension: { ios: 'arrow.up.arrow.down', android: 'swap_vert' }, // ArrowDownUp
  inspection: { ios: 'checklist', android: 'fact_check' }, // ClipboardCheck
} as const satisfies Record<string, ({ ios: SFSymbol } & ({ android: AndroidSymbol } | { androidPath: string })) | { path: string }>;

export type IconName = keyof typeof icons;

/** Icon colours. Status tones take the status's text colour, which reads on white and on its soft fill. */
export type IconTone =
  | 'ink'
  | 'muted'
  | 'subtle'
  | 'accent'
  | 'ok'
  | 'soon'
  | 'overdue'
  | 'unknown'
  | 'onInverse'
  | 'onAccent'
  /** On an `ink` fill: the primary button's icons. */
  | 'bg';

const TINT: Partial<Record<IconTone, 'okText' | 'soonText' | 'overdueText' | 'unknownText' | 'accentText'>> = {
  ok: 'okText',
  soon: 'soonText',
  overdue: 'overdueText',
  unknown: 'unknownText',
  accent: 'accentText',
};

export interface IconProps {
  name: IconName;
  size?: keyof typeof size.icon;
  tone?: IconTone;
  /** Overrides `tone`, for an icon that must match the text beside it exactly. */
  color?: ColorValue;
  /** Only for an icon that means something on its own; most sit beside a label and stay silent. */
  label?: string;
  /**
   * Keeps the icon at its size whatever the system text size: for an icon in
   * a fixed box (a tile, an icon button). Other icons grow with the text
   * beside them, up to `maxIconScale`.
   */
  fixed?: boolean;
  testID?: string;
}

const DRAWN_SCALE = 1.15;

/**
 * One icon from the map, at a size from the theme. Silent for VoiceOver and
 * TalkBack unless it has a `label`: the control around it carries the name.
 */
export function Icon({ name, size: side = 'md', tone = 'ink', color, label, fixed = false, testID }: IconProps) {
  const { theme, rt } = useUnistyles();
  const points = theme.size.icon[side] * (fixed ? 1 : Math.min(rt.fontScale, theme.maxIconScale));
  const tint = color ?? theme.colors[TINT[tone] ?? tone];
  const entry: { ios?: SFSymbol; android?: AndroidSymbol; androidPath?: string; path?: string } = icons[name];
  const a11y = label
    ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label }
    : { accessible: false, importantForAccessibility: 'no-hide-descendants' as const, accessibilityElementsHidden: true };

  if (entry.path) {
    // Drawn glyphs fill their box less than a symbol does.
    const drawn = points * DRAWN_SCALE;
    return (
      <Svg width={drawn} height={drawn} viewBox="0 0 24 24" fill="none" testID={testID} {...a11y}>
        <Path d={entry.path} stroke={tint} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  if (process.env.EXPO_OS === 'android' && entry.androidPath) {
    return (
      <Svg width={points} height={points} viewBox="0 0 24 24" testID={testID} {...a11y}>
        <Path fill={tint} d={entry.androidPath} />
      </Svg>
    );
  }
  return (
    <SymbolView
      name={{ ios: entry.ios as SFSymbol, android: entry.android }}
      // Android draws the symbol as a font glyph, which the system text size
      // scales again inside a box of `size`: undo that so the glyph is `points`.
      size={process.env.EXPO_OS === 'android' ? points / rt.fontScale : points}
      style={{ width: points, height: points }}
      tintColor={tint}
      weight="medium"
      resizeMode="scaleAspectFit"
      testID={testID}
      {...a11y}
    />
  );
}
