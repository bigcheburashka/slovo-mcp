import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,chmod,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {connect} from 'node:net';
import {once} from 'node:events';
import {browserReader,frame} from '../dist/browser.js';

test('one local pairing, no data in status, and disconnect closes the reader', async t=>{
  const dir=await mkdtemp(join(tmpdir(),'mcp-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  await chmod(dir,0o755);
  await assert.rejects(browserReader(dir,()=> 'Desktop Client'));
  await chmod(dir,0o700);
  const reader=await browserReader(dir,()=> 'Desktop Client');
  t.after(()=>reader.close());
  assert.deepEqual(await reader.status(),{connected:false});
  const [entry]=await readdir(dir);
  const socket=connect(join(dir,entry));
  t.after(()=>socket.destroy());
  await approve(socket);
  const status=reader.status();
  const [data]=await once(socket,'data');
  const {id,method}=JSON.parse(data.subarray(4));
  assert.equal(method,'status');
  const msg=frame({id,data:{schemaVersion:1,runId:1,percent:80,stage:'recognizing',text:'private'}});
  socket.write(msg.subarray(0,1));socket.write(msg.subarray(1));
  assert.deepEqual(await status,{schemaVersion:1,runId:1,percent:80,stage:'recognizing'});
  assert.deepEqual(await readdir(dir),[]);
  const page=reader.page({});
  await once(socket,'data');
  socket.destroy();
  assert.equal(await page,null);
  assert.equal(await reader.search({query:'Example'}),null);
  assert.deepEqual(await reader.status(),{connected:false});
});

test('an oversized frame drops the channel and cancels the pending request', async t=>{
  const dir=await mkdtemp(join(tmpdir(),'mcp-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const reader=await browserReader(dir,()=> 'Desktop Client');
  t.after(()=>reader.close());
  const [entry]=await readdir(dir);
  const socket=connect(join(dir,entry));
  t.after(()=>socket.destroy());
  await approve(socket);
  const pending=reader.page({limit:2});
  await once(socket,'data');
  socket.write(Buffer.from([255,255,255,127]));
  assert.equal(await pending,null);
  assert.deepEqual(await reader.status(),{connected:false});
});

async function approve(socket) {
  const [request]=await once(socket,'data');
  assert.deepEqual(JSON.parse(request.subarray(4)),{id:0,method:'confirm',recipient:'Desktop Client'});
  socket.write(frame({id:0,data:true}));
  const [ack]=await once(socket,'data');
  assert.deepEqual(JSON.parse(ack.subarray(4)),{paired:true});
}

test('missing, misleading or oversized client names cannot open a session', {timeout:4000}, async t=>{
  const dir=await mkdtemp(join(tmpdir(),'mcp-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  for (const name of [undefined,'','x\ny','Client\u202e','a'.repeat(65)]) {
    const reader=await browserReader(dir,()=>name);
    t.after(()=>reader.close());
    const [entry]=await readdir(dir);
    const socket=connect(join(dir,entry));
    t.after(()=>socket.destroy());
    socket.on('data',()=>assert.fail('invalid name was forwarded'));
    await once(socket,'close');
    assert.deepEqual(await reader.status(),{connected:false});
    reader.close();
  }
});
