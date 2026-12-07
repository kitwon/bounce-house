# Which service owns this page

One acceptance set, two renderers. The behaviours in [the feature map](../features/README.md) are shared; the driver, the deploy path and the selectors are not. Decide the owning service from the served document **before** choosing a recipe: a query parameter is an input, never proof.

## Inputs and what each controls

| Input | Source | Effect |
| --- | --- | --- |
| `theme_preview=<theme>` | Shop `app/helpers/sline_helper.rb:2,13` — `THEME_KEYS_SLINE_REVAMPED = %w(kingsman_v2 varm philia)` | Only these three theme keys may hand a page to LES. Every other key — `ultra_chic` included — renders Shop Liquid whatever `sline` says. |
| `sline=false` / `sline=true` | Shop `sline_helper.rb:6-10` (`sline_param_override`) | Forces the LES decision off/on for an allowlisted theme. Absent means the theme's rollout keys decide (`layout_engine_service_<theme>_pdp`, `..._layout`). |
| `pdp_v2026=true` / `false` | Shop `sline_helper.rb:53-58` (`render_pdp_revamp?`) | Selects the LES template: `templates/product` (revamp) or `templates/product_detail` (legacy) — `app/controllers/products_controller.rb:439-447`. A Shop-served page ignores it. |
| `force_sline_layout=true` | Shop `sline_renderable.rb:68-71`, `app/helpers/sline_helper.rb:80-85` | Only `kingsman_v2` can reach the full layout: `theme_layout_allowed?` rejects every other theme before honouring the param (`5f7fbd70e9`), so on `varm` and `philia` it is inert and the document stays Shop's. |
| `use_sline_dev_server=true` cookie | Shop `sline_renderable.rb:15-26` | Disposable dev bridge to a local LES. Proves a local render happened, not which deployed service a shopper sees. |

## Runtime checks, in order

1. **Served HTML.** `curl` the final URL and read the body (HTTP markup — actual, never paint). LES closes its layout with `<script>window.SLINE_RENDERED=true;window.SLINE_LAYOUT_RENDERED=true;</script>` — `layout-engine-service: themes/src/_default/layouts/application.slt:283`.
2. **Browser realm.** After load, read the page's own globals (a mirrored variable is component state, not identity):
   - `window.SLINE_LAYOUT_RENDERED === true` → LES owns the document.
   - `window.SLINE_RENDERED === true` without `SLINE_LAYOUT_RENDERED` → LES rendered the body into the Shop layout (`shop.shoplineapp.com: public/themes/v1/default/views/sline/_sline_render.html.erb:27`): the document is Shop's, the body is LES's.
   - `use_sline_dev_server` cookie, a filled `#sline-dev-placeholder` and a `.shopline-section` inside it → the body came from the local LES; the document is Shop's. The dev bridge writes neither global (`shop.shoplineapp.com: public/themes/v1/default/views/sline/_sline_dev_bridge.html.erb`), and LES emits the trailers only from `themes/src/*/layouts/*.slt`, so on this route the absence of both is not Shop identity. `les/scripts/storefront.spec.ts` asserts this case.
   - none of the above → the Shop service rendered the document.
3. **PDP template.** `document.querySelector('[use_pdp_v2026]')` on `.product-page__container` → LES revamp `templates/product` (`themes/src/<theme>/templates/product.slt:59`; Shop reads the same attribute at `app/javascript/packs/shop/app.js:319`). Shop's `app/views/v2_themes/<theme>/templates/product_detail.liquid` markers (`.ProductDetail-product-gallery`, `div.prod-mobile`) → the Shop template.
4. **Component engine** — a second question, asked after the service: Shop is `customElements.get('sl-pdp-media-carousel')` with a mounted `<sl-pdp-media-carousel>` (revamp), or `div.prod-mobile.js-prod-mobile` upgraded to `.owl-loaded` (legacy). LES is `<media-carousel>` **or** the rename target `<pdp-media-carousel>` (exactly one of those CE names registered and mounted under `media-gallery`, with `.media-carousel__list` / the renamed list class the served source ships), or `pdp-legacy-media-carousel` where that LES feature ships — its absence proves nothing. Dual-accept during the rename window: never require both tags, and never treat a missing old name as a fail when the new name is mounted with the same track contract.
5. **Corroboration only — except the dev-cookie route above.** Theme asset URLs under `/static/<theme>/assets/` on a staging LES (`module/theme/internal/filter/url/asset_url.go:26-50`), and the dev-bridge markers `#sline-dev-context`, `#sline-dev-placeholder` and the visible `sline local dev` indicator (`themes/docs/THEMES_DEVELOPMENT.md`). They prove a bridge or an asset path, not the deployed renderer; on the local dev-cookie route the same markers are identity (step 2).

Sources read as a read-only reference: Shop `05cab58a95` (`dev`), LES `ff631b691` (`dev`). The `force_sline_layout` and dev-bridge rows were re-read at Shop `9c94ce69f4`: `5f7fbd70e9` (SL-53612) added the layout allowlist, so those line numbers do not exist at the older pin. Cite the file and line, not the head — the head moves, and a re-pin is drift to record.

## When identity cannot be established

A missing cookie is not a Shop baseline. When the saved theme is `kingsman_v2`, `varm`, or `philia`, Shop hands the page to LES with no cookie and no `theme_preview`, and `window.SLINE_RENDERED` is true. For a local LES candidate, name the `/render` receipt, its HTTP status and byte count, and the asset requests to `localhost:9090`. Do not infer Shop from the absence of a cookie. The section-widget baseline, including the `doreenstorefront1.sss` 302 for `/one-page-stores/*`, is in [Proof, kept apart](../features/section-widgets/README.md#proof-kept-apart).

Blocked. Record the final URL and its query verbatim, what each check returned, and stop: no recipe runs on a page whose owner is unknown, and a LES page is never reported as Shop proof or the reverse. A `sline=false` URL that still answers with the LES layout trailer is drift to report, not a Shop case. Open the fixture URL exactly as supplied — adding, removing or flipping `theme_preview`, `sline` or `pdp_v2026` changes the case and needs its own row.

## URL preflight (reject, never pass)

Before any carousel case, resolve the final document against the intended fixture. **Reject** (blocked, not fail-as-pass) when any of these hold:

- the response redirected to `/`, a login wall, a password gate, or an empty body;
- the final path is not the product path under test (catalog root, home, wrong handle);
- [service identity](#runtime-checks-in-order) cannot establish LES vs Shop, or the wrong service owns the page for the case;
- for a LES revamp row, `pdp_v2026` is not `true` on the final URL **or** `[use_pdp_v2026]` is absent;
- for a LES legacy row, `pdp_v2026` is not `false` **or** a revamp container is present;
- for an ss98 (or other non-SSS) candidate, served LES route/source provenance is unproven — genuine `*.sss.shoplinestg.com` same path/theme remains the immutable baseline; a candidate host alone is never the oracle.
