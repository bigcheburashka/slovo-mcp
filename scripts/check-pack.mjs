import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const allowed = ['LICENSE','PRIVACY.md','README.md','README.ru.md','SECURITY.md',
  'dist/cli.js','dist/browser.js','dist/native.js','dist/transcript.js','package.json'];
const pkg = JSON.parse(readFileSync('package.json','utf8'));
assert.equal(pkg.name,'@slovoai/slovo-mcp');
assert.equal(pkg.mcpName,'io.github.bigcheburashka/slovo');
assert.equal(pkg.license,'MIT');
assert.deepEqual(pkg.bin,{'slovo-mcp':'dist/cli.js'});

const dir = mkdtempSync(join(tmpdir(),'slovo-package-'));
try {
  const [pack] = JSON.parse(execFileSync('npm',
    ['pack','--json','--ignore-scripts','--pack-destination',dir], {encoding:'utf8'}));
  assert.equal(pack.name,pkg.name);
  assert.equal(pack.version,pkg.version);
  assert.deepEqual(pack.files.map(f => f.path).sort(),allowed.sort());

  // Launch the installed command so a missing entry point or runtime dependency fails here.
  writeFileSync(join(dir,'package.json'),'{"private":true}\n');
  execFileSync('npm',['install','--ignore-scripts','--omit=dev','--no-audit','--no-fund',
    join(dir,pack.filename)],{cwd:dir,stdio:'inherit'});
  execFileSync(process.execPath,['--test','test/stdio.test.mjs'],{
    env:{...process.env,SLOVO_MCP_TEST_BIN:join(dir,'node_modules','.bin','slovo-mcp')},
    stdio:'inherit'
  });
  console.log('Verified '+pack.files.length+' package files and installed stdio server');
} finally {
  rmSync(dir,{recursive:true,force:true});
}
