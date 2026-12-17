---
name: verify
description: Drive Seibi's native app (apps/mobile, Expo dev build "Seibi Dev") on the iOS Simulator or the Android emulator with Maestro, the way a user does, and capture a video, screenshots and saved data as proof. Use before merging any PR that changes what a user sees or does in apps/mobile, to prove a feature from features/, or when asked to run, check or screenshot the native app.
---

# Verify Seibi's native app

Proof for `apps/mobile` comes from the running app, not from tests or a
clean compile. This skill launches the **Seibi Dev** development build
(`com.seibiapp.app.dev`) on a simulator or emulator that it owns, drives it
with [Maestro](https://docs.maestro.dev) flows, and keeps the evidence
outside git.

Everything goes through one helper, run from `apps/mobile`:

```bash
.agents/skills/verify/scripts/verify.sh launch  ios|android [--rebuild]
.agents/skills/verify/scripts/verify.sh doctor  ios|android
.agents/skills/verify/scripts/verify.sh drive   ios|android <flow>
.agents/skills/verify/scripts/verify.sh batch   ios|android
.agents/skills/verify/scripts/verify.sh reset   ios|android [--check]
.agents/skills/verify/scripts/verify.sh cleanup [ios|android|all]
.agents/skills/verify/scripts/verify.sh a11y    ios|android large-text|reduce-motion|reset
.agents/skills/verify/scripts/verify.sh where
```

`<flow>` is a file name in `flows/` without `.yaml`. The feature map in
[`features/README.md`](features/README.md) says which flow proves which
feature.

## Requirements

- Run `pnpm install` at the repo root first.
- iOS: Xcode with an iOS Simulator runtime (`xcrun simctl list runtimes`
  shows one; if not, `xcodebuild -downloadPlatform iOS`). Optional:
  [simslim](https://github.com/MobAI-App/simslim) slims the simulator
  (`brew install mobai-app/tap/simslim`); see Slim simulator.
- Android: the SDK in `~/Library/Android/sdk` (or `ANDROID_HOME`), Java 17,
  and the AVD `seibi-pixel` (`emulator -list-avds`).
- Maestro: `maestro` on `PATH`, or `~/.maestro/bin/maestro`, or
  `MAESTRO_BIN`.
- Optional: `ffmpeg` on `PATH` (`brew install ffmpeg`) writes a small copy
  of each recording for the Linear ticket; see Evidence.

## Launch

```bash
cd apps/mobile
.agents/skills/verify/scripts/verify.sh launch android   # or ios
```

What it does, in order:

1. **Device.** iOS: finds the simulator named `Seibi Verify` (creates it as
   an iPhone 17 on the newest iOS runtime that supports the device type if
   it is missing — a single-device runtime like the iPhone-Air-only
   `iOS-27-2-iPhone19-4` cannot host it — and restarts it
   once: a new iOS 27 simulator ignores dark-mode changes until its first
   reboot). With [simslim](https://github.com/MobAI-App/simslim) installed it
   slims the simulator before driving it (`SEIBI_VERIFY_SLIM=0` keeps it
   stock; see Slim simulator), boots it and opens the device window:
   Simulator.app, or DeviceHub on Xcode 27. It pre-approves the dev
   client's `exp+seibi` scheme
   so no "Open in Seibi Dev?" prompt appears. Android: boots the AVD
   `seibi-pixel` as `emulator-5560` if that serial is not already running,
   waits for `sys.boot_completed`, and maps the Metro port into the emulator
   with `adb reverse`.
2. **App.** First a dependency guard: `launch` refuses to build when
   `node_modules` doesn't match `pnpm-lock.yaml` (it compares pnpm's applied
   `node_modules/.pnpm/lock.yaml`) — run `pnpm install` at the repo root,
   then `launch <platform> --rebuild`. If Seibi Dev is not installed (or
   `--rebuild` is passed), it
   builds and installs it with `EXPO_PUBLIC_APP_VARIANT=development`.
   Android: `expo run:android --no-bundler` (prebuild, native build,
   install). iOS: `expo prebuild -p ios` when `ios/` is missing, then
   `xcodebuild` for the Simulator and `simctl install`, not
   `expo run:ios`: with the Sign in with Apple entitlement, Expo CLI asks
   for a signing certificate even for the Simulator, and the Simulator
   needs none. Build log: `$TMPDIR/seibi-verify-<port>/build-<platform>.log`.
   The first build takes 10+ minutes (Android ~18 on a cold Gradle cache);
   later ones are incremental. `launch ios --rebuild` regenerates `ios/`
   itself (`expo prebuild -p ios --clean`, then the pod-install step), so a
   newly added native module or config plugin gets linked. If `ios/` /
   `android/` were last generated for the production variant, regenerate
   first instead, then rebuild:

   ```bash
   EXPO_PUBLIC_APP_VARIANT=development npx expo prebuild --clean --no-install
   .agents/skills/verify/scripts/verify.sh launch ios --rebuild
   ```

   JavaScript changes need no rebuild.
3. **Metro.** Starts `expo start --port 8081` from `apps/mobile` (log in
   `$TMPDIR/seibi-verify-8081/metro.log`) unless a Metro already serving
   this checkout's Seibi Dev runs on that port. A port that serves any
   other app or another worktree is a failure, never something to drive.
4. **Warm-up.** Downloads the platform's bundle once, so flows don't time
   out on a cold Metro cache.
5. **Doctor.** Ends with the doctor below; `doctor: OK` means ready.

Ready means: `doctor: OK`. The app itself is opened by each flow (see
Drive), so a fresh install with no data is the starting state.

Teardown is `cleanup` (below).

## Doctor

```bash
.agents/skills/verify/scripts/verify.sh doctor android   # or ios
```

Read-only. It prints and checks: the git branch and commit being served,
the Maestro version, that Metro on the port answers and its manifest is
`Seibi Dev|seibi|<this checkout's apps/mobile>` (right app, development
variant, this worktree rather than another one), whether this helper
started that Metro, the Supabase project the app's bundle uses (it must be
seibi-dev), whether the test account is available (never the password),
that the simulator or emulator is booted, that
`com.seibiapp.app.dev` is installed (iOS also prints the installed display
name), and on Android the `adb reverse` for the port. Run it first
whenever anything looks off. A Metro the helper did not start may belong
to another session: don't drive it unless it is yours.

## Drive

```bash
.agents/skills/verify/scripts/verify.sh drive android app-launches   # or ios
```

`drive` runs `maestro test --device <udid|emulator-5560> flows/<flow>.yaml`
with these variables:

- `APP_ID`: `com.seibiapp.app.dev`.
- `DEV_URL`: the dev client link that cold-starts Seibi Dev on this Metro,
  in the SDK 58 format Expo CLI itself opens:
  `exp+seibi://?__expo_url=http%3A%2F%2Flocalhost%3A8081` plus
  `__expo_disable_fab=1&__expo_disable_auto_launch=1&__expo_disable_onboarding=1`,
  which keep the dev menu's floating button, auto-opened menu and
  onboarding out of the recording. `localhost` works on both platforms:
  the simulator shares the Mac's network, and `launch` maps the port into
  the emulator.
- `APP_URL`: `seibi-dev://`, Seibi Dev's own scheme, to open a route by
  deep link (`${APP_URL}sign-in`). `launch` pre-approves it on iOS too.
- `TEST_EMAIL`, `TEST_PASSWORD`: the seibi-dev test account (see Sign-in).
- `SUPABASE_URL`, `SUPABASE_KEY`: the app's seibi-dev URL and publishable
  key, for a flow script that calls the backend the way another device
  would. `doctor` fails unless the URL is seibi-dev.

Every flow starts with `startRecording`, then `stopApp` and
`openLink: ${DEV_URL}`: a cold start, splash included. It ends with
`takeScreenshot` and `stopRecording`.

Writing a flow for a new feature:

- Target elements by `testID` (`id:` in Maestro); both platforms expose
  it. Add a `testID` to the component if the element has none. Visible
  text is the fallback, and only for copy the feature owns.
- Wait with `extendedWaitUntil`, never fixed sleeps.
- Assert the resulting state after each action, not only the last screen.
- Name screenshots after the state they prove (`takeScreenshot:
  service-saved`).
- Copy `flows/app-launches.yaml` as the starting point and keep the
  recording around the whole journey.
- Maestro reads a label's words (its text or accessibility text), never
  its pixels, so an assertion passes on a label that is drawn cut or a
  pill drawn square. Prove what the eye would catch with a screen-side
  readout a flow can assert (the UI kit's `fit: ok`) or a pixel check.

### Pixel checks

A flow can crop a screenshot to one element:

```yaml
- takeScreenshot:
    path: round-01-chip-count
    cropOn:
      id: kit-chip-all-count
```

After the flow, `drive` runs `scripts/round-check.py` on every crop named
`round-*`: the element must show what is behind it at its four corners,
not its own fill (its fill is the crop's most common colour). Any square
corner fails the run; the results are in `round-check.txt`. Crop elements
whose fill differs from their background, and not while they are pressed
(a pressed button is scaled down inside its bounds). Mind what the
`testID` changes: it keeps React Native from flattening the view, and
Android's square-corner bug only hits flattened views (docs/DESIGN.md →
Corners on Android). To check a view for that bug, put the `testID` on a
plain wrapper around it, as `Chip` does for its count. Android lists views
inside a button in its hierarchy; iOS doesn't, so crops of those run on
Android only (`runFlow` `when: platform: Android`).

## Sign-in

Every route but sign-in needs a session. A flow that goes past the sign-in
screen runs `runFlow: sign-in.yaml` right after opening the app: it signs
in with the email + password test sign-in when the sign-in screen shows,
answers the first-run questions the short way when the account hasn't
finished them (`first-run-finish.yaml`), and ends on Inicio (`id:
home-screen`) either way. That form exists only in development and
preview builds; `verify.sh` starts Metro with `EXPO_PUBLIC_TEST_SIGN_IN=1`.

- **Account:** `e2e@seibi.test` on seibi-dev, dedicated to these flows
  (not `prueba@seibi.test`, the «Ana» screenshot account).
- **Password:** never in git. `verify.sh` takes `SEIBI_TEST_EMAIL` and
  `SEIBI_TEST_PASSWORD` from the environment (CI), else reads them from
  `~/.config/seibi/test-account.env` (`SEIBI_TEST_ACCOUNT_FILE` overrides
  the path; mode 600). `drive` refuses a flow that signs in without them,
  and replaces the password with `<test-password>` in the run's logs.
- **The app's backend:** `apps/mobile/.env.local` (gitignored; template in
  `.env.example`) with the seibi-dev URL and publishable key. `doctor`
  prints which Supabase project the bundle uses and fails unless it is
  seibi-dev.
- **Destructive flows** (`delete-account`, `account-deleted-elsewhere`)
  delete the test account; recreate it before anything else signs in
  ([`features/auth.md`](features/auth.md) → Gotchas).

## Reset the test account

```bash
.agents/skills/verify/scripts/verify.sh reset ios            # or android
.agents/skills/verify/scripts/verify.sh reset ios --check    # only read
```

Every flow shares the one test account, and a failed run can leave its
data behind (a dated «Cambio de aceite», a stray Service, an open
Appointment, an extra Vehicle) and fail the next flow that assumes the
baseline. `reset` puts the account back to that baseline
([`features/README.md`](features/README.md) → Test account baseline):
one active Toyota Yaris 2015 and nothing else live on it, and the
first-run profile. Run it before driving a flow on a ticket, whenever a
flow fails on data rather than on the app, and before a full run (`batch`
runs it first by itself).

It runs `flows/test-account-reset.yaml`, whose script
(`flows/scripts/reset-test-account.js`) signs in as the test account with
its password and writes only through Supabase's REST API under the
account's own RLS, the way the app changes the same rows: Vehicles and
Services withdrawn, Appointments canceled, hand-written Reminders deleted
(`deleted_at`), Routines and Reminder states deleted. One thing the app
doesn't do: it also deletes the withdrawn Services' invoice files. No service key, no Supabase CLI, and
it refuses any URL but seibi-dev's. It needs the booted device (Maestro
runs the script there), not Metro or the app. It is idempotent: a second
reset changes nothing.

It logs the account's state before and after as JSON (Vehicles with their
odometer, live Services, open Appointments, hand-written Reminders,
Routines, Reminder states, the profile, the withdrawn Vehicles and AI rows
counted) and saves it as `before.json` and `after.json` in
`~/seibi-verify/<YYYYMMDD-HHMMSS>-test-account-<reset|check>-<platform>/`:
that is the read-only seibi-dev evidence for the PR. `--check` writes
nothing and saves only `before.json`. It fails if the account doesn't end
at the baseline.

The account is shared: never reset while another session drives a flow
on it.

## Evidence

Each `drive` writes one run folder outside git:

```
~/seibi-verify/<YYYYMMDD-HHMMSS>-<flow>-<platform>/
  doctor.txt                              doctor output at the start of the run
  maestro.log                             Maestro's console output
  report.xml                              JUnit result
  <timestamp>/<flow name>/
    startRecording/<name>.mp4             the video of the whole journey
    takeScreenshot/<name>.png             the screenshots (crops too)
    commands.json, logs/                  each command's result, device logs
  debug/                                  Maestro's debug output
```

`verify.sh where` prints the root (`SEIBI_VERIFY_EVIDENCE` overrides it).
With `ffmpeg` on `PATH`, `drive` also writes `<name>.linear.mp4` beside
every recording: a small copy (1600 px high, re-encoded smaller at 1280 px
when it would pass 10 MB) that fits Linear's upload limit, for attaching
to the ticket. The original mp4 stays the evidence.

`drive` fails if the flow fails, no video was recorded or a `round-*` crop
has a square corner (`round-check.txt`), and lists the video and
screenshots it wrote.

Proof standards for a PR (`AGENTS.md` → "Prove it works"):

- Drive the real user path: the screens and controls a person uses. No
  test-only routes, internal setters, or seeded state the user could not
  have created.
- Capture the action and the resulting state: the video covers the whole
  journey; screenshots show the state after the key actions.
- Verify side effects beside what is visible. When a journey saves data,
  run a read-only `SELECT` against the hosted **seibi-dev** Supabase
  project (Supabase MCP `execute_sql`) that shows the saved row, and paste
  the query and result in the PR. Never write to seibi-dev by hand to make
  a journey pass, and never touch production. Two setup writes are
  allowed: `flows/scripts/reset-first-run.js` puts the test account back
  to before its first run (the profile fields a new account has empty),
  because no user can undo a finished first run and the first-run flows
  need one to prove; and `verify.sh reset` (see Reset the test account)
  puts it back to the baseline the flows start from. Neither writes
  anything a journey then asserts.
- Mocks only where a production boundary already isolates the outside
  system.
- Drive only the ticket's own flow, on its main path, on iOS, on the
  final commit. Leave other screens' flows to the full run (below), and
  edge cases and rules to unit tests (vitest, in CI).
- Add an Android run only when the change touches platform-specific code:
  `*.ios.tsx` / `*.android.tsx`, `@expo/ui`, glass, the floating [+], or
  an Android-only workaround. If a required platform can't run, say so in
  the PR as an unchecked box; never report it as verified through the
  other.
- Attach the video to the Linear ticket and link it from the PR. Update
  the feature's file in `features/` in the same PR.

## Full run

```bash
.agents/skills/verify/scripts/verify.sh batch ios      # then: batch android
```

Only when Saul asks for it. After `launch` and `doctor: OK`, `batch`
first resets the test account (`reset`; it stops there if the reset
fails, since every flow would then fail on data), then drives every flow the feature map ([`features/README.md`](features/README.md)
→ Features) names, one after another in map order, through `drive`, and
keeps going after a failure. It leaves out subflows (named there as
`<name>.yaml`; they record no video) and the destructive flows
(`delete-account`, `account-deleted-elsewhere`). A flow named
`<flow>-cleanup`, if one exists, runs right before its `<flow>` and again
when that flow fails. A flow whose
header asks for large text or Reduce Motion gets that `a11y` setting
first and `a11y reset` after.

It ends with a table, one row per run: flow, PASS or FAIL, time and the
run's evidence folder, also kept in
`~/seibi-verify/<YYYYMMDD-HHMMSS>-batch-<platform>/summary.txt` beside
each drive's console log and `doctor.txt`. It exits non-zero when any run
failed. Give each failure its own small fix PR that links its ticket, or
a Linear ticket when it is bigger, and put the table in the PR or ticket
that asked for the run.

## Cleanup

```bash
.agents/skills/verify/scripts/verify.sh cleanup        # or: cleanup ios | cleanup android
```

It stops only what `launch` started, tracked in
`$TMPDIR/seibi-verify-<port>/`: the emulator (if `launch` booted it) and
the `adb reverse` rule, the simulator (shut down if `launch` booted it; the
`Seibi Verify` device stays for the next run), and, on a full cleanup
only, Metro (the process group of the PID that owned the port, checked
again before the kill). `cleanup ios` or `cleanup android` leaves Metro up
for the other platform. It never kills by process name and never deletes
`~/seibi-verify`: the evidence survives. The logs in
`$TMPDIR/seibi-verify-<port>/` (`metro.log`, `emulator.log`,
`build-<platform>.log`) stay for debugging and are overwritten by the next
run. Run cleanup after every failed attempt too.

## Accessibility settings

```bash
.agents/skills/verify/scripts/verify.sh a11y ios large-text      # or: reduce-motion | reset
```

Maestro can switch dark mode (`setDarkMode`) but not the text size or
Reduce Motion, so `a11y` sets them on the device before a flow that needs
them: `large-text` is iOS's largest accessibility size
(`accessibility-extra-extra-extra-large`) or Android's font scale 2.0;
`reduce-motion` is iOS's Reduce Motion or Android's «Remove animations»
(the three animation scales at 0). The text size applies while the app
runs; Reduce Motion is read at launch, so the flow's cold start picks it
up. `reset` puts back the defaults and prints the result. The device is
shared: run `reset` after every such run, failed ones too.

## Helpers

- `scripts/verify.sh`: the launch, doctor, drive, batch, reset, cleanup
  and a11y commands above. Run it with no arguments for usage. Settings, all optional:
  `SEIBI_VERIFY_PORT` (Metro port, default 8081; use another to run beside
  a Metro you don't own), `SEIBI_VERIFY_EVIDENCE` (evidence root),
  `SEIBI_VERIFY_AVD` (default `seibi-pixel`), `SEIBI_VERIFY_EMU_PORT`
  (default 5560), `SEIBI_VERIFY_SIM` (default `Seibi Verify`),
  `MAESTRO_BIN`, and the test account (`SEIBI_TEST_EMAIL`,
  `SEIBI_TEST_PASSWORD`, `SEIBI_TEST_ACCOUNT_FILE`; see Sign-in).
- `flows/*.yaml`: one Maestro flow per feature journey, named in the
  feature's file. `flows/sign-in.yaml`, `flows/open-profile.yaml`, `flows/close-sheet.yaml`, `flows/go-back.yaml`,
  `flows/skip-intro.yaml`, `flows/ui-kit-open.yaml` and `flows/first-run-finish.yaml` are subflows, not driven alone.
  `flows/test-account-reset.yaml` is run by `verify.sh reset` only.
  `flows/scripts/` holds the JavaScript that flows run with `runScript`.

## Slim simulator

With [simslim](https://github.com/MobAI-App/simslim) installed,
`launch ios` disables the background daemons a test simulator never needs
(iCloud sync, App Store, media analysis and the like) and reboots it once.
The disables persist until `simslim off <udid>` restores stock.

Measured 2026-11-16 on iOS 27.2: 3.19 GB → 1.38 GB memory and 267 → 97
processes per simulator. The auth, app-shell, theme and ui-kit flows pass
identically on a slim simulator.

Two features are off when slim and break flows that need them: push
(`com.apple.apsd`) and the photo library (`photos`; `drive` turns it back
on for a flow that asks for photos, see Photos). After `launch`, turn
one back on without a reboot — `simslim enable <udid> com.apple.apsd` or
`simslim enable <udid> photos` — and check what a flow needs with
`simslim doctor <udid> --requires push,photos`. `SEIBI_VERIFY_SLIM=0`
keeps the simulator stock instead.

## Photos

A flow that picks a photo from the system picker names it in its header,
one line per flow: `# Photos: media/invoice.jpg` (paths under `flows/`).
`drive` adds each one to the device's photo library before the flow
starts: on iOS `xcrun simctl addmedia <udid> <file>`, after `simslim
enable <udid> photos` when the simulator is slim (slim turns the library
off); on Android `adb push` to `/sdcard/Pictures/` and a media-scanner
broadcast. Adding a photo again only adds a copy. To seed by hand, run
the same `simctl addmedia` command.

## Isolation

- One Metro per port. Two sessions (two worktrees) can run side by side
  with different `SEIBI_VERIFY_PORT` values, but they share the
  `Seibi Verify` simulator and the `seibi-pixel` emulator, and each install
  of Seibi Dev replaces the other's. Don't drive the same device from two
  sessions at once; wait, or use another simulator name and AVD.
- Seibi Dev and Seibi (`com.seibiapp.app`) install side by side; the flows
  only touch Seibi Dev.

## Keeping it current

Every PR that changes what a user sees or does adds or updates its file in
`features/` (and its flow). `/maintain-verification-skill` audits the map
against the app.
