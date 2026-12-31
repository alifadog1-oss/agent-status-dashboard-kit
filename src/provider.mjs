import { open } from 'node:fs/promises';
import { resolve } from 'node:path';
import { MAX_SNAPSHOT_BYTES, parseSnapshot } from './model.mjs';

/** Operator-selected path; never accepts browser input. */
export function localFileProvider(filename, now=Date.now) {
  const path=resolve(filename);
  return async () => {
    const fd=await open(path,'r');
    try {
      const stat=await fd.stat();
      if (!stat.isFile() || stat.size>MAX_SNAPSHOT_BYTES) throw Error('Snapshot unavailable');
      const bytes=Buffer.alloc(MAX_SNAPSHOT_BYTES+1);
      let offset=0;
      // Bounded even if a writer replaces or extends the file while it is read.
      while(offset<bytes.length) {
        const {bytesRead}=await fd.read(bytes,offset,bytes.length-offset,null);
        if (!bytesRead) break;
        offset+=bytesRead;
      }
      return parseSnapshot(bytes.subarray(0,offset),now());
    } finally { await fd.close(); }
  };
}
