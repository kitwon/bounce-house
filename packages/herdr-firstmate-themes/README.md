# Firstmate x Herdr Pixel Pack (v2 — SSH, Priority Spaces & Native UX Edition)

A complete low-saturation **Ayu Calm (Light & Dark)** pixel-art layout and mod suite for **Herdr App (`herdr-app` + `herdr-core` / `hc`)** and **Firstmate**, built around **Neovim** terminal splits, **remote SSH machines**, **Firstmate space priority**, and **native Herdr window controls & drag-and-drop**.

---

## Quick Install

```bash
unzip firstmate-herdr-pixel-pack-v2.zip
cd firstmate-herdr-pixel-pack-v2

# Copies themes, layout, and mods into ~/.config/herdr-app (and optional Neovim colorscheme + layout keys)
./install.sh --with-nvim --with-keys

# Verify mods in QuickJS sandbox & activate the layout
herdr-app check ~/.config/herdr-app/mods/fm-crew
herdr-app check ~/.config/herdr-app/mods/fm-bearings
herdr-app check ~/.config/herdr-app/mods/fm-data
herdr-app check ~/.config/herdr-app/mods/fm-changes
herdr-app check ~/.config/herdr-app/mods/fm-prefix
herdr-app check ~/.config/herdr-app/mods/fm-inspector
herdr-app do layout.switch '{"name":"firstmate-pixel"}'
```

> **Built-in Safety Reset:** Press `Ctrl+Alt+Shift+Escape` at any time in Herdr App to set custom layouts/keys aside and return to the shipped `main` layout.

---

## What's New & Fixed in v2

1. **Verified `herdr-app` (`0.1.18`) Runtime Compatibility:**
   - Uses QuickJS `init(_props, cx)` lifecycle with `cx.timer.every(...)` and `cx.spawn(...)` instead of browser `constructor()` / `setInterval` / `this.notify()`.
   - Reads strictly from `theme()` named tokens (`background`, `foreground`, `canvas`, `surface`, `chrome`, `border`, `accent`, `muted`, `selection`) with contrast-verified fallbacks (no `theme().ansi` indexing errors).
   - Uses valid root layout schema (`id: "root"`, `size: { "weight": 1 }`, `min`/`max`, `pane.radius: 0`, `header.program_background: true`).
   - Renders dynamic pixel-art cats as **batched GPUI horizontal RLE scanline quads** (`mods/fm-crew/sprites.js`) so Light/Dark coat contrast and 2-frame animations work natively without external SVG path issues.
2. **SSH Remote Firstmate Support (`{ on: machine }`):**
   - Automatically detects `space.machine` when connected to remote `herdr-core` servers over SSH.
   - Routes `exec(...)` and `readTextFile(...)` to `{ on: machine }`, displays `[SSH: host]` badges on remote spaces, and switches from local `watchFolder` to lightweight timer syncs on remote hosts.
3. **Firstmate Space Priority + Common Pixel Mode:**
   - **Priority Section (`01 // FIRSTMATE FLEET`):** Spaces matching `fm-*`, `firstmate`, or carrying Firstmate terminal labels on **both local and SSH hosts** are always pinned to the top of the left roster.
   - **Non-Firstmate Spaces (`COMMON PIXEL MODE`):** Selecting any regular space automatically adapts the Quarterdeck Bar, `Bearings` panel, and inspector into a Common Workspace view. The inspector uses Herdr’s built-in Files browser. **Files** opens the focused terminal’s folder. In Firstmate spaces, **FM Data** opens `FM_HOME` (for Captain) or the crew session's activated `data/<task-id>` folder (for running crew sessions). Spaces created with `Cmd+N` always land in **Common Spaces**, even when triggered from the Firstmate space. Launch Herdr once before installing the pack so the built-in Files and Changes sources are available.
   - Click a section heading in **Bearings** to collapse or expand that section. **Edit** opens the Firstmate backlog or a changed Markdown file in Neovim. Click a file in **FM Data** or **Files** to open it in Neovim in a new tab.
   - **Shortcuts & Herdr TUI Prefix (`fm-prefix`):** `Cmd+R` (or `Ctrl+Shift+B`) toggles the floating right-edge inspector drawer (`mods/fm-inspector`), which slides smoothly over the main pane without resizing the terminal; `Cmd+N` creates a new space in Common Spaces; `Ctrl+B` opens the **Herdr TUI Prefix** popup (`mods/fm-prefix`) with tmux-style chords (`h/j/k/l` pane navigation, `v`/`-` splits, `z` zoom, `r` resize mode, `c`/`n`/`p`/`1..9` tabs, `w` picker, `b`/`i` panel toggles, `Ctrl+B` passthrough).
   - Set the terminal font and size in **Settings → Look**, and use app zoom to scale panel text. The default terminal size is 14 px. Departure Mono is bundled and can be selected in Settings.
4. **Native Window Controls & Drag-and-Drop Preserved:**
   - **Quarterdeck Top Bar:** Supports `window_drag: true`, macOS `traffic_lights: [12, 11]` clearance, conditional Windows/Linux `_` / `[]` / `X` window buttons, **`+ SSH MACHINE`** (`app.settings` -> `machines`), and **`SETTINGS`**.
   - **Full Drag-and-Drop:** Preserves Herdr's native `tabs` bar (drag to reorder tabs & `+` agent launcher), native `pane` header (drag panes to split/rearrange + Neovim `program_background: true`), and resizable split dividers.

---

## Package Structure

```text
firstmate-herdr-pixel-pack-v2/
├── README.md                              # Setup + Agent Handoff Architecture Guide
├── install.sh                             # Copies assets & runs `herdr-app check`
├── uninstall.sh                           # Clean removal script
├── themes/
│   ├── ayu-pixel-dark.json                # Low-saturation Ayu Calm Dark (#1c212b)
│   └── ayu-pixel-light.json               # Low-saturation Ayu Calm Light (#f7f6f2)
├── layouts/
│   ├── firstmate-pixel.json               # Root column/row/stack layout with native tabs/panes/spaces
│   └── firstmate-pixel.svg                # Layout thumbnail for Herdr Settings -> Look
├── mods/
│   ├── fm-crew/
│   │   ├── mod.json                       # Manifest
│   │   ├── shared.js                      # Theme-safe palette, SSH helpers, Firstmate space detector
│   │   ├── sprites.js                     # GPUI RLE scanline Captain Calico & 6 Crew Coats (Light/Dark)
│   │   └── main.js                        # Quarterdeck top-bar + Priority Firstmate/Common Roster
│   ├── fm-bearings/
│   │   ├── mod.json
│   │   └── main.js                        # Mod 2: Local/SSH /bearings + PRs + Common Workspace fallback
│   └── fm-data/
│       ├── mod.json
│       ├── changes.awk                    # Adapts the installed Herdr Changes mod
│       ├── native.awk                     # Adapts the installed Herdr Files mod
│       └── scope.js                       # Selects the workspace folder, FM_HOME, or crew task data folder
│   └── fm-prefix/
│       ├── mod.json                       # Herdr TUI Prefix overlay manifest
│       ├── keymap.js                      # Pure prefix & resize-mode keymap resolver
│       └── main.js                        # Ctrl+B prefix & resize mode popup view
│   └── fm-inspector/
│       ├── mod.json                       # Floating inspector drawer manifest
│       ├── drawer.js                      # Pure drawer state machine & slide motion params
│       └── main.js                        # Right-edge sliding overlay over main pane
├── config/
│   └── keys.layout-firstmate-pixel.json   # Layout-scoped shortcuts (`layout:firstmate-pixel`)
├── nvim/
│   └── colors/ayu-pixel-calm.lua          # Companion Neovim Light/Dark colorscheme
└── preview/
    └── sprite_contrast_sheet.html         # Browser preview of v2 Captain & Crew matrices
```

---

## Agent Handoff Guide (For Coding Agents Continuing This Project)

Before editing any file in this package, **read `~/.config/herdr-app/AGENTS.md`, `~/.config/herdr-app/herdr.d.ts`, and `~/.config/herdr-app/gpui-kit.d.ts` on the user's machine.** Herdr App regenerates those three files on every launch to match the exact installed binary version.

### 1. Strict QuickJS & GPUI Rules
- **Lifecycle:** Extend `View` from `"gpui-kit"`. Initialize state in `init(_props, cx)` — never `constructor()`.
- **Never Retain `cx`:** Never assign `this.cx = cx`. Always use the fresh `cx` parameter passed into `.on_click((e, cx) => ...)`, `.on_key_down((e, cx) => ...)`, `cx.timer.every(ms, (cx) => ...)`, and `cx.spawn(async (cx) => ...)`. Call `cx.notify()` after updating `this.*` inside async tasks or timers.
- **Reactive State (No Polling):** `spaces()`, `tabs()`, `panes()`, `agents()`, `terminals()`, and `machines()` automatically trigger `render()` when state changes. Only use timers for discrete 2-frame cat animations or polling remote SSH files.
- **Window Drag Clicks:** Any interactive button inside `"quarterdeck"` (`"window_drag": true`) **must** keep `.on_mouse_down("left", (_e, cx) => cx.stop_propagation())` so clicking the button does not start dragging the OS window.
- **No Symlinked New Mods:** When deploying edits to `~/.config/herdr-app/mods/`, copy directories (`./install.sh`) rather than symlinking new mod folders so Herdr's file watcher reliably loads them.

### 2. SSH & Multi-Machine Conventions
- Check `ctx.machine` via `getActiveSpaceContext(...)` in `mods/fm-crew/shared.js`.
- Always pass `ctx.machine ? { on: ctx.machine } : {}` to `readTextFile(...)` and `exec(...)`.
- `watchFolder(path)` is local-only; keep remote SSH refreshes inside `cx.timer.every(...)`.
- Remote terminal/agent IDs are prefixed with `<machine>/` in app state; keep the full ID when calling `run("agent.focus", { terminal })`, and strip it via `stripMachinePrefix(id, machine)` only if invoking raw remote `hc` CLI commands.

### 3. Verification Workflow After Any Change
```bash
./install.sh
herdr-app check ~/.config/herdr-app/mods/fm-crew
herdr-app check ~/.config/herdr-app/mods/fm-bearings
herdr-app check ~/.config/herdr-app/mods/fm-data
herdr-app check ~/.config/herdr-app/mods/fm-changes
herdr-app check ~/.config/herdr-app/mods/fm-prefix
herdr-app check ~/.config/herdr-app/mods/fm-inspector
ls -la ~/.config/herdr-app/*.error 2>/dev/null || echo "Clean: no .error files"
herdr-app status
herdr-app shot /tmp/herdr-verify.png
```
