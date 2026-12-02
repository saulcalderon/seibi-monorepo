# Design

Seibi's native app has one design system. Every color, size, radius and
font comes from the theme in `apps/mobile` (built in SEI-42), and the check
scripts (see Checks) fail a PR that writes a raw number, color or string in
a screen or component. Read this before any UI work.

**This file describes the app as built today: the PWA's look.** Values
below are taken from `apps/app/src/index.css` and the PWA's components.
The launch redesign replaces them before the App Store launch (see
[`PLAN.md`](./PLAN.md)): the «Seibi» design system in Claude Design
(Midnight Purple, IBM Plex, the blueprint) and the screens in Paper are its
source until SEI-90 and SEI-92 bring the new theme and components into the
app and rewrite this file. Until then, change a value here only to fix a
bug or an accessibility failure, and add nothing new to the garage look.

## Tokens

Unistyles 3 themes, typed, built from plain-data palettes in
`apps/mobile/src/theme/palettes.ts`: `light` and `night` (registered with
Unistyles as `light` and `dark`, the names it reserves for following the
system), plus `garage` below. Components use the role names, never hex. If
a value you need doesn't exist, add a token with a role name here and in
the theme; don't write it in the screen.

### Color

| Role | Light | Night | Use |
| --- | --- | --- | --- |
| `radiant` | `#e85322` | `#e85322` | Brand accent for non-text: focus rings, active indicators, icons |
| `radiantStrong` | `#c9431a` | `#c9431a` | The Android [+]'s fill (white glyph 4.88:1) |
| `radiantText` | `#c14019` | `#ec7148` | Radiant-coloured text and links |
| `radiantSoft` | `#fdeee8` | `rgb(232 83 34 / 16%)` | Brand-tinted backgrounds |
| `bg` | `#f2f4f7` | `#0e0f11` | Screen background |
| `surface` | `#ffffff` | `#17181b` | Cards, sheets |
| `surface2` | `#f7f8fa` | `#1d1f23` | Nested surfaces, hover rows |
| `surface3` | `#eceef2` | `#26282d` | Controls, tracks, skeletons |
| `ink` | `#141517` | `#f2f4f7` | Primary text |
| `muted` | `#5b606a` | `#a3a8b1` | Secondary text |
| `subtle` | `#686e79` | `#828891` | Tertiary text, chevrons |
| `line` | `rgb(20 21 23 / 8%)` | `rgb(242 244 247 / 9%)` | Hairlines, card borders |
| `inverse` | `#141517` | `#f2f4f7` | Inverse surfaces |
| `onInverse` | `#f2f4f7` | `#141517` | Text on `inverse` |
| `onInverseMuted` | `onInverse` at 70 % | `onInverse` at 70 % | Secondary text on `inverse` (the [+] sheet's first action) |
| `onInverseSoft` | `onInverse` at 15 % | `onInverse` at 15 % | A translucent circle on `inverse` (that action's icon) |
| `onRadiant` | `#ffffff` | `#ffffff` | The glyph on `radiantStrong` (the Android [+]) |
| `ok` / `okSoft` | `#178a55` / `#e3f5ec` | `#3ccf8a` / `rgb(60 207 138 / 14%)` | Reminder status «Al día»: dots, bars, icons |
| `okText` | `#157c4c` | `#3ccf8a` | «Al día» text, on surfaces and on `okSoft` badges |
| `soon` / `soonSoft` | `#b86e00` / `#fdf1dc` | `#f2b544` / `rgb(242 181 68 / 14%)` | Reminder status «Por vencer»: dots, bars, icons |
| `soonText` | `#9d5e00` | `#f2b544` | «Por vencer» text, on surfaces and on `soonSoft` badges |
| `overdue` / `overdueSoft` | `#d0342a` / `#fde8e6` | `#ff6b5e` / `rgb(255 107 94 / 15%)` | Reminder status «Vencido»: dots, bars, icons |
| `overdueText` | `#c63128` | `#ff6b5e` | «Vencido» text, on surfaces and on `overdueSoft` badges |
| `unknown` / `unknownSoft` | `#5b606a` / `#eceef2` | `#a3a8b1` / `rgb(163 168 177 / 14%)` | Reminder status unknown |
| `unknownText` | `#5b606a` | `#a3a8b1` | Unknown-status text; equals `unknown`, which already passes AA |

Three palette rules the PWA already has, and the port keeps:

- **First-run screens stay on the light palette**, even when the app is in
  night (`.intro-day` in the PWA). Login (S1) is one: like the PWA's
  `.intro-day .intro-v3` it draws on `garage` in a `ScopedTheme`, with a
  dark status bar. The native splash is not a screen: it follows the
  phone's appearance (the isotype on `bg`, light or night), because most
  launches open a signed-in app that follows the phone.
- **Garage (Inicio, v3) has its own light palette**, used on Inicio and the
  intro (`.v3`, `.intro-v3`): `bg #f1f1f2`, `surface #ffffff`, `surface2
  #f4f4f5`, `surface3 #e4e4e6`, `ink #0e0f11`, `muted #62656b` (was
  `#6b6e74`), `subtle #6a6c72` (was `#9a9ca1`; both see Accessibility),
  `line rgb(14 15 17 / 8%)`, `inverse #0e0f11`, `onInverse
  #ffffff` (`onInverseMuted` and `onInverseSoft` are white at 70 % and
  15 %), `overdue #ad2831`, `overdueSoft #f8e6e7`, `overdueText
  #ad2831` (the red already passes AA as text). Every other role is the
  light palette's. Red is only for what needs attention: «Vencido», and
  on a Mi flota card «Pronto» too (PR #54's `FleetHealth`), always as a
  dot with its word. Night is not art-directed
  for v3; Garage in night uses the base night palette. In the app it is
  the `garage` theme, applied to a subtree with Unistyles' `ScopedTheme`
  (`GarageScope` in `src/ui/garage-scope.tsx`). The in-app screens carry it
  too (the PWA's PR #54): Inicio, the Vehicle's detail, Mi flota, Avisos,
  Estimados, Perfil, the [+] sheet and a Reminder's detail draw on `garage`
  in light and on night in night (`rt.themeName === 'dark' ? 'dark' : 'garage'`).
- **On Garage, the active Vehicle's paint is the only accent** (pager dot,
  interval bars). The 13 paint presets are `paints` in `palettes.ts`; the
  paint → accent rule is `paintAccent` in `src/theme/garage.ts`, the PWA's
  OKLCH maths unchanged (a test pins every preset's accent to the PWA's).

Garage stage colors (`--g-*` in `index.css`) are the theme's `garage` group
(`palettes.ts` → `garageStage`), light and night: the control's fill and
pressed fill (also every unselected `Chip` and the [+] sheet's icon
circles, in any theme), the cards' track (also every `ProgressBar`), the pager's idle dot, the floor's four
stops, the light from above, the vignette, the contact shadow, and whether
the poster multiplies into the floor (light) or not (night). They are
drawing colours, so the contrast check skips them. `src/theme/garage.ts`
turns them into `backgroundImage` gradients (`stageFloor`, `paintTint`,
`paintGlow`, `contactShadow`, `stageVignette`, `reflectionFade`);
screens call those, never write a gradient. The poster's feathered edge is
the PWA's radial mask, drawn with `react-native-svg` (opaque to 72 % of the
ellipse, clear at its edge).

The logo mark has its own colors: accent `#ec3a27`, ticks `#1f1f1f` (light)
or `#ffffff` (night). It ships as SVG (`apps/app/src/components/Logo.tsx`).
These and the body-type silhouettes' colors (silver paint `#c3c7cd`,
outline, glass, tyres, rims, hubs, ground shadow, sheen) are the theme's
`art` group (`palettes.ts` → `art`): drawing colors, never text, so the
contrast check skips them. `logoTickOnLight` and `logoTickOnDark` draw the
mark on a fixed light or dark surface whatever the theme. The `art` group
also holds the wordmark's dot (`wordmarkDot #e0464f`) and Google's sign-in
button colours (`google*`: fill `#ffffff`, stroke `#747775`, text `#1f1f1f`
and the four colours of the «G»), which Google's branding guidelines fix.

### Shadows

| Role | Light | Night |
| --- | --- | --- |
| `shadow.card` | `0 1px 2px rgb(20 21 23 / 4%), 0 10px 28px rgb(20 21 23 / 6%)` | `0 1px 0 rgb(255 255 255 / 4%) inset, 0 10px 28px rgb(0 0 0 / 35%)` |
| `shadow.float` | `0 12px 40px rgb(20 21 23 / 16%), 0 2px 6px rgb(20 21 23 / 8%)` | `0 16px 44px rgb(0 0 0 / 55%)` |

The primary button has no shadow.

React Native's `boxShadow` style (New Architecture) takes these strings.
Put a shadow on the rounded surface itself, not on a square container
(Paradero's hairline-past-the-corners bug).

### Type

| Family | Weights | Use |
| --- | --- | --- |
| Clash Display | 600 | Headings (`h1`–`h3` in the PWA), letter-spacing `-0.01em` |
| Archivo | 300, 400, 500, 600, 700 | Everything else. Body is 15 pt, line height 1.45 |
| Archivo, width 125 | 700 | The «seibı» wordmark only. React Native can't set a width axis, so `Wordmark` draws it as outlines (SVG) taken from Archivo's variable font at wght 700, wdth 125 |
| Geist Mono | 400 | Numbers: Mileage, costs, intervals |

Fonts ship in the binary through `expo-font`. Archivo and Geist Mono come
from `@expo-google-fonts`. Clash Display is not bundled yet: its licence
allows embedding it in an app but not sharing the file through a public
repository, so headings use Archivo 600 (the launch redesign replaces
both with IBM Plex, which is open source: SEI-90),
the PWA's own fallback (`--font-display: 'Clash Display', 'Archivo'`). The
theme's `fonts.display` names the heading font, so switching is one line.

The PWA sizes text ad hoc (`text-[0.72rem]` to `text-[2.35rem]`, 1 rem =
16 px). The native app uses a named scale; each PWA size maps to the
nearest step. Ticket B checks the mapping screen by screen.

| Step | Size (pt) | PWA sizes it replaces |
| --- | --- | --- |
| `caption` | 12 | 0.72–0.78 rem |
| `footnote` | 13 | 0.8–0.84 rem |
| `subhead` | 14 | 0.85–0.92 rem |
| `body` | 15 | 0.95 rem, the 15 px body |
| `callout` | 16 | 1–1.05 rem |
| `headline` | 18 | 1.15–1.2 rem |
| `title3` | 20 | 1.25–1.3 rem |
| `title2` | 22 | 1.35–1.375 rem |
| `title1` | 26 | 1.55–1.75 rem |
| `largeTitle` | 32 | 2 rem |
| `display` | 38 | 2.35 rem |

Text grows with the system text size: no fixed heights on text, and rows
stack instead of truncating at accessibility sizes.

Login's headline («Mantenimiento con total claridad») keeps the PWA's
first-run style: `title1` in Archivo 300, tracked `-0.025em` with a 1.12
line height (`heroType` in `tokens.ts`).

Garage v3 has three sizes outside the scale (`garageType` in
`tokens.ts`): the Vehicle's name, «Sin lectura» and «Sin Vehículos
todavía» at 32/34 in Archivo 300, tracked `-0.025em`; a garage sheet's
title (`SheetTitle`, `src/ui/sheet.tsx`: the [+] sheet and a Reminder's
detail) at 26/28 in Archivo 300, tracked `-0.025em`; the odometer at
52/54 in Archivo 300, tracked `-0.03em`, with tabular figures (the PWA's
Inicio uses Archivo, not Geist Mono, for it). All grow with the system
text size. The Vehicle detail's Kilometraje and Uso tiles follow it (PR
#54): `title2` in Archivo 300 with tabular figures, not Geist Mono.

**Screen titles.** Every tab's large title (`TabStack`, Inicio's
greeting included) and Perfil's are Archivo 300 at 32 pt, the garage display size. The
native large title takes a font and a size but no tracking or line
height, so the PWA's `-0.025em` and 34 px line are left to the system;
Android has no large title and keeps its small one. A
subtitle under a screen's title is `footnote` (13 pt) in Archivo 500,
`muted`, `space[1.5]` below the title. Section titles (`SectionHeader`)
are `body` (15 pt) in Archivo 500 with no tracking; their action is
`footnote` in Archivo 500, `muted`, with a `muted` chevron.

**Text that fits.** On Android, React Native 0.88 measures a text that has
a `lineHeight` (every step does) at its exact width, then lays it out for
drawing about 1 px narrower: the width goes from pixels to points and back
and rounds down. When the text sits in a box as wide as its words (a chip,
a badge, a button), the last word no longer fits, moves to a second line,
and that line falls outside the box: the chip «Al día» showed «Al», and at
font scale 2.0 «Abrir formulario en hoja» lost its second line. Neither
Unistyles nor the font is the cause; a plain React Native `Text` with a
plain `StyleSheet` does the same. So `Text`, on Android only, ends its
words with a thin space (Archivo at `size.hangingSpace`, 6 pt: 1.2 pt
wide). A trailing space hangs past the end of the line, so it widens the
measured box without needing room when the line breaks. The space is
drawing, not words: `Text` gives TalkBack (and Maestro) the words alone as
its `accessibilityLabel`. Nested `Text` is a span of its parent and adds
nothing. Other fixes tried: `textBreakStrategy`, `includeFontPadding`,
hyphenation and letter spacing don't help; `numberOfLines={1}` would cut
long labels at large text sizes. A screen that provides `TextFitContext`
(the sample screen does) gets every `Text`'s report of whether its drawn
lines fit its box (`text-fit.ts`).

### Spacing and radius

- **Spacing:** a 4 pt grid (Tailwind's unit in the PWA). `space[n]` is
  `n × 4`.
- **Radius**, from the values the PWA uses:

| Token | pt | PWA |
| --- | --- | --- |
| `xs` | 4 | `rounded-sm` |
| `sm` | 6 | `rounded-md` |
| `md` | 8 | `rounded-lg` |
| `lg` | 12 | `rounded-xl` (small buttons) |
| `xl` | 16 | `rounded-2xl`, `rounded-[1rem]` (cards, medium buttons) |
| `2xl` | 20 | `rounded-[1.25rem]`, `rounded-[1.35rem]` |
| `3xl` | 24 | `rounded-3xl` (sheets) |
| `pill` | 999 | `rounded-full` |

- **Sizes** (`size` in `tokens.ts`), from the PWA's components. Heights
  are `minHeight`: a control grows with its text.

| Token | pt | Use |
| --- | --- | --- |
| `target` | 44 | The minimum touch target |
| `control.sm` / `md` / `lg` | 36 / 44 / 56 | Button heights (`h-9`, `h-11`, `h-14`) |
| `field` | 52 | Text, number and select fields (`h-13`) |
| `chip` | 40 | Chips |
| `badge` | 28 | Status badges |
| `row` | 56 | A tappable list row |
| `tile.sm` / `md` / `lg` | 36 / 44 / 64 | Icon tiles; `lg` is the empty and error states' |
| `icon.xs` … `xl`, `icon.quick`, `icon.stat`, `icon.option` | 14, 16, 20, 24, 28; 18; 18; 18 | Icon sides; `quick` is the [+] sheet's icons, `stat` the Vehicle detail's tiles, `option` an option of Estimados' mode switch |
| `track` | 4 | A progress bar (`h-1`) |
| `quickAction` | 112 | A card in the [+] sheet's grid (`min-h-28`) |
| `readable` | 288 | The widest centred body text (`max-w-[18rem]`) |
| `logo.sm` / `md` / `lg` | 24 / 44 / 72 | The isotype's height |
| `silhouette.sm` / `lg` | 136 / 240 | A silhouette's width |
| `hero` | 192 | A still hero image's height: the Vehicle on Login (`h-48`) |
| `avatar` | 36 | The header avatar that opens Perfil (`hitSlop` to 44) |
| `profileAvatar` | 64 | The picture or initials on Perfil's card (`size-16`) |
| `fab` | 56 | The floating [+] |
| `tabBar.ios` / `android` | 49 / 80 | The tab bar's height above the bottom safe area, where the [+] sits (NativeTabs can't be measured; checked on screenshots) |
| `border.thin` / `focus` | 1 / 2 | Field and card borders; the focus ring |
| `hangingSpace` | 6 | The font size of the thin space `Text` hangs after its words on Android (Type → Text that fits) |
| `stage.height` / `stage.floor` | 316 / 220 | Inicio's stage (`h-[316px]`) and the floor under its text where the Vehicle stands; minimums, so the stage grows with its text |
| `pagerDot.side` / `pagerDot.active` | 6 / 18 | The stage's pager dots; the active one is wider and takes the paint accent |
| `bar` | 4 | A status card's interval bar on Inicio (`h-1`) |
| `thumb.width` / `thumb.height` | 96 / 64 | A Vehicle card's thumbnail box: its render or silhouette |
| `swatch` | 40 | A paint swatch in the Vehicle form (`hitSlop` to `target`) |

- **Opacity** (`opacity`): `disabled` 0.5, `pressed` 0.85 (primary,
  danger and inverse buttons, which have no pressed color; the PWA's
  primary uses 0.8), `skeleton` 0.55 (the low
  point of the pulse). Colors never change opacity for any other reason.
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

The UI kit (SEI-54) lives in `apps/mobile/src/ui/`. Use what exists before
writing styles. Variants are Unistyles variants, so a screen picks
`variant`, `size` or `tone`, never colors. Every component reads the theme
through `StyleSheet.create((theme, rt) => …)`, so a theme switch recolors
it natively without a re-render.

| Component | File | Variants and behaviour | From the PWA |
| --- | --- | --- | --- |
| `Text` | `text.tsx` | `step` (the type scale), `family` (`display`, `sans`, `mono`; `system`, the platform font at 500, only where a third party's brand rules ask for it), `weight` (300–700, as a font file), `tone` (`ink`, `muted`, `subtle`, `radiant`, `ok`, `soon`, `overdue`, `unknown`, `onInverse`, `onInverseMuted`, `onRadiant`, `bg` (the screen's background as text on an `ink` fill: the primary button); each status tone uses its `*Text` role), `align`, `heading` (`accessibilityRole="header"`). On Android it hangs a thin space after its words so no line is cut (Type → Text that fits) | — |
| `Icon` | `icon.tsx` | `size` `xs`–`xl` (and `quick` or `stat`, 18), `tone` (the Text tones' base roles, `bg` included) or `color`, `label` (only when the icon means something alone), `fixed`. See Icons | lucide-react |
| `Button` | `button.tsx` | `variant`: `primary` (`ink` fill with a `bg`-coloured label and icon, no shadow, pressed `opacity.pressed`: black on light, light on night), `secondary`, `tonal` (`surface3` with no border, pressed `garage.controlPressed`: Inicio's «Actualizar»), `ghost`, `ghostDanger` (no fill, `overdueText` label, pressed `overdueSoft`: Perfil's «Eliminar mi cuenta»), `danger`, `inverse`; `size`: `sm` 36, `md` 44, `lg` 56 (`minHeight`; `sm` gets `hitSlop` to 44); `icon`, `trailingIcon`, `loading` (the platform's spinner in place of the icon, keeps its label and colors, ignores presses, `busy`; the PWA also dims it, which left Android's thin arc almost invisible on the fill), `disabled` (dims to `opacity.disabled`), `block` | `ui/Button.tsx` |
| `IconButton` | `button.tsx` | `ghost`, `secondary` (a `surface` circle with `shadow.card`, no ring), `inverse`; 44 × 44; `round` makes `ghost` and `inverse` circles too; `label` is required | `ui/Button.tsx` |
| `Chip` | `chip.tsx` | No ring; unselected on Garage's control fill (`garage.control`), selected `inverse`; label `subhead` in Archivo 500. `selected`, `count` (on `surface`, or `inverse` when selected), `icon`, `radio` (one of a group: `accessibilityRole="radio"`, the group is a `radiogroup`), `dot` (`soon`/`overdue`: a status dot after the label, e.g. a due Maintenance task) | filter chips |
| `Card`, `SectionHeader`, `ListRow`, `RowDivider`, `IconTile` | `card.tsx` | A `ListRow` with `onPress` is one button with a chevron and a background highlight on press (never a scale); from `largeTextScale` (1.35×) its title, subtitle and trailing part stack. `IconTile` tone: `neutral`, `radiant`, `ok`, `soon`, `overdue`, `unknown`; size `sm`, `md` | `ui/Card.tsx` |
| `TextField`, `TextAreaField`, `NumberField`, `MileageField`, `Segmented`, `Field` | `fields.tsx` | Label above, `hint`, `error` (replaces the hint, red border, announced), `optional` («· opcional»), `suffix` (units; `largeSuffix` sets it at `callout`, regular: the Mileage sheet's reading), `mono`; a 2 pt `radiant` ring on focus. `NumberField` `kind`: `integer`, `decimal`. `MileageField` keeps a number, groups thousands as it is typed (es-SV: `45,000`) and shows `km` or `mi`. `Segmented` is a radio group | `ui/fields.tsx` |
| `SelectField`, `Toggle`, `MenuButton`, `DateField` | `controls.tsx`, `native-controls*.tsx` | The platform's own controls from `@expo/ui` (results below). `Toggle` is a settings row whose switch carries the row's text as its label; from `largeTextScale` the switch goes under the text | `ui/fields.tsx` |
| `FormLayout` | `form.tsx` | A form's scroll view (`scrollRef` exposes it so a field can scroll itself into view) plus an action bar that rides on the keyboard (`react-native-keyboard-controller`): «Guardar» never sits under it. In a `formSheet` the sheet itself rises above the keyboard, so the bar rises only by what the keyboard still covers (`sheet-keyboard.ts`; the sheet rule is in `ARCHITECTURE.md` → UI kit). Dragging the form puts the keyboard away on iOS (the number pad has no return key). On Android a downward drag on a form sheet moves the sheet and closes it, typed values and all; Back puts the keyboard away there. Real forms must ask before closing with unsaved input (`usePreventRemove`); the sample form doesn't. The content of an Expo Router `formSheet` route, which replaces the PWA's Sheet | `ui/Sheet.tsx` |
| `SkeletonGroup`, `Skeleton`, `TextSkeleton`, `ListRowSkeleton` | `feedback.tsx` | Placeholders shaped like the content they replace, at its height (a `ListRowSkeleton` is a `ListRow`'s size); the group is announced once as «Cargando» | `ui/feedback.tsx` |
| `EmptyState`, `ErrorState` | `feedback.tsx` | Icon tile, title (`<testID>-title`), body, one action; `ErrorState` has default copy and «Reintentar», and is announced | `ui/feedback.tsx` |
| `StatusBadge`, `ProgressBar` | `feedback.tsx` | One per Reminder status, always with its text («Al día», «Pronto», «Vencido», «Revisar»); the bar is 4 pt on Garage's track (`garage.track`), fills in the status's colour to its value on mount and is a `progressbar` with its percentage | `ui/feedback.tsx` |
| `GarageScope` | `garage-scope.tsx` | Draws its children on `garage` in light and on night in night: Mi flota, Avisos, Estimados, Perfil, the [+] sheet, a Reminder's detail (Inicio and the Vehicle detail still have their own copy) | `.garage.v3` |
| `SheetTitle` | `sheet.tsx` | A garage sheet's title: 26/28, Archivo 300, tracked `-0.025em`, a heading. The [+] sheet and a Reminder's detail (`SheetHeader garage`) | `ui/Sheet.tsx` `look="v3"` |
| `Toaster`, `notify`, `confirm` | `toast.tsx` | `sonner-native`, mounted once in `UIProvider`, at the top. `notify.success` is `inverse` with `onInverse` text, `notify.error` is `overdue` with `onInverse` text, both announced to VoiceOver and TalkBack with `announceForAccessibility` (on Android the toast itself never reaches the accessibility tree, so TalkBack hears it once but can't move to it). `confirm()` is the native alert and resolves to `true` or `false` | `ToastProvider` |
| `Logo` | `logo.tsx` | The isotype, `size` `sm`/`md`/`lg`, `surface` `auto`/`light`/`dark`; labelled «Seibi» | `components/Logo.tsx` |
| `Wordmark` | `wordmark.tsx` | «seibı» in `ink` with its red square dot, sized by a type `step` (its font size); drawing, silent for VoiceOver and TalkBack, so its container names the brand. Login stacks `Logo` `md` over `Wordmark` `title2` as one image labelled «Seibi» | `components/Lockup.tsx` |
| `Silhouette` | `silhouette.tsx` | One per `BodyType` (`sedan`, `hatchback`, `suv`, `pickup`, `van`, `minivan`, `coupe`, `wagon`), `paint` (silver when unset), `width`; labelled «Silueta del Vehículo» | `components/VehicleVisual.tsx` |
| `AppleSignInButton`, `GoogleSignInButton` | `src/auth/provider-buttons.tsx` (not in the kit: they belong to sign-in) | Apple's: Apple's own `AppleAuthenticationButton`, «Continuar con Apple», black, a pill, as tall as Google's (Apple's HIG: the system button, equal prominence). Google's: built to Google's branding guidelines: light style (white fill, 1 pt `#747775` stroke, `#1f1f1f` text), the standard four-colour «G» at 20 pt, Google's padding (iOS 16 · 12 · 16, Android 12 · 10 · 12), a pill, «Continuar con Google» in the platform font at 500, 14/20 (`Text` `family="system"`: Google asks for Google Sans, which apps can't embed); `minHeight` 44, grows with the text; a spinner replaces the «G» while Google opens | Login's pills |
| `UIProvider` | `provider.tsx` | Wraps the root layout: gesture handler, keyboard controller, toaster | — |
| `PickerField`, `PickerList` | `picker.tsx` | `PickerField` is a `Field` that opens a pushed picker screen: a button showing the chosen value or the placeholder, with a forward chevron and the label spoken with them. `PickerList` is that screen's list (FlashList, the first view so the header's search bar and large title work; dragging it hides the keyboard): headers, notes and options in the inset-grouped style (`groupOptions` gives each option `first`/`middle`/`last`/`only` corners), the chosen one checked, a `custom` «Usar “…”» row that takes what was typed; each option's `spoken` can differ from its label. Replaces the PWA's Combobox for makes, years and models | `ui/Combobox.tsx` |
| `ModeSwitch` | `estimates/mode-switch.tsx` (Estimados only, not kit) | «Estimar precio / Chat de Seibi» as PR #54 draws it: a radio group on `garage.control` (radius `xl`, padding 4), each option at least 44 pt with its icon (`icon.option`) and a 14 pt medium label; the chosen one `inverse` with `onInverse`, the other `muted`; `PressScale`; stacked at accessibility text sizes | The PWA's Estimados switch (#54) |
| `PaintPicker` | `vehicle/paint-picker.tsx` (a form field, not kit) | The 13 paint presets as a row of `size.swatch` swatches in `theme.art.paint`, one of a group; a tap on the chosen one clears it, so the paint stays optional. Each swatch says its name | The PWA's paint picker |
| `FloatingAction` | `floating-action.ios.tsx`, `floating-action.tsx` | The floating [+] (SEI-55), 56 pt (`size.fab`), `label` required (spoken alone). iOS: an interactive `GlassView` (`expo-glass-effect`) tinted `radiant` with an `onRadiant` [+], plus the kit's press scale; a solid `inverse` circle where Liquid Glass is missing. Android: Material 3's `FloatingActionButton` from `@expo/ui/jetpack-compose` (its own shape, elevation and ripple), `radiantStrong` with an `onRadiant` glyph (4.88:1). The app shell places it bottom right, `space[3]` above the tab bar | The Dock's centre [+] |

**Native controls (`@expo/ui` 58).** Each was tried on both platforms in
the sample screen (SEI-54); none needed a React Native fallback, and only
the select uses another `@expo/ui` control than the first one tried, on
both platforms.

| Control | iOS | Android |
| --- | --- | --- |
| Select | `MenuView` over Seibi's field box: the system menu with a checkmark on the current option. SwiftUI's menu `Picker` (the universal one) was tried first: it opens only from its label, and at the largest text size its label runs past the box, so it is not used | Seibi's field box as the anchor of `@expo/ui/jetpack-compose`'s `DropdownMenu` (the box is React Native in an `RNHostView`): Material's dropdown menu with a check on the current option. The universal `Picker` (Material's exposed dropdown) was tried first: it draws its own tinted box at Material's width (280 dp) with no chevron, so it is not used (SEI-78) |
| Switch | Universal `Switch`, tinted `radiant`, label hidden and given to VoiceOver | Universal `Switch` (Compose), `radiant` seed color, TalkBack label through `semantics` |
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
(`src/ui/icon.tsx`, after Paradero's `src/components/icon.tsx`, MIT): each
meaning has an SF Symbol name for iOS and a Material Symbols name for
Android, typed so a missing or misspelled name fails `typecheck`. The map
has 78 entries for the PWA's 80 Lucide icons: `House` and `Home` are one
entry; `LoaderCircle` is `ActivityIndicator`, not an icon; `Rotate3d` went
with the 3D viewer (SEI-48); `Signal` and `Wifi` drew a phone status bar in
the Intro's animation, which the port drops. It adds `more` (menus) and
two filled icons for toasts. Two Lucide icons have no SF Symbol of their
own: `BellPlus` uses `bell.badge` and `Calculator` uses
`minus.forwardslash.plus`.

Icons are silent for VoiceOver and TalkBack unless they get a `label`: the
control around them carries the name. Icons beside text grow with the
system text size, up to twice their size (`maxIconScale`); icons in a
fixed box (tiles, icon buttons) pass `fixed` and keep theirs.

SVG (`react-native-svg`) covers what symbols can't: the logo, the
body-type silhouettes and filled icons on
Android, where Material Symbols has outline only (`androidPath`, from
Google's Material Icons, Apache 2.0).

## Motion

Reanimated 4 and Gesture Handler. The PWA's curves become
`Easing.bezier(...)` presets in the theme:

| Preset | Curve | PWA use |
| --- | --- | --- |
| `smooth` | `(0.33, 1, 0.68, 1)` | Screen transitions (out 220 ms, in 320 ms) |
| `spring` | `(0.34, 1.4, 0.64, 1)` | Small overshoots (splash ticks) |
| `paint` | `(0.2, 0.7, 0.2, 1)`, 400 ms | Garage paint and accent crossfade |

The theme's `motion` tokens hold the kit's timings: press feedback 120 ms
to scale 0.97 on the `out` curve `(0.23, 1, 0.32, 1)`, landing on
press-in (buttons and chips, and Inicio's and the Vehicle detail's
cards: the «Estado» cards, «Próximos» and the three tiles, each a card of
its own as the PWA's `PRESS`; rows highlight instead); the skeleton's pulse,
900 ms each way; a progress bar's fill on mount, 700 ms on `smooth`. They
are Reanimated CSS transitions and animations. Sheets, menus, pickers,
alerts and screen transitions are the system's own.

PR #54 gave the PWA's sheet a 0.32 s `cubic-bezier(0.22, 1, 0.36, 1)`
entrance and exit, with the backdrop fading on the same timing, and an
`onExited` so the [+] sheet's next sheet opens only after it has left.
The native app keeps its sheets native (`formSheet` routes): the system
owns their timing and their dimming, so the port doesn't restyle them.
The [+] sheet swaps itself for an action's sheet with `router.replace`;
on iOS react-native-screens dismisses it and presents the next sheet in
the dismissal's completion, the native form of `onExited`.

The three first-run animations are simplified in the port: a native
splash, one still image on Login, still slides in the Intro. Login has no
entrance animation of its own: the splash's 250 ms fade is the transition,
and its buttons give the kit's press feedback. With Reduce
Motion on, nothing animates; the content just appears: no press scale, a
still skeleton, bars drawn at their value, toasts that appear in place
(`sonner-native` reads the setting).

## Accessibility

The target is **WCAG 2.2 AA**. High-contrast palettes come after the
redesign.

| Phone setting | What Seibi does |
| --- | --- |
| Text size | All text grows; rows and switch rows stack from 1.35× (`largeTextScale`) instead of truncating; icons beside text grow with it. No line is cut on Android at any size (Type → Text that fits). The exception is words inside a picture (the Intro's slides): they are hidden from VoiceOver and TalkBack and keep their size, as an image's would |
| Reduce Motion | No animations; content appears in place |
| VoiceOver / TalkBack | Every pressable has `accessibilityRole` and a full spoken label that starts with its visible words; headings are marked as headings |

Rules:

- Every touch target is at least 44 pt, even when it looks smaller
  (`hitSlop`). `Button` `sm` is 36 pt tall, so it gets `hitSlop`. The one
  exception is a link inside a sentence (Login's «Términos» and «Política
  de privacidad»), which WCAG 2.2's target-size rule (2.5.8) exempts: they
  are spans of the sentence with `accessibilityRole="link"`, so VoiceOver
  and TalkBack list them as links.
- Buttons and chips grow with their text: `minHeight`, never `height`.
- Color is never the only signal: each Reminder status shows its text.
- Text contrast is 4.5:1, large text 3:1, checked on all three palettes
  (`light`, `night`, `garage`). Non-text status and brand colors (dots,
  bars, icons, focus rings) need 3:1.

**Contrast fixes** (light decided 2026-11-11; night and Garage
2026-11-12). The PWA's palettes failed AA in these pairs; the port changes
only the text roles, so fills, dots, bars and icons keep their colors
(non-text needs 3:1, which they meet). Text roles not in the table equal
their base colors, which already pass.

Which background each text role sits on:

- `ink` and `muted`: `bg`, `surface`, `surface2`, and `surface3`
  (controls: segmented controls, neutral badges and tiles), and
  `radiantSoft` over each of the three surfaces (a chosen option card:
  Perfil's Knowledge level).
- `subtle`: `bg`, `surface`, `surface2`.
- `radiantText`, `okText`, `soonText`, `overdueText`, `unknownText`: `bg`,
  `surface`, `surface2`, and their soft fill (`radiantSoft`, `okSoft`…). A
  badge sits on any of the three surfaces, so a translucent fill (night's)
  is measured over each of them.
- `onInverse` on `inverse` and on `overdue` (the error toast; 4.53 in
  light, 6.54 in night); `onInverseMuted` on `inverse` (8.51 light, 6.48
  night, 9.56 garage); `onRadiant` on `radiantStrong` (the Android [+]).
- `bg` on `ink`: the primary button's label (16.58 light, 17.40 night,
  16.99 garage).
- `ink` on Garage's control fill (`garage.control`): an unselected chip
  (14.39 light, 13.39 night, 15.10 garage).

| Palette | Pair | PWA | Port | Worst ratio after |
| --- | --- | --- | --- | --- |
| light | White on the Android [+] | `radiant` 3.69 | fill `radiantStrong` | 4.88 |
| light | Radiant text on surfaces and `radiantSoft` | `radiant` 3.69 | `radiantText #c14019` | 4.63 |
| light | `subtle` on `bg`, `surface`, `surface2` | `#8a909a` 2.92 | `#686e79` | 4.65 |
| light | «Al día» text, incl. on `okSoft` | `ok` 3.86 | `okText #157c4c` | 4.61 |
| light | «Por vencer» text, incl. on `soonSoft` | `soon` 3.57 | `soonText #9d5e00` | 4.66 |
| light | «Vencido» text, incl. on `bg` and `overdueSoft` | `overdue` 4.25 | `overdueText #c63128` | 4.61 |
| night | `subtle` on `surface2` | `#7c828c` 4.27 | `#828891` | 4.62 |
| night | Radiant text on surfaces and `radiantSoft` | `radiant` 3.74 (on `radiantSoft` over `surface2`) | `radiantText #ec7148` | 4.62 |
| garage | `subtle` on Garage `bg` | `#9a9ca1` 2.43 | `#6a6c72` | 4.65 |
| garage | `muted` on Garage `surface3` | `#6b6e74` 4.03 | `#62656b` | 4.60 |

Each new shade keeps the role's hue and saturation and moves only its
lightness (darker on the light palettes, lighter on night) until it
reaches 4.6:1 against every background in its list. The contrast check
tests these pairs.

## Checks

Three scripts in `apps/mobile/scripts/`, adapted from Paradero (MIT; its
licence notice is in each). `pnpm check` at the repo root runs them after
the app's typecheck and lint, and CI runs it on every PR. Each failure
prints `file:line:column` (or the palette pair) and the fix.

| Script | Fails on |
| --- | --- |
| `check-tokens.mjs` | A raw color (hex, `rgb()`, `hsl()`, or a named color in a color prop) or a raw layout or type number (padding, gap, width, `borderRadius`, `fontSize`…; 0 is fine) in any file under `src/` except `src/theme/`. It reads `StyleSheet.create((theme) => …)`, its variants and inline styles, and names the token to use (`padding: 24` → `theme.space[6]`) |
| `check-contrast.ts` | A text pair from Accessibility's list below 4.5:1, or a status or brand color below 3:1 on `bg`, `surface` or `surface2`, in `light`, `night` or `garage` (`src/theme/palettes.ts`) |
| `check-strings.mjs` | Text in JSX, in shown or spoken props (`accessibilityLabel`, `title`, `placeholder`, …) or in `Alert.alert` that doesn't come from `es.json` |
