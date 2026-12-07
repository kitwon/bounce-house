#!/usr/bin/env node
// Deterministic half of knock-off. It judges documented facts only; whether a claim is true stays with the agent.
import { accessSync, constants, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const FIELDS = [
  'task',
  'source revision',
  'acceptance rows',
  'evidence',
  'evidence class',
  'verdict',
  'blockers',
  'next owner',
];
const MANAGED_FIELDS = ['why', 'how', ...FIELDS.slice(1)];
const VERDICTS = ['pass', 'fail', 'blocked', 'inconclusive'];
const VERDICT_WORDS = [...VERDICTS, 'not applicable'];
const FIELD_ALIASES = {
  evidence: ['evidence log'],
  task: ['task and accepted scope'],
  'source revision': [
    'source revision and dirty state',
    'source revision (git rev-parse head) and dirty state',
  ],
};
const CLASS_WORDS = { evidence: ['actual', 'synthetic'], independence: ['independent', 'serial'] };
// A row may name the surface it requires. Anything else is a narrow claim, which synthetic evidence can support.
const SURFACES = ['live', 'deployed', 'rendered'];
const LOCAL_PATH = /(^|[\s("'`])(file:\/\/|\/Users\/[A-Za-z]|\/home\/[a-z]|~\/|[A-Za-z]:\\)/m;
const IMAGE = /\.(png|jpe?g|gif|webp|svg|avif)$/i;
const INCIDENTAL_EMPTY_STDERR = /^(?:stderr(?:\.(?:log|txt))?|.+\.stderr(?:\.(?:log|txt))?)$/i;

const args = parseArgs(process.argv.slice(2));
const checks = [];
const usage = [];
if (args.error) usage.push(args.error);

function parseArgs(argv) {
  const opts = { evidence: [], json: false };
  const valueOptions = new Map([
    ['--repo', 'repo'],
    ['--result', 'result'],
    ['--revision', 'revision'],
    ['--pr-body', 'prBody'],
    ['--pr-snapshot', 'prSnapshot'],
    ['--pr-api', 'prApi'],
    ['--pr-url', 'prUrl'],
    ['--pr-skill', 'prSkill'],
  ]);
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const value = () => {
      const next = argv[index + 1];
      if (next === undefined || next.startsWith('--')) return null;
      index += 1;
      return next;
    };
    if (arg === '--json') { opts.json = true; continue; }
    const option = valueOptions.get(arg);
    if (option) {
      const v = value();
      if (v) opts[option] = v;
      else opts.error = `${arg} needs a value`;
      continue;
    }
    if (arg === '--dirty-scope') {
      const v = value();
      if (v === 'tracked' || v === 'all') opts.dirtyScope = v;
      else opts.error = '--dirty-scope takes tracked or all';
      continue;
    }
    if (arg === '--evidence') {
      let found = false;
      while (argv[index + 1] !== undefined && !argv[index + 1].startsWith('--')) {
        opts.evidence.push(argv[index + 1]);
        index += 1;
        found = true;
      }
      if (!found) opts.error = '--evidence needs a value';
      continue;
    }
    if (arg.startsWith('--evidence=')) { opts.evidence.push(arg.slice('--evidence='.length)); continue; }
    opts.error = `unknown argument: ${arg}`;
  }
  return opts;
}

for (const message of usage) checks.push(['block', 'arguments', message]);
if (!args.result) checks.push(['block', 'result', '--result not given, nothing to verify']);
if (!args.repo) checks.push(['block', 'repository', '--repo not given, the revision and dirty state stay unverified']);

const base = args.repo ? resolve(args.repo) : process.cwd();
const pathOf = (value) => resolve(base, value);

const resultPath = args.result ? pathOf(args.result) : null;
let resultText = null;
if (resultPath) {
  try {
    if (statSync(resultPath).isFile()) resultText = readFileSync(resultPath, 'utf8');
  } catch {
    // An inaccessible submission is a missing review input.
  }
  if (resultText === null) checks.push(['block', 'result', `cannot read ${resultPath}`]);
}

const managed = resultText !== null && /^##[ \t]+(?:Evidences|Reviewer verdict)[ \t]*\r?$/im.test(resultText);
if (!managed && !args.evidence.length) checks.push(['block', 'evidence', '--evidence not given, nothing to verify']);
const artifactPaths = [];
let fields = new Map();
if (resultText !== null) {
  fields = managed ? readSubmission(resultText) : readFields(resultText);
  for (const field of managed ? MANAGED_FIELDS : FIELDS) {
    if (!fieldBody(fields, field)) checks.push(['block', `result: ${field}`, 'the contract field is missing']);
  }
}

if (resultText !== null && fields.size) {
  const declared = verdictOf(fieldBody(fields, 'verdict'), VERDICTS);
  if (declared === null) {
    checks.push(['fail', 'verdict', `"${fieldBody(fields, 'verdict').split('\n')[0] ?? ''}" is not one of ${VERDICTS.join(', ')}`]);
  } else {
    checks.push(['pass', 'verdict', `declared ${declared}`]);
  }

  const classes = classify(fieldBody(fields, 'evidence class'));
  if (!classes.evidence) checks.push(['fail', 'evidence class', `name one of ${CLASS_WORDS.evidence.join(', ')}`]);
  else if (!classes.independence) checks.push(['fail', 'evidence class', `name one of ${CLASS_WORDS.independence.join(', ')}`]);
  else checks.push(['pass', 'evidence class', `${classes.evidence} / ${classes.independence}`]);

  const rows = acceptanceRows(fieldBody(fields, 'acceptance rows'));
  if (rows.length === 0) checks.push(['block', 'acceptance rows', 'no table row found']);
  for (const row of rows) {
    if (!VERDICT_WORDS.includes(row.verdict)) {
      checks.push(['fail', 'acceptance row', `${row.label}: "${row.verdict}" is not one of ${VERDICT_WORDS.join(', ')}`]);
      continue;
    }
    if (row.surface && !SURFACES.includes(row.surface)) {
      checks.push(['fail', 'acceptance row', `${row.label}: "${row.surface}" is not one of ${SURFACES.join(', ')}`]);
      continue;
    }
    if (row.badClass) {
      checks.push(['fail', 'acceptance row', `${row.label}: "${row.badClass}" is not class: actual or class: synthetic`]);
      continue;
    }
    const rowClass = row.class ?? classes.evidence;
    if (row.verdict === 'pass' && row.surface && rowClass === 'synthetic') {
      checks.push(['fail', 'required surface', `${row.label} requires ${row.surface} evidence, the ${row.class ? 'row' : 'result'} declares synthetic`]);
      continue;
    }
    if (managed && row.verdict === 'pass' && !checkRowArtifact(row)) continue;
    checks.push(['pass', 'acceptance row', `${row.label}: ${row.verdict}${row.surface ? ` on ${row.surface}` : ''}${row.class ? ` (${row.class} evidence)` : ''}`]);
  }

  // Firstmate routes on this exit code, so a pass that owns a non-pass row is a contradiction, not a judgement call.
  const contradiction = declared === 'pass' ? rows.find((row) => VERDICTS.includes(row.verdict) && row.verdict !== 'pass') : null;
  if (contradiction) checks.push(['fail', 'verdict consistency', `${contradiction.label}: ${contradiction.verdict} contradicts the declared pass`]);

  checkRevision(fields);
}

function readSubmission(text) {
  const fields = new Map();
  let section;
  let field;
  for (const line of text.replace(/<!--[\s\S]*?-->/g, '').split('\n')) {
    const heading = /^(#{2,3})[ \t]+(.+)$/.exec(line);
    if (heading?.[1] === '##') {
      section = normalize(heading[2]);
      if (section === 'reviewer verdict') break;
      field = section === 'why' || section === 'how' ? section : null;
    } else if (heading && section === 'evidences') {
      field = canonicalField(normalize(heading[2]));
    }
    if (field) {
      if (!fields.has(field)) fields.set(field, []);
      if (!heading || (heading[1] === '###' && section !== 'evidences')) fields.get(field).push(line);
    }
  }
  return fields;
}

function checkRowArtifact(row) {
  if (!row.artifact) {
    checks.push(['block', 'row artifact', `${row.label}: no artifact cited`]);
    return false;
  }
  if (/^https:\/\//i.test(row.artifact) && URL.canParse(row.artifact)) {
    checks.push(['pass', 'row citation', `${row.label}: open ${row.artifact} during review`]);
    return true;
  }
  const path = resolve(dirname(resultPath), row.artifact);
  try {
    const stat = statSync(path);
    if (!stat.isFile()) throw new Error('is not a file');
    if (stat.size === 0) throw new Error('is empty');
    accessSync(path, constants.R_OK);
    artifactPaths.push(path);
    checks.push(['pass', 'row artifact', `${row.label}: ${path}`]);
    return true;
  } catch (error) {
    const reason = error.code === 'ENOENT' ? 'is missing' : error.code ? 'cannot be read' : error.message;
    checks.push(['fail', 'row artifact', `${row.label}: ${path} ${reason}`]);
    return false;
  }
}

function readFields(text) {
  const headings = new Map();
  const inlines = new Map();
  let active = null;
  for (const line of text.split('\n')) {
    const heading = /^#{1,6}\s+(.*\S)\s*$/.exec(line);
    if (heading) {
      const key = canonicalField(normalize(heading[1])) ?? normalize(heading[1]);
      if (!headings.has(key)) headings.set(key, []);
      active = headings.get(key);
      continue;
    }
    const inline = /^\s*[-*]?\s*\*{0,2}([A-Za-z][^:\n]{2,55}?)\*{0,2}\s*:\s*(.+)$/.exec(line);
    const inlineField = inline ? canonicalField(normalize(inline[1])) : null;
    if (inlineField && !headings.has(inlineField)) {
      if (!inlines.has(inlineField)) inlines.set(inlineField, []);
      active = inlines.get(inlineField);
      active.push(inline[2]);
      continue;
    }
    if (active) active.push(line);
  }
  const merged = new Map(inlines);
  for (const [key, lines] of headings) merged.set(key, lines);
  return merged;
}

function normalize(value) {
  return value.toLowerCase().replace(/[*`]/g, '').replace(/:\s*$/, '').replace(/\s+/g, ' ').trim();
}

function canonicalField(name) {
  if (FIELDS.includes(name)) return name;
  return FIELDS.find((field) => (FIELD_ALIASES[field] ?? []).includes(name)) ?? null;
}

function fieldBody(map, field) {
  for (const name of [field, ...(FIELD_ALIASES[field] ?? [])]) {
    if (map.has(name)) return map.get(name).join('\n').trim();
  }
  return '';
}

function verdictOf(body, words = VERDICT_WORDS) {
  const first = body.split('\n').map((line) => normalize(line)).find(Boolean) ?? '';
  const word = /^([a-z]+(?: [a-z]+)?)/.exec(first)?.[1] ?? '';
  return words.includes(word) ? word : null;
}

function classify(body) {
  const first = normalize(body.split('\n').find((line) => line.trim()) ?? '');
  const words = first.replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean);
  return {
    evidence: words.find((word) => CLASS_WORDS.evidence.includes(word)) ?? null,
    independence: words.find((word) => CLASS_WORDS.independence.includes(word)) ?? null,
  };
}

// A third cell is a note unless it declares the surface the row must see.
function surfaceOf(cell) {
  const bare = normalize(cell);
  return bare.startsWith('surface:') ? normalize(bare.slice('surface:'.length)) : '';
}

function acceptanceRows(body) {
  const rows = [];
  const lines = body.split('\n');
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!line.trim().startsWith('|')) continue;
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
    if (cells.length < 2) continue;
    if (/^[-: ]+$/.test(cells[0])) continue;
    const next = (lines[index + 1] ?? '').trim();
    if (next.startsWith('|') && /^\|[-: |]+\|$/.test(next)) continue;
    // A fourth cell states this row's own evidence class, which overrides the result's class for this row.
    const classCell = normalize(cells[3] ?? '');
    const rowClass = /^class:\s*(actual|synthetic)$/.exec(classCell)?.[1] ?? null;
    rows.push({
      label: cells[0].replace(/[*`]/g, ''),
      verdict: normalize(cells[1] ?? ''),
      surface: surfaceOf(cells[2] ?? ''),
      class: rowClass,
      artifact: (cells[5] ?? '').replace(/^`([^`]+)`$/, '$1').trim(),
      // A cell that means to declare a class but names another word would silently fall back to the result class.
      badClass: !rowClass && classCell.startsWith('class:') ? cells[3].trim() : null,
    });
  }
  return rows;
}

function checkRevision(map) {
  const body = fieldBody(map, 'source revision');
  const lines = body.split('\n');
  // The revision is the one stated with the dirty state, and a head line outranks a base line; a base or pinned commit elsewhere is context.
  const stated = lines.filter((line) => /\b[0-9a-f]{40}\b/i.test(line) && /(^|[^a-z])(clean|dirty)([^a-z]|$)/i.test(line));
  const stateLine = stated.find((line) => /\bhead\b/i.test(line)) ?? stated.find((line) => !/\bbase\b/i.test(line)) ?? stated[0];
  const revisionLine = stateLine ?? lines.find((line) => /\b[0-9a-f]{40}\b/i.test(line)) ?? '';
  const recorded = /\b[0-9a-f]{40}\b/i.exec(revisionLine);
  const statedShas = new Set(stated.map((line) => /\b[0-9a-f]{40}\b/i.exec(line)[0].toLowerCase()));
  // Several revisions with one marked head is a correct handoff; several unnamed is formatting, not staleness.
  const ambiguous = statedShas.size > 1 && !/\bhead\b/i.test(stateLine ?? '');
  // HEAD is the truth; --revision says which revision the caller meant to check.
  const head = args.repo ? git(args.repo, ['rev-parse', 'HEAD']) : null;
  if (head && !head.ok) {
    checks.push(['block', 'revision', `cannot read HEAD in ${args.repo}: ${head.reason}`]);
  } else if (!args.revision) {
    checks.push(['block', 'revision', '--revision not given, the recorded revision stays unverified']);
  } else if (head?.ok && head.out.toLowerCase() !== args.revision.toLowerCase()) {
    // A checkout at another revision is stale whatever the field's prose says, so it outranks an ambiguous field.
    checks.push(['fail', 'stale revision', `run asked for ${args.revision}, the checkout is at ${head.out}`]);
  } else if (!recorded) {
    checks.push(['block', 'revision', 'no full revision beside the source revision field']);
  } else if (ambiguous) {
    checks.push(['block', 'revision', `the field names ${statedShas.size} revisions and none is marked head`]);
  } else if (recorded[0].toLowerCase() !== args.revision.toLowerCase()) {
    checks.push([
      'fail',
      'stale revision',
      `result records ${recorded[0]}, ${head?.ok ? `the checkout is at ${head.out}` : `--revision is ${args.revision}`}`,
    ]);
  } else {
    checks.push(['pass', 'revision', `${recorded[0]}${head?.ok ? ' matches HEAD' : ' (no repository, compared with --revision)'}`]);
  }

  if (!args.repo) return;
  const declared = /(^|[^a-z])(clean|dirty)([^a-z]|$)/i.exec(revisionLine || body);
  if (!declared) {
    checks.push(['block', 'dirty state', 'the source revision field states neither clean nor dirty']);
    return;
  }
  const status = git(args.repo, args.dirtyScope === 'tracked' ? ['status', '--porcelain', '--untracked-files=no'] : ['status', '--porcelain']);
  if (!status.ok) {
    checks.push(['block', 'dirty state', `cannot read git status in ${args.repo}: ${status.reason}`]);
    return;
  }
  const changed = status.out.split('\n').filter(Boolean).length;
  const word = declared[2].toLowerCase();
  if ((word === 'clean' && changed > 0) || (word === 'dirty' && changed === 0)) {
    checks.push(['fail', 'dirty state', `result says ${word}, repository has ${changed} changed paths`]);
  } else {
    checks.push(['pass', 'dirty state', `${word}, ${changed} changed paths${args.dirtyScope === 'tracked' ? ', tracked only' : ''}`]);
  }
}

function git(repo, argv) {
  try {
    const run = spawnSync('git', ['-C', repo, ...argv], { encoding: 'utf8' });
    if (run.error) return { ok: false, reason: String(run.error.message) };
    if (run.status !== 0) return { ok: false, reason: (run.stderr || `exit ${run.status}`).trim() };
    return { ok: true, out: run.stdout.trim() };
  } catch (error) {
    return { ok: false, reason: String(error.message) };
  }
}

const namedEvidence = args.evidence.map((entry) => pathOf(entry));
const nonEmptyEvidence = [];
let hasImage = artifactPaths.some((path) => IMAGE.test(path));
let evidenceIssue = false;

for (const entryPath of namedEvidence) {
  if (!existsSync(entryPath)) {
    checks.push(['fail', 'evidence', `missing ${entryPath}`]);
    evidenceIssue = true;
    continue;
  }
  const stat = statSync(entryPath);
  if (stat.isFile()) {
    if (IMAGE.test(entryPath)) hasImage = true;
    if (stat.size === 0) {
      checks.push(['fail', 'evidence', `${entryPath} is empty`]);
      evidenceIssue = true;
    } else {
      nonEmptyEvidence.push(entryPath);
    }
    continue;
  }
  if (stat.isDirectory()) {
    const files = expandEvidence(entryPath);
    let dirNonEmpty = 0;
    for (const file of files) {
      const fileSize = statSync(file).size;
      if (IMAGE.test(file)) hasImage = true;
      if (fileSize === 0) {
        if (!INCIDENTAL_EMPTY_STDERR.test(basename(file))) {
          checks.push(['fail', 'evidence', `${file} is empty`]);
          evidenceIssue = true;
        }
      } else {
        dirNonEmpty += 1;
        nonEmptyEvidence.push(file);
      }
    }
    if (files.length === 0) {
      checks.push(['block', 'evidence', `no evidence file found in ${entryPath}`]);
      evidenceIssue = true;
    } else if (dirNonEmpty === 0) {
      checks.push(['block', 'evidence', `no non-empty evidence file found in ${entryPath}`]);
      evidenceIssue = true;
    }
    continue;
  }
  checks.push(['fail', 'evidence', `${entryPath} is not a file or directory`]);
  evidenceIssue = true;
}

if (!evidenceIssue && nonEmptyEvidence.length > 0) {
  checks.push(['pass', 'evidence', `${nonEmptyEvidence.length} file(s) present`]);
}

let body = null;
let bodyImages = 0;
if (args.prBody) {
  const bodyPath = pathOf(args.prBody);
  body = existsSync(bodyPath) ? readFileSync(bodyPath, 'utf8') : null;
  if (body === null) {
    checks.push(['block', 'pr body', `cannot read ${bodyPath}`]);
  } else if (!body.trim()) {
    checks.push(['block', 'pr body', 'the pull request body is empty']);
  } else {
    bodyImages = checkBody(body, bodyPath);
  }
}

// A saved `bitbucket-axi pr view <id> --json` reply proves the text-only body rendered, at the PR and revision it names.
let apiVerified = false;
if (args.prApi) {
  if (body === null) checks.push(['block', 'rendered pull request', '--pr-body not given, nothing to compare with the API description']);
  else apiVerified = checkPrApi(body, bodyImages);
}

if (args.prSnapshot) {
  const snapshotPath = pathOf(args.prSnapshot);
  if (!existsSync(snapshotPath)) checks.push(['fail', 'rendered pull request', `missing ${snapshotPath}`]);
  else if (!statSync(snapshotPath).isFile() || !IMAGE.test(snapshotPath)) checks.push(['fail', 'rendered pull request', `${snapshotPath} is not an image`]);
  else if (statSync(snapshotPath).size === 0) checks.push(['fail', 'rendered pull request', `${snapshotPath} is empty`]);
  else checks.push(['pass', 'rendered pull request', snapshotPath]);
} else if (args.prBody && (managed || hasImage) && !apiVerified) {
  // Managed review checks the rendered body even when the delivery has text evidence only.
  checks.push(['block', 'rendered pull request', 'provide --pr-snapshot for the rendered body, or --pr-api with the bitbucket-axi pr view JSON']);
}

function parsePrUrl(value) {
  const match = /^https:\/\/bitbucket\.org\/([^/]+)\/([^/]+)\/pull-requests\/(\d+)\/?$/.exec(value.trim());
  return match ? { repo: `${match[1]}/${match[2]}`, id: match[3] } : null;
}

function checkPrApi(body, images) {
  const apiPath = pathOf(args.prApi);
  if (!existsSync(apiPath)) {
    checks.push(['block', 'rendered pull request', `missing ${apiPath}`]);
    return false;
  }
  let data;
  try {
    data = JSON.parse(readFileSync(apiPath, 'utf8'));
  } catch {
    checks.push(['block', 'rendered pull request', `${apiPath} is not JSON`]);
    return false;
  }
  const expected = args.prUrl ? parsePrUrl(args.prUrl) : null;
  if (!expected) {
    checks.push(['block', 'rendered pull request', '--pr-url not given or not a Bitbucket pull request URL, the API reply stays unbound']);
    return false;
  }
  const repo = String(data?.destination?.repository?.full_name ?? '');
  if (String(data?.id) !== expected.id || repo.toLowerCase() !== expected.repo.toLowerCase()) {
    checks.push(['block', 'rendered pull request', `the reply is pull request ${data?.id ?? 'without an id'} in ${repo || 'without a repository'}, expected ${args.prUrl}`]);
    return false;
  }
  if (!args.revision) {
    checks.push(['block', 'rendered pull request', '--revision not given, the API reply stays unbound to a source revision']);
    return false;
  }
  const hash = String(data?.source?.commit?.hash ?? '').toLowerCase();
  const revision = args.revision.toLowerCase();
  if (!/^[0-9a-f]{7,40}$/.test(hash) || !(revision.startsWith(hash) || hash.startsWith(revision))) {
    checks.push(['block', 'rendered pull request', `the reply is at ${hash || 'no source commit'}, the checked revision is ${args.revision}`]);
    return false;
  }
  if (typeof data.description !== 'string' || !data.description) {
    checks.push(['block', 'rendered pull request', 'the reply has no description']);
    return false;
  }
  if (data.description !== body) {
    checks.push(['block', 'rendered pull request', 'the API description differs from the submitted body']);
    return false;
  }
  const html = data?.rendered?.description?.html;
  if (typeof html !== 'string' || !html.trim()) {
    checks.push(['block', 'rendered pull request', 'the reply has no rendered description HTML']);
    return false;
  }
  const renderedImages = (html.match(/<img\b/gi) ?? []).length;
  if (hasImage && images === 0) {
    checks.push(['block', 'rendered pull request', 'the delivery carries image evidence, the body embeds no inline image']);
    return false;
  }
  if (renderedImages < images) {
    checks.push(['block', 'rendered pull request', `the rendered HTML carries ${renderedImages} of ${images} inline image(s)`]);
    return false;
  }
  checks.push(['pass', 'rendered pull request', `${apiPath} matches ${expected.repo}#${expected.id} at ${hash}`]);
  return true;
}

function checkBody(body, bodyPath) {
  const template = readTemplate();
  if (template === null) return 0;
  const missing = template.headings.filter((heading) =>
    heading.startsWith('**')
      ? !body.includes(heading)
      : !new RegExp(`^${escape(heading)}\\s*$`, 'm').test(body),
  );
  if (missing.length > 0) checks.push(['fail', 'pr body', `missing ${missing.join(', ')}`]);
  else checks.push(['pass', 'pr body', `${template.headings.length} template headings present`]);

  const leftover = template.placeholders.filter((placeholder) => body.includes(`<${placeholder}>`));
  if (leftover.length > 0) checks.push(['fail', 'pr body', `template placeholder left: ${leftover.join(', ')}`]);

  const local = LOCAL_PATH.exec(body.replace(/https?:\/\/\S+/g, ''));
  if (local) checks.push(['fail', 'pr body', `"${local[0].trim()}" is a local path, not a hosted proof`]);

  const images = body.split('\n').filter((line) => /!\[[^\]]*\]\(([^)]+)\)/.test(line));
  const unlinked = images.filter((line) => !/!\[[^\]]*\]\(https?:\/\//.test(line));
  if (unlinked.length > 0) checks.push(['fail', 'pr body', `image link is not hosted: ${unlinked[0].trim()}`]);
  else if (images.length > 0) checks.push(['pass', 'pr body', `${images.length} hosted image link(s)`]);
  else checks.push(['pass', 'pr body', 'no image link in the body']);

  checks.push(['pass', 'pr body source', bodyPath]);
  return images.length;
}

function readTemplate() {
  const path = args.prSkill
    ? pathOf(args.prSkill)
    : args.repo
      ? join(args.repo, 'packages/pikachu-mode/skills/pr/SKILL.md')
      : null;
  if (!path) {
    checks.push(['block', 'pr format', '--pr-skill not given and no --repo to find the pr skill']);
    return null;
  }
  if (!existsSync(path)) {
    checks.push(['block', 'pr format', `cannot read the pr skill at ${path}`]);
    return null;
  }
  const fence = /```markdown\n([\s\S]*?)```/.exec(readFileSync(path, 'utf8'));
  if (!fence) {
    checks.push(['block', 'pr format', `${path} has no markdown template`]);
    return null;
  }
  const headings = fence[1]
    .split('\n')
    .map((line) => /^(#{1,3} .*?\S)\s*$/.exec(line)?.[1] ?? /^(\*\*[^*]+\*\*)/.exec(line)?.[1] ?? null)
    .filter(Boolean)
    .map((heading) => heading.replace(/`/g, ''));
  const placeholders = [...fence[1].matchAll(/<([^<>\n]+)>/g)]
    .map((match) => match[1])
    .filter((value) => !value.startsWith('optional'));
  checks.push(['pass', 'pr format', `${headings.length} headings from ${path}`]);
  return { headings, placeholders };
}

function expandEvidence(path) {
  if (!existsSync(path)) return [];
  const stat = statSync(path);
  if (stat.isFile()) return [path];
  return readdirSync(path, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath ?? entry.path, entry.name))
    .filter((file) => !file.endsWith('.hidden'));
}

function escape(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const failed = checks.filter(([level]) => level === 'fail');
const blocked = checks.filter(([level]) => level === 'block');
const tally = failed.length > 0 ? 'fail' : blocked.length > 0 ? 'blocked' : 'pass';
const declared = resultText === null ? null : verdictOf(fieldBody(fields, 'verdict'), VERDICTS);

if (args.json) {
  console.log(JSON.stringify({ checks: tally, declared, lines: checks }, null, 2));
} else {
  for (const [level, name, detail] of checks) console.log(`${level}\t${name}\t${detail}`);
  console.log(`checks: ${tally}${declared ? ` (the result declares ${declared})` : ''}`);
}
process.exit(tally === 'pass' ? 0 : tally === 'fail' ? 1 : 2);
