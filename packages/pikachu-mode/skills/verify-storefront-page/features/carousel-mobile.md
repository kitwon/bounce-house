# Media carousel on the product page

One shopper behaviour on two renderers: exactly one engine per page, real media at the first
paint, real input that advances one slide and wraps, stage height from the active slide, and a
lightbox that agrees with the carousel index. The cases and their acceptance are shared; the
driver and the selectors are not.

**Service scope.** Shop renders `sl-pdp-media-carousel` (revamp) or the `js-prod-mobile` Owl
mount (legacy) from `app/views/v2_themes/<theme>/templates/product_detail.liquid`. LES renders
`<media-carousel>` (or the rename target `<pdp-media-carousel>` when that tag lands) from
`themes/src/<theme>/templates/product.slt`, or its legacy carousel where that feature ships. Decide
the owner first — [which service owns this page](../references/service-identity.md);
`theme_preview`, `sline` and `pdp_v2026` are inputs, the served document and DOM decide.

**Case IDs.** `initial-html`, `upgrade`, `mixed-height`, `held-gesture`, `slow-sub-midpoint`,
`axis-intent`, `nav-sequence`, `fast-loop`, `wrap`, `lightbox`, `variant-reset`, `layout-shift`,
`legacy-off` — [case matrix](../references/acceptance-order.md#case-matrix-and-browser-order). One
ID means one behaviour on both services; the service picks the driver. Name the evidence class in
every verdict line ([evidence classes](../references/acceptance-order.md#evidence-classes)).

## Shared case: wrap release completion

Both services run a clone-reset loop — Shop's `base_carousel.js` and LES's `BaseCarousel`
(`themes/src/<theme>/assets/main.js`) both clone the edge slides around a `_realFromTrack` index —
and both animate the stage height. One case therefore covers both, with the same post-release
overlap allowance: the height animation may run while the horizontal snap finishes, and that
overlap is judged by its frames and its settle, never by an ordering rule.

**Trial set.** Received input — a native pan on the Safari row, Chromium CDP touch on the Chromium
row ([case matrix](../references/acceptance-order.md#case-matrix-and-browser-order)) — one head,
one variant/media set, on the tall/short pair:

- last→first: **3 ordinary slow drags** that cross the boundary.
- first→last: **3 ordinary slow drags** in reverse.
- one held variant per direction: hold through the clone reset, then release on the destination.

Three trials, not one, because an intermittent early stop is indistinguishable from a pass on a
single gesture. Record the trial number, direction, input class and evidence path per trial.

**One sample set per trial, judged together.** Sample every frame from input-start through the
reset, the release and rest, past any height motion: selected media id, logical index, painted
image identity, `scrollLeft` (or the track transform), the active slide rect against the track
row, and the host's rendered and computed height, each with its rAF timestamp. Identity, index,
visible image and track position are one judgement: a correct index over a wrong-position track
fails.

**Pass needs all of:**

- painted frames, not geometry: screenshots or video at the reset frame, at rest, and across the
  release glide, with capture timestamps, sampled cadence, the largest frame gap between samples
  and the trial count;
- the release glide's **last moving frame is the destination boundary** — active slide flush on the
  track row, whole-slide track position, residual ≤1px — and no later frame moves the track again;
- destination media id, logical index and painted image agree with each other, with the painted
  dot/count/badge, and with the track position **in the same sample**;
- no frame at or after the reset is blank, paints two images, or paints media other than the
  destination (a partially painted neighbour while the finger still drags is ordinary drag);
- the accepted early reset/momentum normalisation still ends **on the destination**: one clone
  reset per wrap, settled clone normalisation centred, a follow-up gesture that starts inside that
  settle still advances one image.

**Failure signatures.**

- The track stops short of the destination and rests there — a premature horizontal stop. The index,
  dot or badge may already read the destination while the painted track does not.
- At rest the frame shows a different image, index or track offset than the destination — a wrong
  position.
- A direction or a trial is unwitnessed: report it unverified, never passed.

**Not proof.** One settled screenshot, a 0px residual, a DOM/index sample, or clean rAF geometry
alone. A clone's identity or a zero track residual does not prove the painted image: read the media
id, the logical index and the painted image together. A track position the page wrote to set up a
case (the `Synthetic state` setup jump) is not a wrap, and that jump is not a failure. This ordinary
run does not substitute for [fast loop gestures](#user-actions); the burst does not substitute for
this case. Reduced motion: track and height change in one step, and the destination agreement still
holds.

## Shared case: one committed swipe

A navigation that needs a **second** gesture is a defect: one normal committed swipe must reach the
intended adjacent media, and the first swipe after either wrap must work immediately — not swallowed,
not doubled. Recorded as case `nav-sequence`. Run the six steps in order, one committed swipe each,
on one head and one variant/media set:

| # | start | one committed swipe | expected after that single gesture |
| --- | --- | --- | --- |
| 1 | penultimate media | forward | last — the `n`th media, index `n-1`, painted image and dot/badge agree |
| 2 | last media | forward | first — a wrap ([wrap release completion](#shared-case-wrap-release-completion)) |
| 3 | first media | forward (the **first input after a last→first wrap**) | second — one gesture, not swallowed and not a double advance |
| 4 | second media | backward | first |
| 5 | first media | backward | last — the reverse wrap |
| 6 | last media | backward (the **first input after a first→last wrap**) | penultimate |

Record per step: gesture count, start media id and index, end media id and index, painted image, the
track position, the input class and the elapsed time. **Pass** needs one committed gesture per step
and the expected neighbour after it. **Failure:** a step that needs a second gesture for the same
navigation; a swipe that advances two; a first gesture after a wrap that moves nothing; an index that
changes while the painted image does not.

**Legal returns.** A subthreshold drag or a cancelled release may leave the current item in place.
That is not a failed navigation: it must finish flush and aligned (≤1px residual, active slide flush
on the track row), it must not be counted as the committed gesture, and the next committed swipe must
still advance exactly one item. Record both the return and the follow-up.

**Flush window.** Reaching the destination and staying there are different claims. Keep sampling for
at least **1 s of quiet** after the last movement before calling a step settled, and report the frame
count and largest gap inside that window. A track that arrives and then makes one more frame move (a
late loop snap from a few px, a teleport, a flicker) fails the step, and so does a settle that is
still 6–7px short a full second after release. The product worker's 2026-10-21 trials on
`staging_3f0e949` are the worked example of both shapes (8–10px then one frame to flush; 6–7px still
short at 900ms).

### Held release evidence

A held trial is a claim about the physical finger. The page's event stream and the input driver are
two different witnesses; neither replaces the other. This clarifies the `Native pan` class in
[acceptance-order.md](../references/acceptance-order.md#evidence-classes) for every held and release
clause, including the wrap case's held variants.

- **The page stream says what the page did with the touch, not when the finger left.** A
  `touchcancel` (or `pointercancel`) means the page's touch stream ended early: the browser or OS
  took the gesture for scrolling or panning, or the touch was cancelled. It does **not** prove the
  finger lifted, and it does not prove the drag failed. Never read it as a release, and never read
  it as a finger still down.
- **The driver says when it pressed and when it lifted.** The XCTest coordinate gesture —
  `XCUICoordinate.press(forDuration:thenDragTo:)`, and the
  `…withVelocity:thenHoldForDuration:` variant — presses, drags and lifts as one synchronous call
  (`XCUIAutomation.framework/Headers/XCUICoordinate.h`), so markers printed before and after that
  call bracket the physical press→release interval with driver-side timestamps even when the page's
  stream was cancelled.
- **Correlate the two timelines.** The physical timeline is the driver's press/release markers; the
  page/paint timeline is the sampled `scrollLeft`, rects and screenshots taken between and after
  them. A `touchcancel` before the driver's release marker is a takeover *during* a real hold: judge
  the held clause on the frames while the finger was provably down, and judge the release and the
  settle from the driver's release marker onward. Page movement after that marker is post-release
  settle.
- **Missing physical proof is inconclusive.** Without driver markers (a Device Hub canvas drag, a
  hand-driven mouse drag), or when the page timeline cannot be tied to them by timestamp, the held
  and release clauses stay unverified. A DOM `touchend` alone does not establish the physical
  release time, and a `touchcancel` alone establishes neither a lift nor a failed drag.
- **A received `touchend`/`pointerup` is consistent with a lift** but says nothing about what
  happened before it: it neither rescues a cancelled stream nor replaces the driver timeline.

## Shop service — staging Shop page through agent-browser

Current contract, 2026-10-20 (fast-loop gestures added; 2026-10-16 rows retained). Current local-pack source: `4f5ea9e2cb8daf61c402d17a72cc8c60232cbc08`; runtime remains Shop `017b5a4` / LES `856a429`. The local-pack receipt below owns this run; local asset delivery does not prove the merged Rails backend or compatible LES `060a272` is running. Product remained frozen. Scope: ten templates containing `pdp_media_carousel_revamp` under `app/views/v2_themes/*/templates/product_detail.liquid`; chapter/new_theme_1 do not contain that mount. Historical twenty-scenario categories remain in product-detail.md; dated receipts below stay separate from current coverage. This revision adds initial-render, mixed-height and axis-intent acceptance and re-pins Shop source to `d5fbc1abad` (`fm/carousel-continuous-loop`); the served control was measured the same day and serves SSR images with neither `src` nor `width`/`height`, which the pin's template asks for — resolve that as drift before any claim (Provenance). The 2026-10-21 revision replaces the fixed-stage expectation with active-slide height parity, and adds the held-gesture height row, the slow sub-midpoint release row, the ordinary wrap-reposition continuity row the fast-loop row defers to, and the input-class acceptance order in [acceptance-order.md](../references/acceptance-order.md).

### Preconditions and evidence

Use mobile **390x844**, set device emulation before loading; confirm `innerWidth/innerHeight`, not browser window dimensions (Chrome resize can clamp width to 500). A read-only diagnosis on a real iOS device or the native Simulator records the measured Simulator viewport instead, with the matching URL and the served-source provenance for that page; that path needs no upload, resolver, AWS or cluster input, and its viewport is reported as measured rather than forced to 390x844. Emulated 390x844 stays required for staged-browser local-pack and template proof. Candidate `$STOREFRONT_URL`, original baseline `$STOREFRONT_URL`; same `/products/sl48345-%E7%B5%84%E5%90%88%E5%95%86%E5%93%81-%E5%A4%9A%E4%B8%BB%E5%9C%96?sline=false&theme_preview=<theme>` on both. Second fixture: `/products/%E5%A4%9A%E8%A6%8F%E6%A0%BC%E5%AF%B6%E5%AF%B6` with identical queries; prove distinct selected variant/media via UI before claiming reset coverage. Never append `&sline=false` to the path without `?`.

Preflight final canonical URL/title, actual PDP, merchant rollout activation, actual renderer, media readiness, scripts/styles and served source identity. Candidate must mount `sl-pdp-media-carousel`, baseline must initialize `.js-prod-mobile.owl-loaded`; `pdp-legacy-media-carousel` identifies LES and blocks Shop proof. DOM/source version mismatch stays blocked or masking; never inject gates, CSS, media or DOM to manufacture proof. A gesture claim names the input class that produced it ([acceptance-order.md](../references/acceptance-order.md#evidence-classes)); scripted scrolling, injected events and mirrored component state are component-state proof, not a pan. No purchase/key/customer writes. Upload/local assets additionally require Launch/Doctor/delivery prerequisites from SKILL.md.

Fresh baseline observations: task evidence `initial-loop-20261015/baseline-controls.jsonl`, `baseline-extras.jsonl` and `kingsman-baseline.png` under the authorized task data directory. These are baseline observations, **not candidate passes**. Historical 20261015T-style screenshots/measurements remain separate; older claims that doris_bien has no dots, or hidden gallery pseudo proves visible count, are superseded by this fresh measurement. Fresh local-source outcomes below supersede unverified candidate rows; the superseded browser/AWS blockers are retained as dated history below; the latest deployed-source outcome receipt owns fresh coverage.

### Per-theme original controls: one row per theme

All selectors below are **original SSS** selectors, scoped to the main mobile mount. `V` = expected visible paint; `H` = expected hidden/no painted box; `N/A` = no separate source-supported control. Empty/missing observations are unverified, never passes. `D` = `.js-prod-mobile .owl-dot` (also inspect `span`); `P/N` = `.js-prod-mobile .owl-prev/.owl-next`; `C` = `.js-prod-mobile::after`; `T` = `product-variant-gallery .variant-gallery-slider .js-variant-image`; `Z` = `.js-prod-mobile .icon-zoom-wrapper` (icon `svg.icons.icon-zoom-v2`). Images use `.js-prod-mobile .owl-item.active img.prod-mobile-variant-image`.

| Theme | Dots / count / previous-next / thumbnails / lightbox-zoom / other controls | Historical local-source coverage |
| --- | --- | --- |
| bianco | D V (6px span); C H (`content:none`); P/N H (0x0); T H (0x0); Z V (40x40 white chip), image tap lightbox; separate lightbox button N/A | SSS observed; local candidate init/20 swipes/control taps/lightbox + distinct variant reset/14 swipes passed |
| doris_bien | D V (10px span); C H (`none`); P/N H (0x0); T H; Z V (40x40 white chip), image tap lightbox; separate button N/A | SSS observed; local candidate init/20 swipes/control taps/lightbox + distinct variant reset/14 swipes passed |
| dusk | D V (8px span); C H (`none`); P/N H (0x0); T H; Z V (40x40 white chip), image tap lightbox; separate button N/A | SSS observed; local candidate init/20 swipes/control taps/lightbox + distinct variant reset/14 swipes passed |
| ferveur | D V (6px span, vertical group); C H (`none`); P/N H (0x0); T H; Z V (40x40 white chip), image tap lightbox; separate button N/A | SSS observed; local candidate init/20 swipes/control taps/lightbox + distinct variant reset/14 swipes passed |
| kingsman_v2 | D H (0x0); C V (`"1 / 3"`, 53.34x24.56, bottom/right 10px); P/N H (0x0); T H; Z V (40x40 white chip), image tap lightbox; separate button N/A | SSS observed; local candidate painted single count/init/20 swipes/lightbox + distinct variant reset/14 swipes passed |
| philia | D H; C H (`none`, data-slide alone is not paint); P/N V (40x40); T H; Z V (40x40 white chip), image tap lightbox; separate button N/A | SSS observed; local candidate init/20 swipes/control taps/lightbox + distinct variant reset/14 swipes passed |
| sangria | D V (10px span); C H (`none`); P/N H; T H; Z V (40x40 white chip), image tap lightbox; separate button N/A | SSS observed; local candidate init/20 swipes/control taps/lightbox + distinct variant reset/14 swipes passed |
| skya | D V (6px span); C H (`none`); P/N V (32x32 side arrows); T H; Z V (40x40 white chip), image tap lightbox; separate button N/A | SSS observed; local candidate init/20 swipes/control taps/lightbox + distinct variant reset/14 swipes passed |
| ultra_chic | D V (6px span); C H (`none`); P/N H; T H; Z V (40x40 white chip), image tap lightbox; separate button N/A | SSS observed; local candidate init/20 swipes/control taps/lightbox + distinct variant reset/14 swipes passed |
| varm | D H; C H (`none`, data-slide alone is not paint); P/N V (48x48); T H; Z V (40x40 white chip), image tap lightbox; separate button N/A | SSS observed; local candidate init/20 swipes/control taps/lightbox + distinct variant reset/14 swipes passed |

Measure candidate equivalents `.owl-dot`, `.owl-prev/.owl-next`, `.pdp-media-carousel__count`, host `::after`, and `.pdp-media-carousel__zoom.icon-zoom-wrapper` within `sl-pdp-media-carousel`. Count badge must not duplicate Kingsman's host pseudo; philia/varm have no painted count. `product-variant-gallery` is hidden on mobile; its generated pseudo content is not visible proof. Zoom chip has `pointer-events:none` in themes: visual presence and independently clickable affordance are different claims; use active image tap for lightbox. Never force-click an icon through an image.

For each state capture viewport screenshot plus selector, computed display/visibility/opacity, ancestor hiding, rect and viewport intersection, clipping ancestors, transforms, stacking and `elementFromPoint` occlusion. Include pseudo content/dimensions/background, actual dot spans/icons, duplicate/cloned hidden controls, typography/line-height/color/border/radius/padding/margins. A positive rect alone is not visibility; an empty DOM query cannot pass a hidden expectation without source applicability and baseline comparison. Screenshots must corroborate painted state; required uninspected rows remain unverified.

### Initial render, mixed heights and axis intent

These rows own the requested acceptance: a revamp-on page paints real media immediately, and a mixed-height page resizes the stage to the active slide's height without ever resizing it under the user's finger, clipping the outgoing image, or shifting the painted image inside its own frame. A page with one slide, or with slides that all share one ratio, cannot answer the mixed-height row.

**Fixture.** At 390px wide, the tallest and shortest slide must differ by at least 100px painted height. Find it by loading candidate products and recording `naturalWidth/naturalHeight` for every real slide; a multi-image page whose slides share one ratio is not the case, and a `.js-prod-mobile` Owl page is not the revamp component at all. No such fixture found is blocked, never passed.

**Case fixture — exact Ultra Chic target.** `https://vpos37.ss96.shoplinestg.com/products/%E8%A6%8F%E6%A0%BC%E5%B0%8F%E5%9C%96-%E6%AC%BE%E5%BC%8F%E5%9C%96%E7%89%87%E5%95%A6?theme_preview=ultra_chic&pdp_v2026=false` — opened verbatim, with no query parameter added or removed. Its genuine-SSS oracle is the same product, theme and query on `*.sss.shoplinestg.com` plus `sline=false`: `https://vpos37.sss.shoplinestg.com/products/%E8%A6%8F%E6%A0%BC%E5%B0%8F%E5%9C%96-%E6%AC%BE%E5%BC%8F%E5%9C%96%E7%89%87%E5%95%A6?theme_preview=ultra_chic&sline=false&pdp_v2026=false`. The `ss96` host is the Shop deployment under test and is never an SSS oracle. `sline=false` on the Shop target is a separate renderer control: only the `THEME_KEYS_SLINE_REVAMPED` allowlist (`kingsman_v2`, `varm`, `philia`) can be handed to LES, so `sline=true` is inert on `ultra_chic` and `sline=false` there is not evidence of ownership — read the owner from the served document ([service identity](../references/service-identity.md)), never from the query.

**Provenance.** Record the served source, not the pin: the HTML's asset hashes, the rendered `sl-pdp-media-carousel` slide count and image attributes, and the browser's upgrades. A served template that differs from the pin is drift to report; it is not this run's candidate. An unshipped template edit is proven with the render check in [the skill](../SKILL.md#shop-template-edits-staging-does-not-serve), never with the served page.

#### Initial HTML before any script

`curl` the product URL and read the response body. This is HTTP markup evidence: actual, and never paint.

Pass needs all of: exactly one engine mounted; each slide carries `data-media-id` and an `<img>` with a resolvable `src` or a `srcset`+`sizes` pair; each image declares intrinsic geometry (`width`+`height` attributes, or a stage rule that reserves the box before load); zero skeleton, placeholder or shimmer nodes inside the mount; no `.js-prod-mobile` alongside it.

Control measurement 2026-10-20: 3 slides, `srcset`+`sizes` only, no `width`/`height`, no skeleton node, no legacy div. A page that relies on the server box alone fails the intrinsic-geometry clause, because a lazy `srcset`-only image reserves nothing until it decodes.

Feature off or missing takes the same fetch: the response must show the legacy `<div class="prod-mobile js-prod-mobile"></div>` and no element. That is the regression proof the new render did not displace Owl on merchants without the key.

#### Upgrade continuity

Upgrade is `customElements.define` running and `activate()` replacing the SSR slides. Install the sampler from [browser.md CDP measurement](../references/browser.md#measurement-session-over-cdp) before any page script, then reload with scripts on. Sample every frame: host rect, slide count, per-slide `data-media-id`, active image rect and `naturalWidth/naturalHeight`, `scrollLeft`, `scrollY`.

Pass needs all of: a non-zero painted stage in the first frame that contains the mount; the real media-id sequence identical before and after upgrade; no frame with a painted stage and no decoded image; clones appearing once, at upgrade; host height and active-slide offset changing by at most 1px across the upgrade. rAF geometry is not painted-frame proof: when the claim is what a user sees, pair it with a screenshot at the upgrade boundary.

#### Mixed-height measurement

Collect per settled slide: host rect, active slide rect relative to the host, image rect relative to its slide, `scrollLeft`, index, media id. Run one full forward and one full reverse cycle to at least three wraps.

Pass needs all of: after settle the host height equals the active slide's painted height within 1px on every slide of the cycle, with the active image filling that box; the active slide flush on the track row on both axes; each image carrying the same alignment rule inside its slide, so no image sits offset on one slide and flush on another; one height change per slide change, starting only once the pointer/touch is up ([held gesture](#stage-height-under-a-held-gesture)).

**Failure:** a fixed or tallest-slide stage that stays put while the active slide paints shorter or taller; a neighbour's height reaching the host; the image's offset inside its frame changes between slides; the image's Y offset inside the frame changes while the document itself did not scroll; a blank or duplicated image appears at a slide boundary; a late height jump when the loop resets after the slide has already settled — the stage must not resize again once the destination is settled.

#### Stage height under a held gesture

Send received native input on the tall/short pair and sample every frame while the pointer is down: `scrollLeft`, the host's `style.height` and `getBoundingClientRect().height`, and the painted height and rect of every slide intersecting the track row. Stop half a slide past the tall/short boundary with the pointer still down — no release. Then release and keep sampling through the end of the height animation and the position settle. Read the input class first ([acceptance-order.md](../references/acceptance-order.md#evidence-classes)): a scripted `scrollLeft`/`scrollTo`, a dispatched DOM event or a mirrored `_isTouching`/`_isDragging` flag reproduces component state and cannot produce this case. The hold itself comes from the driver, and its press/release markers are what say the finger was down: a `touchcancel` mid-drag is a takeover during the hold, not a lost hold ([held release evidence](#held-release-evidence)).

Pass needs all of. While the pointer is down: the host keeps the height it had before the gesture, no intersecting image is clipped by the track's `overflow: hidden` (painted image height ≤ host height, or the image fully inside it), and the received-input journal is non-empty for the gesture. After release: the host reaches the new active slide's height within 1px of the settled parity rule above, the height animation starts and runs with the chosen measured timing in the timing paragraph below, no frame paints a clipped active image, the horizontal snap still settles on a whole-slide boundary with residual ≤ 1px inside the [1s quiet window](#shared-case-one-committed-swipe), the height animation's last frame and the settle agree, a second slide change started before the first animation's `transitionend` leaves no stale transition and no stuck height, and index/image/dot agree. Reduced motion: the height change is one step with no transition.

The height animation may overlap the tail of the horizontal snap. Judge that overlap by its measured frames and its settle result, never by an ordering rule: the pointer-up deferral is what protects the reported defect, and an overlap that costs no frame and no boundary is the preferred UX. **Failure:** the host height changes before the pointer is up; an intersecting image is clipped by dozens to hundreds of px while the gesture holds; the animation starts before the pointer is up; the settled host misses the parity rule; the overlap costs a clipped frame or a wrong boundary; a reduced-motion run animates.

Measured timing, iOS 27 Simulator WebKit on the exact target with the `Synthetic state` class (real engine, no finger), 5 slow releases per timing (`shop-carousel-paseo` `report.md` §4): concurrent start after release 21-27 ms, animation 159-187 ms, 11-13 frames, max frame gap 17-22 ms, settled residual 0.0; settle-only start 107-134 ms, animation 164-202 ms, 11-13 frames, max frame gap 17-36 ms, settled residual 0.0. The chosen timing is the concurrent one; a candidate that runs materially slower than the chosen row's frame cadence or misses its boundary fails here.

The existing rows still hold on this fixture: index, dot or count and the painted image agree; one zoom control sits outside the list; a real tap opens the lightbox at the active index; a wrap still advances once under the ordinary gesture.

#### Wrap reposition continuity

This is the ordinary run the [Fast loop gestures](#user-actions) row defers its per-wrap assertions to; it never substitutes for that burst, and the [shared wrap release completion case](#shared-case-wrap-release-completion) owns the trial set, the direction coverage and the identity/index/image/track-position judgement. Each trial is one real slow drag across the wrap — last→first and first→last — on the tall/short pair, recorded as case `wrap` in the [case matrix](../references/acceptance-order.md#case-matrix-and-browser-order). Install the [frame sampler](../references/browser.md#measurement-session-over-cdp) before the gesture and sample from input-start through the wrap, the release and past the end of any height motion: `scrollLeft`, the host's `style.height`, its rendered and computed height, and the media id, rect and painted height of every slide intersecting the track row, each with its rAF timestamp. Geometry and CSS are supplementary: the painted claim needs screenshots or video at the reset frame and after, the capture's timestamps, the sampled cadence, the largest frame gap between samples and the trial count.

A partially painted neighbour while the finger is still dragging across the boundary is ordinary drag, not a defect. Pass needs all of. While the gesture is held the [held gesture](#stage-height-under-a-held-gesture) rule is unchanged: a reset that lands during a held touch is judged by that row — the host keeps its pre-gesture height and no intersecting image is clipped — so its completion is judged after release, never by the held frames. After release the host reaches the destination slide's parity height within 1px and holds it while that slide settles, with no ongoing unintended resize: no further height change, and no re-armed resize, once the destination is settled. The height animation may still be running while the track finishes snapping: judge that overlap by the frames it paints and by the parity and paint continuity at settle, never by requiring the height to finish first. No frame between the reset and the settle is blank, shows two different images, or shows the wrong media. The existing wrap behaviour is unchanged: one clone reset per wrap, the settled clone normalisation still ends centred, and a follow-up gesture that starts inside that settle still advances one image. The settled slot still meets the [mixed-height parity rule](#mixed-height-measurement).

**Failure:** a frame around the reset is blank, composited from two images, or shows the wrong media; the host misses the destination parity at settle, keeps resizing a settled slot, or re-arms a resize for one; the reset repeats within a wrap, the follow-up gesture no longer advances one image, or a direction is unwitnessed.

A settled index, a whole-slide boundary with 0 px residual, or one clean screenshot does not pass this row: none of them says anything about the frames between them. Sampled frames that happen to be clean are not "no flash" — report which frames were captured, the cadence, the largest gap and the trial count, and claim only continuity within them.

#### Axis intent

Record `scrollLeft`, `scrollY`, the active slide rect relative to the host, and the active image rect relative to its slide, immediately before and after each gesture.

| Gesture on the active image | Legitimate result | Failure |
| --- | --- | --- |
| Horizontal-dominant drag | `scrollLeft` moves, the slide advances or reverses, `scrollY` unchanged within 2px, image offset inside its slide unchanged | both axes move the carousel, or the image pans inside its frame |
| Vertical-dominant drag | the document scrolls, `scrollLeft` unchanged, image offset inside its frame unchanged | the carousel advances, or the image moves vertically inside the frame |
| Diagonal drag | one axis wins, exactly as above | the carousel takes horizontal motion and the image takes vertical motion at once |
| Vertical drag at a wrap boundary | the document still scrolls while the track sits at first or last | the boundary swallows the document scroll, or the carousel moves instead |

Control calibration 2026-10-20 (Chrome mobile emulation 390x844, synthetic CDP touch, all-square slides): a horizontal-dominant drag (`dx -260 dy -30`) crossed two slides and left `scrollY` at 150; a vertical-dominant drag (`dx -30 dy -200`) scrolled the document 0 to 185 with `scrollLeft` unchanged at 390; the active slide stayed flush at offset 0/0 throughout. One synthetic drag can cross more than one slide, so read the actual motion — one gesture is not one slide. Chromium emulation is not iOS: these numbers calibrate the procedure, and the iOS answer still needs the native row below.

#### Layout-shift evidence

Chromium: install the `layout-shift` observer from [browser.md CDP measurement](../references/browser.md#measurement-session-over-cdp) at document start with `buffered: true`, ignore `hadRecentInput` entries, and report the sum with each entry's `sources` node names, on a cold load and on a reload. Report the number.

iOS Safari exposes no `layout-shift` entries. Measure instead the per-frame delta of the host and active-image rect from the first frame that contains the mount, and report the max delta.

Limits that belong in the verdict: a zero sum does not prove there was no blank stage or mid-drag image pan; a missing skeleton element is not a layout-shift measurement; absence of a skeleton alone never passes this row; a correct settled frame does not disprove a shift earlier in the load. Name the platform with the number.

#### On-demand loading, priority and bytes

A lazy or on-demand media change is measured, not screenshotted: record the number, the fixture and
the configuration with every claim, and keep [initial server
HTML](#initial-html-before-any-script), the post-upgrade DOM and the traced request priority as the
three separate claims the [shared contract](README.md#shared-execution-contract) names. This refines
`initial-html` for that change: a slide beyond the preload window carries `data-media-id` and
reserved geometry but no `src`/`srcset` at load, and that is the expected state, not a missing
image. The placeholder is the slide's `data-state` tint, not a placeholder node, so that row's
skeleton clause still applies to nodes.

| Check | Measure | Pass |
| --- | --- | --- |
| Slides holding a source at load | `<img>` with `src`/`srcset` under the mount, in the response body and after upgrade settles; also count the image requests scripts start | the hero plus its bounded neighbours only, and zero script-initiated image requests; a burst rebuilding every slide is the defect |
| Requests and bytes | cold load with cache disabled: count and sum transferred bytes for the mount's image URLs | report both per fixture; a request count on its own does not show the saving |
| Adjacent preload | slide indices holding a source after one slide change | the next page starts early; a slide two or more pages away must not hold a source |
| Hero priority | traced request priority for the image set, not the attribute | exactly one `High`, and it is the painted hero; attributes alone are not this claim |
| Responsive candidate | `currentSrc` at DPR 1 and DPR 3 at 390px wide | the resolved candidate matches the slot width and density; a candidate set that lives in a pack this run did not load stays unverified |
| Duplicate rendering | render or `updateItems` rebuilds per cold load, not only DOM mutation counts | one render per cold load; a second full rebuild of unchanged slides is the defect |
| Placeholder | the slide's `data-state` before decode, on a slow profile, and after a failed load | a box that does not move, one retry, then `error` with no loop |

These rows are Chromium-emulated Shop measurements. They do not answer native iOS priority
behaviour, and a variant-driven rebuild needs its own distinct-media fixture, so both stay separate
unverified rows. A tap that page chrome intercepts (`elementFromPoint` at the image returns the
consent banner) is a blocked lightbox fixture, not a wiring failure and not a pass.

### User actions

Run each applicable action serially on baseline and candidate with same image count, theme, scroll position and mobile viewport. Record image identity (media id/URL, not clone index), visible image, active dot/count and component index separately before/after. Wait for image decoding/fonts and transition/scroll settle: sampled active image/scrollLeft/index stable across several frames, no pending smooth motion; timeout is failed/blocked, not a pass.

A settled sample is **positioned**, not only stable. Also require the active slide rect to sit on the track viewport row: same `top` as the neighbouring settled state, `width` within 1px of the viewport width, `scrollLeft`/`translate3d` on a whole-slide boundary with no fractional residual, and the painted image matching the reported index. A half-slid, overlapping, or wrong-image frame is a failed position assertion, never a settle.

Position is judged after settle **and during the burst**. During an uninterrupted fast burst, wrong positioning is a visible symptom of its own. Normal finger-following offset and elastic/settle motion are expected and are not the defect. What fails is unexplained visible motion: a slide that jumps, swaps, blanks or snaps back beyond the gesture's own movement; two different images painted in one frame; a blank gap where the image should be; a stale clone left painted; or repair/reflow flicker while the burst keeps going. A correct final settled frame does not disprove that symptom — record burst samples and the settled frame. A mid-drag offset is expected motion, not a defect: never fail a frame captured while a real drag or animation is still running without comparing it to the gesture. The fast-loop case keeps its cadence: it records per-wrap evidence without pausing, and asserts position once the uninterrupted burst settles. Per-wrap settled assertions belong to a separate checkpoint or slow run with the same gestures. A settled wrong-position frame in either run is the defect. Fast-loop receipt (2026-10-20): rapid looping swipes leave the slide at a wrong position, so this row is the one the fast-loop case must fail on before the fix and pass after it.

| Action | User steps and precondition | Expected visible result and coverage |
| --- | --- | --- |
| Fresh initialization | New navigation/reload, no drag/click; wait ready/settled. Read original non-clone image order from SSS and fixture media; screenshot whole viewport. Repeat warm/cold load. | First media appears, index 0, first dot active or `1 / n` where visible. No initial second-image flash/settled second image. The initial-HTML and upgrade-continuity criteria above are part of this row. Use the dated outcome table below; recipes alone are not passes. |
| Forward drag/swipe | >=2 loaded images. Hit-test unobstructed active image point inside viewport; real pointer/touch down near right, move horizontally left in several steps, release; wait settle. Do not dispatch JS events or set scroll/index. | Next real image in original order; active dot/count agrees; **one committed swipe advances exactly one item**, including penultimate→last and the last→first wrap ([one committed swipe](#shared-case-one-committed-swipe)). Repeat at least **three full cycles**, including last-to-first on every cycle. Use the dated outcome table below; recipes alone are not passes. |
| Backward drag/swipe | Same, drag from left toward right; wait settle after each release. | Previous image; first-to-last wraps, image/dot/count/index agree through three full cycles; one committed swipe advances exactly one item, including first→last and last→penultimate. Use the dated outcome table below; recipes alone are not passes. |
| Fast loop gestures | >=2 loaded images. Start a real drag **every 200-500 ms**, timed input-start to input-start with `performance.now()` (not release-to-release), and stay in that window past **three full cycles** in the direction under test, so at least two last-to-first wraps happen under load. Do not pause for settle between wraps: record per-wrap evidence (image id, index, rect, `scrollLeft`, intervals) without interrupting the cadence. After the uninterrupted burst ends, wait for settle and finish with one ordinary gesture. | After the burst settles: the visible slide is at the right position, not merely a right index — active slide rect aligned to the track row, no half-slid offset or stale clone painted, image/dot/count/index/variant all agree, and the next normal gesture still advances one image. The burst itself must also be clean: an unexplained jump, image discontinuity (two images in one frame), blank gap, stale clone, or repair-driven flicker recorded between wraps is a **failure**, and a correct final settled frame does not disprove it. A settled wrong-position, duplicated, or unresolved-transition frame is also a **failure**; capture the screenshot plus rect/scrollLeft/index sample and the measured inter-gesture intervals. Per-wrap settled and per-wrap reposition-frame assertions belong to a separate checkpoint or slow run with the same gestures — [Wrap reposition continuity](#wrap-reposition-continuity) — never to a pause inside the continuous burst, and that ordinary run does not substitute for this burst. Do not assume one gesture equals one slide if distance crosses pages; compare actual motion/order. Use the dated outcome table below; recipes alone are not passes. |
| Slow drag, sub-midpoint release | >=2 loaded images with the tall/short pair present. Real pointer/touch down on the active image, ≥ 600 ms of horizontal move in ≥ 20 steps, release **before** the half-slide point, then wait settle. Run each direction on an interior boundary and on both wraps. | The active index is unchanged and the image/dot/count agree with it; `scrollLeft` settles on a whole-slide multiple of the track width with residual ≤ 1px; the active slide rect is flush on the track row; the host height matches the active slide's painted height. A release that does land past the midpoint owes the same assertions against the advanced index. A scripted scroll cannot stand in for the drag. Use the dated outcome table below; recipes alone are not passes. |
| Diagonal/vertical intent | From unobstructed image, horizontal drag with small vertical component; separately start clearly vertical drag and ordinary page scroll. | No unintended internal vertical image offset. Normal document vertical scroll remains possible; no page-wide touch blocking. Measure the four values in the axis-intent table above; a drag that moves both axes at once is a failure. Use the dated outcome table below; recipes alone are not passes. |
| Previous/next | Only P/N V themes (skya/philia/varm), >1 image. Tap visible next/previous button via fresh ref/hit-tested point; wait settle; repeat at both boundaries. | Correct adjacent image, wrap, dot/count/index agree; no duplicate or covered button. Use the dated outcome table below; recipes alone are not passes. |
| Dots | Only D V themes. Tap non-active dot via actual visible span/ref; wait settle, then first/last dot. | Requested image in original order, single active dot; a later real swipe still advances. H themes retain no visible dots. Use the dated outcome table below; recipes alone are not passes. |
| Count | Kingsman C V: observe initially, after swipe/navigation, wrap and variant reset. Other themes inspect for unwanted badge/pseudo. | Exactly one count when expected; `visible index + 1 / n`; zero painted counts for philia/varm. Reading `data-slide` alone does not pass. Use the dated outcome table below; recipes alone are not passes. |
| Thumbnail selection | Mobile T H: verify no visible/clickable thumbnail instead of attempting hidden refs. At supported desktop breakpoint test visible `.js-variant-image` with normal click. | Mobile hidden; desktop selection retains original gallery behavior, no mobile engine takeover. Use the dated outcome table below; recipes alone are not passes. |
| Image tap / zoom / lightbox | Lightbox gate present. Hit-test visible image excluding arrows/dots; real tap (pointer down/up), never `element.click()` (bypasses BaseCarousel isTap contract). Test after initial load, nonzero image and wrap. | PhotoSwipe `.pswp--open` opens at visible media/index. Closed/open controls use `.pswp__button--close`, `.pswp__button--arrow--next`, `.pswp__button--arrow--prev`, `.pswp__counter`; real next/prev/swipe, close with visible button/Escape. Image order/count agree; returns to correct gallery. Hidden icon is not a failed image tap. Use the dated outcome table below; recipes alone are not passes. |
| Variant media | Usable distinct-media fixture, choose different enabled variant label through UI; record selected label and actual original media ids before/after. Return gallery into viewport with page scroll. | Distinct media swaps/reorders once; first new image/index/dot/count reset together, swipes and lightbox still work. If media ids unchanged, reset remains unverified; no presumed variant defect. Use the dated outcome table below; recipes alone are not passes. |
| 1/2/multiple image states | Discover actual fixtures, never remove DOM/images. Repeat init, applicable drag/nav/dots/lightbox. | One image has no loop/duplicate controls; two and multiple images wrap in both directions. Missing fixture remains blocked. Use the dated outcome table below; recipes alone are not passes. |

### Source and coverage boundary

Entry points: ten template gates; the SSR `<img>` comes from the `image_tag` filter with `widths:` set, which emits `srcset`+`sizes` and no `src` (`lib/layout/image_tag_filter.rb`); element styles are theme-owned (`app/assets/stylesheets/v2_themes/<theme>/theme.scss`; the ultra_chic manifest uses ultra_chic-legacy), and the stylesheet ERB partial plus the css-only entry are empty files at the pin; the list defaults to computed `touch-action: auto` and `overscroll-behavior: auto`, which is why a diagonal gesture can reach both axes;  `shop/modules/controllers.products.show.js` galleryImage/getPdpMediaItems/observeVariationChange/handleGalleryImage; `shop/utils/pdp-carousel-slot.js`; `shop/modules/directives.product.variant-gallery.js`; `customElements/pdp_media_carousel/index.js` and `base_carousel.js`; theme-owned `app/assets/stylesheets/v2_themes/<theme>/theme.scss` (ultra_chic manifest also uses ultra_chic-legacy). Actual current Shop activation selects count-mode for varm/philia/kingsman but `showBadge:false`; navigation for varm/philia/skya. Browser `customElements.define` remains required; server template uses literal HTML, no new Liquid tag registration. Images only; unsupported video is N/A, not a test invention.

Retain product-detail.md's twenty scenario categories: on/off/missing gate and one engine, SSR/first paint/size/CSS delivery, ten themes/breakpoints/desktop preservation, supported images, navigation/drag/counter/loop, thumbnails/lightbox/zoom, distinct variant rebuild/reset, analytics, repeated init/disconnect and accessibility. Historical CSS-only pack/runtime-STYLES and `.js-prod-mobile` new-tag ownership claims there are superseded: current enabled mount is selected by tag, styles are theme-owned, legacy `.js-prod-mobile` remains. Old live outcomes do not establish any fresh initial/loop case. Off/missing live prerequisites are blocked without authorized fixtures; do not change keys. Source/unit checks complement live tests and cannot replace them.

Dated deployment receipts, private artifact paths, cluster details and rollout queues from the source file are omitted. They are not coverage. A pass needs a new actual run.

Outside this recipe's coverage, not falsely covered by it: a physical iPhone run, and the LES-rendered default path for `kingsman_v2`/`philia`/`varm`. `sline=false` on those three serves the Shop element under review and never the LES `pdp-legacy-media-carousel`.

## LES service — local LES process through the Playwright fixture

At LES `dev` (`fdde990c8`) this feature is **reverted**: commit `9286cd05` (`revert: SL-52350
還原 PR #659 舊版 PDP 媒體輪播擴充`) reached `dev` through merge `3a846e5c7`
(`revert/SL-52350-les-revert-dev`); `pdp_media_carousel_revamp` and `legacy-media-carousel` have
zero hits under `themes/`, and the legacy PDPs render only the empty `.js-prod-mobile` mount
(`themes/src/kingsman_v2/templates/product_detail.slt:51`,
`themes/src/philia/templates/product_detail.slt:55`,
`themes/src/varm/templates/product_detail.slt:57`). The rows below document the contract from PR
659 head `0bae4dd33e` (`pdp-legacy-media-carousel`, `legacy-media-carousel.js`, thumbnail strip).
No current branch restores it: the reland `feat/SL-52350-les-carousel-legacy-extension`
(`5381daa24`) mounts a different element, `<pdp-media-carousel>`, ported from Shop's mobile
gallery, with count and navigation controls, no thumbnail strip, and no `pdp-legacy-media-carousel`
marker. These rows stay blocked until a build that matches them is served.

Shoppers browse PDP media on the mobile carousel and open a zoomable lightbox. Two engines exist
at the renderer boundary, and exactly one must be active on a page.

### Sub-features

- `carousel-feature-gate` (reverted at LES `dev`, see above): `pdp_media_carousel_revamp` selected
  the LES carousel on the legacy LES PDP; off or missing kept the empty Owl mount.
- `carousel-ssr-first-paint`: the enabled legacy PDP ships SSR slides, thumbnails, badge and its
  carousel CSS/JS instead of waiting for the shop Angular gallery.
- `carousel-navigation`: swipe/drag, thumbnail selection, loop clones and the `n / total` badge
  agree on the active slide.
- `carousel-variant-media`: a real variation change replaces the slides from the Angular gallery
  and resets to the first slide.
- `carousel-lightbox`: tapping a slide opens PhotoSwipe at that index and the lightbox index
  follows back into the carousel.
- `carousel-analytics`: `ProductImageView` fires with `view_section` `main_info` on slide change
  and `image_lightbox` from the lightbox.
- `carousel-breakpoints`: the mobile carousel shows only at ≤480px and the desktop variant gallery
  keeps its own behaviour; the v2026 PDP keeps its LES media carousel (`media-carousel` or the
  rename target `pdp-media-carousel`).
- `carousel-lifecycle`: detach/reconnect leaves a usable carousel and no duplicate listeners.
- `carousel-revamp-mainjs`: shared `BaseCarousel` behaviour in `themes/src/<theme>/assets/main.js`
  still holds on the v2026 route after a main.js edit that also touches the legacy element
  (see [LES main.js BaseCarousel path map](#les-mainjs-basecarousel-path-map-pr659)).

### How to get to it (user POV)

- Open a product page on the staging storefront; the desktop gallery is the default view.
- Below 481px the theme swaps the desktop variant gallery for the mobile carousel.
- `pdp_v2026=true` selects the revamped `product` template; `pdp_v2026=false` selects the legacy
  `product_detail` template that this feature changes
  (`app/helpers/sline_helper.rb:53-66`, `public/themes/v1/default/views/products.show.html.erb:132-140`).
- A legacy LES PDP needs the shop rollout key `layout_engine_service_<theme>_pdp` to render through
  LES at all; otherwise the shop Liquid body is used and the local bridge is absent.

### LES main.js BaseCarousel path map (PR659)

Pinned source for this map: LES PR
https://bitbucket.org/starlinglabs/layout-engine-service/pull-requests/659 head
`0bae4dd33e1d084e7eeaf43139dee095f087757f` vs `origin/dev`
`aab0d2fc2b48e59f874ea41a2db8815f26c6c07b`. Owner gap report:
`/Users/kit./.firstmate/data/les-carousel-legacy-extension/ss98-followup/main-js-coverage.md`.

`MediaCarousel extends BaseCarousel` (`themes/src/<theme>/assets/media-carousel.js`). The v2026
template loads `main.js` + `media-carousel.js`; the legacy extension loads those plus
`legacy-media-carousel.js`. **One BaseCarousel edit lands on both routes.** Nine theme `main.js`
copies share one BaseCarousel hunk (byte-identical); kingsman_v2/philia/varm alone add the
MediaLightbox edge-class block. Executing one theme's BaseCarousel proves the logic for all nine;
copy drift is a build concern, not a second behaviour.

| # | Changed path in `main.js` `BaseCarousel` / `MediaLightbox` | Affects `pdp_v2026=true`? | Verifier case ID | What counts as proof | What does **not** count |
| --- | --- | --- | --- | --- | --- |
| 1 | `MediaLightbox` toggles `media-lightbox--at-start` / `--at-end` (kingsman_v2, philia, varm only) | yes | `lightbox` | open lightbox on first and last media; class flips and the disabled arrow matches | CSS presence alone; DOM CE count |
| 2 | `_isTouching` on `touchstart`; clear on `touchend`/`touchcancel` | yes | `held-gesture`, `wrap` | received touch (Native pan or Chromium CDP touch); no mid-touch badge/page commit from a wrap reset | Injected DOM event; mirroring `_isTouching` |
| 3 | `release` on `mouseup`/`pointerup`/`pointercancel`/`mouseleave` → `_syncPageToScroll()` | yes | `nav-sequence` | one committed swipe advances one item; badge/index/painted image agree after release without a scroll event | jsdom unit alone; settled screenshot without a gesture journal |
| 4 | Loop IntersectionObserver calls `_fixLoopBoundary()` (gated) | yes | `wrap` | wrap only when `_atLoopBoundary` is true | observer fire without edge proximity |
| 5 | `_onMouseDown` sets `scrollBehavior = 'auto'` for the drag | yes (desktop / mouse path) | `nav-sequence` | drag writes `scrollLeft` while smooth would otherwise drop it | touch-only mobile row |
| 6 | `_onScrollEnd` debounce returns early while `_isTouching` | yes | `held-gesture` | no page/badge commit while the finger is still down; commit after release | Scripted scroll; Synthetic state |
| 7 | `_syncPageToScroll()`; loop fix gated on `!_isTouching` | yes | `nav-sequence`, `wrap` | same as 3 + 6 | unit suite alone |
| 8 | `_atLoopBoundary()` — 8px outer-clone window | yes | `wrap` | reset inside the last 8px; leave alone when still ~40px short | DOM presence of clones |
| 9 | Immediate `_instantGoTo` writes `overflow:hidden` + `scrollBehavior:auto`, restores priors | yes | `wrap` | one clone reset per wrap; no stray `scrollLeft` walk after the jump | HTML string from `/render` |

**Evidence classes stay separate.** Source/unit (Vitest jsdom on ultra_chic `media-carousel.spec.ts`)
and render-path HTML from `/render` are labelled that way and never whole-page acceptance. Actual
shopper behaviour needs a mounted page, [URL preflight](../references/service-identity.md#url-preflight-reject-never-pass),
mobile viewport (390x844 or measured native), and a named input class from
[acceptance-order.md](../references/acceptance-order.md#evidence-classes). A green
`media-gallery media-carousel` count is not proof that paths 2–9 ran.

**Rename window.** When LES renames the CE to `pdp-media-carousel`, keep the track/list/badge
contracts and dual-accept the tag name per [service identity](../references/service-identity.md);
do not treat the old name's absence as a fail when the new name is the only mount.

**iOS.** Historical Safari / native iOS rows that a captain exclusion marks `skipped-by-captain`
stay skipped; never claim iOS coverage from Chromium CDP touch or from this maintenance pass.

### Driving it with Playwright

Preconditions: owned LES passes Doctor; a seeded product on the target store; a viewport below
481px for the mobile carousel. Run with the repo config so the spec directory is the repo one, and
name the spec so unrelated suites do not run:

```bash
TARGET_SERVICE='' VERIFY_URL="$STOREFRONT_URL" LES_REPO_ROOT="$LES_REPO_ROOT" \
  les/scripts/run.sh --config themes/e2e/playwright.config.ts --reporter=list \
  specs/product/pdp-legacy-media-carousel.spec.ts
```

`specs/product/pdp-legacy-media-carousel.spec.ts` exists only in the reverted PR 659 head
`0bae4dd33e`; the reland branch carries `pdp-media-carousel.spec.ts` for the different element, so
this row stays blocked until a build serves the retained contract.

URL preflight first on every case: reject redirect-to-root, empty body, wrong product path, or
wrong renderer/template per
[service-identity URL preflight](../references/service-identity.md#url-preflight-reject-never-pass).
ss98 is a candidate host only after LES route/source provenance is recorded; genuine SSS same
path/theme is the immutable baseline.

- **Legacy off path.** Discover a real product URL from `/products`, then
  `goToSlineLocal({ url: <product>?pdp_v2026=false, theme })`. Require the legacy page
  (`.js-product-gallery`, no `.product-page__container[use_pdp_v2026]`) and the untouched mount:
  `.js-prod-mobile` is a `DIV` with empty innerHTML and no `pdp-legacy-media-carousel`.
- **Owl still owns the slot when the feature is off.** At 390x844 require
  `.js-prod-mobile.owl-carousel` and a visible `.prod-mobile-variant-image`. This is the regression
  proof that the legacy engine was not displaced. Feature-off pages still load theme `main.js`;
  they must not mount the LES carousel or request its assets.
- **Enabled legacy carousel.** With the key present **and** the element mounted in a real browser
  (not an HTML string), require `pdp-legacy-media-carousel`, `.media-carousel__list` slides with
  `data-media-id`, visible thumbnails, a badge, and that the shop Owl path did not also mount
  (`.js-prod-mobile.owl-carousel` must be absent). Then run the same `wrap` / `held-gesture` /
  `nav-sequence` assertions as the revamp route against this host. A `/render` HTML assertion is
  render-path proof only.
- **Variant change.** Pick a real variation control from the visible option list, change it, and
  require the slides to match the Angular gallery media for the new variation and the badge to
  return to `1 / n`. Capture before/after slide ids.
- **Wrap release completion.** The LES driver runs the shared case [wrap release completion](#shared-case-wrap-release-completion): `.media-carousel__list` is the track, the badge and the active thumbnail are the identity controls, and `media-carousel` writes `.media-carousel__top` height (`themes/src/ultra_chic/assets/media-carousel.js:296-308`, transition in `media-carousel.css:21-27`), so the height clauses are in scope. Its aspect ratio is clamped to 1–4/3, so a LES tall/short pair tops out near 130px of height difference at 390px wide: measure the pair, never assume the Shop fixture qualifies. On the revamp route this case is the behavioural proof for map rows 4, 8 and 9.
- **One committed swipe.** The LES driver runs [one committed swipe](#shared-case-one-committed-swipe) in the same six steps, reading the badge and active thumbnail instead of dots; a badge that agrees while the painted track is short of the boundary is the wrong-position failure, not a pass. A held trial is judged from the driver's press/release markers correlated with the page timeline ([held release evidence](#held-release-evidence)); a cancelled page stream alone grades nothing. On the revamp route this case is the behavioural proof for map rows 3 and 7.
- **Navigation.** Swipe or use the thumbnail buttons, then require the badge, the active thumbnail
  and the visible slide to agree; check that looping past the last slide returns to the first.
  Repeat with a real swipe started every 200-500 ms past three full cycles without pausing for
  settle between wraps, then require the settled active slide rect to sit on the track row with no
  half-slid or wrong-position frame. Judge the burst too: an unexplained jump, image discontinuity,
  blank gap, stale clone or repair flicker between wraps is a failure even when the final settled
  frame is correct. Per-wrap settled checks belong to a separate slow run — the shared case
  [wrap release completion](#shared-case-wrap-release-completion) — in both directions, never to a
  pause inside the burst. The badge agreeing is not position proof; a wrong-position slide is a
  failure.
- **Lightbox.** Tap the slide, require the PhotoSwipe overlay, then require the carousel index to
  follow the lightbox index. Close it through its visible control. On kingsman_v2/philia/varm also
  assert map row 1: `media-lightbox--at-start` on the first media and `media-lightbox--at-end` on
  the last, with the matching arrow disabled.
- **Analytics.** Record real tracker requests around a slide change and a lightbox open; require
  `ProductImageView` with `main_info` and `image_lightbox`. Absence of the tracker is a failure,
  not a skip.
- **Breakpoints.** Repeat the same page at 481px and above: the mobile carousel must be hidden and
  the desktop variant gallery usable.
- **v2026 mount (DOM + assets — not behaviour).** Navigate the same product with `pdp_v2026=true`;
  require `media-gallery` hosting exactly one of `media-carousel` or `pdp-media-carousel`, SSR media
  and assets (`main.js`, `media-carousel.js` / renamed asset), and no `.js-prod-mobile`. This row
  alone never closes the main.js path map.
- **v2026 main.js behaviour (closes G1).** Same product, `pdp_v2026=true`, mobile viewport, real
  touch class. Drive `nav-sequence`, then `wrap` (both directions, including a held-through-reset
  variant), and confirm: progression with no mid-touch page/badge writes; wrap resets only inside
  the 8px outer-clone window; one clone reset per wrap with no stray post-jump `scrollLeft` walk.
  Label the input class. Chromium CDP touch is not an iOS pass. Evidence must show the changed
  BaseCarousel paths executed — not a legacy Owl fallback and not a viewport-width-only check.
- **Render-level on branch.** The shared staging store does not carry
  `pdp_media_carousel_revamp`. The on-branch template and asset paths can still be proven by
  posting the captured render context with that one key added to the real local `/render`; label it
  as render-path proof and never as shopper-UI proof.

### Gotchas

- `pdp_media_carousel_revamp` is a merchant rollout key. Do not enable it to make coverage pass;
  without it the enabled paths are blocked, and mocked render payloads, internal setters or forced
  DOM do not prove shopper behaviour.
- Two engines must never run at once. The shop controller destroys the mobile slot unless it is
  changed to skip the LES marker `pdp-legacy-media-carousel.js-prod-mobile`
  (`app/javascript/packs/shop/modules/controllers.products.show.js`, `handleGalleryImage`).
- The LES carousel is LES-owned: thumbnails and badge replace the Owl dots/counter, and varm/philia
  lose the Owl nav arrows. Judge those differences against the LES design, not against Liquid Owl.
- The mobile carousel depends on the shop Angular variant gallery for variant media and on
  `window.shopline.photoswipe` for the lightbox. A missing Angular gallery or photoswipe is a
  contract problem to report, not something to fake with injected markup.
- Host visibility is a CSS contract (`min-width: 481px` hides it). A theme whose desktop breakpoint
  is not 481px needs its own check before trusting the split.
- A jsdom unit pass on ultra_chic `media-carousel.spec.ts` proves component state for that theme
  copy; it does not prove the revamp route on ss98 or any deployed image.

### Coverage limits

These rows stay blocked until a new authorized run proves them. Do not enable a merchant rollout key, edit a pod, or build an image from this skill to manufacture a pass.

- Feature-on shopper coverage while the rollout key is absent. A local preview is not a substitute.
  HTML from `/render` with the key injected is render-path proof, not a mounted legacy-element pass.
- Control parity where the LES control set differs from the original Owl controls. Those pixel differences stay failures until fixed and proven.
- Staging parity for a fix that is not in the deployed image. Image build and rollout are separate authorized paths. staging-dev-axi does not deploy LES Go.
- Real-browser behavioural proof of main.js paths 2–9 on `pdp_v2026=true` until an authorized LES
  owner run records it (ss98 candidate after MAIN deploy). This skill maintenance does not claim
  that run.
- iOS Safari / native Simulator rows marked `skipped-by-captain` for a named task — keep the skip;
  Chromium CDP touch never fills them.
