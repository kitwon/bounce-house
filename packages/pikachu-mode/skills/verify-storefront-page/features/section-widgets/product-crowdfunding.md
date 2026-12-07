# Campaign Product

Shoppers see the section whose schema type is `product-crowdfunding` and whose English name is Campaign Product. The Liquid file is `data/varm/widgets/section/product-crowdfunding.liquid` at gitlink `0fcb7ad98d504eb64e99d0bd8611e288c89c3162`. The markers below are this theme's source; another theme reuses the row only where its own file carries them ([theme applicability](README.md#across-themes)).

## Sub-features

- `varm-product-crowdfunding-source`: the Liquid file exists at that gitlink. Stable markers: product-crowdfunding__list always; product-crowdfunding__product only when the campaign has products (`product-crowdfunding.liquid:68`, the empty branch renders `product-item` instead); `sales-quantity` only in that empty branch (`product-crowdfunding.liquid:100`) or on populated cards from `app/views/v2_themes/varm/templates/quick_cart_product.liquid:173-174` in the Shop repo, gated by `quantity_sold > 0`. Do not require `sales-quantity` on a populated section.
- `varm-product-crowdfunding-visual`: baseline and candidate screenshots at 1440x1000 and 390x844, same route, theme, locale, data, and UI state. Pending. Static source cannot pass this.

## How to get to it (user POV)

- Historical observed path. Not a pass for this run: `https://doreenstorefront1.sss.shoplinestg.com/pages/new-page-4?theme_preview=varm`.
- Only seen on the mixed Full page.
- Fixture create, update, reset, or populate stays in generate-widget-test-page. This row only opens the supplied URL.

## Driving it

Mode, receipts, and the dev-cookie bridge: [Render mode](../../SKILL.md#render-mode). Screenshot rules: [section widget map](README.md).

- **Shop baseline.** Recorded proof used a Shop document whose body class is `varm`. Another theme needs that theme's body class and its own section file. A `varm` body is not proof for any other theme. Syncing `app/views/**` does not publish this Liquid.
- **LES candidate file.** `themes/src/varm/sections/product-crowdfunding.slt`. Swap `varm` for the theme under test. A missing file blocks the candidate render. It does not fail the Liquid source row.
- **Visual.** Same route, `theme_preview` input, locale, merchant data, and UI state. Desktop 1440x1000 and mobile 390x844 each compare baseline vs candidate. The two viewports do not need to match each other. Four files: `baseline-desktop`, `baseline-mobile`, `candidate-desktop`, `candidate-mobile`. Leave the cookie dialog in the same state on both sides. An unexplained pixel difference fails. A missing candidate shot is blocked, not a pass and not a fail.


## Gotchas

- Match the stable prefix. An interpolated section id from one page is not the marker.
- A baseline screenshot, a byte receipt, and a served-source read are three separate claims. None of them is visual acceptance.
- DOM presence is not visual parity.
