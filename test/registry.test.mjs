import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const manifest = name => JSON.parse(readFileSync(new URL('../' + name, import.meta.url), 'utf8'));

test('the registry launches the matching npm release over stdio without selecting a source', () => {
  const pkg = manifest('package.json');
  const server = manifest('server.json');
  const lock = manifest('package-lock.json').packages[''];
  assert.equal(server.name, pkg.mcpName);
  assert.equal(server.version, pkg.version);
  assert.equal(server.repository.source, 'github');
  assert.equal('git+' + server.repository.url + '.git', pkg.repository.url);
  assert.equal(server.remotes, undefined);
  assert.deepEqual(server.packages, [{
    registryType:'npm', identifier:pkg.name, version:pkg.version, transport:{type:'stdio'}
  }]);
  for (const field of ['name', 'version', 'license', 'bin']) {
    assert.deepEqual(lock[field], pkg[field], field);
  }
});
