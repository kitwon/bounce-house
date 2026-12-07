# L1 Menu

Shoppers see the section whose schema type is `advanced-menu-l1` and whose English name is L1 Menu. The Liquid file is `data/varm/widgets/section/advanced-menu-l1.liquid` at gitlink `0fcb7ad98d504eb64e99d0bd8611e288c89c3162`. The markers below are this theme's source; another theme reuses the row only where its own file carries them ([theme applicability](README.md#across-themes)).

## Sub-features

- `varm-advanced-menu-l1-source`: the Liquid file exists at that gitlink. Stable markers: schema settings title and link. No element class in this file..
- `varm-advanced-menu-l1-visual`: baseline and candidate screenshots at 1440x1000 and 390x844, same route, theme, locale, data, and UI state. Pending. Static source cannot pass this.

## How to get to it (user POV)

- Historical observed path. Not a pass for this run: `https://doreenstorefront1.sss.shoplinestg.com/?theme_preview=varm`.
- Header menu, not a page section. No section file for any theme in the 23-file migration set.
- Fixture create, update, reset, or populate stays in generate-widget-test-page. This row only opens the supplied URL.

## Driving it

Mode, receipts, and the dev-cookie bridge: [Render mode](../../SKILL.md#render-mode). Screenshot rules: [section widget map](README.md).

- **Shop baseline.** Recorded proof used a Shop document whose body class is `varm`. Another theme needs that theme's body class and its own section file. A `varm` body is not proof for any other theme. Syncing `app/views/**` does not publish this Liquid.
- **LES candidate.** Header layout, not a theme section file. There is no `themes/src/varm/sections/advanced-menu-l1.slt`. The header is the theme's own `themes/src/<theme>/snippets/header_menu_advanced_desktop.slt` and `themes/src/<theme>/snippets/header_desktop.slt`; the `_default` `layouts/global_section_asset/` fallback holds announcement assets only and no header snippet. A missing header file blocks the candidate render. It does not fail the Liquid source row.
- **Visual.** Same route, `theme_preview` input, locale, merchant data, and UI state. Desktop 1440x1000 and mobile 390x844 each compare baseline vs candidate. The two viewports do not need to match each other. Four files: `baseline-desktop`, `baseline-mobile`, `candidate-desktop`, `candidate-mobile`. Leave the cookie dialog in the same state on both sides. An unexplained pixel difference fails. A missing candidate shot is blocked, not a pass and not a fail.


## Gotchas

- Match the stable prefix. An interpolated section id from one page is not the marker.
- A baseline screenshot, a byte receipt, and a served-source read are three separate claims. None of them is visual acceptance.
- DOM presence is not visual parity.
