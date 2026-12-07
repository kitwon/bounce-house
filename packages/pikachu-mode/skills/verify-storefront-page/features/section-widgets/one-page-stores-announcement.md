# Store bulletin board

Shoppers see the section whose schema type is `one-page-stores-announcement` and whose English name is Store bulletin board. The Liquid file is `data/varm/widgets/section/one-page-stores-announcement.liquid` at gitlink `0fcb7ad98d504eb64e99d0bd8611e288c89c3162`. The markers below are this theme's source; another theme reuses the row only where its own file carries them ([theme applicability](README.md#across-themes)).

## Sub-features

- `varm-one-page-stores-announcement-source`: the Liquid file exists at that gitlink. Stable markers: announcement, announcement__slider.
- `varm-one-page-stores-announcement-visual`: baseline and candidate screenshots at 1440x1000 and 390x844, same route, theme, locale, data, and UI state. Pending. Static source cannot pass this.

## How to get to it (user POV)

- No storefront URL yet. Do not invent one. Visual parity stays pending.
- No menu URL on doreenstorefront1.
- Missing URL blocks the visual row. Do not invent a path.
- Fixture create, update, reset, or populate stays in generate-widget-test-page. This row only opens the supplied URL.

## Driving it

Mode, receipts, and the dev-cookie bridge: [Render mode](../../SKILL.md#render-mode). Screenshot rules: [section widget map](README.md).

- **Shop baseline.** Recorded proof used a Shop document whose body class is `varm`. Another theme needs that theme's body class and its own section file. A `varm` body is not proof for any other theme. Syncing `app/views/**` does not publish this Liquid.
- **LES candidate file.** `themes/src/kingsman_v2/sections/one-page-stores-announcement.slt`. There is no `themes/src/varm/sections/one-page-stores-announcement.slt`. The varm layout skips its own announcement
and header on `page_identifier == "one_page_store"` routes and renders no one-page section
(`themes/src/varm/layouts/theme.slt:56-63`). A missing file blocks the candidate render. It does not fail the Liquid source row.
- **Visual.** Same route, `theme_preview` input, locale, merchant data, and UI state. Desktop 1440x1000 and mobile 390x844 each compare baseline vs candidate. The two viewports do not need to match each other. Four files: `baseline-desktop`, `baseline-mobile`, `candidate-desktop`, `candidate-mobile`. Leave the cookie dialog in the same state on both sides. An unexplained pixel difference fails. A missing candidate shot is blocked, not a pass and not a fail.
- **Button hover.** A visible `.text-block__button` follows [Button hover](README.md#button-hover). Compare computed properties under a real pointer. A resting screenshot is not that row.


## Gotchas

- Match the stable prefix. An interpolated section id from one page is not the marker.
- A baseline screenshot, a byte receipt, and a served-source read are three separate claims. None of them is visual acceptance.
- DOM presence is not visual parity. `announcement` and `announcement__slider` render outside `#Content`. Count them on `document.body`. A `#Content`-only count returns 0 while the bulletin is present.
