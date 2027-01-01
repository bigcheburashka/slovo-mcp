// Invoked by a local launcher registered for one extension ID. Chrome adds
// the caller origin. The first browser message carries only the pairing code.
import {connect} from 'node:net';
import {join} from 'node:path';
import {frame,privateDirectory} from './browser.js';
import {once} from 'node:events';

async function relay() {
  const [directory,id,origin]=process.argv.slice(2);
  if (!directory || !id || !/^[a-p]{32}$/.test(id) || origin!=='chrome-extension://'+id+'/') throw Error();
  const root=await privateDirectory(directory);
  const input=process.stdin.iterator({destroyOnReturn:false});
  let bytes:Buffer=Buffer.alloc(0);
  for await (const chunk of input) {
    bytes=Buffer.concat([bytes,chunk]);
    if (bytes.length>100) throw Error();
    if (bytes.length>=4 && bytes.length>=bytes.readUInt32LE()+4) break;
  }
  if (bytes.length!==bytes.readUInt32LE()+4) throw Error();
  const {code}=JSON.parse(bytes.subarray(4).toString('utf8'));
  if (typeof code!=='string'||!/^[a-f0-9]{16}$/.test(code)) throw Error();
  const socket=connect(join(root,code+'.sock'));
  await once(socket,'connect');
  socket.on('error',()=>socket.destroy());
  socket.on('close',()=>process.stdin.destroy());
  process.stdin.on('close',()=>socket.destroy());
  process.stdout.write(frame({paired:true}));
  process.stdin.pipe(socket).pipe(process.stdout);
}
relay().catch(()=>{process.stdin.destroy();process.exitCode=1;});
