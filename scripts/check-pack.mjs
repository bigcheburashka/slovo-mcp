import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const [pack] = JSON.parse(execFileSync('npm', ['pack','--json','--dry-run','--ignore-scripts'], {encoding:'utf8'}));
const allowed = ['LICENSE','PRIVACY.md','README.md','README.ru.md','SECURITY.md',
  'dist/cli.js','dist/browser.js','dist/native.js','dist/transcript.js','package.json'];
assert.deepEqual(pack.files.map(f => f.path).sort(),allowed.sort());
const pkg = JSON.parse(readFileSync('package.json','utf8'));
assert.equal(pack.name,'@bigcheburashka/slovo-mcp');
assert.equal(pkg.mcpName,'io.github.bigcheburashka/slovo');
assert.equal(pkg.license,'MIT');
assert.ok(readFileSync('dist/cli.js','utf8').includes("version: '"+pack.version+"'"));
console.log('Verified '+pack.files.length+' package files');
