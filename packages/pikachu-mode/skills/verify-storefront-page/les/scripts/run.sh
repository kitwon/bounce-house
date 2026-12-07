#!/usr/bin/env bash
# Local LES path only. Does not upload, deploy, or call staging-dev-axi.
set -euo pipefail
: "${LES_REPO_ROOT:?blocked: set LES_REPO_ROOT to the layout-engine-service checkout}"
: "${VERIFY_URL:?blocked: set VERIFY_URL to the https staging storefront}"
root=$(cd "$LES_REPO_ROOT" && pwd)
here=$(cd "$(dirname "$0")" && pwd)
case "$VERIFY_URL" in
  https://*.shoplinestg.com|https://*.shoplinestg.com/*) ;;
  *) echo "blocked: VERIFY_URL must be https and a .shoplinestg.com host" >&2; exit 2 ;;
esac
cd "$root"
unset GOROOT
export VERIFY_URL
export VERIFY_THEME="${VERIFY_THEME:-}"
export SLINE_LOCAL_HOST=localhost SLINE_LOCAL_PORT=9090
for tool in go node curl lsof; do
  command -v "$tool" >/dev/null || { echo "blocked: missing tool $tool" >&2; exit 2; }
done
if lsof -nP -iTCP:9090 -sTCP:LISTEN >/dev/null; then
  echo "blocked: port 9090 occupied; do not drive or kill the owner" >&2
  exit 2
fi
mkdir -p "$root/tmp"
evidence=$(mktemp -d "$root/tmp/theme-verification.XXXXXXXX")
scratch=$(mktemp -d "${TMPDIR:-/tmp}/verify-storefront-page.XXXXXXXX")
dest="$root/tmp/verify-storefront-page"
rm -rf "$dest"
mkdir -p "$dest"
cp "$here/playwright.config.ts" "$here/storefront.spec.ts" "$dest/"
export VERIFY_EVIDENCE_DIR="$evidence"
export VERIFY_LES_BINARY="$scratch/les"
pid=''
cleanup() {
  if [[ -n "$pid" ]]; then
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
  fi
  rm -f "$VERIFY_LES_BINARY"
  rmdir "$scratch" 2>/dev/null || true
  printf 'Evidence retained: %s\n' "$evidence"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
printf 'Evidence: %s\n' "$evidence"
git rev-parse HEAD > "$evidence/revision.txt"
go build -o "$VERIFY_LES_BINARY" cmd/web/main.go > "$evidence/build.log" 2>&1
LISTEN_PORT=9090 LOG_LEVEL=debug USE_SLINE_DEV_SERVER=true ENABLE_STORYBOOK=true \
  "$VERIFY_LES_BINARY" > "$evidence/les.log" 2>&1 &
pid=$!
export VERIFY_LES_PID="$pid"
ready=false
for ((attempt=0; attempt<60; attempt++)); do
  kill -0 "$pid" 2>/dev/null || { echo "blocked: LES exited; inspect $evidence/les.log" >&2; exit 1; }
  if curl -fsS --max-time 1 http://localhost:9090/health_check >/dev/null 2>&1; then
    ready=true
    break
  fi
  sleep 1
done
[[ "$ready" == true ]] || { echo "blocked: LES readiness timeout" >&2; exit 2; }
"$here/doctor.sh" | tee "$evidence/doctor.txt"
set +e
node "$root/themes/e2e/node_modules/playwright/cli.js" test \
  --config "$dest/playwright.config.ts" \
  --project chromium --workers=1 --retries=0 --trace on \
  --output "$evidence/results" "$@" 2>&1 | tee "$evidence/playwright.log"
status=${PIPESTATUS[0]}
printf '%s\n' "$status" > "$evidence/exit-code.txt"
exit "$status"
