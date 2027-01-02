import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {mkdtemp,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {browserReader,frame} from '../dist/browser.js';

test('native host verifies the calling extension before consuming a single-use pairing', {timeout:10000},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'host-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const reader=await browserReader(dir,()=> 'Desktop Client');
  t.after(()=>reader.close());
  const [name]=await readdir(dir);
  const id='a'.repeat(32);
  const code=name.split('.')[0];
  function run(caller){
    const child=spawn(process.execPath,[fileURLToPath(new URL('../dist/native.js',import.meta.url)),
      dir,id,'chrome-extension://'+caller+'/']);
    t.after(()=>{if(child.exitCode===null)child.kill();});
    return child;
  }
  const other=run('b'.repeat(32));
  assert.equal((await once(other,'exit'))[0],1);
  assert.deepEqual(await readdir(dir),[name]);
  const host=run(id);
  const iterator=host.stdout[Symbol.asyncIterator]();
  let received=Buffer.alloc(0);
  async function get(){
    while(received.length<4 || received.length<received.readUInt32LE()+4) {
      const {value,done}=await iterator.next();
      assert.equal(done,false);
      received=Buffer.concat([received,value]);
    }
    const length=received.readUInt32LE();
    const value=JSON.parse(received.subarray(4,4+length));
    received=received.subarray(4+length);
    return value;
  }
  host.stdin.write(frame({code}));
  assert.deepEqual(await get(),{id:0,method:'confirm',recipient:'Desktop Client'});
  assert.deepEqual(await reader.status(),{connected:false});
  assert.equal(await reader.page({}),null);
  host.stdin.write(frame({id:0,data:true}));
  assert.deepEqual(await get(),{paired:true});
  const result=reader.search({query:'word'});
  const request=await get();
  assert.equal(request.method,'search');
  assert.equal(request.input.query,'word');
  const data={schemaVersion:1,language:'en',segments:[{startMs:0,text:'word'}]};
  host.stdin.write(frame({id:request.id,data}));
  assert.deepEqual(await result,data);
  const exit=once(host,'exit');
  host.stdin.end();
  assert.equal((await exit)[0],0);
});
