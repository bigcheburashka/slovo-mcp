import {randomBytes} from 'node:crypto';
import {createServer, type Socket} from 'node:net';
import {lstat, realpath} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {once} from 'node:events';
import {endianness} from 'node:os';
import * as z from 'zod/v4';
import {transcript, type Page, type Search} from './transcript.js';

const status = z.object({
  schemaVersion:z.literal(1), runId:z.int().nonnegative(),
  stage:z.enum(['idle','preparing','recording','recognizing','finalizing','ready',
    'restored','empty','failed','cancelled','unsupported']),
  percent:z.int().min(0).max(100).nullable()
});
const page = transcript.extend({segments:transcript.shape.segments.max(50),next:z.uuid().optional()});
const matches = page.extend({segments:transcript.shape.segments.max(5)});
const maxFrame = 128 * 1024;

export function frame(value: unknown) {
  const body=Buffer.from(JSON.stringify(value));
  const header=Buffer.alloc(4);
  header.writeUInt32LE(body.length);
  return Buffer.concat([header,body]);
}

export async function privateDirectory(dir: string) {
  if (!process.getuid || endianness()!=='LE') throw Error('Unsupported platform');
  const root=resolve(dir);
  const info=await lstat(root);
  if (!info.isDirectory() || info.uid!==process.getuid() || (info.mode & 0o077)!==0)
    throw Error('Private directory required');
  return realpath(root);
}

// One random socket per stdio process. Removing the listener on first connect
// prevents a different document or a later browser from inheriting a session.
export async function browserReader(dir: string, clientName: () => string | undefined) {
  const root=await privateDirectory(dir);
  const path=join(root,randomBytes(8).toString('hex')+'.sock');
  if (Buffer.byteLength(path)>100) throw Error('Socket path too long');
  let peer: Socket | undefined;
  let sequence=0;
  let pending: {id:number, finish:(v:unknown)=>void} | undefined;
  function close() {
    if (listener.listening) listener.close();
    peer?.destroy();
    peer=undefined;
    pending?.finish(null);
  }
  const listener=createServer(socket=>{
    if (peer || !listener.listening) return socket.destroy();
    peer=socket;
    listener.close();
    socket.on('error',close).on('close',close);
    // The SDK reports a client-supplied label, not a verified identity.
    // Reserve the only pending slot so no tool input crosses before approval.
    const recipient=clientName();
    if (!recipient || !/^[\p{L}\p{N}@][\p{L}\p{N} ._@/+-]{0,63}$/u.test(recipient)) return close();
    const expiry=setTimeout(close,60000);
    pending={id:0,finish(value){
      clearTimeout(expiry);
      pending=undefined;
      if (value!==true) { socket.destroy(); return; }
      socket.write(frame({paired:true}));
    }};
    socket.write(frame({id:0,method:'confirm',recipient}));
    let buffer:Buffer=Buffer.alloc(0);
    socket.on('data',(chunk:Buffer)=>{
      if (!pending || chunk.length+buffer.length>maxFrame+4) return close();
      buffer=Buffer.concat([buffer,chunk]);
      if (buffer.length<4) return;
      const n=buffer.readUInt32LE();
      if (n>maxFrame || buffer.length>n+4) return close();
      if (buffer.length<n+4) return;
      try {
        const reply=JSON.parse(buffer.subarray(4).toString('utf8'));
        if (reply.id!==pending.id) return close();
        buffer=Buffer.alloc(0);
        pending.finish(reply.data);
      } catch { close(); }
    });
  });
  listener.listen(path);
  await once(listener,'listening');
  function ask(method:string,input:Page|Search={}) {
    const socket=peer;
    if (!socket || pending) return null;
    return new Promise<unknown>(resolve=>{
      const id=++sequence;
      const timer=setTimeout(close,5000);
      pending={id,finish(value){clearTimeout(timer);pending=undefined;resolve(value);}};
      socket.write(frame({id,method,input}));
    });
  }
  return {
    close,
    async status(){return status.safeParse(await ask('status')).data ?? {connected:false};},
    async page(input: Page){return page.safeParse(await ask('page',input)).data ?? null;},
    async search(input: Search){return matches.safeParse(await ask('search',input)).data ?? null;}
  };
}
