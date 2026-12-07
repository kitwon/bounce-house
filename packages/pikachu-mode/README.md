# Go Pikachu

Pi skill package with one [entry](skills/go-pikachu/SKILL.md), [worker brief](skills/go-pikachu/worker.md), ten playbooks, and six explicit workflow skills: [how](skills/how/SKILL.md), [why](skills/why/SKILL.md), [tdd](skills/tdd/SKILL.md), [technical-writing](skills/technical-writing/SKILL.md), [create-verification-skill](skills/create-verification-skill/SKILL.md), and [maintain-verification-skill](skills/maintain-verification-skill/SKILL.md). Pi discovers 41 skills from the package: the entry, six workflow skills, nine retained companions, and 25 principle skills (the 24 upstream ones plus `principle-custom-layout-merchant`).

```sh
pi install /absolute/path/to/bounce-house/packages/pikachu-mode --local
```

Use `/skill:go-pikachu <request>` for standalone work. Firstmate starts both prove-it-works roles with `/go-pikachu <result.md path>`. The implementer starts from the [result template](skills/go-pikachu/references/contract.md). The reviewer checks the assigned evidence snapshot and appends a round verdict to the same result. Firstmate owns fleet allocation and delivery. See the [activation matrix](skills/go-pikachu/matrix.md) and [attribution](skills/go-pikachu/references/NOTICE.md).

The folder is `pikachu-mode`; the package name in its manifest is `go-pikachu`. Run `pnpm run test:workflow` from the collection root for routing, links, knock-off, and installed Pi discovery checks.
