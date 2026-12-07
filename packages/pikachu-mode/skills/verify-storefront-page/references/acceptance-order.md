# Input classes and Safari-first acceptance order

The driver reference every Shop gesture row reads before it claims a pan. It owns two things:
which evidence class produced a frame, and the order in which browsers may accept a case.

## Evidence classes

| Class | How it is produced | Proves | Never proves |
| --- | --- | --- | --- |
| Native pan | Received OS input on the task-owned Simulator: an XCUITest `XCUICoordinate.press(forDuration:thenDragTo:)` gesture, or a Device Hub canvas drag. The driver's press/release markers, correlated with the page's sampled state, establish the physical gesture and its release; a page event journal alone is a weaker witness and is not required when the driver timeline and the page/paint samples agree | a real finger-equivalent gesture, its frames and the time of its release | that the page under it is the expected build, unless the visible page was read first |
| Synthetic state | Page script stops the track between two slides (task-namespaced `scroll-snap-type: none`, removed after the run) and mirrors the component's own `_isTouching`/`_isDragging` flag; the release may still run a real smooth glide | the component's state machine and paint for that state, on that engine | a pan: nothing was held down, so no held-gesture or input-dependent case passes on it |
| Scripted scroll | `scrollTo({behavior})` or a `scrollLeft` write | snap behaviour of a glide the driver started, settle residual, geometry of the settled frame | any mid-gesture frame. A glide survives a mid-flight stage write, so this class cannot distinguish a deferred resize from an immediate one |
| Injected DOM event | `dispatchEvent`, `element.click()` | nothing a gesture row accepts; the lightbox row already excludes `click()` because it bypasses the `BaseCarousel` tap contract | a tap or a drag |
| Chromium CDP touch | `Input.dispatchTouchEvent` under mobile emulation on real Chromium | a second engine, and the only cheap measurement of animation-over-snap overlap | an iOS pass: the input is synthesized and Chromium's snap and momentum differ |

rAF geometry is not painted-frame proof, and a count of input events is not an advancement: read the
index, the image id and the settled boundary for advancement, and a screenshot for paint. Keep
`actual` for a class that ran and name the class in every verdict line; anything else is
supplementary and says so.

## Delivered input, cancelled input and native pan takeover

The driver and the page are two witnesses, and each answers a different question.

- **The page stream says what the page did with the touch.** A `touchcancel` or `pointercancel`
  means the page's touch stream ended early — the browser or OS took the gesture for scrolling or
  panning, or the touch was cancelled. It does not report when the physical finger lifted, so it
  proves neither a release nor a still-held finger, and it does not by itself prove the drag failed.
- **The driver says when it pressed and when it lifted.** The XCTest coordinate gesture
  (`XCUICoordinate.press(forDuration:thenDragTo:)` and its
  `withVelocity:thenHoldForDuration:` variant, `XCUIAutomation.framework/Headers/XCUICoordinate.h`)
  presses, drags and lifts as one synchronous call, so markers before and after it bracket the
  physical press→release interval. A `touchcancel` before that release marker is a takeover during a
  real hold: the hold happened and the page stopped following it — not "no hold", and not evidence
  that a second gesture is needed.
- **Correlate by timestamp.** Judge the held frames between the driver's press and release markers,
  and the release and the settle from the release marker onward. Movement after it is post-release
  settle.
- **Missing physical proof is inconclusive.** With no driver markers (a hand-driven mouse drag on a
  Device Hub canvas), or no way to tie the page samples to them, the held and release clauses stay
  unverified. A DOM `touchend` alone does not establish the physical release time; a `touchcancel`
  alone establishes neither a lift nor a failed drag.

A gesture count is also evidence: record gestures sent versus items advanced, so a navigation that
needed a second gesture is visible in the record rather than inferred from a final screenshot.

## Native acceptance gate

A native Safari row passes only when all of these hold in the same run:

1. **Visible expected page.** The tab's URL, product, theme, query and rendered slide count match the
   case row, and the served source was resolved for that page, before the first gesture.
2. **Calibrated input.** One harmless received-input probe (a tap that produces an observable page
   change) confirms the pipeline before the case gestures, so a dead input channel cannot read as a
   still page.
3. **Input witness.** Every gesture carries at least one delivered-input witness: the driver's
   press/release markers, correlated with the page's sampled state and paint, or — where the route
   exposes no markers — a non-empty journal of the events the page received. A cancelled page stream
   is a witness with a hole, not a failed witness: read it through the driver timeline (see
   [delivered input](#delivered-input-cancelled-input-and-native-pan-takeover)). A gesture with no
   witness at all is a failure, not evidence.
4. **Selected route.** Name the driver and capture route before the run, and gate only that route:
   - **XCUITest on the task-owned Simulator** (the established native route): the gate is that the
     bundle attached, the gesture call returned, its markers were emitted, and the page/paint
     timeline is tied to them. Record the simulator UDID/runtime, the tab URL marker and the marker
     timestamps. macOS `AXIsProcessTrusted()`, `CGPreflightPostEventAccess()` and Screen Recording
     belong to the other route; their absence does not block this one.
   - **macOS synthetic input and screen capture:** probe and record `AXIsProcessTrusted()`,
     `CGPreflightPostEventAccess()` and a Screen Recording capture attempt at run time, plus the
     resolved responsible app bundle path and its process chain, so the operator knows which app to
     grant. Paseo, a terminal, an editor and a device bridge are different responsible apps.

On the route chosen, a missing witness — no attach, an unreturned gesture call, an uncorrelatable
page timeline, or (macOS synthetic route only) missing access or access granted to a different app —
is **BLOCKED** with those rows recorded. It is never a pass and never a reason to substitute another
class for the row.

## Case matrix and browser order

Keep one matrix per run, in the evidence directory. One line per case, and the browser column of a
case may only advance left to right.

| Column | Value |
| --- | --- |
| `case` | the feature row's stable ID: `initial-html`, `upgrade`, `mixed-height`, `held-gesture`, `slow-sub-midpoint`, `axis-intent`, `nav-sequence`, `fast-loop`, `wrap`, `lightbox`, `variant-reset`, `layout-shift`, `legacy-off` |
| `variant` | the fixture product plus the selected variant/media id, so the same slides are compared |
| `theme` | `theme_preview` value, and the renderer control (`sline=false`) when the theme LES-renders by default |
| `head` | the full served commit SHA, resolved from the page, not the branch name |
| `safari` | `pass`, `fail`, `blocked` or `not-run`, with the evidence class and its path |
| `chromium` | same, on the identical `head` |
| `verdict` | `pass` only when both browsers pass the same case on the same head |

Order of acceptance:

1. Run Safari for a case on the final head. Record its class and path.
2. Accept the **same case**, the same `variant`/`theme`, comparable viewport and gesture intention in
   Chromium, and only after its Safari row reads `pass` on that identical head. A Safari row whose
   class is `Synthetic state`, `Scripted scroll` or `Injected DOM event` is supplementary
   component-state proof: it neither starts nor accepts the Chromium phase.
3. Any later source fix invalidates both rows: rerun Safari first on the new head, then Chromium on
   that same head. A Chromium fix may not be accepted from the previous head's Safari result.
4. A merged or cherry-picked head is a new head. Historical matrices stay as history and never
   become the current run's evidence.

Chromium here is real Chromium with CDP-dispatched touch under mobile emulation. Label it that way;
it is not native iOS Chromium and it does not satisfy a Safari row.

## Captain task-specific exclusions

Default Safari-first coverage stays in force for every request that does not name an exclusion.
A **captain override** may skip named rows for **one named task only**. It never rewrites the
default matrix and never turns a skip into a pass.

When the task brief (or a steering inbox message that records a captain override) names cases or
surfaces to skip:

1. **Record the exclusion** in that task's evidence directory as a durable note: task id, captain
   message time or inbox id, the exact case IDs or surface (`safari` column / `ios-safari-debugging`
   native route), and the quote or paraphrase of the override.
2. **Matrix label.** Put `skipped-by-captain` in the affected `safari` (or native) cell. Do not use
   `pass`, `fail`, or `not-run` for those cells. Keep any receipts already collected for the same
   head; prior `pass`/`fail`/`inconclusive` rows remain history and are not erased or relabeled as
   skips.
3. **Do not widen.** Unnamed cases keep the normal Safari-first order. Other tasks and later runs
   without the same captain override run full Safari coverage again.
4. **Acceptance.** A task with captain-skipped Safari rows may still finish its non-Safari checks
   and write an actionable handoff. Those skipped cells do **not** satisfy a Safari gate and must
   not be cited as Safari proof for LES sync or merge readiness.
5. **Skill ownership.** This rule lives in `verify-storefront-page` (canonical package path under
   Bounce House pikachu-mode). Task-local copies or report prose alone are not enough — the matrix
   label and the task evidence note are required.
