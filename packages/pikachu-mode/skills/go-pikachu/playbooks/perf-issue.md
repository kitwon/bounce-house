### Perf issue

**You own the measurement story. Plan, review, verify the numbers.** Tie every fix to a measurement, don't read source instead of measuring.

1. Capture a baseline trace on the surface this task already uses. Vet the baseline, and each later number, with the [benchmark checklist](../references/passes/benchmark-checklist.md).
2. Trace the code (`how` when requested) to ground hypotheses. Don't claim a perf ceiling without running it first.
   Try the performance mantras in order, cheapest first:
   1. Don't do it. Stop work whose result nothing uses rather than cheapening it.
   2. Do it, but don't do it again.
   3. Do it less.
   4. Do it later.
   5. Do it when they're not looking.
   6. Do it concurrently.
   7. Do it cheaper.

   When an earlier mantra meets the target, stop.
3. Plan the fix from the trace. If it crosses a function boundary, name that boundary before editing. Implement (or delegate a bounded fix slice via [worker.md](../worker.md) with explicit allowed paths, responsibility, and excluded gate-owned work, omitting model, effort, and provider). Review the diff. Capture a post-fix trace.
   Verify each attempt before trying the next.
4. Parse and compare the artifacts (JSON to sqlite, diff). "Inconclusive" or wrong-surface is not a pass. Flag it.
   - **Managed (`no-mistakes`):** defer formal Test and Review only when enabled and assigned to `no-mistakes`; keep disabled, skipped, or unconfirmed steps explicitly owned.
   - **Standalone:** delegate independent verification and review ([knock-off](../../knock-off/SKILL.md)) to a fresh subagent when authorized, or record `serial` and the missing independence in `result.md`.
5. Cite the measurement in the PR or handoff.
6. Run **Opening a PR** ([pr](../../pr/SKILL.md)) only when the brief assigns PR authoring; otherwise hand off via [handoff](../references/passes/handoff.md). Never open a PR from inside a `no-mistakes` gate.

**Reply:** baseline number, post-fix number, delta, artifact path.
