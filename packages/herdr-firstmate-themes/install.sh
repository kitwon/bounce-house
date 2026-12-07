#!/usr/bin/env bash
set -euo pipefail

# Firstmate x Herdr Pixel Pack v2 Installer
# Usage:
#   ./install.sh                # Copy themes, layout, and mods into ~/.config/herdr-app
#   ./install.sh --with-nvim    # Also install ~/.config/nvim/colors/ayu-pixel-calm.lua
#   ./install.sh --with-keys    # Merge layout-scoped shortcuts into ~/.config/herdr-app/keys.json

WITH_NVIM=0
WITH_KEYS=0

for arg in "$@"; do
  case "$arg" in
    --with-nvim) WITH_NVIM=1 ;;
    --with-keys) WITH_KEYS=1 ;;
    -h|--help)
      echo "Usage: ./install.sh [--with-nvim] [--with-keys]"
      exit 0
      ;;
  esac
done

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CFG="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
TS="$(date +%Y%m%d%H%M%S)"

NATIVE_FILES="$CFG/mods/files"
if [ ! -f "$NATIVE_FILES/main.js" ]; then
  NATIVE_FILES="$HOME/.config/herdr-app/mods/files"
fi
NATIVE_CHANGES="$CFG/mods/changes"
if [ ! -f "$NATIVE_CHANGES/main.js" ]; then
  NATIVE_CHANGES="$HOME/.config/herdr-app/mods/changes"
fi
if [ ! -f "$NATIVE_FILES/main.js" ] || [ ! -f "$NATIVE_CHANGES/main.js" ]; then
  echo "Start Herdr once to install its built-in Files and Changes mods, then rerun the installer." >&2
  exit 1
fi
PACK_STAGE="$(mktemp -d)"
trap 'rm -rf "$PACK_STAGE"' EXIT
cp -R "$SRC/mods/fm-data" "$PACK_STAGE/fm-data"
awk -f "$SRC/mods/fm-data/native.awk" "$NATIVE_FILES/main.js" > "$PACK_STAGE/fm-data/main.js"
for icon in chevron-down chevron-right file folder; do
  cp "$NATIVE_FILES/$icon.svg" "$PACK_STAGE/fm-data/$icon.svg"
done

mkdir "$PACK_STAGE/fm-changes"
cp "$NATIVE_CHANGES/mod.json" "$PACK_STAGE/fm-changes/mod.json"
awk -f "$SRC/mods/fm-data/changes.awk" "$NATIVE_CHANGES/main.js" > "$PACK_STAGE/fm-changes/main.js"

cp -R "$SRC/mods/fm-inspector" "$PACK_STAGE/fm-inspector"
cp "$SRC/mods/fm-bearings/main.js" "$PACK_STAGE/fm-inspector/bearings.js"
cp "$SRC/mods/fm-bearings/sprites.js" "$PACK_STAGE/fm-inspector/sprites.js"
cp "$SRC/mods/fm-bearings/shared.js" "$PACK_STAGE/fm-inspector/shared.js"
cp "$SRC/mods/fm-data/scope.js" "$PACK_STAGE/fm-inspector/scope.js"
cp "$PACK_STAGE/fm-data/main.js" "$PACK_STAGE/fm-inspector/data.js"
cp "$PACK_STAGE/fm-changes/main.js" "$PACK_STAGE/fm-inspector/changes.js"

mkdir -p "$CFG/themes" "$CFG/layouts" "$CFG/mods" "$CFG/fonts"

# Clear any stale .error files
rm -f "$CFG/layout.error" "$CFG/keys.error"

echo "==> Installing Ayu Pixel Calm Themes & Fonts..."
cp -f "$SRC/themes/ayu-pixel-dark.json"   "$CFG/themes/ayu-pixel-dark.json"
cp -f "$SRC/themes/ayu-pixel-light.json"  "$CFG/themes/ayu-pixel-light.json"
if [ -d "$SRC/fonts" ]; then
  for f in "$SRC/fonts"/*.otf "$SRC/fonts"/*.ttf; do
    [ -f "$f" ] || continue
    cp -f "$f" "$CFG/fonts/$(basename "$f")"
    echo "  [installed] $CFG/fonts/$(basename "$f")"
  done
fi

echo "==> Installing Firstmate Pixel Layout & Preview..."
cp -f "$SRC/layouts/firstmate-pixel.svg"  "$CFG/layouts/firstmate-pixel.svg"
cp -f "$SRC/layouts/firstmate-pixel.json" "$CFG/layouts/firstmate-pixel.json"

echo "==> Installing Firstmate Mods (copying directories for reliable Herdr watcher discovery)..."
for mod in fm-crew fm-bearings fm-data fm-changes fm-prefix fm-inspector; do
  if [ -e "$CFG/mods/$mod" ] || [ -L "$CFG/mods/$mod" ]; then
    rm -rf "$CFG/mods/$mod"
  fi
  if [ -d "$PACK_STAGE/$mod" ]; then
    cp -R "$PACK_STAGE/$mod" "$CFG/mods/$mod"
  else
    cp -R "$SRC/mods/$mod" "$CFG/mods/$mod"
  fi
  echo "  [installed] $CFG/mods/$mod"
done

if [ "$WITH_NVIM" -eq 1 ]; then
  NVIM_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/nvim"
  NVIM_COLORS="$NVIM_DIR/colors"
  if [ -L "$NVIM_DIR" ] && [ ! -w "$NVIM_DIR" ]; then
    echo "  [skipped] $NVIM_DIR is read-only (e.g. Nix-managed); install ayu-pixel-calm.lua via your Nix config."
  else
    mkdir -p "$NVIM_COLORS"
    cp -f "$SRC/nvim/colors/ayu-pixel-calm.lua" "$NVIM_COLORS/ayu-pixel-calm.lua"
    echo "  [installed] $NVIM_COLORS/ayu-pixel-calm.lua"
  fi
fi

if [ "$WITH_KEYS" -eq 1 ]; then
  KEYS_DST="$CFG/keys.json"
  if [ ! -f "$KEYS_DST" ]; then
    cp "$SRC/config/keys.layout-firstmate-pixel.json" "$KEYS_DST"
    echo "  [installed] $KEYS_DST"
  elif command -v jq >/dev/null 2>&1; then
    cp "$KEYS_DST" "${KEYS_DST}.bak.${TS}"
    jq -s '.[0] * .[1] |
      if .["layout:firstmate-pixel"]["ctrl-shift-s"] == {"command":"layout.toggle","args":{"id":"native-spaces-drawer"}}
      then del(.["layout:firstmate-pixel"]["ctrl-shift-s"]) else . end' "$KEYS_DST" "$SRC/config/keys.layout-firstmate-pixel.json" > "${KEYS_DST}.tmp"
    mv "${KEYS_DST}.tmp" "$KEYS_DST"
    echo "  [merged] layout:firstmate-pixel shortcuts into $KEYS_DST"
  else
    echo "  [info] $KEYS_DST exists and jq is not installed; merge config/keys.layout-firstmate-pixel.json manually."
  fi
fi

if command -v herdr-app >/dev/null 2>&1; then
  echo "==> Running herdr-app dry-run checks..."
  herdr-app check "$CFG/mods/fm-crew"
  herdr-app check "$CFG/mods/fm-bearings"
  herdr-app check "$CFG/mods/fm-data"
  herdr-app check "$CFG/mods/fm-changes"
  herdr-app check "$CFG/mods/fm-prefix"
  herdr-app check "$CFG/mods/fm-inspector"
fi

cat <<EOF

Installation complete! Activate the layout in Herdr App:
  herdr-app do layout.switch '{"name":"firstmate-pixel"}'

Emergency Reset Shortcut (built into Herdr App):
  Ctrl+Alt+Shift+Escape
EOF
