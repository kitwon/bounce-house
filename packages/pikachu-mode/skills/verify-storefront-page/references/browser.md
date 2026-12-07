# Full Chrome Flags Through CDP

Use this branch when all three repo-prescribed network-access flags are needed. agent-browser 0.39 splits commas even inside `--disable-features`; quoting or switching to newlines does not fix it. Launch owned Chrome with a real argument array, then drive it through agent-browser/CDP. Never attach to the user's everyday Chrome.

This checkout's macOS host has Google Chrome at the exact path below. On another host, obtain its executable path from installed browser tooling and validate it before launch. Port 9223 must be unused; refuse an unknown owner. Keep a separate scratch profile under `tmp/`, not in evidence.

```bash
lsof -nP -iTCP:9223 -sTCP:LISTEN
```

Exit 1 with no listener is the expected prelaunch result. Close this run's existing agent-browser session before changing launch strategy, retaining its artifacts.

```bash
agent-browser close
python3 - <<'PY'
import json, os, pathlib, subprocess
root = pathlib.Path(os.environ["EVIDENCE"])
profile = pathlib.Path.cwd() / "tmp" / ("verify-shop-themes-" + os.environ["RUN_ID"])
binary = pathlib.Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
assert binary.is_file(), "Chrome executable unavailable"
assert not profile.exists(), "Profile already exists: refuse reuse"
assert not (root / "browser.process.json").exists(), "Browser process already recorded"
profile.mkdir(parents=True)
command = [str(binary), "--headless=new", "--remote-debugging-port=9223",
           "--remote-debugging-address=127.0.0.1", "--user-data-dir=" + str(profile),
           "--disable-features=PrivateNetworkAccessRespectPreflightResults,PrivateNetworkAccessSendPreflights,LocalNetworkAccessChecks",
           "about:blank"]
with (root / "browser.log").open("wb") as log:
    process = subprocess.Popen(command, stdin=subprocess.DEVNULL, stdout=log,
                               stderr=subprocess.STDOUT, start_new_session=True)
started = subprocess.check_output(["ps", "-p", str(process.pid), "-o", "lstart="], text=True).strip()
(root / "browser.process.json").write_text(json.dumps({"pid": process.pid, "started": started, "command": command, "profile": str(profile)}))
PY
```

Wait for an owned listener and a successful read-only `curl --fail http://127.0.0.1:9223/json/version` response, then:

```bash
agent-browser --cdp 9223 --pin-tab tab new "$SHOP_URL/"
agent-browser set viewport 1440 1000
```

`tab new` binds a new tab instead of reusing a target ID from a closed browser; a stale binding otherwise raises `tab_gone`. Use the same named browser session and ordinary Drive/Evidence commands thereafter. Cookie setup still needs a fresh page request. Chromium must trust mkcert; successful CDP connection does not prove TLS or localhost resource access.

Cleanup: stop recording, remove this run's cookie, and `agent-browser close`. Stop only the Chrome process group this run started and confirm port 9223 is free. Remove only the scratch profile recorded for this run. Never remove a user profile or evidence. If ownership is unclear, report cleanup blocked.

## Measurement session over CDP

The initial-render and layout-shift rows need their sampler installed before any page script runs, so they use this run's own browser session over CDP. `agent-browser get cdp-url` prints that browser's WebSocket; nothing else is attached. Set the mobile viewport first (`agent-browser set viewport 390 844 3`, and `set device "iPhone 12"` for a matching UA): the mobile mount is `display:none` at desktop widths, so every sample reads zero width there.

```bash
WS=$(agent-browser --session "$AGENT_BROWSER_SESSION" get cdp-url)
node - "$WS" <<'JS'
const ws = new WebSocket(process.argv[2]);
let id = 0; const pending = new Map();
const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
  const n = ++id; pending.set(n, { res, rej });
  ws.send(JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) }));
});
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data);
  const p = m.id && pending.get(m.id); if (!p) return; pending.delete(m.id);
  m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); });
await new Promise((r) => ws.addEventListener('open', r));
const { targetInfos } = await send('Target.getTargets');
const page = targetInfos.find((t) => t.type === 'page' && t.url.includes(process.env.SHOP_HOST));
const { sessionId } = await send('Target.attachToTarget', { targetId: page.targetId, flatten: true });
await send('Page.enable', {}, sessionId);
const sampler = `window.__fm = { samples: [], shifts: [] };
new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput)
  window.__fm.shifts.push({ t: +e.startTime.toFixed(1), v: +e.value.toFixed(5),
    nodes: (e.sources || []).map((s) => s.node ? s.node.tagName + '.' + ((s.node.className || '').toString().split(' ')[0] || '') : '') }); })
  .observe({ type: 'layout-shift', buffered: true });
(function tick() { const h = document.querySelector('sl-pdp-media-carousel');
  const r = h && h.getBoundingClientRect();
  window.__fm.samples.push({ t: Math.round(performance.now()), up: h ? h.classList.contains('pdp-media-carousel') : null,
    w: r ? +r.width.toFixed(1) : null, h: r ? +r.height.toFixed(1) : null,
    n: h ? h.querySelectorAll('.prod-mobile-variant-image-container').length : 0 });
  if (window.__fm.samples.length < 900) requestAnimationFrame(tick); })();`;
const { identifier } = await send('Page.addScriptToEvaluateOnNewDocument', { source: sampler }, sessionId);
await send('Page.reload', {}, sessionId);
await new Promise((r) => setTimeout(r, 9000));
const out = await send('Runtime.evaluate', { expression: 'JSON.stringify(window.__fm)', returnByValue: true }, sessionId);
console.log(out.result.value ?? JSON.stringify(out));
await send('Page.removeScriptToEvaluateOnNewDocument', { identifier }, sessionId);
ws.close();
JS
```

`SHOP_HOST` is the control's host. The sampler only reads: geometry, slide count and layout-shift entries. Read the active slide, media ids and dots with the ordinary `agent-browser eval` before and after each gesture. Close this run's session when done; never attach to another lane's browser or the shared Simulator.
