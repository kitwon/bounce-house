# Reporting And Verification Reference

Use this reference after sections are built, saved, published, or summarized.

## Widget Creation Table

Use this exact table shape:

```md
| name | description | status |
|---|---|---|
| text | Text section with title/content/button variants | pending |
```

After saving, update rows:

- `done`: section exists in the fetched draft after save.
- `pending`: skipped or failed. Add the reason in the description, not a fourth column.

After publish, downgrade any row to `pending` if publish or storefront verification proves the saved content is not live.

## Created Section IDs

The final summary must list every section ID created or replaced by the run.

Use a compact list:

```md
Created section IDs:
- `section-id-1` — text
- `section-id-2` — gallery
```

If a widget row is `pending`, do not list a section ID for it unless a partial section was created; in that case, mark it as partial and explain the cleanup state.

## Storefront URL

The final summary must include the storefront URL for the published page.

Derive it from the Page Builder URL and draft metadata:

- Store handle comes from the Page Builder path, for example `https://page-builder-s.shoplinestg.com/doreenstorefront10/{pageId}...`.
- On staging, derive the storefront pod from the Admin pod: `admin.sw108.shoplinestg.com` maps to `doreenstorefront10.ss108.shoplinestg.com`.
- Page path comes from the draft/page metadata when available, such as `link.url_link`, `handle`, `key`, or the editor-provided preview/storefront URL.
- For newly created pages, require a non-empty `link.url_link` before publishing; set it through the Page Builder draft API if it is missing.
- If the exact page path cannot be derived safely, open the Page Builder preview/storefront action with agent-browser and capture the resulting URL.
- If the generated page is a custom page, the storefront path is usually `/pages/{url_link_or_handle}`.
- Include query parameters needed for the test context, such as `theme_preview=ultra_chic`, only when the user or current workflow requires a preview URL.
- Report the exact URL that was verified. If only a preview URL could be verified, say so.

## Update Strategy

Default to appending a clearly named test sequence to the page.

When appending:

1. Fetch draft.
2. Preserve existing `sections` and `sections_order`.
3. Add only the new generated section objects.
4. Append only the new section IDs to `sections_order`.

When the user asks to rebuild/reset:

1. Fetch draft.
2. Identify only generated test sections from the current run or a clearly named previous test range.
3. Remove those IDs from `sections` and `sections_order`.
4. Append new sections.

Preserve header, footer, announcement, and fixed shell sections unless the user explicitly asks to modify them.

## Verification

After `PUT /draft`:

1. Fetch the draft again.
2. Check each generated section ID exists.
3. Check `sections_order` contains each generated section ID in intended order.
4. Check every section has `schema_settings.settings`, `schema_settings.blocks`, and `schema_settings.blocks_order`.
5. Check product/category widgets reference real fetched IDs.
6. Check ID-backed picker settings use primitive IDs, not `{ id: "..." }` option objects, unless an existing valid draft for the same setting proves that object shape.

Use agent-browser to reload the Page Builder and inspect the sections visually when API verification is inconclusive.

After `POST /publish`:

1. Fetch the published page API.
2. Check status and freshness fields when present.
3. Open the final storefront URL.
4. Confirm the response/page loads and contains enough generated content to prove the publish is visible.
