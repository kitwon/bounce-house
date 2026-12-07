#!/usr/bin/env bash
set -euo pipefail

CFG="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"

rm -rf \
  "$CFG/themes/ayu-pixel-dark.json" \
  "$CFG/themes/ayu-pixel-light.json" \
  "$CFG/fonts/DepartureMono-Regular.otf" \
  "$CFG/layouts/firstmate-pixel.svg" \
  "$CFG/layouts/firstmate-pixel.json" \
  "$CFG/mods/fm-crew" \
  "$CFG/mods/fm-bearings" \
  "$CFG/mods/fm-data" \
  "$CFG/mods/fm-changes" \
  "$CFG/mods/fm-prefix" \
  "$CFG/mods/fm-inspector"

echo "Removed Firstmate Pixel Pack v2 from $CFG."
echo "Switch back to default layout if needed:"
echo "  herdr-app do layout.switch '{\"name\":\"main\"}'"
