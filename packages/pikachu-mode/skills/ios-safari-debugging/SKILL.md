---
name: ios-safari-debugging
description: >
  Connect to and control WebKit — Safari's engine — on a real iPhone or iPad or an iOS Simulator from a Mac. Use when a bug
  is device-only or desktop WebKit cannot reproduce it, when you need to inspect or drive a live iOS Safari
  page, when the device never appears in Safari's Develop menu, when ios_webkit_debug_proxy returns no
  target, or when a native gesture must be replayed at a cadence a UI-test driver cannot reach. Covers
  preflight, target discovery, page control and reversible probes, with the Simulator canvas and
  real-device paths split out.
---

# iOS Safari Debugging — connect and control a device or simulator

Read [workflow contract](../go-pikachu/references/contract.md) before execution. It owns authority, evidence labels and the handoff back to the supervisor.
Two things are being connected: the **device** (USB and pairing for a real iPhone, or a booted Simulator) and the **page** (a WebKit Inspector target, which is transient and easy to lose). Keep these checks separate: a device can be visible while its Safari page is unavailable.

Commands in this skill are written relative to the skill directory.

## Pick the surface

The device path differs; the page path does not. Read one surface file, then work through the shared sections below.

| Target is | Read | It owns |
|---|---|---|
| An iOS Simulator | [references/simulator-device-hub.md](references/simulator-device-hub.md) | Device Hub window facts, `simctl`, the simulator inspector socket, the canvas pointer route with its calibration and access probe, screenshots and paint |
| A real iPhone or iPad | [references/physical-device.md](references/physical-device.md) | USB discovery and pairing, the human steps for a missing target, syslog / log archives / crash reports, and the human-finger input rule |

A `Simulator` in Device Hub and a physical iPhone can both be listed at once, and Device Hub routes a click to whichever sidebar row is selected. Confirm the surface before you read a title, and confirm the device before you trust a gesture.

## Preflight

```sh
bash scripts/preflight.sh              # check only; stops its proxy on exit
bash scripts/preflight.sh --serve      # leaves the proxy running for control commands
```

The physical-device preflight is read-only: it starts a task-owned proxy on a port you choose, reports, and (without `--serve`) stops it on exit. The simulator form is described in [references/simulator-device-hub.md](references/simulator-device-hub.md). `--serve` prints the PID and a unique task-owned log path, and only keeps the proxy when the preflight passed; a failed preflight always cleans up.

| Check | Verifies |
|---|---|
| 1. Host tools | Physical: `ios_webkit_debug_proxy`, `idevice_id`, `idevicepair`, `ideviceinfo`, `xcrun`, `node`, `curl`. Simulator: `ios_webkit_debug_proxy`, `xcrun`, `node`, `curl`. Node must have a global `WebSocket` (Node ≥ 22), so no npm package is needed |
| 2. Safari | `/Applications/Safari.app` and its version; notes Safari Technology Preview separately |
| 3. Device | Device on USB, UDID, `ProductType`/`ProductVersion`/`BuildVersion`, and `idevicepair validate` |
| 4. Target | An inspectable Safari page target on the proxy port |

Exit codes: `0` ready · `1` missing host tool · `2` no USB device listed · `3` pairing validation failed · `4` no inspectable page target · `5` proxy returned nothing · `6` device query failed · `7` simulator missing, unavailable, or not booted.

## Connection paths

**A. Native Safari Web Inspector.** In macOS Safari, choose **Develop → [device or simulator] → [page]**. Console, Elements, and Sources work on the live page. For a real device, first satisfy the physical-device preflight. For a simulator, boot it, launch Safari, and open a task-owned test URL. Verify the target by evaluating `location.href` and `document.title` and matching them to the intended page.

**B. WebKit Inspector protocol (for control and scripting).** Run the physical or simulator preflight with `--serve` to leave a proxy listening at `http://127.0.0.1:<port>/json`. Use this when you need programmatic reads or authorized, reversible page probes. A plain preflight run stops its proxy, so there is nothing to connect to afterwards.

**CDP clients cannot drive this target.** `chrome-devtools-axi` and other Chrome DevTools Protocol clients fail with `no existing domain 'Target'` / `'Page' domain was not found`. The proxy is fine; the client speaks the wrong protocol.

## Controlling the page

```sh
node scripts/webkit-control.mjs http://127.0.0.1:19222 --list
node scripts/webkit-control.mjs http://127.0.0.1:19222 'document.title'
node scripts/webkit-control.mjs http://127.0.0.1:19222 'JSON.stringify({href:location.href,ready:document.readyState})'
node scripts/webkit-control.mjs http://127.0.0.1:19222 'document.title' --target page-40
```

`--list` checks every `/json` page socket and prints one tab-separated row per page: the native WebKit target ID, title, URL, and socket URL. The `/devtools/page/2` socket path is proxy discovery information; it can differ from the native target ID such as `page-66`.

Use the native `target id` printed by `--list` with `--target` when the proxy exposes multiple pages. The helper checks each discovered page socket in order and keeps the socket whose `Target.targetCreated` event reports that exact ID. If the ID is stale or absent, it exits 9 without evaluating another page. Without `--target`, a proxy base still selects its first discovered page. A direct `webSocketDebuggerUrl` is also accepted, and `--target` checks the native ID announced on that socket.

The helper evaluates a synchronous expression and prints its result; it does not make the expression read-only. Use it to read or control only the intended page, and reserve state changes for task-authorized probes that can be removed without reloading the page. Exit codes: `2` usage · `3` no page target (device side) · `4` nothing captured / device timeout · `5` WebKit error · `6`/`7` socket failure · `8` proxy unreachable · `9` requested target ID absent.

### Tab ownership and lifecycle

Every tab on the device is either **owned** or **user**. A tab is owned when this task created it, or when a handoff names it as inherited for disposal. Everything else is user: the operator's tabs, and any tab another worker is testing. Only an owned tab may be navigated and closed. A user tab gets authorized non-navigating probes only, unless the operator explicitly authorized navigating it. A shared tab follows a continuing cross-worker handoff that names its URL marker, its owner, and who closes it at terminal completion; a reattached target id does not prove ownership.

Inventory the intended device before the first case. `--list` is that inventory, and a unique marker in each owned tab's URL (`?run=<epoch>-<case>`) makes its row recognizable later. The proxy reports no owner, so label each row from what created it: your own first navigation, or a handoff naming it.

```sh
B=http://127.0.0.1:<port>   # the proxy port from the preflight
node scripts/webkit-control.mjs "$B" --list
```

Reuse one owned test tab for consecutive cases, navigating that same tab, instead of repeating `simctl openurl` or opening a tab per case. Each navigation swaps the WebKit target — `Target.didCommitProvisionalTarget` reports the id before and after — and a reconnection can renumber it, so an id printed earlier is stale and `--target` exits 9 on it. Re-run `--list`, take the row whose URL marker matches, and pass that row's id to `--target`. Then check the four things that make a trial valid before any input or assertion:

- the exact URL in `location.href`, with no unexpected redirect
- `document.readyState` is `complete`
- `document.visibilityState` is `visible`
- the intended device: the proxy port you chose, or the simulator UDID you booted

A hidden tab, a wrong URL, an unloaded document, or an empty input journal is an invalid trial, not a passing result: fix the tab and repeat the case.

### Passive input journal

Both surfaces use the same page-side journal: it records what the page received, without changing it. Install it **before** any input or calibration, and keep it passive — no `preventDefault`, no style writes, no method patching — until the trace is captured.

```js
(() => {
  const el = document.querySelector('<scroller>');
  const key = '__iosSafariDebug_<task-slug>';
  const rows = [];
  const listeners = [];
  const sample = e => ({ t: +performance.now().toFixed(1), type: e.type, trusted: e.isTrusted,
    x: e.changedTouches?.[0]?.clientX ?? e.clientX ?? null,
    touches: e.touches?.length ?? null,
    left: el.scrollLeft, max: el.scrollWidth - el.clientWidth, w: el.clientWidth });
  for (const t of ['pointerdown','pointerup','pointercancel','touchstart','touchend','touchcancel']) {
    const listener = e => rows.push(sample(e));
    window.addEventListener(t, listener, { capture: true, passive: true });
    listeners.push([window, t, listener, true]);
  }
  for (const t of ['scroll','scrollend']) {
    const listener = e => rows.push(sample(e));
    el.addEventListener(t, listener, { passive: true });
    listeners.push([el, t, listener, false]);
  }
  window[key] = { rows, listeners };
  return 'armed';
})()
```

Read it back with `JSON.stringify(window['__iosSafariDebug_<task-slug>'].rows)`, and remove each listener using its saved target, event type, and function when finished. A `performance.now()` sample converts to wall clock through `performance.timeOrigin`, which is how a page event is correlated with a driver timestamp.

### Probes

The recipes for reversible CSS and JavaScript probes — namespaced style add/read/remove, listener-and-global
instrumentation with exact cleanup, the synchronous-return rule, and the expression table — are in
[references/page-probes.md](references/page-probes.md).

The rule that governs them belongs here, because it decides what any evidence may claim: calling `.click()`,
setting `scrollLeft`, dispatching an event, using Playwright, or clicking in Device Hub exercises scripted or
simulated input. It is useful for page control and carousel state checks, but it is not a trusted finger
gesture and cannot establish physical iOS momentum behavior. Label it as scripted in the record.

## Getting WebKit logs on iOS

The console domain is almost always the right first stop, and it is the same on both surfaces. Device-side syslog, log archives and crash reports are in [references/physical-device.md](references/physical-device.md).

```sh
node scripts/webkit-control.mjs http://127.0.0.1:19222 --console --seconds 30
node scripts/webkit-control.mjs http://127.0.0.1:19222 --console --filter checkout --json
node scripts/webkit-control.mjs http://127.0.0.1:19222 --console --seconds 5 --eval "console.log('probe')"
```

- **Enabling `Console` replays the page's buffered messages first, then streams live ones.** You get the page's console history since load, not just what happens after you attach — which is usually the whole point. The header prints the capture start time, and each line carries the device's own timestamp, so history is distinguishable from new output.
- `source: console-api` is a `console.*` call; `source: javascript` with `level: error` is an uncaught exception.
- `repeatCount` > 1 means WebKit deduplicated repeats; `stackTrace.callFrames` gives `url`, `lineNumber`, `columnNumber`; `parameters` holds the structured arguments.
- `--json` emits the raw message objects when you need to parse rather than read.

**Use `Console`, not `Log`.** On iOS the `Log` domain does not exist (`'Log' domain was not found`, -32601) and `Runtime.consoleAPICalled` does not fire even after `Runtime.enable`. This differs from Chrome DevTools Protocol habits, and it is why a CDP-shaped tool reports no logs.

### Fallback when nothing will attach

Buffer the console in the page itself. Use this only when the inspector cannot attach, because it **mutates page objects** and must be removed by reloading:

```js
(() => {
  window.__logs = [];
  const fmt = x => { try { return typeof x === 'object' ? JSON.stringify(x) : String(x); } catch { return String(x); } };
  for (const lvl of ['log','info','warn','error','debug']) {
    const orig = console[lvl].bind(console);
    console[lvl] = (...a) => { window.__logs.push({ t: Date.now(), lvl, a: a.map(fmt) }); orig(...a); };
  }
  const onErr = m => window.__logs.push({ t: Date.now(), lvl: 'uncaught', a: [fmt(m)] });
  window.addEventListener('error', e => onErr(e.message));
  window.addEventListener('unhandledrejection', e => onErr(e.reason));
  return 'armed';
})()
```

Read it back with `--eval 'JSON.stringify(window.__logs.slice(-50))'` — no inspector attachment needed for the read, only for the read-back, so pair it with whatever transport works.

## WebKit protocol essentials

`scripts/webkit-control.mjs` already speaks this protocol, so this section is only a pointer for the cases
where the helper is not enough. Read [references/webkit-protocol.md](references/webkit-protocol.md) for the
raw routing: the outer socket accepts only `Target`, real calls nest through `Target.sendMessageToTarget`,
the proxy socket path is not the WebKit target id, what each `/json` response means, and how to probe which
domains a target actually has.

## Failure modes

The device-specific rows live with each surface: [simulator](references/simulator-device-hub.md#simulator-failure-modes) and [real device](references/physical-device.md#real-device-failure-modes). These are the ones either surface can hit.

| Symptom | Cause | Fix |
|---|---|---|
| Proxy lists a page, but WebKit control times out | The proxy target was discovered, but its inspector connection did not reply | Stop any concurrent inspector client, keep the page foregrounded, then make one bounded reconnect |
| Proxy lists the target, client errors with missing `Target`/`Page` | Client speaks CDP | Use `scripts/webkit-control.mjs` or native Safari |
| Nested call returns `-32601` | Call sent on the outer socket instead of nested | Wrap it in `Target.sendMessageToTarget` |
| Correct call, no reply | Target went away mid-session | Re-run the preflight; re-arm |
| Recorded input journal is empty | The gesture never reached the intended tab: it was hidden, on another URL, or still loading | Re-acquire by exact URL and confirm `document.readyState` and `document.visibilityState` before repeating; an empty journal is no result |
| Safari Technology Preview shows no device | STP is a separate inspector | Use plain Safari's Develop menu |

## Closing the session

Tear down when the debug task is done, in this order. An attached inspector adds overhead and can shift timing, and a leftover port makes the next session's preflight fail confusingly — so leaving things attached is a real cost, not just untidiness.

**1. Remove what you injected into the page.** Remove the task-namespaced style and every saved listener, then delete the task-namespaced global. Check:

```sh
node scripts/webkit-control.mjs "$B" 'JSON.stringify({probe: typeof window["__iosSafariDebug_<task-slug>"], style: document.querySelectorAll("style[data-ios-safari-debug=\"<task-slug>\"]").length})'
```

Expect the global to be `"undefined"` and the style count to be `0`. Avoid monkey-patching page methods; if a probe cannot be restored exactly, do not install it in the operator's tab. Never reload the operator's page yourself.

**2. Detach the inspector or socket.** The one-shot script exits by itself. A long `--console` run is stopped with Ctrl-C. Close any Web Inspector window you opened. WebKit's [`Target` domain](https://github.com/WebKit/WebKit/blob/main/Source/JavaScriptCore/inspector/protocol/Target.json) exposes only `setPauseOnStart`, `resume`, and `sendMessageToTarget`, so nothing in that domain closes a tab — detaching the socket leaves its page open, and closing a tab is a device-UI action.

**3. Close the tabs this task owns, then confirm what remains.** Close each owned tab: on a simulator, its close control in Safari's tab overview; on a physical device, ask the operator. Re-run `--list`. The rows carrying your owned URL markers are gone, and every user tab recorded in the inventory is still listed with its original URL. A failed or interrupted run does the same when the device is still reachable, and records a leftover tab it could not close.

**4. Stop the proxy you started**, by the pid `--serve` printed. A preflight or control script that manages its own proxy cleans up on exit; a proxy left running by `--serve`, or one you launched by hand, does not.

```sh
kill <proxy-pid> 2>/dev/null
rm -f <proxy-log-path>
pgrep -fl ios_webkit_debug_proxy || echo 'no proxies running'
```

Ports are a shared resource: a proxy still holding one will make the next session's preflight fail in a way that looks like a device problem.

**5. Leave user-owned devices and simulators as you found them:** keep the operator's page open, and leave Web Inspector, trust settings, cables, and existing simulator configuration unchanged. Stop any pointer route you started before handing the device on; if another worker will use it, leave it running and record the handoff.

**5a. Shut down every simulator this task booted, and delete the ones it created.** A created simulator is shut down and then deleted. A pre-existing simulator booted here with the owner's permission is shut down again, so it returns to the state the before-snapshot recorded. A simulator already `Booted` when the task started stays booted, and one a handoff names as another worker's keeps its state. Leaving a booted simulator behind is a real cost, not untidiness: it keeps its runtime's daemons resident, and several left running are a load the next session inherits. An operator who wants it kept booted says so; do not assume it. [Simulator boot provenance](references/simulator-device-hub.md#shutting-down-what-the-task-booted) owns the before-snapshot, the shutdown command and the state re-read.

**5b. Remove the simulator runtime image this task installed**, after 5a and before step 6, once the devices it created on that image are deleted and its boot state has been re-read. [Simulator runtime images](references/simulator-device-hub.md#simulator-runtime-images) owns the inventory, the dependency recheck and the exact-ID deletion. Keep any image you cannot tie to this task, and record why.

**6. Record the handoff.** A different session cannot assume any of this still holds, because the target is transient:

- real device UDID and OS/build read from `ideviceinfo`, or simulator UDID, runtime, and boot state from `simctl` — for a simulator, the before-snapshot state, the after state, and whether the shutdown check passed, plus any simulator left booted and who owns it
- proxy port you used, and the target id you attached to (also record whether a `--serve` proxy is still running)
- page URL and which bundle it was running
- tabs still open: each URL marker, owned or user, its owner, and who closes an owned one
- anything you injected that is still in the page
- simulator runtime images this task installed: the dry-run line, the delete result, the absence check, or the reason the image stayed
- what you verified and what remains unverified

The next session re-runs `scripts/preflight.sh` rather than reusing the old target id — the id changes between attachments (the same page reappeared as a different id across probes here).
