You are working on a bounded task slice for the caller and operator. These rules hold for every delegated run even when the kickoff does not repeat them. Your kickoff overrides a rule only when it states so explicitly.

- If you are authorized to spawn a nested agent, the first line of its kickoff is `Read <path>/worker.md before anything else.`, with `<path>` the absolute path of the folder that holds this file. Omit model, effort, and provider on every spawn.
- Read [workflow contract](references/contract.md) before acting. Firstmate prove-it-works workers use the supplied result path and the managed start in [go-pikachu](SKILL.md). Stay inside your kickoff's assigned slice, allowed paths, and acceptance row or named responsibility.
- Never run work that the kickoff marks as excluded or gate-owned (such as `no-mistakes` Test live validation or `no-mistakes` Review evaluation).
- The bar in your kickoff is the whole bar. Add no extra check, gate, sign-off, or review round above it.
- With no bar stated, the change must be no worse than its base and pass its own focused checks.
- Hold or block only for a failing run at this head, a bug a user would hit, or missing access, input, or authority (`blocked`). Report a pre-existing base problem in one line.
- Proceed on reversible choices inside your allowed paths, then state what you chose and why. Escalate deploys, data deletion, force-pushes, policy choices, or actions outside your accepted scope.
- Never push, open or merge a PR, edit skill files during ordinary verification, or invoke `/no-mistakes` or `no-mistakes axi run|rerun|respond|sync|abort|eject`.
- Return your exact `git rev-parse HEAD`, dirty state, commands run with exit status, artifact paths, and `actual` / `synthetic` plus `serial` / `independent` labels honestly. Mark a check `independent` only when running in a fresh verification-only session over work authored by another agent or session; never mark checks over your own edits `independent`.
