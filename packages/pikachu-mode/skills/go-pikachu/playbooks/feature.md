### Feature

**You own the design. Plan, review, verify.** Delegate bounded disjoint slices via [worker.md](../worker.md) (omitting model, effort, and provider) when an authorized child runner exists, or implement serially in this session. Stay in the lead.

1. Trace the affected subsystem (`how` when requested).
2. Write the throughput checkpoint as four todo items. A dimension that genuinely does not apply (single file, no fan-out) keeps its item with `n/a: <reason>` rather than being dropped:
   - **Blocking first steps.** Gates run before later work.
   - **Independent workstreams.** Disjoint files, services, or layers can run in parallel. Shared writes serialize.
   - **Shared mutable state.** Default to splitting the target (**Separate Before Serializing Shared State**). Serialize only for real invariants.
   - **Smallest safe decomposition.** Name each slice's acceptance row or responsibility, allowed paths, owner, and excluded gate-owned work (or note why single-owner execution is best).
3. Implement with a specific scope (file paths, named data shape and its organizing structure per **Model the Domain**, a state machine over scattered booleans, a table/registry over branching, a typed model over repeated shape assumptions, chosen before writing logic, and success criteria). When the implementation admits multiple valid shapes (error handling, abstraction layer, test structure), name the alternatives in the reply and pick one. Comments per **Comments**. Surgical edits, re-ground against the source for upstream-derived files. Port shared-primitive improvements to all consumers and verify each. Commit liberally.
4. Verify focused behavior on the matching surface. "Inconclusive" or wrong-surface is not a pass. Flag it.
   - **Managed (`no-mistakes`):** run focused development checks and record local evidence in `result.md`. Defer formal Test and Review passes only when enabled and assigned to `no-mistakes`; keep disabled, skipped, or unconfirmed steps explicitly owned, and omit gate-owned Test/Review from child briefs.
   - **Standalone:** delegate independent verification and review ([knock-off](../../knock-off/SKILL.md)) to a fresh subagent when authorized, or record `serial` and the missing independence in `result.md`.
5. Rebase into small, ordered commits. Stack follow-ups.
   Build, verify, and commit each small unit before the next.
6. Run **Opening a PR** ([pr](../../pr/SKILL.md)) only when the brief assigns PR authoring; otherwise hand off via [handoff](../references/passes/handoff.md). Never open a PR from inside a `no-mistakes` gate.

Code-coupled work (one feature, one migration) stays with one owner and keeps the checkpoint inline. Rewrite the checkpoint when the plan changes.

**Reply:** what you built, what you chose and why, the throughput checkpoint, open decisions. Tables for design alternatives.
