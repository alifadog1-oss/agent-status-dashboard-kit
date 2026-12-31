import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoSnapshot, validateSnapshot, projectSnapshot, parseSnapshot } from '../src/model.mjs';

const NOW = new Date('2024-01-01T12:00:00.000Z').getTime();
const fresh = () => createDemoSnapshot(NOW);

test('fixture is strict, normalized and contains only known records', () => {
  const snapshot = fresh();
  assert.deepEqual(validateSnapshot(snapshot, NOW), snapshot);
  assert.deepEqual(Object.keys(snapshot.agents), ['coordinator', 'worker-a', 'worker-b']);
  assert.deepEqual(Object.keys(snapshot.tasks), ['maintenance', 'review', 'delivery']);
  assert.equal(snapshot.tasks.review.execution, 'finished');
  assert.equal(snapshot.tasks.review.outcome, 'unknown');
});

test('rejects unknown fields, roles and arbitrary text throughout', () => {
  for (const mutate of [
    s => { s.secret = 'not allowed'; },
    s => { s.agents['unknown'] = s.agents.coordinator; },
    s => { s.agents.coordinator.message = 'not allowed'; },
    s => { s.tasks.delivery.outcome = 'looks good'; },
    s => { s.tasks.delivery.incident.note = 'not allowed'; },
    s => { s.agents.coordinator.activity.task = 'unknown'; },
    s => { s.agents.coordinator.activity.helpers = 13; },
    s => { s.agents.coordinator.activity.helpers = -1; },
    s => { s.agents.coordinator.activity.helpers = 1.2; },
    s => { s.agents.coordinator.activity.status = 'complete'; },
    s => { s.agents.coordinator.activity.observedAt = 'yesterday'; },
    s => { s.checkedAt = new Date(NOW + 60000).toISOString(); },
    s => { s.tasks.review.incident.resolution = 'open'; }
  ]) {
    const snapshot = fresh();
    mutate(snapshot);
    assert.throws(() => validateSnapshot(snapshot, NOW), /Invalid snapshot/);
  }
});

test('freshness never turns old active work into completion or reinterprets job result', () => {
  const model = projectSnapshot(fresh(), 'demo', NOW);
  assert.equal(model.agents.coordinator.activity.status, 'active');
  assert.equal(model.agents.coordinator.activity.helpers, 2);
  assert.equal(model.tasks.review.execution, 'finished');
  assert.equal(model.tasks.review.outcome, 'unknown');
  const stale = projectSnapshot(fresh(), 'demo', NOW + 31 * 60_000);
  assert.equal(stale.agents.coordinator.activity.status, 'unknown');
  assert.equal(stale.agents.coordinator.activity.helpers, 0);
  assert.equal(stale.agents.coordinator.activity.lastReportedStatus, 'active');
  assert.equal(stale.agents.coordinator.device.status, 'unknown');
  assert.equal(stale.tasks.review.execution, 'finished');
  assert.equal(stale.tasks.review.outcome, 'unknown');
  assert.equal(stale.tasks.maintenance.historical, true);
});

test('parses a bounded JSON document and rejects malformed or oversized content', () => {
  assert.deepEqual(parseSnapshot(Buffer.from(JSON.stringify(fresh())), NOW), fresh());
  assert.throws(() => parseSnapshot(Buffer.from('{'), NOW), /Invalid snapshot/);
  assert.throws(() => parseSnapshot(Buffer.alloc(65_537), NOW), /Invalid snapshot/);
  assert.throws(() => parseSnapshot(Buffer.from('{"__proto__":{}}'), NOW), /Invalid snapshot/);
});
