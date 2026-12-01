#!/usr/bin/env bash
# Drive Seibi Dev (the development variant of apps/mobile) on the iOS
# Simulator or the Android emulator with Maestro, and keep the evidence.
#
#   verify.sh launch  ios|android [--rebuild]   boot the device, install Seibi Dev, start Metro
#   verify.sh doctor  ios|android               read-only: is this instance worth driving?
#   verify.sh drive   ios|android <flow>        run flows/<flow>.yaml, record video + screenshots,
#                                               then check the corners of every round-* crop
#   verify.sh batch   ios|android               reset the test account, then drive every flow the
#                                               feature map names, one after another, and print a
#                                               pass/fail table (on request)
#   verify.sh reset   ios|android [--check]     put the seibi-dev test account back to the flows'
#                                               baseline (--check: only read); before/after.json
#   verify.sh cleanup [ios|android|all]         stop what launch started (all: Metro too); evidence stays
#   verify.sh a11y    ios|android <setting>     large-text | reduce-motion | reset: the device's
#                                               text size and motion settings, for flows that need them
#   verify.sh where                             print the evidence root
#
# Environment (all optional):
#   SEIBI_VERIFY_PORT      Metro port (default 8081). One Metro per port.
#   SEIBI_VERIFY_EVIDENCE  evidence root (default ~/seibi-verify), outside git
#   SEIBI_VERIFY_AVD       Android Virtual Device (default seibi-pixel)
#   SEIBI_VERIFY_EMU_PORT  emulator console port (default 5560 -> serial emulator-5560)
#   SEIBI_VERIFY_SIM       iOS Simulator name (default "Seibi Verify"), created if missing
#   SEIBI_VERIFY_SLIM      set to 0 to keep the iOS Simulator stock; by default
#                          launch slims it with simslim when it is installed
#   MAESTRO_BIN            Maestro CLI (default: maestro on PATH, else ~/.maestro/bin/maestro)
#   SEIBI_TEST_EMAIL       the seibi-dev test account, for flows that sign in; with
#   SEIBI_TEST_PASSWORD    SEIBI_TEST_PASSWORD. Unset: read from SEIBI_TEST_ACCOUNT_FILE
#   SEIBI_TEST_ACCOUNT_FILE  (default ~/.config/seibi/test-account.env), outside git
set -euo pipefail

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_DIR="$(cd "$SKILL_DIR/../../.." && pwd)"
FLOWS_DIR="$SKILL_DIR/flows"

APP_ID="com.seibiapp.app.dev"
DEV_CLIENT_SCHEME="exp+seibi"
# Seibi Dev's own deep-link scheme (app.config.ts), for flows that open a route directly.
APP_SCHEME="seibi-dev"
# The only Supabase project a verification run may talk to.
SEIBI_DEV_REF="blirxlxmmrhafomkykmr"
TEST_ACCOUNT_FILE="${SEIBI_TEST_ACCOUNT_FILE:-$HOME/.config/seibi/test-account.env}"
PORT="${SEIBI_VERIFY_PORT:-8081}"
EVIDENCE_ROOT="${SEIBI_VERIFY_EVIDENCE:-$HOME/seibi-verify}"
AVD="${SEIBI_VERIFY_AVD:-seibi-pixel}"
EMU_PORT="${SEIBI_VERIFY_EMU_PORT:-5560}"
SERIAL="emulator-$EMU_PORT"
SIM_NAME="${SEIBI_VERIFY_SIM:-Seibi Verify}"
SIM_TYPE="iPhone 17"
# Slimming cuts the simulator's memory roughly in half (SKILL.md → Slim simulator).
SLIM="${SEIBI_VERIFY_SLIM:-1}"
SIMSLIM="$(command -v simslim 2>/dev/null || true)"
ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
ADB="$ANDROID_HOME/platform-tools/adb"
EMULATOR="$ANDROID_HOME/emulator/emulator"
STATE_DIR="${TMPDIR:-/tmp}/seibi-verify-$PORT"

if [[ -n "${MAESTRO_BIN:-}" ]]; then MAESTRO="$MAESTRO_BIN"
elif command -v maestro >/dev/null 2>&1; then MAESTRO="$(command -v maestro)"
else MAESTRO="$HOME/.maestro/bin/maestro"; fi

# Metro must serve this checkout's apps/mobile as Seibi Dev, nothing else.
EXPECTED_METRO="Seibi Dev|seibi|$APP_DIR"

export EXPO_PUBLIC_APP_VARIANT=development
# The email + password test sign-in (development and preview builds only).
export EXPO_PUBLIC_TEST_SIGN_IN=1
mkdir -p "$STATE_DIR"

log() { printf '[verify] %s\n' "$*" >&2; }
die() { printf '[verify] FAIL: %s\n' "$*" >&2; exit 1; }

platform_arg() {
  case "${1:-}" in ios|android) echo "$1" ;; *) die "platform must be ios or android" ;; esac
}

# --- iOS Simulator -----------------------------------------------------------

sim_udid() {
  xcrun simctl list devices available -j | python3 -c '
import json, sys
name = sys.argv[1]
for runtime, devices in json.load(sys.stdin)["devices"].items():
    if "iOS" not in runtime: continue
    for d in devices:
        if d["name"] == name: print(d["udid"]); sys.exit(0)
' "$SIM_NAME"
}

sim_state() {
  xcrun simctl list devices -j | python3 -c '
import json, sys
for devices in json.load(sys.stdin)["devices"].values():
    for d in devices:
        if d["udid"] == sys.argv[1]: print(d["state"]); sys.exit(0)
' "$1"
}

# Prints the simulator's UDID and nothing else on stdout; everything else goes to stderr.
ensure_sim() {
  local udid runtime
  udid="$(sim_udid || true)"
  if [[ -z "$udid" ]]; then
    # The newest available runtime that can host an $SIM_TYPE: a single-device
    # runtime (e.g. the iPhone-Air-only iOS-27-2-iPhone19-4) sorts last but
    # cannot create other device types.
    runtime="$(xcrun simctl list runtimes available -j | python3 -c '
import json, sys
sim_type = sys.argv[1]
ios = [r for r in json.load(sys.stdin)["runtimes"] if r["platform"] == "iOS" and r["isAvailable"]]
fit = [r for r in ios if any(d["name"] == sim_type for d in r.get("supportedDeviceTypes", []))]
print(fit[-1]["identifier"] if fit else "")' "$SIM_TYPE")"
    [[ -n "$runtime" ]] || die "no iOS Simulator runtime can host $SIM_TYPE. Run: xcodebuild -downloadPlatform iOS"
    log "creating simulator \"$SIM_NAME\" ($SIM_TYPE, $runtime)"
    udid="$(xcrun simctl create "$SIM_NAME" "$SIM_TYPE" "$runtime")"
    # A new iOS 27 simulator ignores dark-mode changes until it has rebooted once.
    log "first boot of the new simulator, then a restart"
    xcrun simctl boot "$udid" >&2
    xcrun simctl bootstatus "$udid" -b >/dev/null
    xcrun simctl shutdown "$udid" >&2
  fi
  if [[ "$SLIM" != 0 ]]; then
    if [[ -z "$SIMSLIM" ]]; then
      log "simslim not installed: simulator stays stock (optional: brew install mobai-app/tap/simslim)"
    elif [[ "$(sim_state "$udid")" == Booted ]]; then
      if ! "$SIMSLIM" verify "$udid" >/dev/null 2>&1; then
        log "slimming simulator $udid (simslim on; it reboots)"
        "$SIMSLIM" on "$udid" >&2
        xcrun simctl bootstatus "$udid" -b >/dev/null
      fi
    elif "$SIMSLIM" on "$udid" --preserve-boot-state >/dev/null 2>&1; then
      log "simulator $udid slimmed"
    else
      log "simslim on --preserve-boot-state failed; continuing stock"
    fi
  fi
  if [[ "$(sim_state "$udid")" != "Booted" ]]; then
    log "booting simulator $udid"
    xcrun simctl boot "$udid" >&2
    echo "$udid" > "$STATE_DIR/sim-booted-by-us"
  fi
  xcrun simctl bootstatus "$udid" -b >/dev/null
  # Show the device for anyone watching; Maestro does not need the window.
  # Xcode 27 replaced Simulator.app with DeviceHub.
  local sim_app="$(xcode-select -p)/Applications/Simulator.app"
  local hub_app="$(xcode-select -p)/../Applications/DeviceHub.app"
  if [[ -d "$sim_app" ]]; then
    open -a "$sim_app" --args -CurrentDeviceUDID "$udid" >&2 2>/dev/null || true
  elif [[ -d "$hub_app" ]]; then
    open -a "$hub_app" >&2 2>/dev/null || true
  else
    log "no Simulator.app or DeviceHub.app found; Maestro does not need the window"
  fi
  # Pre-approve the dev client's and the app's schemes, so opening them shows no "Open in Seibi Dev?" prompt.
  local plist="$HOME/Library/Developer/CoreSimulator/Devices/$udid/data/Library/Preferences/com.apple.launchservices.schemeapproval.plist"
  local scheme key
  for scheme in "$DEV_CLIENT_SCHEME" "$APP_SCHEME"; do
    key="com.apple.CoreSimulator.CoreSimulatorBridge-->$scheme"
    /usr/libexec/PlistBuddy -c "Set :'$key' $APP_ID" "$plist" >/dev/null 2>&1 \
      || /usr/libexec/PlistBuddy -c "Add :'$key' string $APP_ID" "$plist" >/dev/null 2>&1
  done
  echo "$udid"
}

# --- Android emulator --------------------------------------------------------

emu_running() { "$ADB" devices 2>/dev/null | grep -q "^$SERIAL[[:space:]]*device"; }

ensure_emulator() {
  if ! emu_running; then
    "$EMULATOR" -list-avds | grep -qx "$AVD" || die "AVD $AVD not found (emulator -list-avds)"
    log "starting emulator $AVD as $SERIAL"
    ( set -m; nohup "$EMULATOR" -avd "$AVD" -port "$EMU_PORT" -no-snapshot-save -no-boot-anim -no-audio \
        > "$STATE_DIR/emulator.log" 2>&1 < /dev/null & echo $! > "$STATE_DIR/emulator.pid" ) >/dev/null 2>&1
  fi
  "$ADB" -s "$SERIAL" wait-for-device
  local i
  for i in $(seq 1 180); do
    [[ "$("$ADB" -s "$SERIAL" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == "1" ]] && break
    sleep 1
  done
  [[ "$("$ADB" -s "$SERIAL" shell getprop sys.boot_completed | tr -d '\r')" == "1" ]] || die "emulator did not finish booting"
  "$ADB" -s "$SERIAL" reverse "tcp:$PORT" "tcp:$PORT" >/dev/null
}

# --- Metro -------------------------------------------------------------------

metro_status() { curl -s --max-time 2 "http://localhost:$PORT/status" || true; }

# Prints "<name>|<slug>|<project root>" from the dev server's manifest.
metro_identity() {
  curl -s --max-time 10 -H "expo-platform: ${1:-ios}" -H 'accept: application/expo+json,application/json' \
    "http://localhost:$PORT" | python3 -c '
import json, sys
try:
    m = json.load(sys.stdin)
except Exception:
    print("unreadable|"); sys.exit(0)
c = (m.get("extra") or {}).get("expoClient") or m
root = (c.get("_internal") or {}).get("projectRoot")
print("%s|%s|%s" % (c.get("name"), c.get("slug"), root))'
}

ensure_metro() {
  if [[ "$(metro_status)" == "packager-status:running" ]]; then
    [[ "$(metro_identity)" == "$EXPECTED_METRO" ]] || die "port $PORT serves something else ($(metro_identity)); set SEIBI_VERIFY_PORT"
    log "Metro already running on $PORT"
    return
  fi
  log "starting Metro on $PORT (log: $STATE_DIR/metro.log)"
  # Own process group (set -m), no inherited stdio: the caller's pipe closes when launch ends.
  ( cd "$APP_DIR" || exit 1; set -m
    nohup ./node_modules/.bin/expo start --port "$PORT" > "$STATE_DIR/metro.log" 2>&1 < /dev/null & ) >/dev/null 2>&1
  local i
  for i in $(seq 1 120); do [[ "$(metro_status)" == "packager-status:running" ]] && break; sleep 1; done
  [[ "$(metro_status)" == "packager-status:running" ]] || die "Metro did not start; see $STATE_DIR/metro.log"
  # Record the process that owns the port (the package-manager shim may not be it).
  metro_listener > "$STATE_DIR/metro.pid"
}

metro_listener() { lsof -t -nP -iTCP:"$PORT" -sTCP:LISTEN 2>/dev/null | head -1; }

# Bundle once before driving, so the flow does not wait on a cold Metro cache.
warm_bundle() {
  local url
  url="$(curl -s --max-time 30 -H "expo-platform: $1" -H 'accept: application/expo+json,application/json' \
    "http://localhost:$PORT" | python3 -c 'import json,sys; print(json.load(sys.stdin)["launchAsset"]["url"])')"
  log "warming the $1 bundle"
  curl -s --max-time 600 -o /dev/null "$url" || die "Metro failed to bundle for $1; see $STATE_DIR/metro.log"
}

# The link that cold-starts Seibi Dev on this Metro, without the dev menu's
# onboarding, floating button or auto-opened menu. Same format Expo CLI
# (SDK 58) opens. localhost works on both: the simulator shares the Mac's
# network, and launch maps the port into the emulator with adb reverse.
dev_url() {
  local enc
  enc="$(python3 -c 'import sys, urllib.parse; print(urllib.parse.quote(sys.argv[1], safe=""))' "http://localhost:$PORT")"
  echo "$DEV_CLIENT_SCHEME://?__expo_url=$enc&__expo_disable_fab=1&__expo_disable_auto_launch=1&__expo_disable_onboarding=1"
}

# node_modules is current when pnpm's applied lockfile is byte-identical to the
# repo's; a stale install builds an app that can't resolve new modules.
deps_current() {
  local root
  root="$(git -C "$APP_DIR" rev-parse --show-toplevel 2>/dev/null)" || return 1
  [[ -f "$root/node_modules/.pnpm/lock.yaml" ]] && cmp -s "$root/node_modules/.pnpm/lock.yaml" "$root/pnpm-lock.yaml"
}

# --- Backend and test account --------------------------------------------------

# A value the app's bundle gets: the environment first, else apps/mobile/.env.local (what Expo loads).
app_env() {
  local name="$1"
  if [[ -n "${!name:-}" ]]; then echo "${!name}"; return; fi
  [[ -f "$APP_DIR/.env.local" ]] && sed -n "s/^$name=//p" "$APP_DIR/.env.local" | tail -1
}

# The seibi-dev test account (see SKILL.md → Sign-in). Never printed.
load_test_account() {
  if [[ -z "${SEIBI_TEST_EMAIL:-}" || -z "${SEIBI_TEST_PASSWORD:-}" ]] && [[ -f "$TEST_ACCOUNT_FILE" ]]; then
    SEIBI_TEST_EMAIL="$(sed -n 's/^SEIBI_TEST_EMAIL=//p' "$TEST_ACCOUNT_FILE" | tail -1)"
    SEIBI_TEST_PASSWORD="$(sed -n 's/^SEIBI_TEST_PASSWORD=//p' "$TEST_ACCOUNT_FILE" | tail -1)"
  fi
}

# Flows that sign in (directly or through sign-in.yaml) need the test account.
flow_signs_in() { grep -qE 'TEST_PASSWORD|sign-in\.yaml' "$FLOWS_DIR/$1.yaml"; }

# Maestro's logs and command records repeat what inputText typed; keep the password out of the evidence.
scrub_password() {
  [[ -n "${SEIBI_TEST_PASSWORD:-}" ]] || return 0
  # No match is the usual case: grep exits 1, which pipefail would turn into an exit.
  { grep -rlF -- "$SEIBI_TEST_PASSWORD" "$1" 2>/dev/null || true; } | while read -r file; do
    P="$SEIBI_TEST_PASSWORD" python3 -I -c '
import os, sys
path = sys.argv[1]
data = open(path, "rb").read().replace(os.environ["P"].encode(), b"<test-password>")
open(path, "wb").write(data)' "$file"
  done
}

# Builds Seibi Dev for the Simulator and installs it. Not `expo run:ios`: with
# Sign in with Apple in the entitlements, Expo CLI 58 wants a signing
# certificate even for a Simulator build (simulatorBuildRequiresCodeSigning)
# and stops with "No code signing certificates are available to use" on a Mac
# without one. The Simulator needs none: xcodebuild signs a Simulator build
# ad hoc and still embeds the entitlements.
build_ios() {
  local udid="$1" ios="$APP_DIR/ios"
  if [[ ! -d "$ios" ]]; then
    # Generates ios/ for the development variant and installs the pods.
    ( cd "$APP_DIR" && ./node_modules/.bin/expo prebuild -p ios ) || return 1
  fi
  if [[ ! -d "$ios/SeibiDev.xcodeproj" ]]; then
    log "ios/ was not generated for Seibi Dev; regenerate it (SKILL.md → Launch → App)"
    return 1
  fi
  # `expo prebuild --no-install` leaves no pods and no workspace.
  [[ -d "$ios/Pods" && -d "$ios/SeibiDev.xcworkspace" ]] || ( cd "$ios" && pod install ) || return 1
  xcodebuild -workspace "$ios/SeibiDev.xcworkspace" -scheme SeibiDev -configuration Debug \
    -destination "id=$udid" -derivedDataPath "$ios/build" COMPILER_INDEX_STORE_ENABLE=NO build || return 1
  xcrun simctl install "$udid" "$ios/build/Build/Products/Debug-iphonesimulator/SeibiDev.app"
}

# --- Commands ----------------------------------------------------------------

cmd_launch() {
  local platform rebuild="" udid
  platform="$(platform_arg "${1:-}")"; [[ "${2:-}" == "--rebuild" ]] && rebuild=1
  deps_current || die "node_modules doesn't match pnpm-lock.yaml: run pnpm install at the repo root, then launch $platform --rebuild"
  if [[ "$platform" == ios ]]; then
    udid="$(ensure_sim)"
    if [[ -n "$rebuild" ]]; then
      # Regenerate so a new native module or config plugin gets linked.
      # --no-install: build_ios runs pod install itself.
      ( cd "$APP_DIR" && ./node_modules/.bin/expo prebuild -p ios --clean --no-install ) \
        || die "expo prebuild failed"
    fi
    if [[ -n "$rebuild" ]] || ! xcrun simctl get_app_container "$udid" "$APP_ID" >/dev/null 2>&1; then
      log "building and installing Seibi Dev on $udid (first build takes several minutes)"
      build_ios "$udid" > "$STATE_DIR/build-ios.log" 2>&1 || die "iOS build failed; see $STATE_DIR/build-ios.log"
    fi
  else
    ensure_emulator
    if [[ -n "$rebuild" ]] || ! "$ADB" -s "$SERIAL" shell pm path "$APP_ID" 2>/dev/null | grep -q package:; then
      log "building and installing Seibi Dev on $SERIAL (first build takes several minutes)"
      ( cd "$APP_DIR" && ANDROID_SERIAL="$SERIAL" ./node_modules/.bin/expo run:android --device "$AVD" --no-bundler ) \
        > "$STATE_DIR/build-android.log" 2>&1 || die "Android build failed; see $STATE_DIR/build-android.log"
    fi
  fi
  ensure_metro
  warm_bundle "$platform"
  cmd_doctor "$platform"
}

cmd_doctor() {
  local platform ok=1 udid
  platform="$(platform_arg "${1:-}")"
  echo "app dir:   $APP_DIR"
  echo "git:       $(git -C "$APP_DIR" rev-parse --abbrev-ref HEAD 2>/dev/null) @ $(git -C "$APP_DIR" rev-parse --short HEAD 2>/dev/null)"
  if deps_current; then echo "deps:      node_modules matches pnpm-lock.yaml"
  else echo "deps:      node_modules doesn't match pnpm-lock.yaml: run pnpm install at the repo root"; ok=0; fi
  if [[ -x "$MAESTRO" ]]; then echo "maestro:   $("$MAESTRO" --version 2>/dev/null | tail -1) ($MAESTRO)"
  else echo "maestro:   MISSING ($MAESTRO)"; ok=0; fi
  if [[ "$(metro_status)" == "packager-status:running" ]]; then
    echo "metro:     running on $PORT, serves $(metro_identity "$platform")"
    [[ "$(metro_identity "$platform")" == "$EXPECTED_METRO" ]] || { echo "           expected $EXPECTED_METRO"; ok=0; }
    if [[ -f "$STATE_DIR/metro.pid" ]]; then echo "           started by verify.sh (pid $(cat "$STATE_DIR/metro.pid"))"
    else echo "           not started by verify.sh: do not drive it unless it is yours"; fi
  else echo "metro:     NOT running on $PORT"; ok=0; fi
  local supabase_url
  supabase_url="$(app_env EXPO_PUBLIC_SUPABASE_URL)"
  if [[ "$supabase_url" == "https://$SEIBI_DEV_REF.supabase.co" ]]; then echo "supabase:  $supabase_url (seibi-dev)"
  else echo "supabase:  ${supabase_url:-UNSET} is not seibi-dev; set EXPO_PUBLIC_SUPABASE_URL in apps/mobile/.env.local"; ok=0; fi
  load_test_account
  if [[ -n "${SEIBI_TEST_EMAIL:-}" && -n "${SEIBI_TEST_PASSWORD:-}" ]]; then echo "test user: $SEIBI_TEST_EMAIL (password set)"
  else echo "test user: not set (flows that sign in will refuse to run)"; fi
  if [[ "$platform" == ios ]]; then
    udid="$(sim_udid || true)"
    if [[ -n "$udid" && "$(sim_state "$udid")" == "Booted" ]]; then
      echo "simulator: \"$SIM_NAME\" $udid booted"
      # Informational only: whether the sim is slim never gates a run.
      if [[ "$SLIM" == 0 ]]; then echo "slim:      stock (SEIBI_VERIFY_SLIM=0)"
      elif [[ -z "$SIMSLIM" ]]; then echo "slim:      stock (simslim not installed)"
      else echo "slim:      $("$SIMSLIM" status "$udid" --json 2>/dev/null | python3 -c '
import json, sys
try:
    s = json.load(sys.stdin)
    print("%s/%s %s (simslim)" % (s["managedDisabled"], s["managedTotal"], s["verdict"]))
except Exception:
    print("unknown")')" || echo "slim:      unknown"; fi
      if xcrun simctl get_app_container "$udid" "$APP_ID" >/dev/null 2>&1; then
        echo "app:       $APP_ID installed ($(/usr/libexec/PlistBuddy -c 'Print :CFBundleDisplayName' "$(xcrun simctl get_app_container "$udid" "$APP_ID")/Info.plist"))"
      else echo "app:       $APP_ID NOT installed"; ok=0; fi
    else echo "simulator: \"$SIM_NAME\" not booted"; ok=0; fi
  else
    if emu_running; then
      echo "emulator:  $SERIAL ($("$ADB" -s "$SERIAL" emu avd name 2>/dev/null | head -1 | tr -d '\r')) booted"
      if "$ADB" -s "$SERIAL" shell pm path "$APP_ID" 2>/dev/null | grep -q package:; then echo "app:       $APP_ID installed"
      else echo "app:       $APP_ID NOT installed"; ok=0; fi
      "$ADB" -s "$SERIAL" reverse --list | grep -q "tcp:$PORT" && echo "reverse:   tcp:$PORT -> host" \
        || { echo "reverse:   tcp:$PORT MISSING"; ok=0; }
    else echo "emulator:  $SERIAL not running"; ok=0; fi
  fi
  if [[ "$ok" == 1 ]]; then echo "doctor:    OK"; else echo "doctor:    NOT READY (run: verify.sh launch $platform)"; return 1; fi
}

# The photos a flow's header asks for ("# Photos: media/<file>", paths under
# flows/), one per line, or nothing.
flow_photos() {
  sed -n '1,/^appId:/p' "$FLOWS_DIR/$1.yaml" | sed -n 's/^# Photos: *//p' | tr ' ' '\n' | sed '/^$/d' || true
}

# Puts a flow's photos in the device's photo library before it runs, so the
# system photo picker has them (SKILL.md → Photos). iOS: a slim simulator has
# the library off, so it is turned back on first; then `simctl addmedia`.
# Android: pushed to Pictures/ and indexed by the media scanner. A photo
# already there is added again; the picker shows the newest first.
seed_photos() {
  local platform="$1" device="$2" flow="$3" photo file
  while IFS= read -r photo; do
    file="$FLOWS_DIR/$photo"
    [[ -f "$file" ]] || die "$flow asks for $photo, which is not in $FLOWS_DIR"
    if [[ "$platform" == ios ]]; then
      if [[ -n "$SIMSLIM" ]] && "$SIMSLIM" verify "$device" >/dev/null 2>&1; then
        "$SIMSLIM" enable "$device" photos >&2 || log "WARN: simslim could not turn the photo library back on"
      fi
      # CoreSimulator can't read a checkout under a TCC-protected folder
      # (~/Desktop, ~/Documents): addmedia then hangs instead of failing.
      # Hand it a copy in this run's state dir.
      mkdir -p "$STATE_DIR/media"
      cp "$file" "$STATE_DIR/media/" || die "could not stage $photo in $STATE_DIR/media"
      xcrun simctl addmedia "$device" "$STATE_DIR/media/$(basename "$file")" || die "simctl addmedia $file failed"
    else
      "$ADB" -s "$device" push "$file" "/sdcard/Pictures/$(basename "$file")" >/dev/null || die "adb push $file failed"
      "$ADB" -s "$device" shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE \
        -d "file:///sdcard/Pictures/$(basename "$file")" >/dev/null || log "WARN: media scan of $(basename "$file") failed"
    fi
    log "photo library: added $photo"
  done < <(flow_photos "$flow")
}

cmd_drive() {
  local platform flow device run_dir status=0
  platform="$(platform_arg "${1:-}")"; flow="${2:-}"
  [[ -f "$FLOWS_DIR/$flow.yaml" ]] || die "no flow $FLOWS_DIR/$flow.yaml"
  load_test_account
  if flow_signs_in "$flow" && [[ -z "${SEIBI_TEST_EMAIL:-}" || -z "${SEIBI_TEST_PASSWORD:-}" ]]; then
    die "$flow signs in: set SEIBI_TEST_EMAIL and SEIBI_TEST_PASSWORD, or create $TEST_ACCOUNT_FILE (SKILL.md → Sign-in)"
  fi
  if [[ "$platform" == ios ]]; then device="$(sim_udid)"; else device="$SERIAL"; fi
  run_dir="$EVIDENCE_ROOT/$(date +%Y%m%d-%H%M%S)-$flow-$platform"
  mkdir -p "$run_dir"
  cmd_doctor "$platform" > "$run_dir/doctor.txt" || { cat "$run_dir/doctor.txt"; die "doctor failed; see above"; }
  seed_photos "$platform" "$device" "$flow"
  log "driving $flow on $platform; evidence: $run_dir"
  "$MAESTRO" test --device "$device" --no-ansi "$FLOWS_DIR/$flow.yaml" \
    -e APP_ID="$APP_ID" -e DEV_URL="$(dev_url)" -e APP_URL="$APP_SCHEME://" \
    -e TEST_EMAIL="${SEIBI_TEST_EMAIL:-}" -e TEST_PASSWORD="${SEIBI_TEST_PASSWORD:-}" \
    -e SUPABASE_URL="$(app_env EXPO_PUBLIC_SUPABASE_URL)" -e SUPABASE_KEY="$(app_env EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY)" \
    --test-output-dir "$run_dir" --debug-output "$run_dir/debug" \
    --format junit --output "$run_dir/report.xml" 2>&1 | tee "$run_dir/maestro.log" || status=1
  scrub_password "$run_dir"
  echo "evidence:  $run_dir"
  # Maestro nests artifacts as <run>/<timestamp>/<flow name>/{startRecording,takeScreenshot}/.
  find "$run_dir" \( -name '*.mp4' -o -name '*.png' \) -not -path "$run_dir/debug/*" -print | sed 's/^/  /'
  # A <name>.linear.mp4 copy of each video fits Linear's 10 MB upload limit;
  # the original stays the evidence. A failed encode never fails the run.
  if command -v ffmpeg >/dev/null 2>&1; then
    local video out size
    while IFS= read -r video; do
      out="${video%.mp4}.linear.mp4"
      # -nostdin: ffmpeg would otherwise read the loop's list of videos.
      ffmpeg -nostdin -hide_banner -loglevel error -y -i "$video" -vf scale=-2:1600 \
        -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p -an -movflags +faststart "$out" >/dev/null 2>&1 || true
      if [[ ! -s "$out" ]]; then
        log "WARN: ffmpeg could not encode $video"
        rm -f "$out"
        continue
      fi
      size="$(stat -f %z "$out")"
      if [[ "$size" -gt 10000000 ]]; then
        ffmpeg -nostdin -hide_banner -loglevel error -y -i "$video" -vf scale=-2:1280 \
          -c:v libx264 -preset slow -crf 32 -pix_fmt yuv420p -an -movflags +faststart "$out" >/dev/null 2>&1 || true
        size="$(stat -f %z "$out" 2>/dev/null || echo 0)"
        [[ "$size" -gt 10000000 ]] && log "WARN: $out is still over 10 MB ($(awk -v s="$size" 'BEGIN{printf "%.1f", s/1000000}') MB)"
      fi
      printf '  %s (%s MB)\n' "$out" "$(awk -v s="$size" 'BEGIN{printf "%.1f", s/1000000}')"
    done < <(find "$run_dir" -name '*.mp4' -not -name '*.linear.mp4' -not -path "$run_dir/debug/*" | sort)
  else
    log "ffmpeg not installed: no .linear.mp4 copies (optional: brew install ffmpeg)"
  fi
  find "$run_dir" -name '*.mp4' -not -name '*.linear.mp4' -not -path "$run_dir/debug/*" | grep -q . || { log "no video was recorded"; status=1; }
  # Crops named round-* are elements that must keep their rounded corners (SKILL.md → Pixel checks).
  local crops=()
  while IFS= read -r crop; do crops+=("$crop"); done < <(find "$run_dir" -name 'round-*.png' -not -path "$run_dir/debug/*" | sort)
  if [[ ${#crops[@]} -gt 0 ]]; then
    python3 "$SKILL_DIR/scripts/round-check.py" "${crops[@]}" | tee "$run_dir/round-check.txt" || status=1
  fi
  [[ "$status" == 0 ]] && echo "result:    PASS" || echo "result:    FAIL"
  return "$status"
}

# --- Batch ---------------------------------------------------------------------

# Flows that delete the test account; a batch never runs them (features/auth.md → Gotchas).
DESTRUCTIVE_FLOWS=(delete-account account-deleted-elsewhere)

is_destructive() {
  local d
  for d in "${DESTRUCTIVE_FLOWS[@]}"; do [[ "$1" == "$d" ]] && return 0; done
  return 1
}

# Every flow the feature map names, in map order: the backticked names under
# "## Features" in features/README.md that have a flows/<name>.yaml and record
# a video. Subflows (named there as <name>.yaml, recording nothing) and the
# destructive flows are left out.
map_flows() {
  local name seen=" "
  while IFS= read -r name; do
    [[ -f "$FLOWS_DIR/$name.yaml" && "$seen" != *" $name "* ]] || continue
    seen+="$name "
    grep -qE '^- startRecording' "$FLOWS_DIR/$name.yaml" || continue
    is_destructive "$name" && continue
    echo "$name"
  done < <(awk '/^## Features/ { f = 1; next } /^## / { f = 0 } f' "$SKILL_DIR/features/README.md" \
             | grep -oE '`[a-z0-9-]+`' | tr -d '`')
}

# The device setting a flow's header asks for ("Run `scripts/verify.sh a11y
# <ios|android> large-text` first"), or nothing.
flow_a11y() {
  sed -n '1,/^appId:/p' "$FLOWS_DIR/$1.yaml" \
    | grep -m1 -oE 'a11y <ios\|android> (large-text|reduce-motion)' | awk '{ print $NF }' || true
}

# One drive inside a subshell, so its die ends that run and not the batch.
# Never call it in a condition (if, ||, &&): bash would ignore set -e inside
# the drive. It sets BATCH_RC and appends a row to <batch dir>/rows.txt.
BATCH_N=0
BATCH_RC=0
batch_run() {
  local platform="$1" flow="$2" note="$3" dir="$4" command="${5:-drive}" log start evidence result
  BATCH_N=$((BATCH_N + 1))
  log="$dir/$(printf '%02d' "$BATCH_N")-$flow.log"
  start=$SECONDS
  set +e
  if [[ "$command" == reset ]]; then
    ( set -e; cmd_reset "$platform" ) 2>&1 | tee "$log"
  else
    ( set -e; cmd_drive "$platform" "$flow" ) 2>&1 | tee "$log"
  fi
  BATCH_RC=${PIPESTATUS[0]}
  set -e
  scrub_password "$dir"
  evidence="$(sed -n 's/^evidence:  //p' "$log" | tail -1)"
  if [[ "$BATCH_RC" == 0 ]]; then result=PASS; else result=FAIL; fi
  printf '%-50s %-6s %3dm%02ds  %s\n' "$flow${note:+ ($note)}" "$result" \
    $(((SECONDS - start) / 60)) $(((SECONDS - start) % 60)) "${evidence:-- (see $log)}" >> "$dir/rows.txt"
}

# Resets the test account (cmd_reset), then drives every flow the feature map
# names on one platform, one after another, and keeps going after a failure.
# A <flow>-cleanup runs right before its
# <flow> (so a run that died earlier can't fail it) and again when <flow>
# fails; a flow whose header asks for large text or Reduce Motion gets that
# setting first and `a11y reset` after. Run only when a full run is asked for.
cmd_batch() {
  local platform flow setting dir flows=() list passed failed
  platform="$(platform_arg "${1:-}")"
  while IFS= read -r flow; do flows+=("$flow"); done < <(map_flows)
  [[ ${#flows[@]} -gt 0 ]] || die "features/README.md names no flow to drive"
  list=" ${flows[*]} "
  load_test_account
  [[ -n "${SEIBI_TEST_EMAIL:-}" && -n "${SEIBI_TEST_PASSWORD:-}" ]] \
    || die "a batch signs in: set SEIBI_TEST_EMAIL and SEIBI_TEST_PASSWORD, or create $TEST_ACCOUNT_FILE (SKILL.md → Sign-in)"
  dir="$EVIDENCE_ROOT/$(date +%Y%m%d-%H%M%S)-batch-$platform"
  mkdir -p "$dir"
  cmd_doctor "$platform" > "$dir/doctor.txt" || { cat "$dir/doctor.txt"; die "doctor failed; see above"; }
  : > "$dir/rows.txt"
  log "batch on $platform: ${#flows[@]} flows, destructive ones skipped (${DESTRUCTIVE_FLOWS[*]}); summary: $dir/summary.txt"
  # Every flow starts from the baseline: without it, failures would be the data's, not the app's.
  batch_run "$platform" test-account-reset "" "$dir" reset
  [[ "$BATCH_RC" == 0 ]] || die "the test account reset failed, so no flow ran; see $dir/01-test-account-reset.log"
  for flow in "${flows[@]}"; do
    # A cleanup flow runs beside the flow it cleans up after, not in its own place.
    [[ "$flow" == *-cleanup && "$list" == *" ${flow%-cleanup} "* ]] && continue
    if [[ "$list" == *" $flow-cleanup "* ]]; then
      batch_run "$platform" "$flow-cleanup" "before $flow" "$dir"
    fi
    setting="$(flow_a11y "$flow")"
    if [[ -n "$setting" ]]; then
      ( cmd_a11y "$platform" "$setting" ) >&2 || log "WARN: a11y $setting failed before $flow"
    fi
    batch_run "$platform" "$flow" "" "$dir"
    if [[ "$BATCH_RC" != 0 && "$list" == *" $flow-cleanup "* ]]; then
      batch_run "$platform" "$flow-cleanup" "after $flow failed" "$dir"
    fi
    if [[ -n "$setting" ]]; then
      ( cmd_a11y "$platform" reset ) >&2 || log "WARN: a11y reset failed after $flow; reset the device by hand"
    fi
  done
  passed="$(grep -c ' PASS ' "$dir/rows.txt" || true)"
  failed="$(grep -c ' FAIL ' "$dir/rows.txt" || true)"
  {
    echo "batch:     $platform, $(git -C "$APP_DIR" rev-parse --abbrev-ref HEAD) @ $(git -C "$APP_DIR" rev-parse --short HEAD), $(date '+%Y-%m-%d %H:%M')"
    printf '%-50s %-6s %7s  %s\n' flow result time evidence
    cat "$dir/rows.txt"
    echo "result:    $passed passed, $failed failed"
  } | tee "$dir/summary.txt"
  [[ "$failed" == 0 ]]
}

# --- Test account reset --------------------------------------------------------

# Puts the seibi-dev test account back to the baseline every flow assumes
# (features/README.md → Test account baseline) with flows/test-account-reset.yaml:
# the account's own session under its RLS, never a service key. --check only
# reads. Maestro needs a booted device, not Metro or the app. The account's
# state before (and after) goes to before.json (after.json) in the run's folder.
cmd_reset() {
  local platform mode=reset device run_dir status=0 supabase_url which state log_file
  platform="$(platform_arg "${1:-}")"
  case "${2:-}" in
    "") ;;
    --check) mode=check ;;
    *) die "usage: verify.sh reset ios|android [--check]" ;;
  esac
  load_test_account
  [[ -n "${SEIBI_TEST_EMAIL:-}" && -n "${SEIBI_TEST_PASSWORD:-}" ]] \
    || die "the reset signs in: set SEIBI_TEST_EMAIL and SEIBI_TEST_PASSWORD, or create $TEST_ACCOUNT_FILE (SKILL.md → Sign-in)"
  supabase_url="$(app_env EXPO_PUBLIC_SUPABASE_URL)"
  [[ "$supabase_url" == "https://$SEIBI_DEV_REF.supabase.co" ]] \
    || die "the reset only runs against seibi-dev; the app's Supabase URL is ${supabase_url:-unset} (apps/mobile/.env.local)"
  if [[ "$platform" == ios ]]; then
    device="$(sim_udid)"
    [[ -n "$device" && "$(sim_state "$device")" == Booted ]] || die "the $SIM_NAME simulator is not booted: verify.sh launch ios first"
  else
    device="$SERIAL"
    emu_running || die "$SERIAL is not running: verify.sh launch android first"
  fi
  run_dir="$EVIDENCE_ROOT/$(date +%Y%m%d-%H%M%S)-test-account-$mode-$platform"
  mkdir -p "$run_dir"
  log "test account $mode on $platform; evidence: $run_dir"
  "$MAESTRO" test --device "$device" --no-ansi "$FLOWS_DIR/test-account-reset.yaml" \
    -e APP_ID="$APP_ID" -e MODE="$mode" \
    -e TEST_EMAIL="$SEIBI_TEST_EMAIL" -e TEST_PASSWORD="$SEIBI_TEST_PASSWORD" \
    -e SUPABASE_URL="$supabase_url" -e SUPABASE_KEY="$(app_env EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY)" \
    --test-output-dir "$run_dir" --debug-output "$run_dir/debug" \
    --format junit --output "$run_dir/report.xml" 2>&1 | tee "$run_dir/maestro.log" || status=1
  scrub_password "$run_dir"
  # The script logs each state as one JSON line, which Maestro writes to its
  # debug log as `… JsConsole: test-account before: {…}` (commands.json and
  # the logs also hold the script's source, which names the same prefix).
  log_file="$(find "$run_dir/debug" -name maestro.log | head -1)"
  [[ -n "$log_file" ]] && grep -m1 -oE "JsConsole: test-account (reset|check): .*" "$log_file" | sed 's/^JsConsole: //' || true
  for which in before after; do
    state=""
    [[ -n "$log_file" ]] && state="$(grep -m1 -oE "JsConsole: test-account $which: \{.*\}$" "$log_file" | sed "s/^JsConsole: test-account $which: //" || true)"
    [[ -n "$state" ]] || continue
    printf '%s\n' "$state" | python3 -I -m json.tool > "$run_dir/$which.json" || { log "$which state is not JSON"; status=1; }
    printf '%-10s %s\n' "$which:" "$run_dir/$which.json"
  done
  [[ -f "$run_dir/before.json" ]] || { log "the script logged no state; see $run_dir/maestro.log"; status=1; }
  [[ "$mode" == check || -f "$run_dir/after.json" ]] || status=1
  echo "evidence:  $run_dir"
  [[ "$status" == 0 ]] && echo "result:    PASS" || echo "result:    FAIL"
  return "$status"
}

cmd_cleanup() {
  local which="${1:-all}" pid pgid udid i
  # Metro serves both platforms, so only a full cleanup stops it.
  if [[ "$which" == all && -f "$STATE_DIR/metro.pid" ]]; then
    pid="$(cat "$STATE_DIR/metro.pid")"
    if [[ -n "$pid" && "$(metro_listener)" == "$pid" ]]; then
      pgid="$(ps -o pgid= -p "$pid" | tr -d ' ')"
      log "stopping Metro (pid $pid, process group $pgid)"
      kill -TERM -- "-$pgid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null || true
      for i in $(seq 1 10); do kill -0 "$pid" 2>/dev/null || break; sleep 1; done
      kill -0 "$pid" 2>/dev/null && kill -KILL "$pid" 2>/dev/null || true
    else
      log "Metro pid $pid no longer owns port $PORT; nothing to stop"
    fi
    rm -f "$STATE_DIR/metro.pid"
  fi
  if [[ "$which" == all || "$which" == android ]]; then
    "$ADB" -s "$SERIAL" reverse --remove "tcp:$PORT" >/dev/null 2>&1 || true
    if [[ -f "$STATE_DIR/emulator.pid" ]]; then
      log "stopping emulator $SERIAL"
      "$ADB" -s "$SERIAL" emu kill >/dev/null 2>&1 || kill -TERM "$(cat "$STATE_DIR/emulator.pid")" 2>/dev/null || true
      rm -f "$STATE_DIR/emulator.pid"
    fi
  fi
  if [[ "$which" == all || "$which" == ios ]] && [[ -f "$STATE_DIR/sim-booted-by-us" ]]; then
    udid="$(cat "$STATE_DIR/sim-booted-by-us")"
    log "shutting down simulator $udid"
    xcrun simctl shutdown "$udid" 2>/dev/null || true
    rm -f "$STATE_DIR/sim-booted-by-us"
  fi
  log "evidence kept in $EVIDENCE_ROOT"
}

# Accessibility settings the flows can't change themselves. Text size applies
# while the app runs; Reduce Motion is read at launch, so flows cold-start
# after it. `reset` puts back the defaults: run it before handing the device back.
cmd_a11y() {
  local platform setting udid
  platform="$(platform_arg "${1:-}")"; setting="${2:-}"
  case "$setting" in large-text|reduce-motion|reset) ;; *) die "setting must be large-text, reduce-motion or reset" ;; esac
  if [[ "$platform" == ios ]]; then
    udid="$(sim_udid)"; [[ -n "$udid" && "$(sim_state "$udid")" == "Booted" ]] || die "simulator not booted (run: verify.sh launch ios)"
    case "$setting" in
      large-text) xcrun simctl ui "$udid" content_size accessibility-extra-extra-extra-large ;;
      reduce-motion) xcrun simctl spawn "$udid" defaults write com.apple.Accessibility ReduceMotionEnabled -bool true ;;
      reset)
        xcrun simctl ui "$udid" content_size large
        xcrun simctl spawn "$udid" defaults write com.apple.Accessibility ReduceMotionEnabled -bool false ;;
    esac
    echo "text size: $(xcrun simctl ui "$udid" content_size)"
    echo "reduce motion: $(xcrun simctl spawn "$udid" defaults read com.apple.Accessibility ReduceMotionEnabled 2>/dev/null || echo 0)"
  else
    emu_running || die "emulator $SERIAL not running (run: verify.sh launch android)"
    local scale key
    case "$setting" in
      large-text) "$ADB" -s "$SERIAL" shell settings put system font_scale 2.0 ;;
      reduce-motion)
        # Android's «Remove animations»: Reanimated reads the transition scale.
        for key in transition_animation_scale window_animation_scale animator_duration_scale; do
          "$ADB" -s "$SERIAL" shell settings put global "$key" 0
        done ;;
      reset)
        "$ADB" -s "$SERIAL" shell settings put system font_scale 1.0
        for key in transition_animation_scale window_animation_scale animator_duration_scale; do
          "$ADB" -s "$SERIAL" shell settings put global "$key" 1
        done ;;
    esac
    echo "font scale: $("$ADB" -s "$SERIAL" shell settings get system font_scale | tr -d '\r')"
    scale="$("$ADB" -s "$SERIAL" shell settings get global transition_animation_scale | tr -d '\r')"
    echo "transition animation scale: $scale"
  fi
}

case "${1:-}" in
  launch) shift; cmd_launch "$@" ;;
  doctor) shift; cmd_doctor "$@" ;;
  drive) shift; cmd_drive "$@" ;;
  batch) shift; cmd_batch "$@" ;;
  reset) shift; cmd_reset "$@" ;;
  cleanup) shift; cmd_cleanup "$@" ;;
  a11y) shift; cmd_a11y "$@" ;;
  where) echo "$EVIDENCE_ROOT" ;;
  *) sed -n '2,30p' "${BASH_SOURCE[0]}"; exit 2 ;;
esac
