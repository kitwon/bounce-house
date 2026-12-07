# Product contact form

On a `pdp_v2026` product page, a shopper who cannot buy through the cart opens a message form,
picks a country, enters a phone number, and sends the message. At LES `dev` the native
`<contact-form>` is **not merged**. It exists only on `feature/sl52742-contact-web-component`, and
the shipped click path is the Angular `showMessageForm()` / `$uibModal` `contact-us-modal`. The rows
below are blocked until that branch merges.

**Service scope.** LES is the subject and genuine SSS is the oracle; `pdp_v2026=true` selects the
revamp template only when LES renders the page —
[which service owns this page](../references/service-identity.md).

## Recipe

On a `pdp_v2026` product page, a shopper who cannot buy through the cart opens a message form, picks a country, enters a phone number, and sends the message. On the unmerged branch the form is the `<contact-form>` web component opening
`<modal-dialog>`. On `dev` `showMessageForm()` opens the Angular `$uibModal` instead.

### Sub-features

- `contact-gate`: the message control appears only when the revamp buy-actions template chooses it (payment not ready, hidden price, or not orderable without back-in-stock). A normal purchasable product shows Add to Cart instead. The form markup still renders under `pdp_v2026`.
- `contact-open` (blocked at LES `dev`): on the merged branch the visible `[data-type="contact-us"]` control calls `contact-form.open` and the native `<dialog>` inside `modal-dialog` opens. On `dev` the control calls the Angular `showMessageForm()`. No `/api/messages` request fires on open.
- `contact-countries`: the country `<select name="country">` fills from `intl-tel-input` 18.2.1. Blocked countries from `mainConfig.defaultBlockedSmsCountries` stay out. Count the options; do not assume the first option is the visitor country.
- `contact-guest-phone`: a guest number is checked with `libphonenumber-js` before submit. Invalid input shows `data-contact-error` and does not POST.
- `contact-submit`: a valid submit POSTs JSON to `/api/messages` with `sender_mobile` and `country_calling_code`. Do not drive this without explicit approval. It writes a merchant message.
- `contact-signed-in`: a signed-in shopper sends the saved mobile and calling code and cannot edit them. Needs a real member session.

### How to get to it (user POV)

- Open a real product with `pdp_v2026=true` through the local bridge.
- When the product is not directly purchasable, use the message button in `<buy-actions>`.
- Otherwise the form is in the page but the button is hidden. Opening it needs the component `open()` path, which is not the shopper click. Label that path separately.

### Driving it with Playwright

Preconditions: owned LES, Doctor green, theme assets rebuilt so `/static` serves the bundle that defines `contact-form`. Genuine SSS host only (`*.sss.shoplinestg.com`). Pinned SSS oracles (2026-10-21): message-button product `https://vpos37.sss.shoplinestg.com/products/%E5%93%88%E5%93%88%E5%93%88?sline=false&theme_preview=kingsman_v2&pdp_v2026=true` (hidden price → visible `MESSAGE` / `[data-type="contact-us"]`); purchasable control `https://vpos37.sss.shoplinestg.com/products/he?sline=false&theme_preview=kingsman_v2` (no contact-us). `ss96`/`doreenstorefront*` receipts are not SSS baselines.

- **Purchasable page.** `goToSlineLocal` / Playwright fixture on a purchasable SSS product (`he`). Require `customElements.get('contact-form')` on the candidate, and zero visible `[data-type="contact-us"]` when Add to Cart is the shopper path.
- **Message-button product.** On the hidden-price SSS product above, require a visible `[data-type="contact-us"]`. Click it (shopper path). Require the inner `dialog` showing; no `/api/messages` POST on open.
- **Open without button.** Call `open()` only when no visible message button exists, and say so. `modal-dialog` itself does not mirror the `open` attribute.
- **Countries.** Read `select[name="country"] option` after open. Count options; do not assume the first option is the visitor country. Treat a wrong selected country as a product failure, not a skill skip.
- **Do not submit.** Leave name, email, phone, and message empty. Assert no POST whose URL contains `/api/messages`.

### Gotchas

- `contact-form` moves no nodes, but `modal-dialog` appends itself to `document.body` on connect. After that, `contact-form.querySelector('dialog')` is empty. Query `document.querySelector('dialog')` or the moved `modal-dialog`.
- Legacy PDP keeps the Angular `.js-btn-contact-us` path. This feature is the `pdp_v2026` component only.
- Signed-in submit and guest submit both persist a message. Blocked without separate approval.
- Country order is visitor country, then preferred SMS countries, then the rest (`contact-form.ts`). A UI that selects Albania on an English staging shop is drift from that rule until source says otherwise.
