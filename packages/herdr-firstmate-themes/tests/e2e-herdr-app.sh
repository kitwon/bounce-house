#!/usr/bin/env bash
set -euo pipefail

# Isolated end-to-end test for Firstmate x Herdr Pixel Pack v2 using a fresh
# HERDR_APP_HOME and isolated HC_SESSION so the user's running Herdr window
# and terminals are never touched.
#
# Usage:
#   ./tests/e2e-herdr-app.sh [--save-shots <dir>]

SAVE_SHOTS=""
while [ $# -gt 0 ]; do
  case "$1" in
    --save-shots)
      SAVE_SHOTS="${2:-}"
      shift 2
      ;;
    -h|--help)
      echo "Usage: ./tests/e2e-herdr-app.sh [--save-shots <dir>]"
      exit 0
      ;;
    *)
      echo "Unknown arg: $1" >&2
      exit 1
      ;;
  esac
done

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
E2E_HOME="$(mktemp -d /tmp/herdr-pixel-e2e-home-XXXXXX)"
FAKE_FM_FIXTURE="$(mktemp -d /tmp/herdr-pixel-e2e-fm-XXXXXX)"
FAKE_FM_HOME="$FAKE_FM_FIXTURE/configured home"
FAKE_COMMON_DIR="$(mktemp -d /tmp/herdr-pixel-e2e-common-XXXXXX)"
E2E_SESSION="fm-pixel-e2e-$$"
APP_PID=""
SHOT_DIR="${SAVE_SHOTS:-$E2E_HOME/shots}"
mkdir -p "$SHOT_DIR"

cleanup() {
  set +e
  if [ -n "$APP_PID" ] && kill -0 "$APP_PID" >/dev/null 2>&1; then
    HERDR_APP_HOME="$E2E_HOME" herdr-app do window.close >/dev/null 2>&1 || true
    sleep 1
    if kill -0 "$APP_PID" >/dev/null 2>&1; then
      kill "$APP_PID" >/dev/null 2>&1 || true
      sleep 0.5
    fi
  fi
  HC_SESSION="$E2E_SESSION" hc server stop >/dev/null 2>&1 || true
  rm -rf "$E2E_HOME" "$FAKE_FM_FIXTURE" "$FAKE_COMMON_DIR"
}
trap cleanup EXIT

echo "==> 1. Seeding isolated Firstmate home & Common workspace..."
mkdir -p "$FAKE_FM_HOME/state" "$FAKE_FM_FIXTURE/records/tasks/auth-jwt" "$FAKE_FM_FIXTURE/records/tasks/token-race" "$FAKE_FM_FIXTURE/records/demo-ship"
ln -s "$FAKE_FM_FIXTURE/records" "$FAKE_FM_HOME/data"
cat > "$FAKE_FM_HOME/AGENTS.md" <<'EOF'
# Firstmate E2E Fixture
EOF
cat > "$FAKE_FM_HOME/data/demo-ship/brief.md" <<'EOF'
# Crew Brief: demo-ship
Render crew-activated FM Data folder.
EOF
cat > "$FAKE_FM_HOME/data/demo-ship/result.md" <<'EOF'
# Result: demo-ship
Ready.
EOF
cat > "$FAKE_FM_HOME/data/backlog.md" <<'EOF'
# Backlog

## In flight
- [ ] e2e-ship-task - Render crisp crew cat sprites (repo: firstmate-herdr-pixel-pack-v2) (kind: ship) (hold: fm-hold-v1:ZHVtbXk=) (hold-kind: captain)

## Queued
- [ ] e2e-queued-task - Verify Bearings and FM Data collapsible tree (repo: firstmate) (kind: scout)

## Done
- [x] e2e-done-task - Fix Captain Calico 28x28 silhouette & Departure Mono (repo: firstmate) (kind: ship)
EOF
cat > "$FAKE_FM_HOME/data/status-report-2026-12-03.md" <<'EOF'
# Status Report (E2E)
- Fleet healthy.
EOF
cat > "$FAKE_FM_HOME/data/tasks/auth-jwt/brief.md" <<'EOF'
# Task Brief: auth-jwt
Verify JWT rotation grace window.
EOF
cat > "$FAKE_FM_HOME/data/tasks/token-race/findings.md" <<'EOF'
# Scout Findings: token-race
Concurrent refresh delta measured at 95ms.
EOF

mkdir -p "$FAKE_COMMON_DIR/nested" "$FAKE_COMMON_DIR/empty-folder"
printf '# Workspace file\n' > "$FAKE_COMMON_DIR/workspace.md"
printf '# Live pane file\n' > "$FAKE_COMMON_DIR/nested/live-pane.md"
git -C "$FAKE_COMMON_DIR" init -q

echo "==> 2. Installing pack into isolated HERDR_APP_HOME=$E2E_HOME..."
printf '%s\n' '{"layout:firstmate-pixel":{"ctrl-shift-s":{"command":"layout.toggle","args":{"id":"native-spaces-drawer"}}}}' > "$E2E_HOME/keys.json"
HERDR_APP_HOME="$E2E_HOME" "$ROOT/install.sh" --with-keys
jq -e '.["layout:firstmate-pixel"] | has("cmd-r") and has("cmd-n") and has("ctrl-b") and has("ctrl-shift-b") and (has("ctrl-shift-s") | not)' "$E2E_HOME/keys.json" >/dev/null
# Skip Welcome modal in fresh E2E home so screenshots are unobstructed
jq -n --arg stale "$FAKE_COMMON_DIR" '{"frame.welcomed":"finished","fm.homes":{"local":$stale}}' > "$E2E_HOME/shared.json"
printf '{"appearance":"light","zoom":1.0}\n' > "$E2E_HOME/settings.json"

echo "==> 3. Starting isolated hc core ($E2E_SESSION) and fresh herdr-app..."
HC_SESSION="$E2E_SESSION" hc server start >/dev/null
HERDR_APP_HOME="$E2E_HOME" HC_SESSION="$E2E_SESSION" FM_HOME="$FAKE_FM_HOME" \
  herdr-app >"$E2E_HOME/app.log" 2>&1 &
APP_PID=$!

READY=0
for _ in $(seq 1 40); do
  if HERDR_APP_HOME="$E2E_HOME" herdr-app status >/dev/null 2>&1; then
    READY=1
    break
  fi
  sleep 0.5
done
if [ "$READY" -ne 1 ]; then
  echo "FAIL: isolated herdr-app did not become ready" >&2
  cat "$E2E_HOME/app.log" >&2 || true
  exit 1
fi

echo "==> 4. Creating Firstmate space, labeled crewmates, and Common space..."
FM_RES="$(HERDR_APP_HOME="$E2E_HOME" herdr-app do space.new --name "Firstmate" --folder "$FAKE_FM_HOME" --argv '["sh","-c","printf \"\\033]7501;state=working;app=pi\\007\"; sleep 180"]')"
FM_SPACE_ID="$(printf '%s' "$FM_RES" | jq -r '.space')"

SHIP_RES="$(HERDR_APP_HOME="$E2E_HOME" herdr-app do tab.new --space "$FM_SPACE_ID" --name "ship-worker" --folder "$FAKE_FM_HOME" --focus false --argv '["sh","-c","printf \"\\033]7501;state=working;app=claude\\007\"; sleep 180"]')"
SHIP_TERM="$(printf '%s' "$SHIP_RES" | jq -r '.terminal')"
HC_SESSION="$E2E_SESSION" hc label "$SHIP_TERM" firstmate.task=fm-demo-ship firstmate.home=e2e >/dev/null

BLK_RES="$(HERDR_APP_HOME="$E2E_HOME" herdr-app do tab.new --space "$FM_SPACE_ID" --name "blocked-worker" --folder "$FAKE_FM_HOME" --focus false --argv '["sh","-c","printf \"\\033]7501;state=blocked;app=codex\\007\"; sleep 180"]')"
BLK_TERM="$(printf '%s' "$BLK_RES" | jq -r '.terminal')"
HC_SESSION="$E2E_SESSION" hc label "$BLK_TERM" firstmate.task=fm-demo-blocked firstmate.home=e2e >/dev/null

DONE_RES="$(HERDR_APP_HOME="$E2E_HOME" herdr-app do tab.new --space "$FM_SPACE_ID" --name "done-worker" --folder "$FAKE_FM_HOME" --focus false --argv '["sh","-c","printf \"\\033]7501;state=done;app=pi\\007\"; sleep 180"]')"
DONE_TERM="$(printf '%s' "$DONE_RES" | jq -r '.terminal')"
HC_SESSION="$E2E_SESSION" hc label "$DONE_TERM" firstmate.task=fm-demo-done firstmate.home=e2e >/dev/null

CM_RES="$(HERDR_APP_HOME="$E2E_HOME" herdr-app do space.new --name "firstmate-herdr-pixel-pack-v2" --folder "$FAKE_COMMON_DIR" --focus false --argv '["sh","-c","printf \"\\033]7501;state=working;app=antigravity\\007\"; sleep 180"]')"
CM_SPACE_ID="$(printf '%s' "$CM_RES" | jq -r '.space')"

echo "==> 5. Switching to firstmate-pixel layout and verifying zero errors..."
HERDR_APP_HOME="$E2E_HOME" herdr-app do overlay.close >/dev/null 2>&1 || true
HERDR_APP_HOME="$E2E_HOME" herdr-app do layout.switch '{"name":"firstmate-pixel"}' >/dev/null
sleep 2

STATUS_JSON="$(HERDR_APP_HOME="$E2E_HOME" herdr-app status)"
LAYOUT_NAME="$(printf '%s' "$STATUS_JSON" | jq -r '.layout')"
if ! printf '%s' "$STATUS_JSON" | jq -e '.font_size == 14' >/dev/null; then
  echo "FAIL: expected default font size 14, status=$STATUS_JSON" >&2
  exit 1
fi
ERR_COUNT="$(printf '%s' "$STATUS_JSON" | jq -r '.errors | length')"
if [ "$LAYOUT_NAME" != "firstmate-pixel" ] || [ "$ERR_COUNT" -ne 0 ]; then
  echo "FAIL: status=$STATUS_JSON" >&2
  exit 1
fi
if ls "$E2E_HOME"/*.error >/dev/null 2>&1; then
  echo "FAIL: .error files found in $E2E_HOME" >&2
  ls -la "$E2E_HOME"/*.error >&2
  exit 1
fi

echo "==> 6. Exercising layout controls & capturing Light/Dark E2E screenshots..."
HERDR_APP_HOME="$E2E_HOME" herdr-app do space.select --id "$FM_SPACE_ID" >/dev/null
sleep 1.5
HERDR_APP_HOME="$E2E_HOME" herdr-app shot "$SHOT_DIR/01-firstmate-light.png" >/dev/null

HERDR_APP_HOME="$E2E_HOME" herdr-app do fm-crew.inspector-data >/dev/null
sleep 1
HERDR_APP_HOME="$E2E_HOME" herdr-app shot "$SHOT_DIR/02-firstmate-fmdata.png" >/dev/null

HERDR_APP_HOME="$E2E_HOME" herdr-app do fm-crew.inspector-changes >/dev/null
HERDR_APP_HOME="$E2E_HOME" herdr-app do fm-crew.inspector-bearings >/dev/null

# Verify 4 consecutive toggles never drop alternating commands, plus mid-flight animation cancel
HERDR_APP_HOME="$E2E_HOME" herdr-app do fm-crew.inspector-toggle >/dev/null
sleep 0.35
[ "$(HERDR_APP_HOME="$E2E_HOME" herdr-app status | jq -r '.floats["inspector-drawer"].bounds[2] | floor')" -eq 0 ] || { echo "FAIL: toggle #1 did not close"; exit 1; }
HERDR_APP_HOME="$E2E_HOME" herdr-app shot "$SHOT_DIR/09-inspector-closed.png" >/dev/null

HERDR_APP_HOME="$E2E_HOME" herdr-app do fm-crew.inspector-toggle >/dev/null
sleep 0.35
[ "$(HERDR_APP_HOME="$E2E_HOME" herdr-app status | jq -r '.floats["inspector-drawer"].bounds[2] | floor')" -gt 300 ] || { echo "FAIL: toggle #2 did not open"; exit 1; }

# Mid-flight cancel of close: toggle to close, cancel after 70ms -> must stay open
HERDR_APP_HOME="$E2E_HOME" herdr-app do fm-crew.inspector-toggle >/dev/null
sleep 0.07
HERDR_APP_HOME="$E2E_HOME" herdr-app do fm-crew.inspector-toggle >/dev/null
sleep 0.35
[ "$(HERDR_APP_HOME="$E2E_HOME" herdr-app status | jq -r '.floats["inspector-drawer"].bounds[2] | floor')" -gt 300 ] || { echo "FAIL: mid-flight close cancel did not stay open"; exit 1; }

# Mid-flight cancel of open: close first, toggle to open, cancel after 70ms -> must close
HERDR_APP_HOME="$E2E_HOME" herdr-app do fm-crew.inspector-toggle >/dev/null
sleep 0.35
HERDR_APP_HOME="$E2E_HOME" herdr-app do fm-crew.inspector-toggle >/dev/null
sleep 0.07
HERDR_APP_HOME="$E2E_HOME" herdr-app do fm-crew.inspector-toggle >/dev/null
sleep 0.35
[ "$(HERDR_APP_HOME="$E2E_HOME" herdr-app status | jq -r '.floats["inspector-drawer"].bounds[2] | floor')" -eq 0 ] || { echo "FAIL: mid-flight open cancel did not close"; exit 1; }

# Re-open for subsequent screenshots
HERDR_APP_HOME="$E2E_HOME" herdr-app do fm-crew.inspector-toggle >/dev/null
sleep 0.35

HERDR_APP_HOME="$E2E_HOME" herdr-app do space.select --id "$CM_SPACE_ID" >/dev/null
sleep 1.5
HERDR_APP_HOME="$E2E_HOME" herdr-app shot "$SHOT_DIR/03-common-space.png" >/dev/null

HERDR_APP_HOME="$E2E_HOME" herdr-app do fm-crew.inspector-data >/dev/null
sleep 1
HERDR_APP_HOME="$E2E_HOME" herdr-app shot "$SHOT_DIR/05-workspace-files.png" >/dev/null
HERDR_APP_HOME="$E2E_HOME" herdr-app do tab.new --space "$CM_SPACE_ID" --folder "$FAKE_COMMON_DIR/nested" >/dev/null
sleep 1.5
HERDR_APP_HOME="$E2E_HOME" herdr-app shot "$SHOT_DIR/06-live-pane-files.png" >/dev/null

HERDR_APP_HOME="$E2E_HOME" herdr-app do space.select --id "$FM_SPACE_ID" >/dev/null
printf '{"appearance":"dark","zoom":1.0,"font":"Geist Mono","ui_font":"Geist Mono","font_size":17}\n' > "$E2E_HOME/settings.json"
for _ in $(seq 1 20); do
  if HERDR_APP_HOME="$E2E_HOME" herdr-app status | jq -e '.font_size == 17' >/dev/null; then
    break
  fi
  sleep 0.25
done
HERDR_APP_HOME="$E2E_HOME" herdr-app do fm-crew.inspector-bearings >/dev/null
sleep 0.5
HERDR_APP_HOME="$E2E_HOME" herdr-app shot "$SHOT_DIR/04-firstmate-dark.png" >/dev/null

echo "==> 7. Verifying crew-session FM Data, Cmd+N Common Space, and fm-prefix overlay..."
HERDR_APP_HOME="$E2E_HOME" herdr-app do agent.focus --terminal "$SHIP_TERM" >/dev/null
HERDR_APP_HOME="$E2E_HOME" herdr-app do fm-crew.inspector-data >/dev/null
sleep 1.5
HERDR_APP_HOME="$E2E_HOME" herdr-app shot "$SHOT_DIR/07-crew-fmdata.png" >/dev/null

BEFORE_SPACES="$(HERDR_APP_HOME="$E2E_HOME" herdr-app ls | jq '.spaces | length')"
HERDR_APP_HOME="$E2E_HOME" herdr-app do fm-crew.new-common-space >/dev/null
sleep 1.5
AFTER_SPACES="$(HERDR_APP_HOME="$E2E_HOME" herdr-app ls | jq '.spaces | length')"
if [ "$AFTER_SPACES" -le "$BEFORE_SPACES" ]; then
  echo "FAIL: expected fm-crew.new-common-space to create a space ($BEFORE_SPACES -> $AFTER_SPACES)" >&2
  exit 1
fi
if ! jq -e '.["fm.commonSpaces"] | length >= 1' "$E2E_HOME/shared.json" >/dev/null; then
  echo "FAIL: expected fm.commonSpaces in $E2E_HOME/shared.json" >&2
  cat "$E2E_HOME/shared.json" >&2 || true
  exit 1
fi

HERDR_APP_HOME="$E2E_HOME" herdr-app do space.select --id "$FM_SPACE_ID" >/dev/null
sleep 0.5
HERDR_APP_HOME="$E2E_HOME" herdr-app do mod.open '{"name":"fm-prefix"}' >/dev/null
sleep 0.5
if ! HERDR_APP_HOME="$E2E_HOME" herdr-app status | jq -e '.overlays | index("fm-prefix") != null' >/dev/null; then
  echo "FAIL: expected fm-prefix in active overlays" >&2
  HERDR_APP_HOME="$E2E_HOME" herdr-app status >&2 || true
  exit 1
fi
HERDR_APP_HOME="$E2E_HOME" herdr-app shot "$SHOT_DIR/08-prefix-overlay.png" >/dev/null
HERDR_APP_HOME="$E2E_HOME" herdr-app do overlay.close >/dev/null
sleep 0.3
if ! HERDR_APP_HOME="$E2E_HOME" herdr-app status | jq -e '(.overlays | length) == 0' >/dev/null; then
  echo "FAIL: expected fm-prefix overlay to close" >&2
  exit 1
fi

FINAL_STATUS="$(HERDR_APP_HOME="$E2E_HOME" herdr-app status)"
if ! printf '%s' "$FINAL_STATUS" | jq -e '.font_size == 17' >/dev/null; then
  echo "FAIL: font size change did not apply, status=$FINAL_STATUS" >&2
  exit 1
fi
FINAL_ERR_COUNT="$(printf '%s' "$FINAL_STATUS" | jq -r '.errors | length')"
if [ "$FINAL_ERR_COUNT" -ne 0 ]; then
  echo "FAIL: final status has errors: $FINAL_STATUS" >&2
  exit 1
fi

for f in 01-firstmate-light.png 02-firstmate-fmdata.png 03-common-space.png 04-firstmate-dark.png 05-workspace-files.png 06-live-pane-files.png 07-crew-fmdata.png 08-prefix-overlay.png 09-inspector-closed.png; do
  [ -s "$SHOT_DIR/$f" ] || { echo "FAIL: missing or empty screenshot $SHOT_DIR/$f" >&2; exit 1; }
  file "$SHOT_DIR/$f" | grep -q "PNG image data" || { echo "FAIL: invalid PNG $SHOT_DIR/$f" >&2; exit 1; }
done

echo "E2E PASS: fresh herdr-app instance verified cleanly (shots in $SHOT_DIR)"
