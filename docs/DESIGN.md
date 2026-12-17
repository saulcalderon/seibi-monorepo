# Design

Seibi's native app has one design system, «Claro»: the showroom. A car on a
lit platform, white cards on a near-white ground with a hint of violet,
black actions, and colour only for the four Reminder statuses and the
violet accent. Every color, size, radius and font comes from the theme in
`apps/mobile`, and the check scripts (see Checks) fail a PR that writes a
raw number, color or string in a screen or component. Read this before any
UI work.

The approved screens are the «· Claro» artboards in the Paper file «Seibi —
Flujos». Dark mode works and passes contrast, but nobody has art-directed
it: the app opens in Claro unless the person picks another theme.

## Principles

- **The car is the interface.** Inicio, Mi flota, a car's page, the first
  run and the forms about a car show it on its platform, in its own paint.
- **The platform is the status.** Its segments are the car's Reminders:
  what is urgent in front, then what is up to date, then «Sin dato». Never
  decorate it with a segment that means nothing.
- **Say it in a sentence.** A screen opens with what is true now («Tu Yaris
  necesita cambio de aceite»), then the detail.
- **One big number.** A sheet that asks for a number shows it large, with
  its own keypad, and nothing hides under a keyboard.
- **Plain words.** The app says «carro», «servicio», «cita», «aviso», in
  sentence case. The car's picture is an «imagen», never a «foto».
- **Sheets for one question, pages for reading.** Short tasks are sheets as
  tall as what they hold; «Registrar servicio» and the car form are full
  modals; a Reminder is a page.

## Tokens

Unistyles 3 themes, typed, built from plain-data palettes in
`apps/mobile/src/theme/palettes.ts`: `light` (Claro) and `night`
(registered with Unistyles as `light` and `dark`, the names it reserves for
following the system). Components use the role names, never hex. If a value
you need doesn't exist, add a token with a role name in the theme and here;
don't write it in the screen. `palettes.ts` and `tokens.ts` are the list of
values; this file says what each is for.

### Color

| Role | Light | Use |
| --- | --- | --- |
| `accent` | `#5b45e0` | Links, focus rings, the current reading, «Personal» |
| `accentStrong` / `onAccent` | `#5b45e0` / `#ffffff` | A filled accent: date tiles, Seibi's mark |
| `accentText` / `accentSoft` | `#5b45e0` / `#efedfb` | Accent text; its tinted background |
| `bg` | `#f6f5fa` | Screen background |
| `surface` | `#ffffff` | Cards and sheets |
| `surface2` / `surface3` | `#f8f7fc` / `#efedf6` | Nested surfaces; controls, tiles, keys, options on a sheet |
| `ink` | `#121417` | Text, and the primary button's fill |
| `muted` / `subtle` | `#565b65` / `#656a75` | Secondary text; placeholders and chevrons |
| `line` | `#e6e3ee` | Hairlines and card borders |
| `inverse` / `onInverse` | `#121417` / `#ffffff` | A chosen option, toasts, «¿Ya fuiste al taller?»; text on them (`onInverseMuted`, `onInverseSoft`) |
| `ok` · `soon` · `overdue` · `unknown` | `#178a55` · `#e08a00` · `#d0342a` · `#9a9ea8` | A Reminder's ring, segment, bar or icon |
| `…Soft` / `…Text` | | The same status as a tinted background, and as text |

Colour is never the only signal: each status is written beside its colour
(«Vencido», «Por vencer», «Al día», «Sin dato», «Personal»).

### The scene

What is behind a car is drawing, not colour roles: `theme.scene`
(`palettes.ts` → `scenes`) holds the platform, its light and its shadows,
and `skies` the two lights of the sky for each of the 13 paints (a red car
stands in rose light, a white one in blue and peach). `src/theme/scene.ts`
turns them into gradients (`sky`, `halo`, `contact`, `fadeUp`, `wash`);
screens call those and never write a gradient. `theme.art` holds the paint
swatches and Google's button colours, which Google's guidelines fix.

### Shadows

`shadow.card` for cards and white controls, `shadow.float` for what floats
(the tab bar, the [+], the composer). Put a shadow on the rounded surface
itself, never on a square container around it. Primary buttons have none.

### Type

IBM Plex Sans (open source), shipped in the binary through `expo-font`: 400,
500 and 600, one file per weight, so pick the weight with the family and
never with `fontWeight`. Numbers use the same family with tabular figures
(`numeric`). The larger the step, the tighter it tracks.

| Step | pt | Use |
| --- | --- | --- |
| `caption`, `footnote`, `subhead` | 12, 13, 14 | Legal lines, labels, a row's second line |
| `body`, `headline` | 16, 17 | Text; row titles, buttons, field values (600) |
| `title3`, `title2`, `title1` | 20, 22, 26 | Card titles; section and sheet titles; a Reminder's name |
| `largeTitle`, `display` | 32, 40 | A screen's title and Inicio's sentence; the Intro and sign-in |
| `odometer`, `figure` | 46, 60 | Inicio's odometer; the one number a sheet is about |

Text grows with the system text size: no fixed heights on text, and rows
stack instead of truncating at accessibility sizes. A title that breaks
badly gets its line break in `es.json`.

**Text that fits.** On Android, React Native 0.88 measures a text that has
a `lineHeight` (every step does) at its exact width, then lays it out for
drawing about 1 px narrower: the width goes from pixels to points and back
and rounds down. When the text sits in a box as wide as its words (a chip,
a badge, a button), the last word no longer fits, moves to a second line,
and that line falls outside the box: the chip «Al día» showed «Al», and at
font scale 2.0 «Abrir formulario en hoja» lost its second line. Neither
Unistyles nor the font is the cause; a plain React Native `Text` with a
plain `StyleSheet` does the same. So `Text`, on Android only, ends its
words with a thin space (IBM Plex Sans at `size.hangingSpace`, 6 pt: about 1 pt
wide). A trailing space hangs past the end of the line, so it widens the
measured box without needing room when the line breaks. The space is
drawing, not words: `Text` gives TalkBack (and Maestro) the words alone as
its `accessibilityLabel`. Nested `Text` is a span of its parent and adds
nothing. Other fixes tried: `textBreakStrategy`, `includeFontPadding`,
hyphenation and letter spacing don't help; `numberOfLines={1}` would cut
long labels at large text sizes. A screen that provides `TextFitContext`
(the sample screen does) gets every `Text`'s report of whether its drawn
lines fit its box (`text-fit.ts`).

### Spacing, radius and size

- **Spacing:** a 4 pt grid: `space[n]` is `n × 4`. Screens have 16 pt at
  the sides for cards and 20 for text.
- **Radius:** `card` 26, `sheet` 34, `3xl` 22 (options, quick actions),
  `2xl` 20 (fields, keys), `xl` 16 and `lg` 14 (tiles), `pill` for buttons
  and chips. Always with `borderCurve: 'continuous'`.
- **Sizes** (`size` in `tokens.ts`, each with its comment): `target` 44,
  buttons 36/44/56, `field` 60, `chip` 46, `row` 64. Heights are
  `minHeight`: a control grows with its text.
- **Opacity** (`opacity`): `disabled`, `pressed`, `skeleton`. Colors never
  change opacity for any other reason.
- **Corners on Android.** React Native 0.88's Fabric renderer flattens a
  view whose styles draw nothing (a radius and padding with no fill, no
  border, no `testID`, not accessible): it never becomes a native view.
  When a later state gives it a fill (a pressed state, a selection), the
  view React Native then creates on Android is drawn square: the chip's
  count went square once its chip lost the selection, the `ghost` button's
  pressed fill was square. A rounded view whose fill changes therefore
  keeps a native view from mount: a fill in every state (the count is
  `surface3`, or `inverse` like its chip when selected), or, for a view
  that must stay see-through until pressed, `overflow: 'hidden'` (`ghost`
  `Button` and `IconButton`). Pressables are accessible, so they are never
  flattened (a `Segment`'s own fill is safe). The `verify` skill checks the
  count's corners (`round-*` crops).

## Components

The UI kit lives in `apps/mobile/src/ui/`. Use what exists before writing
styles. Variants are Unistyles variants, so a screen picks `variant`,
`size` or `tone`, never colors. Each component's props are documented in
its file.

| Component | File | Use |
| --- | --- | --- |
| `Text`, `Icon` | `text.tsx`, `icon.tsx` | `step`, `weight`, `tone`, `heading`, `numeric`. See Type and Icons |
| `Button`, `IconButton` | `button.tsx` | `primary` (black) once per screen; `secondary` (white), `tonal` (on a sheet), `ghost`, `danger` |
| `Chip` | `chip.tsx` | A choice of one or several; `onCard` on a sheet |
| `Card`, `SectionHeader`, `ListRow`, `IconTile` | `card.tsx` | Cards have no border; a section is a title, its count and one action |
| `SettingRow`, `SheetRow` | `setting-row.tsx`, `sheet-row.tsx` | A row of Perfil; an option of a sheet |
| `SheetHeader` | `sheet.tsx` | A sheet's title, subtitle and round close button |
| `ModalHeader` | `modal-header.tsx` | «Cancelar» and the title of a full modal |
| `Keypad`, `NumberReadout` | `keypad.tsx` | A sheet or step that asks for one number |
| `StatusRing` | `status-ring.tsx` | A Reminder's ring: how full is how close it is; dashed and empty for «Sin dato» |
| `DateTile` | `date-tile.tsx` | A day as a calendar leaf |
| `Track` | `track.tsx` | Progress: the record, the month's questions |
| `Sky` | `sky.tsx` | The two lights behind a screen |
| `EmptyCard`, `EmptyState`, `ErrorState`, `Skeleton…` | `empty-card.tsx`, `feedback.tsx` | Nothing yet, an error with «Reintentar», and loading shaped like its content |
| `TextField`, `NumberField`, `MileageField`, `Segmented`, `Field` | `fields.tsx` | Label above, hint or error under it, an accent ring on focus |
| `SelectField`, `Toggle`, `MenuButton`, `DateField` | `controls.tsx` | The platform's own controls (below). `MenuButton slot` is the dashed place for a receipt |
| `FormLayout` | `form.tsx` | A form's scroll view with «Guardar» above the keyboard (`ARCHITECTURE.md` → Sheets and the keyboard) |
| `PickerList` | `picker.tsx` | A searchable list on its own screen: makes and models |
| `notify`, `confirm` | `toast.tsx` | A black toast at the top; the system's alert |
| `Wordmark` | `wordmark.tsx` | «seibi», in the heading font |

About a car, in `src/vehicle/`:

| Component | Use |
| --- | --- |
| `CarStage` | The car on its platform. `segments` are its Reminders; with `onFront`, a sideways drag turns the platform |
| `CarImage` | The car's own image, or the silver stand-in of its body type (`assets/cars/`) while it is drawn |
| `Platform` | The platform alone (`platform-logic.ts` has its geometry) |
| `YearRuler`, `PaintPicker`, `CarNameFields` | A car's year, paint, make and model, in the first run and in the car form |
| `CarChips` | Which car a sheet is about; hidden with one car |

Others that are not in the kit: `GaugeDial` (a Reminder's page), `DueRow`
and `DueGroup` (Reminders in a list), `EstimateCard` and `PriceRanges` (a
price), `TabBar` (`src/shell/tab-bar.tsx`: the floating bar, where the
current tab shows its name, and the [+] beside it).

**Native controls (`@expo/ui` 58).** Each was tried on both platforms in
the sample screen (SEI-54); none needed a React Native fallback, and only
the select uses another `@expo/ui` control than the first one tried, on
both platforms.

| Control | iOS | Android |
| --- | --- | --- |
| Select | `MenuView` over Seibi's field box: the system menu with a checkmark on the current option. SwiftUI's menu `Picker` (the universal one) was tried first: it opens only from its label, and at the largest text size its label runs past the box, so it is not used | Seibi's field box as the anchor of `@expo/ui/jetpack-compose`'s `DropdownMenu` (the box is React Native in an `RNHostView`): Material's dropdown menu with a check on the current option. The universal `Picker` (Material's exposed dropdown) was tried first: it draws its own tinted box at Material's width (280 dp) with no chevron, so it is not used (SEI-78) |
| Switch | Universal `Switch`, tinted `accent`, label hidden and given to VoiceOver | Universal `Switch` (Compose), `accent` seed color, TalkBack label through `semantics` |
| Menu | `MenuView` (`@expo/ui/community/menu`): SwiftUI menu with SF Symbols and a red destructive item | `MenuView`: Material dropdown menu, text only |
| Date | SwiftUI `DatePicker`, compact: a pill that opens the calendar in a popover, Spanish month and weekday names | `DateTimePicker` (`@expo/ui/community/datetime-picker`), Material's date dialog with «Aceptar» and «Cancelar». Its header and day names follow the phone's language, not the app's: English on an English phone |

The universal layer has no menu or date picker in SDK 58, so those two come
from the community drop-ins and, for iOS's date, from `@expo/ui/swift-ui`
in `native-controls.ios.tsx` (the SwiftUI modifiers can't load on Android).
On Android the menu's trigger has a border but no shadow: `MenuView` clips
its child to the trigger's square bounds, so the shadow showed as a grey
square behind the rounded button.

**Sample screen.** Seibi Dev has every component on one screen at
`seibi-dev://ui-kit`, with a sample form in a sheet (`src/ui/dev/`; the
routes in `src/app/ui-kit/` load them in development builds only). It
shows the theme, Reduce Motion and text size it is drawn with, and
whether every `Text` fits its box («fit: ok», or the cut words). Anywhere
but Seibi Dev the route redirects home and the samples aren't in the
bundle. `features/ui-kit.md` in the `verify` skill drives it.

## Icons

`Icon` wraps `SymbolView` from `expo-symbols`, with one map
(`src/ui/icon.tsx`): each meaning has an SF Symbol name for iOS and a
Material Symbols name for Android, typed so a missing or misspelled name
fails `typecheck`. The Maintenance tasks have their own drawings where no
symbol says it.

Icons are silent for VoiceOver and TalkBack unless they get a `label`: the
control around them carries the name. Icons beside text grow with the
system text size, up to twice their size (`maxIconScale`); icons in a
fixed box (tiles, icon buttons) pass `fixed` and keep theirs.

## Motion

Reanimated 4 and Gesture Handler; the timings are the theme's `motion`
tokens. What moves has a reason: the car drives onto its platform when it
changes, the platform turns with the finger and settles on a segment, a
ring or dial fills to its value, an answer rises into place, the tab you
are in opens around its name. Press feedback is a 120 ms scale to 0.97;
rows highlight instead. SVG strokes animate through `useStroke`
(Reanimated's CSS transitions don't reach SVG components). Sheets, menus,
pickers, alerts and screen transitions are the system's own.

With Reduce Motion on, nothing animates: the content just appears.

## Accessibility

The target is **WCAG 2.2 AA**.

| Phone setting | What Seibi does |
| --- | --- |
| Text size | All text grows; rows and switch rows stack from 1.35× (`largeTextScale`) instead of truncating; icons beside text grow with it. No line is cut on Android at any size (Type → Text that fits). The exception is words inside a picture (the Intro's slides): they are hidden from VoiceOver and TalkBack and keep their size, as an image's would |
| Reduce Motion | No animations; content appears in place |
| VoiceOver / TalkBack | Every pressable has `accessibilityRole` and a full spoken label that starts with its visible words; headings are marked as headings |

Rules:

- Every touch target is at least 44 pt, even when it looks smaller
  (`hitSlop`). `Button` `sm` is 36 pt tall, so it gets `hitSlop`. The one
  exception is a link inside a sentence (the sign-in's «Términos» and «Política
  de privacidad»), which WCAG 2.2's target-size rule (2.5.8) exempts: they
  are spans of the sentence with `accessibilityRole="link"`, so VoiceOver
  and TalkBack list them as links.
- Buttons and chips grow with their text: `minHeight`, never `height`.
- Color is never the only signal: each Reminder status shows its text.
- Text contrast is 4.5:1, large text 3:1, checked on both palettes
  (`light`, `night`). Non-text status and brand colors (dots,
  bars, icons, focus rings) need 3:1.

## Checks

Three scripts in `apps/mobile/scripts/`, adapted from Paradero (MIT; its
licence notice is in each). `pnpm check` at the repo root runs them after
the app's typecheck and lint, and CI runs it on every PR. Each failure
prints `file:line:column` (or the palette pair) and the fix.

| Script | Fails on |
| --- | --- |
| `check-tokens.mjs` | A raw color (hex, `rgb()`, `hsl()`, or a named color in a color prop) or a raw layout or type number (padding, gap, width, `borderRadius`, `fontSize`…; 0 is fine) in any file under `src/` except `src/theme/`. It reads `StyleSheet.create((theme) => …)`, its variants and inline styles, and names the token to use (`padding: 24` → `theme.space[6]`) |
| `check-contrast.ts` | A text pair from Accessibility's list below 4.5:1, or a status or brand color below 3:1 on `bg`, `surface` or `surface2`, in `light` or `night` (`src/theme/palettes.ts`) |
| `check-strings.mjs` | Text in JSX, in shown or spoken props (`accessibilityLabel`, `title`, `placeholder`, …) or in `Alert.alert` that doesn't come from `es.json` |
