import {randomUUID} from 'node:crypto';
import {constants} from 'node:fs';
import {open} from 'node:fs/promises';
import * as z from 'zod/v4';

const milliseconds = z.int().nonnegative();
const segment = z.object({
  startMs: milliseconds,
  endMs: milliseconds.optional(),
  speaker: z.string().max(512).optional(),
  text: z.string().max(16384)
}).refine(s => s.endMs === undefined || s.endMs >= s.startMs);

export const transcript = z.object({
  schemaVersion: z.literal(1),
  language: z.string().regex(/^[a-zA-Z-]{1,32}$/),
  segments: z.array(segment).max(100000)
});
export type Transcript = z.infer<typeof transcript>;

const maxBytes = 16 * 1024 * 1024;

export async function openExport(path: string): Promise<Transcript> {
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const info = await file.stat();
    if (!info.isFile() || info.size < 2 || info.size > maxBytes) throw Error('Invalid export');
    const bytes = Buffer.alloc(info.size);
    let offset = 0;
    while (offset < bytes.length) {
      const {bytesRead} = await file.read(bytes, offset, bytes.length-offset, offset);
      if (!bytesRead) throw Error('Incomplete export');
      offset += bytesRead;
    }
    return transcript.parse(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
  } finally {
    await file.close();
  }
}

export type Page = {cursor?: string, limit?: number};
export type Search = Page & {query: string};

export function createReader(source: Transcript) {
  let next: {index:number, token:string} | undefined;
  let match: {index:number, token:string, query:string} | undefined;
  function slice(start: number, limit: number, query?: string) {
    const segments: Transcript['segments'] = [];
    let bytes = 0;
    let index = start;
    for (; index < source.segments.length; index++) {
      const item = source.segments[index]!;
      if (query && !item.text.toLowerCase().includes(query)) continue;
      // Only return a cursor if there is another matching turn.
      if (segments.length === limit) break;
      bytes += Buffer.byteLength(JSON.stringify(item));
      if (bytes > 65536) {
        if (!segments.length) throw Error('Oversized segment');
        break;
      }
      segments.push(item);
    }
    return {index, data:{schemaVersion:1,language:source.language,segments}};
  }
  return {
    status: () => ({schemaVersion:1,runId:1,stage:'ready',percent:100}),
    page({cursor,limit=20}: Page) {
      if (cursor !== undefined && cursor !== next?.token) return null;
      const {index,data} = slice(cursor ? next!.index : 0, limit);
      next = index < source.segments.length ? {index,token:randomUUID()} : undefined;
      return next ? {...data,next:next.token} : data;
    },
    search({query,limit=3,cursor}: Search) {
      if (cursor !== undefined && (cursor !== match?.token || query !== match.query)) return null;
      const {index,data} = slice(cursor ? match!.index : 0,limit,query.toLowerCase());
      match = index < source.segments.length ? {index,token:randomUUID(),query} : undefined;
      return match ? {...data,next:match.token} : data;
    }
  };
}
