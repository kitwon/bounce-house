---
name: how
description: "Use for \"how does X work\", code walkthroughs before changing something, and placement / ownership / layering questions (\"where should this live\", \"which package owns this\", \"is this the right layer\"). Explains subsystem architecture, runtime flow, onboarding mental models. Use why for motivation."
disable-model-invocation: true
---

# How

**Explicit only.** go-pikachu loads this skill only when the request or the selected playbook names it. Pi model auto-selection never starts it.

Read [workflow contract](../go-pikachu/references/contract.md) before execution. It owns authority, evidence labels and the handoff back to the supervisor.

Explore the codebase to answer "how does X work?" questions.

If the scope is ambiguous, state your interpretation and explore. The user can redirect.

## 1. Explain

When an authorized read-only subagent runner is available, spawn one read-only subagent (omitting model, effort, and provider) that explores and explains in one pass. When no child runner is authorized, run the exploration and explanation in this session. Give the subagent or session the user's question and this brief:

> You are writing an architectural explanation for a senior engineer. Explore the codebase and write an explanation that a senior engineer unfamiliar with this area could read and walk away with a solid mental model. They should understand the architecture well enough to start working in it confidently. You have read-only access to the codebase. Use the sections `### Overview` and `### Key Concepts`, plus `### How It Works`, `### Where Things Live`, and `### Gotchas` when they apply.

## 2. Present

Present the explanation. Light edits for clarity or context from the conversation are fine. Do not substantially rewrite a subagent's output.
