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
  Native** in `apps/mobile` (`@seibi/mobile`). Every screen of the launch
  redesign is built (SEI-90); Seibi One's purchase, the history report and
  what is left before the stores are in [`docs/PLAN.md`](./docs/PLAN.md).

The backend does not change in the move: Supabase, the Edge Functions,
and `packages/maintenance-engine` serve both apps.

## Repo layout

pnpm workspaces (`apps/*`, `packages/*`).

| Path | Status | What it is |
| --- | --- | --- |
| `apps/app` (`@seibi/app`) | exists, frozen | PWA: Vite + TanStack Router SPA |
| `apps/mobile` (`@seibi/mobile`) | exists | Expo + React Native app |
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
  state/snoozes (`reminder_states`: until a day or until an odometer
  number) are stored.
  - Due = whichever runs out first: distance or time since the last
    Service item for the task. Distance is projected from the Usage rate
    (recent readings, else what the person said they drive a week, else
    Routines, which only the PWA writes; a corrected estimate comes first).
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
- **Navigation.** The tabs are **Inicio · Mi flota · Avisos · Asistente**
  with the [+] beside them (Native app standards → Navigation). The frozen
  PWA keeps its own dock.
- **Notifications say one thing, on the days that matter**
  (`supabase/functions/reminders-daily/nudges.ts`). A Reminder is told the
  day it enters the person's notice distance, then 7, 3 and 1 days before;
  once overdue, that day, three days later and then once a week. An
  Appointment is told the day before (`notify_appointments`). Snoozed and
  unknown Reminders are never told.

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
  loaded the fonts with `expo-font`: IBM Plex Sans 400, 500 and 600 from
  `@expo-google-fonts`. A font that fails to load does not keep the app on
  the splash.
- **Navigation:** the app shell lives in `src/app/` and `src/shell/`.

  ```
  src/app/
    _layout.tsx                  root Stack: Stack.Protected (app) · onboarding · (auth)/… · ui-kit
    onboarding/                  the first run, a Stack: one screen per step, and pick
    (auth)/                      signed out: intro · sign-in · account-deleted
    +native-intent.tsx           seibi-dev://vehicle/<id> → Mi flota (src/shell/links.ts)
    (app)/_layout.tsx            Stack, anchor (tabs): the tabs, and everything presented over them
    (app)/(tabs)/_layout.tsx     four tabs under the floating bar
    (app)/(tabs)/(home)/index.tsx            Inicio  (/)
    (app)/(tabs)/(fleet)/fleet.tsx           Mi flota (/fleet)
    (app)/(tabs)/(reminders)/reminders.tsx   Avisos (/reminders)
    (app)/(tabs)/(estimates)/estimates.tsx   Asistente (/estimates)
    (app)/(tabs)/(home,fleet,reminders,estimates)/   one Stack per tab: _layout · vehicle/[id] · profile
  ```

  What opens over the tabs, and how:

  | Presentation | Routes |
  | --- | --- |
  | Sheet as tall as its content | `actions` · `switch-vehicle` · `update-mileage` · `correct-reading` · `weekly-usage` · `service` · `last-done` · `snooze` · `profile-name` · `profile-level` · `profile-location` · `profile-notice` |
  | Sheet at two thirds, which grows | `schedule-appointment` · `new-reminder` |
  | Nearly full sheet | `complete-record` |
  | Full modal | `record-service` · `invoice` · `one` · `vehicle/` (new · `[id]/edit` · pick, a Stack of its own) |
  | Pushed page | `reminder` |

  - **Tabs.** Expo Router's JavaScript `Tabs` with Seibi's own bar
    (`src/shell/tab-bar.tsx`): the four tabs in a floating pill and the [+]
    beside it at the same height, so it never covers a row. The open tab
    shows its name, the others are icons that say theirs to VoiceOver and
    TalkBack; a red dot on Avisos says something is overdue. Liquid Glass
    (`expo-glass-effect`) where the phone has it, else a white surface.
    `NativeTabs` was dropped because it has no place for the [+] and can't
    show one name at a time. Tabs are static: adding one is a code change,
    never a runtime toggle (it would remount the navigator).
  - **A stack per tab.** The array group `(home,fleet,reminders,estimates)/`
    gives each tab its own copy of the same stack (`TabStack`). A detail
    opens inside the tab you are in, and each tab keeps its place.
    `unstable_settings` anchors each group to its root, so a link to a
    detail still has its list under it. Screens scroll in `TabScroll`,
    which draws the sky, clears the status bar or header, reloads on a pull
    and leaves room for the bar (`tabBarRoom`).
  - **[+]** (`actions.tsx`) names the active Vehicle and offers «Registrar
    servicio», «Actualizar kilometraje», «Agendar cita» and «Nuevo aviso»
    for it, and «Agregar carro» apart. An action replaces the sheet with its
    own (`router.replace`), so two sheets never stack.
  - **The active Vehicle** (`useActiveVehicle`) is the one Inicio shows, the
    [+] acts on and Asistente starts with. `switch-vehicle`, opening a
    Vehicle's page and adding one change it.
  - **Deep links.** Everything in `(app)` is behind `Stack.Protected`:
    signed out, a link lands on sign-in and is not replayed.
    `vehicle/[id]` exists in all four tabs, so `+native-intent.tsx` sends
    `seibi-dev://vehicle/<id>` (or `seibi://`) to Mi flota. The Vehicle's
    `?tab=` is `historial` (default), `plan` or `ficha`; the names from
    before the redesign still open the right one.
- **What is due, in one place** (`src/reminders/due.ts`, unit-tested):
  `dueItems(vehicle)` turns the engine's Reminders and the hand-written
  ones into one list (overdue, soon, hand-written, unknown, up to date;
  snoozed ones aside), with the oil and its filter as one thing while
  neither is more urgent. Every screen words and draws from it: the
  platform's segments (`ringItems`, six at most), Inicio's sentence
  (`homeSentence`) and «Próximos» (`nextItems`), a Vehicle's status in two
  words (`carStatus`), Avisos and Asistente's suggestions, so no two
  screens can disagree.
- **First run** (`src/app/onboarding/`, `src/onboarding/`; the order and
  rules are plain functions in `flow.ts`): name · goals · car · paint ·
  mileage · weekly · recent · level · city · ready · notifications, with a
  bar that says how far along it is. «Lo agrego después» on the car skips
  the steps about it.
  - Each answer is saved as it is given. The Vehicle is in the garage from
    its paint on, so its image and its maintenance schedule are being made
    while the person answers the rest, and `ready` shows both. Leaving
    halfway loses nothing: the questions start from what is saved.
  - Goals go to `profiles.goals`; km per week to `vehicles.weekly_distance`;
    the last six months to `reminder_states` as remembered dates
    (`RECENT_WORK`; unchosen means unknown, never «not done»).
  - `notifications` is the last step: «Activar avisos» shows the system
    prompt, then either answer saves `onboarded_at`, and the root layout
    opens Inicio. A failed save stays there with «Reintentar».
- **Inicio** (`src/home/`): the active Vehicle on its platform under one
  sentence that says how it is, its odometer with «Actualizar», «Próximos»
  (three, the rest in Avisos), the last Service and this year's money.
  Dragging the platform brings each Reminder to the front, and the tag
  under the car opens it. With two or more Vehicles a button names
  the one that needs attention most. A Vehicle with no reading asks for it
  first. What was saved earlier stays on screen, with a note, when loading
  fails.
  - **This year's money** (`yearMoney`, `src/data/service/year.ts`): the
    Services' total, and what they saved against the dealership's range in
    an Estimate the person already asked for. Never negative, never
    guessed; with no Estimate it shows only what was invested. Hidden until
    something was paid this year.
- **Mi flota** (`(fleet)/fleet.tsx`): the active Vehicle on its platform,
  the others in rows by urgency (`byUrgency`), an empty platform for the
  next one when there is only one, and a search field from five on
  (`src/vehicle/search.ts`: every typed word against make, model, year,
  Plate and trim, without accents or dashes). Withdrawn Vehicles wait at
  the end for 30 days with «Restaurar» (`use-withdraw.ts` asks first and
  sets `deleted_at`).
- **A Vehicle's image** (`src/vehicle/car-image.tsx`, `car-stage.tsx`,
  `platform.tsx`). Every image is a cut-out on a transparent 2:1 frame with
  the tyres on the same line (Model renders, above), so the app draws the
  platform, light and shadows itself. Until its own exists, a neutral car of
  its body type stands in (`assets/cars/`). `useRenderNudge`, mounted once by
  the tabs and by the first run, asks for a missing image once per launch and
  calls again every 20 s while one is being made.
- **The Vehicle form** (`src/vehicle/vehicle-form.tsx`): adding and
  correcting use the first run's own pieces (`CarNameFields`, `YearRuler`,
  `PaintPicker`) on one screen; Plate, engine and trim wait under «Más
  detalles» (`?field=plate` opens on the Plate). Its rules are a Zod schema
  (`form-schema.ts`) that names the first failing field with an
  `InputError`. Make and model come from NHTSA vPIC (`src/data/vpic/`) on a
  search screen of their own: popular makes first, and «Usar «…»» takes what
  was typed when vPIC doesn't list it (Hilux, NP300). The picker hands its
  choice back through `picker-channel.ts`, not a context, so it works in
  any stack. The odometer measure can't change once the Vehicle has
  readings.
- **A Vehicle's page** (`src/vehicle-detail/`): the Vehicle on its
  platform, how complete its record is, and three tabs.
  - **Historial** (default): this year's money and every Service on a line;
    a row opens `service`, which shows its lines, receipt, «Editar» and
    «Quitar».
  - **Plan**: every Maintenance task, how often and how it stands, with the
    maker's published intervals and their links apart from the general
    recommendation. «Buscar otra vez el plan» runs `useRefreshVehicleData`.
  - **Ficha**: the Vehicle's facts, each one a way to change it, «Uso
    estimado», the last readings (each opens `correct-reading`: a number is
    fixed, never deleted, and keeps its day) and «Retirar de mi flota».
  - **«Tu ficha está al N %»** (`recordProgress`): Plate, paint, odometer,
    use, and the last time of each Maintenance task; «No sé» is an answer.
    It opens `complete-record`, one tap per question, saved as they come.
- **Usage rate.** `vehicles.weekly_distance` is what the person said they
  drive a week (the first run, or `weekly-usage`), in the Vehicle's measure.
  Readings win over it once there are enough, unless the person corrected
  the estimate by hand (`weekly_distance_fixed`). Routines stay in the
  engine and the database for the PWA only; the app neither shows nor
  writes them.
- **Registrar servicio** (`record-service?vehicleId=&serviceId=&tasks=&appointmentId=`,
  `src/service/service-form.tsx`): what was done, the cost as the large
  number, the day, the odometer then, the Shop and the receipt. A repair, a
  cost per line, part numbers and notes wait under «Más detalles». From an
  Appointment its tasks, day and Shop come filled in.
  - **Rules.** The draft's Zod schema and payload builder are in
    `src/data/service/form.ts`, the final checks in `rules.ts`
    (`validateService`). The order: the reading, the cost texts, the date,
    the odometer, at least one task or named line, the total. A null
    reading never reaches the payload.
  - **Saving.** `useSaveService` writes the `mileage_readings` row first,
    then the `services` row pointing at it, then the `service_items`; there
    is no trigger on `mileage_readings`. It clears the snooze and «No sé»
    of the tasks done and sets the Appointment's `service_id`. Withdrawing
    sets `deleted_at` and always keeps the Mileage reading.
  - **The receipt** is a photo from the camera or the gallery
    (`expo-image-picker`; JPEG at 60 %, `Compatible` on iOS, so no HEIC). A
    denied permission offers the other source and «Abrir Ajustes». Files go
    to the private `service-invoices` bucket as
    `<user id>/<service id>/factura-<ms>.<ext>` (its RLS checks the first
    folder), 10 MB at most. The upload comes first, with the Service's id
    made in the app, so a failed one saves nothing and «Guardar» again can't
    record it twice; a file the Service stops pointing at is deleted last
    (`DELETE_UNUSED_INVOICES`). `invoice?serviceId=` shows it from a signed
    link that lasts five minutes; a PDF from the PWA opens in the browser.
    Receipts stay in `expo-image`'s memory cache, never on disk.
- **Mileage** (`src/mileage/`): `update-mileage` takes today's odometer on
  the app's own keypad, strictly above the last reading
  (`standaloneReading`); more than 15,000 above it asks first, since that is
  far more often a digit too many than a drive.
- **Avisos** (`src/reminders/`): every Vehicle's Reminders by urgency; chips
  narrow it to one when there are two or more. Overdue ones are cards with
  what to do about them, the rest rows: what comes next, then «Más adelante»
  (five, then «Ver más»), the snoozed ones and the Vehicles whose record is
  incomplete. «Todo al día» shows only when nothing asks for anything; a
  Vehicle Seibi knows nothing about is not up to date.
  - **A Reminder's page** (`reminder?vehicleId=&task=` or `&manual=`): a
    dial with how far it is by distance or time, whichever comes first
    (`gauge`), why and on whose word, and what to do: «Agendar cita», «Ya lo
    hice», «Posponer», «¿Cuánto cuesta?». One with no known last time asks
    for it instead (`last-done`: rough ranges or the exact day).
  - **Posponer** (`snooze?vehicleId=&tasks=`): a week, a month, or 500 km
    from today's odometer (`reminder_states.snoozed_until`,
    `snoozed_until_reading`). `snooze_count` says how many times it was put
    off.
  - **Hand-written Reminders** (`new-reminder?vehicleId=&reminderId=`):
    something with a date that is not maintenance (the insurance, the
    circulation card), once or every year (`repeats_yearly`: «Hecho» moves
    it to the next year).
  - **Push card.** «Recibe los avisos en tu teléfono» shows only while the
    system prompt can still appear and the person hasn't turned
    notifications off (`showPushCard`).
- **Appointments** (`schedule-appointment?vehicleId=&tasks=&appointmentId=`,
  `src/appointments/`): the day as tiles for the likely ones (tomorrow, the
  next Saturdays and Mondays) or the calendar, what for, and the Shop, with
  the ones already used a tap away. The rules are `appointmentRow`
  (`src/data/appointment/rules.ts`). The day after it passes, Avisos asks
  «¿Ya fuiste al taller?»: yes opens `record-service` filled in from it,
  «Aún no» moves the day. Canceling sets `canceled_at` and asks first.
- **Asistente** (`src/assistant/`, the `(estimates)` tab): one field for
  everything. `questionFrom` sends a question about a price to the
  `estimates` function and the rest to `chat`; the person doesn't choose.
  `?vehicle=&task=` (a Reminder's «¿Cuánto cuesta?») asks for that price on
  arrival, once.
  - **A price** is a card: the whole range large, each kind of place on one
    scale (`priceBars`), what the work includes, what moves the price, the
    part to ask for, how sure Seibi is and its sources. It names no store. A
    profile without a country asks for it first (`location-gate.tsx`),
    because prices depend on it.
  - **The thread** (`pastExchanges`) is what was asked before about this
    Vehicle, chat pairs and Estimates together by date. A new answer
    scrolls so its question is at the top; a failed question stays with its
    reason and «Reintentar». VoiceOver and TalkBack hear that Seibi is
    looking, and the answer when it arrives.
  - **Cost.** Every question that isn't a cached Estimate spends one of the
    day's AI calls (`AI_DAILY_LIMIT`). The 15 questions a month of the free
    plan are counted and shown (`askedThisMonth`), not enforced: that comes
    with Seibi One (SEI-104).
  - **The keyboard.** It is the one screen in the tabs with a pinned field,
    so it lays itself out: a `KeyboardChatScrollView` and a
    `KeyboardStickyView` (react-native-keyboard-controller), the field above
    the floating bar at rest and above the keyboard while typing.
- **Perfil** (`src/profile/`), from the avatar on Inicio: name, Knowledge
  level, city; notifications, how early they come (`profile-notice`: 300,
  500 or 1,000 km, `profiles.notice_distance_km`) and whether Appointments
  are told the day before (`notify_appointments`); «Tema»; help and legal
  (`openLegal()`, `mailto:hola@seibiapp.com`); «Cerrar sesión» and
  «Eliminar mi cuenta» behind a native confirm. «Seibi One» (`one`) says
  what it will bring and «muy pronto»; nothing is limited yet. Seibi Dev
  adds links to the data check and the UI kit; a `preview` build, Sentry's
  two test errors.
- **Unsaved changes.** Every form with typed input asks «¿Descartar los
  cambios?» before closing (`useUnsavedGuard`, `usePreventRemove` and the
  native alert); a clean one just closes.
- **Styling:** Unistyles 3 (`react-native-unistyles` on
  `react-native-nitro-modules`; SEI-42's spike proved it on SDK 58 on both
  platforms). The theme lives in `src/theme/`, values from
  `docs/DESIGN.md`:
  - `palettes.ts`: every colour and shadow as plain data, with no imports,
    so the contrast check reads it with Node. Palettes `light` (Claro)
    and `night`, and the scene behind a Vehicle (`scenes`, `skies`).
  - `scene.ts`: turns the scene into the gradients screens draw.
  - `tokens.ts`: spacing (`space[n]` is `n × 4`), radius, the type scale,
    the font families, and the UI kit's sizes, opacities, motion timings,
    `largeTextScale` and `maxIconScale`.
  - `unistyles.ts`: builds the themes and calls `StyleSheet.configure`. The
    app entry `index.ts` imports it right after Expo Router's entry, so it
    runs before any `StyleSheet.create`; `babel.config.js` adds Unistyles'
    plugin for `src/`.

  Themes are `light` and `dark` (the night palette: Unistyles reserves
  those two names for following the system). A theme change updates styles natively without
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
    (`sheetAllowedDetents: 'fitToContents'`) unless it holds a calendar or
    a long list (Navigation → the table); the Service and Vehicle forms are
    full modals. The native sheet keeps its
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
- **Theme preference:** `light` (Claro, the default), `night` or `system`,
  under `theme.v1` in the expo-sqlite kv-store
  (`src/theme/preference.ts`). `unistyles.ts` reads it synchronously before
  configuring, so a cold start draws the chosen theme first. `system` turns
  Unistyles' adaptive themes on; a fixed choice turns them off and also
  overrides React Native's colour scheme, so native views (alerts, the
  status bar, `@expo/ui`) match. What each choice stores and applies is
  plain data in `src/theme/theme-choice.ts` (`themePlan`, unit-tested);
  `preference.ts` carries it out. The control is «Tema», in Perfil.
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
  - **Intro** (`(auth)/intro.tsx`, `src/intro/`): three slides, «Tu carro,
    en una ficha», what is due and when, and what it costs, each drawn from
    the app's own pieces. It opens signed out until it is done; «Saltar»,
    «Empezar» or a session mark it done on this phone (`intro-done.v1`), so
    a sign-out opens sign-in, never the Intro again. Paging is a native
    horizontal scroll view. The pictures are hidden from VoiceOver and
    TalkBack and don't grow with the text size; the slide's words do. Only
    the current slide is in the accessibility tree, and the dots are one
    adjustable control.
  - **Sign-in** (`(auth)/sign-in.tsx`): a car on its platform, one line,
    the provider buttons (`src/auth/provider-buttons.tsx`) and the legal
    line. Apple's is `AppleAuthenticationButton` (Apple draws it), shown
    when `isAvailableAsync()` (iOS); it can't grow with the text size, so it
    takes the height of Google's. Google's follows Google's branding
    guidelines (light style, the standard «G», the platform font). A failed
    provider shows an inline error and is announced; a cancelled one
    changes nothing. The test form, where it is compiled in, is folded
    behind «Entrar con correo (pruebas)» (`test-sign-in-open`).
  - **Legal pages:** `src/lib/legal.ts` holds the URLs of the PWA's public
    pages, `https://seibiapp.com/legal/terminos` and
    `https://seibiapp.com/legal/privacidad` (one copy of the text), and
    `openLegal()` opens them with `expo-web-browser`
    (SFSafariViewController, Custom Tabs). Sign-in and Perfil link them.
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
  - **Permission.** Asked only from the first run's last step, Avisos'
    push card and Perfil's switch, never at launch or sign-in. Android creates the `reminders`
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
    TTL). Its `data` names what the notification is about:
    `{ vehicleId, task? , reminder?, screen? }`. A ticket saying
    `DeviceNotRegistered` deletes the token at once; the others keep
    their ticket's `receipt_id`, and at 14:30 UTC pg_cron calls the
    function again with `{"receipts": true}`, which reads the receipts
    and deletes the tokens whose receipt says `DeviceNotRegistered`.
  - **Tap.** A tapped notification opens the Reminder it is about, Avisos
    when it told several, or the Vehicle (`notificationTarget`),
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
    `appointment/`, `estimate/`, `chat/`, `profile/`, `task/` (the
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
  - `check-contrast.ts` imports the palettes (`light`, `night`)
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
  by hand, the first way unless there is a reason not to:
  - From a machine, after `eas login`: `cd apps/mobile && eas build
    --profile preview --platform ios --local --output <file>.ipa`, then
    `eas upload --platform ios --build-path <file>.ipa`, which prints the
    install link. Building on the machine costs nothing; it needs Xcode,
    fastlane and `EXPO_PUBLIC_APP_VARIANT=production`. Without `--local`
    EAS builds it, and that is paid.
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
  launch (SEI-104). The app shows what it will bring; buying it and its
  limits are not built (`docs/PLAN.md`).

### Libraries

What replaces each part of the PWA. Install with `npx expo install` so
versions match the SDK.

| Need | PWA | Native |
| --- | --- | --- |
| Routing | TanStack Router | Expo Router (`Tabs` with Seibi's bar, stacks, `formSheet`, `Stack.Protected`) |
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
