# Widget Payload Reference

Use this reference when building Page Builder section payloads from schema data.

## ID Generation

Generate IDs that are unique within the draft and readable in reports:

- Section ID format: `agent-widget-test-{widgetType}-{shortTimestampOrCounter}`.
- Block ID format: `{sectionId}-block-{counter}`.
- Before saving, verify the generated IDs do not already exist in `draft.sections`.
- Add new section IDs to `sections_order` in the same order as the requested table.

## Defaults And Multi-Language Values

Use the same rules as `FormDataTransformer`:

- Include only schema entries with both `id` and `default`.
- For normal settings, copy `default` directly.
- For `is_multi_lang: true`, wrap the default under the merchant default locale, usually `en`:
  ```json
  { "title": { "en": "Paragraph Title" } }
  ```
- Settings without a default may be omitted unless the user's request supplies a value.
- Preserve existing settings when editing an existing section.
- When the merchant default locale is available in draft/page metadata, use it instead of `en`.
- Do not wrap non-text objects, arrays, booleans, or numbers in locale objects unless the schema entry has `is_multi_lang: true`.

## Resource Picker IDs

Picker settings that store selected resources use primitive ID values in the Page Builder draft, not UI option objects.

Use this shape for single-resource picker settings such as category, product, blog, revenue, collection, article, or similar ID-backed fields:

```json
{
  "settings": {
    "category": "64a516d7a2dd0900402acb79"
  }
}
```

Do not save this shape:

```json
{
  "settings": {
    "category": { "id": "64a516d7a2dd0900402acb79" }
  }
}
```

Rules:

- Treat the schema setting `id` as the draft setting key, and assign the fetched resource ID directly as the value.
- For multi-select picker settings, use an array of primitive ID strings only when the schema/API expects a list.
- Do not persist display labels, handles, selected-option objects, or `{ id }` wrappers unless an existing valid draft for the same setting proves that exact object shape.
- Validate resource-picker fields after saving by fetching the draft again and checking the value type is `string` for single selection or `string[]` for multi-selection.

## Image Picker Objects

Image picker settings use locale-keyed image objects. Reuse an existing uploaded image object when the user asks for image coverage and no new upload is required.

Shape:

```json
{
  "desktop_image": {
    "zh-hant": {
      "id": "6a32c14feddf9e00513f1801",
      "url": "https://img.shoplineapp.com/media/image_clips/6a32c14feddf9e00513f1801/original.jpg?1781711181=&owner_id=627c604a4eafd11bacf699f1&w=6000&h=4000"
    }
  },
  "mobile_image": {
    "zh-hant": {
      "id": "6a32c1bae88fb20067d49cf6",
      "url": "https://img.shoplineapp.com/media/image_clips/6a32c1bae88fb20067d49cf6/original.jpg?1781711285=&owner_id=627c604a4eafd11bacf699f1&w=4032&h=5376"
    }
  }
}
```

Rules:

- Keep the image object under the locale key used by the merchant/page draft.
- For desktop image settings, prefer a horizontal image. The reusable staging sample above is `6000x4000`.
- For mobile image settings, prefer a vertical image. The reusable staging sample above is `4032x5376`.
- Preserve existing image objects when correcting unrelated picker IDs.
- Do not replace image objects with bare image IDs; image pickers need `{ locale: { id, url } }`.

## Video URLs

Video URL settings use a plain URL string, not a locale object.

Reusable staging samples:

```json
{
  "youtube_short": "https://youtube.com/shorts/XzTRWZnVknw",
  "youtube_standard": "https://www.youtube.com/watch?v=Qf2h1xX47Ww",
  "vimeo": "https://vimeo.com/209372848"
}
```

For a `video-group` section, create `video` blocks and save each block URL under `schema_settings.blocks[blockId].settings.video`.

## Blocks

Liquid schemas define block templates under `blocks[]`; presets may define default block instances.

Rules:

- Use preset `blocks` when available; otherwise create the minimum blocks needed by the user's request.
- Generate a unique block ID for each block.
- Store block order in `schema_settings.blocks_order`.
- Store block data in `schema_settings.blocks[blockId] = { type, settings }`.
- Use block schema defaults with the same multi-language wrapping rules.
- For Page Builder form parity, block lists and maps convert as:
  - list to map: each item becomes `blocks[id]`, `blocks_order.push(id)`.
  - map to list: iterate `blocks_order`, then add `blockId` for UI form state.
- Respect `max_blocks` when present. If the user requests more blocks than allowed, create the maximum valid count and leave the row description noting the cap.

## Common Widget Notes

- `text`
  - Preset has one `text` block.
  - Common block settings: `title`, `subtitle`, `content`, `show_button`, `button_text`, `link`, `link_target`.
  - Multi-language text defaults must be `{ en: value }` unless a different merchant default locale is known.

- `gallery`
  - Preset has three `image` blocks.
  - Common block settings: `desktop_image`, `mobile_image`, `image_cropping`, `image_alt`, `mask`, `title`, `link`, `link_target`.
  - Use real image objects for gallery visual coverage, especially full-screen, portrait/landscape, cropping, mask, or storefront screenshot cases. Empty `{}` image defaults only prove schema save behavior and render placeholders.
  - When using real images, follow the locale-keyed image object shape above.

- `video-group`
  - Preset has one `video` block.
  - Common section settings: `title`, `title_heading`, `text_align`, `is_full_screen`, `hide_controls`, `is_auto_play`, `is_loop_mode`, `is_auto_mute`, `video_proportion`, `vertical_padding`, `padding`, `mobile_vertical_padding`.
  - Video blocks store the playable URL at `settings.video`; use one of the reusable staging samples above when the user does not provide a URL.
  - For full-screen or autoplay cases, also set `is_auto_mute: true` so browsers can autoplay.

- `category`
  - Use separate sections to cover combinations of heading level, title alignment, category-name alignment, image proportions, desktop/mobile columns, padding, image cropping, and alt text.
  - Use category blocks from the schema/preset when available; otherwise create blocks up to `max_blocks` with real fetched category IDs.
  - `collection_picker` setting ID `category` must be saved as a raw category ID string, for example `"category": "64a516d7a2dd0900402acb79"`.
  - For category block `desktop_image` and `mobile_image`, use locale-keyed image objects when image coverage is needed; horizontal desktop and vertical mobile samples are listed in `Image Picker Objects`.
  - For storefront-verifiable pages, prefer a final section that exercises the largest valid block count and image/alt settings.
  - Do not invent category IDs. Fetch active categories through the authenticated Page Builder/Admin resource APIs or ask the user for category IDs.

- `one-page-stores-product-list`
  - Can use `products` or `category` blocks.
  - `products` block uses `products_picker` setting ID `products`; fetch active products and set an array of primitive product ID strings when the schema expects multi-select.
  - `category` block uses `collection_picker` setting ID `category`; fetch or ask for a category ID and save the raw ID string.
  - Do not invent product/category IDs.

- `one-page-stores-product-image-with-text`
  - Uses product picker behavior; fetch an active product and set the product ID as a string.

- `countdown`
  - Has no blocks in its preset.
  - Important setting: `period` is a time range array. Use a future test period when the user asks for active countdown behavior.
  - If timezone is required, prefer merchant/page metadata; otherwise use the environment timezone and state it in the description.
