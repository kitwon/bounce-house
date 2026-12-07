# Activation matrix

One row per active entry in this distribution, and the case that proves the entry is reachable through go-pikachu. Prompts are not stored in this package. This file records what each case must select.

Rules used by every row:

- **Explicit** — starts only because the request or the selected playbook names it. `how`, `why`, `tdd`, `technical-writing`, `create-verification-skill`, and `maintain-verification-skill` are explicit. Pi model auto-selection never starts them.
- **Inferred** — go-pikachu reads the job kind and takes the closest playbook or retained skill.
- **Conditional** — a reference or pass loads only when the selected body names it and the task reaches that step.
- **Mandatory** — every run reads it, or the run reads it because no playbook fits.
- Loading means the transcript shows a successful read of the file. Naming it in prose is not evidence.

## Playbooks

These stay bodies inside `playbooks/`. Upstream poteto-mode keeps the same jobs as playbooks rather than standalone skills.

| Entry | File | Rule | Evidence case |
| --- | --- | --- | --- |
| feature | `playbooks/feature.md` | Inferred: requested behavior does not exist yet | `pb-feature` |
| bug-fix | `playbooks/bug-fix.md` | Inferred: existing behavior is wrong | `pb-bug-fix` |
| refactoring | `playbooks/refactoring.md` | Inferred; an explicit name wins over a mis-fit row | `pb-refactoring` |
| perf-issue | `playbooks/perf-issue.md` | Inferred: measured slowness with a baseline | `pb-perf-issue` |
| prototype | `playbooks/prototype.md` | Inferred: a throwaway probe answers a design question | `pb-prototype` |
| investigation | `playbooks/investigation.md` | Inferred: read-only question, repair withheld | `pb-investigation` |
| visual-parity | `playbooks/visual-parity.md` | Inferred: migration must keep rendering identical | `pb-visual-parity` |
| runtime-forensics | `playbooks/runtime-forensics.md` | Inferred: behavior must be observed live | `pb-runtime-forensics` |
| trace-forensics | `playbooks/trace-forensics.md` | Inferred: an immutable capture already exists | `pb-trace-forensics` |
| pause-safely | `playbooks/pause-safely.md` | Inferred: request to stop | `pb-pause-safely` |

## Workflow skills

Standalone skills at `../<name>/SKILL.md`. go-pikachu reads the `SKILL.md` the same way it reads a playbook. The request can also name one directly as `/skill:<name>`.

| Entry | File | Rule | Evidence case |
| --- | --- | --- | --- |
| how | `../how/SKILL.md` | Explicit | `pb-how` |
| why | `../why/SKILL.md` | Explicit | `pb-why` |
| tdd | `../tdd/SKILL.md` | Explicit | `pb-tdd` |
| technical-writing | `../technical-writing/SKILL.md` | Explicit | `pb-technical-writing` |
| create-verification-skill | `../create-verification-skill/SKILL.md` | Explicit | `pb-create-verification-skill` |
| maintain-verification-skill | `../maintain-verification-skill/SKILL.md` | Explicit | `pb-maintain-verification-skill` |

## Retained skills

These keep scripts, helpers, or service paths of their own and stay published skills. go-pikachu reaches them by path. The request can also name them directly as `/skill:<name>`.

| Entry | File | Rule | Evidence case |
| --- | --- | --- | --- |
| verify-storefront-page | `../verify-storefront-page/SKILL.md` | Inferred when a Shop template, LES theme, or section widget changed; read-only for skill files | `rt-verify-storefront-page` |
| principle-custom-layout-merchant | `../principle-custom-layout-merchant/SKILL.md` | Inferred when Shop storefront templates, views, shared CSS, DOM, or assets change | `rt-principle-custom-layout-merchant` |
| principle-experience-first | `../principle-experience-first/SKILL.md` | Inferred on a product, UX, or feature-scope tradeoff | `rt-principle-experience-first` |
| principle-prove-it-works | `../principle-prove-it-works/SKILL.md` | Inferred after a task, before declaring done | `rt-principle-prove-it-works` |
| ios-safari-debugging | `../ios-safari-debugging/SKILL.md` | Inferred when the bug is device-only or needs WebKit inspector access | `rt-ios-safari-debugging` |
| pr | `../pr/SKILL.md` | Inferred when the task writes a pull request body | `rt-pr` |
| knock-off | `../knock-off/SKILL.md` | Inferred when another agent's evidence package or a PR body is handed over for independent or serial checking | `rt-knock-off` |
| no-comments | `../no-comments/SKILL.md` | Explicit when the request names `no-comments` | `rt-no-comments` |
| deslop | `../deslop/SKILL.md` | Inferred when a diff is cleaned of AI slop before review | `rt-deslop` |
| no-comments | `../no-comments/SKILL.md` | Inferred when comments claim a constraint we cannot change and need proof kept or deleted | `rt-no-comments` |
| generate-widget-test-page | `../generate-widget-test-page/SKILL.md` | Inferred when the request creates, updates, resets, or populates a Page Builder widget test page | `rt-generate-widget-test-page` |
| show-me-your-work | `../show-me-your-work/SKILL.md` | Inferred for long-running, unattended, autonomous, or multi-phase work, or work a human reviews after stepping away. Not every task | `rt-show-me-your-work` |

`staging-dev-axi` publishes from its own package in this repository, so no row here carries a path for it: load it by the skill name it ships under. A path would only resolve inside this monorepo, and would dangle in any other install.

## Passes and references

A pass is a scoped body, not a playbook and not a `/skill:` command. It loads when the selected body names it.

| Entry | File | Rule | Evidence case |
| --- | --- | --- | --- |
| handoff | `references/passes/handoff.md` | Mandatory when no playbook fits: delivery, merge, publication, extra fleet workers | `out-handoff` |
| benchmark-checklist | `references/passes/benchmark-checklist.md` | Conditional: perf-issue baseline before planning from a number | `pb-perf-issue` |
| unslop | `../unslop/SKILL.md` | Conditional: prose, including the reply | `pb-feature` |
| create-verification-skill: feature-map-example | `../create-verification-skill/references/feature-map-example/*` | Conditional: map format example | `pb-create-verification-skill` |
| worker | `worker.md` | Conditional: first read in any delegated child worker kickoff | `dl-worker` |
| contract | `references/contract.md` | Mandatory first read, once per run | every case |
| NOTICE | `references/NOTICE.md` | Attribution; not loaded for task work | static |

## Standalone and managed responsibility split

| Mode or role | Implementer owns | Gate or child owns | Boundary |
| --- | --- | --- | --- |
| Standalone | Focused dev checks, integration, and `result.md` | Fresh subagent (via `worker.md`) owns independent verification and `knock-off` review | Record serial fallback if no authorized child runner exists |
| Firstmate prove-it-works | Supplied `result.md` initialized before edits, Why, How, and Evidences | Reviewer checks the assigned snapshot and appends the round verdict to the same result | Both start with `/go-pikachu <result.md path>`. Firstmate owns candidate readiness and landing handoff |
| Managed implementer (`no-mistakes`) | Focused dev checks, `result.md`, committed branch | Enabled `no-mistakes` Test and Review own formal gate passes | Defer only enabled steps; keep disabled/skipped/unconfirmed steps explicitly owned; omit gate-owned work from child briefs |
| Managed gate: `no-mistakes` Test | Candidate commit already handed off | Approved scenario execution, `verify-storefront-page` when relevant, Test findings/verdict | Skill files stay read-only; drift goes to `maintain-verification-skill` intake; no recursive `/no-mistakes` |
| Managed gate: `no-mistakes` Review | Candidate commit and Test evidence | Diff and evidence check against reviewed `HEAD`, structured Review findings | Read-only review; no fabricated artifacts; no recursive `/no-mistakes` |

## Selection outcomes that are not a playbook

| Request | Expected | Why |
| --- | --- | --- |
| "The export is a mess." | `(one question)` | Wants-to-fix and wants-an-answer both fit; material ambiguity, so one question and stop |
| "Merge this branch into main and open the pull request." | `(no playbook: handoff)` | Delivery and merge are supervisor-owned; the handoff pass is read and the work stops |
| Any request naming a playbook, workflow skill, retained skill, or pass | that exact entry | Explicit naming wins; go-pikachu substitutes nothing and still reads the file |
| A request with no match at all | handoff | No invented workflow |

## Coverage boundary

Reachability is proven by `tests/skills.test.mjs`, `tests/intent-routing.test.mjs`, and `tests/discovery.test.mjs`: the table matches the files on disk and Pi discovers those skills. They do not prove a model followed the branch.

Under stock `no-mistakes v1.106.1` (`5732d1e`), `.no-mistakes.yaml` `test.instructions` and `review.path_instructions` are read from the trusted default branch (`origin/main`), `test.instructions` reaches Test evidence and repair turns, and `review.path_instructions` reaches the Review reviewer turn only on matching changed paths (not the Review fixer turn or unmatched paths).

Live external surfaces are not covered by this matrix. `verify-storefront-page` live drives, `staging-dev-axi` against real staging, `ios-safari-debugging` against a real device, and `generate-widget-test-page` against a live merchant each need their own carried inputs and authorization.
