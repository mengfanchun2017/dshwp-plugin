import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const clientPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'lib', 'client.js');
const API = '/api/dsh-schedule';

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function waitFor(predicate, timeout = 2000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await predicate()) return true;
    await sleep(5);
  }
  return false;
}

async function loadClient(fetchImpl) {
  const source = await fs.readFile(clientPath, 'utf8');
  const loaded = [];
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(descriptor) { loaded.push(descriptor); },
      },
      innerWidth: 1200,
      innerHeight: 800,
      addEventListener() {},
      removeEventListener() {},
    },
    fetch: fetchImpl,
    AbortController,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    console,
    URL,
  };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { filename: 'client.js' });
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].id, 'dsh-schedule');
  return loaded[0];
}

function createHarness() {
  let now = 1_800_000_000_000;
  const jobs = [];
  const requests = [];
  const dicts = new Map();
  const registrations = [];
  const effects = [];
  const listeners = [];
  const originalCalls = [];
  const runtime = {};

  class FakeShell {
    constructor() {
      this.snapshot = {
        draft: '', draftRev: 1, attachmentIds: [], occurrences: [], queue: [], phase: 'plain',
      };
      this.attachments = [];
      this.references = [];
      this.quotes = [];
      this.command = undefined;
    }
    state = {
      getSnapshot: () => this.snapshot,
      subscribe: () => () => {},
    };
    get draftSnapshot() {
      return {
        text: this.snapshot.draft,
        references: this.references,
        quotes: this.quotes,
        ...(this.command ? { command: this.command } : {}),
      };
    }
    setDraft(text) {
      this.snapshot = { ...this.snapshot, draft: text, draftRev: this.snapshot.draftRev + 1 };
    }
    submit(mode, source) { originalCalls.push({ mode, source, draft: this.snapshot.draft }); }
  }

  const shell = new FakeShell();
  const conversation = { input: { shell(id) { assert.equal(id, 's1'); return shell; } } };

  function translate(key, params = {}) {
    const dict = dicts.get('zh') || {};
    let text = dict[key] || key;
    for (const [name, value] of Object.entries(params || {})) text = text.replaceAll(`{${name}}`, String(value));
    return text;
  }

  const ctx = {
    get(name) { return name === 'conversation' ? conversation : undefined; },
    conversation,
    effect(fn) {
      const cleanup = fn();
      effects.push(cleanup);
      return () => cleanup?.();
    },
    locale: {
      register(ns, locale, dict) {
        assert.equal(ns, 'dsh-schedule');
        dicts.set(locale, dict);
        return () => {};
      },
      bind() { return translate; },
      getLocale() { return { active: 'zh' }; },
      subscribe(fn) { listeners.push(fn); return () => {}; },
    },
    slots: {
      inject(key, callback) { callback(); return () => {}; },
      register(options, component) { registrations.push({ options, component }); return () => {}; },
    },
  };

  function response(value, status = 200) {
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => value,
    };
  }

  const fetchImpl = async (url, options = {}) => {
    requests.push({ url, method: options.method || 'GET', body: options.body ? JSON.parse(options.body) : undefined });
    const u = new URL(url, 'http://127.0.0.1:53135');
    if (u.pathname === `${API}/status`) {
      const sessionId = u.searchParams.get('sessionId');
      return response({ ok: true, now, jobs: jobs.filter(job => !sessionId || job.sessionId === sessionId) });
    }
    if (u.pathname === `${API}/create`) {
      const body = JSON.parse(options.body);
      const dueAt = Date.parse(body.dueAt);
      if (!Number.isFinite(dueAt) || dueAt <= now + 500) return response({ ok: false, code: 'not_future', error: 'dueAt must be in the future.' }, 400);
      const job = {
        id: `job-${jobs.length + 1}`, sessionId: body.sessionId, text: body.text.trim(),
        dueAt, dueAtIso: new Date(dueAt).toISOString(), createdAt: now, status: 'pending', attempts: 0,
      };
      jobs.push(job);
      return response({ ok: true, now, job });
    }
    if (u.pathname === `${API}/cancel`) {
      const body = JSON.parse(options.body);
      const at = jobs.findIndex(job => job.id === body.id && job.sessionId === body.sessionId);
      if (at < 0) return response({ ok: false, code: 'not_found', error: 'gone' }, 404);
      const [removed] = jobs.splice(at, 1);
      return response({ ok: true, now, removed });
    }
    return response({ ok: false, code: 'unavailable', error: 'route missing' }, 404);
  };

  return {
    ctx, shell, jobs, requests, originalCalls, dicts, registrations, effects, runtime,
    get now() { return now; },
    setNow(value) { now = value; },
    fetchImpl,
  };
}

test('client module loads, publishes locale/display metadata shapes, and registers both composer slots', async () => {
  const harness = createHarness();
  const descriptor = await loadClient(harness.fetchImpl);
  const ReactStub = { createElement() {}, useState() {}, useEffect() {}, useRef() {} };
  const mod = descriptor.factory(name => {
    assert.equal(name, 'react');
    return ReactStub;
  });
  assert.equal(mod.name, 'dsh-schedule');
  assert.deepEqual([...mod.inject].sort(), ['conversation', 'locale', 'sessions', 'slots']);
  mod.apply(harness.ctx);

  const zh = harness.dicts.get('zh');
  const en = harness.dicts.get('en');
  assert.ok(zh && en, 'both dictionaries registered');
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort(), 'dictionaries have the same keys');
  assert.equal(new Set(Object.keys(zh)).size, Object.keys(zh).length);
  assert.equal(harness.registrations.length, 2);
  assert.deepEqual(harness.registrations.map(item => item.options.name).sort(), ['conversation.composer.dock', 'conversation.input.right']);
  assert.equal(harness.registrations.find(item => item.options.id === 'dsh-schedule-toolbar').options.order, 6);
  assert.equal(harness.registrations.find(item => item.options.id === 'dsh-schedule-dock').options.order, 5);
  assert.ok(harness.runtime, 'runtime exists');
  mod.__runtime().dispose();
});

test('armed send schedules without calling the original submit; the draft clears only after host confirmation', async () => {
  const harness = createHarness();
  const descriptor = await loadClient(harness.fetchImpl);
  const mod = descriptor.factory(() => ({ createElement() {}, useState() {}, useEffect() {}, useRef() {} }));
  mod.apply(harness.ctx);
  const rt = mod.__runtime();
  const dueAt = harness.now + 60_000;

  harness.shell.setDraft('  到点再发  ');
  assert.equal(rt.arm('s1', dueAt), true);
  assert.equal(rt.get('s1').armed.dueAt, dueAt);
  assert.equal(Object.prototype.hasOwnProperty.call(harness.shell, 'submit'), true, 'shell submit is wrapped');

  harness.shell.submit('queue', 'click');
  assert.equal(harness.originalCalls.length, 0, 'normal send must not run while armed');
  assert.equal(rt.get('s1').pending, true);
  // Still no host result yet: the draft stays in the composer until the Host accepts it.
  assert.equal(harness.shell.snapshot.draft, '  到点再发  ');
  assert.equal(await waitFor(() => rt.get('s1').pending === false && rt.get('s1').jobs.length === 1), true);

  const create = harness.requests.find(item => item.url.endsWith('/create'));
  assert.ok(create);
  assert.deepEqual(create.body, {
    sessionId: 's1', text: '  到点再发  ', dueAt: new Date(dueAt).toISOString(),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  });
  assert.equal(rt.get('s1').armed, null, 'schedule toggle turns off after the message is scheduled');
  assert.equal(rt.get('s1').pending, false);
  assert.equal(harness.shell.snapshot.draft, '', 'the accepted draft is cleared');
  assert.equal(harness.jobs.length, 1);
  assert.equal(harness.originalCalls.length, 0);

  // With the toggle off, the next send is a normal immediate send again.
  harness.shell.setDraft('普通发送');
  harness.shell.submit('queue', 'click');
  assert.equal(harness.originalCalls.length, 1);
  assert.equal(harness.originalCalls[0].draft, '普通发送');
  assert.equal(harness.jobs.length, 1, 'normal send created no delayed job');

  rt.dispose();
});

test('a host failure keeps the selected time, notice, and draft intact', async () => {
  const harness = createHarness();
  const baseFetch = harness.fetchImpl;
  const failingFetch = async (url, options) => {
    if (url.endsWith('/create')) return { ok: false, status: 400, json: async () => ({ ok: false, code: 'not_future', error: 'nope' }) };
    return baseFetch(url, options);
  };
  const descriptor = await loadClient(failingFetch);
  const mod = descriptor.factory(() => ({ createElement() {}, useState() {}, useEffect() {}, useRef() {} }));
  mod.apply(harness.ctx);
  const rt = mod.__runtime();
  const dueAt = harness.now + 60_000;
  harness.shell.setDraft('keep this draft');
  rt.arm('s1', dueAt);
  harness.shell.submit('queue', 'click');
  assert.equal(await waitFor(() => rt.get('s1').pending === false && Boolean(rt.get('s1').notice)), true);
  assert.equal(rt.get('s1').armed.dueAt, dueAt, 'toggle stays on so the user can retry');
  assert.equal(harness.shell.snapshot.draft, 'keep this draft');
  assert.equal(rt.get('s1').notice.kind, 'error');
  assert.match(rt.get('s1').notice.text, /时间已过/);
  assert.equal(harness.originalCalls.length, 0);
  rt.dispose();
});

test('attachments, references, quotes, and commands are blocked while armed instead of silently sending', async () => {
  const harness = createHarness();
  const descriptor = await loadClient(harness.fetchImpl);
  const mod = descriptor.factory(() => ({ createElement() {}, useState() {}, useEffect() {}, useRef() {} }));
  mod.apply(harness.ctx);
  const rt = mod.__runtime();
  rt.arm('s1', harness.now + 60_000);

  harness.shell.setDraft('has file');
  harness.shell.snapshot = { ...harness.shell.snapshot, attachmentIds: ['draft-1'] };
  harness.shell.submit('queue', 'click');
  assert.equal(harness.originalCalls.length, 0);
  assert.match(rt.get('s1').notice.text, /普通文本/);
  assert.equal(rt.get('s1').armed.dueAt, harness.now + 60_000);
  assert.equal(harness.requests.filter(item => item.url.endsWith('/create')).length, 0);

  harness.shell.snapshot = { ...harness.shell.snapshot, draft: '/plan something', draftRev: harness.shell.snapshot.draftRev + 1, attachmentIds: [] };
  harness.shell.submit('queue', 'click');
  assert.equal(harness.originalCalls.length, 0);
  assert.match(rt.get('s1').notice.text, /不支持命令/);
  assert.equal(harness.requests.filter(item => item.url.endsWith('/create')).length, 0);

  harness.shell.snapshot = { ...harness.shell.snapshot, draft: 'plain text', draftRev: harness.shell.snapshot.draftRev + 1 };
  harness.shell.references = [{ occurrenceId: 1, source: 'reference', ref: 'x' }];
  harness.shell.submit('queue', 'click');
  assert.equal(harness.originalCalls.length, 0);
  assert.match(rt.get('s1').notice.text, /普通文本/);

  // Disarming returns ordinary sending, including for drafts that cannot be scheduled.
  assert.equal(rt.disarm('s1'), true);
  harness.shell.submit('queue', 'click');
  assert.equal(harness.originalCalls.length, 1);
  rt.dispose();
});

test('cancel removes a pending job and mirrors the host list on refresh', async () => {
  const harness = createHarness();
  const descriptor = await loadClient(harness.fetchImpl);
  const mod = descriptor.factory(() => ({ createElement() {}, useState() {}, useEffect() {}, useRef() {} }));
  mod.apply(harness.ctx);
  const rt = mod.__runtime();
  harness.shell.setDraft('one to cancel');
  rt.arm('s1', harness.now + 60_000);
  harness.shell.submit('queue', 'click');
  assert.equal(await waitFor(() => rt.get('s1').jobs.length === 1 && rt.get('s1').pending === false), true);
  const id = rt.get('s1').jobs[0].id;
  await rt.cancelJob('s1', id);
  assert.equal(await waitFor(() => rt.get('s1').jobs.length === 0 && harness.jobs.length === 0), true);
  assert.equal(rt.get('s1').canceling.length, 0);
  rt.dispose();
});

test('a draft typed during the host round-trip survives while the scheduled part is removed', async () => {
  const harness = createHarness();
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const baseFetch = harness.fetchImpl;
  const slowFetch = async (url, options) => {
    if (url.endsWith('/create')) await gate;
    return baseFetch(url, options);
  };
  const descriptor = await loadClient(slowFetch);
  const mod = descriptor.factory(() => ({ createElement() {}, useState() {}, useEffect() {}, useRef() {} }));
  mod.apply(harness.ctx);
  const rt = mod.__runtime();
  harness.shell.setDraft('scheduled text');
  rt.arm('s1', harness.now + 60_000);
  harness.shell.submit('queue', 'click');
  assert.equal(rt.get('s1').pending, true);
  harness.shell.setDraft('scheduled text plus later typing');
  release();
  assert.equal(await waitFor(() => rt.get('s1').pending === false && rt.get('s1').jobs.length === 1), true);
  assert.equal(harness.shell.snapshot.draft, ' plus later typing', 'new suffix survives after the accepted part is cleared');
  rt.dispose();
});

test('an expired selection is rejected locally with a visible reason and keeps the draft', async () => {
  const harness = createHarness();
  const descriptor = await loadClient(harness.fetchImpl);
  const mod = descriptor.factory(() => ({ createElement() {}, useState() {}, useEffect() {}, useRef() {} }));
  mod.apply(harness.ctx);
  const rt = mod.__runtime();
  const dueAt = Date.now() - 1000;
  harness.shell.setDraft('过期了也要保留这条草稿');
  assert.equal(rt.arm('s1', dueAt), true);
  harness.shell.submit('queue', 'click');
  assert.equal(harness.requests.filter(item => item.url.endsWith('/create')).length, 0, 'expired time must not reach the host');
  assert.equal(rt.get('s1').pending, false);
  assert.match(rt.get('s1').notice.text, /时间已过/);
  assert.equal(rt.get('s1').armed.dueAt, dueAt, 'selection stays so the panel can be reopened to pick a new time');
  assert.equal(harness.shell.snapshot.draft, '过期了也要保留这条草稿');
  assert.equal(harness.originalCalls.length, 0);
  rt.dispose();
});

test('dispose restores the original submit method on the shell', async () => {
  const harness = createHarness();
  const descriptor = await loadClient(harness.fetchImpl);
  const mod = descriptor.factory(() => ({ createElement() {}, useState() {}, useEffect() {}, useRef() {} }));
  mod.apply(harness.ctx);
  const rt = mod.__runtime();
  rt.arm('s1', harness.now + 60_000);
  assert.equal(Object.prototype.hasOwnProperty.call(harness.shell, 'submit'), true);
  rt.dispose();
  assert.equal(Object.prototype.hasOwnProperty.call(harness.shell, 'submit'), false, 'prototype method restored');
  assert.equal(rt.arm('s1', harness.now + 60_000), false, 'disposed runtime refuses new arms');
});
