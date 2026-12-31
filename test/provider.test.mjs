import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { localFileProvider } from '../src/provider.mjs';
import { createDemoSnapshot } from '../src/model.mjs';

const NOW=Date.parse('2024-01-01T12:00:00.000Z');

test('explicit local file provider loads valid snapshots, rejects invalid data, and never falls back to demo',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'status-kit-test-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const path=join(dir,'fixture.json');
  const provider=localFileProvider(path,()=>NOW);
  await assert.rejects(provider());
  const expected=createDemoSnapshot(NOW);
  await writeFile(path,JSON.stringify(expected));
  assert.deepEqual(await provider(),expected);
  const changed=structuredClone(expected);
  changed.tasks.maintenance.outcome='verified';
  await writeFile(path,JSON.stringify(changed));
  assert.deepEqual(await provider(),changed);
  await writeFile(path,'{"secret":"Should not surface"}');
  await assert.rejects(provider(),/Invalid snapshot/);
  await writeFile(path,Buffer.alloc(65_537));
  await assert.rejects(provider(),/Snapshot unavailable/);
  await assert.rejects(localFileProvider(dir,()=>NOW)());
});
