# Architecture

> This file describes how Seibi works now. Change it in the same PR that
> changes the behaviour. The reasons behind decisions live in Linear
> («Historial de decisiones»).

Domain words (Vehicle, Service, Reminder…) are defined in
[`CONTEXT.md`](./CONTEXT.md). This file says where they live in code and
which rules the code must keep.

## Overview

Seibi tracks vehicle maintenance: Services done on a Vehicle, Reminders
for what is due next, and Estimates of what it might cost. It is a
login-gated mobile app on a Supabase backend.

Seibi is moving from a PWA to a native app:

- **Today:** the PWA in `apps/app` is live and **frozen**. No new work
  lands there except exceptions the owner approves (e.g. SEI-51, Inicio
  v3). It is shut down once the native app is in both stores (SEI-49).
- **Target:** a native iOS and Android app built with **Expo + React
  Native** in `apps/mobile` (`@seibi/mobile`). Its base exists (SEI-41:
  config, builds, updates; SEI-43: i18n; SEI-44: native auth), and so do
  its data layer (SEI-53), UI kit (SEI-54) and app shell of tabs, [+] and
  placeholder screens (SEI-55); the rest of
  the Linear milestone «1 · Base nativa» and the port's screens are being
  built.

The backend does not change in the move: Supabase, the Edge Functions,
and `packages/maintenance-engine` serve both apps.

## Repo layout

pnpm workspaces (`apps/*`, `packages/*`).

| Path | Status | What it is |
| --- | --- | --- |
| `apps/app` (`@seibi/app`) | exists, frozen | PWA: Vite + TanStack Router SPA |
| `apps/mobile` (`@seibi/mobile`) | exists (base + auth + data layer) | Expo + React Native app; screens arrive with the port's tickets |
| `packages/maintenance-engine` | exists | Reminder math shared by the apps and Edge Functions |
| `supabase/migrations/` | exists | Schema, RLS, storage buckets, cron |
| `supabase/functions/` | exists | Edge Functions (Deno) |
| `CONTEXT.md` | exists | Domain glossary + English ↔ schema ↔ Spanish map |
| Turborepo (`turbo.json`) | exists | Runs `build`, `typecheck`, `lint`, `test` and `dev` across packages, and the native app's `check` (`apps/mobile/turbo.json`), with a local cache |

Shared code goes in `packages/*`, imported by direct path (no barrel
files).

pnpm uses its default isolated installs (no `nodeLinker: hoisted`); Expo
SDK 58 supports them, and Metro needs no monorepo config, so `apps/mobile`
has no `metro.config.js`. It has a `babel.config.js` only for Unistyles'
Babel plugin; isolated installs don't hoist `babel-preset-expo`, so it is a
direct dev dependency of `apps/mobile`. Apps depend on shared packages with
`workspace:*`. pnpm 11 holds back releases younger than a day
(`minimumReleaseAge`); when an install needs a fresher one (Expo patches
often are), pnpm adds that exact version to `minimumReleaseAgeExclude` in
`pnpm-workspace.yaml`.

## Stack

| Layer | Today (PWA, frozen) | Target (native) |
| --- | --- | --- |
| UI runtime | React, Vite, TanStack Router | Expo (latest SDK), React Native, Expo Router, React Compiler, New Architecture |
| Data | TanStack Query → Supabase | TanStack Query → Supabase |
| Styling | Tailwind + Radix | Unistyles 3 |
| Copy / i18n | Inline Spanish strings, Paraglide compiled | `i18next` + `react-i18next` + `expo-localization`, `es.json` |
| Auth | Supabase OAuth (Apple, Google) | Supabase, native Apple + Google |
| Push | Web Push (VAPID, `push_subscriptions`) | Expo Push Service (`push_tokens`) |
| Ship | Dockerfile, deployed by Dokploy | EAS Build + EAS Update |

## Backend

**Supabase** hosts Postgres (RLS on every user table), auth (Apple and
Google), Storage, `pg_cron`, and the Edge Functions. The hosted projects also
have Supabase's own `public.rls_auto_enable()` (the event-trigger helper,
not in any migration); a migration revokes its EXECUTE from `anon` and
`authenticated` and pins its `search_path` (SEI-47). Apps talk to Postgres
directly through the Supabase client; anything that needs a secret, a
third-party call, or a schedule runs in an Edge Function, never in an app.

### Edge Functions (`supabase/functions/`)

| Function | Does | Called by |
| --- | --- | --- |
| `vehicle-lookup` | Maintenance schedule + body type for brand/model/year/engine | app (user JWT) |
| `vehicle-render` | Starts or reuses a Model render; draws it in the background | app (user JWT) |
| `estimates` | Estimate lookup | app (user JWT) |
| `chat` | Follow-up questions scoped to the user's Vehicles | app (user JWT) |
| `reminders-daily` | Computes due Reminders and sends push (Web Push and Expo); at 14:30 reads Expo's receipts | `pg_cron`, 14:00 and 14:30 UTC (`x-cron-secret`) |
| `delete-account` | Deletes the user and everything they own | app (user JWT) |

Shared helpers live in `supabase/functions/_shared/`. Details and setup:
[`supabase/functions/README.md`](./supabase/functions/README.md).

### AI providers

- **OpenAI** — Responses API with the `web_search` tool; model from
  `OPENAI_MODEL`. Used by `vehicle-lookup`, `estimates`, `chat`.
  Its Images API draws the Model renders (`vehicle-render`).
- AI results are cached in Postgres or Storage and shared across users
  when not personal (schedules, renders, Estimates by city).
- Per-user daily limit on AI calls: `AI_DAILY_LIMIT` (default 20), tracked
  in `ai_usage`.

### Secrets

Server secrets live only in Supabase secrets: `OPENAI_API_KEY`,
`CRON_SECRET`, VAPID keys (until
SEI-49), and `EXPO_ACCESS_TOKEN` (optional; only once enhanced push
security is on in the Expo project). Never put a secret in a client env var (`VITE_*`,
`EXPO_PUBLIC_*`): those are inlined into the bundle. Client env holds only
the Supabase URL, its anon (PWA) or publishable (native) key, OAuth client
ids, and optional public keys (Sentry DSN, VAPID public key).
The native app's one build secret, `SENTRY_AUTH_TOKEN` (source map
upload), lives only in EAS environment variables with secret visibility.

### Deploy

On merge to `main`, `.github/workflows/migrate-production.yml` applies
pending migrations to production and deploys the Edge Functions.
`.github/workflows/app-pr.yml` runs lint, typecheck (PWA, native app,
shared packages), the native app's `check`, unit tests, `deno check` and
`deno test` on Edge Functions, and the PWA build on every PR, and again on each push to
`main` to refresh the Turbo cache. `.github/workflows/eas-preview.yml`
starts an EAS `preview` build, only by hand (see CI under "Native app
standards").

## Domain rules that live in code

- **Language split.** Schema, code, commits, PRs, and docs are English.
  Persisted enums use English codes (`maintenance`, `repair`, `km`);
  free text (shop, notes) is stored as typed. The UI maps codes to the
  user's language. Names per concept: `CONTEXT.md` mapping table.
- **Odometer measure** is on the Vehicle (`vehicles.odometer_measure`,
  `km` | `mi`, default `km`). Every Mileage reading uses it; there is no
  per-reading measure and no silent conversion of history.
- **Mileage writes** are enforced in the app, not in Postgres. A reading
  recorded with a Service may be any number (backfill). A standalone
  reading is dated today and must be strictly greater than the current
  odometer. An edit may set any non-negative number. Do not add an
  insert trigger on `mileage_readings`: a Service writes its reading
  first, so Postgres cannot tell a backfill from an update. The PWA keeps
  them in `apps/app/src/lib/mutations.ts`; the native app in
  `apps/mobile/src/data/mileage/rules.ts`, with unit tests.
- **Current odometer** is not stored. It is the reading with the latest
  calendar date; on ties, the highest number (`currentOdometer` in
  `@seibi/maintenance-engine/odometer`).
- **Reminders are derived, not stored**, by
  `packages/maintenance-engine` (pure TS, no I/O; exports `./days`,
  `./odometer`, `./reminders`, `./mileage-prompt`). The apps and
  `reminders-daily` (relative import, explicit `.ts` paths for Deno) use
  the same code. Only hand-written Reminders (`reminders`) and per-Reminder
  state/snoozes (`reminder_states`) are stored.
  - Due = whichever runs out first: distance or time since the last
    Service item for the task. Distance is projected from the Usage rate
    (recent readings, else Routines).
  - Status: `ok`, `soon` (within 10% of the distance interval or 30
    days), `overdue`, `unknown` (no last Service known).
  - Vehicle health = worst status among dated Reminders; `unknown` ones do
    not count (they are collected by "Completa tu historial").
- **Maintenance schedules** come from `vehicle-lookup`: intervals per
  Maintenance task **with a source URL each**, stored once per
  brand/model/year/engine in `maintenance_schedules` and reused by every
  matching Vehicle. Severe intervals are stored when the source gives
  them; the engine uses them when the Usage rate or Routines call for it.
  With no citable source, Seibi shows a general schedule labeled
  "Recomendación general, no específica de tu modelo" — never a guess
  presented as the manufacturer's.
- **Model renders are an image only.** `vehicle-render` makes one realistic
  cut-out per brand/model/year/color with OpenAI, stored in the public
  `vehicle-renders` bucket and `model_renders`; each combination is made
  once. Every car has the same angle (front to the right), scale and
  ground line, on a transparent 2:1 frame; the app draws the floor and
  the shadow. Sunburst draws a model's first paint and Flare repaints it
  for the others. A drawing is checked before it is stored (one complete
  car, the Vehicle's body type, no text) and drawn once more if it fails.
  - The function answers at once and draws in the background, 30 to 90 s.
    A render goes `pending` → `ready`, or `failed` (started again on the
    next call, up to 3 attempts). The app calls it every 20 s while it is
    pending; a render pending for 7 minutes lost its worker and is drawn
    again. Until the image exists the Vehicle shows a body-type
    silhouette.
  - Render keys start with `v2_`. Rows without it are the fal posters from
    before SEI-91: a studio image with a background, at 4:3.
  - A render is an illustration, never called a photo. Car art and paint
    presets stay as they are.
  - **Left from the 3D pipeline** (removed in SEI-48), kept until the PWA
    is shut down (SEI-49) because the frozen PWA still reads them: the
    `model_renders.glb_path` column, which nothing writes now; the
    `poster_ready` value of `render_status`, which nothing writes now (a
    render still there is moved to `ready` the next time `vehicle-render`
    sees it); and the GLBs already in the bucket, which the PWA still
    shows in 3D.
- **Navigation.** The floating dock is **Inicio · Mi flota · [+] · Avisos
  · Estimados**. [+] opens quick actions (record a Service, update
  Mileage, plan an Appointment). Service history lives in each Vehicle's
  detail. Perfil opens from the header avatar.

## Native app standards (`apps/mobile`)

The migration's order, scope and tickets are in
[`docs/PLAN.md`](./docs/PLAN.md); design rules are in
[`docs/DESIGN.md`](./docs/DESIGN.md).

- **Default:** as native as possible: system sheets, haptics and native
  controls over hand-built web-style equivalents.
- **Expo:** SDK 58, Continuous Native Generation (no `ios/` or `android/`
  in git), Expo Router with routes in `src/app/`, React Compiler, New
  Architecture (the only architecture since SDK 55), typed routes.
  Development builds (no Expo Go). Add packages with `npx expo install`.
  The first binary carries every native module the launch needs
  (`expo-image-picker` for S12, `react-native-svg`, Reanimated), so later
  JavaScript fixes can ship by OTA.
- **Variants:** one dynamic `app.config.ts`, selected by
  `EXPO_PUBLIC_APP_VARIANT` (`development` | `production`; unset means
  `production`, so an update published without it can't ship development
  behaviour; any other value fails the config). Installable side by side:

  | Variant | Name | Bundle id / package | URL scheme |
  | --- | --- | --- | --- |
  | `development` | Seibi Dev | `com.seibiapp.app.dev` | `seibi-dev` |
  | `production` | Seibi | `com.seibiapp.app` | `seibi` |

  Each variant has its own scheme so deep links open the right install.
  Only Seibi Dev registers the dev client's `exp+seibi` scheme. One EAS
  slug (`seibi`) and one project id, set once in `EAS_PROJECT_ID` at the
  top of `app.config.ts`: the project `@saulcalderon1408/seibi` on
  expo.dev (SEI-72), which EAS Build and EAS Update use. `pnpm start` /
  `ios` / `android` in `apps/mobile` run the `development` variant. Since the Sign in with Apple
  entitlement (SEI-44), `pnpm ios` (`expo run:ios`) asks for a signing
  certificate even for the Simulator; on a Mac without one, build for the
  Simulator with the `verify` skill's `launch ios`, which calls
  `xcodebuild` directly (the Simulator needs no certificate).
- **Builds:** `apps/mobile/eas.json`. Profiles `development` (dev client,
  Seibi Dev, internal), `development-simulator` (the same for the iOS
  Simulator), `preview` (internal, builds Seibi) and
  `production` (store, Seibi, `autoIncrement`). Each profile has the EAS
  Update channel and EAS environment of its name. `development` (and so
  `development-simulator`) and `preview` also set
  `EXPO_PUBLIC_TEST_SIGN_IN=1` (see Auth). Remote app versions
  (`appVersionSource: remote`). Only `com.seibiapp.app` gets an App Store
  Connect record (Apple ID `6839460333`, on the personal team
  `8C5RS8CX87`); `.dev` is for the dev client. `eas submit --profile
  production` uploads to it (`submit.production.ios` in `eas.json`).
  `ITSAppUsesNonExemptEncryption` is `false`
  (`ios.config.usesNonExemptEncryption`).
- **Updates:** EAS Update with the `fingerprint` runtime policy.
  `useOTAUpdate` (`src/hooks/use-ota-update.ts`, called by the root
  layout) checks on launch and on return to foreground, downloads, then
  offers a restart in the native alert; a declined restart applies on the
  next cold launch. It does nothing in development builds. It ships before the first store release.
  Publish with `pnpm update:preview` / `pnpm update:production` in
  `apps/mobile` (`scripts/eas-update.mjs`: `eas update` on that channel and
  EAS environment, then the update's source maps to Sentry; extra arguments
  such as `--message` go to `eas update`).
- **Errors** (SEI-45): `@sentry/react-native`, errors and native crashes
  only (no tracing, no replay, `sendDefaultPii: false`; the user is the
  account id, set and cleared by the root layout on sign-in and sign-out).
  `src/lib/sentry.ts` starts it at the root layout's module scope and wraps
  the root component. Where a build reports (`sentry-config.ts`, unit
  tested) comes from the EAS Update channel baked into the binary, because
  `preview` and `production` build the same variant: channel `preview` →
  environment `preview`, `production` → `production`; Seibi Dev, a Metro
  bundle, a build without `EXPO_PUBLIC_SENTRY_DSN` and a build with no
  channel (a local Release build, or expo-updates failing to start)
  report nothing. Release and dist are the SDK's (bundle id,
  version, build number), and the SDK adds the update id and channel to
  each event.
  - **Source maps** match their bundle by debug ID: `metro.config.js`
    (`getSentryExpoConfig`) writes the same id into each bundle and its
    map. EAS Build uploads them, and the iOS debug symbols, from the Xcode
    and Gradle steps the Sentry plugin adds (`withSentryBuild` in
    `app.config.ts`); an EAS Update uploads them with `pnpm
    sentry:sourcemaps` (`sentry-expo-upload-sourcemaps dist`), which
    `pnpm update:*` runs when `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` and
    `SENTRY_PROJECT` are in the shell (with only some, it stops before
    publishing). Debug builds never upload.
  - **No token, no upload:** without `SENTRY_AUTH_TOKEN` the plugin turns
    the upload off, so a build with no Sentry setup still succeeds. The
    plugin is applied in code, not listed in `plugins`, so its options stay
    out of the fingerprint: the token is an EAS secret that exists on the
    builder but not where `eas update` runs, and a listed plugin's options
    would give builds and updates different runtime versions.
  - **Settings:** `EXPO_PUBLIC_SENTRY_DSN` (public, in the bundle) in the
    `preview` and `production` EAS environments; `SENTRY_ORG` and
    `SENTRY_PROJECT` (plain) and `SENTRY_AUTH_TOKEN` (secret) for the
    upload, to sentry.io. A preview build's Perfil has «Pruebas»
    (`SENTRY_TESTS_AVAILABLE`): «Enviar un error de prueba» sends one
    handled error, «Forzar un cierre por error» throws an uncaught one
    (the app closes and reports it); no other build shows it.
- **Splash and fonts:** the native splash (`expo-splash-screen` in
  `app.config.ts`, SEI-56) is the logo mark on the phone's screen
  background: `#F2F4F7` with dark ticks (`splash-icon.png`), or in dark
  mode `#0E0F11` with white ticks (`splash-icon-dark.png`). It follows the
  phone, not Seibi's «Tema» (the OS draws it before JavaScript runs), and
  changing it needs a new build. It stays up until the root layout has
  loaded the fonts with `expo-font`: Archivo 300–700 and Geist Mono 400 from
  `@expo-google-fonts`. A font that fails to load does not keep the app on
  the splash. Headings use Archivo 600, the PWA's own fallback for Clash
  Display: Clash Display's licence (ITF Free Font License) allows embedding
  it in an app but forbids sharing the font file through a public
  repository, and this repo is public, so the file is not in git. How it
  joins is an open question in [`docs/PLAN.md`](./docs/PLAN.md).
- **Navigation** (SEI-55): the app shell lives in `src/app/(app)/` and
  `src/shell/`.

  ```
  src/app/
    _layout.tsx                  root Stack: Stack.Protected (app) · onboarding · (auth)/… · ui-kit
    onboarding/                  the first-run questions (S3), a Stack: one screen per step · pick · done
    (auth)/                      signed out: intro (S2) · sign-in (S1) · account-deleted
    +native-intent.tsx           seibi-dev://vehicle/<id> → Mi flota (src/shell/links.ts)
    (app)/_layout.tsx            Stack, anchor (tabs): (tabs) · actions · record-service · update-mileage · correct-reading · routine · profile-name · profile-level · profile-location · reminder · last-done · new-reminder · vehicle · data-check · garage-fixture
    (app)/vehicle/               the Vehicle form, a modal with its own Stack: new · [id]/edit · pick
    (app)/(tabs)/_layout.tsx     NativeTabs + the floating [+] drawn over them
    (app)/(tabs)/(home)/index.tsx            Inicio  (/)
    (app)/(tabs)/(fleet)/fleet.tsx           Mi flota (/fleet)
    (app)/(tabs)/(reminders)/reminders.tsx   Avisos (/reminders)
    (app)/(tabs)/(estimates)/estimates.tsx   Estimados (/estimates)
    (app)/(tabs)/(home,fleet,reminders,estimates)/   one Stack per tab: _layout · vehicle/[id] · profile
  ```

  - **Tabs.** Four `NativeTabs` (`expo-router/native-tabs`): Inicio ·
    Mi flota · Avisos · Estimados (S10 added the fourth; Estimados ships at
    launch since 2026-11-17). Liquid Glass on iOS 26 (the system draws it),
    Material 3 on Android (`surface` bar, `radiantSoft` indicator). The
    selected label and icon use `radiantText` (text contrast), the rest
    `muted`. Tabs are static; adding one is a code
    change, never a runtime toggle (it would remount the navigator). The
    bar never minimizes on scroll (`minimizeBehavior="never"`), so the [+]
    always sits right above it.
  - **A stack per tab.** The array group `(home,fleet,reminders,estimates)/` gives
    each tab its own copy of the same stack (`TabStack`,
    `src/shell/tab-stack.tsx`, after Paradero): the root under a large
    title with the avatar on the right, then `vehicle/[id]` and `profile`.
    A detail screen opens inside the tab you are in, under its bar, and
    each tab keeps its place while you visit another. Detail screens are
    never top-level routes (in Paradero that hid the tab bar).
    `unstable_settings` anchors each group to its root, so a link to a
    detail still has its list under it. Screens inside the tabs scroll in
    `TabScroll`, whose end leaves room for the [+].
  - **The [+]** (`FloatingAction`, `src/ui/floating-action*.tsx`;
    `ActionsButton` places it). NativeTabs has no slot for a button and
    doesn't let a tab's press be intercepted, so the tabs layout draws it
    over the tabs, outside them, bottom right, `size.tabBar` above the
    bottom safe area (NativeTabs can't be measured; a token per platform,
    checked on screenshots). iOS: an interactive `GlassView`
    (`expo-glass-effect`) tinted `radiant` with an `onRadiant` [+]; a solid
    `inverse` circle where Liquid Glass isn't available. Android: Material
    3's own `FloatingActionButton` from `@expo/ui/jetpack-compose`
    (`radiantStrong` with an `onRadiant` glyph, the XML drawable
    `assets/icons/add.xml`). Spoken label «Acciones rápidas». It pushes
    `/actions`.
  - **Actions sheet** (`(app)/actions.tsx`): a `formSheet` sized to its
    content, «¿Qué quieres hacer?» with «Registrar un Servicio»,
    «Actualizar Kilometraje» and «Agendar Cita», in PR #54's garage look
    (SEI-81): a two-column grid whose first action spans the row on
    `inverse`, on the `garage` palette in light and night in night. An
    action replaces the sheet with its own (`router.replace`):
    `record-service` (S7), `update-mileage` (S8) and
    `schedule-appointment` (S13). On iOS react-native-screens dismisses
    the actions sheet and presents the next one in the dismissal's
    completion, so they never stack: the native form of the PWA's
    `onExited`.
  - **Perfil** opens from the header avatar (`ProfileButton`: Google's
    picture, else initials; on iOS 26 the header seats it on its own glass
    circle) inside the current tab (S11, below).
  - **Deep links.** Everything in `(app)` is behind `Stack.Protected`:
    signed out, a link lands on sign-in (and is not replayed after
    sign-in). `vehicle/[id]` exists in all four tabs, so
    `+native-intent.tsx` sends `seibi-dev://vehicle/<id>` (or `seibi://`)
    to Mi flota, where a person would find it; other links pass through.
  - **Screens.** Inicio is the Garage, Mi flota the Fleet, Avisos the
    Reminders (S9, below), `vehicle/[id]` the Vehicle detail and `profile`
    Perfil (below).
- **First-run questions** (S3, SEI-58): the PWA's Onboarding
  (`apps/app/src/screens/Onboarding.tsx`), in `src/app/onboarding/` (one
  screen per step) and `src/onboarding/` (the decisions as plain functions
  in `flow.ts`, with unit tests; the answers so far in `state.tsx`; the
  step's frame in `step.tsx`; the answer card in `option.tsx`).
  - **Steps.** As the live PWA asks them: «¿Cómo te llamamos?»
    (`display_name`); «¿Cuánto sabes de carros?», three check questions
    (`?q=0|1|2`) and the result, which save `knowledge_level`
    (`calibrateLevel`) and offer «Prefiero otro nivel»; country and city;
    «Agrega tu Vehículo» (the Vehicle form) or «Lo agrego después». Either
    way out of the Vehicle step goes to «Se guardó tu información», which
    saves `onboarded_at` and after 2 s lets the root layout open Inicio.
    Each answer is saved when given, as in the PWA (the name and level in
    the background, the city awaited). The PWA's code also has a Routine,
    a last-maintenance and a push step that the live PWA never shows
    (since #30); the port leaves them out (decided 2026-11-17): it changes
    no behaviour, and Avisos asks for push (S9).
  - **Navigation.** A native stack, so the system's back (iOS's edge
    swipe, Android's back) returns to the step before, as the PWA's swipe
    right did; the PWA's slide between steps is the stack's own push.
    «Se guardó tu información» is a one-way door (no back swipe,
    Android's back ignored). Its save is not optimistic: a failed save
    shows the error and «Reintentar» there, where the PWA went on to Inicio
    and was sent back to the start.
  - **Look.** The `garage` palette in a `ScopedTheme`, light whatever the
    theme, with a dark status bar (a first-run screen, as Login): the
    lockup at the top, the step's category as an eyebrow (said with «paso
    N de M»), the title in the first-run style (`heroType`), white answer
    cards with a round mark, black pills (`Button` `inverse`), the dots
    under the buttons, which ride on the keyboard (`FormLayout` with
    `divider={false}`).
- **Inicio** (S4, SEI-59): the PWA's Garage v3 without the 3D branch, in
  `src/home/` (`garage.tsx`, `stage.tsx`, `ticker.tsx`; the decisions as
  plain functions in `garage-logic.ts`, with unit tests). The route
  (`(home)/index.tsx`) reads `useGarage`, `useProfile` and
  `useActiveVehicle` and passes them to `Garage` as props.
  - **Header.** The large title is the greeting for the time of day
    (`greeting()`; the tab stays «Inicio»), with the avatar beside it.
  - **Palette.** `garage` in a `ScopedTheme` in light; the night theme in
    night (Garage is not art-directed for night). The stage's colours are
    the theme's `garage` group (`palettes.ts` → `garageStage`), its
    gradients `backgroundImage` strings built in `src/theme/garage.ts`
    (React Native 0.88 draws CSS linear and radial gradients natively;
    Unistyles converts them on a theme change). The paint presets and the
    paint → accent rule (OKLCH, the PWA's maths) are there too, with a test
    that pins every preset's accent to the PWA's.
  - **Carousel.** The Vehicles are pages of a native horizontal paging
    `ScrollView`: the page follows the finger and settles where the
    platform settles it; `onMomentumScrollEnd` picks the active Vehicle.
    The arrows step and wrap, as the PWA's. For VoiceOver and TalkBack the
    pager is one `adjustable` element («Tus Vehículos», value «<Vehículo>,
    N de M», increment and decrement), as a system page control is; the
    current page's name is a button that opens the Vehicle; other pages
    are hidden from the accessibility tree. No new native module.
  - **The Vehicle.** The poster is downloaded once into `expo-image`'s
    disk cache (`Image.prefetch`, then `Image.getCachePathAsync`) and
    drawn from that file with `react-native-svg`, under the PWA's radial
    mask (opaque to 72 % of the ellipse, clear at its edge): React Native
    views can't be masked, and on iOS a blend mode on a parent doesn't
    blend its children as one group, so painting the edges over failed on
    the screenshots. In light the masked poster multiplies into the floor
    (`mixBlendMode`). Without a poster (none, `pending`, or a failed load)
    the paint-coloured `Silhouette` stands on the floor with its contact
    shadow and a faded reflection.
  - **Mileage and Estado.** The odometer is the screen's big number
    (Archivo 300 at 52 pt, `garageType` in `tokens.ts`); its digits roll
    to a new value with Reanimated layout animations (`Ticker`), never on
    mount. The hint under it comes from the engine's `mileagePrompt`.
    «Actualizar» opens `/update-mileage` with the Vehicle's id (S8 reads
    it). «Estado» shows up to four known, unsnoozed Reminders, overdue
    first, with «Todo al día» or «N por atender»; a card opens the
    Reminder's detail (S9, `onOpenReminder`). «N por atender» is a button
    (PR #54, SEI-80) that opens the Vehicle detail on Mantenimiento with
    `focus=overdue` when anything is overdue, else `focus=soon`
    (`statusFocus`, `onOpenStatus`); «Todo al día» stays text.
    «Completa tu historial» (the unknown tasks, S9's `HistoryCard`)
    follows «Estado».
  - **Próximos** (PR #54's Agenda, SEI-80): the Vehicle's upcoming
    Appointments and open hand-written Reminders in one list, soonest
    first (`agendaItems`; an Appointment before a Reminder on the same
    day): a calendar or bell tile, «<Taller or Recordatorio> · <día>»
    and how far it is (`relativeDays`). An Appointment without a Shop is
    «Cita en el taller». A row opens the Vehicle detail; hidden when
    empty.
  - **Empty.** «Sin Vehículos todavía»; «Agregar mi Vehículo» opens
    `/vehicle/new`, S5's Vehicle form. The button follows the line
    under the stage instead of sitting pinned above the tab bar as in the
    PWA, because the floating [+] holds that corner.
  - **Sample screen.** Seibi Dev only: `seibi-dev://garage-fixture`
    (`?case=empty`), the same `Garage` drawn from two sample Vehicles
    derived by the engine (`src/home/dev/`, required behind
    `EXPO_PUBLIC_APP_VARIANT` like the data check). It shows what the
    shared test account can't: paging, a missing poster, the cards,
    «Próximos» and the empty state. It writes nothing to seibi-dev.
- **Mi flota** (`(fleet)/fleet.tsx`, S5, SEI-60; the garage look of PR
  #54, SEI-82): the PWA's Fleet, in the `garage` palette in a
  `ScopedTheme` in light and the night theme in night, as Inicio. A
  FlashList of cards (`src/vehicle/fleet-card.tsx`), each one pressable:
  the Model render or the silhouette in the Vehicle's paint on the garage
  control's fill, name and year, Plate and current odometer, and its
  health as a line, no pill (`FleetHealth`, `fleetHealth`): a red dot and
  «Vencido» or «Pronto» in the alert tone, «Al día» or «Sin datos» muted.
  The Vehicle Inicio shows comes first (a house icon),
  then by urgency (`byUrgency`). From the first time the fleet has two or
  more Vehicles the header gets the system search bar (`Stack.SearchBar`;
  at the bottom on iOS 26) and the list the «Todos · Requiere atención ·
  Al día» chips; the bar then stays mounted (its text cleared) if the
  fleet drops to one while the screen is open, because Android's native
  SearchView loses its `onChangeText` when removed and re-added. Search
  matches every typed word against make, model, year, Plate (with or
  without its dashes) and trim, ignoring accents and capitals
  (`src/vehicle/search.ts`). «Tu flota está vacía» with no Vehicle, «Sin
  resultados» when nothing matches. A card opens `vehicle/[id]` in this
  tab; its «…» menu (`MenuButton`) opens «Editar Vehículo» or withdraws
  it. «Agregar» opens `/vehicle/new`.
- **The Vehicle form** (`src/vehicle/vehicle-form.tsx`, `VehicleForm`):
  one component for adding and editing, with the routes that host it:

  | Route | Opens | Who opens it |
  | --- | --- | --- |
  | `/vehicle/new` | «Agregar Vehículo», empty; saving closes it | Mi flota's «Agregar» and Inicio's empty state |
  | `/vehicle/<id>/edit` | «Editar Vehículo» with «Retirar de mi flota»; saving or withdrawing closes it | Mi flota's menu; S6's Vehicle detail with the id alone |
  | `/vehicle/pick?kind=brand\|year\|model` | The make, year or model picker, pushed inside the modal | The form's fields only |

  `vehicle` is a `modal` in `(app)`'s stack (a page sheet on iOS) with a
  stack of its own, so the pickers push inside it. The form is a
  `FormLayout` (the save button rides the keyboard); leaving with unsaved
  input asks first (`usePreventRemove`, the native alert). Its rules are a
  Zod schema (`src/vehicle/form-schema.ts`, the PWA's checks: make,
  model, year 1950 to next year, a whole odometer) that names the first
  failing field with an `InputError`; the mutation checks them again.
  Make and model come from NHTSA vPIC (`src/data/vpic/`; «Kia» and
  «KIA» are one make, case-insensitively), on a search screen with the
  system search bar (`PickerList`, a FlashList): popular makes first,
  and «Usar “…”» takes what was typed when vPIC doesn't list it (Hilux,
  NP300), as the PWA's Combobox did. The picker hands its choice back
  through `src/vehicle/picker-channel.ts`, not a context, so the form
  works in any screen. Paint is the 13 presets (`theme.art.paint`).
  The odometer measure can't change once the Vehicle has readings.
  `+native-intent.tsx` leaves `vehicle/new` and `vehicle/pick` alone.
  The first-run questions render the same `VehicleForm` in their own step
  (`firstRun`: their black pill, their heading and «Lo agrego después»
  through `header` and `footerExtra`, and the pickers pushed at
  `/onboarding/pick` inside their stack, since the Vehicle modal is in
  `(app)`). Both picker routes re-export `src/vehicle/pick-screen.tsx`.
- **Withdraw and restore.** `useWithdrawWithConfirm`
  (`src/vehicle/use-withdraw.ts`, for S6 too) asks with the native alert
  («Retirar <Vehículo>», how long its record is and how many Services it
  has, 30 days to restore), then sets `deleted_at`. Withdrawn Vehicles
  stay restorable for 30 days (`withdrawnDaysLeft`, counted up); Mi
  flota lists them under «Ver Vehículos retirados (n)», the last
  withdrawn first, each with «Restaurar».
- **Detalle del Vehículo** (S6, SEI-61): `vehicle/[id]` (in each tab's
  stack, `src/vehicle-detail/vehicle-detail.tsx`) opens from Mi flota's
  card, Inicio's stage and the `seibi-dev://vehicle/<id>` deep link. A
  `?tab=` param (`mantenimiento` default, `historial`, `uso`, `datos`)
  names the tab and switches with `router.setParams`; `?focus=overdue`
  or `soon` (Inicio's «N por atender»; anything else is ignored,
  `detailFocus`) scrolls Mantenimiento to that group once the Vehicle
  has loaded, once. The screen is on the garage palette in light, as
  Inicio (PR #54). The header edits (`vehicle/<id>/edit`), the hero
  reuses the art Inicio's stage extracts (`src/vehicle/vehicle-art.tsx`),
  and the three tiles (PR #54, SEI-80) all tap: Kilometraje (its number
  big and light, the unit under it) opens update-mileage; Estado (the
  status word, red when overdue or soon, and «N por atender» or «Al
  día») switches to Mantenimiento and scrolls to the Vehicle's health
  group; Uso (per week) switches to Uso and scrolls to «Rutinas
  semanales». The scroll puts the section 16 pt under the header: the
  section is measured in the scroll content (`measureLayout`) and the
  header's height read from a safe-area provider of the screen's own
  (iOS's header is see-through). Mantenimiento carries the
  schedule banner («Buscar plan del fabricante» runs
  `useRefreshVehicleData`) and the Vencido/Pronto/Al día Reminder groups;
  «Completa tu historial» above them; a row opens the Reminder's detail
  (S9). «Citas y recordatorios» lists the Appointments with «Marcar
  hecho» and «Cancelar» (S13, below) and the hand-written Reminders with
  «Hecho» and the bin (a native confirm); «Agendar Cita» opens
  `schedule-appointment` and «Recordatorio» `new-reminder`, both for this
  Vehicle. Historial groups the Services by month as
  the PWA's expandable cards (lines, Taller, notes, «Editar», «Quitar»
  with its confirm; «Factura» opens the invoice, S12 below), stats «Servicios» and
  «Gastado este año», and the last 8 readings, each opening the
  `correct-reading` sheet (`src/vehicle-detail/correct-reading-form.tsx`),
  which fixes a reading's number without moving its date. Uso shows the
  estimate and the weekly Routines, edited in the `routine` sheet
  (`src/vehicle-detail/routine-form.tsx` on `useSaveRoutine`/
  `useDeleteRoutine`). Datos lists the Vehicle's rows, the plan's sources
  (opened with `expo-web-browser`) and «Retirar de mi flota»
  (`useWithdrawWithConfirm`). A missing id explains itself and offers «Ir
  a Mi flota». The pure logic — grouping, totals, sorts, banner variant —
  lives in `src/vehicle-detail/detail-logic.ts`, unit-tested.
- **Registrar un Servicio** (S7, SEI-62): the PWA's Service sheet as a
  `formSheet` route, `record-service` (`src/service/service-form.tsx`).
  Its params
  are `?vehicleId=` (pre-picked Vehicle, no picker), `?serviceId=` (edit
  that Service), `?tasks=` (pre-checked
  Maintenance tasks) and `?appointmentId=&shop=` (the Appointment it
  completes, with its Shop filled in). It opens from the [+] actions
  sheet, the Vehicle detail's Historial, a Reminder's «Ya lo hice» and an
  Appointment's «Hecho».
  - **Rules.** The draft's Zod schema and the payload builder live in
    `src/data/service/form.ts` (unit-tested in `form.test.ts`), the final
    checks in `src/data/service/rules.ts` (`validateService`). The order,
    as the PWA runs it: the reading first (`service_reading_required`),
    then the cost texts (`cost_invalid`; per line when «Costo por línea»
    is on, else the total), then `validateService`: the date, the
    odometer, at least one task or named line (`service_items_required`),
    the total. Two differences from the PWA: unreadable cost text fails
    with `cost_invalid` where the PWA saved an empty cost, and a null
    reading can never reach the payload (the builder throws, never a 0).
  - **Saving.** `useSaveService` (`src/data/service/mutations.ts`) writes
    the `mileage_readings` row first and then the `services` row pointing
    at it — no trigger on `mileage_readings` — then the `service_items`.
    Editing updates the same rows; withdrawing sets the Service's
    `deleted_at` and always keeps its Mileage reading.
  - **Unsaved changes.** Unlike the PWA, the sheet asks before closing
    with unsaved input (the `FormLayout` rule in DESIGN.md): the guard is
    `usePreventRemove`, driven by `repeat()` so a fast close after typing
    still asks «¿Descartar los cambios?». A clean sheet closes with no
    prompt.
  - **Invoice photo** (S12, SEI-67). «Factura o recibo» at the end of the
    form (`src/service/invoice-field.tsx`): «Adjuntar foto» is a
    `MenuButton` with words (the system menu) offering «Tomar foto» and
    «Elegir de la galería» (`expo-image-picker`, in the binary since the
    first build). The picker compresses (JPEG at 60 %, `Compatible`
    representation on iOS, so no HEIC); no image library is added. The
    camera asks for its permission; denied, a native alert explains it and
    offers «Elegir de la galería» and «Abrir Ajustes». The library is the
    system photo picker, which needs no permission; if it fails while the
    phone reports photo access denied, the same alert offers the camera.
    Which picture the form shows (the new photo's file, a signed link to the
    saved one, a PDF icon) is `invoicePreview`. The draft holds the
    invoice as `none`, `saved` (the Service's) or `new` (a photo), and
    `invoiceWrite` (`src/data/service/invoice.ts`, unit-tested) turns it
    into what saving does: upload, clear, or both. Files go where the PWA
    puts them, so either app shows the other's: the private
    `service-invoices` bucket, `<user id>/<service id>/factura-<ms>.<ext>`
    (`invoicePath`; the bucket's RLS checks the first folder), at most
    10 MB (`invoice_too_large`). `useSaveService` uploads first, giving a
    new Service its id in the app (`expo-crypto`'s `randomUUID`), so a
    failed upload saves nothing and «Guardar» again can't record it twice
    for it. `services.invoice_path` is written with the Service's other
    fields; if that write fails, the new file is deleted again. The file the
    Service stops pointing at (replaced or removed) is deleted last, where
    the PWA left replaced files behind (`DELETE_UNUSED_INVOICES` in
    `invoice.ts` switches that off; it awaits the owner's OK). Historial's «Factura» opens
    the `invoice?serviceId=` modal (`src/service/invoice-viewer.tsx`): the
    photo fitted to the screen (pinch to zoom on iOS) from a signed link
    that lasts five minutes (`useInvoiceUrl`, `src/data/service/queries.ts`),
    or «Abrir PDF» in the system browser for a PDF the PWA took. Invoice
    images stay in `expo-image`'s memory cache only, never on disk.
  - **The Vehicle's list.** The PWA's expandable Service card — lines
    with part brand, part number and cost, Taller, notas, «Quitar» —
    lives in Detalle del Vehículo's Historial (S6, SEI-61), which
    replaced the stop-gap `src/service/vehicle-services.tsx`.
- **Actualizar Kilometraje** (S8, SEI-63): the PWA's Mileage sheet as a
  `formSheet` route, `update-mileage` (`src/mileage/mileage-form.tsx`,
  logic in `src/mileage/mileage-logic.ts`). Its only param is
  `?vehicleId=` (Inicio's «Actualizar»); the [+] actions sheet opens it
  with none and the active Vehicle is used, then the first — with no
  Vehicles it shows the same empty state as the Service form. The sheet
  keeps the PWA's order: the context line («Yaris 2015 · último: 52,000
  km · hace 4 días»), the Vehicle picker with two or more, the reading
  field (digits only, leading zeros dropped, 7 digits max, the current
  odometer as placeholder, the Vehicle's measure), the «+100 · +500 ·
  +1,000» chips and «Guardar», which names the number once typed.
  `useAddReading` writes a `mileage_readings` row dated today through
  `standaloneReading`, so it must be strictly above the current odometer
  (`reading_not_above_current`); an empty field fails with
  `reading_required`. Closing with a number typed asks «¿Descartar los
  cambios?» (`usePreventRemove` + `repeat()`, the `FormLayout` rule).
- **Perfil** (S11, SEI-66): the PWA's Perfil (as of `6e3b818`, the
  port's reference; Historial de decisiones in Linear, with PR #54's garage
  palette since SEI-81: `garage` in light, night in night, as Inicio)
  without its «Planes» card (Seibi One replaces it in the launch redesign, SEI-104), in `src/profile/`
  (`profile-screen.tsx`, `profile-sheets.tsx`; the decisions as plain
  functions in `profile-logic.ts`, with unit tests). The route
  (`(home,fleet,reminders,estimates)/profile.tsx`) renders `ProfileScreen`.
  - **Card.** Google's picture or the initials on `inverse`
    (`size.profileAvatar`), the name (`profiles.display_name`, else the
    account's name, else the email; `headerName`) and the email; spoken as
    one element.
  - **«Tú».** «Cómo te llamamos», «Nivel de conocimiento» and «Ubicación»
    each push their own `formSheet` route in `(app)`: `profile-name` (one
    field, 60 characters; empty saves as none), `profile-level` (the four
    levels as option cards, the chosen one on `radiantSoft` with a
    `radiant` ring; a tap saves and closes, so it has no `FormLayout`) and
    `profile-location` (country, El Salvador when none is saved, and city,
    80 characters). The limits are `NAME_MAX` and `CITY_MAX` from
    `src/onboarding/flow.ts`, shared with the first-run questions. All
    three fit their content (the sheet rule in UI kit, below). They save through `useUpdateProfile`
    (optimistic, rolled back on failure) and close once the save lands, as
    the PWA's sheets; a failed save shows its message in the sheet. Unlike
    the PWA, the name and location sheets ask «¿Descartar los cambios?»
    before closing with new input (`useUnsavedGuard`, the `FormLayout`
    rule; `unsaved` ignores spaces at the ends). A sheet opened before the
    profile has loaded waits for it, or shows «Reintentar».
  - **«Preferencias».** «Notificaciones de avisos» is the PWA's switch
    (SEI-47, Push below): on when the phone allows push and
    `profiles.notifications_enabled` is on. On shows the system prompt
    when the phone still can, registers this phone and saves
    `notifications_enabled`; off deletes this phone's token and turns
    `notifications_enabled` off (for every device, as in the PWA). Once
    the phone was told no for good it is disabled with «Bloqueadas en la
    configuración de tu teléfono.»; otherwise it says «Te avisamos cuando
    se acerque un mantenimiento.». «Tema» is the control
    above (Theme preference). In Seibi Dev a `theme-check` line under it
    reads the active theme for the `verify` flows.
  - **«Legal y ayuda».** «Términos de uso» and «Política de privacidad»
    open `openLegal()` (Legal pages, under Auth); «Escríbenos» opens
    `mailto:hola@seibiapp.com` (`CONTACT_EMAIL` in `src/lib/legal.ts`)
    with `Linking`, and a toast gives the
    address when no mail app answers (the iOS Simulator has none).
  - **Account.** «Cerrar sesión» and «Eliminar mi cuenta» are SEI-44's
    `signOut()` and `deleteAccount()` (Auth below), the deletion behind
    the native alert, where the PWA asked to type «ELIMINAR» (decided
    2026-11-17, Historial de decisiones in Linear). «Eliminar mi cuenta» is the
    kit's `ghostDanger` button, the PWA's ghost button with red text. Under them,
    «Seibi · <version>» (`expoConfig.version`), and in Seibi Dev the
    «Desarrollo» links to the data check and the UI kit.
- **Avisos** (S9, SEI-64): the PWA's Avisos (as of `6e3b818`), in
  `src/reminders/` (`avisos-screen.tsx` and the pieces it shares with the
  Vehicle detail and Inicio: `reminder-row.tsx`, `history-card.tsx`,
  `manual-reminder-row.tsx`; the decisions as plain functions in
  `avisos-logic.ts`, with unit tests). The route
  (`(reminders)/reminders.tsx`) renders `AvisosScreen`.
  - **Which Vehicle.** The one Inicio shows (`useActiveVehicle`, shared
    with it). When another Vehicle has something pending, a line over it
    names the most urgent («Corolla · 2 por atender · y 1 más») and
    unfolds to every other Vehicle, a tap switching to it.
  - **Groups.** `groupReminders` splits the engine's Reminders: overdue,
    soon and ok (not snoozed, soonest expected first), «Pospuestos»
    (snoozed, unknown ones aside) and unknown. The first card holds the
    overdue ones, the upcoming Appointments with «Hecho» (S13, below), the open
    hand-written Reminders with «Hecho», and «N tareas sin fecha», which
    unfolds «Completa tu historial» under the groups; with none of those
    due it says «Nada pendiente». «Por vencer» (always), «Al día» and
    «Pospuestos» (when not empty) are folded cards with their count. Every
    status has its words, never colour alone. The Vehicle's header says
    «N por atender» (a red dot, in the alert tone), «Sin datos» or «Al
    día» (muted) (`vehicleBadge`), no pill.
  - **Look** (PR #54, SEI-82): Inicio's, the `garage` palette in a
    `ScopedTheme` in light and the night theme in night; Vehicle
    pictures sit on the garage control's fill.
  - **Sheets** (`formSheet` routes in `(app)`):

    | Route | Opens | Who opens it |
    | --- | --- | --- |
    | `/reminder?vehicleId=&task=` | The Reminder's detail: status in words and the share of the interval used, the task's description (when the Knowledge level explains, or nothing is known), «Frecuencia», «Última vez», «Toca a los», «Fuente» with up to three links (`expo-web-browser`); «Ya lo hice: registrar Servicio» (replaces it with `record-service?tasks=`), «Decir cuándo fue la última vez» (unknown), «Agendar» (replaces it with `schedule-appointment?tasks=`), «Posponer 7/30 días» (overdue or soon) or «Reactivar aviso» (snoozed). Sized to its content; PR #54's garage sheet (SEI-81): a white panel on the `garage` palette in light (night in night), `SheetTitle`, the bar in the status's colour (`unknown` grey while snoozed) | Any Reminder row, Inicio's «Estado» cards |
    | `/last-done?vehicleId=&task=` | «¿Cuándo fue “…”?»: five rough ranges (months back from today, `addMonths`), the exact day with the odometer then, «Tengo la factura» (`record-service`) or «No sé». It writes `reminder_states` (`rememberedPatch`, `DONT_KNOW_PATCH`), not a Service. Sized to its content | «Completa tu historial»'s chips, the detail |
    | `/new-reminder?vehicleId=` | «Nuevo Recordatorio»: a Vehicle picker with two or more, what to remember, the day (today to start: a native picker has no empty value), notes. The rules are `manualReminderRow` (`src/data/reminder/rules.ts`). Sized to its content | Avisos' «Nuevo», the Vehicle detail's «Recordatorio» |

    Snoozing writes `snoozed_until` = today + 7 or 30 (`snoozePatch`);
    every write goes through `useGarageMutation`, so the tab under the
    sheet shows it when the sheet closes. A Service recorded for a task
    still clears its snooze and «No sé» (`useSaveService`).
  - **Push card.** «Recibe los avisos en tu teléfono» (`push-card.tsx`):
    «Activar» shows the system prompt and registers this phone (Push
    below), then saves `notifications_enabled` and toasts «Notificaciones
    activadas». As in the PWA it shows only while the prompt can still
    appear (`showPushCard`), and hides once
    `profiles.notifications_enabled` is off.
  - **«¿Cuánto cuesta?»** in the detail closes it and opens Estimados on
    that Vehicle and task (`router.dismissTo('/estimates?vehicle=&task=')`),
    which asks for the Estimate on arrival, as the PWA. It sits beside
    «Agendar», as in the PWA.
    Unlike the PWA, deleting a hand-written Reminder asks first.
- **Agendar una Cita** (S13, SEI-68): the PWA's AppointmentForm (as of
  `6e3b818`) as the `formSheet` route `schedule-appointment?vehicleId=&tasks=`
  (`src/appointments/appointment-form.tsx`), tall (`[0.92]`) as the PWA's:
  its chips make it longer than the screen. It
  opens from the [+], the Vehicle detail's «Agendar Cita» and a Reminder's
  «Agendar». The Vehicle (a picker with two or more; else the one Inicio
  shows), the day (the native picker from today on; it opens on today,
  since a native picker has no empty value), «¿Para qué es?» (14 task
  chips, `taskChoices` in `appointment-logic.ts`: the tasks it was opened
  for, then the Vehicle's overdue and soon ones, then the common ones;
  unlike the PWA the opened-for task always shows), «Taller» and «Notas».
  The rules are `appointmentRow` (`src/data/appointment/rules.ts`): a day
  is required, a new Appointment is today or later, blank Shop and notes
  save as null. «Upcoming» is `deriveVehicle`'s `upcomingAppointments`:
  today on, not canceled, no Service. The rows live in
  `src/appointments/appointment-row.tsx`: Avisos' «Cita · <Taller>» with
  «Hecho», the Vehicle detail's tasks · day · Shop with «Marcar hecho» and
  «Cancelar». «Hecho» opens `record-service?appointmentId=` with the
  Appointment's tasks and Shop; `useSaveService` sets the Appointment's
  `service_id`. «Cancelar» sets `canceled_at`; unlike the PWA it asks
  first with the native alert, as deleting a hand-written Reminder does.
  Closing the form with changes asks «¿Descartar la Cita?». Editing an
  Appointment has no screen, as in the PWA; Inicio's «Próximos» (#54's
  Agenda, SEI-80) lists them and opens the Vehicle detail.
- **Estimados** (S10, SEI-65; its chat SEI-69): the PWA's Estimados (as
  of `6e3b818`), in `src/estimates/` (`estimates-screen.tsx`,
  `estimate-panel.tsx`, `estimate-card.tsx`, `location-gate.tsx`,
  `chat-panel.tsx`; the decisions as plain functions in
  `estimates-logic.ts` and `chat-logic.ts`, with unit tests). The route
  (`(estimates)/estimates.tsx`) renders `EstimatesScreen`. Data:
  `useRequestEstimate` and `useEstimateHistory` (`src/data/estimate/`),
  `useChat` and `useSendChat` (`src/data/chat/`).
  - **Look** (PR #54, SEI-82): Inicio's, the `garage` palette in a
    `ScopedTheme` in light and the night theme in night.
  - **The switch.** Under the Vehicle line, «Estimar precio / Chat de
    Seibi» (`mode-switch.tsx`, a radio group «Modo»): the two options
    with their icon on the garage control's fill, the chosen one inverse,
    stacked at accessibility text sizes; on «Estimar precio» when the screen
    opens. Both panels sit behind the location card below. The switch
    remounts the screen's scroll: the chat lays out its own (below).
  - **Which Vehicle.** The one Inicio shows (`useActiveVehicle`), unless
    `?vehicle=` names another. The line over the form names it with «N por
    atender» or «Al día»; with two or more it unfolds the others, most
    urgent first, and a tap switches Estimados and Inicio. No Vehicle:
    «Agrega un Vehículo» (`/vehicle/new`). A new `?vehicle=`/`?task=`
    starts the screen over, as the PWA's route key did.
  - **Location.** The `estimates` function prices in the profile's country
    and city (`profile_location` without them), so with no country the form
    is replaced by «¿Dónde está tu Vehículo?» (country, city, «Guardar
    ubicación» through `useUpdateProfile`). A profile that failed to load
    shows «Reintentar» instead, so the card never saves over a location.
  - **Asking.** «¿Qué quieres cotizar?» (three characters at least,
    `canAsk`) or a task chip: the Vehicle's overdue and «Por vencer» tasks
    first, with their dot (spoken «vencido» or «por vencer»), then the
    PWA's popular ones, eight at most (`suggestedTasks`); the chips are
    disabled while a request runs. It sends `{ vehicleId, taskCode }` or
    `{ vehicleId, query }` (`estimateRequest`). Unlike the PWA, the field
    sits at the top: pinned above the tab bar, the floating [+] would cover
    its button. `?task=` asks for that task once on arrival («¿Cuánto
    cuesta?» in a Reminder's detail), and not again when the Vehicle
    changes.
  - **Waiting and errors.** The question shows as a bubble, then a line
    with a spinner that moves through «Buscando precios en tu zona…»,
    «Comparando fuentes…» and «Ordenando los resultados…», one every 4.5 s
    (`waitingStep`), announced as busy. A failure shows its `errors.<code>`
    message: `ai_limit` (429, the per-user `AI_DAILY_LIMIT`) says
    «Llegaste al límite de consultas de hoy. Vuelve mañana.».
  - **Result.** The Vehicle and place, the job, then either the summary of
    what is missing (`found: false`) or the independent shop and dealership
    totals («Sin datos» when null), the economy parts, original parts and
    labour that have a range (`priceRows`), the summary, «Suele incluir»
    and «Qué mueve el precio». Then the confidence (three bars and its
    words), up to five sources in the in-app browser (`expo-web-browser`,
    as the Vehicle detail's) and «Estimado, no presupuesto». Dollars come
    from `formatUsdRange` (no `currencyDisplay`: Hermes ignores it). The
    card rises in (`motion.estimate`; still with Reduce Motion). It ends
    with «Preguntar», which switches to the chat.
  - **«Consultas anteriores».** The chosen Vehicle's last six (from the
    person's last 20 requests, once per Estimate and Vehicle, the same
    `estimate_requests` the PWA lists), with the independent total or «Sin
    rango» and the day; a tap shows that result again without a new call.
    Hidden while a request runs.
  - **Cost.** Each new Estimate spends one of the day's AI calls; the
    function caches an Estimate 30 days per model, engine, job and city, and
    a cached one costs nothing (it still records the request).
  - **Chat de Seibi** (SEI-69): follow-up questions about the person's
    Vehicles, the PWA's ChatPanel. A line names the Vehicle and what to
    ask; an empty thread offers three questions (everyday ones, or specific
    ones from Knowledge level intermediate up: `starters`), a tap sending
    one. The thread is the person's one thread for every Vehicle, oldest
    first: the latest 100 `chat_messages` (the PWA read the oldest 100, so
    a long thread stopped growing). The person's bubbles show what they
    typed; Seibi's, without links (`plainText`), with up to three sources
    in the in-app browser. «Cómo usamos la IA» opens the Terms.
    - **Sending.** «Enviar» takes 2 to 1,000 characters (`canSend`; the
      field stops at 1,000) and sends `{ message, vehicleId }`
      (`chatRequest`) to the `chat` Edge Function, which scopes the answer
      to that Vehicle and maintenance (an off-topic question is declined
      by its prompt), saves the question and the answer, and returns both
      rows (`chatResponse`, Zod). They join the cached thread
      (`replyMessages`, `withReply`); there is no refetch. The function
      answers whole, not in parts (no streaming), so the question shows at
      once with three pulsing dots, «Seibi está escribiendo», until the
      answer arrives. A failure shows its `errors.<code>` message under the
      thread (`ai_limit`: the same daily limit and words as Estimados) and
      puts the question back in the field. The question on its way is the
      mutation's own (`usePendingQuestion`, `chatKeys.send`), so a trip to
      «Estimar precio» and back still shows it and still blocks a second
      question until the answer arrives.
    - **The keyboard and the [+].** The chat is the one screen in the tabs
      with a pinned field, so it doesn't use `TabScroll`: the thread is a
      `KeyboardChatScrollView` and the field a `KeyboardStickyView`
      (react-native-keyboard-controller's chat recipe). At rest the field
      sits level with the floating [+] (`actionsButtonBottom`) and leaves it
      the bottom right corner; with the keyboard up it rides a small gap
      above the keyboard, takes the whole width (the [+] is behind the
      keyboard) and the thread lifts with it, so the keyboard covers
      neither the field nor the last message. A new message scrolls the
      thread to its end.
    - **VoiceOver and TalkBack.** Sending announces «Seibi está
      escribiendo» (the dots are a busy progress bar); the answer is
      announced when it arrives («Seibi respondió: …»), and so is a
      failure (`announceForAccessibilityWithOptions`, queued).
    - **Cost.** Every question spends one of the day's AI calls; nothing
      is cached.
  - **Not here.** The card's «Agendar» (the Reminder detail has one).
- **Styling:** Unistyles 3 (`react-native-unistyles` on
  `react-native-nitro-modules`; SEI-42's spike proved it on SDK 58 on both
  platforms). The theme lives in `src/theme/`, values from
  `docs/DESIGN.md`:
  - `palettes.ts`: every colour and shadow as plain data, with no imports,
    so the contrast check reads it with Node. Palettes `light`, `night`
    and `garage` (Inicio v3's light palette).
  - `tokens.ts`: spacing (`space[n]` is `n × 4`), radius, the type scale,
    the font families, and the UI kit's sizes, opacities, motion timings,
    `largeTextScale` and `maxIconScale`.
  - `unistyles.ts`: builds the themes and calls `StyleSheet.configure`. The
    app entry `index.ts` imports it right after Expo Router's entry, so it
    runs before any `StyleSheet.create`; `babel.config.js` adds Unistyles'
    plugin for `src/`.

  Themes are `light`, `dark` (the night palette: Unistyles reserves those
  two names for following the system) and `garage`, for a subtree in a
  `ScopedTheme`. A theme change updates styles natively without
  re-rendering React; only components that call `useUnistyles()`
  re-render. For that, Expo Router's `adaptiveColors` is off
  (`app.config.ts`): by default it re-renders every screen on a
  colour-scheme change, for its own `Color` API, which Seibi doesn't use.
  Components style with `StyleSheet.create((theme) => …)` and
  role names (`theme.colors.surface`, `theme.space[4]`), never raw colours
  or sizes, and express visual states as variants (`styles.useVariants`).
- **UI kit** (`src/ui/`, SEI-54): the components every screen uses (list
  and rules in `docs/DESIGN.md` → Components). Screens compose them and
  write no styles the kit already has. `UIProvider` wraps the root layout:
  `GestureHandlerRootView`, `react-native-keyboard-controller`'s
  `KeyboardProvider`, and the `sonner-native` toaster. Selects, switches,
  menus and date pickers are `@expo/ui` controls; what differs per
  platform lives in `native-controls.ios.tsx` and `native-controls.tsx`
  (`@expo/ui/swift-ui` can't load on Android). Forms use `FormLayout`
  inside an Expo Router `formSheet` route. Helpers for numbers and dates
  in es-SV are in `src/lib/number.ts` and `src/lib/date.ts`. Two React
  Native 0.88 Android bugs shape the kit: text with a `lineHeight` can
  lose its last line (so `Text` hangs a thin space after its words), and a
  rounded view that Fabric flattened (no fill at mount) is drawn square
  when a fill appears (so rounded views that change fill keep a native
  view from mount). Both are in `docs/DESIGN.md`
  (Type → Text that fits; Spacing and radius → Corners on Android).
  - **Sheets and the keyboard** (SEI-76). A form sheet fits its content
    (`sheetAllowedDetents: 'fitToContents'`); only the Service form and
    «Agendar Cita», longer than the screen (the PWA's `tall` sheets), take
    a fixed `[0.92]`. The native sheet keeps its
    content above the keyboard by itself: on Android react-native-screens
    raises the whole sheet, on iOS UIKit grows it to full height with the
    content at its top. So `FormLayout` must not move by the whole keyboard
    as well; doing both pushed the content out of the sheet (Android) or
    left it blank with «Guardar» gone (iOS). `(app)`'s stack passes
    `sheetScreenLayout` as its `screenLayout`, which tells each
    `formSheet` route it is one; there `FormLayout` measures the room
    above the sheet and lifts the action bar, and scrolls the focused
    field, only by what the keyboard still covers (`src/ui/sheet-keyboard.ts`).
    A sheet that fits above the keyboard doesn't move inside at all; a
    tall one makes up the rest. Full-screen forms keep riding the whole
    keyboard. Another stack that fills the window and presents form sheets
    passes `sheetScreenLayout` too; the UI kit's sample sheet, in a stack
    under a header, doesn't.
- **UI kit sample screen:** every component and a sample form sheet, at
  `seibi-dev://ui-kit` (Perfil links to it in Seibi Dev). The screens live in `src/ui/dev/`; the routes in
  `src/app/ui-kit/` `require` them only when `EXPO_PUBLIC_APP_VARIANT` is
  `development`, the same bundle-time fold as the data check, so Metro
  leaves them out of every other bundle. The layout also redirects home
  outside development, so Seibi, preview builds and updates published
  without the variant never mount the route. It opens signed in or signed
  out, but is closed while the first-run questions are due: a closed
  route falls back to the first open one in route order, and `ui-kit`
  sorts before `onboarding`.
  The `verify` skill drives it (`features/ui-kit.md`).
- **Theme preference:** `system` (default), `light` or `night` (the PWA's
  Auto · Claro · Oscuro), under `theme.v1` in the expo-sqlite kv-store
  (`src/theme/preference.ts`). `unistyles.ts` reads it synchronously before
  configuring, so a cold start draws the chosen theme first. `system` turns
  Unistyles' adaptive themes on; a fixed choice turns them off and also
  overrides React Native's colour scheme, so native views (alerts, the
  status bar, `@expo/ui`) match. What each choice stores and applies is
  plain data in `src/theme/theme-choice.ts` (`themePlan`, unit-tested);
  `preference.ts` carries it out. The control is the PWA's «Tema»
  segmented control, in Perfil.
- **Auth** (`src/auth/`, `src/lib/supabase.ts`): the same Supabase users
  as the PWA.
  - **Client.** One `supabase` client (`src/lib/supabase.ts`) built from
    `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`;
    it throws at startup when either is missing. `startAutoRefresh` /
    `stopAutoRefresh` follow `AppState` (foreground only); no manual
    refresh anywhere.
  - **Session at rest.** Supabase's `auth.storage` is
    `createEncryptedStorage` (`src/auth/encrypted-storage.ts`, wired in
    `device.ts`): a 256-bit key in `expo-secure-store`
    (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`, so a restored backup starts
    signed out) and the session sealed with AES-256-GCM from `expo-crypto`
    (CryptoKit on iOS, javax.crypto on Android) in the `expo-sqlite`
    kv-store, under `auth.session.<storage key>` as `v1:` +
    base64(nonce ‖ ciphertext ‖ tag), the entry name bound as associated
    data. A session passes SecureStore's ~2 KB per value (the bare test
    account's is ~1.9 KB). A value that cannot open (lost key, tampered) is
    deleted and the person signs in again. Never AsyncStorage.
  - **No HTTP disk cache.** iOS's URL cache would write Supabase's answers
    (the sign-in and refresh answers with both tokens, the account) to
    `Library/Caches/<bundle id>/Cache.db` in plain text, and a request's
    `Cache-Control: no-store` doesn't stop it. A config plugin in
    `app.config.ts` (`withoutHttpDiskCache`) gives the app an in-memory
    URL cache only, cleared at launch. Every Supabase request also sends
    `Cache-Control: no-store` (`src/lib/supabase.ts`), which Android's
    OkHttp honours.
  - **Routes.** `src/app/(app)/` and `src/app/onboarding/` need a
    session; `(auth)/intro`, `(auth)/sign-in` and `(auth)/account-deleted`
    are the only other screens. The root layout opens exactly one with
    `Stack.Protected` guards on `useAuth()` (`src/auth/session.ts`, fed only
    by `onAuthStateChange`); signed out, on the Intro's mark (`introOpen`
    in `src/intro/flow.ts`, the PWA's `pathAfterSplash`): `(auth)/intro`
    until it is done, then `(auth)/sign-in`; and signed in, on the profile's
    `onboarded_at` (`firstRunStatus` in `src/onboarding/flow.ts`, the PWA's
    `homePathFor`): `onboarding` without one, `(app)` with one, and `(app)`
    when the profile can't load (Inicio shows its own error). Nothing
    redirects by hand. The splash stays up until the saved session is read
    and, signed in, the profile has loaded, so a signed-in launch never
    shows Login or flashes Inicio before the questions. Right after a
    sign-in, sign-in stays up while the profile loads.
  - **Intro** (`(auth)/intro.tsx`, S2, SEI-57): the PWA's Intro
    (`screens/Intro.tsx` before #54) as still slides, in `src/intro/` (the
    decisions as plain functions in `flow.ts`, with unit tests; the screen
    in `intro-screen.tsx`; the pictures in `art.tsx`). It opens after the
    splash and before Login, signed out, until it is done; «Saltar» (on
    every slide but the last) and «Empezar» (on the last) mark it done and
    the guards open Login. A session also marks it done, as the PWA's
    splash does, so someone who opens the app signed in never sees it. The
    mark is the phone's (`intro-done.v1`, Device preferences below), so a
    sign-out opens Login, never the Intro again.
    - **Slides.** The PWA's three, with its words: «Qué es Seibi», «El
      problema», «Cómo te ayuda». The PWA played a live screen inside a
      phone on each; the port drops the phone and the motion and keeps
      each screen where it came to rest, drawn from what exists: the PWA's
      370Z (`assets/images/intro-vehicle.png`, its `intro-370z.png`) on the
      floor's contact shadow; three kit-style cards («Último cambio»,
      «Factura del taller», «Precio»); the 370Z's «Estado» with four tasks.
      The pictures are hidden from VoiceOver and TalkBack and their words
      don't grow with the text size; the slide's own words do, and a slide
      scrolls when they don't fit.
    - **Paging.** A native horizontal paging scroll view, as Inicio's
      carousel: a swipe follows the finger; «Siguiente» moves to the next
      slide with an animated scroll, none under Reduce Motion. The dots
      only show the slide (too small to be touch targets). Only
      the current slide is in the accessibility tree; its eyebrow says
      «…, diapositiva N de 3»; the dots are one adjustable control
      («Diapositivas», swipe up or down), as a system page control is; a
      change of slide is announced, since the focus stays on the control
      that made it.
    - **Look.** Login's: the `garage` palette in a `ScopedTheme`, light
      whatever the theme, dark status bar, the lockup at the top, the title
      in the first-run style, a black pill (`Button` `inverse`).
  - **Login** (`(auth)/sign-in.tsx`, S1, SEI-56): the PWA's Login on the
    `garage` theme in a `ScopedTheme`, light whatever the theme (a
    first-run screen), with a dark status bar. The lockup (`Logo` and the
    `Wordmark`), one still Vehicle (`assets/images/sign-in-vehicle.png`,
    the PWA's `login-yaris.png`, where its carousel rests), the headline,
    the provider buttons (`src/auth/provider-buttons.tsx`), the test form
    when compiled in, and the legal line. Apple's is
    `AppleAuthenticationButton` (Apple draws it; black, pill), shown when
    `isAvailableAsync()` (iOS); it can't grow with the text size, so it
    takes the height of Google's. Google's is built to Google's branding
    guidelines (light style, the standard «G», Google's padding, a pill;
    the platform font, since Google Sans can't be embedded). A failed
    provider shows an inline error and is announced; a cancelled one
    changes nothing. In a scroll view that keeps the focused field above
    the keyboard (`react-native-keyboard-controller`); on Android a strip
    of `bg` under the status bar keeps scrolled content out from under it.
  - **Legal pages:** `src/lib/legal.ts` holds the URLs of the PWA's public
    pages, `https://seibiapp.com/legal/terminos` and
    `https://seibiapp.com/legal/privacidad` (one copy of the text), and
    `openLegal()` opens them with `expo-web-browser`
    (SFSafariViewController, Custom Tabs). Login and Perfil link them.
  - **Apple** (iOS): `expo-apple-authentication` →
    `signInWithIdToken({ provider: 'apple', nonce })`, the SHA-256 of a
    random nonce signed into Apple's token. Apple sends the name on the
    first sign-in only: it is saved to `user_metadata.full_name` (Perfil)
    and the first name to `profiles.display_name` when that is empty (the
    signup trigger's convention). Supabase's Apple provider lists both bundle
    ids as client ids.
  - **Google:** `@react-native-google-signin/google-signin` (Play
    services' account picker on Android, Google's sign-in sheet on iOS) →
    `signInWithIdToken({ provider: 'google' })`. Client ids per variant:
    `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (the token's audience) and
    `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` (also the iOS URL scheme, set in
    `app.config.ts`, so it needs a native build). Android has no id in the
    app: Google matches the package and the signing key's SHA-1. Without
    the ids the button is hidden.
  - **Test sign-in.** Email + password for the seibi-dev test account, only
    when `EXPO_PUBLIC_TEST_SIGN_IN=1` at bundle time (`development` and
    `preview` in `eas.json`, the pnpm scripts, `verify.sh`). The sign-in
    screen `require`s `src/auth/email-sign-in.tsx` behind that check; in
    any other bundle it folds to `undefined === '1'` and Metro drops the
    module, so production bundles do not contain the form (proven with
    `expo export` and a grep in SEI-44). Unset means off.
  - **Sign-out** is one function, `signOut()` in `session.ts`: it revokes
    this device's session (`scope: 'local'`; the PWA and other phones stay
    signed in), then always deletes every `auth.session.*` entry, the key,
    every kv-store key under `user.` (`userDataKey()` in `sign-out.ts`) and
    Google's remembered account. The same wipe runs on every `SIGNED_OUT`,
    so it also happens when Supabase signs out on its own (a refresh token
    revoked elsewhere). Device preferences stay: the theme (`theme.v1`),
    the language (`language.v1`) and the Intro done (`intro-done.v1`) are
    not under `user.`. The wipe also
    clears the in-memory query cache (`caches`, SEI-53). Anything new that
    keeps a person's data on the device is cleared there. Before the
    session ends, `signOut()` runs `beforeSignOut`: this phone's push token
    leaves `push_tokens` while RLS still knows the person (failures and
    waits past 5 s are ignored); its kv-store copy (`user.push-token`) goes
    with the wipe. Every wipe also leaves the push service
    (`leavePushService`, `unregisterForNotificationsAsync`), so a phone
    Supabase signed out on its own, whose row could not be deleted, gets
    `DeviceNotRegistered` and reminders-daily deletes the row.
  - **Delete account:** `deleteAccount()` calls the `delete-account` Edge
    Function (through `invokeFunction`, which checks for `{ deleted: true }`),
    then `signOut()`, and opens «Cuenta eliminada». The same
    screen opens when the account was deleted elsewhere: on launch and on
    every return to the foreground, `getUser()` answering `user_not_found`
    signs out and shows it. (With an expired access token the refresh
    fails first and the person just lands on sign-in.)
  - **Env vars** (`apps/mobile/.env.example`): locally in
    `apps/mobile/.env.local` (gitignored; the development variant points at
    seibi-dev); in builds and updates from the EAS environment of the
    profile (`development` and `preview` → seibi-dev, `production` →
    production).

    | Variable | Development | Preview | Production |
    | --- | --- | --- | --- |
    | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | seibi-dev | seibi-dev | production |
    | `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | web client | web client | web client |
    | `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | iOS client for `com.seibiapp.app.dev` | iOS client for `com.seibiapp.app` | iOS client for `com.seibiapp.app` |
    | `EXPO_PUBLIC_TEST_SIGN_IN` | `1` | `1` | never set |
    | `GOOGLE_SERVICES_JSON` (file, not inlined) | Firebase config | Firebase config | Firebase config |
    | `EXPO_PUBLIC_SENTRY_DSN` | not set (never reports) | Seibi's Sentry project | Seibi's Sentry project |
    | `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` (secret) | not set | set (source map upload) | set (source map upload) |
- **Push** (SEI-47): Expo Push Service via `expo-notifications`, in
  `src/push/` (`tokens.ts` registers and unregisters, with unit tests;
  `device.ts` binds it to the phone and Supabase; `hooks.ts` for screens;
  the decisions in `push-logic.ts`). Web Push stays for the PWA until
  SEI-49.
  - **Permission.** Asked only from Avisos' push card and Perfil's
    switch, never at launch or sign-in. Android creates the `reminders`
    channel («Avisos») first, as Android 13 needs one for the prompt.
    The permission is read again each time Seibi comes back to the
    foreground (a TanStack query), so a change in Settings shows.
  - **Tokens.** `push_tokens` (one row per phone: `token` unique,
    `platform`, `device_name`, `receipt_id`, dates; RLS: each person
    sees and writes only their own). The app registers through the RPC
    `register_push_token`, which moves a token signed into another
    account to the caller (a phone that signed out without reaching the
    server). Registered after a grant and again once per launch while
    signed in with push allowed and `notifications_enabled` on
    (`usePushSync` in the `(app)` layout); a new token for the phone
    deletes the old one. The token needs the EAS project id
    (`extra.eas.projectId`). Deleting the account deletes the rows
    (cascade).
  - **Sending.** `reminders-daily` builds one notification per person
    (`notification.ts`) and sends it to every browser subscription (Web
    Push, unchanged) and every phone (`_shared/expoPush.ts`: batches of
    100, `EXPO_ACCESS_TOKEN` when set, Android channel `reminders`, 12 h
    TTL, `data.vehicleId` of the most urgent line). A ticket saying
    `DeviceNotRegistered` deletes the token at once; the others keep
    their ticket's `receipt_id`, and at 14:30 UTC pg_cron calls the
    function again with `{"receipts": true}`, which reads the receipts
    and deletes the tokens whose receipt says `DeviceNotRegistered`.
  - **Tap.** A tapped notification opens its Vehicle inside Mi flota
    (`notificationTarget`, the same target as a `vehicle/<id>` link),
    also the one that launched the app: the `(app)` layout reads the
    last response once it mounts (`useNotificationTaps`). While Seibi is
    open a Reminder still shows as a banner.
  - **Native setup.** The `expo-notifications` config plugin
    (`app.config.ts`): Android icon (the monochrome app icon) and colour,
    `reminders` as FCM's default channel, `aps-environment` development
    for Seibi Dev and production for the store app. Android's FCM config
    comes from the EAS file variable `GOOGLE_SERVICES_JSON` (one Firebase
    project with both packages); without it Android gets no token. APNs
    and FCM V1 credentials live in EAS (`eas credentials`).
- **i18n:** `i18next` + `react-i18next` + `expo-localization`, in
  `src/i18n/`. Spanish only at launch, English later. The Spanish UI uses
  the Spanish column of the `CONTEXT.md` mapping; the English UI uses the
  English terms.
  - **Every UI string is in `src/i18n/es.json` from a screen's first
    commit**: JSX text, spoken props (`accessibilityLabel`, `title`,
    `placeholder`…) and alert copy. Screens read it with
    `const { t } = useTranslation()`; code outside React uses the default
    export of `@/i18n` (`i18n.t`). Never call `t` at module scope. Keys are
    grouped by screen or feature (`start.title`, `update.restart`).
    `check-strings` (see CI) fails on text that doesn't come from i18n.
  - **Typed keys.** `src/i18n/i18next.d.ts` types `t()` from `es.json`, so
    a key that isn't in it fails `typecheck` (also with a default value:
    `strictKeyChecks`).
  - **Which language.** The user's stored choice, else the device's first
    language that Seibi speaks (the device only suggests), else Spanish.
    While only `es.json` exists every device gets Spanish. The choice is
    stored by `setLanguage` in the `expo-sqlite` kv-store (`language.v1`;
    `system` removes it). The language picker joins Perfil with
    English.
  - **Synchronous start.** The root layout imports `@/i18n`, which at
    module load reads the stored choice with `getItemSync` and inits
    i18next with the bundled JSON and `initAsync: false`. Init is done
    before the first render, so no frame shows a key.
  - **Native strings.** Text the OS draws for the app (iOS permission
    prompts) lives in `locales/<lang>.json` (Expo `locales`, which writes
    `<lang>.lproj/InfoPlist.strings`); `app.config.ts` also reads the
    Spanish file for the `expo-image-picker` plugin. The bundle's
    development region is `es`, and `expo-localization`'s
    `supportedLocales` (the `LANGUAGES` list in `app.config.ts`) limits
    the native localisations and the per-app language setting to the
    languages Seibi ships.
  - **Adding English** touches no screen: add `src/i18n/en.json` with
    every key of `es.json` and add `en` to `LANGUAGES` in
    `src/i18n/languages.ts` (typecheck fails while a key is missing); add
    `locales/en.json` and `en` to `locales` and `LANGUAGES` in
    `app.config.ts`. The `app.config.ts` part is native, so English ships
    in a new build, not by OTA alone.
- **Data** (`src/data/`, `src/lib/`; SEI-53): TanStack Query against
  Supabase directly, ported from the PWA's `apps/app/src/lib/` (copied, not
  shared; `@seibi/maintenance-engine` stays shared). Screens read and write
  only through these hooks.
  - **Client and cache.** The one `supabase` client is typed with
    `Database` from `src/lib/database.types.ts`. The one `queryClient`
    (`src/data/query-client.ts`, provided by the root layout) keeps the
    PWA's defaults (fresh for 60 s, one retry) and refetches stale queries
    when the app comes back to the foreground: `focusManager` listens to
    `AppState`. Online state stays TanStack's default (always online):
    reading the network needs a native module (`expo-network` or NetInfo)
    the binary doesn't ship. Nothing is persisted (no offline data), and
    sign-out clears the cache (Auth → Sign-out).
  - **One folder per domain**, each with its hooks:
    `vehicle/` (create, update, withdraw, restore, refresh schedule and
    render, `useRenderNudge` for the shell), `service/`, `mileage/`
    (`rules.ts`: the Mileage write rules), `reminder/` (hand-written
    Reminders, Reminder state, `rememberTasks`, the Reminder text),
    `routine/`, `appointment/`, `estimate/`, `chat/`, `profile/`, `task/` (the
    Maintenance task catalog), `vpic/`, `account/` and `preferences/`.
    Vehicle, Service, Mileage, Reminder, Routine and Appointment are read
    through **one garage query** (`garage/`: `useGarage`), as in the PWA:
    every Vehicle with its readings, Services, Routines, Reminders,
    Appointments, schedule and render in one request, derived by the
    engine, so screens never disagree. Every write to them goes through
    `useGarageMutation`, which refetches the garage when it settles.
  - **Query keys** come from a factory in each domain's `keys.ts`, never a
    loose string: `garageKeys.user(id)` (`['garage', id]`),
    `profileKeys.user(id)`, `estimateKeys.user(id)`, `taskKeys.catalog`,
    `invoiceKeys.url(path)` (a signed invoice link; the path starts with
    the owner's user id),
    `vpicKeys.makes()` / `vpicKeys.models(make, year)`. Keys for the
    person's data carry their user id; each nests under its domain's
    `all`, so invalidating the domain reaches every entry.
  - **Errors** (`src/data/errors.ts`): every failure has a stable code and
    every code a message in `es.json` under `errors.<code>`; screens show
    `errorMessage(error, t)`, never a server's text. `InputError(field,
    code, params)` is a form field that breaks a rule; `RequestError` is an
    Edge Function's code (`ai_limit`, `profile_location`…), `network`, or
    `invalid_response`. A code the app doesn't know shows `errors.unknown`.
    No router import, so it also runs in the unit tests. Form rules are the
    PWA's own checks, ported as they are (`validateVehicle`,
    `validateService`…), each throwing an `InputError`.
  - **Zod at the boundaries** whose shape Seibi doesn't control: the
    responses of `vehicle-lookup`, `vehicle-render`, `estimates`, `chat`
    and `delete-account` (`invokeFunction` in `src/data/functions.ts` takes
    the schema), the NHTSA vPIC answers (`vpic/schemas.ts`), and the JSON
    columns the Edge Functions write (`maintenance_schedules.sources`,
    `estimates.result`, `chat_messages.sources`: one that doesn't parse
    shows the answer with no sources). An unexpected shape is `invalid_response`, never a
    half-read object. The tests parse real recorded answers in
    `src/data/fixtures/`: seibi-dev's Edge Functions called as the test
    account, a stored `estimates.result` row, and vpic.nhtsa.dot.gov. A
    successful `delete-account` is not recorded (it would delete the shared
    test account); its test uses the shape the function's source returns.
    Table reads use the generated types, not Zod.
  - **Generated types.** `src/lib/database.types.ts` is generated from
    seibi-dev's `public` schema, never edited by hand. Regenerate it after
    a migration lands on seibi-dev, in the same PR: the Supabase MCP's
    `generate_typescript_types` for project `blirxlxmmrhafomkykmr` (paste
    its output into the file), or the Supabase CLI after `supabase login`:
    `npx supabase gen types typescript --project-id blirxlxmmrhafomkykmr
    --schema public > apps/mobile/src/lib/database.types.ts` (it reads the
    hosted project; no local stack, no Docker). Then run `pnpm typecheck`.
  - **Device preferences** in the `expo-sqlite` kv-store, read
    synchronously, keys versioned `.v1`: the theme (`theme.v1`), the
    language (`language.v1`) and the Intro done (`intro-done.v1`,
    `useIntroDone` and `markIntroDone` in `src/data/preferences/`) belong
    to the phone; the active Vehicle (`user.active-vehicle.v1`,
    `useActiveVehicle`) belongs to the person, so sign-out deletes it. The
    Intro's mark was the person's until SEI-57: as in the PWA, whose
    sign-out keeps it, it is shown once per phone.
  - **Formatters** (`src/lib/format.ts`): `es-SV` numbers, money and days
    as the PWA prints them in a browser; words come from `es.json` through
    a `t` argument, so they run outside React. Money uses
    `Intl.NumberFormat` with `style: 'currency'` and no
    `currencyDisplay`; on Hermes it prints what a browser prints (`$1,234`,
    `-$40`, `$1,234.50`), checked with the dev-only screen below on the
    iOS simulator and the Android emulator, so it needs no workaround.
  - **Dev-only check.** In Seibi Dev only, Perfil opens
    «Revisión de datos» (`src/app/(app)/data-check.tsx`, the screen in
    `src/data/dev/`): it lists the person's Vehicles, saves a standalone
    reading and prints the formatters on the phone. Other bundles don't
    contain it (the route `require`s it behind `EXPO_PUBLIC_APP_VARIANT`),
    and `Stack.Protected` keeps the route closed there. It goes once real
    screens use the data layer.
- **Accessibility:** WCAG 2.2 AA (rules in `docs/DESIGN.md`).
- **CI:** `app-pr.yml` runs `pnpm check` at the repo root on every PR (run
  it yourself before pushing). `check` is a Turbo task of `@seibi/mobile`
  only, defined in `apps/mobile/turbo.json`: it runs the app's `typecheck`
  (`tsc --noEmit`) and `lint` (`expo lint --max-warnings 0`: ESLint with
  `eslint-config-expo`), then its check scripts in `apps/mobile/scripts/`,
  adapted from Paradero (MIT; the licence notice is in each script). All
  three run even when one fails, and each failure prints
  `file:line:column` (or the palette pair) and how to fix it.
  - `check-tokens.mjs` fails on a raw color or measurement in any file
    under `src/` except `src/theme/`: a hex, `rgb()` or `hsl()` color in
    any string, a named color in a color prop, and a number other than 0
    in a layout or type prop (`LAYOUT`: padding, gap, width,
    `borderRadius`, `fontSize`…) or in a JSX `size`, `width` or `height`.
    It parses the code (TypeScript's parser), so it reads
    `StyleSheet.create((theme) => …)`, variants and inline styles alike,
    and a value read from the theme (`theme.space[6]`) is never a literal.
    It imports `tokens.ts` and `palettes.ts` to name the token to use.
    `SKIP` is for files that draw in their own coordinates (vector art).
  - `check-contrast.ts` imports the palettes (`light`, `night`, `garage`)
    and measures every text role on each background it sits on (the pair
    list in `docs/DESIGN.md` → Accessibility): 4.5:1 for text, 3:1 for
    status and brand colors on `bg`, `surface` and `surface2`.
    Translucent soft fills are measured over each of those three surfaces.
    Node runs it as TypeScript (type stripping).
  - `check-strings.mjs` fails on text on screen that doesn't come from
    `es.json` through `t()`: JSX text (also literals inside `{…}`),
    literals in the props and option keys a person sees or hears
    (`SPOKEN_PROPS`: `accessibilityLabel`, `title`, `placeholder`, alert
    buttons' `text`…) and the arguments of `Alert.alert` and toasts. Other
    props (`testID`, `accessibilityRole`, `style`…) are never checked.
    `SAME_EVERYWHERE` lists the few names that are the same in every
    language (the brand name). Text built in a variable outside JSX is not
    seen.

  `pnpm test` (also on every PR) runs `@seibi/mobile`'s `test`: Vitest
  over `src/**/*.test.ts`, plain TypeScript modules only, no React Native
  in Node. `@seibi/mobile` has no `build` script: native builds run on EAS.
  Typed-route declarations are generated by `expo start`, so CI's
  typecheck does not check route hrefs. CI never runs Maestro: the
  `verify` skill's journeys run locally before merge (Verification below).
- **Turbo cache in CI:** `actions/cache` keeps `.turbo/cache` between runs,
  one entry per commit (`turbo-<os>-<lockfile hash>-<sha>`). A run restores
  the newest entry from its own PR or from `main` (hence the push trigger on
  `main`), and Turbo replays every task whose inputs haven't changed
  ("cache hit, replaying logs"; "FULL TURBO" when all of them do). On a
  developer's machine Turbo shares one local cache across git worktrees.
- **Preview builds:** an EAS `preview` build (internal distribution, the
  Seibi variant) never runs on a PR, because EAS builds are paid. Start one
  by hand, either way:
  - From a machine, after `eas login`: `cd apps/mobile && eas build
    --profile preview --platform all` (or `ios`, `android`).
  - From GitHub: Actions → "EAS preview build" → Run workflow
    (`eas-preview.yml`, `workflow_dispatch` only). It queues the build with
    `--no-wait` and exits; the build's page on expo.dev has the install
    link. It needs the `EXPO_TOKEN` repository secret, an Expo access
    token.

  The workflow skips its build job, and says why, while `EXPO_TOKEN` or
  `EAS_PROJECT_ID` is missing. The first iOS build runs from a machine:
  EAS asks for the Apple Developer sign-in once to create the signing
  credentials, which `--non-interactive` in CI can't do.
- **Testers:** teammates test **Seibi** on **seibi-dev** through `preview`
  builds with internal distribution, not TestFlight. Each iPhone is
  registered once with `eas device:create` (a link the tester opens on the
  phone). A `preview` build started from a machine after that offers to
  add the new iPhone to its signing profile; a CI build
  (`--non-interactive`) may reuse the old profile without it. The build's
  page on expo.dev has the install link. JavaScript fixes reach testers
  as EAS Updates on the `preview` channel, with no new build. They sign up
  with «Continuar con Apple», not the `verify` skill's test account;
  Android teammates can't sign up until Google sign-in is set up
  (SEI-79). TestFlight and App Review take only `production` builds of
  the one App Store Connect app (see Builds). A separate Seibi Dev app
  there waits until after launch, if testers need both apps installed
  side by side.
- **Verification:** `apps/mobile/.agents/skills/verify/` (generated in
  SEI-41 with `create-verification-skill`) drives Seibi Dev on the iOS
  Simulator and the Android emulator (`seibi-pixel`) with Maestro, the way
  a user does: `scripts/verify.sh` launches, checks (`doctor`), drives a
  flow from `flows/` and cleans up. Each run keeps its video, screenshots
  and report in `~/seibi-verify/`, outside git. Every PR is proven with it
  locally before merge, at the change's tier (`AGENTS.md` → Prove it
  works); `maintain-verification-skill` keeps its feature map
  (`features/`) current, once per milestone. On iOS it slims the
  simulator with simslim when that is installed (`brew install
  mobai-app/tap/simslim`): on iOS 27.2 a slim simulator ran every flow a
  stock one did with 1.38 GB instead of 3.19 GB. Slim turns push and the
  photo library off; a flow that needs them turns them back on (the
  skill's Slim simulator section). Flows that need a session sign in with the
  seibi-dev test account through the test sign-in (`flows/sign-in.yaml`);
  its password lives outside git (the skill's Sign-in section).
- **Paid features** (Seibi One, on RevenueCat and Superwall) ship with the
  launch (SEI-104); none are built yet (`docs/PLAN.md`).

### Libraries

What replaces each part of the PWA. Install with `npx expo install` so
versions match the SDK.

| Need | PWA | Native |
| --- | --- | --- |
| Routing | TanStack Router | Expo Router (`NativeTabs`, stacks, `formSheet`, `Stack.Protected`) |
| Styling | Tailwind + `index.css` | Unistyles 3 |
| Data | TanStack Query + supabase-js | Same |
| Validation | — | Zod, at Edge Function, vPIC and form boundaries |
| Copy / i18n | Paraglide | `i18next` + `react-i18next` + `expo-localization` (typed keys from `es.json`) |
| Errors | `@sentry/react` | `@sentry/react-native` |
| Push | Web Push + service worker | `expo-notifications` |
| New versions | Service worker update prompt | `expo-updates` (EAS Update) |
| Motion | `motion` | `react-native-reanimated` + `react-native-gesture-handler` |
| Icons | `lucide-react` | `expo-symbols` (SF Symbols / Material Symbols) |
| Vector art | Inline SVG | `react-native-svg` |
| Sheets | Custom `Sheet` | Expo Router `formSheet` |
| Pickers, toggles, menus, date picker | Custom fields, `Combobox` | `@expo/ui` (universal `Switch`; `community/menu` and `community/datetime-picker`; SwiftUI `DatePicker` on iOS; Compose `DropdownMenu` for Android's select, over Seibi's field box) |
| Toasts | `ToastProvider` | `sonner-native` |
| Confirmations | Custom dialogs | The native alert |
| Local preferences | `localStorage` | `expo-sqlite` kv-store (never AsyncStorage) |
| Session at rest | supabase-js default | AES-256-GCM (`expo-crypto`) in the `expo-sqlite` kv-store, key in `expo-secure-store` |
| Images | `<img>` | `expo-image` |
| Long lists | DOM lists | FlashList |
| Forms and keyboard | Browser | `react-native-keyboard-controller` |
| Invoice photo | `<input type="file">` | `expo-image-picker` |
| Links, `mailto:` | `<a>` | `expo-web-browser`, `Linking` |
| Haptics, splash, fonts | — | `expo-haptics`, `expo-splash-screen`, `expo-font` |
| Glass surfaces | CSS blur | `expo-glass-effect` |
| E2E | Playwright | Maestro, through the `verify` skill, locally before merge |

## Working rules

- **Dev environment:** never run Supabase locally (no `supabase start`,
  no Docker). The hosted **seibi-dev** project is the dev environment.
- **Changes go through PRs.** No direct pushes to `main` unless the owner
  says so. Merging to `main` deploys migrations and Edge Functions to
  production. Every ticket follows `AGENTS.md` → Ticket loop.
- **Linear** (team Seibi, project «App móvil Seibi») is the tracker; all
  Linear content is Spanish. See
  [`docs/agents/issue-tracker.md`](./docs/agents/issue-tracker.md).
- **Language:** English for code, schema, commits, PRs, and repo docs;
  Spanish for Linear and the Spanish UI.
- **No ADRs.** A decision updates this file in place, in the same PR; the
  why goes to the Linear document «Historial de decisiones» (newest entry
  on top). `CONTEXT.md` changes only when a term changes.

## Open items

The migration's open tickets and questions are in
[`docs/PLAN.md`](./docs/PLAN.md). Outside it:

- SEI-50 — stop using local Supabase everywhere (the README and
  `supabase/functions/README.md` still describe a local stack).
