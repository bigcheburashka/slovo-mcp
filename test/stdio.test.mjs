import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, rm, writeFile, symlink, readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Client} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';

const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url),'utf8'));
const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
async function connect(t, ...args) {
  const client = new Client({name:'test-client',version:'1'});
  const installed = process.env.SLOVO_MCP_TEST_BIN;
  const transport = new StdioClientTransport({
    command:installed || process.execPath, args:installed ? args : [cli,...args], stderr:'pipe'
  });
  let logs = '';
  transport.stderr.on('data', bytes => logs += bytes);
  t.after(async () => {
    try { await client.close(); } finally { await transport.close(); }
    assert.equal(logs,'');
  });
  await client.connect(transport);
  assert.equal(client.getServerVersion().name,'slovo');
  assert.equal(client.getServerVersion().version,pkg.version);
  const {tools} = await client.listTools();
  assert.deepEqual(tools.map(x=>x.name).sort(),['slovo_get_transcript','slovo_search','slovo_status']);
  assert.ok(tools.every(tool => tool.annotations.readOnlyHint));
  return (name, input={})=>client.callTool({name:'slovo_'+name,arguments:input});
}

test('default is disconnected and the client cannot pick input or grant itself access', async t=>{
  const call=await connect(t);
  assert.deepEqual((await call('status')).structuredContent,{connected:false});
  assert.equal((await call('get_transcript',{path:'anything.json'})).isError,true);
  assert.equal((await call('search',{query:'text'})).isError,true);
  await assert.rejects(call('grant'));
});

test('demo supports literal search and one-use cursors scoped to a single client', async t=>{
  const call=await connect(t,'--demo');
  const second=await connect(t,'--demo');
  const first=(await call('get_transcript',{limit:1})).structuredContent;
  assert.equal(first.segments.length,1);
  const cursor=first.next;
  assert.ok(cursor);
  assert.equal((await second('get_transcript',{cursor})).isError,true);
  assert.deepEqual((await call('search',{query:'.*'})).structuredContent.segments,[]);
  const page=(await call('get_transcript',{cursor})).structuredContent;
  assert.ok(page.segments[0].startMs>first.segments[0].startMs);
  assert.equal((await call('get_transcript',{cursor})).isError,true);
  assert.equal((await call('get_transcript',{limit:51})).isError,true);
  assert.equal((await call('search',{query:'   '})).isError,true);
});

test('only the approved snapshot is read and no filenames or extra fields escape', async t=>{
  const dir=await mkdtemp(join(tmpdir(),'slovo-test-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const path=join(dir,'sensitive.json');
  const part={startMs:20,endMs:80,text:'Два слова',speaker:'Б'};
  await writeFile(path,JSON.stringify({schemaVersion:1,language:'ru',segments:[{...part,private:'hidden'}]}));
  const call=await connect(t,'--file',path);
  await writeFile(path,'{}');
  const status=await call('status');
  assert.deepEqual(status.structuredContent,{schemaVersion:1,runId:1,stage:'ready',percent:100});
  const match=await call('search',{query:'СЛОВА'});
  assert.deepEqual(match.structuredContent.segments,[part]);
  assert.doesNotMatch(JSON.stringify([match,status]),/sensitive|hidden/);
  const link=join(dir,'link.json');
  await symlink(path,link);
  for (const invalid of [path,link,dir]) {
    const disconnected=await connect(t,'--file',invalid);
    assert.deepEqual((await disconnected('status')).structuredContent,{connected:false});
  }
});

test('search pages are single-use, query-bound and independent of transcript pages', async t=>{
  const dir=await mkdtemp(join(tmpdir(),'slovo-matches-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const file=join(dir,'sample.json');
  const segments=Array.from({length:15},(_,i)=>({startMs:i,text:i%2?'Слово':'Пауза'}));
  await writeFile(file,JSON.stringify({schemaVersion:1,language:'ru',segments}));
  const call=await connect(t,'--file',file);
  const other=await connect(t,'--file',file);
  const page=(await call('get_transcript',{limit:1})).structuredContent;
  const query='слово';
  const first=(await call('search',{query})).structuredContent;
  assert.deepEqual(first.segments.map(s=>s.startMs),[1,3,5]);
  assert.ok(first.next);
  const cursor=first.next;
  for(const bad of [other('search',{query,cursor}),call('search',{query:'Пауза',cursor}),
    call('search',{query,cursor:page.next}),call('get_transcript',{cursor})]){
    assert.equal((await bad).isError,true);
  }
  const second=(await call('search',{query,cursor})).structuredContent;
  assert.deepEqual(second.segments.map(s=>s.startMs),[7,9,11]);
  assert.equal((await call('search',{query,cursor})).isError,true);
  const last=(await call('search',{query,cursor:second.next})).structuredContent;
  assert.deepEqual(last.segments.map(s=>s.startMs),[13]);
  assert.equal(last.next,undefined);
  assert.equal((await call('get_transcript',{cursor:page.next})).structuredContent.segments[0].startMs,1);
});
