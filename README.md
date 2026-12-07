# Bounce House

Agent skills and small tooling packages. The repository root is a workspace container, not a Pi package: install individual packages under `packages/` to load their skills and extensions in Pi. Running Pi in this repository loads `packages/pikachu-mode` and `packages/staging-dev-axi` through [.pi/settings.json](.pi/settings.json).

## Contents

| Location | Purpose |
| --- | --- |
| [package.json](package.json) | Root workspace manifest and `staging-dev-axi` bin (loads zero Pi skills at the root) |
| [.pi/settings.json](.pi/settings.json) | Project Pi config: loads `packages/pikachu-mode` and `packages/staging-dev-axi` while running Pi in this repository |
| [.no-mistakes.yaml](.no-mistakes.yaml) | Bounded `no-mistakes` pilot configuration (`test.instructions` and `review.path_instructions`) |
| [packages/pikachu-mode/skills/go-pikachu](packages/pikachu-mode/skills/go-pikachu/SKILL.md) | The one workflow entry. Reads the request, resolves standalone or managed mode, reads the matching playbook, and loads why, how, tdd, or technical-writing when that branch applies |
| [packages/pikachu-mode/skills/go-pikachu/playbooks](packages/pikachu-mode/skills/go-pikachu/playbooks) | The workflow bodies: bug-fix, feature, investigation, and the rest |
| `packages/pikachu-mode/skills/<name>/SKILL.md` | Workflow skills: how, why, tdd, technical-writing, create-verification-skill, maintain-verification-skill |
| [packages/pikachu-mode/skills/go-pikachu/references](packages/pikachu-mode/skills/go-pikachu/references/contract.md) | The authority contract, standalone/managed boundaries, and the scoped passes |
| [packages/pikachu-mode/skills/go-pikachu/matrix.md](packages/pikachu-mode/skills/go-pikachu/matrix.md) | Activation table: every playbook, workflow skill, pass, worker brief, and retained skill, its rule, and its evidence case |
| [packages/pikachu-mode/skills/verify-storefront-page](packages/pikachu-mode/skills/verify-storefront-page/SKILL.md) | Storefront verification for Shop templates, LES themes, and section widgets shared across themes |
| [packages/pikachu-mode/skills/principle-custom-layout-merchant](packages/pikachu-mode/skills/principle-custom-layout-merchant/SKILL.md) | Custom-layout (layout-engine) merchant triage before a Shop storefront edit |
| [packages/pikachu-mode/skills/principle-experience-first](packages/pikachu-mode/skills/principle-experience-first/SKILL.md) | Product, UX, or feature-scope tradeoff: choose user delight over implementation convenience |
| [packages/pikachu-mode/skills/principle-prove-it-works](packages/pikachu-mode/skills/principle-prove-it-works/SKILL.md) | After a task, before done: check the real artifact, not a proxy |
| [packages/pikachu-mode/skills/knock-off](packages/pikachu-mode/skills/knock-off/SKILL.md) | Check another worker's evidence package and PR body: `scripts/check-evidence.mjs` decides the facts, the agent judges the claims |
| [packages/pikachu-mode/skills/deslop](packages/pikachu-mode/skills/deslop/SKILL.md) | Remove AI-generated slop from the branch diff before review |
| [packages/pikachu-mode/skills/ios-safari-debugging](packages/pikachu-mode/skills/ios-safari-debugging/SKILL.md) | Safari debugging on iOS devices and simulators |
| [packages/pikachu-mode/skills/generate-widget-test-page](packages/pikachu-mode/skills/generate-widget-test-page/SKILL.md) | Page Builder widget test pages: reuse, schema-backed payloads, save, publish, and storefront proof |
| [packages/pikachu-mode/skills/show-me-your-work](packages/pikachu-mode/skills/show-me-your-work/SKILL.md) | Decision trail for long-running, unattended, or multi-phase work a human reviews after stepping away |
| [packages/staging-dev-axi](packages/staging-dev-axi/README.md) | Staging CLI and its public skill |

Synced from upstream `pstack` (`93b916d4a1e806507e22f4716b352fa91f2b227e`) under `packages/pikachu-mode`; the committed Safari, storefront, and PR companions are retained.

The root package is not a Pi package: installing it elsewhere loads no skills. Point Pi at `packages/<name>` instead.

## Run Pi in this repository

Requires an installed Pi CLI. Checked against Pi 1.5.2. Grant project trust when Pi asks.

```sh
pi
```

`.pi/settings.json` is committed, so nothing else is installed. `/reload` refreshes a session after edits. A package moved or added under `packages/` needs its own entry there; the discovery check enforces that.

## Install the staging CLI globally

The `staging-dev-axi` skill checks for its executable first and asks for this command when it is missing:

```sh
pnpm add --global git+ssh://git@ssh.bitbucket.org/starlinglabs/bounce-house.git
staging-dev-axi --version
```

## Load individual packages

Point Pi at the package directory you want to load:

```sh
pi install /absolute/path/to/bounce-house/packages/pikachu-mode --local
pi install /absolute/path/to/bounce-house/packages/staging-dev-axi --local
```

Install `packages/pi-tool-call-tidy` the same way to load its extension.

## Quick start

```text
/skill:go-pikachu Saving a draft sometimes drops the last paragraph — it worked last week.
/skill:go-pikachu Add a --dry-run flag to the deploy CLI that prints the plan and exits 0.
/skill:go-pikachu Explain where this request loses its timeout; cite source and leave code unchanged.
/skill:go-pikachu Use technical-writing for the commit message after the fix.
/skill:go-pikachu Plan storefront page proof for the changed Shop templates. Do not apply a staging write.
```

`go-pikachu` is user-invoked (`disable-model-invocation: true`), so it adds no always-loaded description. One request selects one workflow body. In standalone mode, the implementer delegates bounded slices and independent verification/review via `worker.md` (or records `serial` execution when no child runner is authorized). In `no-mistakes` managed mode, the implementer runs focused development checks, defers enabled `no-mistakes` Test and Review passes, and `no-mistakes` Test and Review each enter through `go-pikachu` in their assigned gate role without recursive pipeline invocation.

Firstmate starts both prove-it-works roles with `/go-pikachu <result.md path>`. The implementer fills Why, How, and Evidences. The reviewer checks the assigned proof snapshot and appends a round under Reviewer verdict. Firstmate owns fleet allocation, status, publishing, and merge unless the brief assigns PR authoring.

## Development checks

```sh
node --test tests/skills.test.mjs tests/discovery.test.mjs tests/intent-routing.test.mjs tests/knock-off.test.mjs
```

The checks cover the manifest, one published name per skill, the playbook and workflow-skill split, the activation matrix against the published set, link targets from every documented path, and Pi's own package loader. Loader output is discovery evidence, not a model run.

## What the checks prove, and what they do not

- **Static and discovery checks prove structure:** Pi discovers 41 skills from `packages/pikachu-mode` (the entry, workflow skills, retained companions, the 24 upstream principle skills, and `principle-custom-layout-merchant`) plus `staging-dev-axi` from `packages/staging-dev-axi`, and zero skills from the repository root. The ten workflow bodies are playbooks, not skills. Every documented link resolves. The matrix maps every entry to a rule and a case.
- **These checks do not run a model.** A live `/skill:go-pikachu` transcript is outside this package.
- **Neither proves live services.** Staging uploads, LES runs, Safari device control and storefront page passes still need their own carried inputs and authorization.
