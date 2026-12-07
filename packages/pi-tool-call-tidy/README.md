# pi-tool-call-tidy

Compact tool rows for the Pi TUI. One `registerToolRenderer` resolver. No tool names are re-registered.

| Row                                                   | Collapsed                       | Expanded (click or ctrl+o)                         |
| ----------------------------------------------------- | ------------------------------- | -------------------------------------------------- |
| `read`, `bash`, `grep`, `find`, `ls`, `edit`, `write` | status icon, one line, no panel | stock result renderer on the theme tool background |
| `codemode`, `mcp__*`                                  | same one-line header            | stock call and stock result, inside that panel     |

The icon is a slow pulse while the call is in flight, green on success, red on failure, and a dim dot otherwise. The tool name is bold `text` (the theme's body foreground). Arguments and the short result use that same foreground without bold. `toolTitle` replaces `text` only when `text` is missing or faint. `muted`, or the terminal default plus faint (SGR 2), is only the fallback when the theme has no primary foreground.

A collapsed header is one line. Newlines in the argument become spaces, and Pi's `truncateToWidth` cuts the line to the terminal width with `…`. The stock expanded body still has the full text.

Collapsed headers also carry result metadata. Bash rows add the exit code and duration, edit rows add the added and removed line count, read rows add the requested line range, and every row adds duration once the call settles.

Hover underlines the header line and clears when the pointer leaves that line. The extension does not handle the click: Pi's row toggles expansion, the same path as ctrl+o.

Rows whose base `renderShell` is `"self"` are skipped, so a self-framed tool is not wrapped. Anything outside the allowlist is `next()`.

This package is not loaded by the Bounce House root package. Installing Bounce House does not enable it.

```sh
pi -e /absolute/path/to/packages/pi-tool-call-tidy
```

Needs Pi >= 1.0.1 (`registerToolRenderer`). Checked against the 1.8.0 types. Hover needs fullscreen mode, because regular mode leaves the mouse to the terminal.

Folded run-groups are out of scope.
