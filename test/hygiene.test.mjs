import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';

test('exclude credentials, local captures, private transcripts and build output',()=>{
  const names=['.env','fixtures/.env.dev','dir/.envrc','prod.env','dev.env.local',
    'dev/.npmrc','.aws/credentials','prod/id_rsa','id_ed25519','keys/client.p12','private.key',
    'signed.pfx','config.local.json','local/credentials.json','private/notes.md','logs/debug.log',
    'meeting.mp3','sample.wav','test/transcript.json','transcripts/result.txt',
    'mcp.json','.claude/config.json','debug.sock','recording.m4a','backup.zip','dist/cli.js'];
  const result=spawnSync('git',['check-ignore','--no-index','--stdin'],{input:names.join('\n')+'\n',encoding:'utf8'});
  assert.equal(result.status,0);
  assert.deepEqual(result.stdout.trim().split('\n'),names);
  for(const name of ['src/cli.ts','README.md','package-lock.json','.github/workflows/ci.yml']){
    assert.equal(spawnSync('git',['check-ignore','--no-index',name]).status,1);
  }
});
