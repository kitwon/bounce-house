# Modal dialog and store stock list

Revamp PDP uses `<modal-dialog>` as the shared native dialog shell and `<store-stock-list>` to load
pickup stock only while that dialog is open. Original SSS keeps the Angular `$uibModal` /
`check-store-stock-button` path when the merchant enables store stock.

**Service scope.** LES is the subject and genuine SSS is the oracle; confirm the renderer with
[which service owns this page](../references/service-identity.md) before calling an Angular path
SSS or a `modal-dialog` path the revamp.

## Recipe

Revamp PDP uses `<modal-dialog>` as the shared native dialog shell and `<store-stock-list>` to load pickup stock only while that dialog is open. Original SSS keeps the Angular `$uibModal` / `check-store-stock-button` path when the merchant enables store stock.

### Sub-features

- `modal-shell`: Escape, backdrop click and close control dismiss the dialog; focus returns to the opener; page scroll lock engages while open.
- `stock-open-fetch`: opening the store-stock dialog triggers the stock request; closing cancels an in-flight request.
- `stock-sss-angular`: SSS oracle shows the Angular check-store-stock entry when the merchant seeds it. Missing merchant capability is blocked, never a fabricated pass.
- `stock-revamp-mount`: candidate `pdp_v2026` product-info markup includes `<modal-dialog data-store-stock-for=…>` wrapping `<store-stock-list …>` and registers both custom elements.

### How to get to it (user POV)

- On SSS, open a product that exposes the check-store-stock control and open it.
- On the candidate, open the same product through local LES with `pdp_v2026=true` and use the revamp control.

### Driving it with Playwright

Preconditions: owned LES, Doctor green, theme assets rebuilt so `modal-dialog` and `store-stock-list` register. Stock UI needs a merchant with pickup/store stock enabled on **genuine SSS** (`*.sss.shoplinestg.com`).

- **SSS oracle first.** On `*.sss.shoplinestg.com`, find a product whose Liquid page exposes `check-store-stock-button` or the Angular check-store-stock modal entry. Confirm final URL is that product (not a store-root redirect). Open the control; require the Angular modal content and a stock network request. Historical `ss12` examples (`jenniferslpaytw…/money-money` etc.) are not genuine SSS. On `vpos37.sss` (2026-10-21) fixture products `he`/`ball`/`test-1`/`哈哈哈`/`sl-46596-product-set` showed **zero** check-store-stock controls; `money-money` and `不上班` store-root-redirect — record **BLOCKED: missing genuine-SSS store-stock fixture** and stop the shopper-open row. Do not invent expected stock rows or substitute non-`.sss.` hosts.
- **Candidate mount.** When the oracle exists, drive the same product on local LES. Require `customElements.get('modal-dialog')` and `customElements.get('store-stock-list')`, the modal open only after the user control, and stock fetch only while open.
- **Dismiss.** Escape and backdrop click close the dialog; no stock POST/write. Read-only.
- **Render-path-only.** If shopper UI is blocked for missing seed but the source head renders the tags in product-info, you may record a labelled render-HTML presence check. That is not a shopper pass.

### Gotchas

- Contact form is still the Angular `$uibModal` path (`showMessageForm()`), not `<modal-dialog>`; a contact open does not prove store-stock.
- Legacy `product-form-legacy.js` keeps `$uibModal` with `keyboard: false` for the old path; do not require Escape parity against that legacy modal when testing the revamp shell.
- Products named in old staging notes are not oracles if they store-root-redirect on the merchant you can reach, or if the host is not `*.sss.shoplinestg.com`.
