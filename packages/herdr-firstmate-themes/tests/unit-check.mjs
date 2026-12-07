import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  isFirstmateSpace,
  isCaptainAgent,
  parseBacklogMarkdown,
  formatAgentLabel,
  getSpacePanes,
  getSpaceTerminals,
  getCrewTaskId,
  formatDisplayRoot,
  getActiveSpaceContext,
  buildFileTree,
  flattenFileTree
} from "../mods/fm-crew/shared.js";

import {
  isModifierKey,
  resolvePrefixKey,
  resolveResizeKey
} from "../mods/fm-prefix/keymap.js";

import {
  DRAWER_WIDTH,
  DEFAULT_DRAWER_HEIGHT,
  clampDrawerHeight,
  getDrawerMotion,
  normalizeInspectorState,
  reconcileDrawerPhase,
  applyInspectorSharedCommand,
  reduceInspectorCommand
} from "../mods/fm-inspector/drawer.js";

import { parseGitChanges } from "../mods/fm-bearings/shared.js";

assert.deepEqual(parseGitChanges(" M docs/with space.MD\0R  new.md\0old.md\0 D deleted.md\0?? file.txt\0", "/repo"), [
  { label: " M docs/with space.MD", editPath: "/repo/docs/with space.MD" },
  { label: "R  old.md → new.md", editPath: "/repo/new.md" },
  { label: " D deleted.md", editPath: "" },
  { label: "?? file.txt", editPath: "" }
]);

import {
  buildFmProbeScript,
  buildTaskDataDirScript,
  parseFmProbeOutput
} from "../mods/fm-data/shared.js";

const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "fm-probe-"));
try {
  const configured = path.join(fixture, "configured home");
  const fallback = path.join(fixture, ".firstmate");
  for (const home of [configured, fallback]) fs.mkdirSync(path.join(home, "data"), { recursive: true });
  const output = execFileSync("sh", ["-c", buildFmProbeScript([fallback])], {
    env: { ...process.env, HOME: fixture, FM_HOME: configured },
    encoding: "utf8"
  });
  assert.equal(parseFmProbeOutput(output).fmHome, configured);

  // buildTaskDataDirScript: direct data/<task>, nested data/tasks/<task>, and fallback to data/
  const taskDirect = path.join(configured, "data", "sl-54788-les-layout");
  const taskNested = path.join(configured, "data", "tasks", "nested-task");
  fs.mkdirSync(taskDirect, { recursive: true });
  fs.mkdirSync(taskNested, { recursive: true });

  assert.equal(
    execFileSync("sh", ["-c", buildTaskDataDirScript(), "fm-task-dir", configured, "sl-54788-les-layout"], { encoding: "utf8" }),
    taskDirect
  );
  assert.equal(
    execFileSync("sh", ["-c", buildTaskDataDirScript(), "fm-task-dir", configured, "nested-task"], { encoding: "utf8" }),
    taskNested
  );
  assert.equal(
    execFileSync("sh", ["-c", buildTaskDataDirScript(), "fm-task-dir", configured, "nonexistent-task"], { encoding: "utf8" }),
    path.join(configured, "data")
  );
} finally {
  fs.rmSync(fixture, { recursive: true });
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// 1. JSON files parse cleanly
for (const rel of [
  "layouts/firstmate-pixel.json",
  "themes/ayu-pixel-dark.json",
  "themes/ayu-pixel-light.json",
  "config/keys.layout-firstmate-pixel.json",
  "mods/fm-crew/mod.json",
  "mods/fm-bearings/mod.json",
  "mods/fm-data/mod.json",
  "mods/fm-prefix/mod.json",
  "mods/fm-inspector/mod.json"
]) {
  const raw = fs.readFileSync(path.join(ROOT, rel), "utf8");
  assert.doesNotThrow(() => JSON.parse(raw), `Invalid JSON: ${rel}`);
}

// 1b. Keybindings & Bearings cleanup assertions
const keysJson = JSON.parse(fs.readFileSync(path.join(ROOT, "config/keys.layout-firstmate-pixel.json"), "utf8"));
const layoutKeys = keysJson["layout:firstmate-pixel"];
assert.equal(layoutKeys["cmd-r"], "fm-crew.inspector-toggle");
assert.equal(layoutKeys["cmd-n"], "fm-crew.new-common-space");
assert.equal(layoutKeys["ctrl-b"], "mod.open:fm-prefix");
assert.equal(layoutKeys["ctrl-shift-b"], "fm-crew.inspector-toggle");
assert.equal(layoutKeys["ctrl-shift-d"], "fm-crew.inspector-data");
assert.equal(layoutKeys["ctrl-shift-r"], "fm-crew.inspector-bearings");

const bearingsSrc = fs.readFileSync(path.join(ROOT, "mods/fm-bearings/main.js"), "utf8");
assert.ok(!bearingsSrc.includes("IN-FLIGHT CREW"), "IN-FLIGHT CREW panel removed from Bearings");

// 2. Layout assertions: settings-controlled fonts, 3-column demo.html structure, window_drag top bars, sidebar-footer
const layoutJson = JSON.parse(fs.readFileSync(path.join(ROOT, "layouts/firstmate-pixel.json"), "utf8"));
assert.equal(layoutJson.type, "row");
for (const setting of ["font", "ui_font", "font_size"]) assert.ok(!(setting in layoutJson));
assert.ok(fs.existsSync(path.join(ROOT, "fonts/DepartureMono-Regular.otf")), "DepartureMono-Regular.otf bundled");

function findLayoutNode(node, id) {
  if (node?.id === id) return node;
  for (const ch of node?.children ?? []) {
    const f = findLayoutNode(ch, id);
    if (f) return f;
  }
  return null;
}

assert.equal(findLayoutNode(layoutJson, "sidebar-top")?.window_drag, true);
assert.equal(findLayoutNode(layoutJson, "tabs-bar")?.window_drag, true);
assert.equal(findLayoutNode(layoutJson, "right-rail"), null);
assert.ok(findLayoutNode(layoutJson, "sidebar-footer"), "sidebar-footer present inside sidebar");
assert.equal(findLayoutNode(layoutJson, "native-spaces-drawer"), null);

const mainPaneNode = findLayoutNode(layoutJson, "active-workbench-panes");
assert.ok(Array.isArray(mainPaneNode?.floating), "active-workbench-panes has floating drawer");
assert.deepEqual(mainPaneNode.floating[0], {
  id: "inspector-drawer",
  content: { mod: "fm-inspector" },
  edge: "right",
  align: "center"
});

// 4. isFirstmateSpace classification & regression guard
const fmHome = "/Users/kit./Projects/repo/firstmate";
const probed = { local: { hasFirstmate: true, fmHome } };

const realFmSpace = {
  id: "sp_fm",
  name: "Firstmate",
  folder: "/Users/kit.",
  machine: null,
  tabs: [{ id: "tb_1" }, { id: "tb_2" }]
};
const realFmPanes = [
  { pane: "p1", tab: "tb_1", terminal: "t5", cwd: fmHome },
  { pane: "p2", tab: "tb_2", terminal: "t26", cwd: `${fmHome}/projects/les` }
];
const realFmTerms = [
  { address: "t5", cwd: fmHome, title: "π - firstmate", labels: { "herdr.space": "sp_fm" } },
  { address: "t26", cwd: `${fmHome}/projects/les`, parent: "t5", labels: { "firstmate.task": "fm-sl-54788" } }
];
assert.equal(isFirstmateSpace(realFmSpace, realFmTerms, realFmPanes, probed), true);

const packSpace = {
  id: "sp_pack",
  name: "firstmate-herdr-pixel-pack-v2",
  folder: fmHome,
  machine: null,
  tabs: [{ id: "tb_pack" }]
};
const packPanes = [
  { pane: "p_pack", tab: "tb_pack", terminal: "t2d", cwd: "/Users/kit./Downloads/firstmate-herdr-pixel-pack-v2" }
];
const packTerms = [
  {
    address: "t2d",
    cwd: "/Users/kit./Downloads/firstmate-herdr-pixel-pack-v2",
    title: "agy ~/D/firstmate-herdr-pixel-pack-v2",
    labels: { "herdr.space": "sp_pack" }
  }
];
assert.equal(isFirstmateSpace(packSpace, packTerms, packPanes, probed), false);
assert.equal(isFirstmateSpace({ id: "sp_x", name: "fm-demo", folder: "/tmp", tabs: [] }, [], [], {}), true);

// 4b. Unnamed Cmd+N spaces in fmHome & explicit commonSpaceIds always stay in Common Spaces
const unnamedCmdNSpace = {
  id: "sp_new_cmd_n",
  name: "firstmate",
  named: false,
  folder: fmHome,
  machine: null,
  tabs: [{ id: "tb_new" }]
};
const unnamedPanes = [{ pane: "p_new", tab: "tb_new", terminal: "t_new", cwd: fmHome }];
const unnamedTerms = [{ address: "t_new", cwd: fmHome, title: "fish", labels: { "herdr.space": "sp_new_cmd_n" } }];
assert.equal(isFirstmateSpace(unnamedCmdNSpace, unnamedTerms, unnamedPanes, probed), false);
assert.equal(isFirstmateSpace(realFmSpace, realFmTerms, realFmPanes, probed, ["sp_fm"]), false);

// 4c. Crew task ID, displayRoot & active crew tab resolution (even when terminal pane lost focus)
assert.equal(getCrewTaskId(realFmTerms[1]), "sl-54788");
assert.equal(getCrewTaskId({ state: "finished", labels: { "firstmate.task": "fm-done" } }), "");
assert.equal(getCrewTaskId({ state: "live", labels: { "firstmate.task": "../escape" } }), "");
assert.equal(formatDisplayRoot(`${fmHome}/data/sl-54788`, fmHome), "data/sl-54788");
assert.equal(formatDisplayRoot("/Users/kit./Projects/repo/firstmate", fmHome), "repo/firstmate");

const crewTabActiveSpace = {
  ...realFmSpace,
  active: true,
  tabs: [{ id: "tb_1", active: false }, { id: "tb_2", active: true }]
};
const unfocusedPanes = realFmPanes.map((p) => ({ ...p, focused: false }));
const crewCtx = getActiveSpaceContext([crewTabActiveSpace], unfocusedPanes, realFmTerms, probed, { focused: null });
assert.equal(crewCtx.crewTaskId, "sl-54788");
assert.equal(crewCtx.isCrewSession, true);
assert.equal(crewCtx.isFirstmate, true);

// 5. isCaptainAgent & formatAgentLabel
assert.equal(
  isCaptainAgent({ address: "t5", tab_name: "Firstmate", title: "π - firstmate" }, realFmTerms[0], fmHome),
  true
);
assert.equal(
  isCaptainAgent({ address: "t26", tab_name: "2", title: "agy" }, realFmTerms[1], fmHome),
  false
);
assert.equal(
  isCaptainAgent({ address: "t2d", tab_name: "1", title: "agy ~/D/firstmate-herdr-pixel-pack-v2" }, packTerms[0], fmHome),
  false
);
assert.equal(
  formatAgentLabel({ address: "t26", tab_name: "2", title: "agy" }, realFmTerms[1]),
  "sl-54788"
);
assert.equal(getSpacePanes(realFmSpace, realFmPanes).length, 2);
assert.equal(getSpaceTerminals(realFmSpace, [...realFmTerms, ...packTerms], realFmPanes).length, 2);

// 6. parseBacklogMarkdown
const sampleMd = `# Backlog
## In flight
- [ ] task-a - Ship A (repo: shop) (kind: ship) (since 2026-12-01) (hold: fm-hold-v1:YWJjZGVm) (hold-kind: captain)
## Queued
- [ ] task-b - Queued B (repo: les) (kind: scout) (hold: fm-hold-v1:eHl6) (hold-kind: captain)
- [ ] task-c - Queued C (repo: les) (kind: ship)
## Done
- [x] task-d - Done D (repo: firstmate) (kind: ship)
`;
const parsed = parseBacklogMarkdown(sampleMd);
assert.equal(parsed.inFlight.length, 1);
assert.equal(parsed.inFlight[0].isHold, true);
assert.ok(!parsed.inFlight[0].title.includes("fm-hold-v1"));
assert.equal(parsed.holds.length, 1);
assert.equal(parsed.backlog.length, 1);
assert.equal(parsed.done.length, 1);

// 7. buildFileTree & flattenFileTree
const tree = buildFileTree([
  { fullPath: "/d/backlog.md", rel: "backlog.md", kind: "backlog" },
  { fullPath: "/d/tasks/auth-jwt/brief.md", rel: "tasks/auth-jwt/brief.md", kind: "tasks" },
  { fullPath: "/d/tasks/token-race/findings.md", rel: "tasks/token-race/findings.md", kind: "tasks" }
]);
assert.equal(tree[0].type, "dir");
assert.equal(tree[0].name, "tasks");
assert.equal(tree[0].fileCount, 2);
assert.equal(tree[1].type, "file");
assert.equal(tree[1].name, "backlog.md");

const expanded = flattenFileTree(tree, {}, false);
assert.equal(expanded.length, 6); // tasks, auth-jwt, brief.md, token-race, findings.md, backlog.md
const collapsed = flattenFileTree(tree, { tasks: true }, false);
assert.equal(collapsed.length, 2); // tasks, backlog.md
const forceExpanded = flattenFileTree(tree, { tasks: true }, true);
assert.equal(forceExpanded.length, 6);

// 8. Verify demo.html-ported sprites.js matrix dimensions (28x28 Captain, 20x20 Mini & Crew)
const spritesSrc = fs.readFileSync(path.join(ROOT, "mods/fm-crew/sprites.js"), "utf8");
const stripImports = spritesSrc
  .replace(/^import .*$/gm, "")
  .replace(/export function /g, "function ")
  .replace(/export const /g, "const ");
const stubEnv = `
const div = () => stub;
const stub = new Proxy(() => stub, { get: () => () => stub });
const v_flex = () => stub;
const h_flex = () => stub;
${stripImports}
return { buildCaptainCatGrid, buildCaptainMiniGrid, buildCrewCatGrid, CREW_COATS };
`;
const { buildCaptainCatGrid, buildCaptainMiniGrid, buildCrewCatGrid, CREW_COATS } = new Function(stubEnv)();

for (const dark of [true, false]) {
  for (const mode of ["attended", "quiet", "afk"]) {
    for (const frame of [0, 1]) {
      const cap = buildCaptainCatGrid(mode, frame, dark);
      assert.equal(cap.length, 28);
      for (const r of cap) assert.equal(r.length, 28);

      const mini = buildCaptainMiniGrid(mode, frame, dark);
      assert.equal(mini.length, 20);
      for (const r of mini) assert.equal(r.length, 20);
    }
  }
  for (const coat of CREW_COATS) {
    for (const act of ["working-ship", "working-scout", "blocked", "parked", "done", "idle"]) {
      for (const frame of [0, 1]) {
        const crew = buildCrewCatGrid(coat.id, act, frame, dark);
        assert.equal(crew.length, 20);
        for (const r of crew) assert.equal(r.length, 20);
      }
    }
  }
}

// 9. Herdr TUI Prefix mod (mods/fm-prefix/keymap.js)
assert.equal(isModifierKey("shift"), true);
assert.equal(isModifierKey("platform"), true);
assert.equal(isModifierKey("h"), false);

assert.equal(resolvePrefixKey({ key: "shift", modifiers: { shift: true } }).type, "ignore");
assert.equal(resolvePrefixKey({ key: "escape", modifiers: {} }).type, "cancel");
assert.equal(resolvePrefixKey({ key: "q", modifiers: {} }).type, "cancel");

assert.deepEqual(
  resolvePrefixKey({ key: "b", modifiers: { control: true } }, { terminal: "t5" }),
  { type: "passthrough", keys: "ctrl+b", terminal: "t5", close: true }
);
assert.deepEqual(resolvePrefixKey({ key: "h", modifiers: {} }), {
  type: "command", command: "pane.go", args: { direction: "left" }, close: true
});
assert.deepEqual(resolvePrefixKey({ key: "v", modifiers: {} }), {
  type: "command", command: "pane.split", args: { direction: "right" }, close: true
});
assert.deepEqual(resolvePrefixKey({ key: "-", key_char: "-", modifiers: {} }), {
  type: "command", command: "pane.split", args: { direction: "down" }, close: true
});
assert.deepEqual(resolvePrefixKey({ key: "z", modifiers: {} }), {
  type: "command", command: "pane.zoom", args: {}, close: true
});
assert.deepEqual(resolvePrefixKey({ key: "c", modifiers: {} }), {
  type: "command", command: "tab.new", args: {}, close: true
});
assert.deepEqual(resolvePrefixKey({ key: "3", modifiers: {} }), {
  type: "command", command: "tab.select", args: { index: 3 }, close: true
});
assert.deepEqual(resolvePrefixKey({ key: "i", modifiers: {} }), {
  type: "command", command: "fm-crew.inspector-toggle", args: {}, close: true
});
assert.deepEqual(resolvePrefixKey({ key: "i", modifiers: {} }, { layoutName: "main" }), {
  type: "command", command: "layout.toggle", args: { id: "right-rail" }, close: true
});
assert.deepEqual(resolvePrefixKey({ key: "b", modifiers: {} }), {
  type: "command", command: "layout.toggle", args: { id: "sidebar" }, close: true
});
assert.deepEqual(resolvePrefixKey({ key: "w", modifiers: {} }), {
  type: "command", command: "mod.open", args: { name: "picker" }, close: true
});
assert.deepEqual(resolvePrefixKey({ key: "/", key_char: "?", modifiers: { shift: true } }), {
  type: "command", command: "app.help", args: {}, close: true
});
assert.deepEqual(
  resolvePrefixKey({ key: "n", modifiers: { shift: true } }, { layoutName: "firstmate-pixel" }),
  { type: "command", command: "fm-crew.new-common-space", args: {}, close: true }
);
assert.deepEqual(
  resolvePrefixKey({ key: "n", modifiers: { shift: true } }, { layoutName: "main" }),
  { type: "command", command: "space.new", args: {}, close: true }
);
assert.deepEqual(resolvePrefixKey({ key: "r", modifiers: {} }), { type: "mode", mode: "resize" });

assert.deepEqual(
  resolveResizeKey({ key: "l", modifiers: {} }, { pane: "p1" }),
  { type: "command", command: "pane.resize", args: { direction: "right", pane: "p1", px: 40 }, close: false }
);
assert.deepEqual(
  resolveResizeKey({ key: "h", modifiers: { shift: true } }, { pane: "p1" }),
  { type: "command", command: "pane.resize", args: { direction: "left", pane: "p1", px: 120 }, close: false }
);
assert.equal(resolveResizeKey({ key: "escape", modifiers: {} }).type, "cancel");
assert.equal(resolveResizeKey({ key: "enter", modifiers: {} }).type, "cancel");

// 10. Floating Inspector Drawer (mods/fm-inspector/drawer.js)
assert.equal(clampDrawerHeight(undefined), DEFAULT_DRAWER_HEIGHT);
assert.equal(clampDrawerHeight(200), 320);
assert.equal(clampDrawerHeight(800), 764);
assert.equal(clampDrawerHeight(1600), 1200);

assert.equal(getDrawerMotion("closed").mounted, false);
assert.equal(getDrawerMotion("opening").width, 0);
assert.equal(getDrawerMotion("opening").left, 36);
assert.equal(getDrawerMotion("open").width, DRAWER_WIDTH);
assert.equal(getDrawerMotion("open").left, 0);
assert.equal(getDrawerMotion("open").opacity, 1);
assert.equal(getDrawerMotion("closing").width, 0);
assert.equal(getDrawerMotion("closing").opacity, 0);

assert.deepEqual(normalizeInspectorState(null), { open: true, tab: "bearings", syncSeq: 0 });
assert.deepEqual(normalizeInspectorState({ open: false, tab: "data", syncSeq: 3 }), { open: false, tab: "data", syncSeq: 3 });

// Mid-flight animation cancel & phase reconciliation
assert.deepEqual(reconcileDrawerPhase("closed", true), { nextPhase: "opening", timerKind: "open" });
assert.deepEqual(reconcileDrawerPhase("closing", true), { nextPhase: "open", timerKind: "none" });
assert.deepEqual(reconcileDrawerPhase("open", false), { nextPhase: "closing", timerKind: "close" });
assert.deepEqual(reconcileDrawerPhase("opening", false), { nextPhase: "closed", timerKind: "none" });
assert.deepEqual(reconcileDrawerPhase("open", true), { nextPhase: "open", timerKind: "none" });
assert.deepEqual(reconcileDrawerPhase("closed", false), { nextPhase: "closed", timerKind: "none" });

assert.deepEqual(
  applyInspectorSharedCommand({ open: true, tab: "bearings", syncSeq: 0 }, "inspector-toggle"),
  { open: false, tab: "bearings", syncSeq: 0 }
);
assert.deepEqual(
  applyInspectorSharedCommand({ open: false, tab: "bearings", syncSeq: 0 }, "inspector-data"),
  { open: true, tab: "data", syncSeq: 0 }
);
assert.deepEqual(
  applyInspectorSharedCommand({ open: true, tab: "data", syncSeq: 1 }, "inspector-sync"),
  { open: true, tab: "data", syncSeq: 2 }
);
assert.equal(applyInspectorSharedCommand({ open: true, tab: "bearings" }, "unknown"), null);

assert.deepEqual(
  reduceInspectorCommand({ open: true, tab: "bearings" }, "open", "toggle"),
  { nextState: { open: false, tab: "bearings", syncSeq: 0 }, nextPhase: "closing", syncBearings: false }
);
assert.deepEqual(
  reduceInspectorCommand({ open: false, tab: "bearings" }, "closed", "toggle"),
  { nextState: { open: true, tab: "bearings", syncSeq: 0 }, nextPhase: "opening", syncBearings: false }
);
assert.deepEqual(
  reduceInspectorCommand({ open: false, tab: "bearings" }, "closed", "show-data"),
  { nextState: { open: true, tab: "data", syncSeq: 0 }, nextPhase: "opening", syncBearings: false }
);
assert.deepEqual(
  reduceInspectorCommand({ open: true, tab: "data" }, "open", "show-changes"),
  { nextState: { open: true, tab: "changes", syncSeq: 0 }, nextPhase: "open", syncBearings: false }
);
assert.deepEqual(
  reduceInspectorCommand({ open: true, tab: "bearings" }, "open", "sync-bearings"),
  { nextState: { open: true, tab: "bearings", syncSeq: 0 }, nextPhase: "open", syncBearings: true }
);

console.log("unit-check: all assertions passed");
