import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activityMetrics, clockText, groundDistance, keepFix, type LocationFix } from '../src/tracking-math';

const start: LocationFix = { latitude: 12, longitude: 77, accuracy: 5, timestamp: 10000 };

test('GPS counts credible distance and rejects jitter, low accuracy and jumps', () => {
  const base = keepFix({ anchor: null, metres: 0 }, start, 'Running');
  assert.equal(base.metres, 0);
  assert.equal(keepFix(base, { ...start, latitude: 12.000018, timestamp: 13000 }, 'Running'), base);
  assert.equal(keepFix(base, { ...start, latitude: 12.0002, accuracy: 85, timestamp: 13000 }, 'Running'), base);
  assert.equal(keepFix(base, { ...start, latitude: 12.005, timestamp: 13000 }, 'Running'), base);
  const next = { ...start, latitude: 12.00018, timestamp: 13000 };
  assert.ok(Math.abs(groundDistance(start, next) - 20.015) < 0.05);
  const run = keepFix(base, next, 'Running');
  assert.ok(run.metres > 20 && run.metres < 21);
  const resumed = keepFix(run, { ...start, latitude: 12.003, timestamp: 65000 }, 'Running');
  assert.equal(resumed.metres, run.metres);
  assert.equal(resumed.anchor?.timestamp, 65000);
});

test('pace, speed and elapsed display do not rely on device-provided speed', () => {
  assert.deepEqual(activityMetrics(5000, 1500), { distance: 5, speed: 12, pace: 5 });
  assert.equal(clockText(3671), '1:01:11');
  assert.equal(clockText(90), '01:30');
});
