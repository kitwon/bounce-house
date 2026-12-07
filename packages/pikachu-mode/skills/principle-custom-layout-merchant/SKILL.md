---
name: principle-custom-layout-merchant
description: "Triage a custom-layout merchant, also called a layout-engine merchant, before changing Shop storefront templates, views, shared CSS, DOM, or assets. Use when an edit can reach a published layout bundle, the layout_engine or layout_v2 keys, ultra_chic templates, or storefront-legacy styles. Disclose confirmed, possible, or unknown impact. Do not infer the merchant from a theme name, an LES render, or a URL."
---

# Custom-layout merchant

A custom-layout merchant is a layout-engine merchant: the shop publishes that merchant's own layout bundle. It is not an LES/Sline render and not a theme name.

Authority: [workflow contract](../go-pikachu/references/contract.md). This skill does not authorize a merchant write, a bundle restore, or an edit stop. Tell the user the impact label. Keep going unless the brief already required a stop.

## Triage

Read the merchant record before you name the type. Completion: one label, with the fields you actually read.

Do not classify from any of these alone:

- `current_theme_key` or `using_layout_v2_theme?` (`FeatureHelper::LAYOUT_V2_THEME_KEYS` in `app/helpers/feature_helper.rb`). That is theme membership.
- `SLINE_RENDERED`, a `layout_engine_service_*` feature key, `use_sline_dev_server`, or `theme_preview`. Those select Sline, not this merchant.
- The host or the URL.
- The bundle request by itself. `ApplicationController#configure_parallel_fetch` always calls `merchants/<id>/layout_components/bundle/<layout_bundle_tag || merchant_id>` (`app/controllers/application_controller.rb`, shop `6323206381`).

Read these three:

1. `feature_allowed?('layout_engine')` — `FeatureHelper#feature_allowed?`, merchant feature limit.
2. `beta_feature_enabled?('layout_v2')` — `BetaFeatureHelper`: `@merchant_data["beta_feature_keys"]` or `["rollout_keys"]` includes `layout_v2`.
3. `merchant['layout_bundle_tag']` present. A fallback to the merchant id is not a restored bundle id.

| Label | When |
| --- | --- |
| confirmed | `layout_engine` allowed, `layout_v2` enabled, and `layout_bundle_tag` present. [Layout V2 / bundle id](https://shopline.atlassian.net/wiki/spaces/QA/pages/2815132406/Layout+V2+Layout+engine+Bundle+ID): both keys plus a restored bundle id; V2 freezes storefront code and supports Ultra Chic only. |
| editor-only | `layout_engine` allowed, and `layout_v2` or `layout_bundle_tag` absent. Same page: V1 opens the editor and does not freeze storefront code. |
| normal | all three read, `layout_engine` not allowed, `layout_v2` absent, `layout_bundle_tag` absent. |
| unknown | any of the three was not read. Unknown is not normal. |

## What the edit can reach

| Path | Reach |
| --- | --- |
| `app/views/v2_themes/ultra_chic/**` | Custom-layout template impact. Other `app/views/v2_themes/<theme>/**` paths do not, from the theme folder alone. |
| `app/assets/stylesheets/shop/storefront-legacy/**` | Custom-layout merchants. Expected for their Liquid, not for a new theme feature. |
| `app/assets/stylesheets/v2_themes/ultra_chic/**` | `ultra_chic` merchants, which is the V2 custom-layout theme. |
| `app/assets/stylesheets/v2_themes_setting/**` | Merchants on `page_builder_revamp_theme_setting`. May include custom-layout. |
| `app/assets/stylesheets/shop/storefront/**` | Broad v1 and v2 except `ultra_chic`. Not automatically custom-layout. Shared rules still reach a bundle that copies the selector or the asset. |
| `app/views/v2_shared/**`, shared class names, Liquid `{% style %}` / `<style>`, asset URLs | Shared. Impact is possible until you show the bundle does not contain that hook. |
| `app/assets/stylesheets/v2_themes/<other-theme>/**` | That theme's merchants. Not custom-layout from the folder alone. |
| `layout-engine-service/themes/**` CSS | Sline theme output only. Not custom-layout impact. |

A `v2_themes` change that custom-layout merchants do not pick up by deploy is a known miss: [PLP category banner, 2023-04-26](https://shopline.atlassian.net/wiki/spaces/SW/pages/3046015976/20230426+PLP+category+banner+display+with+wrong+ratio+in+layout+engine+merchant). After Layout Engine is on, theme switching is blocked: [disclaimer](https://shopline.atlassian.net/wiki/spaces/CS/pages/2259387538/Layout+Engine+disclaimer).

## Preserve, then say the impact

Prefer a theme-local file over `shop/storefront` or `storefront-legacy` when the new rule is not for custom-layout Liquid. Keep a selector, class, or asset URL that a frozen bundle already emits. When the change must touch shared CSS or DOM, scope the new rule so the old hook still matches.

Completion: one impact line in the user reply, before the edit is called done.

| Impact | When |
| --- | --- |
| confirmed | merchant is confirmed, and the path row reaches custom-layout merchants, or you showed the shared hook inside that bundle. |
| possible | path reaches custom-layout merchants and this merchant is unknown or editor-only; or the merchant is confirmed and a shared hook was not checked in the bundle; or editor-only and the path is storefront-legacy. |
| none | merchant is normal, and the path row does not reach custom-layout merchants, and you did not change a shared hook. Say the three fields you read. |
| unknown | merchant is unknown and the path row does not by itself reach custom-layout merchants. |

Do not write "no impact" for unknown, for an unread bundle, or from a theme name, an LES render, or a URL. Do not add an approval stop.

When impact is confirmed or possible, name one regression: same route, served HTML from a merchant with the keys and bundle against one without. A missing merchant record blocks that check. Blocked is not a pass and does not clear the label.
