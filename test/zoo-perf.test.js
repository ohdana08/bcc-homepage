import test from 'node:test';
import assert from 'node:assert/strict';
import {slowAverage, SLOW_LIMIT} from '../classroom/zoo-perf.js';

const run = frames => frames.reduce(slowAverage, 0);

test('a single long stall (tab switch, 1.5s or 60s) does not count as a slow computer', () => {
  const smooth = Array(300).fill(16);
  for (const stall of [1500, 60000]) assert.ok(run([...smooth, stall, 16]) <= SLOW_LIMIT);
});

test('a computer that stays slow is still detected', () => {
  assert.ok(run(Array(120).fill(80)) > SLOW_LIMIT);
});
