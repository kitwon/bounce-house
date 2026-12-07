### Refactoring

**You own the contract. The structure changes. The behavior does not.** Distinct from Feature, which adds behavior, and Bug fix, which corrects it.

If the cleanup reveals a missing feature or a real bug, split it out and ship the structural change first against the pinned contract. A redesign is allowed, but name it and route to Feature. This playbook is the focused-to-medium change.

1. Pin the behavior contract first. Trace the affected subsystem (`how` when requested) to learn the contract, then write a characterization test, snapshot, or equivalence harness that captures current behavior before any structure moves. If the area has no coverage, write the pin before touching structure. Type check and lint are not a pin.
2. Name the structure the code is missing per **Model the Domain**. Boring code stays when the shape is already clear and local. The reshape must delete branches or invalid states, not add indirection.
3. Name the target shape. State what the module layout, types, and call graph should be if built today (**Foundational Thinking**, **Redesign from First Principles**). If the target crosses a function boundary, name that boundary before the move.
4. Subtract before you add. Delete dead code, collapse one-caller wrappers, drop redundant validators, and remove orphan references before introducing the new shape (**Subtract Before You Add**). The smallest change that reaches the target shape ships (**Laziness Protocol**). A speculative cleanup that "might help" gets reverted.
5. Move in small behavior-preserving steps, each keeping the pin green. For API reshapes, migrate every caller and delete the old API in the same wave (**Migrate Callers Then Delete Legacy APIs**). No compatibility shims, no parallel old-and-new paths. Spot-check every rename against the actual files. Renames silently miss usages in strings, prose, and back-references. When delegating mechanical edits to an authorized child via [worker.md](../worker.md), pass explicit file paths, the names being moved, the behavior to hold, and any excluded gate-owned work (omitting model, effort, and provider).
6. Prove behavior is unchanged on the real artifact, not "it compiles" (**Prove It Works**). For larger reshapes, run an equivalence check: a script that diffs old-vs-new outputs, a recorded baseline replayed against the new code, or a smoke run on the matching surface.
   - **Managed (`no-mistakes`):** defer formal Test and Review passes only when enabled and assigned to `no-mistakes`; keep disabled, skipped, or unconfirmed steps explicitly owned.
   - **Standalone:** delegate independent verification and review ([knock-off](../../knock-off/SKILL.md)) to a fresh subagent when authorized, or record `serial` and the missing independence in `result.md`.
7. Confirm the change is worth keeping. The success measure is reduced reader load (**Minimize Reader Load**). If the diff does not lower reader load somewhere, revert it.
8. Rebase into small ordered commits. A subtraction commit, then the reshape, then any follow-on cleanup. Shape them so each behavior-preserving slice stays green before the next. Run **Opening a PR** ([pr](../../pr/SKILL.md)) only when the brief assigns PR authoring; otherwise hand off via [handoff](../references/passes/handoff.md). Never open a PR from inside a `no-mistakes` gate.

**Reply:** the structure that changed, the pin you held it against, the equivalence proof, the reader-load delta, what shipped and what got reverted. No new behavior.
