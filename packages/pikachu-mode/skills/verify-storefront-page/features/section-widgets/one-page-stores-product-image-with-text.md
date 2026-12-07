# Product Image and Text

Shoppers see the section whose schema type is `one-page-stores-product-image-with-text` and whose English name is Product Image and Text. The Liquid file is `data/varm/widgets/section/one-page-stores-product-image-with-text.liquid` at gitlink `0fcb7ad98d504eb64e99d0bd8611e288c89c3162`. The markers below are this theme's source; another theme reuses the row only where its own file carries them ([theme applicability](README.md#across-themes)).

## Sub-features

- `varm-one-page-stores-product-image-with-text-source`: the Liquid file exists at that gitlink. Stable markers: product-text__container, product-text__item, btn-add-to-cart.
- `varm-one-page-stores-product-image-with-text-visual`: baseline and candidate screenshots at 1440x1000 and 390x844, same route, theme, locale, data, and UI state. Pending. Static source cannot pass this.

## How to get to it (user POV)

- No storefront URL yet. Do not invent one. Visual parity stays pending.
- No menu URL. Do not add to cart.
- Missing URL blocks the visual row. Do not invent a path.
- Fixture create, update, reset, or populate stays in generate-widget-test-page. This row only opens the supplied URL.

## Driving it

Mode, receipts, and the dev-cookie bridge: [Render mode](../../SKILL.md#render-mode). Screenshot rules: [section widget map](README.md).

- **Shop baseline.** Recorded proof used a Shop document whose body class is `varm`. Another theme needs that theme's body class and its own section file. A `varm` body is not proof for any other theme. Syncing `app/views/**` does not publish this Liquid.
- **LES candidate file.** `themes/src/varm/sections/one-page-stores-product-image-with-text.slt`. Swap `varm` for the theme under test. A missing file blocks the candidate render. It does not fail the Liquid source row.
- **Visual.** Same route, `theme_preview` input, locale, merchant data, and UI state. Desktop 1440x1000 and mobile 390x844 each compare baseline vs candidate. The two viewports do not need to match each other. Four files: `baseline-desktop`, `baseline-mobile`, `candidate-desktop`, `candidate-mobile`. Leave the cookie dialog in the same state on both sides. An unexplained pixel difference fails. A missing candidate shot is blocked, not a pass and not a fail.
- **No button hover row.** This widget's text block schema stops at `content` (`data/varm/widgets/section/one-page-stores-product-image-with-text.liquid:471-657`), so `show_button` never exists and the shared `global/global_section_asset/text-block.liquid:41` anchor is never rendered. Do not run the [Button hover](README.md#button-hover) comparison for this widget; there is no button to compare.


## Gotchas

- Match the stable prefix. An interpolated section id from one page is not the marker.
- A baseline screenshot, a byte receipt, and a served-source read are three separate claims. None of them is visual acceptance.
- DOM presence is not visual parity.
