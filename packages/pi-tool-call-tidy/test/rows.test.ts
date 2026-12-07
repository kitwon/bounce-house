import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  BUILTIN_TOOLS,
  createHoverBus,
  detailPlan,
  hoistListener,
  iconGlyph,
  iconPaint,
  iconState,
  inlinePaint,
  parseTerminalPointer,
  plainHeader,
  resolveWrap,
  rowBackground,
  titlePaint,
  type HoverRow,
  type TokenProbe,
} from "../src/rows.ts";

const base = { renderCall() {}, renderResult() {} };
const settled = { isPartial: false as const };

const dark: TokenProbe = {
  appearance: "dark",
  text: "\u001b[38;2;222;224;225m",
  toolTitle: "\u001b[38;2;222;224;225m",
  muted: "\u001b[38;2;157;165;169m",
  dim: "\u001b[38;2;126;136;142m",
  success: "\u001b[38;2;104;183;141m",
  error: "\u001b[38;2;234;127;129m",
  accent: "\u001b[38;2;167;152;215m",
};

const light: TokenProbe = {
  appearance: "light",
  text: "\u001b[38;2;59;63;65m",
  toolTitle: "\u001b[38;2;59;63;65m",
  muted: "\u001b[38;2;103;113;118m",
  dim: "\u001b[38;2;135;144;149m",
  success: "\u001b[38;2;51;126;88m",
  error: "\u001b[38;2;200;37;61m",
  accent: "\u001b[38;2;116;89;180m",
};

test("allowlist wraps built-ins, codemode, and mcp; self shells and other names pass through", () => {
  for (const name of [...BUILTIN_TOOLS, "codemode", "mcp__docs__search"]) {
    let calls = 0;
    const decision = resolveWrap(name, () => {
      calls += 1;
      return base;
    });
    assert.equal(calls, 1);
    assert.equal(decision && "wrap" in decision && decision.wrap, true);
    assert.equal(decision && "base" in decision && decision.base, base);
    assert.equal(decision && "renderShell" in decision && decision.renderShell, "self");
  }

  const self = { renderResult() {}, renderShell: "self" as const };
  assert.equal(
    resolveWrap("read", () => self),
    self,
  );
  assert.equal(
    resolveWrap("codemode", () => self),
    self,
  );
  assert.equal(
    resolveWrap("mcp__docs__search", () => self),
    self,
  );

  const other = { renderResult() {} };
  assert.equal(
    resolveWrap("subagent", () => other),
    other,
  );
  assert.equal(
    resolveWrap("fm_watch_arm_pi", () => self),
    self,
  );
  assert.equal(
    resolveWrap("read", () => undefined),
    undefined,
  );
  const callOnly = { renderCall() {} };
  assert.equal(
    resolveWrap("bash", () => callOnly),
    callOnly,
  );
});

test("headers stay one line and block rows open stock call plus result", () => {
  assert.equal(
    plainHeader("read", { file_path: "src/tui/transcript.ts", offset: 120, limit: 49 }, settled),
    "✓ Read src/tui/transcript.ts:120-168",
  );
  assert.equal(
    plainHeader(
      "bash",
      { command: "npm test" },
      { durationMs: 1400, isPartial: false },
      { details: { exitCode: 0 } },
    ),
    "✓ Ran $ npm test  exit 0 · 1.4s",
  );
  assert.equal(
    plainHeader("bash", { command: "npm test" }, { isPartial: true }),
    "● Run $ npm test",
  );
  assert.equal(
    plainHeader("grep", { pattern: "renderCall", path: "packages/coding-agent" }, settled),
    "✓ Grep /renderCall/ in packages/coding-agent",
  );
  assert.equal(
    plainHeader("find", { pattern: "**/*.ts", path: "src" }, settled),
    "✓ Find **/*.ts in src",
  );
  assert.equal(plainHeader("ls", { path: "src" }, settled), "✓ Ls src");
  assert.equal(
    plainHeader(
      "edit",
      { path: "src/tui/transcript.ts" },
      { durationMs: 200, isPartial: false },
      { details: { diff: "+1 a\n-1 b\n+2 c\n" } },
    ),
    "✓ Edit src/tui/transcript.ts  +2 −1 · 0.2s",
  );
  assert.equal(
    plainHeader("write", { file_path: "src/new-file.ts" }, settled),
    "✓ Write src/new-file.ts",
  );
  assert.equal(
    plainHeader(
      "codemode",
      { code: 'await tools.read({ path: "src/app.ts" })\nconst x = 1' },
      settled,
    ),
    '✓ Codemode await tools.read({ path: "src/app.ts" }) const x = 1',
  );
  assert.equal(
    plainHeader("mcp__docs__search", { query: "pi" }, settled),
    "✓ docs/search query=pi",
  );

  assert.equal(detailPlan("builtin", { expanded: false, isError: false }), "hidden");
  assert.equal(detailPlan("builtin", { expanded: true, isError: false }), "result");
  assert.equal(detailPlan("builtin", { expanded: false, isError: true }), "result");
  assert.equal(detailPlan("block", { expanded: false, isError: false }), "hidden");
  assert.equal(detailPlan("block", { expanded: true, isError: false }), "block");
  assert.equal(detailPlan("block", { expanded: false, isError: true }), "result");

  const script = "const value = {\n  ok: true,\n};\n" + "x".repeat(120);
  const codemode = plainHeader("codemode", { code: script }, settled);
  assert.equal(codemode.includes("\n"), false);
  assert.match(codemode, /^✓ Codemode const value = \{ ok: true, \}/);
  assert.ok(codemode.endsWith("…"));

  const command = "npm test -- " + "a".repeat(200);
  const ran = plainHeader("bash", { command }, settled);
  assert.equal(ran.includes("\n"), false);
  assert.match(ran, /^✓ Run \$ npm test -- /);
  assert.ok(ran.endsWith("…"));
});

test("icon state maps to a stable glyph", () => {
  assert.equal(iconState({ isPartial: true, executionStarted: true }), "pending");
  assert.equal(iconState({ isPartial: true, executionStarted: false }), "pending");
  assert.equal(iconState({ isError: true, isPartial: false }), "error");
  assert.equal(iconState({ isError: true, isPartial: true }), "error");
  assert.equal(iconState({ isPartial: false, isError: false }), "success");
  assert.equal(iconState({ durationMs: 10 }), "success");
  assert.equal(iconState(undefined), "neutral");
  assert.equal(iconState({ executionStarted: false, isPartial: false }), "success");

  assert.equal(iconGlyph("pending"), "●");
  assert.equal(iconGlyph("success"), "✓");
  assert.equal(iconGlyph("error"), "✗");
  assert.equal(iconGlyph("neutral"), "·");
  assert.equal(iconGlyph("pending"), iconGlyph("pending"));
});

test("title and content use the primary foreground, not muted grey", () => {
  for (const theme of [dark, light]) {
    assert.deepEqual(titlePaint(theme), { op: "fg", token: "text" });
    assert.deepEqual(inlinePaint(theme), { op: "fg", token: "text" });
    assert.notEqual(theme.text, theme.muted);
    assert.deepEqual(iconPaint("success", 0, theme), { op: "fg", token: "success" });
    assert.deepEqual(iconPaint("error", 0, theme), { op: "fg", token: "error" });
    assert.deepEqual(iconPaint("pending", 0, theme), { op: "fg", token: "accent" });
    assert.deepEqual(iconPaint("pending", 1, theme), { op: "fg", token: "dim" });
    assert.deepEqual(iconPaint("neutral", 0, theme), { op: "fg", token: "dim" });
    assert.equal(rowBackground("success", false), undefined);
    assert.equal(rowBackground("error", false), undefined);
    assert.equal(rowBackground("success", true), "toolSuccessBg");
    assert.equal(rowBackground("error", true), "toolErrorBg");
    assert.equal(rowBackground("pending", true), "toolPendingBg");
  }

  const indexed: TokenProbe = {
    appearance: "dark",
    text: "\u001b[39m",
    toolTitle: "\u001b[39m",
    muted: "\u001b[39m\u001b[2m",
    dim: "\u001b[39m\u001b[2m",
    success: "\u001b[32m",
    error: "\u001b[31m",
    accent: "\u001b[35m",
  };
  assert.deepEqual(titlePaint(indexed), { op: "fg", token: "text" });
  assert.deepEqual(inlinePaint(indexed), { op: "fg", token: "text" });
  assert.deepEqual(titlePaint({ ...indexed, appearance: "light" }), { op: "fg", token: "text" });
  assert.deepEqual(inlinePaint({ ...indexed, appearance: "light" }), { op: "fg", token: "text" });

  const noText: TokenProbe = { ...dark, text: undefined };
  assert.deepEqual(titlePaint(noText), { op: "fg", token: "toolTitle" });
  assert.deepEqual(inlinePaint(noText), { op: "fg", token: "toolTitle" });

  const faintPrimary: TokenProbe = {
    appearance: "dark",
    text: "\u001b[39m\u001b[2m",
    toolTitle: "\u001b[39m\u001b[2m",
    muted: "\u001b[38;2;157;165;169m",
    dim: "\u001b[38;2;126;136;142m",
  };
  assert.deepEqual(titlePaint(faintPrimary), { op: "default" });
  assert.deepEqual(inlinePaint(faintPrimary), { op: "fg", token: "muted" });

  const bare: TokenProbe = {
    appearance: "light",
    toolTitle: "\u001b[39m",
    muted: "\u001b[39m",
    dim: "\u001b[39m",
  };
  assert.deepEqual(titlePaint(bare), { op: "fg", token: "toolTitle" });
  assert.deepEqual(inlinePaint(bare), { op: "fg", token: "toolTitle" });
  assert.deepEqual(iconPaint("success", 0, bare), { op: "default-dim" });
  assert.deepEqual(iconPaint("pending", 1, bare), { op: "default-dim" });

  const none: TokenProbe = { appearance: "dark" };
  assert.deepEqual(titlePaint(none), { op: "default" });
  assert.deepEqual(inlinePaint(none), { op: "default-dim" });
  assert.deepEqual(iconPaint("success", 0, none), { op: "default-dim" });
});

test("hover underlines on move, clears on leave, and does not handle click", () => {
  const bus = createHoverBus();
  const cleared: string[] = [];
  const row = (id: string): HoverRow & { id: string } => {
    const handle: HoverRow & { id: string } = {
      id,
      hovered: false,
      setHover(value: boolean) {
        handle.hovered = value;
      },
      clearHover() {
        if (!handle.hovered) return;
        handle.hovered = false;
        cleared.push(id);
      },
    };
    return handle;
  };
  const first = row("read");
  const second = row("bash");
  const onRead = {
    type: "move" as const,
    x: 2,
    y: 0,
    width: 40,
    height: 1,
    screenX: 4,
    screenY: 12,
  };

  assert.deepEqual(bus.pointer(first, onRead), { handled: true, render: true });
  assert.equal(first.hovered, true);
  assert.deepEqual(bus.pointer(first, onRead), { handled: true, render: false });
  assert.equal(bus.pointer(first, { type: "press", button: "left" }), undefined);
  assert.equal(bus.pointer(first, { type: "click", button: "left" }), undefined);
  assert.equal(first.hovered, true);
  assert.equal(bus.note(4, 12), false);
  assert.equal(first.hovered, true);

  assert.equal(bus.note(4, 13), true);
  assert.equal(first.hovered, false);
  assert.deepEqual(cleared, ["read"]);
  assert.equal(bus.note(0, 0), false);

  assert.deepEqual(bus.pointer(first, onRead), { handled: true, render: true });
  assert.deepEqual(
    bus.pointer(second, {
      type: "move",
      x: 0,
      y: 0,
      width: 10,
      height: 1,
      screenX: 1,
      screenY: 20,
    }),
    {
      handled: true,
      render: true,
    },
  );
  assert.deepEqual(cleared, ["read", "read"]);
  assert.equal(first.hovered, false);
  assert.equal(second.hovered, true);

  assert.deepEqual(bus.pointer(second, { type: "move", x: -1, y: 0, width: 10, height: 1 }), {
    handled: true,
    render: true,
  });
  assert.equal(second.hovered, false);

  assert.deepEqual(parseTerminalPointer("\u001b[<32;5;8M"), { x: 4, y: 7 });
  assert.equal(parseTerminalPointer("\u001b[<64;5;8M"), undefined);

  const listeners = new Set(["viewport", "ours"]);
  hoistListener(listeners, "ours");
  assert.deepEqual([...listeners], ["ours", "viewport"]);
  hoistListener(listeners, "ours");
  assert.deepEqual([...listeners], ["ours", "viewport"]);
  hoistListener(listeners, "missing");
  assert.deepEqual([...listeners], ["ours", "viewport"]);
});

test("extension registers a resolver and does not re-register tool names", () => {
  const source = readFileSync(new URL("../extensions/tool-call-tidy.ts", import.meta.url), "utf8");
  assert.match(source, /registerToolRenderer/);
  assert.doesNotMatch(source, /registerTool\(/);
  assert.match(source, /renderShell: "self"/);
  assert.match(source, /titlePaint/);
  assert.match(source, /truncateToWidth/);
  assert.doesNotMatch(source, /clampLine/);
  assert.match(source, /read\("text"\)/);
  assert.doesNotMatch(source, /#[0-9a-fA-F]{3,8}/);
});
