# Workflow contract

Copy the fenced template into the supplied `result.md` when starting as a prove-it-works implementer. The rules below also govern standalone workflows and `no-mistakes` gates.

```markdown
# Result

## Why

<!-- Name the task or Story, the user need, the accepted scope, and the outcomes the review must cover. -->

## How

<!-- Explain what changed, where it changed, and why. Map each required outcome to the affected paths or references and to a row below. Record material differences, prerequisites, and restore steps where relevant. -->

## Evidences

### Source revision and dirty state

<!-- Record `head <full git rev-parse HEAD>, clean tree` or `dirty tree` with the changed paths. Record the full destination revision for the PR. -->

### Acceptance rows

| Row | Verdict | Required surface | Evidence class | Owner | Artifact | Observation or next action |
| --- | --- | --- | --- | --- | --- | --- |
| Workflow preflight | blocked | | | Firstmate | | Verify project mode, installed skill and tool versions, both role preflights, and required access. Link the preflight record. |
| Implementer start and acceptance plan | blocked | | | Implementer | | Record the invocation, scope, scenario rationale, prerequisites, and owners before feature edits. |
| Baseline and change coverage | blocked | | | Implementer | | Save relevant reference revisions, baseline behavior, and the mapping of requested outcomes to the diff and test rows. |
| Focused development checks | blocked | | | Implementer | | Save checks and exit codes for the changed paths. |
| PR and review request | blocked | | | Implementer and Firstmate | | Open one authorized PR. Save its URL, source and destination revisions, submitted PR description, request time, evidence snapshot, and reviewer assignment. |
| Full acceptance | blocked | | | Implementer | | Run the required scenarios at the agreed time. Add one row per scenario and record the tested revision, environment, observations, and actual artifacts. |
| Independent review and corrections | blocked | | | Reviewer and Implementer | | Link the review round and any findings, corrections, or resubmission. The reviewer records decisions below. |
| Required PR build | blocked | | | Firstmate | | Save the latest required native run ID and result for the accepted candidate. |
| AI review and bot findings | blocked | | | Firstmate and PR owner | | Save the required AI review status for the exact source revision and each relevant bot thread's disposition. |
| Rendered PR presentation | blocked | surface: rendered | | Reviewer and Firstmate | | For a UI change, the body embeds actual snapshots of the changed feature with links a reviewer can open. Read the description and its rendered HTML through `bitbucket-axi pr view <id> --json`, check them against the submitted body and revision, and confirm each inline image renders. A capture of the PR page is not required and is not feature evidence. Verify that it describes the accepted diff. |
| Manual landing handoff | blocked | | | Firstmate and landing authority | | Record the final readiness check and authorized landing handoff. Record the landing result in the task trace when it occurs. |

### Evidence log

<!-- Link durable artifacts. For each command, record what ran, exit status, and output path. For live checks, record the target, fixture, revision, and observed behavior. -->

### Evidence class

<!-- State actual or synthetic, then serial or independent. -->

### Verdict

blocked

### Blockers

<!-- Record missing prerequisites, who owns each one, and what clears it. Write `none` when clear. -->

### Next owner

Implementer

## Reviewer verdict

<!-- Reviewer appends one entry per submission. See the review round format in the workflow contract. -->
```

## Prove-it-works sequence

1. Firstmate verifies `prove-it-works` mode, installed versions, tool compatibility, and both role preflights. Firstmate assigns each managed start as `/go-pikachu <result.md path>`. The brief names the role. The review assignment also supplies the round, immutable submission snapshot, full source and destination revisions, and submitted PR description.
2. The implementer creates the supplied path from the template if absent before feature edits. For an existing file, reuse its contents. The implementer owns `## Why`, `## How`, and `## Evidences`. Edit those sections in place and preserve `## Reviewer verdict` verbatim. Keep evidence in the task directory or another authorized location.
3. The implementer records comparisons, baseline, implementation, and focused checks, then requests review on one PR under the assigned publication authority. With `after_request` timing, a preliminary submission can have open acceptance rows. The implementer runs full acceptance after the request and submits the completed evidence for review.
4. The independent reviewer reads the shared result and the assigned snapshot before review. Run [knock-off](../../knock-off/SKILL.md) against the snapshot and exact candidate. Check every applicable requirement against Why, How, the task or Story, the diff, and the real artifacts. Exercise behavior when the submitted proof leaves a gap. Inspect the rendered PR description and its links. Send each unsupported row to its owner with the observation, missing proof or correction, and the check that would clear it.
5. The reviewer appends a round under `## Reviewer verdict` in the shared result, preserving the implementer's sections and all earlier rounds. Firstmate assigns a new round for changed submitted evidence and keeps the same reviewer and PR across corrections. The reviewer revalidates affected rows against the new snapshot and revision. A replay of an assignment uses the existing round entry. Coordinate writes at handoff and reread the current shared file before editing.
6. Firstmate checks the current source and destination revisions, accepted evidence snapshot, rendered PR description, latest required native build, AI review status for the exact source, and relevant bot threads. A changed candidate, submission, or PR description requires current review. A superseded run requires current build proof. Hand off for manual landing only when every required readiness row passes. Keep the evidence and trace with the task or Story. The authorized landing owner records the outcome.

Each role records its actions in its task trace beside the evidence. Include UTC time, role, round and revision, action or decision, rationale, evidence or saved handoff, and outcome. Record Firstmate-owned and post-review outcomes in the trace and link them when available. Keep the submission verdict `blocked` while required downstream steps are pending. The reviewer can record a passing round once the implementer's acceptance evidence and the reviewer's checks pass. Firstmate owns the later readiness decision.

### Filling the checklist

- Use `pass` for an observed check, `fail` for a demonstrated gap, `blocked` for a missing prerequisite, and `inconclusive` when the observations do not settle the claim. Use `not applicable` for an optional row with a reason. A whole submission verdict of `pass` requires each applicable row to pass.
- Put one primary artifact in each passing row's Artifact cell. Use a local path (absolute or relative to the result or snapshot being checked) or an HTTPS URL. A path may be in backticks. Put supporting artifacts and the command, exit status, or observation in the evidence log. Inspect hosted artifacts during review. Preserve relative links when saving snapshots. Redact credentials and customer data before capture.
- An optional Required surface cell names `surface: live`, `surface: deployed`, or `surface: rendered`. An optional Evidence class cell names `class: actual` or `class: synthetic` and overrides the default evidence class for the row. A pass on a named surface requires actual evidence. A check is `independent` only when a session other than the author ran it at that revision.

### Review round format

Append a `### Round <number>` heading, reviewer identity, full reviewed source revision, destination revision, immutable submitted snapshot path or identifier, and overall verdict. Add one row per applicable acceptance claim using `| Row | Verdict | Artifact checked or independent check | Finding or follow-up owner |`. Use `pass`, `fail`, `blocked`, or `inconclusive` and state what clears any open row. Cite saved output for independent checks. Record the reviewer decision in the shared file and preserve the assigned snapshot.

## Authority

The current Firstmate brief, caller kickoff, or active `no-mistakes` gate assignment is authoritative. Firstmate owns fleet allocation, lifecycle, actual task status, the review and publishing path, and merge unless the brief explicitly assigns publication.

Resolve mode from the brief or active gate context before acting:

- **Planner:** write `plan.md` and stop.
- **Standalone:** no external gate owns formal Test or Review. Execute authorized reversible work in this session, run focused development checks, and delegate independent verification and review (`knock-off`) to fresh subagents via [worker.md](../worker.md) when an authorized child runner exists. If no authorized child runner exists, run serially and record the missing independence in `result.md`.
- **Managed implementer:** Firstmate or an active pipeline orchestrates delivery. Implement the assigned slice, run focused development checks, and record evidence in `result.md`. Defer formal Test and Review passes **only** when those `no-mistakes` steps are enabled and assigned to `no-mistakes`. Keep disabled, skipped, or unconfirmed steps explicitly owned in `result.md` so required coverage never disappears. Exclude gate-owned Test and Review responsibilities from any child implementer brief.
- **Managed gate (`no-mistakes` Test):** running inside the `no-mistakes` Test step. Derive and drive only the approved/proportionate scenarios for the candidate revision, selecting `verify-storefront-page` when storefront paths changed. Keep all skill, feature-map, and preflight files read-only; if verification finds skill, map, or harness drift, record the feature, route, source revision, mismatch, and evidence in structured Test `findings` and `testing_summary` (or `result.md` outside `no-mistakes`) for separate explicit `maintain-verification-skill` intake. Return structured Test findings and verdict (`go`, `no-go`, `inconclusive`, `no-surface`). An enabled Test repair turn stays within test-repair scope and re-runs only the failing scenario. A JSON schema-correction turn stays tools-free and returns only corrected JSON.
- **Managed gate (`no-mistakes` Review):** running inside the `no-mistakes` Review step. Inspect the diff and recorded evidence against the exact reviewed revision (`HEAD`). Check evidence class and revision binding without fabricating artifacts or editing files. Return structured Review findings (`ask-user`, `auto-fix`, `no-op`), `reviewed_paths`, and risk assessment. An enabled Review repair turn stays within fix scope for legitimate findings.

**Stock `no-mistakes v1.106.1` compatibility.** A host repository integrates with stock `no-mistakes v1.106.1` (`5732d1e`) through `.no-mistakes.yaml` on its trusted default branch (`test.instructions` and bounded `review.path_instructions`), requiring no modified binary or custom hook: `test.instructions` reaches Test evidence and Test repair turns while staying omitted from JSON-only schema correction; `review.path_instructions` reaches the Review reviewer turn when changed files match its configured globs (`packages/pikachu-mode/**`, `tests/**`) and does not reach the Review fixer turn or unmatched paths; skill files read by repo-relative path during a step come from the checked-out worktree.

**No recursive pipeline invocation.** An agent inside an active `no-mistakes` run or managed gate (`NO_MISTAKES_GATE` or a Test/Review prompt) must never initialize, start, reattach, rerun, respond to, synchronize, abort, eject, or invoke `/no-mistakes` or `no-mistakes axi`, and must never push, open a PR, or merge.

**Delegation contract.** Before spawning any authorized child worker, record the slice's acceptance row or named responsibility, allowed paths, owner, and any excluded gate-owned responsibilities. Start the child kickoff with `Read <abs-path-to-go-pikachu>/worker.md before anything else.` and omit model, effort, and provider. Integrate disjoint edits and verify the combined head.

A second pass in the same session is **serial** isolated-role execution. It is not an independent agent, a fresh context, or independent validation. When a check requires independence and no fresh authorized session exists, record that gap. Do not relabel self-review.

Missing access, input, or authority is `blocked`. Do not invent the missing piece. A product, destructive, or irreversible choice stops for the supervisor or user.

## Legacy evidence

Standalone work and older callers can keep their `result.md` format. Use the supplied path when present. Otherwise use `result.md` in the authorized artifact directory. Keep the reviewer verdict in `verification.md` for this format. `no-mistakes` gates return their assigned structured output.

The legacy result includes these fields.

- task and accepted scope
- source revision (`git rev-parse HEAD`) and dirty state
- acceptance rows: `| row | verdict | note |`. The third cell is a note, unless it declares the surface the row must see as `surface: live`, `surface: deployed`, or `surface: rendered`. Without that declaration the row is a narrow claim. An optional fourth cell, `class: actual` or `class: synthetic`, states that row's own evidence class and overrides the result's class for that row.
- evidence: command, exit, and path
- evidence class: `actual` or `synthetic`; `independent` or `serial`
- verdict: `pass`, `fail`, `blocked`, `inconclusive`, or `not applicable` for an acceptance row that does not apply
- blockers
- next owner

A legacy checker records its verdict in `verification.md` and preserves the producer's `result.md`.

- verifier: the session that ran the check, and whether it is `independent` or `serial` to the author
- revision checked: `git rev-parse HEAD` of the verified tree, beside its clean or dirty state
- result checked: path to the producer's `result.md`
- rows: `| producer row | verdict | evidence | class | note |`, one row per producer acceptance row under check
- verdict
- blockers
- next owner

`fail`, `blocked`, and `inconclusive` are not `pass`. A row cannot be `pass` on synthetic evidence when its surface cell names `live`, `deployed`, or `rendered`: the row's own `class:` cell, else the result's class, is what counts, so that pair is a contradiction rather than a narrow claim. A changed source revision invalidates checks. Name the leaf file below only when this workflow produces it: `how.md`, `why.md`, `plan.md`, `design.md`, `performance.md`, `investigation.md`, `prototype.md`, `refactor.md`, `visual-parity.md`, `forensics.md`, `trace-analysis.md`, `maintenance.md`, `resume.md`, `verification.md`, `decisions.tsv`.

Use the legacy result path and revision for standalone verification. The checker writes its own rows and `no-mistakes` gates return their pipeline findings.

Once the pull request exists, its `AI Code review` pipeline reports on it. The session that opened or updates that pull request answers or resolves each AI Bot comment, or records why it stays open. The authority limit above still holds: a managed worker does not answer findings it was not given authority over. It passes them to the owner as open rows. The reviewer reads the body as rendered: the authenticated API's server-rendered HTML proves the description and that each inline feature image is embedded, while a task-owned browser proves what a viewer sees when a visual check is explicitly approved. A screenshot of the pull request page is never required and never proves the changed feature.

## Passes

Unselected workflows are not playbooks. Read the matching file in `passes/` and do that scoped pass, or use `passes/handoff.md` for delivery, publication, merge, extra workers, or a workflow this distribution does not publish. The pass files live here, in the entry skill, even when the selected body is a standalone workflow skill. Naming a pass is not a `/skill:` command. A transcript must show the file was read.
