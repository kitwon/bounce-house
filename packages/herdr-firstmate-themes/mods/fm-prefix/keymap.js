// Pure keymap & resolver for Herdr TUI Prefix mode (Ctrl+B)

const MODIFIER_KEYS = new Set([
  "shift",
  "control",
  "ctrl",
  "alt",
  "option",
  "platform",
  "cmd",
  "super",
  "meta",
  "capslock",
  "function"
]);

export function isModifierKey(key) {
  return MODIFIER_KEYS.has(String(key || "").toLowerCase());
}

export const PREFIX_GROUPS = [
  {
    title: "PANES",
    colorKey: "cyan",
    items: [
      { key: "h/j/k/l", label: "focus pane", clickEvent: { key: "h", modifiers: {} } },
      { key: "v", label: "split right", clickEvent: { key: "v", modifiers: {} } },
      { key: "-", label: "split down", clickEvent: { key: "-", key_char: "-", modifiers: {} } },
      { key: "z", label: "zoom pane", clickEvent: { key: "z", modifiers: {} } },
      { key: "r", label: "resize mode", clickEvent: { key: "r", modifiers: {} } },
      { key: "P", label: "rename pane", clickEvent: { key: "p", modifiers: { shift: true } } },
      { key: "x", label: "close pane", clickEvent: { key: "x", modifiers: {} } }
    ]
  },
  {
    title: "TABS",
    colorKey: "blue",
    items: [
      { key: "c", label: "new tab", clickEvent: { key: "c", modifiers: {} } },
      { key: "n / p", label: "next / prev tab", clickEvent: { key: "n", modifiers: {} } },
      { key: "1..9", label: "select tab", clickEvent: { key: "1", modifiers: {} } },
      { key: "T", label: "rename tab", clickEvent: { key: "t", modifiers: { shift: true } } },
      { key: "X", label: "close tab", clickEvent: { key: "x", modifiers: { shift: true } } }
    ]
  },
  {
    title: "SPACES",
    colorKey: "amber",
    items: [
      { key: "w", label: "space picker", clickEvent: { key: "w", modifiers: {} } },
      { key: "N", label: "new space", clickEvent: { key: "n", modifiers: { shift: true } } },
      { key: "G", label: "new worktree", clickEvent: { key: "g", modifiers: { shift: true } } },
      { key: "W", label: "rename space", clickEvent: { key: "w", modifiers: { shift: true } } },
      { key: "D", label: "close space", clickEvent: { key: "d", modifiers: { shift: true } } }
    ]
  },
  {
    title: "UI & AGENTS",
    colorKey: "green",
    items: [
      { key: "b", label: "toggle sidebar", clickEvent: { key: "b", modifiers: {} } },
      { key: "i", label: "toggle inspector", clickEvent: { key: "i", modifiers: {} } },
      { key: "[ / ]", label: "prev / next agent", clickEvent: { key: "]", modifiers: {} } },
      { key: "g", label: "command palette", clickEvent: { key: "g", modifiers: {} } },
      { key: "s", label: "settings", clickEvent: { key: "s", modifiers: {} } },
      { key: "?", label: "keybinds help", clickEvent: { key: "/", key_char: "?", modifiers: { shift: true } } }
    ]
  }
];

export const RESIZE_HINTS = [
  { key: "h / ←", label: "left 40px", clickEvent: { key: "h", modifiers: {} } },
  { key: "j / ↓", label: "down 40px", clickEvent: { key: "j", modifiers: {} } },
  { key: "k / ↑", label: "up 40px", clickEvent: { key: "k", modifiers: {} } },
  { key: "l / →", label: "right 40px", clickEvent: { key: "l", modifiers: {} } },
  { key: "H/J/K/L", label: "step 120px", clickEvent: { key: "l", modifiers: { shift: true } } },
  { key: "Esc", label: "done", clickEvent: { key: "escape", modifiers: {} } }
];

export function resolvePrefixKey(event, context = {}) {
  const key = String(event?.key || "").toLowerCase();
  const keyChar = String(event?.key_char || "");
  const mods = event?.modifiers || {};

  if (!key || isModifierKey(key)) {
    return { type: "ignore" };
  }

  if (key === "escape") {
    return { type: "cancel" };
  }

  if (mods.control && !mods.alt && !mods.platform && !mods.shift && key === "b") {
    return {
      type: "passthrough",
      keys: "ctrl+b",
      terminal: context.terminal || null,
      close: true
    };
  }

  if (mods.control || mods.alt || mods.platform) {
    return { type: "cancel" };
  }

  if (keyChar === "?" || (mods.shift && key === "/")) {
    return { type: "command", command: "app.help", args: {}, close: true };
  }

  if (mods.shift) {
    switch (key) {
      case "t":
        return { type: "command", command: "tab.rename", args: {}, close: true };
      case "x":
        return { type: "command", command: "tab.close", args: {}, close: true };
      case "p":
        return { type: "command", command: "pane.rename", args: {}, close: true };
      case "n":
        return {
          type: "command",
          command: context.layoutName === "firstmate-pixel" ? "fm-crew.new-common-space" : "space.new",
          args: {},
          close: true
        };
      case "w":
        return { type: "command", command: "space.rename", args: {}, close: true };
      case "d":
        return { type: "command", command: "space.close", args: {}, close: true };
      case "g":
        return {
          type: "overlay",
          spec: {
            mod: "worktree",
            kind: "dialog",
            width: 520,
            props: {
              ...(context.space ? { space: context.space } : {}),
              action: "new"
            }
          },
          close: true
        };
      default:
        return { type: "cancel" };
    }
  }

  switch (key) {
    case "h":
    case "left":
      return { type: "command", command: "pane.go", args: { direction: "left" }, close: true };
    case "j":
    case "down":
      return { type: "command", command: "pane.go", args: { direction: "down" }, close: true };
    case "k":
    case "up":
      return { type: "command", command: "pane.go", args: { direction: "up" }, close: true };
    case "l":
    case "right":
      return { type: "command", command: "pane.go", args: { direction: "right" }, close: true };
    case "v":
      return { type: "command", command: "pane.split", args: { direction: "right" }, close: true };
    case "-":
    case "minus":
      return { type: "command", command: "pane.split", args: { direction: "down" }, close: true };
    case "x":
      return { type: "command", command: "pane.close", args: {}, close: true };
    case "z":
      return { type: "command", command: "pane.zoom", args: {}, close: true };
    case "r":
      return { type: "mode", mode: "resize" };
    case "c":
      return { type: "command", command: "tab.new", args: {}, close: true };
    case "n":
      return { type: "command", command: "tab.next", args: {}, close: true };
    case "p":
      return { type: "command", command: "tab.prev", args: {}, close: true };
    case "w":
      return { type: "command", command: "mod.open", args: { name: "picker" }, close: true };
    case "g":
      return { type: "command", command: "app.palette", args: {}, close: true };
    case "b":
      return { type: "command", command: "layout.toggle", args: { id: "sidebar" }, close: true };
    case "i":
      return context.layoutName && context.layoutName !== "firstmate-pixel"
        ? { type: "command", command: "layout.toggle", args: { id: "right-rail" }, close: true }
        : { type: "command", command: "fm-crew.inspector-toggle", args: {}, close: true };
    case "]":
      return { type: "command", command: "agent.next", args: {}, close: true };
    case "[":
      return { type: "command", command: "agent.prev", args: {}, close: true };
    case "s":
      return { type: "command", command: "app.settings", args: {}, close: true };
    default:
      if (/^[1-9]$/.test(key)) {
        return { type: "command", command: "tab.select", args: { index: Number(key) }, close: true };
      }
      if (keyChar === "-") {
        return { type: "command", command: "pane.split", args: { direction: "down" }, close: true };
      }
      return { type: "cancel" };
  }
}

export function resolveResizeKey(event, context = {}) {
  const key = String(event?.key || "").toLowerCase();
  const mods = event?.modifiers || {};

  if (!key || isModifierKey(key)) {
    return { type: "ignore" };
  }

  if (key === "escape" || key === "enter" || key === "q") {
    return { type: "cancel" };
  }

  let direction = "";
  if (key === "h" || key === "left") direction = "left";
  else if (key === "j" || key === "down") direction = "down";
  else if (key === "k" || key === "up") direction = "up";
  else if (key === "l" || key === "right") direction = "right";

  if (!direction) {
    return { type: "ignore" };
  }

  return {
    type: "command",
    command: "pane.resize",
    args: {
      direction,
      ...(context.pane ? { pane: context.pane } : {}),
      px: mods.shift ? 120 : 40
    },
    close: false
  };
}
