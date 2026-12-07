import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = path => readFileSync(path, 'utf8');
const goPikachu = join(root, 'packages/pikachu-mode/skills/go-pikachu');
const entry = read(join(goPikachu, 'SKILL.md'));
const matrix = read(join(goPikachu, 'matrix.md'));
const readme = read(join(root, 'README.md'));

const playbooks = readdirSync(join(goPikachu, 'playbooks'))
  .filter(name => name.endsWith('.md'))
  .map(name => name.replace(/\.md$/, ''))
  .sort();
const workflowSkills = [
  'create-verification-skill', 'how', 'maintain-verification-skill', 'tdd', 'technical-writing', 'why',
];

test('go-pikachu is one explicit front door that loads its own playbooks', () => {
  assert.match(entry, /^disable-model-invocation: true$/m);
  assert.match(entry, /references\/contract\.md/);
  assert.match(entry, /references\/passes\/handoff\.md/);
  assert.match(entry, /playbooks\/<name>\.md/);
  assert.equal(playbooks.length, 10);
  for (const name of playbooks) {
    assert.match(entry, new RegExp(String.raw`\]\(playbooks/${name}\.md\)`), `no row for ${name}`);
    assert.ok(existsSync(join(goPikachu, 'playbooks', `${name}.md`)));
  }
});

test('go-pikachu loads the workflow skills at their own SKILL.md and keeps them explicit', () => {
  assert.equal(workflowSkills.length, 6);
  for (const name of workflowSkills) {
    const text = read(join(root, 'packages/pikachu-mode/skills', name, 'SKILL.md'));
    assert.ok(existsSync(join(root, 'packages/pikachu-mode/skills', name, 'SKILL.md')), `missing skill ${name}`);
    assert.match(entry, new RegExp(String.raw`\]\(\.\./${name}/SKILL\.md\)`), `no row for ${name}`);
    assert.match(text, /^disable-model-invocation: true$/m, `${name} is model-invocable`);
    assert.match(text, /\*\*Explicit only\.\*\*/, `${name} lost its explicit-only marker`);
    assert.match(
      matrix,
      new RegExp(String.raw`\| ${name} \| \x60\.\./${name}/SKILL\.md\x60 \| Explicit \|`),
      `matrix row is not explicit: ${name}`,
    );
    assert.equal(
      existsSync(join(goPikachu, 'playbooks', `${name}.md`)),
      false,
      `${name} still has a duplicate playbook`,
    );
  }
});

test('published principle skills are the 24 upstream principles plus custom-layout merchant', () => {
  const principles = readdirSync(join(root, 'packages/pikachu-mode/skills'))
    .filter(name => name.startsWith('principle-'))
    .sort();
  assert.deepEqual(principles, [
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
  ]);
  for (const name of principles) {
    assert.ok(existsSync(join(root, 'packages/pikachu-mode/skills', name, 'SKILL.md')), `missing skill ${name}`);
  }
  assert.match(entry, /principle-custom-layout-merchant\/SKILL\.md/);
  assert.match(entry, /principle-experience-first\/SKILL\.md/);
  assert.match(entry, /principle-prove-it-works\/SKILL\.md/);
  assert.match(matrix, /\| principle-custom-layout-merchant \|/);
  assert.match(matrix, /\| principle-experience-first \|/);
  assert.match(matrix, /\| principle-prove-it-works \|/);
  assert.doesNotMatch(entry, /principle-(?!custom-layout-merchant|experience-first|prove-it-works)/);
  assert.doesNotMatch(matrix, /\| principle-(?!custom-layout-merchant|experience-first|prove-it-works)/);
});

test('every retained skill and pass is listed with an activation rule', () => {
  for (const name of ['verify-storefront-page', 'ios-safari-debugging']) {
    assert.match(entry, new RegExp(String.raw`\]\(\.\./${name}/SKILL\.md\)`), `no row for ${name}`);
  }
  assert.match(entry, /`staging-dev-axi` skill/);
  for (const pass of ['handoff']) {
    assert.match(entry, new RegExp(pass), `entry does not name the ${pass} pass`);
    assert.ok(existsSync(join(goPikachu, 'references/passes', `${pass}.md`)));
  }
  assert.match(read(join(goPikachu, 'playbooks/perf-issue.md')), /benchmark-checklist\.md/);
  assert.match(read(join(goPikachu, 'playbooks/bug-fix.md')), /Opening a PR/);
  assert.doesNotMatch(entry, /passes\/(arena|interrogate|unslop|encode-lessons)|architect\/SKILL/);
  assert.match(entry, /Long-running, unattended, autonomous, or multi-phase work[\s\S]{0,280}show-me-your-work\/SKILL\.md/);
  assert.match(matrix, /\| show-me-your-work \|/);

  assert.match(entry, /A pass is not a `\/skill:` command/);
});

test('the matrix records a case for every entry and the non-playbook outcomes', () => {
  const rows = matrix.split('\n').filter(line => /^\| [a-z]/.test(line));
  assert.ok(rows.length >= 20, `matrix rows look truncated: ${rows.length}`);
  for (const row of rows) {
    const cells = row.split('|').map(cell => cell.trim());
    assert.ok(cells[4]?.length > 0, `missing evidence case: ${cells[1]}`);
  }
  assert.match(matrix, /\| "The export is a mess\." \| `\(one question\)` \|/);
  assert.match(matrix, /\(no playbook: handoff\)/);
  assert.match(matrix, /Explicit naming wins/);
  assert.match(matrix, /Reachability is proven/);
  assert.match(matrix, /Live external surfaces are not covered/);
});

test('playbooks keep their bodies and reference the skill-contained paths', () => {
  const admitted = [
    ...workflowSkills.map(name => `../../${name}/SKILL.md`),
  ];
  for (const name of playbooks) {
    const text = read(join(goPikachu, 'playbooks', `${name}.md`));
    assert.match(text, /^#|^### /, `${name} needs a title`);
    assert.equal(text.startsWith('---'), false, `${name} must not be a SKILL.md`);
    assert.doesNotMatch(text, /resources\/workflow/, `${name} still points at the old root`);
    assert.doesNotMatch(
      text,
      /\]\(\.\.\/references\/(?:architect|how|why|create-verification-skill|show-me-your-work)\//,
      `${name} still points at a moved reference tree`,
    );
    for (const match of text.matchAll(/\]\(([^)#]+)\)/g)) {
      const target = match[1];
      if (/^(?:https?:|mailto:)/.test(target)) continue;
      assert.ok(
        existsSync(resolve(dirname(join(goPikachu, 'playbooks', `${name}.md`)), target)),
        `${name}: missing ${target}`,
      );
    }
  }
  assert.ok(admitted.length > 0);
});

test('the explicit-only set lives in the workflow skills, not the playbooks', () => {
  for (const name of playbooks) {
    assert.doesNotMatch(
      read(join(goPikachu, 'playbooks', `${name}.md`)),
      /\*\*Explicit only\.\*\*/,
      `${name} is retained and must not claim explicit-only`,
    );
  }
  for (const name of workflowSkills) {
    assert.match(read(join(root, 'packages/pikachu-mode/skills', name, 'SKILL.md')), /\*\*Explicit only\.\*\*/);
  }
});

test('documentation describes the split entry point rather than the old route skill', () => {
  assert.match(readme, /skills\/go-pikachu\/SKILL\.md/);
  assert.match(readme, /go-pikachu\/playbooks/);
  assert.match(readme, /`packages\/pikachu-mode\/skills\/<name>\/SKILL\.md`/);
  assert.match(readme, /technical-writing/);
  assert.match(readme, /principle-custom-layout-merchant/);
  assert.doesNotMatch(readme, /skills\/route|resources\/workflow|principle-(?!custom-layout-merchant|experience-first|prove-it-works)|docs\/guidebook|docs\/architecture/);
});
