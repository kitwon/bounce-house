import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const [result, ...extra] = process.argv.slice(2);
if (!result || extra.length) {
  console.error('Usage: node init-result.mjs <result.md path>');
  process.exit(2);
}

const path = resolve(result);
try {
  const contract = readFileSync(new URL('../references/contract.md', import.meta.url), 'utf8');
  const template = /^```markdown\r?\n([\s\S]+?)^```\s*$/m.exec(contract)?.[1];
  if (!template) throw new Error('result template missing from contract.md');
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, template, { flag: 'wx' });
  console.log(`Created ${path}`);
} catch (error) {
  if (error.code === 'EEXIST' && statSync(path, { throwIfNoEntry: false })?.isFile()) {
    console.log(`Reusing ${path}`);
  } else {
    console.error(`Cannot initialize ${path}: ${error.message}`);
    process.exitCode = 2;
  }
}
