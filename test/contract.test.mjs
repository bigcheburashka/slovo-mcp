import test from 'node:test';
import assert from 'node:assert/strict';
import {createReader, transcript} from '../dist/transcript.js';
const sample = {schemaVersion:1, language:'en',segments:[{startMs:0,text:'Review'}]};

test('reject incompatible versions and impossible or overly large segments',()=>{
  for(const input of [
    {...sample,schemaVersion:2},
    {...sample,language:'user@example.org'},
    {...sample,segments:[{startMs:-1,text:'no'}]},
    {...sample,segments:[{startMs:2,endMs:1,text:'no'}]},
    {...sample,segments:[{startMs:0,text:'X'.repeat(16385)}]}
  ]) assert.equal(transcript.safeParse(input).success,false);
});

test('page budget preserves omitted turns and search does not move the cursor',()=>{
  const segments = Array.from({length:10},(_,startMs)=>({startMs,text:'я'.repeat(10000)}));
  const reader = createReader(transcript.parse({...sample,segments}));
  const first=reader.page({});
  assert.equal(first.segments.length,3);
  const found=reader.search({query:'я',limit:5});
  assert.equal(found.segments.length,3);
  assert.equal(reader.search({query:'я',cursor:found.next}).segments[0].startMs,3);
  assert.equal(reader.page({cursor:first.next}).segments[0].startMs,3);
});
