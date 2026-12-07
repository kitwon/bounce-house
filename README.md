# Bounce House

Agent skills and small tooling packages. The repository root is a workspace container, not a Pi package. Install individual packages under `packages/` to load their skills and extensions in Pi.

## Contents

| Location | Purpose |
| --- | --- |
| [package.json](package.json) | Workspace manifest and development scripts. The root publishes no Pi skills or extension code. |
| [packages/pikachu-mode](packages/pikachu-mode/README.md) | Pi skill package: the `go-pikachu` workflow entry, ten playbooks, six explicit workflow skills, retained companions, and 25 principle skills. |
| [packages/pikachu-mode/skills/go-pikachu](packages/pikachu-mode/skills/go-pikachu/SKILL.md) | The one workflow entry. Reads the request, resolves standalone or managed mode, and selects a playbook or workflow skill. |
| [packages/pikachu-mode/skills/go-pikachu/playbooks](packages/pikachu-mode/skills/go-pikachu/playbooks) | The workflow bodies: bug-fix, feature, investigation, and the other seven. |
| `packages/pikachu-mode/skills/<name>/SKILL.md` | Every published skill: workflow skills, retained companions, and principles. |
| [packages/pikachu-mode/skills/go-pikachu/references](packages/pikachu-mode/skills/go-pikachu/references/contract.md) | The authority contract, standalone and managed boundaries, and the scoped passes. |
| [packages/pikachu-mode/skills/go-pikachu/matrix.md](packages/pikachu-mode/skills/go-pikachu/matrix.md) | Activation table: every playbook, skill, pass, and worker brief with its rule and evidence case. |
| [packages/pi-tool-call-tidy](packages/pi-tool-call-tidy/README.md) | Pi TUI extension that folds tool calls into one-line rows. Loaded only when installed. |
| [packages/herdr-firstmate-themes](packages/herdr-firstmate-themes/README.md) | Herdr App theme pack with Ayu Calm light and dark themes, a pixel layout, mods, and a Neovim colorscheme. Installed with its own script. |
| [tests](tests) | Structure, routing, discovery, and evidence-check tests for the workflow package. |

The `go-pikachu` entry is user-invoked (`disable-model-invocation: true`), so it adds no always-loaded description. A request selects one playbook or workflow skill. The six workflow skills are `how`, `why`, `tdd`, `technical-writing`, `create-verification-skill`, and `maintain-verification-skill`; each loads only when the request or the selected body names it. `principle-custom-layout-merchant`, `principle-experience-first`, and `principle-prove-it-works` are the principles this distribution surfaces directly.

Synced from upstream `pstack` (`93b916d4a1e806507e22f4716b352fa91f2b227e`) under `packages/pikachu-mode`; the committed Safari, storefront, and PR companions are retained.

## Quick start

```text
/skill:go-pikachu Saving a draft sometimes drops the last paragraph — it worked last week.
/skill:go-pikachu Add a --dry-run flag to the deploy CLI that prints the plan and exits 0.
/skill:go-pikachu Explain where this request loses its timeout; cite source and leave code unchanged.
/skill:go-pikachu Use technical-writing for the commit message after the fix.
/skill:go-pikachu Plan storefront page proof for the changed Shop templates. Do not apply a staging write.
```

In standalone mode, the implementer delegates bounded slices and independent verification or review through `worker.md`, or records serial execution when no child runner is authorized.

Firstmate starts both prove-it-works roles with `/go-pikachu <result.md path>`. The implementer fills Why, How, and Evidences. The reviewer checks the assigned proof snapshot and appends a round under Reviewer verdict. Firstmate owns fleet allocation, status, publishing, and merge unless the brief assigns PR authoring.

## Install a package

Requires an installed Pi CLI. Checked against Pi 1.8.0.

```sh
pi install /absolute/path/to/bounce-house/packages/pikachu-mode --local
pi install /absolute/path/to/bounce-house/packages/pi-tool-call-tidy --local
```

`--local` writes the entry to `.pi/settings.json` in the current directory. Without it, Pi installs the package for the user. This repository commits no project Pi config, so running `pi` here loads nothing extra. `/reload` refreshes a session after edits.

The Herdr pack is not a Pi package. Launch Herdr once so its built-in Files and Changes mods exist, then install from the package folder:

```sh
cd packages/herdr-firstmate-themes
./install.sh --with-nvim --with-keys
```

Full options and verification steps are in the [Herdr pack README](packages/herdr-firstmate-themes/README.md).

## Development checks

```sh
pnpm test
```

Or run each suite on its own:

```sh
node --test tests/*.mjs
node --test packages/pi-tool-call-tidy/test/*.test.ts
node --test packages/herdr-firstmate-themes/tests/unit-check.mjs
```

The checks prove structure. Pi discovers 41 skills from `packages/pikachu-mode` and none from the repository root. The ten workflow bodies are playbooks, not skills. Every documented link resolves. The activation matrix maps every entry to a rule and a case. The evidence checker accepts and rejects its fixtures. The checks do not run a model, so a live `/skill:go-pikachu` transcript is outside them. Staging uploads, LES runs, Safari device control, and merchant page passes still need their own carried inputs and authorization.
