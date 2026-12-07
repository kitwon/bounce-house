# Sign-in and member surfaces

Shoppers open sign-in/signup from account navigation, and authorized members use account-related
pages. Ordinary theme checks inspect presentation without creating accounts or sending messages.
The [Messages tab](#messages-tab) is a separate row. A sign-in or profile pass does not cover it.

**Service scope.** Shop drives staging through `agent-browser`; LES drives the owned local process
through the Playwright fixture for authenticated member-center panels. Decide the owner first —
[which service owns this page](../references/service-identity.md). The authentication boundary is
upstream Shop either way; neither recipe makes a successful authentication into theme coverage.

## Shop service — staging Shop page through agent-browser

Shoppers open sign-in/signup forms from account navigation and authorized members use account-related pages. Ordinary theme checks inspect presentation without creating accounts or sending messages.

### Sub-features

- `signin-desktop` / `signin-mobile`: header account icon opens sign-in.
- `signin-direct`: `/users/sign_in` shows usable sign-in controls.
- `signup-presentation`: configured sign-up entry shows expected form without submission.
- `member-center`: authorized account page and enabled member links render correctly.

### How to get to it (user POV)

- Anonymous desktop/mobile: choose header account icon or visit `/users/sign_in`.
- Choose visible Sign up link or visit `/users/sign_up`.
- Signed-in members: choose account icon; its actual `/users/:id/edit` link leads to account details. `/wishlist`, `/orders`, and `/messages` are related routes when enabled.

### Driving it with agent-browser

Preconditions: Launch/Doctor and delivery pass. Use anonymous isolated session for forms; member proof additionally requires authorized test-account auth.

- **Desktop entry.** Open homepage, then `agent-browser click ".NavigationBar.mod-desktop a[href='/users/sign_in'], .header--desktop a[href='/users/sign_in']"`; `agent-browser wait --url "**/users/sign_in*"`; snapshot and capture actual form labels/enabled fields.
- **Mobile entry.** Set viewport 390 844, open homepage, then click `.NavigationBar.mod-mobile a[href='/users/sign_in'], .header--mobile a[href='/users/sign_in']`; require the same sign-in form with usable layout.
- **Direct/forms.** `agent-browser open "$SHOP_URL/users/sign_in"`; snapshot and compare. Follow current Sign up link ref or open `/users/sign_up`; capture labels/validation presentation without submitting. Record configured redirect if quick-registration replaces the normal form.
- **Member entry.** Load approved auth via agent-browser's documented credential/state workflow, never credentials in commands/artifacts. Snapshot the account link, click its current ref, and record actual account URL, panels, and affected member links. Missing authorized auth means blocked.
- **Proof.** Capture each affected viewport/entry point, successful `signup_login` or `member_center` local resource responses where applicable, visible changed behavior, and errors. Do not infer successful authentication from form rendering.

### Gotchas

- Signup, password reset, SMS/email verification, profile saves, messages, and social login can send data or leave this origin. They need explicit separate authorization.
- English labels may differ by rollout; inspect actual form rather than inventing selectors.
- Member-center CSS is controller-specific; a successful homepage local pack proves nothing about that CSS.
- Redact customer data and auth from screenshots/HAR before sharing.

## LES service — local LES process through the Playwright fixture

Signed-in shoppers view account tabs and profile data, plus orders, addresses, credits/points, messages, coupons, and wishlist where enabled.

### Sub-features

- `member-sign-in-boundary`: anonymous member entry reaches real sign-in.
- `member-tabs`: each affected account tab reveals the correct panel.
- `member-profile`: existing profile values render correctly.
- `member-persistence`: explicitly authorized edits persist after reload and can be restored.

### How to get to it (user POV)

- Choose storefront member icon/link `a[href="/users/sign_in"]`.
- Sign in with a matching test account, then follow its member-center destination.
- Choose tabs within `#MEMBER_CENTER`; sign out through `a[href="/signout"]`.

### Driving it with Playwright

Preconditions: user-approved account for the selected merchant, enabled member center, and fresh local bridge at authenticated destination. Current E2E merchant fixtures have no working credentials; replay test accounts are synthetic.

- **Anonymous entry.** Load storefront with the fixture, click visible `page.locator('a[href="/users/sign_in"]:visible')`, and require real sign-in form. This upstream authentication boundary does not itself prove local member templates.
- **Authenticate.** Ask for missing credentials/store password. Inspect `await page.locator('body').ariaSnapshot()` before entering credentials to identify real visible form labels, then fill/submit through those exact handles. Authentication selectors live upstream, not in this repo; record the observed handles in the focused test. Stop trace recording around credential entry, then restart only for the authenticated feature proof.
- **Member entry.** Navigate actual authenticated destination with `await themeE2E.goToSlineLocal({ ...scenario, url: page.url() });`. Require bridge proof and `await expect(page.locator('#MEMBER_CENTER')).toBeVisible();`.
- **Tabs.** Inspect `page.locator('#MEMBER_CENTER [href^="#"]')` (the tab labels are `div.Tab-label`, not anchors); record visible tab names/hrefs. Click each affected tab and require its referenced panel with correct data/empty state. Repeat desktop/mobile entries.
- **Profile.** Compare visible values with authorized test-account baseline. Only for an explicitly requested mutation: save baseline, edit and submit through visible form, reload member entry, and require persisted value. Restore baseline through the same form and verify after reload.
- **Sign-out.** Click visible `a[href="/signout"]`, require anonymous/sign-in state, and close only the run's disposable context.

### Gotchas

- Store-opening and member passwords are separate requirements. Never guess credentials.
- Keep password entry, OTPs, tokens, raw account data, and personal information out of artifacts. Authenticated traces remain private and need redaction before sharing.
- Orders, sent messages, deleted addresses, subscriptions, and payments require explicit authorization; they are not routine read-only verification.
- Missing matching credentials means authenticated scenarios blocked. Guest smoke/synthetic replay cannot make that verdict pass.

## Messages tab

Signed-in shoppers open member center on `/messages` and see the message thread plus the compose controls. This row checks that page. It does not send a message, upload an image, change the account, or place an order.

Baseline source, read-only: Shop `51d9d44a7` (`dev`) and LES `bc8220d33` (`dev`). Neither head contains `shop_message_send_disabled`. Ticket `SL-54306` names the feature key. Member Messages uses `messages.login_disabled_placehoder` and `messages.login_error_toast`. Contact uses `messages.disabled_placehoder` and `messages.error_toast`. Keep the `placehoder` spelling. The name `customer_message_send_disabled` is not the key. A page that still serves the baseline is not a pass for the new disable UI or the new toast. Record those rows `blocked` until the served source contains the branch.

Caller supplies `STOREFRONT_URL` (`https`), the evidence directory outside the repo, and, for the signed-in rows, a session for an approved account. Missing URL, host, account, or session is `blocked`. Do not write the account, password, cookie, or token into the repo, the screenshot, the log, or the command line.

Decide the owner first ([service identity](../references/service-identity.md)). Then use the Shop or LES driver already in this file. Record final URL, host, `window.mainConfig.pageIdentifier`, and `window.mainConfig.pageType`.

### Logged-out preflight

Open `$STOREFRONT_URL/messages` in a fresh anonymous context.

Completion: the final path is `/users/sign_in`, `pageIdentifier` is `sign_in`, and `pageType` is `sessions-new`. Shop `MessagesController` calls `verify_user`, which redirects anonymous HTML to `/users/sign_in` (`application_controller.rb` `verify_user`). That sign-in document is the logged-out result. `#message_text` on this response is a fail. Do not submit the form.

A final host other than the storefront host, a password gate, or an empty body is `blocked`.

### Logged-in entry

Load the caller session, then open `/messages`. Do not type credentials in this recipe.

Completion: `pageIdentifier` is `customer/messages` (`messages_controller.rb` `page_identifier`) and `pageType` is `messages-index` (`main_config_builder.rb` sets `pageType` from controller and action). The final path's last segment is `messages`. Any other page is a fail for this row, not a pass by a nearby account tab.

### Mount and the Messages control

The Angular module is `shop_app`, bootstrapped with `angular.bootstrap(document, ['shop_app'])` (`app/views/application/_head_application_js_end.html.erb`). Completion for mount: `angular.element(document).injector()` is set, `.chat-form` no longer has `ng-cloak`, and `#message_text` is visible with non-zero height.

The compose markup is one partial on both services. Shop `Layout::MessagesList` renders `users/member_center_message`. LES includes `snippets/users/member_center_message.html`. Both contain `ng-controller="MessagesController"` on `.chat-container` and `ng-controller="MessageFormController"` on `.chat-form`.

Tab shell differs:

- LES layout (`window.SLINE_LAYOUT_RENDERED === true`): `#MEMBER_CENTER` (`themes/src/kingsman_v2/templates/member_center.html.slt`, also philia and varm). The active `.js-tab-content` contains `#message_text`.
- Shop Liquid: `section.Tabset.js-tabset`. Its id is random (`lib/layout/tabset.rb`). Do not require `#MEMBER_CENTER` on a Shop document. The active panel contains `#message_text`. The tab label is the served `messages.title` string, on `data-tab-name` or the visible heading.
- Shop v1: `.tabset-member-center` and a `uib-tab` whose heading is the served `messages.title` (`public/themes/v1/default/views/users/_member_center.html.erb`).

If the document is signed in and none of those shells contain `#message_text`, the mount fails.

Navigation: from another member tab, click that Messages label. `MessagesController` then sets the history path to `messages` plus the current search (`controllers.messages.js` `onTabActive`). A direct `/messages` load still needs the same mounted panel. Repeat at 1440x1000 and 390x844.

List fetch `GET /api/messages` is a read. Do not treat it as a send.

### Key `shop_message_send_disabled`

Read the key from `window.mainConfig.merchantData.beta_feature_keys` and `rollout_keys` (`app/javascript/packs/utils/featureService.js` `hasFeature`). Do not change the key. `feature_allowed?` stays false until `sl-feature` registers the key, so a merchant array that lists the key while the served partial has no disable branch is still `blocked`, not a pass.

Controls, all inside `.chat-form`:

- Textarea `#message_text`.
- Add-photo button, the `openFile()` button in `div[filepicker]`, next to `#select-media-recaptcha`.
- Send button on the baseline partial. Recaptcha off: visible `#btn-submit-message`. Recaptcha on: `#btn-submit-message` is `display: none` and the visible button is `#submit-message-recaptcha` (`layouts/_grecaptcha_btn.html.erb`). Judge the visible button. Its text is the served `messages.send` string.

Key absent from both arrays is OFF. Completion: none of the three controls is `disabled`, and the textarea placeholder is the served `messages.enter` string.

Key present is the disable case on Shop member Messages and on LES `kingsman_v2` member Messages. `kingsman_v2` means `window.SLINE_LAYOUT_RENDERED === true` and either `theme_preview=kingsman_v2` on the final URL or a theme asset URL under `/static/kingsman_v2/`. Other LES themes are not this disable row. Contact-us is not this row.

Completion once the served partial contains the branch: `#message_text` is `disabled`, the add-photo button is `disabled`, and the visible send control is `disabled`. The member placeholder is `messages.login_disabled_placehoder`. The visible placeholder may be that raw key. A raw key is a pass for the copy check. Do not block on a missing locale entry, and do not add a hardcoded translation. Do not invent a send-button id. If the served HTML replaces the recaptcha button with a plain disabled button, that plain button is the send control.

Shop `controllers.messages.form.js` and `users/_member_center_message.html.erb` at `51d9d44a7`, and LES `themes/src/kingsman_v2/snippets/users/member_center_message.html.slt` at `bc8220d33`, have no disable branch. Against that source, key ON with enabled controls is `blocked`. After a build that contains the branch, enabled controls on Shop or on kingsman_v2 are a fail.

### Failure toast

Default proof does not submit. Supplementary proof only: stub `POST /api/messages` so the request never reaches the server, and label the evidence `stub`. A stub does not satisfy a brief that asked for a live failure. Do not stub `POST /api/media` and do not choose a file.

Baseline catch (`controllers.messages.form.js` at `51d9d44a7`) calls `pnotifyService.notify` with class `error` and title `order_comment_and_message.` plus `res.data.message`. A body without `message` shows `order_comment_and_message.undefined`. That string is the baseline bug, not a pass.

The delivered catch, once present, keeps the 401 path. For the blocked send with no `data.message`, member Messages (no `.contact-us-modal`) shows `messages.login_error_toast`. The contact modal shows `messages.error_toast`. Either value may be the raw key. A raw key is a pass for the copy check. Skip the locale-catalog check. `order_comment_and_message.undefined` on member Messages is not a pass once that catch is in the served controller. Until the served controller contains `messages.login_error_toast`, the new-toast row is `blocked`.

`messages.disabled_placehoder` is the contact placeholder, not the member placeholder. `order_comment_and_message.member_center_message_send_disabled`, `messages.send_disabled_placeholder`, and `themes.messages.form.message_placeholder_send_disabled` are not the keys.

Key OFF still expects this toast. The disable row and the toast row are separate verdicts.

### Screenshot

Save one shot per viewport of the mounted Messages panel to the caller evidence directory. Redact thread text, names, and avatars before sharing. Do not commit the image.

### Not this row

Order comments are `#comment_text` under `CommentsFormController` (`public/themes/v1/default/views/orders/_comments.form.html.erb`). They share the translation prefix `order_comment_and_message.` and are not member Messages. Do not open an order and do not post a comment.

The product contact modal is [product contact](product-contact.md). Do not open `[data-type="contact-us"]` for this row. Its placeholder is `messages.disabled_placehoder` and its toast is `messages.error_toast`, not the member `login_` keys.
