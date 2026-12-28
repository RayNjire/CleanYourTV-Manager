const test = require('node:test');
const assert = require('node:assert/strict');
const { startService } = require('../service.cjs');

test('opens only after its own local checker signals readiness', async () => {
  const child = await startService(process.execPath, ['-e', 'console.log("CYTV_READY"); setInterval(() => {}, 1000)'], {});
  assert.equal(child.exitCode, null);
  child.kill();
});

test('fails when the local checker exits before readiness', async () => {
  await assert.rejects(startService(process.execPath, ['-e', 'process.exit(1)'], {}), /before it was ready/);
});

test('times out if the local checker never becomes ready', async () => {
  await assert.rejects(startService(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], {}, 200), /did not start in time/);
});
