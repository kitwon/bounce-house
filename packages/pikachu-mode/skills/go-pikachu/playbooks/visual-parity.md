### Visual parity

**You own pixel-exact equivalence. The baseline is the spec. You do not touch it.** Equivalence is verified by image diff, not by eye.

1. Establish the baseline first, before any migration: a visual regression harness that screenshots the current component across its states, plus the target when matching two implementations. No baseline, no parity claim. A blocking prerequisite, not a follow-up.
2. Anti-shortcut clauses, stated and held: no harness modifications, no baseline tampering, no component restructuring to make a diff pass. If the baseline looks wrong, stop and ask, don't edit it.
3. Migrate one component at a time. Shared primitives migrate first as a blocking phase. Do not split one write across agents (**Separate Before Serializing Shared State**). Disjoint component slices delegated via [worker.md](../worker.md) keep explicit paths and omit gate-owned checks.
4. Verify each component against its baseline via image diff on the surface this task already uses. A nonzero diff is a fail. Investigate the pixel delta. Repeat per component until the diff is zero.
   - **Managed (`no-mistakes`):** defer formal Test and Review passes only when enabled and assigned to `no-mistakes`; keep disabled, skipped, or unconfirmed steps explicitly owned.
   - **Standalone:** delegate independent parity verification and review ([knock-off](../../knock-off/SKILL.md)) to a fresh subagent when authorized, or record `serial` and the missing independence in `result.md`.
5. Run **Opening a PR** ([pr](../../pr/SKILL.md)) per component or per safe batch only when the brief assigns PR authoring; otherwise hand off via [handoff](../references/passes/handoff.md). Never open a PR from inside a `no-mistakes` gate.

**Reply:** components migrated, the diff result for each, the baseline harness location, what's left.
