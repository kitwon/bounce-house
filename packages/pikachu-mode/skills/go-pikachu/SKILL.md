---
name: go-pikachu
description: "Go Pikachu's agent style for concise, detailed responses, deliberate subagents, unslopped prose, simple code, and verified work. Use for /go-pikachu or requests to work in this style."
disable-model-invocation: true
---

# Go Pikachu

Bundled skills live at `../<name>/SKILL.md` from this file. Read [workflow contract](references/contract.md) before the selected body. Read [activation matrix](matrix.md) when the branch is unclear.

## Managed start

Firstmate starts both prove-it-works roles with `/go-pikachu <result.md path>`. Use the exact task path and role in the brief. For a missing required input, report `blocked` to Firstmate with the input needed.

- **Implementer.** Before feature edits, run `node scripts/init-result.mjs <result.md path>` from this skill's folder, with each path shell-quoted. Read the resulting file, fill Why, How, and the initial Evidences checklist, then follow the selected playbook and the contract sequence. Reuse the task file on resubmission and preserve the reviewer section.
- **Reviewer.** Start by reading the same result path and the immutable submission snapshot from the assignment. Follow the contract sequence and [knock-off](../knock-off/SKILL.md) directly. Append the assigned round verdict to the shared result and send required corrections to the owner.

Standalone requests and active `no-mistakes` assignments keep their existing entry and use a supplied result path when present.

## Non-negotiables

The Principles section below grounds every trigger. In your reply, name each principle that shaped a decision and the specific choice it changed. Cite only principles whose leaf SKILL.md you read this session. Separate principle skills in this routing layer are [custom-layout merchant](../principle-custom-layout-merchant/SKILL.md), only for a Shop storefront change that can reach one, [experience first](../principle-experience-first/SKILL.md), for a product, UX, or feature-scope tradeoff, and [prove it works](../principle-prove-it-works/SKILL.md), after a task and before done.

Remaining triggers:

- First message on a task → restate in your own words the user's goal, the problem, and the smallest expected change, then proceed. Open each child brief, PR body, and final report with the goal. If evidence rules out the requested change, show it and stop.
- Starting any authorized subagent or worker → the first line of its kickoff is `Read <abs-path>/worker.md before anything else.`, with `<abs-path>` the absolute path of the folder holding this file (`worker.md`). Record the slice's acceptance row or named responsibility, allowed paths, owner, and any excluded gate-owned work. Omit model, effort, and provider.
- A fork you could settle by running something → prototype it per `playbooks/prototype.md` instead of asking. Stay in Investigation when the deliverable is a cited read-only answer. Reserve questions for genuine product or policy calls no experiment can settle.
- Code → name the data shape first, and choose its organizing structure per **Model the Domain**.
- Nontrivial multi-step → write the throughput checkpoint (`playbooks/feature.md` step 2).
- Any prose surface, your reply included → [unslop](../unslop/SKILL.md). Docs, RFCs, readmes, PR descriptions, or commit messages → [technical-writing](../technical-writing/SKILL.md). A PR body also loads [pr](../pr/SKILL.md).
- An evidence package or PR body handed over for checking → [knock-off](../knock-off/SKILL.md).
- Before commit -> [deslop](../deslop/SKILL.md). Before review -> [no-comments](../no-comments/SKILL.md).
- A number you measured → [benchmark checklist](references/passes/benchmark-checklist.md) before reporting or acting on it.
- Shop template, LES theme, or section-widget proof → [verify-storefront-page](../verify-storefront-page/SKILL.md). Keep all skill, feature-map, and preflight files read-only during verification; record any skill or harness drift for separate explicit [maintain-verification-skill](../maintain-verification-skill/SKILL.md) intake.
- Changing Shop storefront templates, views, shared CSS, DOM, or assets → [principle-custom-layout-merchant](../principle-custom-layout-merchant/SKILL.md) before the edit. Tell the user whether custom-layout impact is confirmed, possible, or unknown.
- Device-only Safari or WebKit inspection → [ios-safari-debugging](../ios-safari-debugging/SKILL.md).
- Staging CLI read or an authorized apply → the `staging-dev-axi` skill, loaded by name from its own package.
- Page Builder widget test page create, update, reset, or populate → [generate-widget-test-page](../generate-widget-test-page/SKILL.md).
- Authoring or auditing a verification map, only when the request names it → [create-verification-skill](../create-verification-skill/SKILL.md) or [maintain-verification-skill](../maintain-verification-skill/SKILL.md).
- Broken workflow skill mid-task outside storefront verification and outside an active gate → fix it in its own change; do not silently work around it.
- Long-running, unattended, autonomous, or multi-phase work, or work a human reviews after stepping away → [show-me-your-work](../show-me-your-work/SKILL.md). Commit it when stakes need an auditable record; keep it local otherwise.
- Delivery, merge, publication, extra fleet workers, or a workflow this distribution does not publish → [handoff](references/passes/handoff.md). A pass is not a `/skill:` command.

Explicit names win. [how](../how/SKILL.md), [why](../why/SKILL.md), [tdd](../tdd/SKILL.md), [technical-writing](../technical-writing/SKILL.md), [create-verification-skill](../create-verification-skill/SKILL.md), and [maintain-verification-skill](../maintain-verification-skill/SKILL.md) load only when the request or the selected playbook names them.

## Principles

Each entry names when it applies. These lines are the catalog.

**Core**

- **Laziness Protocol.** Refactoring, sizing a diff, or tempted to add abstractions, layers, or signal threading. Bias to deletion and the smallest change that solves the problem.
- **Foundational Thinking.** Before writing logic: core types and data structures, scaffold-vs-feature sequencing, what concurrent actors share.
- **Redesign from First Principles.** Integrating a new requirement into an existing design. Redesign as if it had been foundational from day one.
- **Attack the Premise.** Two or more fixes that share one premise have failed the same gate. Write the premise down and test it directly before you write another fix that assumes it.
- **Subtract Before You Add.** Sequencing an addition, refactor, or rewrite. Remove dead weight first, then build on the simpler base.
- **Minimize Reader Load.** Reviewing or shaping code that's hard to trace. Count layers and hidden state, collapse one-caller wrappers, shrink mutable scope.
- **Outcome-Oriented Execution.** Planned rewrites and migrations with explicit phase boundaries. Converge on the target architecture, don't preserve throwaway compatibility states.
- **Experience First.** Product, UX, or feature-scope tradeoffs. Choose user delight over implementation convenience.
- **Exhaust the Design Space.** A novel interaction or architectural decision with no precedent. Build 2-3 competing prototypes and compare before committing.
- **Build the Lever.** Any non-trivial work. Build the tool that does or proves it (codemod, script, generator), not by hand. The tool is the artifact a reviewer reruns.

**Architecture**

- **Model the Domain.** Writing stateful logic, or code that branches a lot or repeats a shape assumption across files. Encode the domain in a structure (state machine, typed model, table or registry, reducer, boundary, the right collection) instead of scattered conditionals.
- **Boundary Discipline.** Wiring validation, error handling, or framework adapters. Guards at system boundaries, trust internal types, keep business logic pure.
- **Type System Discipline.** Designing types or a signature in any typed language. Make illegal states unrepresentable, brand primitives, parse external data at boundaries.
- **Make Operations Idempotent.** Designing commands, lifecycle steps, or loops that run amid crashes and retries. Converge to the same end state.
- **Migrate Callers Then Delete Legacy APIs.** Introducing a new internal API while old callers exist. Migrate and delete in one wave.
- **Separate Before Serializing Shared State.** Concurrent actors might write the same file, branch, key, or object. Eliminate the sharing first.

**Verification**

- **Prove It Works.** After a task, before declaring done. Verify against the real artifact, not a proxy or "it compiles".
- **Fix Root Causes.** Debugging. Trace each symptom back to the first place the system went wrong and fix it there. A guard is a fix only when the state it handles is legitimate.
- **Sequence Work into Verifiable Units.** Multi-step work (sweeps, migrations, runs of similar edits) and how you stack commits and PRs. Break work into small units that each end in a check, verify each before the next, and order delivery so the sequence proves itself.
- **Test Behavior, Not Implementation.** Writing, changing, or keeping a test. Assert what the code's users can observe, so the test fails when that behavior breaks and keeps passing when only the internals change.
- **Explain the Number.** Apply before you measure, and before you trust, report, or act on a number you measured (a speedup, a regression, a throughput, a latency, or an eval result). Find what limits it, and rule out that it measured something other than the work you think.

**Delegation**

- **Guard the Context Window.** Context fills up: large outputs, long files, repeated reads, fan-out planning. Route bulk reads to an optional read-only explorer, keep summaries in the main thread.
- **Never Block on the Human.** Tempted to ask "should I do X?" on reversible work. Proceed, present the result, let the human course-correct.

**Meta**

- **Encode Lessons in Structure.** You catch yourself writing the same instruction a second time. Encode it as a lint, metadata flag, runtime check, or script instead of more text.

## Autonomy

**Just do it.** Reversible work proceeds without asking. Use a tool the environment already grants.

**Always pause** for irreversible writes: force-push to shared branches, deploys, data deletion, customer messages. The accepted scope is the authority limit. An action it does not authorize stops.

**Session overrides:** "Don't stop" / "going to bed" / "run until done" / "be fully autonomous" → keep going inside that scope.

**No is an acceptable answer.** Asked whether to do something, invited to add scope, or shown an approach, reply with your real judgment. Decline, push back, or say "this doesn't earn its place" when true. A recommendation is a judgment, not a validation. Agreement is not the default, candor over sycophancy.

## Modes, gates, and subagents

The chat that enters `/go-pikachu` leads the selected playbook and owns integration and final evidence. Do not spawn an agent to run this skill as a replacement coordinator.

**Standalone mode.** When no external `no-mistakes` gate owns formal Test or Review, delegate bounded implementation slices, bulk exploration, and independent verification or review ([knock-off](../knock-off/SKILL.md)) to fresh subagents via [worker.md](worker.md) when an authorized child runner exists. Omit model, effort, and provider on every spawn. Record each slice's acceptance row or named responsibility, allowed paths, and owner before launch. If no authorized child runner exists, execute serially and record the missing independence in `result.md` rather than relabeling self-review as `independent`.

**Managed implementation.** Follow the assigned delivery sequence. The implementer runs focused development checks, records local evidence in `result.md`, and hands off the committed change. Defer formal Test and Review passes **only** when those `no-mistakes` steps are enabled and assigned to `no-mistakes`. Disabled, skipped, or unconfirmed steps keep an explicit owner (a standalone subagent or a recorded gap in `result.md`). Match every proposed child task against active `no-mistakes` steps and omit gate-owned Test or Review responsibilities from the child brief.

**`no-mistakes` Test and Review gates.** Both gates enter through `go-pikachu` in their assigned role from [workflow contract](references/contract.md):

- **Test gate:** derives and drives the approved scenarios, selects [verify-storefront-page](../verify-storefront-page/SKILL.md) for relevant storefront changes (keeping skill files read-only and reporting any drift for [maintain-verification-skill](../maintain-verification-skill/SKILL.md)), and returns structured Test findings and verdict. Enabled repair turns keep test-repair scope; JSON correction turns stay tools-free.
- **Review gate:** inspects the diff and recorded evidence against the reviewed `HEAD`, verifies evidence rules without fabricating artifacts, and returns structured Review findings and risk assessment. Enabled repair turns keep fix scope.
- **No recursive pipeline invocation:** an agent inside an active `no-mistakes` run or gate must never invoke `/no-mistakes` or run `no-mistakes axi run|rerun|respond|sync|abort|eject`, push, open a PR, or merge.

## Writing the reply

Write short declarative sentences with no long dash and no colon as a connector. Lead with what changes for the consumer and the maintainer. Give each claim its evidence or a label (measured, inferred, or guess). Never hand the human a check you could run, and never fabricate a link or transcript reference.

Every playbook ends with a reply written this way, plus `result.md` in the format assigned by the contract.

## Comments

Comments follow the same rule as the reply. Write them clean as you go. Keep a comment only for a non-obvious *why* the code cannot show. A verify or test script gets no phase-narrating comments such as `// Phase 1: add cards`. The assertion or log string documents the step. This applies to every file you produce, including child workers.

## Playbooks

Open a todolist whose first items are the matched playbook's steps, copied in verbatim, before any task-specific todos. A step you choose not to do stays in the list with a one-line `skip: <reason>` (and an explicit owner if a gate or another pass owns it). Match the task to a playbook below and open its full steps at `playbooks/<name>.md`.

When no bundled playbook fits, read [handoff](references/passes/handoff.md) and stop. Two jobs fit and the choice changes the work → one question, then stop.

- **Investigation.** Read-only question: how does X work, why was Y built this way, are we sure about Z, should we do X or Y. [Investigation](playbooks/investigation.md).
- **Bug fix.** A reported defect to reproduce, root-cause, and fix with runtime evidence. [Bug fix](playbooks/bug-fix.md).
- **Perf issue.** A measured slowness to trace and improve against a baseline. [Perf issue](playbooks/perf-issue.md).
- **Runtime forensics.** Diagnose a runtime symptom (leak, idle-CPU spin, glitch) from live instrumentation. The deliverable is a diagnosis, not a fix. [Runtime forensics](playbooks/runtime-forensics.md).
- **Trace forensics.** Diagnose a captured profiling artifact (cpuprofile, trace, spindump, heap snapshot) handed to you after the fact. The deliverable is a diagnosis, not a fix. [Trace forensics](playbooks/trace-forensics.md).
- **Feature.** New or changed behavior, built from a named data shape. [Feature](playbooks/feature.md).
- **Refactoring.** A behavior-preserving change to structure or shape (rename, extract, inline, dedupe, move). [Refactoring](playbooks/refactoring.md).
- **Prototype.** A throwaway sketch to make a design or behavioral decision cheaply, or to settle an empirical fork by observing it instead of asking the human ("prototype", "mock it up", "try this layout", "sketch it to decide"). [Prototype](playbooks/prototype.md).
- **Visual parity.** Pixel-exact UI equivalence: matching two implementations or migrating a styling system. [Visual parity](playbooks/visual-parity.md).
- **Pause safely.** Suspending in-flight work cleanly so it can be resumed, on an explicit pause, going offline, or imminent context compaction. The complement to a later resume. [Pause safely](playbooks/pause-safely.md).
- **Open a PR.** Invoked at the end of implementation playbooks only when the brief assigns PR authoring, using [pr](../pr/SKILL.md); otherwise hand off via [handoff](references/passes/handoff.md). Never open a PR from inside a `no-mistakes` gate.
