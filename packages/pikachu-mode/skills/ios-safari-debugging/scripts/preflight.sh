#!/usr/bin/env bash
# Preflight for physical-device or iOS Simulator WebKit work.
# Read-only: starts a task-owned proxy, stops it on exit. Mutates nothing.
#
#   bash preflight.sh [UDID] [PORT] [--serve]
#   bash preflight.sh --simulator <UDID> [PORT] [--serve]
#
# Without --serve the task-owned proxy is started for the check and stopped on exit.
# With --serve it is left running on success so control commands can use it; the
# script then prints the pid to stop later (see "Closing the session" in SKILL.md).
#
# Exit codes: 0 ready | 1 missing host tool | 2 device missing | 3 pairing validation failed
#             4 no inspectable page target | 5 proxy unreachable | 6 device query failed
#             7 simulator missing, unavailable, or not booted
set -uo pipefail

SERVE=0
MODE=physical
POSITIONAL=()
while [ "$#" -gt 0 ]; do
  case "$1" in
    --serve)
      SERVE=1
      shift
      ;;
    --simulator)
      MODE=simulator
      if [ "$#" -lt 2 ]; then
        printf 'Usage: bash preflight.sh --simulator <UDID> [PORT] [--serve]\n' >&2
        exit 2
      fi
      POSITIONAL+=("$2")
      shift 2
      ;;
    --help|-h)
      printf 'Usage: bash preflight.sh [UDID] [PORT] [--serve]\n       bash preflight.sh --simulator <UDID> [PORT] [--serve]\n'
      exit 0
      ;;
    *)
      POSITIONAL+=("$1")
      shift
      ;;
  esac
done

UDID="${POSITIONAL[0]:-}"
PORT="${POSITIONAL[1]:-${WEBKIT_PROXY_PORT:-19222}}"
PROXY_CONFIG_FILE=""
SIMULATOR_SOCKET=""
SIM_LIST_PORT=""
TARGET_PORT="$PORT"
FAIL=0
say()  { printf '%s\n' "$*"; }
ok()   { printf '  ok    %s\n' "$*"; }
bad()  { printf '  FAIL  %s\n' "$*"; FAIL=1; }
note() { printf '        %s\n' "$*"; }

say "== 1. host tools =="
REQUIRED_TOOLS=(ios_webkit_debug_proxy xcrun node curl python3)
if [ "$MODE" = physical ]; then
  REQUIRED_TOOLS+=(idevice_id idevicepair ideviceinfo)
elif [ -z "${SIMULATOR_WEBINSPECTOR_SOCKET:-}" ]; then
  REQUIRED_TOOLS+=(lsof)
fi
for t in "${REQUIRED_TOOLS[@]}"; do
  if p="$(command -v "$t" 2>/dev/null)"; then ok "$t -> $p"; else bad "$t not on PATH (brew install libimobiledevice ios-webkit-debug-proxy)"; fi
done

if command -v node >/dev/null 2>&1; then
  if node -e 'process.exit(typeof WebSocket === "function" ? 0 : 1)' 2>/dev/null; then
    ok "node $(node --version) has built-in WebSocket (no npm package needed)"
  else
    bad "node $(node --version) lacks global WebSocket (need Node >= 22)"
  fi
fi
[ "$FAIL" -eq 1 ] && { say ""; say "Host tools missing — install them before continuing."; exit 1; }

say ""
say "== 2. macOS Safari =="
if [ -d /Applications/Safari.app ]; then
  ok "Safari $(defaults read /Applications/Safari.app/Contents/Info.plist CFBundleShortVersionString 2>/dev/null) (native Develop menu)"
else
  bad "/Applications/Safari.app not found"
fi
[ -d "/Applications/Safari Technology Preview.app" ] && note "Safari Technology Preview also present (a separate inspector; it has not listed this device reliably)"

say ""
say "== 3. device connection =="
if [ "$MODE" = simulator ]; then
  if [ -z "$UDID" ]; then
    bad "simulator UDID is required"
    exit 7
  fi
  SIM_ERR_FILE="$(mktemp "${TMPDIR:-/tmp}/simctl-list.XXXXXX")" || {
    bad "could not create a temporary file for simctl diagnostics"
    exit 6
  }
  if SIMULATORS="$(xcrun simctl list devices -j 2>"$SIM_ERR_FILE")"; then
    SIMCTL_RC=0
  else
    SIMCTL_RC=$?
  fi
  SIM_ERR="$(cat "$SIM_ERR_FILE")"
  rm -f "$SIM_ERR_FILE"
  if [ "$SIMCTL_RC" -ne 0 ]; then
    bad "xcrun simctl list devices -j failed (exit $SIMCTL_RC)"
    [ -n "$SIM_ERR" ] && note "simctl diagnostic: $SIM_ERR"
    exit 6
  fi
  SIM_RECORD="$(python3 -c '
import json,sys
data = json.load(sys.stdin)
for runtime, devices in data.get("devices", {}).items():
    for device in devices:
        if device.get("udid") == sys.argv[1]:
            print("\t".join((device.get("name", ""), device.get("state", ""), runtime, str(device.get("isAvailable", True)).lower())))
            raise SystemExit(0)
raise SystemExit(2)
' "$UDID" <<<"$SIMULATORS")"
  SIM_RECORD_RC=$?
  if [ "$SIM_RECORD_RC" -ne 0 ]; then
    bad "simulator UDID $UDID was not found by simctl"
    exit 7
  fi
  IFS=$'\t' read -r SIM_NAME SIM_STATE SIM_RUNTIME SIM_AVAILABLE <<<"$SIM_RECORD"
  if [ "$SIM_AVAILABLE" != true ] || [ "$SIM_STATE" != Booted ]; then
    bad "simulator $SIM_NAME ($UDID) is $SIM_STATE, available=$SIM_AVAILABLE"
    note "Boot this task-owned simulator with xcrun simctl boot $UDID and wait with xcrun simctl bootstatus $UDID -b."
    exit 7
  fi
  ok "simulator $SIM_NAME ($UDID), $SIM_RUNTIME, Booted"

  if [ -n "${SIMULATOR_WEBINSPECTOR_SOCKET:-}" ]; then
    SIMULATOR_SOCKET="$SIMULATOR_WEBINSPECTOR_SOCKET"
  else
    SIM_SOCKET_PATHS="$(lsof -aUc launchd_sim -Fn 2>/dev/null | sed -n 's#^n\(.*com\.apple\.webinspectord_sim\.socket\)$#\1#p' | sort -u)"
    SIM_SOCKET_COUNT="$(printf '%s\n' "$SIM_SOCKET_PATHS" | awk 'NF { n++ } END { print n+0 }')"
    if [ "$SIM_SOCKET_COUNT" -eq 1 ]; then
      SIMULATOR_SOCKET="unix:$SIM_SOCKET_PATHS"
    elif [ "$SIM_SOCKET_COUNT" -gt 1 ]; then
      bad "multiple booted simulator WebInspector sockets were found"
      note "Set SIMULATOR_WEBINSPECTOR_SOCKET to the UNIX socket for simulator $UDID, using lsof -aUc launchd_sim -Fn to list them."
      exit 7
    else
      SIMULATOR_SOCKET="localhost:27753"
      note "No launchd_sim UNIX socket found; trying the proxy's documented default simulator socket $SIMULATOR_SOCKET."
    fi
  fi
  case "$SIMULATOR_SOCKET" in
    /*) SIMULATOR_SOCKET="unix:$SIMULATOR_SOCKET" ;;
    unix:*|*:* ) ;;
    *)
      bad "invalid simulator WebInspector socket address: $SIMULATOR_SOCKET"
      note "Use localhost:PORT, unix:/path/to/socket, or a UNIX socket path."
      exit 7
      ;;
  esac
  ok "simulator WebInspector socket $SIMULATOR_SOCKET"
else
  if [ -z "$UDID" ]; then
    DEVICE_ERR_FILE="$(mktemp "${TMPDIR:-/tmp}/idevice-id.XXXXXX")" || {
      bad "could not create a temporary file for idevice_id diagnostics"
      exit 6
    }
    if DEVICE_LIST="$(idevice_id -l 2>"$DEVICE_ERR_FILE")"; then
      DEVICE_RC=0
    else
      DEVICE_RC=$?
    fi
    DEVICE_ERR="$(cat "$DEVICE_ERR_FILE")"
    rm -f "$DEVICE_ERR_FILE"
    if [ "$DEVICE_RC" -ne 0 ]; then
      bad "idevice_id -l failed (exit $DEVICE_RC)"
      [ -n "$DEVICE_ERR" ] && note "idevice_id diagnostic: $DEVICE_ERR"
      exit 6
    fi
    UDID="$(printf '%s\n' "$DEVICE_LIST" | awk 'NF { print; exit }')"
  fi
  if [ -z "$UDID" ]; then
    bad "idevice_id -l returned no USB UDID"
    note "libimobiledevice did not list a USB device; compare macOS IORegistry and Apple's device tools before attributing this to a cable or trust state."
    exit 2
  fi
  ok "device UDID $UDID"
  DEVICE_INFO_ERR_FILE="$(mktemp "${TMPDIR:-/tmp}/ideviceinfo.XXXXXX")" || {
    bad "could not create a temporary file for device-info diagnostics"
    exit 6
  }
  for k in DeviceName ProductType ProductVersion BuildVersion; do
    if v="$(ideviceinfo -u "$UDID" -k "$k" 2>>"$DEVICE_INFO_ERR_FILE")"; then
      [ -n "$v" ] && ok "$k = $v"
    else
      INFO_RC=$?
      bad "ideviceinfo -k $k failed (exit $INFO_RC); device discovery changed during the check"
      [ ! -s "$DEVICE_INFO_ERR_FILE" ] || note "ideviceinfo diagnostic: $(cat "$DEVICE_INFO_ERR_FILE")"
      rm -f "$DEVICE_INFO_ERR_FILE"
      exit 6
    fi
  done
  rm -f "$DEVICE_INFO_ERR_FILE"

  PAIR_ERR_FILE="$(mktemp "${TMPDIR:-/tmp}/idevicepair.XXXXXX")" || {
    bad "could not create a temporary file for pairing diagnostics"
    exit 6
  }
  if idevicepair validate -u "$UDID" >"$PAIR_ERR_FILE" 2>&1; then
    rm -f "$PAIR_ERR_FILE"
    ok "pairing valid"
  else
    PAIR_RC=$?
    PAIR_ERR="$(cat "$PAIR_ERR_FILE")"
    rm -f "$PAIR_ERR_FILE"
    if printf '%s' "$PAIR_ERR" | grep -Eiq 'no device found|device .* not found|not connected|usbmuxd.*(unavailable|refused|not found)'; then
      bad "device query failed while validating pairing (idevicepair exit $PAIR_RC)"
      [ -z "$PAIR_ERR" ] || note "idevicepair diagnostic: $PAIR_ERR"
      exit 6
    fi
    bad "pairing validation failed (idevicepair exit $PAIR_RC)"
    [ -z "$PAIR_ERR" ] || note "idevicepair diagnostic: $PAIR_ERR"
    note "This result alone does not prove that the pairing record is absent; confirm the device connection before considering pairing."
    exit 3
  fi
fi

say ""
say "== 4. inspectable page target =="
if [ "$MODE" = simulator ]; then
  if ! [[ "$PORT" =~ ^[0-9]+$ ]] || [ "$PORT" -le 1 ] || [ "$((PORT + 9))" -gt 65535 ]; then
    bad "simulator page port must be numeric and leave ten available ports below 65536"
    exit 2
  fi
  SIM_LIST_PORT=$((PORT - 1))
  PROXY_CONFIG_FILE="$(mktemp "${TMPDIR:-/tmp}/ios-safari-sim-config.XXXXXX")" || {
    bad "could not create a temporary simulator proxy config"
    exit 5
  }
  printf 'null:%s,:%s-%s\n' "$SIM_LIST_PORT" "$PORT" "$((PORT + 9))" > "$PROXY_CONFIG_FILE"
fi
PROXY_LOG_FILE="$(mktemp "${TMPDIR:-/tmp}/ios-safari-proxy-${PORT}.XXXXXX")" || {
  [ -z "$PROXY_CONFIG_FILE" ] || rm -f "$PROXY_CONFIG_FILE"
  bad "could not create a temporary file for proxy diagnostics"
  exit 5
}
if [ "$MODE" = simulator ]; then
  ios_webkit_debug_proxy -s "$SIMULATOR_SOCKET" -c "$PROXY_CONFIG_FILE" --no-frontend >"$PROXY_LOG_FILE" 2>&1 &
else
  ios_webkit_debug_proxy -u "$UDID:$PORT" --no-frontend >"$PROXY_LOG_FILE" 2>&1 &
fi
PROXY_PID=$!
cleanup() {
  if [ -n "${PROXY_PID:-}" ] && kill -0 "$PROXY_PID" 2>/dev/null; then
    kill "$PROXY_PID" 2>/dev/null
    wait "$PROXY_PID" 2>/dev/null
  fi
  if [ "$SERVE" -ne 1 ]; then
    rm -f "$PROXY_LOG_FILE"
  fi
  [ -z "$PROXY_CONFIG_FILE" ] || rm -f "$PROXY_CONFIG_FILE"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

BODY=""
RESPONDED=0
TARGET_STATE=notarget
for _ in 1 2 3 4 5 6; do
  sleep 1
  if ! kill -0 "$PROXY_PID" 2>/dev/null; then
    break
  fi
  if [ "$MODE" = simulator ]; then
    DEVICE_CANDIDATE="$(curl -sS --max-time 3 "http://127.0.0.1:$SIM_LIST_PORT/json" 2>/dev/null)"
    DEVICE_CURL_RC=$?
    if [ "$DEVICE_CURL_RC" -ne 0 ] || [ -z "$DEVICE_CANDIDATE" ]; then
      continue
    fi
    RESPONDED=1
    SIMULATOR_PORT="$(printf '%s' "$DEVICE_CANDIDATE" | python3 -c '
import json,sys
try:
    devices=json.load(sys.stdin)
except Exception:
    raise SystemExit(0)
if isinstance(devices, list):
    for device in devices:
        if device.get("deviceId") == "SIMULATOR":
            port=device.get("url", "").rsplit(":", 1)[-1].split("/", 1)[0]
            if port.isdigit():
                print(port)
            break
')"
    if [ -z "$SIMULATOR_PORT" ]; then
      TARGET_STATE=nosimulator
      continue
    fi
    TARGET_PORT="$SIMULATOR_PORT"
    CANDIDATE="$(curl -sS --max-time 3 "http://127.0.0.1:$TARGET_PORT/json" 2>/dev/null)"
    CURL_RC=$?
    if [ "$CURL_RC" -ne 0 ] || [ -z "$CANDIDATE" ]; then
      continue
    fi
  else
    CANDIDATE="$(curl -sS --max-time 3 "http://127.0.0.1:$PORT/json" 2>/dev/null)"
    CURL_RC=$?
    if [ "$CURL_RC" -ne 0 ] || [ -z "$CANDIDATE" ]; then
      continue
    fi
  fi
  BODY="$CANDIDATE"
  RESPONDED=1
  if printf '%s' "$BODY" | grep -q 'webSocketDebuggerUrl'; then
    TARGET_STATE=ready
    break
  fi
done

if [ "$RESPONDED" -eq 0 ]; then
  if [ "$MODE" = physical ] && grep -q 'Error code: -17' "$PROXY_LOG_FILE"; then
    bad "Web Inspector service refused startup: Lockdown error -17 (password protected)"
    note "Device discovery and pairing succeeded; unlock the iPhone with its passcode, keep Safari foreground, then rerun. Do not re-pair."
  else
    bad "proxy on :$PORT returned nothing"
  fi
  if [ -s "$PROXY_LOG_FILE" ]; then
    while IFS= read -r line; do note "proxy: $line"; done < "$PROXY_LOG_FILE"
  fi
  exit 5
fi

if [ "$TARGET_STATE" = "ready" ]; then
  ok "inspectable page target available"
  if [ "$MODE" = simulator ]; then
    ok "simulator endpoint :$TARGET_PORT (device list :$SIM_LIST_PORT)"
  fi
  printf '%s' "$BODY" | python3 -c '
import json,sys
t = json.load(sys.stdin)
t = t[0] if isinstance(t, list) else t
print("        title:", t.get("title"))
print("        url:  ", t.get("url"))
print("        ws:   ", t.get("webSocketDebuggerUrl"))
' 2>/dev/null || note "(could not parse target details)"
elif printf '%s' "$BODY" | grep -q '"error"'; then
  bad "proxy reported no target: $BODY"
elif [ "$BODY" = "[]" ] || [ "$BODY" = "[ ]" ]; then
  bad "device reachable but the target list is empty"
else
  bad "unrecognised /json response: $(printf '%s' "$BODY" | head -c 200)"
fi

if [ "$TARGET_STATE" != "ready" ]; then
  if [ "$MODE" = simulator ] && [ "$RESPONDED" -eq 0 ]; then
    bad "simulator proxy on :$SIM_LIST_PORT returned nothing"
  elif [ "$MODE" = simulator ] && [ -z "$SIMULATOR_PORT" ]; then
    bad "proxy responded, but no SIMULATOR entry appeared on :$SIM_LIST_PORT"
  elif [ "$MODE" = simulator ]; then
    bad "simulator page list on :$TARGET_PORT did not contain an inspectable target"
  elif printf '%s' "$BODY" | grep -q '"error"'; then
    bad "proxy reported no target: $BODY"
  elif [ "$BODY" = "[]" ] || [ "$BODY" = "[ ]" ]; then
    bad "device reachable but the target list is empty"
  else
    bad "unrecognised /json response: $(printf '%s' "$BODY" | head -c 200)"
  fi
  say ""
  if [ "$MODE" = simulator ]; then
    say "Open Safari on this booted simulator and leave an inspectable page in the foreground, then rerun."
  else
    say "A human must do this on the device, then re-run the preflight:"
    say "  1. Unlock the iPhone/iPad and keep it unlocked."
    say "  2. Open the page in Safari and leave it in the foreground."
    say "  3. Enable Settings -> Apps -> Safari -> Advanced -> Web Inspector."
    say "  4. Accept a Trust prompt only if one is actually shown."
  fi
  say ""
  say "A target is transient: it disappears when the page is backgrounded, the"
  say "screen locks, or the inspection session ends. Re-running the proxy does not"
  say "bring it back; only the steps above do."
  exit 4
fi

say ""
if [ "$SERVE" -eq 1 ]; then
  say "READY — proxy left running; target endpoint :$TARGET_PORT (pid $PROXY_PID)."
  [ "$MODE" = physical ] || say "  Simulator device list: http://127.0.0.1:$SIM_LIST_PORT/json"
  say "  Keep this process open and use another shell for control commands."
  say "  Stop it with Ctrl-C here, or kill $PROXY_PID from another shell."
  say "  Control the page:    node scripts/webkit-control.mjs http://127.0.0.1:$TARGET_PORT --list"
  say "  Log file:            $PROXY_LOG_FILE"
  wait "$PROXY_PID"
else
  say "READY — target available on :$TARGET_PORT. Control it with scripts/webkit-control.mjs."
  say "  Re-run with --serve to leave a proxy running for control commands."
fi
