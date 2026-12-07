# Simulator surface — Device Hub, simctl, and the pointer route

Loaded from `../SKILL.md` when the target is an iOS Simulator. The page work — target selection, tab
ownership, the passive journal, reversible probes, the WebKit protocol, and the teardown — lives in
`../SKILL.md` and applies unchanged here. Read the [workflow contract](../../go-pikachu/references/contract.md)
first; it owns authority and evidence labels.

## Device Hub identity and simctl

**Device Hub is Apple's Xcode GUI, not a command-line tool.** Use its device canvas to view and interact with a simulated or physical device. Identify the selected Xcode with `xcode-select -p` and `xcodebuild -version`. Use `xcrun simctl` for simulator inventory, boot, app launch, and task-page navigation. Use `xcrun devicectl` to inspect CoreDevice's view of physical devices; it does not replace Safari Web Inspector.

Apple's [Device Hub guide](https://developer.apple.com/documentation/xcode/device-hub) describes the GUI. The [Xcode command-line tool reference](https://developer.apple.com/documentation/xcode/xcode-command-line-tool-reference) documents `simctl` and `devicectl`.

List installed runtimes and available simulator device types before choosing a test device:

```sh
xcrun simctl list devices available
xcrun simctl list runtimes
xcrun simctl list devicetypes
```

Boot an existing available simulator only when its owner permits it, or create a clearly task-named simulator for isolated navigation and lifecycle tests. Do not erase, reset, or reconfigure a user's existing simulator, and shut down only what this task booted.

Snapshot the state of every simulator **before** the first boot. This is the baseline that makes `Shutdown` a provable restore rather than a guess, and it separates a simulator this task booted from one the operator left running:

```sh
E=${E:-$(mktemp -d "${TMPDIR:-/tmp}/ios-safari-<task-slug>.XXXXXX")}
xcrun simctl list devices -j > "$E/sims-before.json" || exit 1
```

```sh
xcrun simctl create "<task name>" <device-type-id> <runtime-id>
xcrun simctl boot <simulator-UDID>
xcrun simctl bootstatus <simulator-UDID> -b
xcrun simctl launch <simulator-UDID> com.apple.mobilesafari
xcrun simctl openurl <simulator-UDID> 'https://example.test/page'
```

Only use `openurl` on a task-owned simulator. It navigates Safari. Apple's [Inspecting iOS and iPadOS](https://developer.apple.com/documentation/safari-developer-tools/inspecting-ios) says Web Inspector is always enabled for simulators and booted simulators appear in Safari's Develop menu.

## Shutting down what the task booted

A booted simulator is not free: it keeps its runtime's daemons resident, and several booted at once is a measurable load on the host. Shutdown is the closing step for **every simulator this task booted**, whether or not this task created it. A simulator created here is shut down and then deleted. A pre-existing simulator booted here with the owner's permission is shut down again, because it was shut down when the task started. A simulator that was already `Booted` in the before snapshot stays booted, and one a handoff names as another worker's keeps its state untouched.

Shut down by explicit UDID, then re-read the state from a fresh listing. The exit code of `simctl shutdown` does not prove the resulting state.

```sh
xcrun simctl shutdown <simulator-UDID> 2>/dev/null
xcrun simctl list devices -j > "$E/sims-after.json" || exit 1

node -e '
const fs=require("fs"),[before,after,udid]=process.argv.slice(1);
const states=f=>Object.fromEntries(Object.values(JSON.parse(fs.readFileSync(f,"utf8")).devices).flat().map(d=>[d.udid,d.state]));
const a=states(before),b=states(after);
if(!(udid in b)){console.error("keep: simulator absent from a fresh listing");process.exit(1)}
if(b[udid]!=="Shutdown"){console.error("keep: "+udid+" is "+b[udid]);process.exit(1)}
const dropped=Object.keys(a).filter(k=>a[k]==="Booted"&&k!==udid&&b[k]!=="Booted");
if(dropped.length){console.error("keep: previously booted, now not: "+dropped.join(", "));process.exit(1)}
console.log("Shutdown: "+udid+"; "+Object.keys(a).filter(k=>a[k]==="Booted"&&k!==udid).length+" previously booted simulator(s) intact")' "$E/sims-before.json" "$E/sims-after.json" '<simulator-UDID>'
```

The second half of the check is the one that catches a shutdown aimed at the wrong device: an operator simulator that was booted in the baseline and is not booted afterwards failed the check, even though the target row passed. Advance on `Shutdown` for the target **and** every previously booted simulator still `Booted`; a missing UDID, a different state, or a dropped neighbour is a failed close, not a warning to record and move past.

Delete a task-created simulator only after its shutdown is proven, and never delete a simulator the baseline shows this task did not create. Report the before state, the target's after state and the neighbour count separately.

## Simulator runtime images

A runtime disk image outlives the simulator and the session. `simctl runtime add <path>`, or Xcode's Platforms download, stages it into the secure storage area, and one iOS image is several gigabytes. Install through those two routes so Xcode keeps its own storage bookkeeping, and record the inventory before and the new image after. Keep every inventory and result in one task-private evidence directory, so a parallel task cannot overwrite the ownership check:

```sh
E=${E:-$(mktemp -d "${TMPDIR:-/tmp}/ios-runtime-<task-slug>.XXXXXX")}
xcrun simctl runtime list -j > "$E/runtimes-before.json" || exit 1
```

An image is task-owned only when this task added it and no handoff assigns it elsewhere. Record both identifiers the install produces: the image UUID, which `simctl runtime add` prints (`-a` prints it immediately), and its `runtimeIdentifier`, which is the key `simctl list devices` groups devices under. When the install is not a separate step, a before/after diff names the image you added. Use that diff to corroborate the install you performed; a UUID that appeared while you were not installing belongs to another worker, so keep it.

Cleanup is closing step 5b: after the tabs, inspector, proxy and the devices this task created on that image are deleted, and before step 6 records the handoff. Page evidence and captures are saved by then. A failed or abandoned run does the same once the host is reachable.

Take the listings from the commands that answer the two questions, and stop on a failed command. `simctl list -j` returns the device groups keyed by runtime identifier in one snapshot; `simctl runtime list -j` returns image UUIDs with their `runtimeIdentifier` and `deletable`. An unreadable or malformed inventory is uncertainty, not evidence that nothing depends on the image.

Bind the dependency check to the image, not to a typed identifier: derive the `runtimeIdentifier` from the recorded UUID in that same inventory and count the group's devices.

```sh
xcrun simctl list -j > "$E/list.json" || exit 1
xcrun simctl runtime list -j > "$E/runtimes.json" || exit 1

node -e '
const fs=require("fs"),[rf,lf,id]=process.argv.slice(1);
const img=JSON.parse(fs.readFileSync(rf,"utf8"))[id];
if(!img){console.error("keep: image absent from a fresh listing");process.exit(1)}
if(img.deletable!==true){console.error("keep: deletable is "+img.deletable);process.exit(1)}
const groups=JSON.parse(fs.readFileSync(lf,"utf8")).devices||{};
if(!Array.isArray(groups[img.runtimeIdentifier])){console.error("keep: unknown device group "+img.runtimeIdentifier);process.exit(1)}
const v=groups[img.runtimeIdentifier];
if(v.length){console.error("keep: "+v.length+" device(s) on "+img.runtimeIdentifier+": "+v.map(x=>x.name+" "+x.state).join(", "));process.exit(1)}
console.log("0 devices on "+img.runtimeIdentifier)' "$E/runtimes.json" "$E/list.json" '<image-UUID>'
```

A group this inventory cannot name is not a count of zero, and a shutdown device still counts: `runtime delete` shuts down whatever is booted on that runtime.

`simctl help runtime` offers no lock and no compare-and-delete, so this check and the delete are separate snapshots. Narrow the window by repeating both inventories immediately before the dry-run and requiring the same image, identifier and device count, still zero:

```sh
xcrun simctl list -j > "$E/list-2.json" || exit 1
xcrun simctl runtime list -j > "$E/runtimes-2.json" || exit 1

node -e '
const fs=require("fs"),[r1,l1,r2,l2,id]=process.argv.slice(1);
const load=(rf,lf)=>{const img=JSON.parse(fs.readFileSync(rf,"utf8"))[id];if(!img||img.deletable!==true)return null;const g=JSON.parse(fs.readFileSync(lf,"utf8")).devices||{};const v=g[img.runtimeIdentifier];return Array.isArray(v)?[img.runtimeIdentifier,v.length]:null};
const a=load(r1,l1),b=load(r2,l2);
if(!a||!b){console.error("keep: image absent or not boolean-deletable");process.exit(1)}
if(a[0]!==b[0]||a[1]!==b[1]){console.error("keep: inventory moved between snapshots");process.exit(1)}
if(b[1]!==0){console.error("keep: "+b[1]+" device(s) on "+b[0]);process.exit(1)}
console.log("stable: 0 devices on "+b[0])' "$E/runtimes.json" "$E/list.json" "$E/runtimes-2.json" "$E/list-2.json" '<image-UUID>'
```

A stable pair proves the window was quiet while it was measured, not that no one can create a device during the delete. When another worker may boot a simulator on that runtime in that interval — a shared host, a concurrent task — the checks cannot prove the delete safe: keep the image, record both inventories, and hand the deletion to whoever owns the host. A change between the snapshots is the same signal: keep, record, stop.

Keep the image and record why when the count is not zero, when `deletable` is not boolean true, when the group is missing, when the inventory moved, when a handoff names the image, when it is pre-existing, bundled or shared, or when its ownership is unclear.

Dry-run, require it to name exactly the recorded image, delete, then prove absence from a fresh listing:

```sh
xcrun simctl runtime delete <image-UUID> --dry-run > "$E/dry-run.txt" || exit 1
node -e 'const [f,id]=process.argv.slice(1);const l=require("fs").readFileSync(f,"utf8").trim().split("\n").filter(x=>x.startsWith("Would delete"));if(l.length!==1||!l[0].includes(id)){console.error("dry-run named "+l.length+" line(s), expected one for "+id);process.exit(1)}console.log(l[0])' "$E/dry-run.txt" '<image-UUID>' || exit 1

xcrun simctl runtime delete <image-UUID> || exit 1

xcrun simctl runtime list -j > "$E/runtimes-after.json" || exit 1
node -e 'const [f,id]=process.argv.slice(1);const i=JSON.parse(require("fs").readFileSync(f,"utf8"))[id];if(i){console.error("still present");process.exit(1)}console.log("absent")' "$E/runtimes-after.json" '<image-UUID>'
```

Advance on a stable pair, an exact dry-run match and a successful delete only. Report the dependency count, the stability check, the dry-run line, the delete result and the absence check separately; a dry-run changed nothing, and a failed listing after the delete leaves absence unproven.

`runtime delete` also takes `--notUsedSinceDays`, `--unusable`, `--outdated` and the alias `all`. Each selects images this task never named and can take a runtime another worker's device depends on, so task cleanup names one UUID. Deleting an image's files by hand, from `~/Library/Developer/CoreSimulator` or `/System/Library/AssetsV2`, skips the shutdown, unmount and staging bookkeeping that the next `simctl` run relies on.

Record in the handoff: the image UUID and version, the dry-run line, the delete result, the absence check, or the reason the image stayed.

## The simulator inspector transport

The simulator's inspector transport is different from a physical device's USB lockdown path. The installed `ios_webkit_debug_proxy --help` documents `-s` for a simulator Web Inspector socket as `HOST:PORT` or `unix:/path`; its default is `localhost:27753`. On this macOS host, `lsof -aUc launchd_sim -Fn` found the booted simulator's `com.apple.webinspectord_sim.socket`, which the helper passed to `-s`. Start Safari and open the task page before starting the proxy, then run the simulator preflight:

```sh
bash scripts/preflight.sh --simulator <simulator-UDID> 19223 --serve
node scripts/webkit-control.mjs http://127.0.0.1:19223 --list
```

The helper maps the simulator inspector as `SIMULATOR` in the proxy's device list and follows that entry to its assigned local page port. It checks that the supplied simulator exists and is booted, then polls for the page target. A combined proxy may also list USB-attached physical devices; select the `SIMULATOR` entry instead of assuming the first page belongs to it. If more than one simulator socket is found, the helper stops and asks for an explicit socket rather than choosing one. The simulator target itself needs no physical-device pairing or trust prompt. Stop the proxy by the printed PID when done.

**Inspector availability is a per-run state of the service, not a property of the runtime.** Measured on this host (Xcode with iOS 18.6 and iOS 27.0 runtimes): one task-owned `iPhone 18 Pro` on `iOS 27.0 (24A434)` had no `com.apple.webinspectord` for several hours, and the same device and runtime later reported it running with a live target and answered the proxy. Diagnose the service each time instead of recording the runtime as incapable:

```sh
xcrun simctl spawn <simulator-UDID> launchctl list | grep -i webinspect   # service listed, PID column "-"
lsof /private/tmp/com.apple.launchd.*/com.apple.webinspectord_sim.socket  # socket exists, no listener
```

Neither `defaults write com.apple.mobilesafari WebKitDeveloperExtras -bool YES` nor a simulator reboot brought the service up in that window. Report "inspector unavailable right now on this device" and capture pixels instead; do not silently move the same claim onto an older runtime simulator, and do not record the runtime as permanently incapable. To record the build, read `xcrun simctl list runtimes` — `simctl spawn <UDID> defaults read /System/Library/CoreServices/SystemVersion` reports the **host** macOS version (plus `iOSSupportVersion`), not the simulator build.

When several simulators are booted, each has its own randomly named `com.apple.webinspectord_sim.socket`, and only live ones have listeners. Identify the right one by opening the page with a unique marker and matching it in the proxy's page list:

```sh
xcrun simctl openurl <simulator-UDID> "https://example.test/page?run=$(date +%s)"
curl -s "http://127.0.0.1:<proxy-port>/json" | grep -o 'run=[0-9]*'
```

## Device Hub pointer input on the canvas

Device Hub's device canvas forwards synthesized macOS mouse input to the Simulator, which turns it into a single-finger touch with native pan and momentum. It is **simulated native input**: trusted to WebKit, useful for gesture and paint evidence, and never a physical-device test. Scripted `dispatchEvent`, `.click()` and `scrollLeft` writes are not this route and cannot substitute for it. For a GUI session, select the simulator in Device Hub and interact with its canvas, then use macOS Safari's Develop menu to open that simulator's Web Inspector.

The pointer stream is `CGEvent`s posted to the HID tap: one `CGEventSource(stateID: .hidSystemState)`, then `post(tap: .cghidEventTap)` for `mouseMoved`, `leftMouseDown`, repeated `leftMouseDragged` and `leftMouseUp`. `postToPid` is not a substitute — measured on this host, it drops `mouseDragged`, so the drag never reaches the canvas. `xcrun simctl help io` shows no touch action, so the canvas mouse stream is the only route **this section** covers.

**XCUITest is also a native route.** The public `XCUICoordinate` press/drag/lift calls reach the same Simulator and carry their own driver markers, gated through the *Selected route* item in the [acceptance order](../../verify-storefront-page/references/acceptance-order.md). Both XCUITest paths tried on this host missed a 200–500 ms start-to-start cadence: the public press-drag-hold calls waited out event quiescence, and the privately synthesized-event path crashed twice before its one delivery. That is a cadence miss on the tried paths, not a verdict on XCUITest.

**Access is route-scoped and probed, not assumed.** The post needs Accessibility and `CGPreflightPostEventAccess()`; window names and `screencapture -l` need Screen Recording. Probe `AXIsProcessTrusted()` and `CGPreflightPostEventAccess()`, attempt one window capture, and record the resolved responsible app with its process chain — macOS grants to the responsible application, not to the binary, so probe from the same launcher that will post. The gate itself belongs to the [acceptance order](../../verify-storefront-page/references/acceptance-order.md); a grant belonging to another route neither blocks nor satisfies this one.

Run this sequence once per session, in order, and stop at the first step that fails — a later step's silence is not evidence about the earlier one.

1. **Locate the window and re-read its title.** `CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID)` filtered to `kCGWindowOwnerName == "Device Hub"` gives `kCGWindowNumber`, its bounds and `kCGWindowName` (the device name). The id is not a device identity: clicking another row in the sidebar **swaps the same window's content and keeps the id**, and the sidebar lists every booted simulator and paired device, so read the name on every run, immediately before driving.
2. **Focus it.** Click the window's title bar through the same pointer path, then confirm the frontmost application is `DeviceHub`. Synthesized clicks reach the canvas only once the window is key; bringing the app frontmost is not enough. A tap that opens a lightbox on a media element is a quick proof the tap path works.
3. **Bootstrap the device-screen rect** from `screencapture -x -l <winid> <file>`. The capture carries the window shadow, and the device bezel is near-black while the simulated screen is not, so the LCD rect and its scale (LCD px per device pt) are measurable from the image. This only picks points to tap; it is not the mapping.
4. **Calibrate by received tap and solve the mapping.** Install the [passive journal](../SKILL.md#passive-input-journal) first, then post two or three taps on benign points spread across the page and read the `clientX`/`clientY` the page received. Two taps solve `global = (AX, AY) + SX · css`; a third checks it. **`AX`/`AY` are not the LCD origin.** Safari's own chrome insets the page viewport inside the screen — on this host a 402x874 pt device reported `innerHeight` 714, with css `y = 0` about 70 pt below the screen top — so a rect-derived offset is wrong by that amount until taps correct it. Confirm before the first case: predict the css for one global point, post it, and require the page to report that css within a pixel.
5. **Keep calibration taps off the component under test.** A tap meant to measure the mapping still delivers input: on this host calibration taps on the carousel band left the track one slide back. Tap text or empty page areas, then re-read the state you will measure before sending the first case gesture.
6. **Drive one gesture** as `mouseMoved` → `leftMouseDown` → N `leftMouseDragged` steps with a real sleep between each → `leftMouseUp`, all at explicit global points, with hold, drag and gap as millisecond parameters. Keep the step count high enough that WebKit sees a drag rather than a jump: measured contact was 185–225 ms for a 120 ms drag over 12 steps.
7. **Calibrate direction before scripting a sweep.** Direction is not stable across runtimes: measured here, a leftward finger advanced a snap carousel on the `iOS 27.0` Simulator and a rightward one reversed it, while the earlier `iOS 18.6` note recorded the opposite. Label a gesture by the observed `currentPage`/`scrollLeft` delta, not by "left" or "right".

Then correlate before believing a result:

- **Posted and received are two different measurements.** Report the controller's start-to-start timestamps and the number of gestures it emitted separately from the page's own `pointerdown`/`touchstart` timestamps and count, and keep both in the record. Measured here: post-to-page latency 19–47 ms for gestures that did reach the page, posted start-to-start 333–444 ms across two bursts, and only 3 of 6 and 2 of 4 posted drags received in those bursts — so the received start-to-start stretched to 1266–2230 ms while the controller never left the window. **Those are counts and timings, not a cause.** When a gesture is posted and the page shows nothing, the observation is a **missing page event**, and it is unlocalized: a touch the platform suppressed during momentum, a focus or coordinate miss, another pointer driver's interference, and product behaviour that swallows the gesture all look the same from the page's DOM alone. Name no cause, and do not read DOM absence as evidence that the product behaved correctly — the case stays unpassed. Resolve it with a witness that does not come from the page's own event stream, or record the trial as inconclusive.
- **Check each gesture's received coordinates** against the calibrated prediction. A gesture whose `clientX`/`clientY` differs from it did not land where you aimed — discard it instead of reading its movement as product behaviour. The physical pointer is shared with whoever else is at the machine, and a cursor that moved mid-gesture shows up exactly this way.
- **A `pointercancel` a few tens of milliseconds after `pointerdown` is the platform's pan takeover**, not a lift and not a failed drag. Read the touch through `touchend` and the resulting scroll.
- **Driver markers bound the gesture; they do not mark the finger.** Posted `down`/`up` timestamps bracket the stream, and the page's `touchstart`/`touchend` are the witnesses. A before/after marker around an API call is a bound on when contact could have happened, not the contact phase itself.
- **Post-release overlap is allowed.** A settle that still shows height or horizontal slide overlap after the release is not by itself a failure; judge the settled frame against the settled-position criteria.
- **A short drag can be a snap-back, not a lost gesture.** On a `scroll-snap-type: mandatory` track, a horizontal drag shorter than half a slide returns to the same slide, so use a full-width drag when asking whether input pans at all. Vertical and horizontal behaviour can also differ: a drag that scrolls the document proves events arrive while a horizontal drag over a carousel appears to do nothing.
- **Reversing during a settle needs the reverse gesture's contact, proven by correlated witnesses.** A rapid-reversal case needs the reverse gesture to begin inside the settle of the previous glide, timed start-to-start, with index, media and geometry recorded either side of it. Contact for that gesture may be established from its native/OS input timing tied to the page state and paint it changed — a DOM `pointerdown`/`touchstart` is **one witness, not an exclusive requirement**, and a `pointercancel` or an absent DOM event does not by itself disprove contact. Posted controller timestamps alone are equally insufficient: they prove a stream was emitted, not that the device received it. A reverse gesture with no witness of any kind is inconclusive — the case stays unpassed, and it is neither a product reversal failure nor proof that the input was lost.

## Screenshots, recordings and paint

Read what the page shows from the **device screenshot**, which is exact:

```sh
xcrun simctl io <simulator-UDID> screenshot /tmp/shot.png
```

A screenshot loop is the paint sampler when the inspector route is unavailable, and it is slow: measured here one exact `simctl io screenshot` costs 0.8–1.6 s, so a 200–500 ms burst yields at most one frame and the largest gap observed was 1.46 s. Report the shot count, the spacing and the maximum gap beside any claim about mid-burst paint, and treat "no blank frame" from a handful of shots as an unsampled window rather than an absence.

`simctl io recordVideo` may also be unavailable while another recorder owns the host: it fails immediately with `NSPOSIXErrorDomain Code: 16 "Host recording is already in progress"` and leaves no `simctl io` process to find. That is a capture gap to record, not a device fault, and the owner is not yours to stop.

Recordings are not exact. `simctl io recordVideo` writes variable-rate H.264, the frame rate differs per file (measured 16–35 fps from the same host), and the frame-index-to-console-clock mapping drifts (measured ~2.4 s of drift over five aligned points), so use recordings for motion and frame order, never for precise timing.

Measure paint without an inspector by cropping the element's band from the screenshot and counting colour coverage:

1. Find the band by scanning rows for the element's fill colours.
2. Classify pixels into the element's known colours versus background/overlay.
3. Treat "background dominates but the overlay chrome (chips, dot indicators) is still painted" as empty content, and "chrome moved with the content" as the page having scrolled the element away — different findings.

Rare paint defects need many samples. A blank that appears in one screenshot out of eighty burst captures is real but intermittent: report the observed rate and the sample limits, and never present zero captures as proof of absence.

Dismiss a freshly updated simulator's Safari first-run sheet ("Safari search now shows personalized suggestions…", with a Continue button) before diagnosing: it covers the page, swallows input, and looks like a blank white page.

## Simulator failure modes

The shared table in `../SKILL.md#failure-modes` covers the proxy and protocol rows. These are the simulator-specific ones.

| Symptom | Cause | Fix |
|---|---|---|
| Simulator preflight exits 7 | The supplied simulator is missing, unavailable, or not booted | Check `xcrun simctl list devices available`; boot only the intended task-owned simulator |
| Simulator `/json` stays empty after the bounded poll | Safari did not expose an inspectable page to the simulator socket | Confirm the simulator is booted, launch Safari, open a page on the task-owned simulator, then rerun |
| Simulator socket exists but `/json` stays empty | `com.apple.webinspectord` is not running on that device right now | Confirm the service has no PID (`simctl spawn <UDID> launchctl list`, filtered for `webinspect`) and its socket has no listener (`lsof <socket>`); capture screenshots/recordings and report inspector unavailability for this run instead of silently switching to an older runtime device |
| Simulator page renders blank white right after `openurl` | The Safari first-run sheet or the home screen is showing | Screenshot the device, dismiss the sheet with Continue, and confirm the app is foreground before sending input |
| A tap on the device canvas yields 0 `pointerdown`/`touchstart` **and** the captured window shows the pane on "Connecting display…" | The Device Hub device pane lost its display attach: the canvas is painted but forwards no input | Capture the window and read the pane before drawing that conclusion. A healthy `simctl` screenshot does not prove the canvas routes input. Wake and unlock the host, then relaunch Device Hub — recovery needs a human at the machine. Without the pane symptom, zero received events stay unlocalized |
| Only some posted drags appear in the journal during a burst | Undetermined from the page alone. Platform suppression on a moving track, a focus or coordinate miss, another pointer driver, and product behaviour all produce it | Report the posted count and cadence beside the received count and cadence, then classify the trial inconclusive until a witness outside the page's event stream discriminates. Neither a delivery failure nor correct product behaviour may be concluded from DOM absence |
| Received `clientX`/`clientY` differs from the calibrated prediction | The shared physical pointer moved mid-gesture, or the window was switched | Discard that gesture and re-verify the calibration with one tap before continuing |
