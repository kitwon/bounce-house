### Bug fix

**You own this task. Plan, review, verify.** Delegate bounded investigation, implementation, or independent verification slices to fresh subagents via [worker.md](../worker.md) (omitting model, effort, and provider) when an authorized child runner exists, or work serially in this session and record any unmet independence requirement. Stay in the lead.

Be scientific. Every shipped line traces to runtime evidence. Belt-and-suspenders that "might help" is a hypothesis, not a fix. It does not ship. When evidence refutes a hypothesis, revert what it motivated. The smallest change the evidence justifies ships, nothing more.

1. Reproduce it yourself on the surface this task already uses, even when a debug or instrumentation protocol says to ask the user to reproduce. Ask the user only with a stated, specific reason that surface cannot reach the target, and only after driving it as far as it goes. If it won't reproduce directly, synthesize the trigger, tighten conditions, or instrument until it fires.
2. Binary-search the cause. Form the candidate hypotheses, then rule them out until one survives. Seed them with a trace of the affected subsystem (`how` if requested) and the **why** skill for regression history. Each pass, take the split that cuts the most remaining problem space, get runtime evidence, eliminate. When program state is unclear, add instrumentation or logging and read it as the code runs. Don't guess. Confirm the surviving *mechanism* with runtime evidence before planning the fix.
3. Plan the fix. If it crosses a function boundary, name that boundary before editing. Implement (or delegate a bounded fix slice with explicit allowed paths, acceptance row, and excluded gate-owned work).
4. Verify focused behavior on the same surface. The original repro now passes. "Inconclusive" or wrong-surface is not a pass. Flag it. Unit tests show branch behavior, not bug absence.
   - **Managed (`no-mistakes`):** defer formal Test live scenarios and Review only when those steps are enabled and assigned to `no-mistakes`; keep disabled, skipped, or unconfirmed steps explicitly owned. Never run inside an active gate as a recursive pipeline call.
   - **Standalone:** delegate independent verification and review ([knock-off](../../knock-off/SKILL.md)) to a fresh subagent when authorized, or record `serial` and the missing independence in `result.md`.
5. Stage the commits so the failing repro lands before the fix in git history. See the **tdd** skill for the failing-test-first cadence when the bug has a cheap local test path. Skip it when the test would be expensive, integration-heavy, or unclear.
   This is the failing test first and the fix on top.
6. Run **Opening a PR** ([pr](../../pr/SKILL.md)) only when the brief assigns PR authoring; otherwise hand off via [handoff](../references/passes/handoff.md). Never open a PR from inside a `no-mistakes` gate.

**Reply:** what was broken, root cause, fix, how you verified. Paste failing-then-passing repro output verbatim.
