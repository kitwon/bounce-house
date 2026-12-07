---
name: knock-off
description: "Check the evidence another worker hands over: result.md, acceptance rows, screenshots, and the PR body. Use before a handoff, review, or delivery is called done. A script decides the deterministic facts; you judge whether the claims are true."
disable-model-invocation: true
---

# Knock-off

You are checking work someone else produced. An author's own [prove it works](../principle-prove-it-works/SKILL.md) pass proves the author looked, not that an independent check passed. When you wrote the work, label the result `serial`, never `independent`.

Two layers, both required. The script decides facts. You decide meaning.

## Run the script

For Firstmate prove-it-works review, read the shared `result.md` and the immutable submission snapshot from the assignment. Pass the snapshot as `--result`. Check out the assigned source revision in the review tree and use the submitted PR body. Use absolute skill paths when the skill is installed outside the candidate repository.

```sh
node <knock-off-skill-dir>/scripts/check-evidence.mjs \
  --repo <candidate-checkout> --result <submission-snapshot> --revision <source-sha> \
  --pr-body <submitted-body.md> --pr-snapshot <rendered.png> \
  --pr-skill <pr-skill-dir>/SKILL.md --dirty-scope tracked
```

For a text or image body, replace `--pr-snapshot` with the saved `bitbucket-axi pr view <id> --json -R <workspace/repo>` reply and the pull request URL: `--pr-api <reply.json> --pr-url <https://bitbucket.org/<workspace>/<repo>/pull-requests/<id>>`. Keep `--pr-snapshot` for other providers and legacy callers.

For a legacy result, pass the producer’s `result.md` and use `--evidence <dir or file> [more...]`. Supply PR flags when a PR is part of the delivery. `--evidence` can also check supporting files for a managed submission.

Exit `0` means the deterministic checks completed successfully, `1` means a check failed, and `2` means an input or check is blocked. Read the declared verdict and every row before deciding acceptance.

The script reads only the contract's own sections:

- Every field is present, and the verdict and evidence class use the allowed words.
- Each acceptance row's verdict and surface are allowed. A row's own `class:` cell overrides the result's class for that row, and a `class:` cell naming another word fails instead of falling back.
- A declared `pass` that owns a `fail`, `blocked`, or `inconclusive` row is a contradiction and fails.
- The revision stated beside the dirty state matches `git rev-parse HEAD` and the `--revision` you passed. A line marked `head` outranks one marked `base`; several revisions with none marked `head` block instead of failing.
- The stated dirty state matches `git status`, scoped to tracked changes under `--dirty-scope tracked`.
- Every `--evidence` path exists: each named file is non-empty, and each named directory holds at least one non-empty evidence file while allowing only incidental zero-byte stderr logs (`stderr`, `stderr.log`, `stderr.txt`, `*.stderr`, `*.stderr.log`, `*.stderr.txt`).
- Image evidence names a rendered PR body that exists, when `--pr-body` is part of the delivery. A Bitbucket body may cite the saved `bitbucket-axi pr view <id> --json` reply instead of a capture: the checker binds it to `--pr-url` and `--revision`, requires `.description` to equal `--pr-body` exactly, requires non-empty `.rendered.description.html`, and requires one `<img>` per inline image the body embeds. When the delivery has image evidence, the body must embed at least one inline image, because a feature screenshot belongs in the body and not in a capture of the PR page. A missing, empty, or differently bound field leaves the presentation unverified.
- For the PR body it takes the headings from the template in [pr](../pr/SKILL.md), so a changed template changes the check, and it fails a leftover placeholder, a local absolute path, or an image link that is not hosted.

In the managed format, each passing row must cite an artifact. The script checks local artifacts relative to the assigned snapshot directory and flags missing, empty, or unreadable files by row. Open every hosted citation and any supporting evidence yourself. Inspect the evidence log and judge what the artifacts prove. Reviewer history plays no part in the submission checks.

## Judge the claims

- **Intent coverage.** Map each task or Story requirement to Why, the shipped diff and approach in How, and a row with an observed outcome. Return omitted requirements and rows whose artifacts leave the behavior unproven.
- **The evidence answers the claim it sits next to.** A command exit proves the command ran. Only a rendered artifact proves rendering.
- **Live versus synthetic.** A row that declares `surface: live`, `surface: deployed`, or `surface: rendered` cannot be `pass` on synthetic evidence, from its own `class:` cell or else the result's; the script fails that pair. A row that declares no surface is a narrow claim, and whether synthetic evidence really supports it stays your read of the row and its artifact.
- **Row class.** A row's `class:` cell states that row's own evidence. In a mixed result, judge every row against its own artifact rather than the result-level class, and treat a row that claims `actual` beside a stub as an overclaim the script cannot see. A `class:` cell the script cannot read is a `fail`, not a note.
- **Revision and head.** Evidence from another revision, or from a dirty tree the row does not record, is stale. Stale is not a pass.
- **Read the picture.** A screenshot of the wrong page, the wrong theme, or a clipped region proves nothing. An HTTP `200` proves the bytes exist, not that a browser shows them. A capture of the PR page itself never proves the changed feature.
- **Pass, fail, blocked, inconclusive.** A check you could not run is `blocked`. Missing access is not a pass and not a failure to hide.

## Check the PR body

[pr](../pr/SKILL.md) owns the format, and the script reads its template rather than keeping a copy. Report a mismatch; do not restyle the body here.

- Every heading and table that format names is present, and the summary describes the diff, not the plan.
- Images are pasted into the body. A local path is not something a reader can see.
- For Bitbucket, the saved API reply proves the description and its inline images render; open the rendered body in a task-owned browser only for an explicitly approved visual check, never in a personal profile. Judge the embedded feature images and their relevance yourself. A screenshot of the PR page is never required and never counts as feature evidence.
- After the PR opens, read the `AI Code review` pipeline. Answering the comments is the pull request owner's job, not this check's: list every AI Bot comment as an open row and hand it to whoever holds that authority.

## Report

For prove-it-works, append the assigned round under `## Reviewer verdict` in the shared result. Cite the immutable snapshot, exact source and destination revisions, artifacts inspected, and checks you ran. Preserve the implementer’s sections, the snapshot, and earlier rounds. Send each correction to the responsible owner with the row, the gap, and what would clear it. On resubmission, check the new snapshot and revalidate affected rows.

For a legacy result, record the verdict in `verification.md` using the workflow contract. Write `independent` only for a check run in a session other than the author’s.
