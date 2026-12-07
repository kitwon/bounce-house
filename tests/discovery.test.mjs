import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('..', import.meta.url));
const piVersion = execFileSync('pi', ['--version'], { encoding: 'utf8' }).trim();
const piRoot = join(
  process.env.HOME,
  '.pi/agent/install/releases',
  piVersion,
  'node_modules/@earendil-works/pi-coding-agent/dist/core',
);

async function publishedNames(source) {
  const { DefaultPackageManager } = await import(pathToFileURL(join(piRoot, 'package-manager.js')).href);
  const cwd = mkdtempSync(join(tmpdir(), 'bh-cwd-'));
  const agentDir = mkdtempSync(join(tmpdir(), 'bh-agent-'));
  const empty = { packages: [] };
  const manager = new DefaultPackageManager({
    cwd,
    agentDir,
    settingsManager: {
      getGlobalSettings: () => empty,
      getProjectSettings: () => empty,
    },
  });
  const resolved = await manager.resolveExtensionSources([source], { temporary: true });
  return {
    resolved,
    names: resolved.skills.map(item => {
      const text = readFileSync(item.path, 'utf8');
      return text.match(/^name: (.+)$/m)[1];
    }).sort(),
  };
}

const workflowNames = ["create-verification-skill", "deslop", "generate-widget-test-page", "go-pikachu", "how", "ios-safari-debugging", "knock-off", "maintain-verification-skill", "no-comments", "pr", "principle-attack-the-premise", "principle-boundary-discipline", "principle-build-the-lever", "principle-custom-layout-merchant", "principle-encode-lessons-in-structure", "principle-exhaust-the-design-space", "principle-experience-first", "principle-explain-the-number", "principle-fix-root-causes", "principle-foundational-thinking", "principle-guard-the-context-window", "principle-laziness-protocol", "principle-make-operations-idempotent", "principle-migrate-callers-then-delete-legacy-apis", "principle-minimize-reader-load", "principle-model-the-domain", "principle-never-block-on-the-human", "principle-outcome-oriented-execution", "principle-prove-it-works", "principle-redesign-from-first-principles", "principle-separate-before-serializing-shared-state", "principle-sequence-verifiable-units", "principle-subtract-before-you-add", "principle-test-behavior-not-implementation", "principle-type-system-discipline", "show-me-your-work", "tdd", "technical-writing", "unslop", "verify-storefront-page", "why"];

test('the standalone package exposes the same simple workflow', async () => {
  const { names } = await publishedNames(join(root, 'packages/pikachu-mode'));
  assert.deepEqual(names, workflowNames);
  for (const removed of ['pstack', 'setup-pikachu', 'figure-it-out', 'feature', 'bugfix', 'shipping']) assert.equal(names.includes(removed), false, removed);
});

test('the repository root package publishes no skills or extension code of its own', async () => {
  const { names, resolved } = await publishedNames(root);
  assert.deepEqual(names, []);
  // With no pi manifest, pi registers the source directory itself and no extension code.
  const rootPath = resolve(root);
  assert.deepEqual(resolved.extensions.map(item => resolve(item.path)).filter(path => path !== rootPath), []);
});

test('storefront input check blocks each service and does not apply', () => {
  const script = join(root, 'packages/pikachu-mode/skills/verify-storefront-page/scripts/check-inputs.mjs');
  const blocked = spawnSync(process.execPath, [script, 'shop'], { encoding: 'utf8' });
  assert.equal(blocked.status, 2);
  const shopBlocked = JSON.parse(blocked.stdout);
  assert.equal(shopBlocked.verdict, 'blocked');
  assert.equal(shopBlocked.applied, false);
  assert.ok(shopBlocked.missing.includes('SHOP_REPO_ROOT'));
  assert.ok(shopBlocked.missing.includes('STAGING_NAMESPACE'));

  const lesBlocked = spawnSync(process.execPath, [script, 'les'], { encoding: 'utf8' });
  assert.equal(lesBlocked.status, 2);
  assert.equal(JSON.parse(lesBlocked.stdout).verdict, 'blocked');

  const env = {
    ...process.env,
    SHOP_REPO_ROOT: '/caller/shop',
    LES_REPO_ROOT: '/caller/les',
    STOREFRONT_URL: 'https://example.invalid',
    AWS_PROFILE: 'caller',
    STAGING_ACCOUNT_ID: '000000000000',
    AWS_REGION: 'caller-region',
    STAGING_CONTEXT: 'caller-context',
    STAGING_NAMESPACE: 'caller-namespace',
  };
  const shopPlan = JSON.parse(spawnSync(process.execPath, [script, 'shop'], { encoding: 'utf8', env }).stdout);
  const lesPlan = JSON.parse(spawnSync(process.execPath, [script, 'les'], { encoding: 'utf8', env }).stdout);
  assert.equal(shopPlan.verdict, 'plan');
  assert.equal(shopPlan.applied, false);
  assert.equal(shopPlan.plan.path, 'shop-staging-files');
  assert.equal(lesPlan.plan.path, 'les-local-process');
  assert.notEqual(shopPlan.plan.path, lesPlan.plan.path);
  assert.match(shopPlan.plan.commands.join('\n'), /staging-dev-axi sync/);
  assert.doesNotMatch(lesPlan.plan.commands.join('\n'), /staging-dev-axi (sync|upload)/);
});

test('the project .pi settings load the package skills without loading extension code', async () => {
  const settings = JSON.parse(readFileSync(join(root, '.pi/settings.json'), 'utf8'));
  const { DefaultPackageManager } = await import(pathToFileURL(join(piRoot, 'package-manager.js')).href);
  const manager = new DefaultPackageManager({
    cwd: root,
    agentDir: mkdtempSync(join(tmpdir(), 'bh-agent-')),
    settingsManager: {
      getGlobalSettings: () => ({ packages: [] }),
      getProjectSettings: () => settings,
      isProjectTrusted: () => true,
    },
  });
  const resolved = await manager.resolve();
  assert.deepEqual(resolved.installFailures, []);
  assert.deepEqual(settings.packages, ['../packages/pikachu-mode', '../packages/staging-dev-axi']);
  const repo = root.replace(/\/$/, '');
  const inside = path => path.startsWith(`${repo}/`) && path.slice(repo.length + 1);
  assert.deepEqual(resolved.extensions.map(item => inside(item.path)).filter(Boolean), [], 'project discovery loads no extension code');
  const nameOf = item => readFileSync(item.path, 'utf8').match(/^name: (.+)$/m)[1];
  const names = resolved.skills.filter(item => inside(item.path)).map(nameOf);
  const shadowing = new Set(resolved.skills.filter(item => !inside(item.path)).map(nameOf));
  assert.equal(new Set(names).size, names.length, 'no skill loads twice');
  for (const name of names) assert.ok([...workflowNames, 'staging-dev-axi'].includes(name), `${name} is not a package skill`);
  for (const name of [...workflowNames, 'staging-dev-axi']) {
    assert.ok(names.includes(name) || shadowing.has(name), `${name} missing without a shadowing user skill`);
  }
});

test('LES runner blocks missing input before any process start', () => {
  const result = spawnSync('bash', [join(root, 'packages/pikachu-mode/skills/verify-storefront-page/les/scripts/run.sh')], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH },
  });
  assert.notEqual(result.status, 0);
  assert.match(`${result.stderr}${result.stdout}`, /LES_REPO_ROOT/);
});
