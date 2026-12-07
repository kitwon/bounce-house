# Video Group

Shoppers see the section whose schema type is `video_group` and whose English name is Video Group. The Liquid file is `data/varm/widgets/section/video-group.liquid` at gitlink `0fcb7ad98d504eb64e99d0bd8611e288c89c3162`. The markers below are this theme's source; another theme reuses the row only where its own file carries them ([theme applicability](README.md#across-themes)).

## Sub-features

- `varm-video-group-source`: the Liquid file exists at that gitlink. Stable markers: video-group-widget, video__container, video__control-cover, video__title.
- `varm-video-group-visual`: baseline and candidate screenshots at 1440x1000 and 390x844, same route, theme, locale, data, and UI state. Pending. Static source cannot pass this.

## How to get to it (user POV)

- Historical observed path. Not a pass for this run: `https://doreenstorefront1.sss.shoplinestg.com/pages/video-group?theme_preview=varm`.
- Schema type is video_group. Filename is video-group.liquid.
- Fixture create, update, reset, or populate stays in generate-widget-test-page. This row only opens the supplied URL.

## Driving it

Mode, receipts, and the dev-cookie bridge: [Render mode](../../SKILL.md#render-mode). Screenshot rules: [section widget map](README.md).

- **Shop baseline.** Recorded proof used a Shop document whose body class is `varm`. Another theme needs that theme's body class and its own section file. A `varm` body is not proof for any other theme. Syncing `app/views/**` does not publish this Liquid.
- **LES candidate file.** `themes/src/varm/sections/video-group.slt`. Swap `varm` for the theme under test. A missing file blocks the candidate render. It does not fail the Liquid source row.
- **Visual.** Same route, `theme_preview` input, locale, merchant data, and UI state. Desktop 1440x1000 and mobile 390x844 each compare baseline vs candidate. The two viewports do not need to match each other. Four files: `baseline-desktop`, `baseline-mobile`, `candidate-desktop`, `candidate-mobile`. Leave the cookie dialog in the same state on both sides. An unexplained pixel difference fails. A missing candidate shot is blocked, not a pass and not a fail. Pin the playback frame, or exclude it. An unpinned capture is not evidence of a difference. [Moving frames](README.md#proof-kept-apart).
- Schema type is `video_group`. Filename is `video-group.liquid`.

## Facebook video

A block with `video.type` `facebook` includes `facebook-player` from `data/varm/global/global_section_asset/facebook-player.liquid` at the same gitlink. Sales Combo uses that include too ([Sales Combo](collage.md)). The single Video section does not. Its URL field accepts YouTube and Vimeo only.

The section screenshot is not this row. Use the same route, theme, locale, and merchant data as the visual row, at the viewport under test.

- **Element.** The served node has classes `fb-video` and `video__player`. Its `data-href` is `https://www.facebook.com/watch?v=` plus that block's video id. `data-width` and `data-height` follow `video_proportion`. `4-3` is 1920 by 1440, `9-16` is 1080 by 1920, and every other value is 1920 by 1080. Read `getBoundingClientRect`. Width and height must both be greater than 0. The data attributes are not the painted size.
- **Player.** The page SDK is `connect.facebook.net` with `xfbml: true`, from `themes/src/_default/layouts/facebook_sdk.slt`. A pass shows a player in that box, or the SDK's own painted fallback. The player is a visible iframe whose host is `facebook.com`, with width and height greater than 0. An empty `fb-video` box is a failure. `.video__placeholder` is the SVG drawn when the block has no `video.type`. On a facebook block that SVG is a failure. A visible placeholder is a failure, not a pass.
- **Requests.** Read the request log for the embed host. Record the SDK URL on `connect.facebook.net` and the player frame URL on `facebook.com`, each with its HTTP status. Both have to load. When one does not, name that URL and its status. A missing request is a failure. The SDK layout skips the script when `request_country` is `CN`. That page is blocked on the SDK. It is not a pass.

A resting screenshot, a byte receipt, and a node that only carries `data-href` are three separate claims. None of them is this row.

## Gotchas

- Match the stable prefix. An interpolated section id from one page is not the marker.
- A baseline screenshot, a byte receipt, and a served-source read are three separate claims. None of them is visual acceptance.
- DOM presence is not visual parity.
