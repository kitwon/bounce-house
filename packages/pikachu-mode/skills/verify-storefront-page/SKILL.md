---
name: verify-storefront-page
description: "Verify a storefront page. Shop templates use staging-dev-axi, with no local Shop app. LES themes use staging theme sync or the local dev-cookie bridge. LES local boot syncs the packs manifest from the staging storefront origin that serves /packs, and any non-200 chunk fails that refresh. A client app that never mounts is a verification failure even when the page looks correct. Use after a Shop template edit, an LES themes/ edit, or section widget parity across themes. Missing inputs stay blocked."
---

# Verify storefront page

Read [workflow contract](../go-pikachu/references/contract.md) before execution. Verification is read-only unless the current brief authorizes one named mutation. In managed mode, write the mutation plan into `result.md` and hand it to the supervisor. Do not apply it yourself.

Two services stay separate for delivery. Do not collapse them into one command. One shared acceptance set covers both: decide which service rendered the page from the served document ([references/service-identity.md](references/service-identity.md)), then run that service's recipe.

| Change | Path | Proves | Does not prove |
| --- | --- | --- | --- |
| Shop templates, views, locale files | `staging-dev-axi sync apply --file shop:<path>` | file bytes on every staging Shop pod after an authorized sync, and the rendered page only where that pod supplies the markup ([merchant-served templates](#shop-template-edits-staging-does-not-serve)) | LES theme source, Rails or Go deploys; a merchant page resolved from a stored layout bundle |
| Shop webpack CSS/JS | local asset server and `use_local_dev_server` cookie | browser loaded that local pack | a pod file change, or a local Shop app |
| LES `themes/src/**` | `staging-dev-axi sync` `--file les:<path>` | receipt bytes on the LES container | a Go deploy, a reload, or the rendered page |
| LES local edit | [les/scripts/run.sh](les/scripts/run.sh) plus the dev-cookie bridge | local LES plus the staging bridge | a deployed LES image; a closed memcached port does not block the staging route |
| Deployed LES, not the local edit | LES fixture `goToSlineStaging` | deployed Sline | the dirty worktree |

`staging-dev-axi` does not deploy LES Go or Rails. Those need their own authorized build and rollout. A copied file is not render proof. A healthy local process is not deploy proof.

Source coverage: [matrix.md](matrix.md). Storefront recipes for both services: [features/README.md](features/README.md). Section widgets, shared across themes with labeled exceptions: [features/section-widgets/README.md](features/section-widgets/README.md). Which service owns the page you are looking at: [references/service-identity.md](references/service-identity.md). A Shop storefront edit that can reach a custom-layout merchant: [principle-custom-layout-merchant](../principle-custom-layout-merchant/SKILL.md).

## Render mode

Pick one route. A block on one route leaves the other route open.

Shop has no local application. Template, view, and locale edits use [Shop file path](#shop-file-path). The webpack exception below is an asset server plus the `use_local_dev_server` cookie, not a Shop app. Syncing `app/views/**` copies those files only. It does not publish `sl-widgets` Liquid. A stored layout still needs the served HTML to show the edit before any browser check.

LES theme files under `themes/src/**` can take either route:

- **Staging sync.** Same five target options and the same plan, apply, and status exits as the Shop path. Pass `--file les:<path>`, `--les-root`, and `sync status --service les`. The LES copy root is `themes/src` only. `*.go` classifies as `needs_image` and is not a sync. The receipt path is `/src/.staging-dev-axi/receipt.json`. Exit 0 with `--verify-hashes` is byte proof. Plan follow-up `reload_unproven` means the served document must still show the changed theme source before screenshots. An unknown profile, account, region, context, namespace, or an access failure blocks this route only. Do not guess a namespace from a storefront host.
- **Local dev-cookie bridge.** [LES theme path](#les-theme-path). The bridge cookie is `use_sline_dev_server=true` ([service identity](references/service-identity.md)). `goToSlineLocal` is this route. `goToSlineStaging` is deployed Sline, not the worktree. No listener on `127.0.0.1:11211` blocks this route only. Do not start memcached from this skill. A missing Sprockets or packs manifest uses the download script in [LES theme path](#les-theme-path), with the storefront origin that serves `/packs`, then a restart of this run's process.

Section widget rows cite this section. They do not repeat the commands. A row covers one widget
where that theme's own file holds the same markers. Which theme owns the markup, the styling and the LES section file is
[section-widget theme applicability](features/section-widgets/README.md#across-themes). Applicability is not a live pass.

## Inputs

Caller supplies roots and the storefront URL. Do not bake a merchant host, account, cluster, or pod name into the command.

```sh
node skills/verify-storefront-page/scripts/check-inputs.mjs shop
node skills/verify-storefront-page/scripts/check-inputs.mjs les
```

Shop needs `SHOP_REPO_ROOT`, `STOREFRONT_URL` (`https`), and five target values: `AWS_PROFILE`, `STAGING_ACCOUNT_ID`, `AWS_REGION`, `STAGING_CONTEXT`, `STAGING_NAMESPACE`. LES local mode needs `LES_REPO_ROOT` and `STOREFRONT_URL`. `check-inputs.mjs les` does not check the five target values. The LES staging route needs those five as well, and a missing target blocks that route only. Missing or non-https input exits 2 with `verdict: blocked`. That result is not a storefront pass.

Set `SHOP_URL` or `VERIFY_URL` from `STOREFRONT_URL` for the recipes. Evidence goes in the caller-supplied directory, outside watched source trees.

## Shop file path

Read `staging-dev-axi <command> --help` before use. Every staging command gets all five target options. Preflight is read-only and comes first.

```sh
TARGET=(--profile "$AWS_PROFILE" --expected-account "$STAGING_ACCOUNT_ID" \
  --region "$AWS_REGION" --context "$STAGING_CONTEXT" --namespace "$STAGING_NAMESPACE")
: "${TASK:?Set the task or ticket identifier}"
staging-dev-axi preflight "${TARGET[@]}"
staging-dev-axi sync plan --file shop:<relative-path> --task "$TASK" \
  --shop-root "$SHOP_REPO_ROOT" "${TARGET[@]}"
staging-dev-axi sync apply --file shop:<relative-path> --task "$TASK" \
  --shop-root "$SHOP_REPO_ROOT" "${TARGET[@]}"
```

Preflight is slow, not stuck. A measured ready run returned `state: ready` with all 15 RBAC checks
allowed after about 38 s, and the tool prints only when it finishes, so a caller-side timeout
shorter than that yields no output and reads as a hang. The same command returns
`context_unavailable` in about 2 s when the environment really is wrong, so a silent long run is
not the failure signal. Give it a caller-side bound of at least 90 s. Read the duration as an
observation of this environment, not a latency budget to compare runs against.

`sync` is the default delivery for an eligible file, and it copies bytes through
the same upload engine. Shop syncable paths are `app/views/**` and `public/**`.
`app/javascript/**` and `app/assets/**` need a pack build. LES syncable paths are
`themes/src/**` on `--file les:`. Go source and anything outside that copy root
need an image. A mixed list exits 1 without writing. The apply line is a dry-run until `--apply`. Review the plan.
Managed mode stops there and records the plan, restore identity, and next owner.
Apply only when the brief authorizes that exact plan. Save the manifest id and the
returned task payload digest. `upload` and `restore` remain for an explicit
manifest workflow and update the same receipt; they are not a second delivery
path. Restore refuses a replaced pod or a destination that changed. Keep the
manifest and stop. Do not bypass the refusal.

Shop dev-mode can restart the shared deployment. Plan with
`staging-dev-axi dev-mode enable "${TARGET[@]}"`. Apply needs both `--apply` and
`--confirm-exclusive`, and only under an authorized quiet window. For views,
enable it before syncing: that restart discards copied files, and `sync apply`
refuses views while the runtime is not already enabled. Verification does not
enable it by default. Template render proof stays blocked until reload is
actually in effect.

Prove the bytes with the same retained expectation immediately before the render
or browser check and again after it:

```sh
: "${TASK:?}" "${TASK_PAYLOAD_DIGEST:?From the applied sync result}"
staging-dev-axi sync status --service shop --expect-task "$TASK" \
  --expect-task-payload "$TASK_PAYLOAD_DIGEST" --verify-hashes "${TARGET[@]}"
```

Exit 0 re-read every expected path on every current serving pod and is the file
half of acceptance. Exit 3 is receipt metadata only. Exit 1 is drift, a replaced
pod, or any state you cannot claim. A non-zero status after the page check is
`drift`, not acceptance. A ready receipt never proves the rendered page, and the
two reads do not cover a transient change between them.

Webpack CSS/JS stays on the local asset server plus the host-scoped `use_local_dev_server` cookie. That server is not a local Shop application. Browser launch: [references/browser.md](references/browser.md). Drive affected rows from the feature map at 1440x1000 and again at 390x844. Read-only diagnosis on a real iOS device or native Simulator reports its measured viewport instead and needs no upload or resolver input. Local pack proof needs the bundle URL, a successful response, and the visible change. Template proof needs the uploaded hash and the rendered change.

### Shop template edits staging does not serve

The PDP carousel markup is a Liquid template branch plus a custom element upgrade; the older
stylesheet ERB partial is empty at the current source, so an "ERB change" here means the template
and its rendered `<img>` attributes.

Prove the source, not a page: render the template in Ruby (`cd "$SHOP_REPO_ROOT" && bundle exec rspec spec/liquid/pdp_mobile_media_carousel_spec.rb`)
and label it render-path proof. Missing Ruby, gems or container is `blocked`; do not install them to
reach a render check, and do not describe the unshipped branch as deployed.

**A synced `app/views/**` file is not an activated template.** A merchant's PDP HTML is resolved
from that merchant's stored layout bundle
(`app/controllers/application_controller.rb:430-435` reads
`merchants/<merchant_id>/layout_components/bundle/<layout_bundle_tag || merchant_id>`), not from the
pod filesystem. Measured on one staging deployment: the pod file carried
`loading: 'eager', fetchpriority: 'high'` while the served HTML from that same pod had zero
`fetchpriority` and every image `loading="lazy"`. `sync apply` copies bytes and stops there;
activation is a bundle publication or a component refresh owned outside the Shop pod, and it needs
its own authorization named in the brief.

So verification reads the delivery path and then the served HTML: the pod bytes with `sync status`,
then the served document's markup. Attributes present in the pod file and absent from the served
HTML mean the merchant page comes from a bundle, and that template row stays `blocked` on the
activation step — not `failed` on the edit, and never `pass`. A page showing the old branch is
evidence about staging, never about the edit. After any authorized activation, re-read the served
HTML for the changed attribute before the browser check, and keep the three separate claims in
[the map's shared contract](features/README.md#shared-execution-contract) apart.

Do not submit orders, payments, email, SMS, or signup. A cart write needs its own authorization and a second user-facing view. Cleanup restores only this run's manifest, removes only this run's cookie, and stops only processes this run started. Keep evidence. Redact cookies, tokens, and customer data before sharing.

## LES theme path

Local route only. Staging `themes/src` sync is [Render mode](#render-mode). Run the helper, not a Shop upload:

```sh
VERIFY_URL="$STOREFRONT_URL" LES_REPO_ROOT="$LES_REPO_ROOT" \
  skills/verify-storefront-page/les/scripts/run.sh
```

The helper refuses a missing `https` `*.shoplinestg.com` URL, a missing tool, or an occupied port 9090. It does not kill the existing listener. It builds `cmd/web/main.go` into a disposable directory, starts that binary, and checks `GET http://localhost:9090/health_check` plus [les/scripts/doctor.sh](les/scripts/doctor.sh). Playwright copies land in `$LES_REPO_ROOT/tmp/verify-storefront-page` and evidence stays under `$LES_REPO_ROOT/tmp/theme-verification.*`.

`goToSlineLocal` is the local edit. `goToLiquid` is the reference. `goToSlineStaging` is deployed Sline, not the local edit. Use separate browser contexts. Smoke in `storefront.spec.ts` is a bridge and content check, not proof of an arbitrary theme edit. Add or reuse the mapped spec for the changed behavior. The spec also writes `baseline-desktop.png` and `baseline-mobile.png` for the same route with `sline=false`, in a second test so a Shop-side failure cannot hide the candidate evidence.

`varm` and `philia` render the body only: `theme_layout_allowed?` keeps the full layout for `kingsman_v2` (`app/helpers/sline_helper.rb:80-85`), so a local page for either theme is Shop's document with `#sline-dev-placeholder` content and neither `SLINE_RENDERED` nor `SLINE_LAYOUT_RENDERED` is set. Its layout baseline is the Shop render (`sline=false`); a missing `SLINE_LAYOUT_RENDERED` on those themes is not drift.

A missing Sprockets or packs manifest blocks only this local boot. The process panics with `asset pipeline manifest not loaded` or `webpacker manifest not loaded`, and the helper then reports that LES exited. Refresh the local bundle with the LES repo script, then restart only the process this run started.

The script is `$LES_REPO_ROOT/download-assets-from-staging.sh`. Its usage line is `./download-assets-from-staging.sh [stack-num] [key-path] [dest-dir] [store-origin]`. Four positional arguments, no flags. `store-origin` is the `https` origin that serves `/packs`, with no path. `STOREFRONT_ORIGIN` is the scheme and host of `STOREFRONT_URL`. Pass it so `public/packs/manifest.json` and the chunk list come from that deployed build. From the LES repo:

```sh
"$LES_REPO_ROOT/download-assets-from-staging.sh" "$STACK_NUM" "$KEY_PATH" "$LES_REPO_ROOT" "$STOREFRONT_ORIGIN"
```

Script defaults are stack `96`, key `~/.ssh/staging_private_key`, and dest `.`. Pass the stack number for the verified `ec-stg-N`. The default is not a host lookup. `dest-dir` is the directory that receives `public/`. Use `$LES_REPO_ROOT` so the process defaults apply: Sprockets glob `public/assets/.sprockets-manifest-*.json`, packs file `public/packs/manifest.json`. Set `ASSET_PIPELINE_MANIFEST_DIR` or `WEBPACKER_MANIFEST_PATH` only when those files sit somewhere else. Do not vendor the trees and do not write a manifest by hand. There is no default origin. Omit `store-origin` and the script only warns that the copied snapshot can name dead chunks. That run is not a finished refresh.

The script needs `kubectl`, a shop pod in `ec-stg-<stack-num>`, and the SSH key. It port-forwards that pod's port 22 to local port 8023, then copies `public/assets`, `public/packs`, and `public/fonts` from the pod path `/srv/www/shop`. It deletes each local subdirectory before the copy. With `store-origin` set, it replaces `public/packs/manifest.json` with the file from `<origin>/packs/manifest.json` and checks every chunk path that manifest names against the same origin. Any path that does not answer `200` exits non-zero and lists the paths. That is a failed refresh, not a completed copy. `no shop pod found in namespace`, `port-forward failed`, and `SSH connection failed` are script failures. `=== Done ===` is not the file check. Before restart, require one `.sprockets-manifest-*.json` under the assets directory and a `manifest.json` file under `public/packs`. An unknown stack, a missing key, or a non-200 chunk blocks this refresh only, not the staging theme-sync route.

The pod copy still supplies `public/assets`, `public/packs`, and `public/fonts`. With `store-origin` set, `public/packs/manifest.json` is the origin's manifest. Those files let local LES boot and resolve asset URLs. They are not the `themes/src` edit. A snapshot whose manifest names chunk paths the origin no longer serves is the failure this argument prevents. Each dead path answers `302` to `/` as `text/html`. The browser refuses to execute that response, the webpack vendor chunk never registers, and a client app such as the one-page-store cart never mounts. The page still looks correct.

After the restarted process answers `GET http://localhost:9090/health_check`, read the served candidate document for that edit before any screenshot. Baseline versus candidate at 1440x1000 and at 390x844 stays the visual check. A visual match does not prove the bundle works. Prove a client app booted by a mount that is present and has non-zero height, plus one real interaction. For the cart, the added item must appear in both the drawer and the on-page cart. A drawer update with an empty on-page mount is a failed boot.

Restart means stop the saved PID from this run, then run the helper again. The helper still refuses a listener it did not start. Do not upgrade Go or install dependencies unless they are missing and the brief allows that install. A stale `themes/dist` hides current source when `USE_SLINE_DEV_SERVER=true`.

Cleanup kills only the saved PID and deletes only that temporary binary. Keep screenshots, trace, and logs. Authenticated traces can hold personal data. Do not commit them.

## Evidence

Write `result.md` with the contract fields. Label `actual` only for commands that ran. A dry-run plan is not an applied upload and not a page pass. A missing fixture, rollout key, credential, or tool is `blocked`, not covered by a sibling row. Historical rows in the feature files are not this run's verdict.

Captain overrides that skip named Safari / native rows for one task: follow
[Captain task-specific exclusions](references/acceptance-order.md#captain-task-specific-exclusions).
Mark those matrix cells `skipped-by-captain`, keep prior receipts, and never treat the skip as a
Safari pass or as a change to the default matrix for other requests.

Feature behavior worth keeping: one carousel engine at a time; do not flip a merchant rollout key to force the other engine; mobile carousel actions are real pointer or touch, not injected DOM; member and checkout mutations stay blocked without authorization. A feature row is shared by both services; the service decides the driver, the selectors and the deploy proof, and a page whose owner is unknown is blocked.
