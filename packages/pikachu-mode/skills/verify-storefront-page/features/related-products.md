# Related products (Angular removal)

On original SSS with `pdp_v2026=false`, related products stay on the Liquid/Angular lazy path. On
the revamp candidate with `pdp_v2026=true`, the section is the `<related-products>` custom element:
fetch, card inject, layout, wishlist and tracking without compiling `ng-*` on the cards.

**Service scope.** LES is the subject and genuine SSS is the oracle; `pdp_v2026` changes the
template (see [which service owns this page](../references/service-identity.md)), and a page whose
owner is unknown is blocked.

## Recipe

### Sub-features

- `related-sss-legacy`: SSS `sline=false&pdp_v2026=false` keeps `#relatedProduct` / `#relatedProductList` with `lazyload-related-products` and no `customElements.get('related-products')`.
- `related-revamp-mount`: candidate `pdp_v2026=true` mounts `<related-products>` with `data-product-id` and `data-page-type`, and registers the custom element.
- `related-angular-strip`: after init, card markup has no live `ng-*` compile path. The served page is the evidence; a unit test that strips `ng-*` in jsdom is not this row.
- `related-wishlist`: same product, theme, viewport and auth as the SSS baseline. The SSS card control (Shop's `slListPageWishlistButton`) is the oracle. Guest plain card shows the tooltip and stays on the product, then stores `cookieWishlistItem` with the card `product_id` and an empty `variation_key` and follows the server `login-path`. A card with variations, or a `product_set` flag, opens Quick Cart for that card, and `product_set` wins when both flags are set. Without variations or `product_set`, `product_set_revamp` navigates to `/products/<card id>`; a later slug redirect is still that card. Flags are `beta_feature_keys` or `rollout_keys`. Signed-in plain cards keep `sl-list-page-wishlist-button[data-related-wishlist-owner="user"]` with the card `product-id`, never the PDP id; no `wishlist-toggle` element is created. That attribute comes from `themes/packages/theme-components/components/related-products/related-products.ts` on `integration/SL-52459-batch-2` (`baf365292`), which `dev` does not carry yet, so the row applies only to a candidate built from that branch.
- `related-tracking`: record `sl:track` emission separately from tracker delivery. Missing or unreachable tracker bytes are a failed delivery, even when the SSS baseline 404s the same URL: the shared 404 is not candidate fault, and it is still not a pass. Unmeasured delivery is blocked, never passed.
- `related-quick-cart`: `sl:open-quick-cart` `productId` is the card. `variantId` comes from that card's `data-variant-id` and is null when the card has none. The event is not a completed Quick Cart panel. Full Angular-free Quick Cart still needs Shop shell work; label partial bridge coverage honestly.

### How to get to it (user POV)

- Open a product that actually renders the related block on SSS.
- Scroll the related section into view when the lazy loader starts empty.
- On the candidate, use the same product with `pdp_v2026=true` through local LES.

### Driving it with Playwright

Preconditions: owned LES, Doctor green, rebuilt theme assets that include `related-products`. Genuine SSS fixture used to pin this recipe: `https://vpos37.sss.shoplinestg.com/products/sl-46596-product-set?theme_preview=ultra_chic&sline=false&pdp_v2026=false` — `#relatedProduct` present, `lazyload-related-products` present, CE absent (host must be `*.sss.shoplinestg.com`). Reuse that product, theme and viewport for the candidate; a different product, theme or viewport is a different run. A second check with `pdp_v2026=true` on a merchant that already ships the CE in Shop HTML is not a LES candidate pass.

- **SSS oracle.** Confirm final hostname ends with `.sss.shoplinestg.com` and the URL is still the product page. Require `lazyload-related-products` and zero `related-products` elements. Wait or scroll until cards appear when the section is lazy; zero cards after a real wait is blocked seed data, not a CE pass. Record guest and signed-in wishlist behaviour here first; it is the oracle.
- **Provenance.** Record the served `related-products.js` URL, byte length, sha256 and the commit those bytes were built from. A bundle swapped in by request interception is a replay: it shows the branch's behaviour and does not pass a served-page row.
- **Candidate.** Drive the same product, theme and viewport with `pdp_v2026=true` through the LES Playwright fixture / `goToSlineLocal` path (not an ad-hoc HTTPS shop → HTTP localhost browser). The final URL stays on the product page. Require `customElements.get('related-products')`, one `<related-products>` under `#relatedProductList`, and cards or an explicit empty-state hide event.
- **Strip.** After init, sample cards on the served page for residual Angular controller compile markers the head claims to remove. A jsdom unit test is not a browser sample.
- **Wishlist.** Score against the SSS oracle, not the presence of a button. The id observed is the card's, never the PDP id: the guest cookie `product_id`, or `sl-list-page-wishlist-button[data-related-wishlist-owner="user"]`'s `product-id` when signed in. Guest plain card: tooltip, URL stays on the product, `cookieWishlistItem` with that card id and an empty `variation_key`, then the server `login-path`.
- **Writes.** Signed-in add and remove need an authorized session and a cleanup that removes only this run's entries. Without both, intercept the request, record the card id, and mark the write blocked; an intercepted request is not a write.
- **Quick Cart and tracking.** One recorded `sl:open-quick-cart` covers the event; open and close the panel for panel coverage. Record `sl:track` emission apart from the tracker response.
- **Verdict.** Each sub-feature is passed, failed or blocked on its own, with the theme that was opened named. One theme's pass does not cover another, and a component or unit test covers the transform, not the page.
- **Do not** treat a stacked base that already contains sibling revamp features as independent proof of those siblings.

### Gotchas

- `lazyload-related-products` may be `display:none` until scroll; screenshot the section after it activates.
- Deployed Shop `pdp_v2026=true` pages can already contain `<related-products>` markup; that is SSS/Shop state, not the LES feature branch under test.
- The guest tooltip fades in; read it after the frame, not inside the click's own task.
- If the guest login control sits inside the product link, assert it in the parsed DOM: a nested `<a>` is invalid and the parser drops the nesting.
- Quick Cart consumer may still call Angular `product-item.quickAdd` through a bridge; record that boundary.
