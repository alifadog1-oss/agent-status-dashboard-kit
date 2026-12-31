import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createDashboardServer } from '../src/server.mjs';
import { createDemoSnapshot } from '../src/model.mjs';

const NOW = Date.parse('2024-01-01T12:00:00.000Z');

async function fixture(t, provider) {
  const server = await createDashboardServer({ now: () => NOW, snapshotProvider: provider ?? (() => createDemoSnapshot(NOW)), mode: 'demo' });
  await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).once('error', reject));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const port = server.address().port;
  return {
    server,
    request(path, options={}) {
      return new Promise((resolve, reject) => {
        const req = http.request({hostname:'127.0.0.1',port,path,method:options.method ?? 'GET',headers:options.headers ?? {}}, res => {
          let body = ''; res.setEncoding('utf8'); res.on('data', chunk => { body += chunk; });
          res.on('end', () => resolve({ status:res.statusCode, headers:res.headers, body }));
        });
        req.on('error', reject); req.end();
      });
    }
  };
}

test('read-only local routes are useful, with security headers and no third-party resources', async t => {
  const {request} = await fixture(t);
  const page = await request('/');
  assert.equal(page.status, 200);
  assert.match(page.body,/Agent status dashboard/);
  assert.match(page.body,/Demo/);
  assert.match(page.headers['content-security-policy'],/default-src 'none'/);
  assert.equal(page.headers['x-frame-options'],'DENY');
  assert.equal(page.headers['x-content-type-options'],'nosniff');
  assert.equal(page.headers['referrer-policy'],'no-referrer');
  assert.equal(page.headers['access-control-allow-origin'],undefined);
  for (const p of ['/app.mjs','/style.css']) assert.equal((await request(p)).status,200);
  assert.equal((await request('/api/snapshot', {method:'HEAD'})).body,'');
});

test('origin/host/request-target and write guards apply to all routes including ETag hits',async t=>{
  const {request, server} = await fixture(t);
  const snapshot=await request('/api/snapshot');
  const etag=snapshot.headers.etag;
  assert.ok(etag);
  const port=server.address().port;
  const local='http://127.0.0.1:'+port;
  assert.equal((await request('/api/snapshot',{headers:{Origin:local}})).status,200);
  for(const path of ['/','/style.css','/api/snapshot']) {
    assert.equal((await request(path,{headers:{Host:'attacker.invalid'}})).status,403);
    assert.equal((await request(path,{headers:{Origin:'https://attacker.invalid'}})).status,403);
    assert.equal((await request(path,{headers:{'Sec-Fetch-Site':'cross-site'}})).status,403);
    assert.equal((await request(path,{method:'POST'})).status,405);
  }
  assert.equal((await request('/api/snapshot',{headers:{'If-None-Match':etag,Host:'attacker.invalid'}})).status,403);
  for(const path of ['/../package.json','/%2e%2e/package.json','/src/model.mjs','/api/snapshot?file=secret','http://attacker.invalid/']) {
    assert.equal((await request(path)).status,404);
  }
  assert.equal((await request('/api/snapshot',{method:'OPTIONS'})).status,405);
});

test('ETag is stable when unchanged, changes for validated new data, and errors leak no path or raw content', async t => {
  let snapshot=createDemoSnapshot(NOW);
  let broken=false;
  const {request}=await fixture(t, () => { if (broken) throw Error('Sensitive local error'); return snapshot; });
  const initial=await request('/api/snapshot');
  assert.equal(initial.status,200);
  assert.equal(initial.headers['cache-control'],'private, no-store');
  assert.equal(JSON.parse(initial.body).mode,'demo');
  const unchanged=await request('/api/snapshot',{headers:{'If-None-Match':initial.headers.etag}});
  assert.equal(unchanged.status,304);
  assert.equal(unchanged.body,'');
  snapshot.tasks.review.outcome='verified';
  const changed=await request('/api/snapshot',{headers:{'If-None-Match':initial.headers.etag}});
  assert.equal(changed.status,200);
  assert.notEqual(changed.headers.etag,initial.headers.etag);
  broken=true;
  const failed=await request('/api/snapshot',{headers:{'If-None-Match':changed.headers.etag}});
  assert.equal(failed.status,503);
  assert.doesNotMatch(failed.body,/Sensitive|Error/);
  assert.equal(JSON.parse(failed.body).error,'snapshot-unavailable');
});
