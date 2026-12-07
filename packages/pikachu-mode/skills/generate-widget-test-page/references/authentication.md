# Page Builder Authentication Reference

## Goal

Reuse a verified Admin or Page Builder session for the exact page this task needs. Page Builder API calls then use that same profile.

Read this file only when that session is missing or the page probe refuses it.

## Session

Do not read or write `~/.awesome-storefront-skills/admin-authenticate.json`. That file is not the session. File age is not proof.

Use `staging-dev-axi session` with the exact Admin or Page Builder URL, the mapped `--env`, and an account alias:

```sh
staging-dev-axi session status --url '<exact-admin-or-page-builder-url>' --env stg --account <alias>
staging-dev-axi session ensure --url '<exact-admin-or-page-builder-url>' --env stg --account <alias> --browser local
```

`status` does not open a window. `ensure` opens a headed login only when the profile is missing or expired. A person signs in there. The command closes its browser before it returns. The profile stays at `$TMPDIR/.staging-dev-axi/profiles/<env>-<account>`.

After `verified`, run Page Builder API calls with that profile:

```sh
agent-browser --session sda-<env>-<account> --profile "$TMPDIR/.staging-dev-axi/profiles/<env>-<account>" open '<exact-page>'
```

Do not start that browser while `session status`, `ensure`, `login`, or `close` is running for the same account. Run `session close` first if a previous command left a browser, and close this browser before the next session command.

`session login --ask-credentials` is for a terminal that person starts. If the command returns `tty_required` or `terminal_host_unknown`, stop and hand them the printed command. Do not ask for a password in chat, do not read Keychain or `pass` from this agent, and do not type into a terminal pane.

A verified result is for that url only. `url_not_mapped` and `route_unverified` mean this tool has not proven that host or path. Do not guess a sibling host.

## Admin API CSRF

Admin API writes such as `POST /api/admin/v1/{handle}/pages` and `PUT /api/admin/v1/{handle}/pages/{pageId}/draft` may require the CSRF token from the Admin document.

- Read it from `meta[name="csrf-token"]` when present.
- If the Admin DOM uses legacy meta tags, inspect meta tags and use the token paired with `authenticity_token`.
- Send it as `X-CSRF-Token`.
- Never print cookies or storage state while debugging CSRF failures.
- If the token is missing, stop. Do not retry the write with an old token.

## Completion Signals

`staging-dev-axi session status` is the check. It is complete only when that command returns `verified` for the requested url.

These are the page facts that command looks for:

- The requested Admin or Page Builder route rendered for the signed-in account.
- A Page Builder draft request for that page returns 2xx inside the page.
- A read-only account can still be verified. A missing create control is not an auth failure.

## Failure Handling

- `profile_missing` or `session_expired`: run `session ensure` for the same url and account.
- `identity_unverified`, `account_mismatch`, `merchant_access_unverified`, or `target_access_blocked`: stop and report that result. Do not treat the page as signed in.
- `401` or `403` from a Page Builder API: run `session ensure` once, then retry that API once.
- If the target page requires a merchant switch, use the Page Builder or Admin UI to switch merchant. Do not continue while merchant access is unverified.
