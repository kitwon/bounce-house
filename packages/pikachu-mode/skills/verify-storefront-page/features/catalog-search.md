# Catalog and search

Shoppers browse cards and prices, narrow by category, page through results, and find products
through the header or mobile search field.

**Service scope.** Shop drives staging through `agent-browser`; LES drives the owned local process
through the Playwright fixture. Decide the owner first —
[which service owns this page](../references/service-identity.md). The sub-features and expected
results are shared; the entry selectors and the route/query handling differ per renderer.

## Shop service — staging Shop page through agent-browser

Shoppers browse product cards/prices, navigate categories/pages, and find products through the desktop or mobile search field.

### Sub-features

- `catalog-open`: navigation and direct catalog route show usable products.
- `catalog-liquid-fallback`: request-local `sline=false` renders the Shop service's Liquid catalog; separate from the default layout-engine path.
- `category-open`: configured category links show the intended heading/products.
- `search-desktop` / `search-mobile`: query submits through each header and shows matching products.
- `catalog-controls`: configured sorting, item count, and pagination update results.

### How to get to it (user POV)

- Choose `Shop All` or visit `/products`; category navigation uses `/categories/:category_id`.
- For explicit Liquid fallback verification, visit `/products?sline=false`. This developer route is not the default shopper entry point.
- Desktop: type into `Search Products` and press Enter.
- Mobile: open the magnifier icon, type into the revealed field, press Enter.
- Use displayed sort/item-count controls and pagination links.

### Driving it with agent-browser

Preconditions: Launch/Doctor and affected delivery pass; product `E:0V` remains available.

- **Menu entry.** From home, `agent-browser find role link click --name "Shop All"`; `agent-browser wait --url "**/products*"`; `agent-browser wait ".ProductList-breadcrumb"`; require `View All`, product links, and prices.
- **Direct entry.** `agent-browser open "$SHOP_URL/products"`; wait for the same breadcrumb. Compare rendered catalog behavior, not merely status 200.
- **Liquid fallback.** `agent-browser open "$SHOP_URL/products?sline=false"`; wait for `h1.Label` (breadcrumb is hidden on mobile); require products/prices plus the specific uploaded template change. Capture URL/query, template hashes, and before/after state. Repeat at mobile viewport when affected. Verify ordinary `/products` separately and record any unchanged default-renderer behavior.
- **Desktop search.** `agent-browser hover ".NavigationBar.mod-desktop .sl-product-search, .header--desktop .sl-product-search"`; `agent-browser wait ".NavigationBar.mod-desktop .sl-product-search input, .header--desktop .sl-product-search input"`; `agent-browser fill ".NavigationBar.mod-desktop .sl-product-search input, .header--desktop .sl-product-search input" "E:0V"`; `agent-browser press Enter`; wait for the resulting URL/results and take a fresh snapshot. Require matching `E:0V` product link; record query from resulting URL/input. Search URL format is discovered from the actual form, not manufactured.
- **Mobile search.** `agent-browser set viewport 390 844`; `agent-browser open "$SHOP_URL/"`; `agent-browser click ".js-menu-search, .js-icon-search"` (`.js-menu-search` on `kingsman_v2`, `.js-icon-search` on `ultra_chic`); fill `.NavigationBar.mod-mobile .sl-product-search input, .header--mobile .sl-product-search input` with `E:0V`, press Enter, and require the same result.
- **Category/controls.** Take `agent-browser snapshot -i`, choose an actual visible category/sort/page ref using `agent-browser click`, and wait for heading/products to change. Capture URL, selected sort/count, and product order before/after. Restore the original query/sort via UI.
- **Proof.** Capture baseline/action/result, product names/prices, delivery provenance, and each affected entry point at both viewports.

### Gotchas

- SHOP Liquid files do not own HTML returned by the layout-engine renderer. `sline=false` is request-local and may disappear on navigation; confirm the actual URL on every fallback step. Fallback proof does not cover default Shop All/menu/search entry points.
- Desktop search input has zero width until its search container is hovered. Reveal it before filling; inputs may also start disabled until frontend initialization.
- Unknown product availability means blocked; choose another observed fixture and record its identity rather than inventing product IDs.
- Category, sort, and pagination availability depend on merchant content.
- Search via direct query URL does not verify search form JavaScript. Local JS can load while theme-static search code still comes from the deployed Shop service.

## LES service — local LES process through the Playwright fixture

Shoppers find products through all-products, category navigation, and search, then open matching products.

### Sub-features

- `catalog-all`: all-products entry shows real cards or a complete empty state.
- `catalog-category`: categories narrow products and update breadcrumb.
- `catalog-search`: desktop/mobile search returns matching and no-match states.
- `catalog-pagination`: next-page controls change products while retaining filters.
- `catalog-product-link`: card opens its matching detail page.

### How to get to it (user POV)

- Choose Shop All or open `/products`.
- Choose New in default store navigation, reaching `/categories/new`, or another configured category.
- Use header Search Products. Mobile search inputs carry no `name`; locate the visible `.sl-product-search input`.
- Choose a product card or pagination link.

### Driving it with Playwright

Preconditions: seeded products/categories; at least two pages for pagination. Search terms come from observed real card titles.

- **All products.** Use `await themeE2E.goToSlineLocal({ ...scenario, url: new URL('/products', scenario.url).href });`. Assert `.product-item` titles/prices against Liquid, or `.product-list-empty-placeholder` when genuinely empty. Also click `getByRole('link', { name: 'Shop All', exact: true })` when navigation changes.
- **Category.** Use `await themeE2E.goToSlineLocal({ ...scenario, url: new URL('/categories/new', scenario.url).href });`. Require the selected category/breadcrumb and appropriate products. Test navigation/category links separately when affected.
- **Header search.** Set `query` to a real observed product title. Use `await page.getByRole('textbox', { name: 'Search Products' }).fill(query); await page.getByRole('textbox', { name: 'Search Products' }).press('Enter');`. Require matching products. Repeat with `verify-no-match-739184`; require explicit empty results rather than a request failure.
- **Mobile search.** At 390x844, open the current visible mobile search control, then fill `page.locator('.sl-product-search input:visible')` and submit through its visible control. Require the same matching/empty behavior; hidden desktop fields do not count.
- **Pagination.** Inspect `page.locator('.pagination a')`; click the actual next-page URL/name. Assert changed product IDs/titles and retained category/query. Save before/after list evidence.
- **Product entry.** Click `page.locator('.product-item a[href*="/products/"]').first()`. Handle a new tab if configured. Require the selected title/identity at `getByTestId('product-detail_container')` and `h1.Product-title`, with fresh bridge proof.

### Gotchas

- Search/category flags and pagination depend on actual seed data. Empty/single-page stores cannot prove all paths.
- Upstream links may lose preview parameters; observe fresh local rendering at destinations instead of assuming cookie inheritance proves it.
- Kingsman has multiple catalog templates; use the currently rendered variant, never injected product HTML.
- Header search, mobile search, category links, direct URLs, and pagination are separate entry paths.
