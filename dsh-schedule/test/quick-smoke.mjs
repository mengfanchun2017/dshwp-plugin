import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const clientPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'lib', 'client.js');

async function loadModule() {
  const source = await fs.readFile(clientPath, 'utf8');
  const loaded = [];
  const sandbox = {
    window: { __ModuleLoader__: { load(descriptor) { loaded.push(descriptor); } } },
    console,
    URL,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { filename: 'client.js' });
  assert.equal(loaded.length, 1);
  const mod = loaded[0].factory(() => ({}));
  return mod;
}

test('quick choices are 1 min, 10 min, today 12:01 and today 18:01', async () => {
  const mod = await loadModule();
  const { QUICK_CHOICES, dicts } = mod.__test;
  assert.equal(JSON.stringify(Array.from(QUICK_CHOICES, c => c.id)), JSON.stringify(['quick1', 'quick10', 'quickNoon', 'quickEvening']));
  assert.match(dicts.zh.quick1, /1 分钟后/);
  assert.equal(dicts.zh.quick1, '1 分钟后');
  assert.doesNotMatch(dicts.zh.quick1, /测试/);
  assert.equal(dicts.zh.quick10, '10 分钟后');
  assert.equal(dicts.zh.quickNoon, '今天 12:01');
  assert.equal(dicts.zh.quickEvening, '今天 18:01');
  assert.equal(dicts.en.quick1, 'In 1 minute');
  assert.doesNotMatch(dicts.en.quick1, /test/i);
  assert.equal(dicts.en.quick10, 'In 10 minutes');
  assert.equal(dicts.en.quickNoon, 'Today 12:01');
  assert.equal(dicts.en.quickEvening, 'Today 18:01');
  for (const key of ['quick1', 'quick10', 'quickNoon', 'quickEvening']) {
    assert.equal(typeof dicts.en[key], 'string');
  }
  // Old quick labels must be gone from both dictionaries.
  assert.equal(dicts.zh.quick5, undefined);
  assert.equal(dicts.zh.quick30, undefined);
  assert.equal(dicts.en.quick5, undefined);
  assert.equal(dicts.en.quick30, undefined);
});

test('quickDueMs computes fixed-time anchors for today and rejects times that have passed', async () => {
  const mod = await loadModule();
  const { QUICK_CHOICES, quickDueMs } = mod.__test;
  const byId = Object.fromEntries(QUICK_CHOICES.map(c => [c.id, c]));

  const morning = new Date(2026, 11, 24, 9, 0, 20, 0).getTime();
  // Minute-based options round up to the next whole minute after now + offset.
  assert.equal(quickDueMs(byId.quick1, morning), new Date(2026, 11, 24, 9, 2, 0, 0).getTime());
  assert.equal(quickDueMs(byId.quick10, morning), new Date(2026, 11, 24, 9, 11, 0, 0).getTime());
  assert.equal(quickDueMs(byId.quick1, new Date(2026, 11, 24, 9, 0, 0, 0).getTime()), new Date(2026, 11, 24, 9, 1, 0, 0).getTime());

  // 12:01 and 18:01 are exact local wall-clock times today.
  assert.equal(quickDueMs(byId.quickNoon, morning), new Date(2026, 11, 24, 12, 1, 0, 0).getTime());
  assert.equal(quickDueMs(byId.quickEvening, morning), new Date(2026, 11, 24, 18, 1, 0, 0).getTime());

  // Already past, or within the 500 ms "too close to now" guard -> NaN (do not silently roll to tomorrow).
  const noon = new Date(2026, 11, 24, 12, 1, 0, 0).getTime();
  assert.ok(Number.isNaN(quickDueMs(byId.quickNoon, noon)));
  assert.ok(Number.isNaN(quickDueMs(byId.quickNoon, new Date(2026, 11, 24, 13, 0, 0, 0).getTime())));
  const evening = new Date(2026, 11, 24, 18, 1, 0, 0).getTime();
  assert.equal(quickDueMs(byId.quickEvening, evening - 1000), evening);
  assert.ok(Number.isNaN(quickDueMs(byId.quickEvening, evening)));
});

test('client registers the settings-free schedule slots and keeps locale key sets equal', async () => {
  const mod = await loadModule();
  const { dicts } = mod.__test;
  const zhKeys = Object.keys(dicts.zh).sort();
  const enKeys = Object.keys(dicts.en).sort();
  assert.deepEqual(zhKeys, enKeys);
  // Duplicate keys inside a literal silently overwrite; assert the source has each quick key once per language.
  const source = await fs.readFile(clientPath, 'utf8');
  for (const key of ['quick1', 'quick10', 'quickNoon', 'quickEvening']) {
    const count = (source.match(new RegExp(`^\\s+${key}:`, 'gm')) || []).length;
    assert.equal(count, 2, `${key} should appear once in zh and once in en`);
  }
});