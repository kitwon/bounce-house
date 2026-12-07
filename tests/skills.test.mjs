import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = path => readFileSync(path, 'utf8');
const skillRoot = join(root, 'packages/pikachu-mode/skills');
const goPikachu = join(skillRoot, 'go-pikachu');

const playbooks = [
  'bug-fix', 'feature', 'investigation', 'pause-safely', 'perf-issue',
  'prototype', 'refactoring', 'runtime-forensics', 'trace-forensics', 'visual-parity',
];
const workflowSkills = [
  'create-verification-skill', 'how', 'maintain-verification-skill', 'tdd', 'technical-writing', 'why',
];
const retained = ['deslop', 'generate-widget-test-page', 'ios-safari-debugging', 'knock-off', 'no-comments', 'pr', 'show-me-your-work', 'unslop', 'verify-storefront-page'];
const principleSkills = [
  'principle-attack-the-premise', 'principle-boundary-discipline', 'principle-build-the-lever',
  'principle-custom-layout-merchant', 'principle-encode-lessons-in-structure',
  'principle-exhaust-the-design-space', 'principle-experience-first', 'principle-explain-the-number',
  'principle-fix-root-causes', 'principle-foundational-thinking', 'principle-guard-the-context-window',
  'principle-laziness-protocol', 'principle-make-operations-idempotent',
  'principle-migrate-callers-then-delete-legacy-apis', 'principle-minimize-reader-load',
  'principle-model-the-domain', 'principle-never-block-on-the-human', 'principle-outcome-oriented-execution',
  'principle-prove-it-works', 'principle-redesign-from-first-principles',
  'principle-separate-before-serializing-shared-state', 'principle-sequence-verifiable-units',
  'principle-subtract-before-you-add', 'principle-test-behavior-not-implementation',
  'principle-type-system-discipline',
];
const publicNames = ['go-pikachu', ...workflowSkills, ...retained, ...principleSkills, 'staging-dev-axi'];
const retired = [...playbooks, 'route'];
const skillFiles = directory => readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
  const path = join(directory, entry.name);
  return entry.isDirectory() ? skillFiles(path) : entry.name === 'SKILL.md' ? [path] : [];
});
const manifestRoots = [
  skillRoot,
  join(root, 'packages/staging-dev-axi/skills'),
];
const files = manifestRoots.flatMap(skillFiles);
const unpublished = new Set(['shipping', 'orchestrate', 'swarm', 'setup-pstack', 'pstack']);
const markdownFiles = directory => readdirSync(directory, { recursive: true })
  .filter(name => name.endsWith('.md'))
  .map(name => join(directory, name));
const modelPin = /grok-|claude-|gpt-|setup-pstack|poteto-agent|xhigh/;

test('distribution publishes go-pikachu, the workflow skills and the retained skills once', () => {
  const workflow = JSON.parse(read(join(root, 'packages/pikachu-mode/package.json')));
  assert.equal(workflow.name, 'go-pikachu');
  assert.equal(workflow.pi, undefined, 'skills load from the conventional skills/ directory');
  assert.ok(existsSync(join(root, 'packages/pikachu-mode/skills')));
  const names = files.map(path => read(path).match(/^name: (.+)$/m)?.[1]);
  assert.deepEqual(names.sort(), publicNames.sort());
  assert.equal(new Set(names).size, names.length);
  for (const path of files) {
    assert.match(read(path), /^description: /m);
  }
  for (const name of workflowSkills) {
    assert.match(
      read(join(skillRoot, name, 'SKILL.md')),
      /^disable-model-invocation: true$/m,
      `${name} must not be model-invocable`,
    );
  }
  assert.deepEqual(
    readdirSync(skillRoot).filter(name => name.startsWith('principle-')).sort(),
    principleSkills,
  );
  assert.equal(existsSync(join(skillRoot, 'pstack')), false);
  assert.equal(existsSync(join(root, 'resources')), false);
});

test('the skill installs the staging-dev-axi executable from the repository when it is missing', () => {
  const cli = './packages/staging-dev-axi/bin/staging-dev-axi.js';
  assert.deepEqual(JSON.parse(read(join(root, 'package.json'))).bin, { 'staging-dev-axi': cli });
  assert.ok(existsSync(join(root, cli)));
  const install = 'pnpm add --global git+ssh://git@ssh.bitbucket.org/starlinglabs/bounce-house.git';
  const skill = read(join(root, 'packages/staging-dev-axi/skills/staging-dev-axi/SKILL.md'));
  assert.match(skill, /^## Tool ready$/m);
  assert.match(skill, /command -v staging-dev-axi/);
  assert.ok(skill.includes(install), 'the skill must print the global install command');
  assert.ok(read(join(root, 'packages/staging-dev-axi/README.md')).includes(install));
});

test('each workflow body has exactly one owner: a go-pikachu playbook or a workflow skill', () => {
  const playbookFiles = readdirSync(join(goPikachu, 'playbooks')).sort();
  assert.deepEqual(playbookFiles, playbooks.map(name => `${name}.md`).sort());
  for (const name of playbooks) {
    const text = read(join(goPikachu, 'playbooks', `${name}.md`));
    assert.match(text, /^#|^### /, `${name} needs a title`);
    assert.equal(text.startsWith('---'), false, `${name} must not carry SKILL frontmatter`);
    assert.doesNotMatch(text, /\*\*Explicit only\.\*\*/, `${name} is retained, not explicit-only`);
  }
  for (const name of workflowSkills) {
    const text = read(join(skillRoot, name, 'SKILL.md'));
    assert.match(text, new RegExp(String.raw`^name: ${name}$`, 'm'), `${name} needs its skill name`);
    assert.match(text, /^description: .+$/m, `${name} needs its activation rule`);
    assert.match(text, /^disable-model-invocation: true$/m, `${name} must stay explicit-only`);
    assert.match(text, /^\*\*Explicit only\.\*\*/m, `${name} must say it is explicit-only`);
    assert.match(text, /references\/contract\.md/, `${name} must point at the contract`);
    assert.equal(
      existsSync(join(goPikachu, 'playbooks', `${name}.md`)),
      false,
      `${name} is owned twice: playbook and skill`,
    );
  }
  for (const name of retired) {
    assert.equal(existsSync(join(skillRoot, name)), false, `${name} still has a skill directory`);
  }
});

test('go-pikachu reaches every playbook, workflow skill and retained skill from one entry', () => {
  const entry = read(join(goPikachu, 'SKILL.md'));
  assert.match(entry, /^disable-model-invocation: true$/m);
  assert.match(entry, /references\/contract\.md/);
  assert.match(entry, /references\/passes\/handoff\.md/);
  for (const name of playbooks) {
    assert.match(entry, new RegExp(String.raw`\]\(playbooks/${name}\.md\)`), `no row for ${name}`);
  }
  for (const name of workflowSkills) {
    assert.match(entry, new RegExp(String.raw`\]\(\.\./${name}/SKILL\.md\)`), `no row for ${name}`);
  }
  for (const name of retained) {
    assert.match(entry, new RegExp(String.raw`\]\(\.\./${name}/SKILL\.md\)`), `no row for ${name}`);
  }
  assert.match(entry, /`staging-dev-axi` skill/);
  assert.match(entry, /Explicit names win/);
  assert.match(entry, /matrix\.md/);
  assert.doesNotMatch(entry, modelPin);
});

test('the activation matrix maps every entry to a file, a rule and a case', () => {
  const matrix = read(join(goPikachu, 'matrix.md'));
  const rows = matrix.split('\n').filter(line => /^\| [a-z]/.test(line));
  const byFile = new Map();
  for (const row of rows) {
    const cells = row.split('|').map(cell => cell.trim());
    const entry = cells[1];
    const file = cells[2].replaceAll('`', '');
    const rule = cells[3];
    const evidence = cells[4];
    byFile.set(file, { entry, rule, evidence });
    assert.ok(evidence && evidence.length > 0, `no evidence case for ${entry}`);
    assert.ok(
      /^(Explicit|Inferred|Conditional|Mandatory)/.test(rule),
      `rule class missing for ${entry}: ${rule}`,
    );
    const resolved = resolve(goPikachu, file);
    if (file.includes('*')) continue;
    assert.ok(existsSync(resolved), `matrix file missing on disk: ${file}`);
  }
  for (const name of playbooks) {
    assert.ok(byFile.has(`playbooks/${name}.md`), `matrix has no playbook row for ${name}`);
  }
  for (const name of workflowSkills) {
    const row = byFile.get(`../${name}/SKILL.md`);
    assert.ok(row, `matrix has no workflow-skill row for ${name}`);
    assert.match(row.rule, /^Explicit/, `${name} must not be inferred`);
  }
  for (const name of retained) {
    assert.ok(byFile.has(`../${name}/SKILL.md`), `matrix has no retained row for ${name}`);
  }
  for (const pass of ['handoff', 'benchmark-checklist']) {
    assert.ok(byFile.has(`references/passes/${pass}.md`), `matrix has no pass row for ${pass}`);
  }
  assert.ok(byFile.has('../unslop/SKILL.md'));
  assert.deepEqual(
    [...byFile.keys()].filter(file => file.includes('principle-')),
    ['../principle-custom-layout-merchant/SKILL.md', '../principle-experience-first/SKILL.md', '../principle-prove-it-works/SKILL.md'],
  );
  assert.match(matrix, /\(one question\)/);
  assert.match(matrix, /\(no playbook: handoff\)/);
});

test('skill links stay inside the package so an out-of-repo install resolves', () => {
  const packageRoot = join(root, 'packages/pikachu-mode');
  for (const path of skillFiles(skillRoot)) {
    for (const match of read(path).matchAll(/\]\(([^)#\s]+)\)/g)) {
      const target = match[1];
      if (/^(https?:|#)/.test(target)) continue;
      const resolved = resolve(dirname(path), target);
      assert.ok(
        resolved.startsWith(`${packageRoot}/`),
        `${path} links outside the package: ${target}`,
      );
    }
  }
  const matrix = read(join(goPikachu, 'matrix.md'));
  assert.doesNotMatch(matrix, /\.\.\/\.\.\/\.\.\//, 'matrix points outside the package');
});

test('public skills link the contract and do not invoke retired or unpublished names', () => {
  const passNames = new Set(
    readdirSync(join(goPikachu, 'references/passes'))
      .filter(name => name.endsWith('.md'))
      .map(name => name.replace(/\.md$/, '')),
  );
  for (const path of files) {
    if (!path.endsWith('/pr/SKILL.md')) assert.match(read(path), /references\/contract\.md/, `${path} does not link the contract`);
    for (const match of read(path).matchAll(/\/skill:([a-z0-9-]+)/g)) {
      assert.ok(publicNames.includes(match[1]), `${path} invokes unknown ${match[1]}`);
    }
  }
  const banned = [...unpublished, ...retired].filter(
    name => !publicNames.includes(name) && !passNames.has(name),
  );
  for (const path of [...files, ...markdownFiles(goPikachu)]) {
    const text = read(path);
    for (const name of banned) {
      const invocation = new RegExp(
        String.raw`/skill:${name}\b|\b(?:invoke|load|route)(?: the)? ${name}\b|\b${name} skill\b|/${name}/SKILL\.md`,
      );
      assert.equal(invocation.test(text), false, `${path} invokes retired ${name}`);
    }
  }
});

test('how allows an authorized read-only subagent without pinning a model and the package pins no model', () => {
  const how = read(join(skillRoot, 'how', 'SKILL.md'));
  assert.match(how, /authorized read-only subagent runner/);
  assert.match(how, /Omit model, effort, and provider|omitting model, effort, and provider/i);
  assert.match(how, /in this session/);
  assert.match(how, /### Overview` and `### Key Concepts/);
  assert.match(read(join(skillRoot, 'technical-writing', 'SKILL.md')), /Do not read its parent, sibling directories, or a launch brief/);
  assert.equal(existsSync(join(skillRoot, 'how', 'references')), false);
  assert.equal(existsSync(join(skillRoot, 'why', 'references')), false);
  assert.ok(existsSync(join(goPikachu, 'worker.md')));
  assert.match(read(join(goPikachu, 'references/NOTICE.md')), /93b916d4a1e806507e22f4716b352fa91f2b227e/);
  assert.equal(existsSync(join(goPikachu, 'references/passes/arena.md')), false);
  assert.equal(existsSync(join(goPikachu, 'references/passes/interrogate.md')), false);
  assert.equal(existsSync(join(goPikachu, 'references/passes/interrogate')), false);
  const pin = /grok-|claude-|gpt-|xhigh|setup-pstack|poteto-agent|subagent_type|reviewer model|Model diversity/;
  for (const path of markdownFiles(skillRoot)) {
    assert.doesNotMatch(read(path), pin, `${path} pins a model or a reviewer fanout`);
  }
});

test('section widgets stay reachable from the storefront map', () => {
  const script = join(skillRoot, 'verify-storefront-page/scripts/check-section-widgets.mjs');
  const result = spawnSync(process.execPath, [script], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /feature map ok/);
  assert.equal(existsSync(join(skillRoot, 'verify-storefront-page/features/varm')), false);
});

test('custom-layout triage labels and widget theme exceptions stay explicit', () => {
  const principle = read(join(skillRoot, 'principle-custom-layout-merchant/SKILL.md'));
  const widgets = read(join(skillRoot, 'verify-storefront-page/features/section-widgets/README.md'));
  for (const label of ['confirmed', 'possible', 'unknown', 'normal', 'editor-only']) {
    assert.match(principle, new RegExp(label));
  }
  assert.match(principle, /Do not classify from any of these alone/);
  assert.match(principle, /using_layout_v2_theme\?/);
  assert.match(principle, /layout_engine_service_\*/);
  assert.match(principle, /Do not write "no impact"/);
  assert.match(principle, /Do not add an approval stop/);
  assert.match(principle, /app\/views\/v2_shared/);
  assert.match(widgets, /not a live pass/);
  assert.match(widgets, /### Source-backed theme exceptions/);
  assert.match(widgets, /The folder is not a Varm-only map/);
});

test('public docs and skill links resolve', () => {
  const docs = ['README.md', 'packages/pikachu-mode/README.md']
    .map(path => join(root, path));
  const mdFiles = [...files, ...docs, ...markdownFiles(goPikachu)];
  mdFiles.push(...readdirSync(join(skillRoot, 'verify-storefront-page'), { recursive: true })
    .filter(name => name.endsWith('.md'))
    .map(name => join(skillRoot, 'verify-storefront-page', name)));
  const pinnedRoots = ['go-pikachu', 'how', 'why', 'tdd', 'technical-writing'];
  for (const path of mdFiles) {
    if (pinnedRoots.some(name => path.includes(`${join('skills', name)}${join('')}` ) || path.includes(`${join('skills', name)}/`))) {
      assert.doesNotMatch(read(path), modelPin, `${path} pins a model`);
    }
    for (const match of read(path).matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
      const target = match[1].split('#')[0];
      if (!target || /^(?:https?:|mailto:)/.test(target) || target.includes('<')) continue;
      if (!target.includes('/') && !target.includes('.')) continue;
      assert.ok(existsSync(resolve(dirname(path), target)), `${path}: missing ${target}`);
    }
  }
});

test('service identity documents URL preflight and LES media-carousel rename dual-accept', () => {
  const identity = read(join(skillRoot, 'verify-storefront-page/references/service-identity.md'));
  assert.match(identity, /## URL preflight \(reject, never pass\)/);
  assert.match(identity, /pdp-media-carousel/);
});

test('member Messages recipe pins source controls and refuses a send', () => {
  const member = read(join(skillRoot, 'verify-storefront-page/features/member-surfaces.md'));
  assert.match(member, /## Messages tab/);
  assert.match(member, /customer\/messages/);
  assert.match(member, /shop_message_send_disabled/);
  assert.match(member, /customer_message_send_disabled` is not the key/);
  assert.match(member, /messages\.login_disabled_placehoder/);
  assert.match(member, /messages\.login_error_toast/);
  assert.match(member, /messages\.disabled_placehoder/);
  assert.match(member, /messages\.error_toast/);
  assert.match(member, /A raw key is a pass for the copy check/);
  assert.match(member, /kingsman_v2/);
  assert.match(member, /#message_text/);
  assert.match(member, /#btn-submit-message/);
  assert.match(member, /#submit-message-recaptcha/);
  assert.match(member, /CommentsFormController/);
  assert.match(member, /POST \/api\/messages/);
  assert.match(member, /label the evidence `stub`/);
  assert.doesNotMatch(member, /系統優化升級中/);
  assert.match(member, /SLINE_LAYOUT_RENDERED/);
  assert.match(member, /Do not require `#MEMBER_CENTER` on a Shop document/);
  assert.match(read(join(skillRoot, 'verify-storefront-page/features/README.md')), /member-surfaces\.md#messages-tab/);
});

test('LES main.js BaseCarousel path map pins revamp behaviour separately from DOM mount', () => {
  const carousel = read(join(skillRoot, 'verify-storefront-page/features/carousel-mobile.md'));
  assert.match(carousel, /### LES main\.js BaseCarousel path map \(PR659\)/);
  assert.match(carousel, /0bae4dd33e1d084e7eeaf43139dee095f087757f/);
  assert.match(carousel, /bitbucket\.org\/starlinglabs\/layout-engine-service\/pull-requests\/659/);
  assert.match(carousel, /main-js-coverage\.md/);
  assert.match(carousel, /One BaseCarousel edit lands on both routes/);
  assert.match(carousel, /\*\*v2026 main\.js behaviour \(closes G1\)\.\*\*/);
  assert.match(carousel, /v2026 mount \(DOM \+ assets — not behaviour\)/);
  assert.match(carousel, /never closes the main\.js path map/);
  assert.match(carousel, /_atLoopBoundary/);
  assert.match(carousel, /media-lightbox--at-start/);
  assert.match(carousel, /skipped-by-captain/);
  assert.match(carousel, /pdp-media-carousel/);
  assert.doesNotMatch(carousel, /\*\*v2026 regression\.\*\* Navigate the same product with `pdp_v2026=true`; require\s+`media-gallery media-carousel` with SSR media and assets, and no `\.js-prod-mobile`\./);
});

