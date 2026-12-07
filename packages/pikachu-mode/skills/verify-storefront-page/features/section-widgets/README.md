# Section widgets

One acceptance set for Shop and LES, for every theme that has the widget's own source. The folder is not a Varm-only map. `varm` is the pinned file the rows were copied from. Pick the route once in [Render mode](../../SKILL.md#render-mode). Do not restate sync, receipts, or the dev-cookie bridge here.

Source pin: Shop `sl-widgets` gitlink `0fcb7ad98d504eb64e99d0bd8611e288c89c3162`, directory `data/varm/widgets/section/`. One file here is one Liquid file. 23 sections map to `themes/src/varm/sections/<name>.slt`. `advanced-menu-l1`, `advanced-menu-l2`, and `advanced-menu-l3` are header layouts (`themes/src/<theme>/snippets/header_menu_advanced_desktop.slt` and `themes/src/<theme>/snippets/header_desktop.slt`), not theme section files: no `themes/src/<theme>/sections/` carries them.

## Across themes

A row records one widget — schema type, settings, stable markers. Use it on any theme whose own file holds the same markers and settings. A byte match at the pin is applicability, not a live pass on that theme. Styling, icons, and geometry stay with the theme they were measured on. Two layers have separate owners:

- **Markup and schema.** Shop `data/<theme>/widgets/section/`, LES `themes/src/<theme>/sections/`.
- **Styling and client behaviour.** Shop `data/<theme>/widgets/section_asset/`, LES
  `themes/src/<theme>/assets/` and `themes/src/<theme>/snippets/`. Icon, arrow, badge and geometry
  assertions stay with the theme they were measured on.

Shop `sl-widgets` at the source pin splits them like this:

| Theme key | `section/` files | Byte-identical to `varm` | Note |
| --- | --- | --- | --- |
| `varm` | 26 | — | the pinned source of every row |
| `kingsman_v2` | 26 | 21/26 | 13 of its 38 `section_asset` files also differ |
| `philia` | 26 | 22/26 | the same four files differ |
| `ultra_chic` | 33 | 17/26 | owns seven extra `system-plp-*` / `system-*` sections |
| `dusk`, `bianco`, `sangria`, `skya`, `doris_bien`, `chapter` | 16 each | 4/16 each | older widgets: only `blog`, `countdown`, `custom-liquid`, `subscription` match; no advanced menus |

LES section availability: `themes/src/kingsman_v2/sections/` (23) is on LES `master`, and
`themes/src/varm/sections/` (23) arrives with layout-engine-service PR 711 (PR 703 was declined).
On `dev` the `varm` directory holds only `global_section/`, so a `varm` section row stays `blocked`
until that PR merges and never inherits `kingsman_v2`. `themes/src/_default/`
has no `sections/`, so no theme inherits a section from the fallback. `philia` and `ultra_chic` have
no LES sections. Shop `app/helpers/sline_helper.rb` (`THEME_KEYS_SLINE_REVAMPED`) hands a page to LES
only for `kingsman_v2`, `varm` and `philia`, so an `ultra_chic` page is always a Shop render. A
section row on a theme with no source at that layer is `blocked`, never inherited from `varm`.

LES keeps the same split: on PR 711's branch, 15 of its 23 `varm` sections are byte-identical to
`kingsman_v2`. `accordion`, `category`, `collage`, `gallery`, `one-page-stores-header`,
`product-crowdfunding`, `product-tab-list` and `video` differ.

Header and the three advanced menus are per-theme LES snippets, not shared source:
`themes/src/<theme>/snippets/header_desktop.slt` and
`themes/src/<theme>/snippets/header_menu_advanced_desktop.slt` exist for all nine themes.
`themes/src/_default/layouts/global_section_asset/` holds announcement assets only
(`announcement_arrow_next.slt`, `announcement_arrow_previous.slt`, and `announcement_js.slt` on
`dev`) and no header file, and `themes/src/_default/schemas/global_sections/header.json` is a
schema. Shop keeps a per-theme `widgets/section/advanced-menu-l*.liquid`.

Sub-feature ids keep the `varm-` prefix from the original map. They are row keys, not theme claims.

### Source-backed theme exceptions

Everything outside this table is shared. Unknown applicability stays unverified.

| Widget | Theme | Difference |
| --- | --- | --- |
| `accordion` | `varm` | The closed icon is an X; `kingsman_v2` and `philia` draw a plus. `varm` `section_asset/accordion.css.liquid` also fills a round icon background and strokes `$theme-page-background`, which `kingsman_v2` does not |
| `one-page-stores-header` | `kingsman_v2`, `ultra_chic` | Cart link markup. `kingsman_v2` adds `NavigationBar-actionMenu-icon`/`-cart`, uses `#icon-bag`, and prepends an `asset_source` style tag; `ultra_chic` uses `#icon-nav-cart`; `varm` uses `#icon-cart` |
| `slideshow` | `ultra_chic` | `is-hidden` sits on `slideshow__item-inner` instead of the outer item, and images carry `draggable="false"` |
| `text` | `ultra_chic` | Adds `--multi-block` to `text__container` above two blocks |
| `instagram` | `ultra_chic` | Schema `name` carries `en` only; `varm` carries six locales |
| `product-list` | `kingsman_v2` | `varm`, `philia` and `ultra_chic` keep a settings default `"default": "square"`; `kingsman_v2` drops it |
| `image-with-text` | every theme | Only the `ja` alt label differs |
| `category` | `kingsman_v2`, `philia` | Trailing whitespace only |

## Proof, kept apart

- **Baseline screenshot.** A Shop render of that URL, theme, locale, and UI state. Historical shots from the 2026-11-02 Varm verification stay outside this repo. They are Shop baseline evidence, not a candidate pass and not a new run.
- **Byte proof.** `staging-dev-axi sync status --verify-hashes` exit 0 for the files this run synced. Shop view bytes are not `sl-widgets` publication. LES `themes/src/**` bytes are not a reload.
- **Rendering proof.** Served document shows the widget markers and the service identity in [service identity](../../references/service-identity.md) before any browser shot. For an LES staging sync, `hot-reload` / `reload_unproven` means this read is still required.
- **Visual acceptance.** Baseline vs candidate at 1440x1000, and again at 390x844. Same route, theme, locale, data, and UI state. Desktop and mobile do not have to equal each other. Measure the baseline and the candidate in the same run and record both numbers with the shots. The unchanged baseline moves by tens of pixels between runs on pages with lazy media, so a candidate number against a remembered baseline number is not evidence.
- **Capture.** Remove only `#shopline-section-announcement`, `#shopline-section-header`, and `.cookie-consent-popup__container`. After the cookie dialog matches on both sides, inject `display:none` for those three on both sides. Re-measure section offsets, then take one screenshot per section. Leave every other `position:fixed` and `position:sticky` element visible, including the back-to-top control. A sticky ancestor can wrap real content, and hiding it blanks the baseline. Do not widen the hide list to every fixed element. Do not judge a very tall page from one full-page screenshot. That capture can return a white band where the DOM still has the section.
- **Settle.** Scroll the document once so `loading=lazy` images are requested. Wait until every `#Content img` is `complete` and `naturalWidth > 0`, or has no `src`. Then wait 400ms. A fixed wait of about 2s after load records unloaded images as missing content. Compare heights only from that settled pair.
- **Small text.** Judge text from an element screenshot at 1:1. A 10px badge is not readable in a downscaled full-width crop.
- **Moving frames.** Slideshow, product-list-slider, video, video-group, a gallery GIF, and countdown digits change between shots. Pin the same frame on both sides, or exclude that frame and say so in the row. Set the same active index through the widget's own control, or stop autoplay, and put the slide identity in the evidence filename. An unpinned capture is not evidence of a difference. Indicators and arrows are separate from slide content.
- **Marker count.** Split `className` on whitespace. Count tokens equal to the marker, or starting with `<marker>__` or `<marker>--`. Do not compare the whole `className` string, and do not require `className` to start with the marker. `slideshow__list js-slideshow-list` and `product-list__container --slider` are normal, and a whole-string compare reports 0 for a widget that is present on both sides. A class substring inside `<style>` is not a hit. Count under `#Content`, except `one-page-stores-header` and `one-page-stores-announcement`. Those two render outside `#Content`. A count that only looks under `#Content` returns 0 while both widgets are present. Count those markers on `document.body`. Re-read `html[lang]` on the fixture. `e2es11.ss96` is `zh-hant`. An English `doreenstorefront1.sss` page stays `en`.
- **Paint.** Counted markers are not paint. DOM presence is not visual parity. Countdown and carousel arrows can pass every marker and still fail visually. Read the painted unit boxes and each arrow. One sampled control does not cover its siblings.
- **No-cookie arm.** Not the Shop baseline. A saved theme Shop already hands to LES still reports `window.SLINE_RENDERED === true` with no cookie and no `theme_preview`. Name the `/render` receipt, its status and byte count, and the asset requests to `localhost:9090`. Do not infer Shop from a missing cookie. `doreenstorefront1.sss` returns 302 for `/one-page-stores/*`, so that host has no original SSS baseline for a one-page-store fixture. State that. Do not substitute the fixture host's own Shop render. Identity check: [When identity cannot be established](../../references/service-identity.md#when-identity-cannot-be-established).

Missing fixture URL, merchant data, or the theme class under test blocks that row. The body class is
the theme key. Proof recorded on `varm` needs a `varm` body: an `ultra_chic` body means `theme_preview=varm`
was dropped, and that shot is not a pass for `varm` or for `ultra_chic`. `html[lang]` stays the locale under test; a measured English page stays `en`. Do not click a language control. Do not submit a subscription, signup, order, or add-to-cart.

Template routes (`/products`, category, blog index, promotions) can already be LES on a host whose custom pages are still Shop. Do not use them as section baselines.

## Button hover

Text, Image with Text, Sales Combo, Product with text, and Store bulletin board render `.text-block__button` from `data/varm/global/global_section_asset/text-block.liquid` at the section-widget gitlink. Product Image and Text includes the same `text-block.liquid`, but its own schema has no `show_button`, so it has no hover row. The hover rule is in `text-block.css.liquid` beside that file. Hover sets `background-color` to the theme footer background only when the anchor `href` is not empty. `color` stays the theme primary text for hover, focus, and active. Below 768px the button is full width, with padding `6px 12px` and `min-height: 32px`.

Compare the baseline widget and the candidate at one viewport. Repeat the other viewport as its own comparison. 1440x1000 and 390x844 are not interchangeable.

- Move the real pointer onto the visible `.text-block__button`. Use `agent-browser hover` on that element. Do not add a hover class. Do not rewrite the stylesheet. Do not dispatch `mouseover` as the only witness. Confirm the hit target is that button.
- While the pointer is over it, read computed `background-color`, `color`, `padding`, `border-radius`, `font-size`, `text-decoration`, `width`, and `min-height` on both sides. Write each property name with the baseline value and the candidate value. A pass is equal values at that viewport. "Looks similar" is not the verdict.
- An empty `href` keeps the resting background. Record that case when the fixture has no link. Do not follow the link.

A resting screenshot is not this row.

## Features

- [Collapse Paragraph](accordion.md): `accordion.liquid`, schema type `accordion`.
- [L1 Menu](advanced-menu-l1.md): `advanced-menu-l1.liquid`, schema type `advanced-menu-l1`.
- [L2 Menu](advanced-menu-l2.md): `advanced-menu-l2.liquid`, schema type `advanced-menu-l2`.
- [L3 Menu](advanced-menu-l3.md): `advanced-menu-l3.liquid`, schema type `advanced-menu-l3`.
- [Blogs](blog.md): `blog.liquid`, schema type `blog`.
- [Category](category.md): `category.liquid`, schema type `category`.
- [Sales Combo](collage.md): `collage.liquid`, schema type `collage`.
- [Countdown](countdown.md): `countdown.liquid`, schema type `countdown`.
- [Custom Script](custom-liquid.md): `custom-liquid.liquid`, schema type `custom-liquid`.
- [Gallery](gallery.md): `gallery.liquid`, schema type `gallery`.
- [Image with Text](image-with-text.md): `image-with-text.liquid`, schema type `image-with-text`.
- [Instagram](instagram.md): `instagram.liquid`, schema type `instagram`.
- [Store bulletin board](one-page-stores-announcement.md): `one-page-stores-announcement.liquid`, schema type `one-page-stores-announcement`.
- [Header](one-page-stores-header.md): `one-page-stores-header.liquid`, schema type `one-page-stores-header`.
- [Product Image and Text](one-page-stores-product-image-with-text.md): `one-page-stores-product-image-with-text.liquid`, schema type `one-page-stores-product-image-with-text`.
- [Product List](one-page-stores-product-list.md): `one-page-stores-product-list.liquid`, schema type `one-page-stores-product-list`.
- [Campaign Product](product-crowdfunding.md): `product-crowdfunding.liquid`, schema type `product-crowdfunding`.
- [Product List](product-list.md): `product-list.liquid`, schema type `product-list`.
- [Product Slider](product-list-slider.md): `product-list-slider.liquid`, schema type `product-list-slider`.
- [Category Tab](product-tab-list.md): `product-tab-list.liquid`, schema type `product-tab-list`.
- [Product with text](product-text.md): `product-text.liquid`, schema type `product-text`.
- [Sliders](slideshow.md): `slideshow.liquid`, schema type `slideshow`.
- [Subscription](subscription.md): `subscription.liquid`, schema type `subscription`.
- [Text](text.md): `text.liquid`, schema type `text`.
- [Video](video.md): `video.liquid`, schema type `video`.
- [Video Group](video-group.md): `video-group.liquid`, schema type `video_group`.

