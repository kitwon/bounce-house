# Page probes — reversible CSS and JavaScript over the Inspector

Loaded from `../SKILL.md` when the case needs a page-side probe rather than only reads. Read the
[workflow contract](../../go-pikachu/references/contract.md) first; it owns authority and evidence labels.
Commands are relative to the skill directory; `$B` is the proxy base the preflight printed.

## The rules that make a probe reversible

Keep the operator's real tab on its current page. Do not navigate or reload it; a task-owned test tab is the one that gets navigated. Use a task-owned simulator for navigation, and use the Web Inspector Console or `webkit-control.mjs` only for reversible probes authorized by the task.

Prefer listeners and added DOM nodes over replacing page methods or built-ins. Record cleanup readback. If a probe cannot be removed without reloading, do not install it in the operator's tab; ask the operator before any reload.

## CSS: add one namespaced style, read, remove, confirm

Before adding a style, record the target element's current computed property. Add one task-namespaced style element, read the changed computed value, remove that element, and confirm the original computed value returned:

```sh
node scripts/webkit-control.mjs "$B" 'getComputedStyle(document.querySelector("<selector>")).outlineColor'
node scripts/webkit-control.mjs "$B" '(()=>{const s=document.createElement("style");s.dataset.iosSafariDebug="<task-slug>";s.textContent="<selector>{outline:3px solid rgb(255,0,255)!important}";document.head.append(s);return getComputedStyle(document.querySelector("<selector>")).outlineColor})()'
node scripts/webkit-control.mjs "$B" 'document.querySelector("style[data-ios-safari-debug=\"<task-slug>\"]")?.remove();getComputedStyle(document.querySelector("<selector>")).outlineColor'
```

## JavaScript: saved target, function and samples under one global

Attach a passive listener and store its exact target, function, and samples under a task-namespaced global, then read the samples back and remove the same listener and global:

```sh
node scripts/webkit-control.mjs "$B" '(()=>{const key="__iosSafariDebug_<task-slug>";const el=document.querySelector("<scroller>");const rows=[];const onScroll=()=>rows.push({t:performance.now(),left:el.scrollLeft});el.addEventListener("scroll",onScroll,{passive:true});window[key]={el,rows,onScroll};return "armed"})()'
node scripts/webkit-control.mjs "$B" 'JSON.stringify(window["__iosSafariDebug_<task-slug>"].rows.slice(-20))'
node scripts/webkit-control.mjs "$B" '(()=>{const key="__iosSafariDebug_<task-slug>";const p=window[key];if(!p)return "already clean";p.el.removeEventListener("scroll",p.onScroll);delete window[key];return typeof window[key]})()'
```

A gesture trace that must not disturb the page uses the shared [passive journal](../SKILL.md#passive-input-journal) instead; it listens on more event types and reports the scroller state with each one.

## The expression must return a serializable value synchronously

`Runtime.evaluate` does not await promises — `awaitPromise` is accepted without error and silently ignored, so a promise comes back as `{}`. For async work, use two calls:

```sh
node scripts/webkit-control.mjs $B 'window.__probe="pending"; setTimeout(()=>{window.__probe="done"}, 300); "started"'
sleep 1
node scripts/webkit-control.mjs $B 'window.__probe'          # -> done
node scripts/webkit-control.mjs $B 'delete window.__probe; "cleaned"'
```

There is also **no `Schema` domain**, so the target cannot be introspected at runtime for its own method list — probe capabilities directly, as [webkit-protocol.md](webkit-protocol.md) describes.

## Useful expressions

| Purpose | Expression |
|---|---|
| Confirm the target | `document.title`, `document.readyState` |
| Identify the engine build | `navigator.userAgent` |
| Find a horizontal scroller and its bounds | `JSON.stringify((()=>{const el=[...document.querySelectorAll("*")].find(e=>e.scrollWidth>e.clientWidth+50&&e.clientWidth>200);return el?{sel:el.className,left:Math.round(el.scrollLeft),max:el.scrollWidth-el.clientWidth,w:el.clientWidth}:null})())` |
| Prove which bundle is loaded | `[...document.scripts].map(s=>s.src).filter(Boolean)` |
| Count duplicated controls | `document.querySelectorAll('<selector>').length` |
| Convert a page sample to wall clock | `performance.timeOrigin` |

## What a probe is not

Calling `.click()`, setting `scrollLeft`, dispatching an event, using Playwright, or clicking in Device Hub exercises scripted or simulated input. It is useful for page control and carousel state checks, but it is not a trusted finger gesture and cannot establish physical iOS momentum behavior. Label it as scripted in the record.
