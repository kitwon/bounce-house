# Product detail and cart

Shoppers open a product, inspect media and panels, choose options and quantity, and add the chosen
variant to the cart.

**Service scope.** Shop drives staging through `agent-browser`; LES drives the owned local process
through the Playwright fixture, and its recipe owns the cart add/quick/PDP-restore rows. The media
carousel has its own shared map: [media carousel](carousel-mobile.md). Cart panel and checkout entry
are [cart and checkout](cart-checkout.md). Decide the owner first —
[which service owns this page](../references/service-identity.md).

## Shop service — staging Shop page through agent-browser

Shoppers open a product, inspect photos/descriptions, choose available quantity/variants, and see the matching price and purchase state.

### Sub-features

- `product-open`: catalog card and direct route show the same product.
- `product-gallery`: available images/lightbox are usable.
- `product-details`: Description and Shipping & Payment panels switch/read correctly.
- `product-selection`: quantity/available variants update visible price and availability.
- `product-purchase-controls`: ADD TO CART and BUY NOW reflect readiness; mutations belong to cart verification.

### How to get to it (user POV)

- Choose the `E:0V` card from Shop All/search or visit `/products/e0v`.
- Choose images and Description / Shipping & Payment sections.
- Adjust displayed quantity/variant controls before adding to cart or buying now.

### PDP media carousel rollout (`pdp_media_carousel_revamp`) — historical feature map

For current carousel source/visibility and user-action recipes, read [carousel-mobile.md](carousel-mobile.md) first. The twenty categories below retain historical evidence; CSS delivery, tag ownership, fixture/gate availability and controls must be re-preflighted. These older outcomes are not fresh initialization/continuous-loop proof.

The rollout decision lives server-side in each `app/views/v2_themes/<theme>/templates/product_detail.liquid` mount: `{% if shop.features contains 'pdp_media_carousel_revamp' %}` renders the literal `<sl-pdp-media-carousel class="prod-mobile">` with SSR media; the `{% else %}` branch renders the legacy `<div class="prod-mobile js-prod-mobile"></div>` for the off/missing key. The revamp tag carries no `js-prod-mobile`; that class stays on the legacy div only. Missing and off are indistinguishable in markup — both keep only the legacy engine. The client controller detects the branch from the DOM (`document.querySelector('sl-pdp-media-carousel')` and `.js-prod-mobile` through `utils/pdp-carousel-slot.js`), so SSR and browser never disagree; `customElements.define('sl-pdp-media-carousel', ...)` still runs from `entry/shop.js` and upgrades the literal tag when on — check `customElements.get('sl-pdp-media-carousel')` to distinguish "defined" from "mounted".

Element CSS is theme-owned at the current source: each theme's
`app/assets/stylesheets/v2_themes/<theme>/theme.scss` (ultra_chic resolves through its manifest to
`ultra_chic-legacy/theme.scss`) carries the `sl-pdp-media-carousel { … }` block, so a missing mobile
layout is a theme-stylesheet problem, not a component-bundle one. The former component
`index.scss`, the css-only entry `pdp_media_carousel.js`, the stylesheet ERB partial
`layouts/_pdp_media_carousel_stylesheet.html.erb` and the element's runtime STYLES fallback are empty
or absent at the pin. Proof is the rendered rule set in the served theme CSS, never a
`pdp_media_carousel.css` link.

#### Scenario map (source entry point / recipe prerequisite / expected visible result / status)

The status column is historical source context, not a current pass. Ignore pod names, chunk hashes and old run paths inside it. Re-prove every affected row on this run.

| # | Scenario | Source entry points | Prerequisite | Expected visible result | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | Gate: key missing | product_detail.liquid if-branch; shop.features from rollout_keys (sl-layout-engine drops/shop.rb:75-77) | merchant without key | legacy div mount, Owl only, no element in DOM | passed live |
| 2 | Gate: key off | same | merchant with key disabled | identical to missing (single else branch) | passed (markup) — live off-state not producible without key write; blocked |
| 3 | Gate: key on | same | merchant with key on | literal element + SSR `<img>` media, no legacy div | covered by RSpec render unit; live blocked (feature-key write not authorized) |
| 4 | All ten v2 theme mounts | bianco/doris_bien/dusk/ferveur/kingsman_v2/philia/sangria/skya/ultra_chic/varm product_detail.liquid | render each theme | same branch structure per theme | passed (RSpec 10-theme contract); live kingsman_v2 only |
| 5 | SSR media + first paint | template `{% for image in product.cover_images %}` + `image_tag` widths 360/750/1200, lazy, width/height attrs | product with ≥1 image | images SSR'd inside element, CLS-guarded intrinsic sizes | measured 2026-10-20 on the control: 3 slides, `srcset`+`sizes`, no `src`, no width/height — attribute clause fails; measure per [carousel-mobile.md](carousel-mobile.md) initial render |
| 6 | CSS delivery on PDP | theme `theme.scss` `sl-pdp-media-carousel` block in the served theme stylesheet | theme stylesheet linked on the page | computed mobile-stage rules (display, width, flex list, snap) active | superseded old component-bundle/ERB row; re-prove on the served theme CSS |
| 7 | Runtime style fallback | — (absent at the pin) | n/a | n/a — styles are theme-owned | superseded; do not test |
| 8 | One engine on the surface | controller DOM gate over `sl-pdp-media-carousel` / `.js-prod-mobile` (`utils/pdp-carousel-slot.js`) | either key state | exactly one of owl element/new element active | passed live (off/missing) |
| 9 | Mobile activation & sizing | galleryImage → activate (controllers:402-410); base_carousel scroll-snap list | ≤480px viewport (kingsman) | swipeable flex list, stage height from the active image's ratio on `min(track width, painted image width)`, written once the pointer is up | blocked live (gate 3) |
| 10 | Count badge per theme | activate showCount varm/philia/kingsman_v2 (controllers:407-409) | on + one of those themes | `1 / n` badge, `data-slide` attr, aria-live | source + RSpec; live blocked |
| 11 | Prev/next navigation | activate showNavigation varm/philia/skya; _addNavigationButton | on + one of those themes + >1 slide | owl-nav buttons with aria-labels | source + RSpec; live blocked |
| 12 | Swipe/drag + loop | base_carousel.js scroll snap, pointer/touch handlers, `_realFromTrack`, settled clone normalization, touchstart re-anchor, native `scrollend` and quiet-period fallback | on + >1 media | drag scrolls; forward and reverse wraps recover from Safari overscroll; momentum ends centered; a follow-up swipe that starts within the 100ms settle still advances; arrow wraps advance | historical; re-prove |
| 13 | Thumbnails/selection inside element | — (no thumb markup in element source) | n/a | n/a — selection lives in `product-variant-gallery` | unsupported by source (do not test) |
| 14 | Lightbox | `lightbox` attr ← `featureService.hasFeature('pdp_image_lightbox')` (controllers:404-405); tap → `pdp-media-carousel:open-lightbox` → photoswipe | on + lightbox key | PhotoSwipe opens at current index | legacy off-path passed live; on-path blocked |
| 15 | Zoom icon | `zoom-icon` attr ← `pdp_image_lightbox_icon`; one `.pdp-media-carousel__zoom` under `.pdp-media-carousel__top`, outside `.pdp-media-carousel__list` | on + icon key | one zoom button opens lightbox at the active real media index | first-fix source and current physical page each show one button outside the list; active-index verification after the momentum fix is pending |
| 16 | Variant media rebuild + index reset | variant-gallery watch `variationSelected.key` → medias reorder → MutationObserver → `updateItems` (controllers:343-345); `_destroy` resets currentPage/trackIndex (base_carousel:487-489) | variant-enabled product with distinct media | slides swap to variation media, index resets to 1st | blocked (no variant fixture authorized) |
| 17 | Image-view analytics | `pdp-media-carousel:slide-change` → tracker `ProductImageView` (controllers:412-419); lightbox change view_section `image_lightbox` | tracking stack | event per slide change | legacy off-path (owl changed.owl.carousel) live; on-path source-verified, live blocked |
| 18 | Repeated init/teardown | activate idempotence guard (index.js:20-22); updateItems no-op on same ids; disconnectedCallback abort + clone teardown (base_carousel:476-479) | n/a | no double init; clean teardown | source + Jest; live blocked (gate 3) |
| 19 | Desktop preservation | kingsman product-detail.scss media queries; `$('product-variant-gallery').hide()/show()` | 1440 viewport | desktop `product-variant-gallery` flex, mobile mount `display:none` | passed live (desktop-1440.json) |
| 20 | A11y/user input | list/badge `aria-live=polite`, buttons aria-labels, draggable=false, lazy images; zoom control exists once outside cloned slides | n/a | announced slide state, one keyboard stop for zoom, keyboard-reachable navigation controls | source-verified; post-change device verification pending |

### Driving it with agent-browser

Preconditions: Launch/Doctor and affected delivery pass; observed fixture is still reachable. Do not mutate cart in this recipe.

- **Catalog entry.** `agent-browser open "$SHOP_URL/products"`; `agent-browser wait "a[href*='/products/e0v']"`; `agent-browser click "a[href*='/products/e0v']"`; `agent-browser wait --url "**/products/e0v"`; `agent-browser wait "h1"`; require heading `E:0V`, price, and purchase controls. If matching anchors are duplicated, choose the visible card ref from a fresh snapshot.
- **Direct entry.** `agent-browser open "$SHOP_URL/products/e0v"`; require the same heading and selection state.
- **Details/gallery.** `agent-browser snapshot -i`; choose the visible Description / Shipping & Payment ref via `agent-browser click`; capture active content. Choose an existing image/thumbnail via current snapshot or inspected source-backed selector; verify intended enlarged image and close control.
- **Selection.** Inspect fresh snapshot for quantity textbox/buttons and available variants. Use `agent-browser fill`/`click` on those current refs; observe displayed value, price, stock status, and control enabled state. Restore original quantity/variant via UI.
- **Proof.** Capture each affected path/viewport and the actual edited behavior. Include read-only computed styles when CSS changed, plus successful affected local/static resource responses.

### Gotchas

- `E:0V` has no variants; variant changes need another observed variant-enabled product, otherwise that scenario is blocked.
- Purchase controls may be disabled for unavailable inventory. That is not proof of working cart behavior.
- Related products have separate purchase controls: scope actions to the main product.
- Do not inject quantity/stock into Angular or custom-element state. Purchase clicks cause staging writes; follow cart recipe only with permission.
- Carousel rollout coverage: the known Shop control `vpos37` (ultra_chic) carries the key — its embedded shop config
  reports `pdp_media_carousel_revamp: true` and the page mounts the element (measured 2026-10-20) — so the on-path is live-provable
  there. A storefront without the key still proves only the off/missing legacy branch, and enabling it is a feature-key
  write needing explicit captain authorization. Record `mainConfig.merchantData.rollout_keys` before calling a branch off.
- The mixed-height and initial-render acceptance needs a fixture whose slide ratios differ strongly; discovering none is
  blocked, and a page whose slides all share one ratio does not cover it. See [carousel-mobile.md](carousel-mobile.md).
- The legacy zoom icon can be covered by the slide image at 390px; tapping the active slide image opens the
  PhotoSwipe lightbox instead of clicking the icon element.
- The element's mobile rules come from the theme's own stylesheet; when the mobile stage lays out wrong, read the served
  theme CSS for the `sl-pdp-media-carousel` block. A missing `pdp_media_carousel.css` link is expected at the pin, not a fault.

## LES service — local LES process through the Playwright fixture

Shoppers inspect a real product, choose purchasable options/quantity, and add the intended variant to their cart.

### Sub-features

- `product-entry`: catalog/category/content/related-product entries reach the correct detail. Related-products Angular removal has its own map: [related products](related-products.md).
- `product-details`: title, price, media, description, delivery/payment disclosures render.

Mobile PDP media has its own map: see [product media carousel](carousel-mobile.md) for the carousel engines, variant resets and lightbox.
- `product-options`: variants/quantity update availability and price.
- `cart-add`: detail add-to-cart stores the chosen product/variant/quantity.
- `cart-quick`: configured quick-cart reaches equivalent cart state.

### How to get to it (user POV)

- Open a real card through Shop All, a category, content section, or blog-related products; direct product URLs also work.
- Choose visible variation/quantity controls, then Add to Cart.
- Where enabled, choose a catalog card's `.js-btn-add-to-cart` quick-cart control.
- Open cart to inspect/remove the test item. Routine verification stops before Buy Now/checkout.

### Driving it with Playwright

Preconditions: seeded purchasable product and understood stock/options, isolated guest cart or explicitly authorized test account. Cart requests mutate staging even with local rendering.

- **Discover product.** Load `/products` through the fixture. Read `productUrl` and `productTitle` from a real `.product-item a[href*="/products/"]` card; use `await themeE2E.goToSlineLocal({ ...scenario, url: productUrl });`. For changed links, actually click each affected entry and require fresh local render there too.
- **Detail.** Use `await expect(page.getByTestId('product-detail_container')).toBeVisible(); await expect(page.locator('h1.Product-title')).toHaveText(productTitle);`. Compare visible price and `product-variant-gallery` media with Liquid.
- **Disclosures.** Click `page.locator('[data-tab-name="deliveryPayment"]')`; require `.ProductDetail-shipping-payment-content` and actual delivery/payment text visible. Repeat description/additional-media tabs when present.
- **Options.** Drive visible variation `select` or observed swatch button. Fill visible `.form-quantity input`, then blur through a user action. Assert selected variant, quantity, price, stock messaging, and enabled/disabled purchase action; cover invalid quantity when quantity handling changes.
- **Add.** Record cart baseline. Click the visible `page.getByTestId('add-to-cart_button')`, scoping to the active detail form when several exist. Capture real staging cart request/response; open cart through its visible control and require chosen title/variant/quantity. Reload/read cart through UI to prove persistence.
- **Quick-cart.** On a configured catalog card, click its visible `.js-btn-add-to-cart`, choose actual quick-cart options, and verify the same stored cart fields. Record this separate entry.
- **Restore.** Remove only the run's item through visible cart controls, then require baseline contents/quantity restored before closing the context.

### Gotchas

- Product URLs, option names, and cart labels come from live seed data. Inspect current accessible names instead of guessing.
- Sold-out, scheduled availability, hidden prices, and feature gates change valid expected states.
- Another browser does not isolate a logged-in account's server cart; obtain authorization before shared-account mutation.
- Toast/button changes alone are insufficient. Capture real cart state and network result; never place an order or touch payment/inventory for this recipe.
