---
name: generate-widget-test-page
description: Create, update, reset, or populate SHOPLINE Page Builder widget test pages for storefront, Sline, VRT, screenshot, or widget parity testing.
---

# Generate Widget Test Page

Read [workflow contract](../go-pikachu/references/contract.md) before execution. It owns authority and the handoff back to the supervisor.

Turn a widget coverage request into a saved, published, and verified Page Builder page.

## Quick Start

1. Load browser automation instructions:
   ```bash
   agent-browser skills get core
   ```
2. Resolve the Page Builder target before touching schemas or drafts.
3. Create the required `name | description | status` table before writing.
4. Save by API, publish by API, verify the storefront, then report the final table and created section IDs.

## References

- Use this file for the workflow and reporting contract.
- Use [authentication.md](references/authentication.md) only for acquiring or repairing auth.
- Use [page-creation.md](references/page-creation.md) for target resolution, and always when creating a new page.
- Use [api-payloads.md](references/api-payloads.md) for service boundaries, Page Builder endpoints, schema API, draft shape, and publish API.
- Use [widget-payloads.md](references/widget-payloads.md) when constructing section/block payloads from schemas.
- Use [reporting-verification.md](references/reporting-verification.md) for update strategy, verification, storefront URL, and final summary format.
- Screenshot parity of a published URL, including section widgets, is [verify-storefront-page](../verify-storefront-page/SKILL.md). This skill supplies the URL.
- Do not inspect repo source during normal page generation; the authenticated schema API is the source of truth.

## Required Inputs

Infer these from the prompt or current browser URL when possible:

- Page Builder URL for an existing page, admin URL, or merchant handle.
- Test case name for the generated page name; infer from the widget request when not provided.
- Theme key, default `ultra_chic`.
- Template, inferred from `page_type`; use `page` for `page_type=page`.
- Widget coverage request: names, count, content intent, and any edge-case settings.

Ask the user only when no builder/admin target or merchant handle can be determined, when a new-page name cannot be inferred, or when product/category widgets require real resources and the APIs cannot fetch suitable active IDs.

## Workflow

1. **Resolve target**
   - Use [page-creation.md](references/page-creation.md) to return a normalized Page Builder target or a blocking reason.
   - Completion: target has `builderUrl`, `pageId`, handle, `themeKey`, template, `createdNewPage`, and merchant/pod data when available.
   - Stop before schema or draft writes if target resolution blocks.
   - Confirm destructive scope before clearing or replacing existing generated sections.

2. **Inspect schemas**
   - Use [api-payloads.md](references/api-payloads.md) to fetch Page Builder schemas.
   - If a requested widget type is absent from the schema response, leave that row `pending` with the missing-schema reason.
   - Completion: every requested widget maps to a schema or a `pending` row.

3. **Create the table**
   - Build the markdown table before any draft write.
   - Columns are exactly: `name | description | status`.
   - `name`: schema `type` or clear widget name.
   - `description`: planned visible content and important settings.
   - `status`: start with `pending`.
   - Completion: every requested widget has exactly one row.

4. **Build draft sections**
   - Use [api-payloads.md](references/api-payloads.md) for draft shape and [widget-payloads.md](references/widget-payloads.md) for section/block payloads.
   - Use [reporting-verification.md](references/reporting-verification.md) for append vs reset behavior.
   - Completion: draft preserves unrelated sections and contains valid generated section IDs in `sections_order`.

5. **Save, publish, and verify**
   - Use Page Builder APIs for draft save, draft refetch, publish, and published-page fetch.
   - Use [reporting-verification.md](references/reporting-verification.md) for storefront URL and verification checks.
   - Completion: each row is `done` only when draft verification confirms the section exists and publish/storefront verification does not disprove it.

6. **Summarize**
   - Return the final table.
   - Include Page Builder URL, storefront URL, publish state, created section IDs, widgets created, widgets skipped, and the reason for every pending row.

## Guardrails

- Do not hand-roll login with Playwright. Use `staging-dev-axi session` as [authentication.md](references/authentication.md) describes.
- Do not send secrets in messages or command output.
- Publish the generated widget test page by API as part of the workflow.
- Do not overwrite existing sections without stating the intended replacement scope first.
- Do not guess product/category IDs when real active resources are required; fetch them from the Page Builder/admin APIs.
- Do not guess storefront pod numbers; derive staging storefront host from the admin pod, for example `admin.sw108` maps to `ss108`.
- Do not mark a widget `done` until the saved draft verification confirms its section exists.

## Provenance

Copied from `starlinglabs/awesome-frontend-skills` `skills/generate-widget-test-page` at `cc4c58d1ec874ef994209d23e86aa6b262595b6d` (https://bitbucket.org/starlinglabs/awesome-frontend-skills/pull-requests/5). Page-generation behavior is unchanged. This package adds the workflow-contract link and Pi discovery registration.
