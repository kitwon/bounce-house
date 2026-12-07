# Theme-owned cart, language and currency panels

V2 theme layouts own `#cart-panel` (sangria: `#cart-panel-mobile`), `#LanguagePanel` and
`#CurrencyPanel`, and both renderers serve those layout snippets — Shop Liquid is the SSS oracle
for the same ids. The local LES must render the same panel ids and chooser item counts for the
matched theme, product and query.

**Service scope.** LES is the subject and genuine SSS `*.sss.shoplinestg.com` is the oracle. Confirm
the host and renderer with [which service owns this page](../references/service-identity.md): a
`ss96`-style Shop host is never an oracle, and `sline=false` alone does not make a page SSS.

## Recipe

V2 theme layouts own `#cart-panel` (sangria: `#cart-panel-mobile`), `#LanguagePanel` and `#CurrencyPanel`. Shop Liquid is the SSS oracle. Local LES must render the same panel ids and chooser item counts for the matched theme, product and query.

### Sub-features

- `panel-presence`: after a full-page local Sline render, the theme layout includes the cart panel id and both sidr panel roots. Absence is a fail against an SSS page that has them.
- `panel-chooser-items`: language and currency choosers list the same unique options SSS shows for that merchant/theme (observed ultra_chic on genuine SSS `vpos37.sss`: 4 languages, 19 currencies).
- `kingsman-search-maxlength`: the shared header search inputs use `maxlength="50"`. Two kingsman_v2 PLP inputs still carry `maxlength="100"` (`themes/src/kingsman_v2/snippets/categories.side.html.slt:3`, `themes/src/kingsman_v2/templates/products.index.html.slt:21`), so scope this row to the header inputs and record the PLP pair as drift. Attribute proof is enough; typing 100 characters needs app JS and is a separate row.
- `panel-toggle-open`: opening the cart/language/currency panel through a real shopper control. Language/currency often work through shared navigation JS; cart open on non-Kingsman themes may stay blocked when theme cart JS was not ported.

### How to get to it (user POV)

- Open a real product on **genuine original SSS** (`*.sss.shoplinestg.com` only) with `sline=false` and the theme under test via `theme_preview` when needed. Hosts like `ss70` / `ss96` / `doreenstorefront*` are not SSS oracles.
- Confirm the final URL stays on that product (not a store-root redirect), the hostname ends with `.sss.shoplinestg.com`, and the body theme class matches.
- Repeat the same product/path/theme/query through the local LES bridge (`goToSlineLocal` / Playwright fixture path).

### Driving it with Playwright

Preconditions: owned LES, Doctor green, theme assets rebuilt so layout snippets match the source head. Genuine SSS fixture used to pin this recipe: `https://vpos37.sss.shoplinestg.com/products/sl-46596-product-set?theme_preview=ultra_chic&sline=false` (title `SL-46596 product set`, Liquid body, panels present; 4 languages / 19 currencies observed 2026-10-21).

- **SSS oracle.** Load that URL (or the caller-matched equivalent on `*.sss.shoplinestg.com`). Require `#cart-panel`, `#LanguagePanel`, `#CurrencyPanel`. Count unique language and currency link texts inside the panels. Record desktop 1440x1000 and mobile 390x844 screenshots. A store-root redirect or non-`.sss.` host is not an oracle.
- **Candidate.** Same product handle, theme and `sline`/`force_sline_layout` bridge settings against the pinned feature source. Require `/render` from the owned local LES, HTTP 200, no `layout not found`, and the same panel ids in both render HTML and the live document after `document.write`.
- **Chooser parity.** Unique language/currency labels match the SSS counts for that merchant. Drift is a product failure.
- **Kingsman maxlength.** On `theme_preview=kingsman_v2`, require search inputs that the layout actually renders to expose `maxlength="50"` and zero `maxlength="100"` on those header/nav paths. Do not treat a disabled or `visibility:hidden` mobile field as a typed-input pass.
- **Toggle open.** Drive a visible language or currency control when present; require the panel contents visible. Cart toggle on themes without ported cart JS: record blocked with evidence, do not invent a pass.

### Gotchas

- SSS Liquid and local Sline are different renderers. Match product, theme, locale and query before comparing counts.
- `#LanguagePanel` / `#CurrencyPanel` can exist as empty sidr shells; item counts are the pass, not the empty root.
- Kingsman already had panels before the eight-theme sync; use a non-Kingsman theme when proving the sync PR.
- Native Safari/Simulator is out of band for this recipe unless the brief hands it over; emulated mobile is labelled emulated.
