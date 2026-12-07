# Cart and checkout entry

Shoppers add selected products, inspect the header cart panel, revisit cart contents, and enter
checkout without submitting an order.

**Service scope.** The cart panel and cart page come from the owning layout, so this recipe runs on
either service's page once [which service owns this page](../references/service-identity.md) says
who rendered it; the panel ids are theme-owned (see [theme panels](theme-panels.md)). The LES detail
add/quick/restore rows live in [product detail and cart](product-detail.md). Nothing here submits an
order.

## Recipe

Shoppers add selected products, inspect the header cart panel, revisit cart contents, and enter checkout without submitting an order.

### Sub-features

- `cart-panel-desktop` / `cart-panel-mobile`: header bag opens current cart contents.
- `cart-add-persist`: product ADD TO CART updates count/line and survives navigation/reload.
- `cart-page`: `/cart` shows matching products/quantity/summary.
- `checkout-entry`: panel/cart Checkout, `/checkout`, and product BUY NOW reach the applicable checkout view.

### How to get to it (user POV)

- Product page: choose quantity/variant and ADD TO CART; choose header bag on desktop/mobile.
- Visit `/cart` or choose available cart link, then Checkout.
- BUY NOW may enter an express flow; `/checkout` is the normal direct route, `/fast_checkout` exists for enabled merchants. Record actual destination instead of equating these paths.

### Driving it with agent-browser

Preconditions: Launch/Doctor and delivery pass; user explicitly authorizes reversible guest-cart writes, fixture is purchasable, fresh isolated anonymous session. Otherwise inspect empty cart only and mark mutations/checkout blocked.

- **Add.** Open `/products/e0v`, snapshot, then `agent-browser find role button click --name "ADD TO CART"`. Wait for visible count/line change and successful cart response; do not click unrelated/related-product controls.
- **Desktop panel.** `agent-browser click ".NavigationBar.mod-desktop .sl-cart-toggle, .header--desktop .sl-cart-toggle"`; `agent-browser wait "#cart-panel"`; snapshot and require a visible panel with `E:0V`, selected quantity, and price. DOM existence alone does not prove panel opened.
- **Persistence.** `agent-browser open "$SHOP_URL/cart"`; snapshot and require the same product/quantity. Reload with `agent-browser reload`; verify line remains via a second user-facing view and successful response.
- **Mobile panel.** Set viewport 390 844, open homepage, then `agent-browser click ".NavigationBar.mod-mobile .sl-cart-toggle, .header--mobile .sl-cart-toggle"`; capture the same line and usable close/checkout controls.
- **Checkout.** Fresh snapshot supplies the visible Checkout ref. Click it and capture resulting checkout URL, product summary, delivery/payment presentation, and errors. Repeat direct `/checkout` and BUY NOW only if those entry points are affected and allowed; record each actual route. Never submit an order or invoke payment.
- **Undo.** Return to cart and use its visible remove control for only this run's line. Confirm count/contents after reload return to baseline. Preserve screenshots/responses before cleanup.

### Gotchas

- Cart, BUY NOW, and delivery selections are real API mutations, not dry-runs. Guest-session isolation does not authorize payment or notifications.
- Never clear an existing signed-in cart or remove other users' items. New session must start from documented baseline.
- Rollouts alter cart/checkout markup and routes; use fresh snapshots, not assumed fixed button labels.
- Empty-cart rendering cannot pass product totals, persistence, delivery, or checkout coverage.
