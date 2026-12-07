# Workflow text notice

Entry (`go-pikachu`), [worker brief](../worker.md), playbooks, `how`, `why`, `tdd`, `technical-writing`, `create-verification-skill`, `maintain-verification-skill`, [unslop](unslop.md), [unslop skill](../../unslop/SKILL.md), [show-me-your-work](../../show-me-your-work/SKILL.md), the 24 upstream `principle-*` skills, and [benchmark checklist](passes/benchmark-checklist.md) copy [cursor/plugins pstack](https://github.com/cursor/plugins/tree/93b916d4a1e806507e22f4716b352fa91f2b227e/pstack) at `93b916d4a1e806507e22f4716b352fa91f2b227e` (MIT, Copyright (c) 2026 Lauren Tan). License: [MIT](https://github.com/cursor/plugins/blob/93b916d4a1e806507e22f4716b352fa91f2b227e/pstack/LICENSE).

## Upstream path mapping

- `SKILL.md` → `pstack/skills/poteto-mode/SKILL.md`
- `worker.md` → `pstack/skills/poteto-mode/worker.md`
- `playbooks/<name>.md` → `pstack/skills/poteto-mode/playbooks/<name>.md`
- `references/passes/benchmark-checklist.md` → `pstack/skills/benchmark-checklist/SKILL.md`
- `references/unslop.md` and `../unslop/SKILL.md` → `pstack/skills/unslop/SKILL.md`
- `../{how,why,tdd,technical-writing,create-verification-skill,maintain-verification-skill,show-me-your-work}/SKILL.md` and `../principle-*/SKILL.md` → matching `pstack/skills/<name>/SKILL.md`

## Local policy differences

- Entry name is `go-pikachu` instead of `poteto-mode`, and `references/contract.md` owns authority, standalone vs `no-mistakes` managed modes, `result.md` fields, and `passes/handoff.md`.
- Removed Cursor-only skills, passes, and model/effort/provider pins (`pstack-models.mdc`, `architect`, `arena`, `interrogate`, `babysit`, `shipping`, `orchestrate`, `figure-it-out`, `no-comments`, `typescript-best-practices`, and the upstream model-setup skill).
- Task-scoped delegation uses `worker.md` with explicit acceptance rows, allowed paths, owner, and excluded gate-owned work, omitting model, effort, and provider on every spawn and falling back to recorded `serial` execution when no authorized child runner exists.
- `no-mistakes` Test and Review gates run through `go-pikachu` without recursive pipeline invocation; `verify-storefront-page` keeps skill files read-only and routes drift to separate explicit `maintain-verification-skill` intake.
- Retained local companions (`verify-storefront-page`, `principle-custom-layout-merchant`, `ios-safari-debugging`, `pr`, `knock-off`, `deslop`, `generate-widget-test-page`) keep their local skills and paths.

The invocation target for a selected name is exactly one of, relative to the `go-pikachu` folder:

- `playbooks/<name>.md` for a playbook
- `../<name>/SKILL.md` for a workflow skill

Each body owns one directory. No name resolves to both.
