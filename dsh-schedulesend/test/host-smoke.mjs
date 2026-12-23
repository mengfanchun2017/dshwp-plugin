import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { apply, __test } from '../lib/index.js';

const { MessageDeliveryQueue, validateCreate, routesFor, API } = __test;

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function waitFor(predicate, timeout = 3000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await predicate()) return true;
    await sleep(20);
  }
  return false;
}

function makeReq(method, url, body, headers = {}) {
  const stream = Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]);
  stream.method = method;
  stream.url = url;
  stream.headers = {
    host: '127.0.0.1:53135',
    ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    ...headers,
  };
  return stream;
}

function makeRes() {
  return {
    statusCode: 0,
    headers: {},
    body: '',
    writeHead(code, headers) { this.statusCode = code; this.headers = { ...this.headers, ...headers }; },
    setHeader(key, value) { this.headers[key.toLowerCase()] = value; },
    end(text) { this.body = text || ''; },
    json() { return JSON.parse(this.body); },
  };
}

async function callRoute(routes, method, pathname, body, headers = {}) {
  const pathOnly = pathname.split('?')[0];
  const route = routes.find(item => item.path === `${API}${pathOnly}`);
  assert.ok(route, `route ${pathOnly} exists`);
  const req = makeReq(method, `${API}${pathname}`, body, headers);
  const res = makeRes();
  await route.handler(req, res);
  return res;
}

function makeCtx(controller) {
  return {
    get(key) { return key === 'sessionController' ? controller : undefined; },
    logger: { warn() {}, error() {} },
  };
}

test('default data directory is outside the plugin checkout', () => {
  const { dir, file } = __test.resolveDataFile({});
  assert.equal(path.basename(dir), 'data-schedulesend');
  assert.equal(path.basename(file), 'queue.json');
  assert.ok(!dir.startsWith(path.resolve(__test.DEFAULT_DATA_DIR, '..', 'dw-plugin')));
});

test('validateCreate rejects bad input and accepts a future trimmed message', () => {
  const now = Date.now();
  assert.equal(validateCreate({ sessionId: 's1', text: '  ', dueAt: new Date(now + 60000).toISOString() }).ok, false);
  assert.equal(validateCreate({ sessionId: 's1', text: 'x', dueAt: new Date(now - 1000).toISOString() }).code, 'not_future');
  assert.equal(validateCreate({ sessionId: 's1', text: 'x', dueAt: 'nope' }).code, 'invalid_time');
  assert.equal(validateCreate({ sessionId: 's1', text: 'x', dueAt: new Date(now + 60000).toISOString(), timeZone: 'No/Such_Zone' }).code, 'invalid_time_zone');
  const ok = validateCreate({ sessionId: 's1', text: '  hello\nworld  ', dueAt: new Date(now + 60000).toISOString(), timeZone: 'Asia/Shanghai' });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.text, 'hello\nworld');
  assert.equal(ok.value.timeZone, 'Asia/Shanghai');
});

test('create does not prompt early; due time sends the exact text once through the normal session prompt path', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-schedulesend-'));
  const calls = [];
  const controller = { prompt: async (request, signal) => { calls.push({ request, signal }); return { accepted: true }; } };
  const queue = new MessageDeliveryQueue(makeCtx(controller), path.join(dir, 'queue.json'), () => {});
  const routes = routesFor(queue);
  try {
    const initial = await callRoute(routes, 'GET', '/status?sessionId=s1');
    assert.equal(initial.statusCode, 200);
    assert.deepEqual(initial.json().jobs, []);

    const dueAt = new Date(Date.now() + 800).toISOString();
    const created = await callRoute(routes, 'POST', '/create', { sessionId: 's1', text: '  remember the milk  ', dueAt, timeZone: 'Asia/Shanghai' });
    assert.equal(created.statusCode, 200);
    const job = created.json().job;
    assert.equal(job.text, 'remember the milk');
    assert.equal(job.status, 'pending');
    assert.equal(calls.length, 0, 'must not prompt before the due time');

    const listed = await callRoute(routes, 'GET', '/status?sessionId=s1');
    assert.equal(listed.json().jobs.length, 1);
    const onDisk = JSON.parse(await fs.readFile(path.join(dir, 'queue.json'), 'utf8'));
    assert.equal(onDisk.version, 1);
    assert.equal(onDisk.jobs.length, 1);

    assert.equal(await waitFor(() => calls.length === 1), true, 'delivery arrives after due time');
    assert.equal(calls[0].request.requestId, `schedulesend-${job.id}`);
    assert.equal(calls[0].request.sessionId, 's1');
    assert.equal(calls[0].request.mode, 'queue');
    assert.deepEqual(calls[0].request.content, [{ type: 'text', text: 'remember the milk' }]);
    assert.equal(calls[0].request.clientTimeZone, 'Asia/Shanghai');
    assert.equal(calls[0].signal.aborted, false);

    assert.equal(await waitFor(async () => {
      const status = await callRoute(routes, 'GET', '/status?sessionId=s1');
      return status.json().jobs.length === 0;
    }), true, 'delivered job is removed from the queue');
    assert.equal(calls.length, 1, 'one delivery only');
  } finally {
    await queue.dispose();
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('pending jobs survive a host restart and overdue messages are delivered by the next runtime', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-schedulesend-'));
  const file = path.join(dir, 'queue.json');
  const calls = [];
  const controller = { prompt: async (request) => { calls.push(request); return { accepted: true }; } };
  const first = new MessageDeliveryQueue(makeCtx(controller), file, () => {});
  try {
    await first.start();
    const now = Date.now();
    await first.add({ id: 'job-restart', sessionId: 's2', text: 'after restart', dueAt: now + 60000, createdAt: now, status: 'pending', attempts: 0 });
    assert.equal(calls.length, 0);
    await first.dispose();

    // Simulate downtime past the due time.
    const raw = JSON.parse(await fs.readFile(file, 'utf8'));
    raw.jobs[0].dueAt = Date.now() - 500;
    await fs.writeFile(file, JSON.stringify(raw), 'utf8');

    const second = new MessageDeliveryQueue(makeCtx(controller), file, () => {});
    try {
      assert.equal(await waitFor(async () => {
        await second.start();
        return calls.length === 1;
      }), true, 'overdue job is delivered on startup');
      assert.equal(calls[0].content[0].text, 'after restart');
      assert.equal(calls[0].requestId, 'schedulesend-job-restart');
      assert.equal(await waitFor(async () => JSON.parse(await fs.readFile(file, 'utf8')).jobs.length === 0), true);
    } finally {
      await second.dispose();
    }
  } finally {
    await first.dispose().catch(() => {});
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('cancel removes the stored job and prevents delivery; repeated cancel reports missing', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-schedulesend-'));
  const calls = [];
  const controller = { prompt: async (request) => { calls.push(request); return { accepted: true }; } };
  const queue = new MessageDeliveryQueue(makeCtx(controller), path.join(dir, 'queue.json'), () => {});
  const routes = routesFor(queue);
  try {
    const dueAt = new Date(Date.now() + 60000).toISOString();
    const created = await callRoute(routes, 'POST', '/create', { sessionId: 's3', text: 'cancel me', dueAt });
    const job = created.json().job;
    const wrongSession = await callRoute(routes, 'POST', '/cancel', { id: job.id, sessionId: 'other' });
    assert.equal(wrongSession.statusCode, 403);
    assert.equal(calls.length, 0);

    const cancelled = await callRoute(routes, 'POST', '/cancel', { id: job.id, sessionId: 's3' });
    assert.equal(cancelled.statusCode, 200);
    assert.equal(cancelled.json().removed.id, job.id);
    const again = await callRoute(routes, 'POST', '/cancel', { id: job.id, sessionId: 's3' });
    assert.equal(again.statusCode, 404);
    await sleep(100);
    assert.equal(calls.length, 0);
    const status = await callRoute(routes, 'GET', '/status?sessionId=s3');
    assert.deepEqual(status.json().jobs, []);
  } finally {
    await queue.dispose();
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('a transient failure is retried with the same requestId; a permanent failure stays visible and can be cancelled', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-schedulesend-'));
  const calls = [];
  let failFirst = true;
  const controller = {
    prompt: async (request) => {
      calls.push(request);
      if (failFirst) { failFirst = false; throw Object.assign(new Error('temporary'), { code: 'session/agent-busy' }); }
      if (request.sessionId === 'bad') throw Object.assign(new Error('not found'), { code: 'session/not-found' });
      return { accepted: true };
    },
  };
  const queue = new MessageDeliveryQueue(makeCtx(controller), path.join(dir, 'queue.json'), () => {});
  try {
    await queue.start();
    const now = Date.now();
    const retryJob = { id: 'retry-job', sessionId: 's4', text: 'retry text', dueAt: now - 1, createdAt: now, status: 'pending', attempts: 0 };
    await queue.add(retryJob);
    assert.equal(await waitFor(() => calls.length === 1), true);
    assert.equal(await waitFor(() => queue.list('s4').length === 1 && queue.list('s4')[0].attempts === 1), true);
    assert.equal(queue.list('s4')[0].status, 'pending');
    // Skip the five-second backoff in the test and run the due pass again.
    retryJob.nextAttemptAt = Date.now() - 1;
    await queue.enqueue(() => queue.processDue());
    assert.equal(await waitFor(() => queue.list('s4').length === 0), true);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].requestId, calls[1].requestId, 'retry reuses the same idempotency key');

    const badJob = { id: 'bad-job', sessionId: 'bad', text: 'never', dueAt: Date.now() - 1, createdAt: now, status: 'pending', attempts: 0 };
    await queue.add(badJob);
    assert.equal(await waitFor(() => queue.list('bad').some(job => job.status === 'failed')), true);
    const failed = queue.list('bad')[0];
    assert.equal(failed.attempts, 1);
    assert.match(failed.lastError, /not found/);
    assert.equal(await queue.cancel('bad-job', 'bad') !== undefined, true);
    assert.equal(queue.list('bad').length, 0);
  } finally {
    await queue.dispose();
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('routes enforce method, origin, content type, and id errors', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-schedulesend-'));
  const queue = new MessageDeliveryQueue(makeCtx(undefined), path.join(dir, 'queue.json'), () => {});
  const routes = routesFor(queue);
  try {
    await queue.start();
    const wrongMethod = await callRoute(routes, 'GET', '/create');
    assert.equal(wrongMethod.statusCode, 405);
    assert.equal(wrongMethod.headers.allow, 'POST');
    const crossSite = await callRoute(routes, 'GET', '/status', undefined, { 'sec-fetch-site': 'cross-site' });
    assert.equal(crossSite.statusCode, 403);
    const crossOrigin = await callRoute(routes, 'POST', '/create', { sessionId: 's', text: 'x', dueAt: new Date(Date.now() + 60000).toISOString() }, { origin: 'https://evil.example' });
    assert.equal(crossOrigin.statusCode, 403);
    const plainText = await callRoute(routes, 'POST', '/create', undefined, { 'content-type': 'text/plain' });
    assert.equal(plainText.statusCode, 403);
    const badTime = await callRoute(routes, 'POST', '/create', { sessionId: 's', text: 'x', dueAt: 'today' });
    assert.equal(badTime.statusCode, 400);
    assert.equal(badTime.json().code, 'invalid_time');
    const badId = await callRoute(routes, 'POST', '/cancel', {});
    assert.equal(badId.statusCode, 400);
    const missing = await callRoute(routes, 'POST', '/cancel', { id: 'absent' });
    assert.equal(missing.statusCode, 404);
  } finally {
    await queue.dispose();
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('apply registers a queue lifecycle and three routes, and tears them down', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-schedulesend-'));
  const effects = [];
  const routes = [];
  const ctx = {
    get() { return undefined; },
    logger: { warn() {}, error() {} },
    effect(fn, label) { effects.push({ cleanup: fn(), label }); },
    webServer: { register(route) { routes.push(route); return () => { const at = routes.indexOf(route); if (at >= 0) routes.splice(at, 1); }; } },
  };
  try {
    apply(ctx, { dataDir: dir });
    assert.equal(effects.length, 2);
    assert.equal(routes.length, 3);
    await waitFor(async () => {
      try { await fs.access(dir); return true; } catch { return false; }
    });
    for (const item of effects) await item.cleanup?.();
    assert.equal(routes.length, 0);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
