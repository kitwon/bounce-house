import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../packages/pikachu-mode/skills/knock-off/scripts/check-evidence.mjs', import.meta.url));
const prSkill = fileURLToPath(new URL('../packages/pikachu-mode/skills/pr/SKILL.md', import.meta.url));
const initResult = fileURLToPath(new URL('../packages/pikachu-mode/skills/go-pikachu/scripts/init-result.mjs', import.meta.url));
const prUrl = 'https://bitbucket.org/starlinglabs/layout-engine-service/pull-requests/764';

// Fixed identity keeps the fixture commits readable in an environment that sets none.
const ident = {
  GIT_AUTHOR_NAME: 'knock-off fixture',
  GIT_AUTHOR_EMAIL: 'fixture@example.test',
  GIT_COMMITTER_NAME: 'knock-off fixture',
  GIT_COMMITTER_EMAIL: 'fixture@example.test',
};

function git(repo, argv) {
  return execFileSync('git', ['-C', repo, ...argv], { encoding: 'utf8', env: { ...process.env, ...ident } }).trim();
}

function workspace() {
  const dir = mkdtempSync(join(tmpdir(), 'knock-off-'));
  git(dir, ['init', '-q', '-b', 'main']);
  writeFileSync(join(dir, 'README.md'), '# fixture\n');
  mkdirSync(join(dir, 'evidence'));
  writeFileSync(join(dir, 'evidence', 'run.log'), 'tests 35 / pass 35 / fail 0\n');
  writeFileSync(join(dir, 'evidence', 'shot.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  git(dir, ['add', '.']);
  git(dir, ['commit', '-qm', 'init']);
  return { dir, docs: mkdtempSync(join(tmpdir(), 'knock-off-docs-')), head: git(dir, ['rev-parse', 'HEAD']) };
}

function result({ head, dirty = 'clean', verdict = 'pass', classes = 'actual, serial', rows = '| workflow test | pass | |', blockers = 'none', owner = 'another agent' }) {
  return [
    '# Result',
    '',
    '## Task',
    '',
    'evidence scan',
    '',
    '## Source revision',
    '',
    `${head}, ${dirty} tree`,
    '',
    '## Acceptance rows',
    '',
    '| row | verdict | required surface |',
    '| --- | --- | --- |',
    rows,
    '',
    '## Evidence',
    '',
    '- `node --test` exit 0, evidence/run.log',
    '',
    '## Evidence class',
    '',
    classes,
    '',
    '## Verdict',
    '',
    verdict,
    '',
    '## Blockers',
    '',
    blockers,
    '',
    '## Next owner',
    '',
    owner,
    '',
  ].join('\n');
}

function body({ door = '**Door:** two-way', radius = '**Blast Radius:** one package', evidenceHeading = '# Test Evidence', ai = '### AI review' } = {}) {
  return [
    '# Summary',
    '',
    'Adds a scan.',
    '',
    evidenceHeading,
    '',
    '| Evidence name | Before | After |',
    '| -- | -- | -- |',
    '| workflow test | 6 fail | 0 fail |',
    '',
    '# Merge Danger',
    '',
    door,
    '',
    radius,
    '',
    ai,
    '',
    'none open',
    '',
    '![scan](https://example.test/scan.png)',
    '',
  ].join('\n');
}

function run(dir, extra) {
  // The fixtures carry no pr skill, so the shipped template stands in unless a case moves the format owner.
  const args = extra.includes('--pr-body') && !extra.includes('--pr-skill') ? [...extra, '--pr-skill', prSkill] : extra;
  const out = spawnSync(process.execPath, [script, '--repo', dir, ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...ident },
  });
  return { code: out.status, stdout: out.stdout, stderr: out.stderr };
}

function write(dir, name, text) {
  writeFileSync(join(dir, name), text);
  return join(dir, name);
}

function initializeResult(path) {
  const out = spawnSync(process.execPath, [initResult, path], { encoding: 'utf8' });
  assert.equal(out.status, 0, out.stderr);
  return readFileSync(path, 'utf8');
}

// The shape `bitbucket-axi pr view <id> --json` returns for the fields the checker reads.
function bitbucketReply({ head, body, html = '<p>Summary</p>', id = 764, repo = 'starlinglabs/layout-engine-service' }) {
  return JSON.stringify({
    id,
    description: body,
    rendered: { description: { html } },
    source: { commit: { hash: head.slice(0, 12) }, repository: { full_name: repo } },
    destination: { repository: { full_name: repo } },
    links: { html: { href: `https://bitbucket.org/${repo}/pull-requests/${id}` } },
  }, null, 2);
}

function managedDelivery(docs, head) {
  const resultPath = join(docs, 'result.md');
  const template = initializeResult(resultPath);
  write(docs, 'saved-draft.log', 'Reopened draft contains the last paragraph.\n');
  writeFileSync(resultPath, completeSubmission(template, head, 'saved-draft.log'));
  return resultPath;
}

function completeSubmission(template, head, artifact) {
  return template
    .replace(/<!-- Name the task[^\n]+-->/, 'Save drafts without dropping the last paragraph.')
    .replace(/<!-- Explain what changed[^\n]+-->/, 'Preserve the last paragraph in the draft serializer.')
    .replace(/<!-- Record `head[^\n]+-->/, `head ${head}, clean tree`)
    .replace(/^\| Full acceptance \| blocked \|[^\n]+/m,
      `| Save draft | pass | | class: actual | Implementer | ${artifact} | Reopened draft contains the last paragraph. |`)
    .replace(/<!-- Link durable artifacts[^\n]+-->/, 'Command `node --test` exited 0. See the Save draft row for the saved output.')
    .replace(/<!-- State actual[^\n]+-->/, 'actual, serial')
    .replace(/<!-- Record missing prerequisites[^\n]+-->/, 'Firstmate readiness checks are pending.');
}

test('managed starts use the supplied path and preserve snapshot and reviewer history through resubmission', () => {
  const { dir, docs, head } = workspace();
  const sharedPath = join(docs, 'task with spaces', 'result.md');
  const template = initializeResult(sharedPath);
  assert.match(template, /^## Why\n[\s\S]+^## How\n[\s\S]+^## Evidences\n[\s\S]+^## Reviewer verdict$/m);
  assert.match(template, /^\| Workflow preflight \| blocked \|/m);
  assert.match(template, /^\| Manual landing handoff \| blocked \|/m);
  const prBody = write(docs, 'pr.md', body().replace('![scan](https://example.test/scan.png)', 'Text evidence only.'));
  const options = ['--revision', head, '--pr-body', prBody];
  const first = completeSubmission(template, head, 'missing.log');
  writeFileSync(sharedPath, first);
  const snapshot1 = write(docs, 'round-1.md', first);
  const rejected = run(dir, [...options, '--result', snapshot1, '--pr-snapshot', 'evidence/shot.png']);
  assert.equal(rejected.code, 1, rejected.stdout);
  assert.match(rejected.stdout, /fail\trow artifact\tSave draft: .*missing\.log is missing/);

  const round1 = `\n### Round 1\n\nSnapshot ${snapshot1}\nReviewed source ${head}\n\n| Row | Verdict | Finding |\n| --- | --- | --- |\n| Save draft | blocked | Implementer to attach the run output. |\n`;
  writeFileSync(sharedPath, first + round1);
  assert.equal(initializeResult(sharedPath), first + round1);
  assert.equal(readFileSync(snapshot1, 'utf8'), first);

  write(docs, 'draft run.log', 'Reopened draft contains the last paragraph.\n');
  const second = readFileSync(sharedPath, 'utf8').replace('| missing.log |', '| `draft run.log` |');
  writeFileSync(sharedPath, second);
  assert.equal(second.slice(second.indexOf('### Round 1')), round1.trimStart());
  const snapshot2 = write(docs, 'round-2.md', second);
  const noRender = run(dir, [...options, '--result', snapshot2]);
  assert.equal(noRender.code, 2, noRender.stdout);
  assert.match(noRender.stdout, /block\trendered pull request/);
  const reviewed = run(dir, [...options, '--result', snapshot2, '--pr-snapshot', 'evidence/shot.png']);
  assert.equal(reviewed.code, 0, reviewed.stdout);
  assert.match(reviewed.stdout, /pass\trow artifact\tSave draft: .*draft run\.log/);
  assert.match(reviewed.stdout, /pass\trendered pull request/);

  const round2 = `\n### Round 2\n\nSnapshot ${snapshot2}\nReviewed source ${head}\nVerdict pass\n`;
  writeFileSync(sharedPath, second + round2);
  assert.equal(initializeResult(sharedPath), second + round2);
  assert.equal(readFileSync(snapshot2, 'utf8'), second);
});

test('managed row artifacts and implementer fields cannot be supplied by reviewer history', () => {
  const { dir, docs, head } = workspace();
  const path = join(docs, 'result.md');
  const template = initializeResult(path);
  write(docs, 'empty.log', '');
  const opts = ['--result', path, '--revision', head, '--evidence', 'evidence/run.log'];
  for (const [artifact, code, detail] of [
    ['', 2, /block\trow artifact\tSave draft: no artifact cited/],
    ['empty.log', 1, /fail\trow artifact\tSave draft: .*empty\.log is empty/],
    ['.', 1, /fail\trow artifact\tSave draft: .* is not a file/],
    ['https://example.test/test.log', 0, /pass\trow citation\tSave draft: open https:\/\/example\.test/],
  ]) {
    writeFileSync(path, completeSubmission(template, head, artifact));
    const out = run(dir, opts);
    assert.equal(out.code, code, out.stdout);
    assert.match(out.stdout, detail);
  }

  const onlyReviewerProof = completeSubmission(template, head, '')
    .replace('### Evidence log', '### Draft')
    + '\n### Round 1\n\n### Evidence log\n\nReviewer notes.\n';
  writeFileSync(path, onlyReviewerProof);
  const out = run(dir, opts);
  assert.equal(out.code, 2, out.stdout);
  assert.match(out.stdout, /block\tresult: evidence\t/);
  assert.match(out.stdout, /block\trow artifact\tSave draft/);
});

test('a complete package passes', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head }));
  write(docs, 'pr.md', body());
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log', '--pr-body', join(docs, 'pr.md')]);
  assert.equal(out.code, 0, out.stdout);
  assert.match(out.stdout, /checks: pass/);
});

test('a stale revision fails', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head: 'f'.repeat(40) }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 1);
  assert.match(out.stdout, /fail\tstale revision/);
});

test('a clean claim over a dirty tree fails', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head }));
  writeFileSync(join(dir, 'later.txt'), 'uncommitted\n');
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 1);
  assert.match(out.stdout, /fail\tdirty state/);
});

test('an unknown verdict fails', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head, verdict: 'looks good' }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 1);
  assert.match(out.stdout, /fail\tverdict/);
});

test('an unknown evidence class fails', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head, classes: 'observed, serial' }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 1);
  assert.match(out.stdout, /fail\tevidence class/);
});

test('a missing independence class fails', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head, classes: 'actual' }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 1);
  assert.match(out.stdout, /fail\tevidence class/);
});

test('synthetic evidence cannot pass a row that requires a live surface', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head, classes: 'synthetic, serial', rows: '| deployed page renders | pass | surface: live |' }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 1);
  assert.match(out.stdout, /fail\trequired surface/);
});

test('a narrow synthetic claim passes', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head, classes: 'synthetic, serial', rows: '| template renders locally | pass | |' }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 0, out.stdout);
});

test('a note in the third cell is not a surface', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head, rows: '| workflow test | pass | reran node --test, 43 pass |' }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 0, out.stdout);
});

test('--evidence takes several files', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log', 'README.md']);
  assert.equal(out.code, 0, out.stdout);
  assert.match(out.stdout, /pass\tevidence\t2 file/);
});

test('the class is the one stated first', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head, classes: 'actual, serial (an independent pass is still owed)' }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 0, out.stdout);
  assert.match(out.stdout, /pass\tevidence class\tactual \/ serial/);
});

test('a verdict may carry emphasis and a note', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head, verdict: '**blocked** — waiting on another session' }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 0, out.stdout);
  assert.match(out.stdout, /pass\tverdict\tdeclared blocked/);
});

test('a row may be not applicable', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head, rows: '| screenshot | not applicable | no visual change |' }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 0, out.stdout);
});

test('a body without an image does not block', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head }));
  write(docs, 'pr.md', body().replace('![scan](https://example.test/scan.png)', 'no screenshot, nothing visual changed'));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log', '--pr-body', join(docs, 'pr.md')]);
  assert.equal(out.code, 0, out.stdout);
});

test('an old --revision does not outrank HEAD', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head }));
  writeFileSync(join(dir, 'README.md'), '# fixture two\n');
  git(dir, ['add', '.']);
  git(dir, ['commit', '-qm', 'second']);
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 1, out.stdout);
  assert.match(out.stdout, /fail\tstale revision/);
});

test('a missing Evidence section is reported', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head }).replace('## Evidence\n\n- `node --test` exit 0, evidence/run.log\n', ''));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 2, out.stdout);
  assert.match(out.stdout, /block\tresult: evidence/);
});

test('a missing snapshot file fails without a body', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/shot.png', '--pr-snapshot', join(docs, 'nope.png')]);
  assert.equal(out.code, 1, out.stdout);
  assert.match(out.stdout, /fail\trendered pull request\tmissing/);
});

test('a local path inside an evidence log is not a hosted proof claim', () => {
  const { dir, docs } = workspace();
  writeFileSync(join(dir, 'evidence', 'run.log'), 'at /home/runner/work/x.js:1\n');
  git(dir, ['add', '.']);
  git(dir, ['commit', '-qm', 'log']);
  write(docs, 'result.md', result({ head: git(dir, ['rev-parse', 'HEAD']) }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', git(dir, ['rev-parse', 'HEAD']), '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 0, out.stdout);
});

test('empty evidence fails', () => {
  const { dir, head, docs } = workspace();
  writeFileSync(join(dir, 'evidence', 'empty.log'), '');
  write(docs, 'result.md', result({ head }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/empty.log']);
  assert.equal(out.code, 1, out.stdout);
  assert.match(out.stdout, /fail\tevidence\t.* is empty/);
});

test('a whole-result verdict cannot be not applicable', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head, verdict: 'not applicable' }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 1, out.stdout);
  assert.match(out.stdout, /fail\tverdict/);
});

test('a leftover template placeholder fails', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head }));
  write(docs, 'pr.md', body().replace('| workflow test | 6 fail | 0 fail |', '| <evidence name> | <Evidence> | <Evidence> |'));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log', '--pr-body', join(docs, 'pr.md')]);
  assert.equal(out.code, 1, out.stdout);
  assert.match(out.stdout, /fail\tpr body\ttemplate placeholder left/);
});

test('an unknown surface fails', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head, rows: '| page renders | pass | surface: production |' }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 1);
  assert.match(out.stdout, /fail\tacceptance row/);
});

test('a missing acceptance table is blocked', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head, rows: 'no table here' }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 2);
  assert.match(out.stdout, /block\tacceptance rows/);
});

test('a missing --revision is blocked', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 2);
  assert.match(out.stdout, /block\trevision/);
});

test('--evidence without a value is blocked without a stack trace', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence']);
  assert.equal(out.code, 2);
  assert.doesNotMatch(out.stderr, /at Object|at Module|node:internal/);
  assert.match(out.stdout, /block\tevidence/);
});

test('a base commit hash is not stale', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', `${result({ head }).replace('## Source revision', '## Source revision\n\nBranched from base commit 0123456789abcdef0123456789abcdef01234567.')}`);
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 0, out.stdout);
});

test('a text-only managed delivery passes on the Bitbucket API reply without a PNG', () => {
  const { dir, docs, head } = workspace();
  const resultPath = managedDelivery(docs, head);
  const prBody = write(docs, 'pr.md', body().replace('![scan](https://example.test/scan.png)', 'Text evidence only.'));
  const api = write(docs, 'pr.json', bitbucketReply({ head, body: readFileSync(prBody, 'utf8') }));
  const out = run(dir, ['--result', resultPath, '--revision', head, '--pr-body', prBody, '--pr-api', api, '--pr-url', prUrl]);
  assert.equal(out.code, 0, out.stdout);
  assert.match(out.stdout, /pass\trendered pull request\t.*pr\.json matches starlinglabs\/layout-engine-service#764 at /);
});

test('an absent, renderless, mismatched, or unbound API reply stays unverified', () => {
  const { dir, docs, head } = workspace();
  const resultPath = managedDelivery(docs, head);
  const prBody = write(docs, 'pr.md', body().replace('![scan](https://example.test/scan.png)', 'Text evidence only.'));
  const text = readFileSync(prBody, 'utf8');
  const opts = (...extra) => ['--result', resultPath, '--revision', head, '--pr-body', prBody, ...extra];

  const missing = run(dir, opts('--pr-api', join(docs, 'nope.json'), '--pr-url', prUrl));
  assert.equal(missing.code, 2, missing.stdout);
  assert.match(missing.stdout, /block\trendered pull request\tmissing/);

  const malformed = run(dir, opts('--pr-api', write(docs, 'bad.json', 'not json'), '--pr-url', prUrl));
  assert.equal(malformed.code, 2, malformed.stdout);
  assert.match(malformed.stdout, /is not JSON/);

  const unbound = run(dir, opts('--pr-api', write(docs, 'unbound.json', bitbucketReply({ head, body: text }))));
  assert.equal(unbound.code, 2, unbound.stdout);
  assert.match(unbound.stdout, /--pr-url not given or not a Bitbucket pull request URL/);

  for (const [name, reply, detail] of [
    ['renderless', bitbucketReply({ head, body: text, html: '' }), /no rendered description HTML/],
    ['no description', bitbucketReply({ head, body: '', html: '<p>x</p>' }), /no description/],
    ['mismatched body', bitbucketReply({ head, body: `${text}\nextra` }), /differs from the submitted body/],
    ['another pull request', bitbucketReply({ head, body: text, id: 1 }), /expected https:\/\/bitbucket\.org/],
    ['stale source', bitbucketReply({ head: 'f'.repeat(40), body: text }), /the reply is at f{12}, the checked revision is/],
    ['no source commit', bitbucketReply({ head, body: text }).replace(/"hash": "[0-9a-f]+"/, '"hash": ""'), /no source commit/],
  ]) {
    const out = run(dir, opts('--pr-api', write(docs, `${name}.json`, reply), '--pr-url', prUrl));
    assert.equal(out.code, 2, `${name}: ${out.stdout}`);
    assert.match(out.stdout, detail);
  }
});

test('inline UI images are proven by the API HTML, not a PR page screenshot', () => {
  const { dir, docs, head } = workspace();
  const resultPath = join(docs, 'result.md');
  const template = initializeResult(resultPath);
  write(docs, 'ui-shot.png', Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  writeFileSync(resultPath, completeSubmission(template, head, 'ui-shot.png'));
  const prBody = write(docs, 'pr.md', body());
  const text = readFileSync(prBody, 'utf8');
  const opts = (...extra) => ['--result', resultPath, '--revision', head, '--pr-body', prBody, ...extra];

  const rendered = run(dir, opts('--pr-api', write(docs, 'img.json', bitbucketReply({ head, body: text, html: '<p><img src="https://example.test/scan.png"></p>' })), '--pr-url', prUrl));
  assert.equal(rendered.code, 0, rendered.stdout);
  assert.match(rendered.stdout, /pass\trendered pull request/);
  assert.match(rendered.stdout, /pass\tpr body\t1 hosted image link/);

  const withoutImage = run(dir, opts('--pr-api', write(docs, 'no-img.json', bitbucketReply({ head, body: text })), '--pr-url', prUrl));
  assert.equal(withoutImage.code, 2, withoutImage.stdout);
  assert.match(withoutImage.stdout, /carries 0 of 1 inline image/);

  const textOnly = write(docs, 'text-only.md', body().replace('![scan](https://example.test/scan.png)', 'Text evidence only.'));
  const missingShot = run(dir, ['--result', resultPath, '--revision', head, '--pr-body', textOnly, '--pr-api', write(docs, 'text.json', bitbucketReply({ head, body: readFileSync(textOnly, 'utf8') })), '--pr-url', prUrl]);
  assert.equal(missingShot.code, 2, missingShot.stdout);
  assert.match(missingShot.stdout, /carries image evidence, the body embeds no inline image/);
});

test('image evidence needs the rendered pull request', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head }));
  write(docs, 'pr.md', body());
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/shot.png', '--pr-body', join(docs, 'pr.md')]);
  assert.equal(out.code, 2);
  assert.match(out.stdout, /block\trendered pull request/);
});

test('a local path in the pull request body fails', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head }));
  write(docs, 'pr.md', body().replace('https://example.test/scan.png', '/Users/kit/shot.png'));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log', '--pr-body', join(docs, 'pr.md')]);
  assert.equal(out.code, 1);
  assert.match(out.stdout, /fail\tpr body/);
});

test('the format owner decides which headings are required', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head }));
  write(docs, 'pr.md', body());
  const moved = write(docs, 'pr-skill.md', readFileSync(prSkill, 'utf8').replace('# Test Evidence', '# Verification Evidence'));
  const control = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log', '--pr-body', join(docs, 'pr.md'), '--pr-skill', moved]);
  assert.equal(control.code, 1);
  assert.match(control.stdout, /missing # Verification Evidence/);
  write(docs, 'pr2.md', body({ evidenceHeading: '# Verification Evidence' }));
  const following = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log', '--pr-body', join(docs, 'pr2.md'), '--pr-skill', moved]);
  assert.equal(following.code, 0, following.stdout);
});

test('the fixture works without a global git identity', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head }));
  const out = spawnSync(process.execPath, [script, '--repo', dir, '--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log'], {
    encoding: 'utf8',
    env: { ...process.env, GIT_AUTHOR_NAME: '', GIT_AUTHOR_EMAIL: '', GIT_COMMITTER_NAME: '', GIT_COMMITTER_EMAIL: '' },
  });
  assert.equal(out.status, 0, out.stdout);
});

test('Source revision and dirty state heading is accepted without restoring prefix matching', () => {
  const { dir, head, docs } = workspace();
  const withContractHeadings = (text) => text
    .replace('## Task', '## Task and accepted scope')
    .replace('## Source revision', '## Source revision and dirty state');

  write(docs, 'result-ok.md', withContractHeadings(result({ head })));
  const ok = run(dir, ['--result', join(docs, 'result-ok.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(ok.code, 0, ok.stdout);
  assert.match(ok.stdout, /pass\trevision/);
  assert.match(ok.stdout, /pass\tdirty state/);

  write(docs, 'result-literal.md', result({ head }).replace('## Source revision', '## Source revision (`git rev-parse HEAD`) and dirty state'));
  const literal = run(dir, ['--result', join(docs, 'result-literal.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(literal.code, 0, literal.stdout);

  write(docs, 'result-stale.md', withContractHeadings(result({ head: 'f'.repeat(40) })));
  const stale = run(dir, ['--result', join(docs, 'result-stale.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(stale.code, 1, stale.stdout);
  assert.match(stale.stdout, /fail\tstale revision/);

  write(docs, 'result-no-evidence.md', withContractHeadings(result({ head })).replace('## Evidence\n\n- `node --test` exit 0, evidence/run.log\n', ''));
  const missingEvidence = run(dir, ['--result', join(docs, 'result-no-evidence.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(missingEvidence.code, 2, missingEvidence.stdout);
  assert.match(missingEvidence.stdout, /block\tresult: evidence/);

  writeFileSync(join(dir, 'dirty.txt'), 'uncommitted\n');
  const dirty = run(dir, ['--result', join(docs, 'result-ok.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(dirty.code, 1, dirty.stdout);
  assert.match(dirty.stdout, /fail\tdirty state/);
});

test('evidence directory with non-empty evidence and incidental empty stderr passes', () => {
  const { dir, docs } = workspace();
  mkdirSync(join(dir, 'logs'));
  writeFileSync(join(dir, 'logs', 'run.log'), 'tests 57 / pass 57 / fail 0\n');
  writeFileSync(join(dir, 'logs', 'stderr.log'), '');
  git(dir, ['add', '.']);
  git(dir, ['commit', '-qm', 'add log dir with empty stderr']);
  const head = git(dir, ['rev-parse', 'HEAD']);
  write(docs, 'result.md', result({ head }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'logs']);
  assert.equal(out.code, 0, out.stdout);
  assert.match(out.stdout, /pass\tevidence\t1 file\(s\) present/);
});

test('empty directory, zero-byte-only directory, missing path, and invalid images stay blocked or failed', () => {
  const { dir, docs } = workspace();
  mkdirSync(join(dir, 'empty-dir'));
  mkdirSync(join(dir, 'only-empty-dir'));
  writeFileSync(join(dir, 'only-empty-dir', 'stderr.log'), '');
  mkdirSync(join(dir, 'bad-image-dir'));
  writeFileSync(join(dir, 'bad-image-dir', 'run.log'), 'ok\n');
  writeFileSync(join(dir, 'bad-image-dir', 'broken.png'), '');
  writeFileSync(join(docs, 'empty-snap.png'), '');
  writeFileSync(join(docs, 'not-image.txt'), 'plain text\n');
  git(dir, ['add', '.']);
  git(dir, ['commit', '-qm', 'add boundary evidence dirs']);
  const head = git(dir, ['rev-parse', 'HEAD']);
  write(docs, 'result.md', result({ head }));

  const emptyDir = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'empty-dir']);
  assert.equal(emptyDir.code, 2, emptyDir.stdout);
  assert.match(emptyDir.stdout, /block\tevidence/);

  const onlyEmptyDir = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'only-empty-dir']);
  assert.equal(onlyEmptyDir.code, 2, onlyEmptyDir.stdout);
  assert.match(onlyEmptyDir.stdout, /block\tevidence/);

  const missing = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/nope.log']);
  assert.equal(missing.code, 1, missing.stdout);
  assert.match(missing.stdout, /fail\tevidence\tmissing/);

  const brokenImageDir = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'bad-image-dir', '--pr-snapshot', 'evidence/shot.png']);
  assert.equal(brokenImageDir.code, 1, brokenImageDir.stdout);
  assert.match(brokenImageDir.stdout, /fail\tevidence\t.*broken\.png is empty/);

  const emptySnap = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/shot.png', '--pr-snapshot', join(docs, 'empty-snap.png')]);
  assert.equal(emptySnap.code, 1, emptySnap.stdout);
  assert.match(emptySnap.stdout, /fail\trendered pull request\t.* is empty/);

  const badSnapType = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/shot.png', '--pr-snapshot', join(docs, 'not-image.txt')]);
  assert.equal(badSnapType.code, 1, badSnapType.stdout);
  assert.match(badSnapType.stdout, /fail\trendered pull request\t.* is not an image/);
});

test('stale revision without --repo does not claim a checkout was read', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head: 'f'.repeat(40) }));
  const out = spawnSync(process.execPath, [script, '--result', join(docs, 'result.md'), '--revision', head, '--evidence', join(dir, 'evidence/run.log')], {
    encoding: 'utf8',
    env: { ...process.env, ...ident },
  });
  assert.equal(out.status, 1, out.stdout);
  assert.match(out.stdout, /fail\tstale revision/);
  assert.doesNotMatch(out.stdout, /the checkout is at/);
  assert.match(out.stdout, /--revision is/);
});

test('directory with empty primary artifact and non-empty stderr fails while explicit stderr still fails', () => {
  const { dir, docs } = workspace();
  mkdirSync(join(dir, 'crashed-run'));
  writeFileSync(join(dir, 'crashed-run', 'run.log'), '');
  writeFileSync(join(dir, 'crashed-run', 'stderr.log'), 'Error: process exited 1\n');
  mkdirSync(join(dir, 'crashed-json'));
  writeFileSync(join(dir, 'crashed-json', 'results.json'), '');
  writeFileSync(join(dir, 'crashed-json', 'stderr.log'), 'Error: aborted\n');
  mkdirSync(join(dir, 'partial-empty'));
  writeFileSync(join(dir, 'partial-empty', 'run.log'), 'ok\n');
  writeFileSync(join(dir, 'partial-empty', 'results.json'), '');
  mkdirSync(join(dir, 'ok-step-stderr'));
  writeFileSync(join(dir, 'ok-step-stderr', 'run.log'), 'tests 34 / pass 34 / fail 0\n');
  writeFileSync(join(dir, 'ok-step-stderr', 'step.stderr.log'), '');
  git(dir, ['add', '.']);
  git(dir, ['commit', '-qm', 'add primary-vs-stderr fixtures']);
  const head = git(dir, ['rev-parse', 'HEAD']);
  write(docs, 'result.md', result({ head }));

  const emptyRun = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'crashed-run']);
  assert.equal(emptyRun.code, 1, emptyRun.stdout);
  assert.match(emptyRun.stdout, /fail\tevidence\t.*run\.log is empty/);
  assert.doesNotMatch(emptyRun.stdout, /pass\tevidence\t/);

  const emptyJson = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'crashed-json']);
  assert.equal(emptyJson.code, 1, emptyJson.stdout);
  assert.match(emptyJson.stdout, /fail\tevidence\t.*results\.json is empty/);
  assert.doesNotMatch(emptyJson.stdout, /pass\tevidence\t/);

  const partialEmpty = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'partial-empty']);
  assert.equal(partialEmpty.code, 1, partialEmpty.stdout);
  assert.match(partialEmpty.stdout, /fail\tevidence\t.*results\.json is empty/);
  assert.doesNotMatch(partialEmpty.stdout, /pass\tevidence\t/);

  const explicitStderr = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'ok-step-stderr/step.stderr.log']);
  assert.equal(explicitStderr.code, 1, explicitStderr.stdout);
  assert.match(explicitStderr.stdout, /fail\tevidence\t.*step\.stderr\.log is empty/);

  const okStepStderr = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'ok-step-stderr']);
  assert.equal(okStepStderr.code, 0, okStepStderr.stdout);
  assert.match(okStepStderr.stdout, /pass\tevidence\t1 file\(s\) present/);
});

test('alias heading outranks a stray inline field and parenthesized alias works inline', () => {
  const { dir, head, docs } = workspace();
  const shadowed = result({ head })
    .replace('## Source revision', '## Source revision and dirty state')
    .replace('- `node --test` exit 0, evidence/run.log', `- \`node --test\` exit 0, evidence/run.log\n- source revision: ${'0'.repeat(40)}`);
  write(docs, 'shadowed.md', shadowed);
  const headingWins = run(dir, ['--result', join(docs, 'shadowed.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(headingWins.code, 0, headingWins.stdout);
  assert.match(headingWins.stdout, /pass\trevision/);
  assert.match(headingWins.stdout, /pass\tdirty state/);

  const inlineOnly = [
    '- Task and accepted scope: inline contract check',
    `- Source revision (\`git rev-parse HEAD\`) and dirty state: ${head}, clean tree`,
    '- Acceptance rows: table',
    '| row | verdict | note |',
    '| --- | --- | --- |',
    '| workflow test | pass | |',
    '- Evidence: evidence/run.log',
    '- Evidence class: actual, serial',
    '- Verdict: pass',
    '- Blockers: none',
    '- Next owner: another agent',
    '',
  ].join('\n');
  write(docs, 'inline.md', inlineOnly);
  const inlineOk = run(dir, ['--result', join(docs, 'inline.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(inlineOk.code, 0, inlineOk.stdout);
  assert.match(inlineOk.stdout, /pass\trevision/);
  assert.match(inlineOk.stdout, /pass\tdirty state/);
});

test('evidence failure or block does not emit a contradictory pass evidence line', () => {
  const { dir, docs } = workspace();
  mkdirSync(join(dir, 'bad-dir'));
  writeFileSync(join(dir, 'bad-dir', 'run.log'), 'ok\n');
  writeFileSync(join(dir, 'bad-dir', 'broken.png'), '');
  git(dir, ['add', '.']);
  git(dir, ['commit', '-qm', 'add bad-dir']);
  const head2 = git(dir, ['rev-parse', 'HEAD']);
  write(docs, 'result.md', result({ head: head2 }));

  const mixedMissing = run(dir, ['--result', join(docs, 'result.md'), '--revision', head2, '--evidence', 'evidence/run.log', 'evidence/missing.log']);
  assert.equal(mixedMissing.code, 1, mixedMissing.stdout);
  assert.match(mixedMissing.stdout, /fail\tevidence\tmissing/);
  assert.doesNotMatch(mixedMissing.stdout, /pass\tevidence\t/);

  const brokenImage = run(dir, ['--result', join(docs, 'result.md'), '--revision', head2, '--evidence', 'bad-dir', '--pr-snapshot', 'evidence/shot.png']);
  assert.equal(brokenImage.code, 1, brokenImage.stdout);
  assert.match(brokenImage.stdout, /fail\tevidence\t.*broken\.png is empty/);
  assert.doesNotMatch(brokenImage.stdout, /pass\tevidence\t/);
});

test('a declared pass that owns a failing row is a contradiction', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head, rows: '| broken row | fail | |' }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 1, out.stdout);
  assert.match(out.stdout, /fail\tverdict consistency\tbroken row: fail contradicts the declared pass/);
});

test('a declared fail over passing rows stays the judge call', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head, verdict: 'fail' }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 0, out.stdout);
});

test('a row class of actual lets a synthetic result carry rendered evidence', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head, classes: 'synthetic, independent', rows: '| replayed click | pass | surface: rendered | class: actual |' }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 0, out.stdout);
  assert.match(out.stdout, /pass\tacceptance row\treplayed click: pass on rendered \(actual evidence\)/);
});

test('a row class of synthetic fails a rendered row', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head, classes: 'actual, serial', rows: '| replayed click | pass | surface: rendered | class: synthetic |' }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 1, out.stdout);
  assert.match(out.stdout, /fail\trequired surface\treplayed click requires rendered evidence, the row declares synthetic/);
});

test('image evidence needs no rendered pull request when the delivery has no PR body', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/shot.png']);
  assert.equal(out.code, 0, out.stdout);
});

test('a head line outranks a base line when both state the dirty state', () => {
  const { dir, head, docs } = workspace();
  const base = '0'.repeat(40);
  write(docs, 'result.md', result({ head }).replace(`## Source revision\n\n${head}, clean tree`, `## Source revision\n\nbase ${base} clean\nhead ${head} clean`));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 0, out.stdout);
  assert.match(out.stdout, /pass\trevision/);
});

test('several revisions with none marked head block instead of failing', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head }).replace(`## Source revision\n\n${head}, clean tree`, `## Source revision\n\nrev ${'0'.repeat(40)} clean\nrev ${head} clean`));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 2, out.stdout);
  assert.match(out.stdout, /block\trevision\t.*none is marked head/);
});

test('a verifier scratch file is ignored under --dirty-scope tracked', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head }));
  writeFileSync(join(dir, 'scratch.txt'), 'verifier notes\n');
  const scoped = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log', '--dirty-scope', 'tracked']);
  assert.equal(scoped.code, 0, scoped.stdout);
  assert.match(scoped.stdout, /pass\tdirty state\tclean, 0 changed paths, tracked only/);
  const wide = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(wide.code, 1, wide.stdout);
  assert.match(wide.stdout, /fail\tdirty state/);
});

test('a class cell naming another word fails instead of inheriting the result class', () => {
  const { dir, head, docs } = workspace();
  write(docs, 'result.md', result({ head, classes: 'actual, independent', rows: '| page | pass | surface: rendered | class: synthethic |' }));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', head, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 1, out.stdout);
  assert.match(out.stdout, /fail\tacceptance row\tpage: "class: synthethic" is not class: actual or class: synthetic/);
});

test('a stale requested revision fails before an ambiguous field blocks', () => {
  const { dir, head, docs } = workspace();
  const other = '0'.repeat(40);
  write(docs, 'result.md', result({ head }).replace(`## Source revision\n\n${head}, clean tree`, `## Source revision\n\nrev ${other} clean\nrev ${head} clean`));
  const out = run(dir, ['--result', join(docs, 'result.md'), '--revision', other, '--evidence', 'evidence/run.log']);
  assert.equal(out.code, 1, out.stdout);
  assert.match(out.stdout, /fail\tstale revision\trun asked for 0{40}, the checkout is at /);
  assert.doesNotMatch(out.stdout, /block\trevision\t.*none is marked head/);
});
