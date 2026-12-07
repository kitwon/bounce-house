# WebKit protocol — routing, nesting and domains

Loaded from `../SKILL.md` when `scripts/webkit-control.mjs` is not enough — a raw socket call, a capability
probe, or a client that reports a missing domain. Read the
[workflow contract](../../go-pikachu/references/contract.md) first; it owns authority and evidence labels.
Commands are relative to the skill directory.

## The outer socket accepts only `Target`

Sending `Runtime.enable`, `Page.enable`, `Inspector.enable`, or CDP's `Target.attachToTarget` directly at the outer WebSocket returns `domain was not found` or `method was not found` (-32601) — that is not a missing capability, it is the wrong routing.

## Real calls are nested

Send `Target.sendMessageToTarget` with the `targetId` from `Target.targetCreated`, and embed the inner call as a JSON string in `params.message`. Read the reply as a JSON string from `Target.dispatchMessageFromTarget.params.message`.

```json
{"id":101,"method":"Target.sendMessageToTarget","params":{
  "targetId":"page-40",
  "message":"{\"id\":1,\"method\":\"Runtime.evaluate\",\"params\":{\"expression\":\"document.title\",\"returnByValue\":true}}"}}
```

Two different identifiers, easy to confuse:

- The `webSocketDebuggerUrl` from `/json` (`ws://127.0.0.1:<port>/devtools/page/1`) is the **proxy's** path, and it is what you connect to.
- The **WebKit target id** (`page-40`) arrives in `Target.targetCreated` after connecting. That is what `sendMessageToTarget` needs.

`/json` responses and what they mean:

| Response | Meaning |
|---|---|
| Array with `webSocketDebuggerUrl` | Target ready |
| `[]` | Device reachable, no inspectable page — human steps in [physical-device.md](physical-device.md) |
| `{"error":"not found"}` | No target at all — same fix, same outcome |

## Domains on the target — probe, do not assume

Which domains exist varies by device, iOS build, and WebKit version, so **derive the list rather than trusting one**:

```sh
node scripts/webkit-control.mjs http://127.0.0.1:<port> --domains
```

It probes each candidate with a harmless read and prints `ok` / `MISSING` with the error. For reference, one observed run on a single device returned `Runtime`, `Console`, `Page`, `CSS`, `Network`, `Debugger`, `Timeline`, `Heap`, `Memory`, `Inspector`, `Worker`, `Animation`, `LayerTree`, `IndexedDB`, and `DOMStorage` as available, with `Log`, `Emulation`, and `Schema` missing. Yours may differ — re-probe before concluding a capability is absent, and report what your probe actually returned instead of quoting this list.

Two consequences that tend to hold regardless of build: there is **no `Emulation` domain**, so viewport and user-agent spoofing are unavailable on-device (a reason to test on hardware, not a limitation to work around), and `DOM` has no `enable` command — call `DOM.getDocument` directly.
