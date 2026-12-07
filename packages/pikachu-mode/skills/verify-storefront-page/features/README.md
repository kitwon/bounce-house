# Storefront verification map

One map for both storefront services. The behaviours are shared; the renderer, the driver and the
deploy path are not. Pick the row by the changed source folder **and** the owning service, then run
that service's recipe inside the row. Decide the owner from the served document, never from a query
parameter: [which service owns this page](../references/service-identity.md).

Read [the skill](../SKILL.md) for inputs, authorization and cleanup before choosing proof.

## Shared execution contract

- One engine per page, one service per document. A page whose owner cannot be established is
  blocked, never a pass.
- Real user input for gestures and taps. A scripted scroll, a dispatched event or a mirrored
  component flag is component-state proof and says so in the verdict.
- Evidence goes to the caller-supplied directory, outside watched source trees; redact cookies,
  tokens and customer data.
- Initial server HTML, the post-hydration DOM and the traced network request priority are three
  separate claims. Read the response body for markup, the DOM after the upgrade for component state,
  and a traced request for what the network actually did; none of the three implies another. An
  attribute the component wrote (`fetchpriority="high"`, `loading="eager"`) does not prove that
  priority took effect: a parser that already requested the image from older server markup leaves it
  at `Low`.
- A dry-run plan is not an applied upload, a healthy local process is not a deploy, and a settled
  frame is not an animation.

## Shop execution context

Read this index before choosing proof. Default merchant: `$STOREFRONT_URL`, English UI; observed
asset theme `kingsman_v2`. Confirm theme/locale each run. Other themes need their actual
source-backed selectors.

### Baseline preconditions

- Follow [Render mode](../SKILL.md#render-mode). Shop has no local application. Shop template files and LES theme files are different paths.
- Use a fresh named browser session and retain exported `SHOP_URL`, `EVIDENCE`, and `AGENT_BROWSER_SESSION`.
- Start at 1440x1000; repeat affected mobile paths at 390x844.
- Product `E:0V` at `/products/e0v` was observed during generation. Confirm current availability; merchant content/inventory can change. Do not seed or edit merchant data without permission.
- Anonymous navigation/catalog/product inspection needs no login. Cart writes need approval. Member center needs an authorized test account; missing auth is blocked, not passed.
- Browser isolation does not isolate the shared staging deployment or merchant data; require exclusive upload ownership.

### Driving conventions

Use `agent-browser` commands from feature files. Refresh snapshots after navigation/mutation. Scope
duplicate desktop/mobile controls to active navigation. Refs are runtime values, not map selectors.
Preserve action and result under `$EVIDENCE`. Browser launch and the CDP measurement session:
[browser.md](../references/browser.md). Input classes and the Safari-before-Chromium order:
[acceptance-order.md](../references/acceptance-order.md).

The map is the maintained source. Cover every affected entry point; direct URLs do not replace
header/menu/quick-cart paths. Add newly discovered entry points before calling coverage complete.

### Shop proof contract

Record feature ID, entry point, delivery mode, URL, viewport, baseline/result artifacts, expected
change, response status, side-effect observation, and passed/failed/blocked verdict. Missing
content, rollout, auth, inventory, or supported theme means blocked with evidence. Another
successful route does not erase that gap. Never submit orders or trigger signup/email/payment
during ordinary theme verification.

## LES execution context

Maintained source for shopper-facing verification. Read this index before selecting proof. Cover
every affected entry point, not only bundled smoke.

### Preconditions

- Default store: $STOREFRONT_URL/. User-provided URL takes precedence.
- Choose the changed source folder's theme through `VERIFY_THEME` / `theme_preview`; otherwise preserve the supplied URL's theme, then default to `kingsman_v2`.
- Choose staging theme sync or the local dev-cookie bridge in [Render mode](../SKILL.md#render-mode). Rows below that name only the local Playwright process are the local route. A closed `127.0.0.1:11211` blocks that route only.
- Recipes use Kingsman handles from templates/current storefront. For other themes, inspect that theme's template and rendered ARIA snapshot for equivalent handles.
- Store password is user-provided. Current E2E merchant fixtures contain no real member credentials; synthetic replay accounts cannot authenticate this store.

### Driving conventions

Use recipe snippets inside tests importing `test` / `expect` from `themes/e2e/fixtures`. `page`
and `themeE2E` are fixture arguments. `scenario` means the URL/theme/locale settings from the
bundled smoke, with `targetService: ''`. `testInfo.outputPath(...)` retains artifacts in the
runner's printed directory.

Navigate through the fixture, then drive visible controls. Compare Liquid/local in separate
contexts with identical settings. Capture actions with `test.step`, before/after screenshots, ARIA
snapshots, trace, and observed network/persisted state. Preserve seeded store data; restore
explicitly authorized cart/account mutations through UI before closing the context.

### LES proof and skip reporting

Record feature ID, entry point, URL/theme/viewport, action, resulting state, side effects, and
evidence path. Unavailable seed content, credentials, or bridge means blocked coverage. Mark
unexecuted paths unverified; content smoke does not cover catalog, cart, blog, or accounts.

## Feature rows

Each row owns one shopper behaviour on both services. The row names both recipes; a row with only
one recipe says which service is the subject and what the other service's page answers.

- [Media carousel](carousel-mobile.md): PDP mobile media — one engine, SSR first paint, mixed-height
  stage, held gesture, slow release, axis intent, fast-loop burst, [wrap release completion](carousel-mobile.md#shared-case-wrap-release-completion),
  lightbox, variant reset, layout shift, [on-demand loading, priority and bytes](carousel-mobile.md#on-demand-loading-priority-and-bytes),
  and the LES [main.js BaseCarousel path map](carousel-mobile.md#les-mainjs-basecarousel-path-map-pr659)
  for shared revamp/legacy edits. Shop recipe (staging `agent-browser`) and LES recipe
  (local Playwright). Read before any carousel drive; it supersedes historical carousel
  selectors/delivery assumptions in [product detail and cart](product-detail.md).
- [Product detail and cart](product-detail.md): catalog/direct entry, gallery and detail panels,
  quantity/variants, purchase controls; the LES recipe also owns detail add-to-cart, quick cart and
  PDP restore. Shop recipe and LES recipe.
- [Cart and checkout entry](cart-checkout.md): header cart panel, cart persistence, `/cart`, and
  checkout entry. Runs on either service's page; never submits an order.
- [Catalog and search](catalog-search.md): all-products and direct catalog route, categories, desktop
  and mobile search, sorting, item count, pagination. Shop recipe and LES recipe.
- [Navigation, home and content pages](navigation-home.md): desktop/mobile menu, logo, announcements,
  home and advanced-page content, accordions and slideshows. Shop recipe and LES recipe.
- [Sign-in and member surfaces](member-surfaces.md): header/direct sign-in, signup presentation,
  authorized member center, tabs and profile, and the [Messages tab](member-surfaces.md#messages-tab)
  (`customer_message_send_disabled`, member failure toast, no send). Shop recipe and LES recipe.
- [Blog](blog.md): post lists, categories, pagination, article and related-product entries. LES recipe;
  genuine SSS is the oracle.
- [Theme panels](theme-panels.md): theme-owned cart/language/currency panel ids and chooser parity
  against genuine SSS, plus the Kingsman search `maxlength`. LES recipe; genuine SSS oracle.
- [Related products](related-products.md): SSS `lazyload-related-products` oracle versus the
  `<related-products>` custom element, wishlist and tracking. LES recipe; genuine SSS oracle.
- [Modal and store stock](modal-stock.md): `<modal-dialog>` shell and open-only `<store-stock-list>`
  fetch; the SSS Angular stock control when seeded. LES recipe; genuine SSS oracle.
- [Product contact form](product-contact.md): `pdp_v2026` guest message modal, country list, phone
  validation. Submit stays blocked without explicit approval. LES recipe; genuine SSS oracle.
- [Section widgets](section-widgets/README.md): 26 `sl-widgets` section files at gitlink
  `0fcb7ad98d504eb64e99d0bd8611e288c89c3162`, including 3 advanced menus that LES renders from
  header layouts. One shared row per widget. `varm` is the pinned source, not the only theme:
  `kingsman_v2`, `philia` and `ultra_chic` mostly share markup, while styling and LES section
  availability differ by theme ([across themes](section-widgets/README.md#across-themes)).
  A shared row is not a live pass on an untested theme. Shop baseline is a published page, not an
  `app/views` sync. LES candidate is staging `themes/src` sync or the local bridge. Missing fixture
  stays blocked. A facebook block is [Facebook video](section-widgets/video-group.md#facebook-video),
  not the section screenshot. A `.text-block__button` is [Button hover](section-widgets/README.md#button-hover),
  not a resting shot.
