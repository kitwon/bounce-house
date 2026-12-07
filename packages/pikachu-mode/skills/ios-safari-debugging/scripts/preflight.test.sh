#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
PREFLIGHT="$SCRIPT_DIR/preflight.sh"
TEST_BIN="$(mktemp -d "${TMPDIR:-/tmp}/ios-preflight-test.XXXXXX")"
trap 'rm -rf "$TEST_BIN"' EXIT

cat >"$TEST_BIN/idevice_id" <<'SH'
#!/bin/sh
case "${IDEVICE_ID_TEST_MODE:-}" in
  error)
    printf '%s\n' 'usbmuxd socket unavailable' >&2
    exit 23
    ;;
  empty)
    exit 0
    ;;
  valid)
    printf '%s\n' '00000000-0000-0000-0000-000000000000'
    ;;
  *)
    exit 99
    ;;
esac
SH
chmod +x "$TEST_BIN/idevice_id"

cat >"$TEST_BIN/ios_webkit_debug_proxy" <<'SH'
#!/bin/sh
if [ "${IWDP_TEST_MODE:-}" = locked ]; then
  printf '%s\n' 'Could not start com.apple.webinspector! Error code: -17' >&2
  exit 1
fi
if [ "${IWDP_TEST_MODE:-}" = simulator ]; then
  printf '%s\n' "$*" > "$PROXY_ARGS_FILE"
  while [ "$#" -gt 0 ]; do
    if [ "$1" = '-c' ]; then
      cat "$2" > "$PROXY_CONFIG_SNAPSHOT"
      break
    fi
    shift
  done
fi
exec sleep 30
SH

cat >"$TEST_BIN/ideviceinfo" <<'SH'
#!/bin/sh
if [ "${IDEVICE_INFO_TEST_MODE:-}" = missing ]; then
  printf '%s\n' 'ERROR: Device 00000000-0000-0000-0000-000000000000 not found!' >&2
  exit 255
fi
key=''
while [ "$#" -gt 0 ]; do
  if [ "$1" = '-k' ]; then
    key="$2"
    shift 2
  else
    shift
  fi
done
case "$key" in
  DeviceName) printf '%s\n' 'fixture device' ;;
  ProductType) printf '%s\n' 'iPhoneFixture1,1' ;;
  ProductVersion) printf '%s\n' '27.0' ;;
  BuildVersion) printf '%s\n' '24A1' ;;
esac
SH

cat >"$TEST_BIN/idevicepair" <<'SH'
#!/bin/sh
case "${PAIR_TEST_MODE:-}" in
  no-device)
    printf '%s\n' 'No device found with udid 00000000-0000-0000-0000-000000000000.' >&2
    exit 1
    ;;
  invalid-pairing)
    printf '%s\n' 'ERROR: Pairing record validation failed.' >&2
    exit 1
    ;;
esac
exit 0
SH

cat >"$TEST_BIN/curl" <<'SH'
#!/bin/sh
url=''
for arg in "$@"; do url="$arg"; done
if [ "${IWDP_TEST_MODE:-}" = locked ]; then
  exit 7
fi
if [ "${SIM_CURL_MODE:-}" = ready ]; then
  case "$url" in
    *:19222/json)
      printf '%s\n' '[{"deviceId":"SIMULATOR","url":"127.0.0.1:19223"}]'
      exit 0
      ;;
    *:19223/json)
      printf '%s\n' '[{"title":"simulator Safari","url":"https://fixture.invalid/","webSocketDebuggerUrl":"ws://127.0.0.1:19223/devtools/page/1"}]'
      exit 0
      ;;
  esac
fi
if [ "${CURL_MODE:-}" = ready ]; then
  printf '%s\n' '[{"title":"simulator Safari","url":"https://fixture.invalid/","webSocketDebuggerUrl":"ws://127.0.0.1:19223/devtools/page/1"}]'
  exit 0
fi
if [ ! -e "$CURL_STATE_FILE" ]; then
  : > "$CURL_STATE_FILE"
  printf '%s\n' '[]'
else
  printf '%s\n' '[{"title":"target after startup","url":"https://fixture.invalid/","webSocketDebuggerUrl":"ws://127.0.0.1:19222/devtools/page/1"}]'
fi
SH
chmod +x "$TEST_BIN/ios_webkit_debug_proxy" "$TEST_BIN/ideviceinfo" "$TEST_BIN/idevicepair" "$TEST_BIN/curl"

cat >"$TEST_BIN/xcrun" <<'SH'
#!/bin/sh
if [ "$#" -eq 4 ] && [ "$1" = simctl ] && [ "$2" = list ] && [ "$3" = devices ] && [ "$4" = -j ]; then
  cat "$SIMULATOR_FIXTURE"
  exit 0
fi
printf 'unexpected xcrun call: %s\n' "$*" >&2
exit 99
SH
chmod +x "$TEST_BIN/xcrun"

cat >"$TEST_BIN/lsof" <<'SH'
#!/bin/sh
if [ "${LSOF_TEST_MODE:-}" = one ]; then
  printf '%s\n' 'p1234' 'n/private/tmp/fixture/com.apple.webinspectord_sim.socket'
fi
SH
chmod +x "$TEST_BIN/lsof"

check_case() {
  local mode="$1" expected_rc="$2" expected_text="$3" output actual_rc
  set +e
  output="$(PATH="$TEST_BIN:$PATH" IDEVICE_ID_TEST_MODE="$mode" bash "$PREFLIGHT" 2>&1)"
  actual_rc=$?
  set -e

  if [ "$actual_rc" -ne "$expected_rc" ]; then
    printf 'FAIL: %s returned %s, expected %s\n%s\n' "$mode" "$actual_rc" "$expected_rc" "$output" >&2
    return 1
  fi
  if [[ "$output" != *"$expected_text"* ]]; then
    printf 'FAIL: %s output did not include %s\n%s\n' "$mode" "$expected_text" "$output" >&2
    return 1
  fi
}

check_case error 6 'idevice_id diagnostic: usbmuxd socket unavailable'
check_case empty 2 'idevice_id -l returned no USB UDID'

set +e
INFO_OUTPUT="$(PATH="$TEST_BIN:$PATH" IDEVICE_ID_TEST_MODE=valid IDEVICE_INFO_TEST_MODE=missing bash "$PREFLIGHT" 2>&1)"
INFO_RC=$?
set -e
if [ "$INFO_RC" -ne 6 ] || [[ "$INFO_OUTPUT" != *'ideviceinfo -k DeviceName failed'* ]] || [[ "$INFO_OUTPUT" != *'device discovery changed during the check'* ]]; then
  printf 'FAIL: preflight did not report device loss during info reads (exit %s)\n%s\n' "$INFO_RC" "$INFO_OUTPUT" >&2
  exit 1
fi

set +e
PAIR_OUTPUT="$(PATH="$TEST_BIN:$PATH" IDEVICE_ID_TEST_MODE=valid PAIR_TEST_MODE=no-device bash "$PREFLIGHT" 00000000-0000-0000-0000-000000000000 19224 2>&1)"
PAIR_RC=$?
set -e
if [ "$PAIR_RC" -ne 6 ] || [[ "$PAIR_OUTPUT" != *'device query failed while validating pairing'* ]] || [[ "$PAIR_OUTPUT" != *'idevicepair diagnostic: No device found'* ]]; then
  printf 'FAIL: preflight treated a missing device as a pairing failure (exit %s)\n%s\n' "$PAIR_RC" "$PAIR_OUTPUT" >&2
  exit 1
fi

set +e
PAIR_OUTPUT="$(PATH="$TEST_BIN:$PATH" IDEVICE_ID_TEST_MODE=valid PAIR_TEST_MODE=invalid-pairing bash "$PREFLIGHT" 00000000-0000-0000-0000-000000000000 19224 2>&1)"
PAIR_RC=$?
set -e
if [ "$PAIR_RC" -ne 3 ] || [[ "$PAIR_OUTPUT" != *'pairing validation failed'* ]] || [[ "$PAIR_OUTPUT" != *'This result alone does not prove that the pairing record is absent'* ]]; then
  printf 'FAIL: preflight did not distinguish pairing validation failure from device loss (exit %s)\n%s\n' "$PAIR_RC" "$PAIR_OUTPUT" >&2
  exit 1
fi

set +e
LOCKED_OUTPUT="$(PATH="$TEST_BIN:$PATH" IDEVICE_ID_TEST_MODE=valid IWDP_TEST_MODE=locked bash "$PREFLIGHT" 00000000-0000-0000-0000-000000000000 19224 2>&1)"
LOCKED_RC=$?
set -e
if [ "$LOCKED_RC" -ne 5 ] || [[ "$LOCKED_OUTPUT" != *'Lockdown error -17 (password protected)'* ]] || [[ "$LOCKED_OUTPUT" != *'Do not re-pair.'* ]]; then
  printf 'FAIL: preflight did not report the password-protected inspector failure (exit %s)\n%s\n' "$LOCKED_RC" "$LOCKED_OUTPUT" >&2
  exit 1
fi

set +e
RACE_OUTPUT="$(PATH="$TEST_BIN:$PATH" CURL_STATE_FILE="$TEST_BIN/curl-state" bash "$PREFLIGHT" 00000000-0000-0000-0000-000000000000 19222 2>&1)"
RACE_RC=$?
set -e
if [ "$RACE_RC" -ne 0 ] || [[ "$RACE_OUTPUT" != *'inspectable page target available'* ]] || [[ "$RACE_OUTPUT" != *'target after startup'* ]]; then
  printf 'FAIL: preflight did not recover from an initial empty target list (exit %s)\n%s\n' "$RACE_RC" "$RACE_OUTPUT" >&2
  exit 1
fi

SIMULATOR_UDID=11111111-2222-3333-4444-555555555555
cat >"$TEST_BIN/simulator-booted.json" <<JSON
{"devices":{"com.apple.CoreSimulator.SimRuntime.iOS-18-6":[{"name":"FM Safari Fixture","udid":"$SIMULATOR_UDID","state":"Booted","isAvailable":true}]}}
JSON
SIMULATOR_FIXTURE="$TEST_BIN/simulator-booted.json" PROXY_ARGS_FILE="$TEST_BIN/proxy-args" PROXY_CONFIG_SNAPSHOT="$TEST_BIN/proxy-config" LSOF_TEST_MODE=one IWDP_TEST_MODE=simulator SIM_CURL_MODE=ready PATH="$TEST_BIN:$PATH" bash "$PREFLIGHT" --simulator "$SIMULATOR_UDID" 19223 >"$TEST_BIN/simulator-output"
if ! rg -q 'simulator FM Safari Fixture .*Booted' "$TEST_BIN/simulator-output" || ! rg -q 'inspectable page target available' "$TEST_BIN/simulator-output" || ! rg -q 'simulator endpoint :19223' "$TEST_BIN/simulator-output" || ! rg -q -- '-s unix:/private/tmp/fixture/com.apple.webinspectord_sim.socket -c ' "$TEST_BIN/proxy-args" || ! rg -q '^null:19222,:19223-19232$' "$TEST_BIN/proxy-config"; then
  printf 'FAIL: simulator preflight did not resolve its WebInspector socket and target port\n%s\n%s\n%s\n' "$(cat "$TEST_BIN/simulator-output")" "$(cat "$TEST_BIN/proxy-args" 2>/dev/null || true)" "$(cat "$TEST_BIN/proxy-config" 2>/dev/null || true)" >&2
  exit 1
fi

cat >"$TEST_BIN/simulator-shutdown.json" <<JSON
{"devices":{"com.apple.CoreSimulator.SimRuntime.iOS-18-6":[{"name":"FM Safari Fixture","udid":"$SIMULATOR_UDID","state":"Shutdown","isAvailable":true}]}}
JSON
set +e
SHUTDOWN_OUTPUT="$(SIMULATOR_FIXTURE="$TEST_BIN/simulator-shutdown.json" PATH="$TEST_BIN:$PATH" bash "$PREFLIGHT" --simulator "$SIMULATOR_UDID" 19223 2>&1)"
SHUTDOWN_RC=$?
set -e
if [ "$SHUTDOWN_RC" -ne 7 ] || [[ "$SHUTDOWN_OUTPUT" != *'is Shutdown, available=true'* ]]; then
  printf 'FAIL: preflight did not reject a shutdown simulator (exit %s)\n%s\n' "$SHUTDOWN_RC" "$SHUTDOWN_OUTPUT" >&2
  exit 1
fi

printf '%s\n' 'preflight discovery diagnostics, pairing-versus-disconnect diagnosis, target polling, password-state diagnosis, and simulator transport passed'
