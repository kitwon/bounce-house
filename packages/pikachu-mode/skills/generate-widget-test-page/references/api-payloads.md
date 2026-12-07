# API And Payload Reference

Use this reference after the target Page Builder page is known and the browser context is authenticated.

## Service Boundaries

Use each endpoint from the service that owns it:

| service | origin example | use for | auth context |
|---|---|---|---|
| Page Builder server | `https://page-builder-s.shoplinestg.com` | widget schema, draft payload writes, publish, published page data | authenticated Page Builder browser context with valid app token |
| Admin service | `https://admin.sw108.shoplinestg.com` | creating a new section page, fallback page-name draft update | authenticated Admin browser context with Admin cookies and CSRF token |
| Storefront service | `https://{handle}.ss{pod}.shoplinestg.com` | final published page verification | public or preview storefront context |

Do not call Page Builder `/open-api/proxy` endpoints from the Admin origin. Do not call Admin `/api/admin` endpoints from the Page Builder origin.

## Page Builder Server Endpoints

- Fetch draft: `GET /open-api/proxy/v1/pages/{pageId}/draft`
- Save draft: `PUT /open-api/proxy/v1/pages/{pageId}/draft`
- Publish: `POST /open-api/proxy/v1/pages/{pageId}/publish`
- Fetch published page: `GET /open-api/proxy/v1/pages/{pageId}`
- Fetch usable schemas: `GET /open-api/proxy/v1/themes/{themeKey}/page_sections?template={template}`
- Fetch products or other merchant-scoped resources when needed: `/open-api/proxy/v1/products?limit=50&merchant_id={merchantId}`

These endpoints are owned by the Page Builder server. Call them only from an authenticated Page Builder browser context, after the builder URL has established a valid app token. Use the Page Builder origin:

- `/open-api/proxy/v1/pages/{pageId}/draft`
- `/open-api/proxy/v1/pages/{pageId}/publish`
- `/open-api/proxy/v1/pages/{pageId}`
- `/open-api/proxy/v1/themes/{themeKey}/page_sections?template={template}`

The Page Builder client wraps the same backend routes through `Http.openApi` paths like `/v1/pages/{pageId}/draft`.

If these return `401 MissingTokenError`, the Page Builder app token is not established. Open `https://page-builder-s.shoplinestg.com/` in the authenticated browser context, wait for the app shell to load, then retry the API call. If a merchant-specific builder URL returns `502`, do not keep reloading it; use the URL only as the source of `handle` and `pageId`, bootstrap from the root path, and continue with Page Builder APIs.

If any Page Builder API returns 401/403 after earlier successful calls, treat the session as expired. Re-run [authentication.md](authentication.md), then retry the failed API once.

For create-page rename only, use the Admin draft fallback in [page-creation.md](page-creation.md) after Page Builder token bootstrap fails; for widget draft writes, reacquire/open a valid Page Builder session before continuing.

## Admin Service Endpoints

These endpoints are owned by the Admin service. Call them from the Admin origin with Admin cookies and `X-CSRF-Token`.

- Create Page Builder section page: `POST /api/admin/v1/{handle}/pages`
- Rename created page draft fallback: `PUT /api/admin/v1/{handle}/pages/{pageId}/draft`
- Read created page draft fallback: `GET /api/admin/v1/{handle}/pages/{pageId}/draft`

Use Admin endpoints only for page creation and the narrow title rename fallback. Do not use Admin draft shape for Page Builder widget payload writes. Admin draft updates can be metadata-only and may not propagate to the Page Builder-published page, so verify final title and slug in the Page Builder draft before publishing.

## Storefront Service URL

The storefront URL is not a Page Builder or Admin API endpoint. Use it only to verify the published page is visible after publish.

Example staging host:

```text
https://{handle}.ss{pod}.shoplinestg.com/pages/{pageHandleOrUrlLink}
```

On staging, derive `{pod}` from the Admin pod: `https://admin.sw108.shoplinestg.com` maps to `https://{handle}.ss108.shoplinestg.com`. Do not reuse a pod number from examples.

## Target Resolution

Use the resolver interface in [page-creation.md](page-creation.md) before making changes. Downstream schema, draft, publish, and verification steps should consume a normalized Page Builder target instead of re-running target detection.

The normalized target provides:

- `pageId`: from the Page Builder URL path after create-page redirect or from the provided builder URL.
- Store handle: from the Page Builder URL path, for example `doreenstorefront10`.
- Merchant ID: prefer the Admin value from `angular.element(document.body).injector().get('mainConfig').merchantData._id`; otherwise use the Page Builder URL `merchant_id` query param or authenticated API metadata.
- `themeKey`: from query params or user prompt; default to `ultra_chic`.
- Template: derive from `page_type`; for `page_type=page`, use `template=page`.

If the URL shape is unfamiliar, return a blocking reason from target resolution. Do not continue into schema or draft writes with partially inferred values.

Merchant ID usage:

- Use merchant ID, not merchant handle, for URL query params named `merchant_id` and API params named `merchant_id` or `merchantId`.
- Use merchant handle for Admin URL paths (`/admin/{handle}`), Admin service paths (`/api/admin/v1/{handle}/...`), Page Builder path segment (`/{handle}/{pageId}`), and storefront host (`https://{handle}.ss{pod}.shoplinestg.com`).
- Validated on Admin `https://admin.sw108.shoplinestg.com/admin/doreenstorefront10/pages-v2`: the command returned `627c604a4eafd11bacf699f1`, while the handle remained `doreenstorefront10`.

## Source Schema API

Use the authenticated Page Builder server response as the schema source:

```js
const response = await fetch(
  '/open-api/proxy/v1/themes/ultra_chic/page_sections?template=page',
  { credentials: 'include' },
);
const body = await response.json();
```

Observed successful response shape:

```json
{
  "items": [
    {
      "type": "text",
      "schema": {
        "name": {},
        "settings": [],
        "blocks": [],
        "presets": [],
        "max_blocks": 4,
        "type": "text",
        "order": 1
      }
    }
  ],
  "fixed_section_types": [],
  "support_section_types": []
}
```

How to use it:

- Find a widget by `body.items.find((item) => item.type === widgetType)`.
- Use `item.schema` as the full source schema.
- Section defaults come from `item.schema.settings`.
- Block definitions come from `item.schema.blocks`.
- Default block instances come from `item.schema.presets[].blocks`.
- Supported widget types can be listed from `body.items.map((item) => item.type)`.
- For a normal Page Builder URL with `page_type=page`, use `template=page`.
- If `schema.presets` contains several presets, choose the one that best matches the requested visible coverage; otherwise use the first preset.
- If no preset exists, construct the minimum valid section from `settings` and requested block definitions.

## Draft Shape

Page Builder stores sections as an object keyed by section ID:

```json
{
  "sections": {
    "section-id": {
      "id": "section-id",
      "type": "gallery",
      "schema_settings": {
        "blocks_order": ["block-id"],
        "blocks": {
          "block-id": {
            "type": "image",
            "settings": {}
          }
        },
        "settings": {}
      },
      "children": []
    }
  },
  "sections_order": ["section-id"],
  "link": {
    "url_link": "<link name/id>"
  }
}
```

For newly created pages, set `link.url_link` explicitly before publishing. The Admin create-page endpoint may leave it empty, which can make the published storefront URL redirect even when publish succeeds.

The VRT `PageSetting` helper converts this request/draft shape into render shape:

- `sections` object plus `sections_order` becomes an array ordered by `sections_order`.
- `section.schema_settings.blocks` plus `blocks_order` becomes `section.blocks[]`, with `id` copied from each block key.
- `section.schema_settings.settings` becomes `section.settings`.
- `schema_settings` is removed in render shape.
- If `sections` is already an array, `PageSetting` keeps it as-is.

For Page Builder draft updates, keep the object shape with `schema_settings`; do not send the VRT array shape.

Always save Page Builder draft changes by fetching the full draft, mutating it in memory, then sending the complete draft object. Do not partial-PUT only `title_translations`, `link`, or new `sections`; the Page Builder draft API can reject partial payloads with `500 Unable to saveDraft Pages`.

## Publish API

After saving and verifying the draft, publish through the Page Builder server open API. Do not click the Page Builder publish button during normal execution.

```js
const publishResponse = await fetch(`/open-api/proxy/v1/pages/${pageId}/publish`, {
  method: 'POST',
  credentials: 'include',
});

if (!publishResponse.ok) {
  throw new Error(`Publish failed: ${publishResponse.status}`);
}
```

Then fetch the published page data and verify the page is active/current:

```js
const publishedResponse = await fetch(`/open-api/proxy/v1/pages/${pageId}`, {
  credentials: 'include',
});
const publishedPage = await publishedResponse.json();
```

Verification rules:

- Treat any non-2xx publish response as failed and leave affected rows `pending` with the publish failure reason.
- Check `publishedPage.status` when present; the expected active value is usually `active`.
- Check `publishedPage.updated_at`, sections, `sections_order`, or other returned fields when present to confirm the publish reflected the saved draft.
- If the API response does not include enough detail to prove freshness, verify the storefront URL after publish and report that storefront verification was used.
- If the publish API is unavailable or returns an undocumented blocking error, stop and report the API failure; do not switch to UI publish unless the user explicitly approves that fallback.
