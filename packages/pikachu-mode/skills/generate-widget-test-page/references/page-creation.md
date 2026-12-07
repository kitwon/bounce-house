# Page Creation Reference

Use this reference when target resolution needs plan detection, Admin page creation, or existing Page Builder target normalization.

## Page Target Resolver Interface

The Page Target Resolver module has a small interface:

- Input: target text or current browser URL, test case name, optional slug, optional theme key, optional template/page type.
- Output: a normalized Page Builder target or a blocking reason.

A normalized Page Builder target contains:

| field | source |
|---|---|
| `builderUrl` | existing Page Builder URL, Admin create response, or Admin UI redirect rewritten to `page-builder-s.shoplinestg.com` |
| `pageId` | Page Builder URL path or Admin create response `data._id` |
| `handle` | Page Builder path or Admin `/admin/{handle}` path |
| `merchantId` | Admin `mainConfig.merchantData._id`, then builder URL `merchant_id`, then authenticated metadata |
| `themeKey` | prompt or builder URL, default `ultra_chic` |
| `page_type` | prompt or builder URL, default `page` |
| `template` | derived from `page_type`, default `page` |
| `createdNewPage` | `true` for Admin create plans, otherwise `false` |
| `storefrontPod` | Admin pod when known, for example `admin.sw108` to `ss108` |

If any required value cannot be determined safely, return a blocking reason and ask for the missing input before creating or saving anything.

## Detect Creation Plan

Classify first, execute second. Use exactly one plan.

| input shape | plan | notes |
|---|---|---|
| `https://page-builder-s.shoplinestg.com/{handle}/{pageId}...` | `existing_builder` | Normalize from the URL and verify the Page Builder draft API. Do not create a page. |
| `https://admin.sw<pod>.shoplinestg.com/admin/{handle}` | `admin_endpoint_create` | Prefer the Admin service dispatch endpoint. |
| `https://admin.sw<pod>.shoplinestg.com/admin/{handle}/pages-v2` | `admin_endpoint_create` | Keep the pages list URL for UI fallback. |
| merchant handle plus Admin origin/pod | `admin_endpoint_create` | Build `/admin/{handle}/pages-v2` from the provided Admin origin/pod. |
| merchant handle without Admin origin/pod | `needs_input` | Ask for the pod/admin URL; do not guess pod numbers. |

Only change from `admin_endpoint_create` to `admin_ui_create` after the Admin endpoint returns a blocking error or is unavailable. Do not preemptively run both.

## Execute Existing Builder Plan

1. Parse `builderUrl`, `pageId`, handle, `merchantId`, `themeKey`, `page_type`, and template from the URL and prompt.
2. Open Page Builder root first only if the app token is missing.
3. Verify `GET /open-api/proxy/v1/pages/{pageId}/draft` succeeds from the Page Builder service.
4. Return the normalized target with `createdNewPage: false`.

If the draft API cannot be reached after token bootstrap, stop with the blocking reason.

## Execute Admin Endpoint Create Plan

Use this plan for inputs such as:

- `https://admin.sw108.shoplinestg.com/admin/doreenstorefront10`
- `https://admin.sw108.shoplinestg.com/admin/doreenstorefront10/pages-v2`
- `doreenstorefront10` with a provided Admin origin or pod.

Prefer the same Admin service endpoint dispatched by the advanced create button. This keeps page creation independent from slow or partially rendered Admin UI.

1. Resolve admin origin and merchant handle:
   - Admin URL: keep its origin and extract `<handle>` from `/admin/<handle>`.
   - Merchant handle only: use the pod/Admin origin when provided by the prompt; otherwise return `needs_input`.
   - Pages list URL: `${adminOrigin}/admin/${handle}/pages-v2`.
2. Run the authentication flow and open any Admin URL for the merchant.
3. Resolve the merchant ID from Admin:
   ```js
   angular.element(document.body).injector().get('mainConfig').merchantData._id
   ```
   Use this merchant ID for Page Builder `merchant_id` query params and any endpoint or URL field named `merchant_id` or `merchantId`. Keep using the merchant handle for Admin paths such as `/admin/{handle}` and `/api/admin/v1/{handle}/pages`.
4. Read the CSRF token from the Admin document when present.
5. Create the page through the Admin service:
   ```http
   POST {adminOrigin}/api/admin/v1/{handle}/pages
   Content-Type: application/json
   X-CSRF-Token: {adminCsrfToken}

   { "page": { "type": "section" } }
   ```
6. Treat a `2xx` Admin response with `data._id` as success. That `_id` is the Page Builder `pageId`.
7. Build the Page Builder service URL:
   ```text
   https://page-builder-s.shoplinestg.com/{handle}/{pageId}?merchant_id={merchantId}&lang=en&is_home=false&page_type=page
   ```
   If the Admin app exposes `mainConfig.pageBuilderPath`, `mainConfig.merchantId`, `mainConfig.merchantData._id`, or current language, use those values instead of the defaults.
8. Bootstrap Page Builder auth by opening `https://page-builder-s.shoplinestg.com/` when the app token is missing. If the merchant-specific builder route returns `502`, keep the built URL for `handle`, `merchantId`, and `pageId`, but continue with Page Builder APIs after the root app loads.
9. Rename the page and set `link.url_link` through the Page Builder draft API before adding widget sections.
10. Return the normalized target with `createdNewPage: true`.

If the Admin endpoint is unavailable or returns a blocking error, switch to `admin_ui_create`. If Page Builder draft rename cannot be completed, stop with the blocking reason unless the Admin metadata fallback below succeeds and Page Builder draft verification later confirms the final title and `link.url_link`.

Service ownership:

- `POST /api/admin/v1/{handle}/pages` belongs to the Admin service and must be called on `admin.sw<pod>.shoplinestg.com`.
- The built URL belongs to the Page Builder service and must be opened on `page-builder-s.shoplinestg.com`.
- `/open-api/proxy/v1/...` endpoints belong to the Page Builder service, not Admin.

Validated staging example:

- Admin URL: `https://admin.sw108.shoplinestg.com/admin/doreenstorefront10/pages-v2`
- Admin merchant ID command: `angular.element(document.body).injector().get('mainConfig').merchantData._id`
- Merchant ID: `627c604a4eafd11bacf699f1`
- Admin service create endpoint: `POST https://admin.sw108.shoplinestg.com/api/admin/v1/doreenstorefront10/pages`
- Payload: `{ "page": { "type": "section" } }`
- Created page ID: `6a32ac1c4af66b0079e7eda7`
- Minimal draft rename payload succeeded with title `agent-test`.

## Execute Admin UI Create Plan

Use this only when the `admin_endpoint_create` plan is unavailable or returns a blocking error.

1. Open the pages list URL.
2. Click the advanced create button:
   ```text
   [data-e2e-id="page-list-create_button--advance"]
   ```
3. Wait for the browser to redirect to Page Builder.
4. Capture the redirected URL, then rewrite only the host to `page-builder-s.shoplinestg.com`.
   - Preserve the path and query string.
   - Keep the original protocol as `https`.
   - Use this rewritten builder URL for all following draft/schema/publish work.
5. Fetch the new page draft from the Page Builder service and update the page name to the test case name before adding widget sections.
6. Parse and return the normalized target with `createdNewPage: true`.

If the click does not redirect, inspect the current page with agent-browser and stop with the reason; do not guess a new Page Builder URL.

## Page Name Update

When the flow creates a new page, rename it before adding widgets:

1. Prefer the Page Builder service draft API after the builder URL has established a valid app token:
   - `GET /open-api/proxy/v1/pages/{pageId}/draft`
   - Mutate the fetched full draft object: set `title_translations` or the detected title/name field to the test case name.
   - Mutate `link.url_link` to a slug derived from the test case name, unless the user provided a specific slug.
   - Save by the full-draft rule in [api-payloads.md](api-payloads.md).
2. If the Page Builder service draft API returns `401 MissingTokenError`, open `https://page-builder-s.shoplinestg.com/` in the authenticated browser context and retry the Page Builder draft API before falling back.
3. If the Page Builder service draft API still cannot be used after endpoint-based creation, use the Admin service draft endpoint only as a temporary metadata fallback:
   ```http
   PUT {adminOrigin}/api/admin/v1/{handle}/pages/{pageId}/draft
   Content-Type: application/json
   X-CSRF-Token: {adminCsrfToken}

   {
     "page": {
       "type": "section",
       "title_translations": {
         "en": "{testCaseName}",
         "zh-hant": "{testCaseName}",
         "zh-cn": "{testCaseName}",
         "ja": "{testCaseName}"
       }
     }
   }
   ```
4. Fetch the draft again and verify the name/title persisted.

Observed drafts can vary by Page Builder version, so preserve all unrelated draft fields exactly. If the title field is unclear, inspect the draft keys and Page Builder UI state before saving.

For Admin draft rename, use the minimal payload above. Do not PUT the entire fetched Admin draft back unchanged; returned section data may be render-shaped and can be rejected by the update endpoint.

Admin draft metadata does not reliably propagate to the Page Builder-published page. Before publishing, verify the Page Builder draft contains the final title and `link.url_link`; if it does not, update them through the Page Builder service.

Do not use the Admin draft endpoint for widget section payload writes. After any temporary Admin metadata fallback, switch back to the Page Builder service draft API for widget creation once a valid Page Builder app token is available.
