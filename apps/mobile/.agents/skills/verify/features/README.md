# Seibi native app verification map

This directory is the maintained source for verifying what a user sees and
does in `apps/mobile`. Read this index before driving the app, then use the
matching feature file as the recipe. The commands come from
[`../SKILL.md`](../SKILL.md); run them from `apps/mobile`.

## Baseline preconditions

- `verify.sh launch <ios|android>` has finished with `doctor: OK`.
- The device runs Seibi Dev (`com.seibiapp.app.dev`), built from the
  branch being proven (`doctor` prints branch and commit).
- Metro on the port serves this checkout's Seibi Dev and was started by
  `launch`.
- Never drive a Metro, simulator or emulator that this verification run did
  not start or check with `doctor`.

## Test account baseline

Every flow that signs in uses one seibi-dev test account and starts from
this state. `verify.sh reset <ios|android>` puts the account back to it
(`../SKILL.md` → Reset the test account); `batch` runs it first. Run it
before a ticket's flow and whenever a flow fails on leftover data.

- **Profile:** first run done (`onboarded_at` set), name «E2E», a
  Knowledge level, El Salvador · San Salvador (the Asistente's prices need
  the city), no goals, the notices as a new account has them.
- **Vehicles:** one active Toyota Yaris 2015 (the oldest active one, else
  the oldest withdrawn one, restored) with no usage of its own. Any other
  active Vehicle is withdrawn, other sessions' included. RLS has no delete
  on Vehicles, so withdrawn ones stay withdrawn and drop out of Mi flota's
  «retirados» after 30 days.
- **The Yaris's history:** no live Service, no Reminder state (no answer to
  «¿cuándo fue?», no snooze), no Routine, no open Appointment, no live
  hand-written Reminder.
- **Mileage:** the Yaris's readings stay. Readings are corrected, never
  deleted, so the odometer climbs with every `mileage` and `data-layer`
  run; flows read it from the screen and never assume a number.
- **Read-only for the account:** Estimate requests and chat messages
  (written by Edge Functions) stay; `reset` counts them.

`reset` logs the state before and after as JSON (`before.json`,
`after.json` in its run folder); `reset --check` only reads.

## Driving conventions

- Every flow cold-starts the app through `${DEV_URL}`; start each recipe
  from that state unless its preconditions say otherwise.
- On a phone's first launch the Intro opens before sign-in. Every flow that
  cold-starts the app runs `runFlow: skip-intro.yaml` right after opening
  it (`sign-in.yaml` does it too), so only the `intro` flow ever stops there.
- Before tapping something further down a screen, scroll to it with
  `centerElement: true` and `waitForAnimationToEnd`: the tab bar floats
  over the content, Maestro counts what is under it as visible, and a tap
  during a scroll is lost. `go-back.yaml` goes back from a pushed page.
- Target elements by `testID` (`id:` in Maestro). Visible text is the
  fallback, and only for copy the feature owns.
- Treat flow names, test IDs and expected text as literal.
- Wait with `extendedWaitUntil`, not fixed sleeps.
- Data a journey saves goes to the hosted seibi-dev project. Restore or
  remove it after the run, but keep the evidence.
- Inicio (the home, inside the tabs) needs a session. A flow that starts there runs
  `runFlow: sign-in.yaml` after opening the app; it signs in with the
  seibi-dev test account when the sign-in screen shows, and answers the
  first-run questions when the account hasn't finished them.

## Proof and skip reporting

- Proof is the run folder `drive` prints: the video
  (`startRecording/*.mp4`), screenshots (`takeScreenshot/*.png`),
  `maestro.log`, `report.xml` and `doctor.txt`.
- A journey that saves data also needs a read-only seibi-dev `SELECT`
  showing the saved row.
- Prove on the platforms the change's tier asks for (`AGENTS.md` → Prove
  it works: iOS, plus Android for platform-specific code). Report a
  platform that could not run, with the command tried and the unmet
  precondition.
- `verify.sh batch` drives every runnable flow this map names, in the
  order of the Features list below. Name a new flow there, and a subflow
  as `<name>.yaml`, so the full run drives the one and skips the other.
- Do not report a skipped entry point as verified through a different path.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the
user-visible behaviour. It then uses exactly four H2 sections in this
order.

1. `Sub-features` lists short IDs with one line for each behaviour.
2. `How to get to it (user POV)` lists every user entry point.
3. `Driving it with verify.sh` starts with `Preconditions:` and uses
   labelled bullets that pair each user action with an exact command or
   flow step and the observable result.
4. `Gotchas` lists traps that can waste or invalidate a verification run.

Keep implementation details out of the map. Name only user paths, stable
handles, required state, commands and observable proof.

## Features

- [The Intro](./intro.md): a phone's first launch, signed out, opens
  three still slides before Login, never shown again. Flow: `intro` (clears the app's data
  first); subflow `skip-intro.yaml` (run by every flow that cold-starts the
  app, `sign-in.yaml` included).
- [The app launches to Inicio](./app-launches.md): cold start, native
  splash, Inicio inside the tabs. Flow: `app-launches`.
- [The tabs, the [+] and links](./app-shell.md): four floating tabs that
  keep their place, the [+] and its actions, a link to a car. Flow:
  `app-shell`; subflows `open-profile.yaml`, `close-sheet.yaml`,
  `go-back.yaml`.
- [Inicio](./home.md): the sentence, the car on its platform, the odometer,
  «Próximos», the last Service. Flow: `home`.
- [Mi flota y el formulario del carro](./fleet.md): the list, adding a car,
  switching, withdrawing and restoring. Flow: `fleet`.
- [La página del carro](./vehicle-detail.md): Historial, Plan and Ficha, the
  usage and the readings, the missing car. Flow: `vehicle-detail`.
- [Avisos](./reminders.md): what is due, «Completa su ficha», a Reminder's
  page, putting it off, the person's own Reminders. Flow: `reminders`.
- [Agendar una cita](./appointments.md): planning a visit and finding it in
  Avisos. Flow: `appointments`.
- [Registrar un servicio](./service.md): the form, the Service's sheet, the
  history, removing it. Flow: `service`.
- [La factura de un servicio](./invoice.md): attached in the form, opened
  from the Service. No flow: by hand, on a phone.
- [Actualizar kilometraje](./mileage.md): the number pad, strictly above the
  last reading. Flow: `mileage`.
- [Asistente](./assistant.md): the questions, a price answered with its range
  and sources. One AI call per run. Flow: `assistant`.
- [Perfil](./profile.md): the name, the level, the notices, Seibi One,
  «Tema», the account. Flow: `profile`.
- [La primera vez](./first-run.md): the eleven steps of a new person. Flow:
  `first-run` (withdraws the account's cars: `reset` afterwards); subflow
  `first-run-finish.yaml` (run by `sign-in.yaml`); script
  `scripts/reset-first-run.js`.
- [The app speaks Spanish from es.json](./i18n.md): every word from
  `src/i18n/es.json`, no keys on screen, Spanish also on a device set to
  English. Flow: `i18n-shell`.
- [The theme follows the phone and the saved preference](./theme.md):
  «Claro» by default, «Oscuro», «Auto» with a live switch, the
  choice kept across a cold start. Flow: `theme`.
- [Sign-in, session and sign-out](./auth.md): Login (lockup, car,
  Apple and Google, the legal links), the protected routes, the test sign-in, the session surviving a
  relaunch, sign-out, account deletion and «Cuenta eliminada». Flows:
  `login` (the password-free video), `auth`;
  destructive:
  `delete-account`, `account-deleted-elsewhere`. Subflow for every flow
  that needs a session: `sign-in.yaml`.
- [The data layer reads and writes seibi-dev](./data-layer.md): the
  development-only «Revisión de datos» screen lists the test account's
  Vehicles, refuses and saves a standalone Mileage reading, and prints the
  formatters as Hermes renders them. Flow: `data-layer`.
- [The UI kit's sample screen shows every component and works](./ui-kit.md):
  every component of `src/ui/` in light and night, each control used once,
  the form sheet with the keyboard, the largest text size and Reduce
  Motion (Seibi Dev only, `seibi-dev://ui-kit`). Flows: `ui-kit`,
  `ui-kit-night`, `ui-kit-form`, `ui-kit-large-text`,
  `ui-kit-reduce-motion`; subflow `ui-kit-open.yaml`.
