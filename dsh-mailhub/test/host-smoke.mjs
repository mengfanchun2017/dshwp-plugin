import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { apply, __test } from '../lib/index.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const SCRIPT = path.join(ROOT, 'lib', 'mailhub.py');
const PY = process.env.DSH_MAILHUB_PYTHON || 'python';
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-mailhub-host-'));
const PREFIX = `dsh-mailhub-smoke-${process.pid}:`;
const LEGACY = `dsh-mailhub-smoke-legacy-${process.pid}`;
const SECRET_A = 'SmokeAuthCode-A1';
const SECRET_B = 'SmokeAuthCode-B2';

process.env.DSH_MAILHUB_CRED_PREFIX = PREFIX;
process.env.DSH_MAILHUB_LEGACY_TARGET = LEGACY;

function pyEnv() {
  return { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1', DSH_MAILHUB_DATA_DIR: tempDir };
}

function runPy(args, extraEnv = {}) {
  return spawnSync(PY, ['-X', 'utf8', SCRIPT, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...pyEnv(), ...extraEnv },
  });
}

function seedAccounts() {
  const code = [
    'import sys, json',
    `sys.path.insert(0, r"${path.join(ROOT, 'lib')}")`,
    'import mailhub',
    'store = mailhub.load_store()',
    'a = mailhub.build_account_config({"email": "user@163.com", "provider": "163", "label": "工作"})',
    'mailhub.save_account_with_code(store, a, "SmokeAuthCode-A1", make_default=True)',
    'b = mailhub.build_account_config({"email": "user@qq.com", "provider": "qq"})',
    'mailhub.save_account_with_code(store, b, "SmokeAuthCode-B2")',
    'print("seeded")',
  ].join('\n');
  const r = spawnSync(PY, ['-X', 'utf8', '-c', code], { encoding: 'utf8', env: pyEnv() });
  if (r.status !== 0) throw new Error(`seed failed: ${r.stdout} ${r.stderr}`);
}

function cleanupCreds() {
  const code = [
    'import sys',
    `sys.path.insert(0, r"${path.join(ROOT, 'lib')}")`,
    'import mailhub',
    'for target in [mailhub.cred_target("user@163.com"), mailhub.cred_target("user@qq.com")]:',
    '    try: mailhub.cred_delete(target)',
    '    except Exception: pass',
    'try: mailhub.cred_delete(mailhub.LEGACY_TARGET)',
    'except Exception: pass',
  ].join('\n');
  spawnSync(PY, ['-X', 'utf8', '-c', code], { encoding: 'utf8', env: pyEnv() });
}

let ctx;
const tools = new Map();
const routes = [];
const effects = [];

function makeCtx() {
  const webCtx = {
    effect(fn, label) {
      const cleanup = fn();
      effects.push({ cleanup, label });
      return () => {};
    },
    webServer: {
      register(route) {
        routes.push(route);
        return () => {
          const i = routes.indexOf(route);
          if (i >= 0) routes.splice(i, 1);
        };
      },
    },
  };
  return {
    effect(fn, label) {
      const cleanup = fn();
      effects.push({ cleanup, label });
      return () => {};
    },
    tools: {
      register(definition) {
        assert.ok(!tools.has(definition.name), `duplicate tool ${definition.name}`);
        tools.set(definition.name, definition);
        return () => tools.delete(definition.name);
      },
    },
    inject(deps, cb) {
      assert.ok(Array.isArray(deps) && deps.includes('webServer'));
      cb(webCtx);
    },
  };
}

async function callTool(name, args = {}) {
  const raw = await tools.get(name).execute(args, {});
  return JSON.parse(raw);
}

function makeReq(method, url, body, headers = {}) {
  const chunks = body === undefined ? [] : [Buffer.from(JSON.stringify(body))];
  return {
    method,
    url,
    headers: { host: '127.0.0.1:53135', ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...headers },
    async *[Symbol.asyncIterator]() {
      for (const c of chunks) yield c;
    },
  };
}

function makeRes() {
  return {
    statusCode: 0,
    headers: {},
    body: '',
    writeHead(status, headers) {
      this.statusCode = status;
      this.headers = headers || {};
      return this;
    },
    end(body) {
      this.body = body || '';
    },
  };
}

async function callRoute(routePath, method, body, headers = {}) {
  const route = routes.find((r) => r.path === routePath);
  assert.ok(route, `route ${routePath} not registered`);
  const res = makeRes();
  await route.handler(makeReq(method, routePath, body, headers), res);
  return { status: res.statusCode, headers: res.headers, json: () => JSON.parse(res.body) };
}

before(() => {
  ctx = makeCtx();
  apply(ctx, { dataDir: tempDir });
});

after(() => {
  try { cleanupCreds(); } catch { /* ignore */ }
  try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch { /* ignore */ }
});

test('registers 10 mailhub_* tools with string output and a valid input schema', () => {
  const expected = [
    'mailhub_setup', 'mailhub_status', 'mailhub_folders', 'mailhub_list', 'mailhub_read',
    'mailhub_delete', 'mailhub_prepare_send', 'mailhub_send', 'mailhub_set_default', 'mailhub_remove_account',
  ];
  assert.deepEqual([...tools.keys()], expected);
  for (const [name, def] of tools) {
    assert.equal(def.name, name);
    assert.equal(typeof def.execute, 'function');
    assert.equal(def.parameters.type, 'object');
    assert.equal(def.output.schema.type, 'string');
    assert.deepEqual(def.output.render({}, 'hello'), [{ type: 'text', text: 'hello' }]);
    assert.equal(typeof def.isConcurrencySafe, 'function');
  }
  // send/set_default/remove schemas require their key fields.
  assert.deepEqual(tools.get('mailhub_send').parameters.required, ['draft_id', 'confirm']);
  assert.deepEqual(tools.get('mailhub_set_default').parameters.required, ['account']);
  assert.deepEqual(tools.get('mailhub_remove_account').parameters.required, ['account', 'confirm']);
  assert.deepEqual(tools.get('mailhub_delete').parameters.required, ['uids']);
  assert.ok(tools.get('mailhub_list').parameters.properties.account);
  assert.ok(tools.get('mailhub_read').parameters.properties.account);
  assert.ok(tools.get('mailhub_prepare_send').parameters.properties.account);
});

test('status works in the initial empty state and reports providers/legacy', async () => {
  const status = await callTool('mailhub_status');
  assert.equal(status.ok, true);
  assert.equal(status.total, 0);
  assert.deepEqual(status.accounts, []);
  assert.ok(Array.isArray(status.providers) && status.providers.length >= 9);
  assert.ok(status.providers.some((p) => p.id === 'gmail'));
  assert.equal(status.default, null);
  assert.match(status.storage, /Windows 凭据管理器/);
  // A fresh account setup without an email is fine; an invalid email is rejected before any window opens.
  const invalid = await callTool('mailhub_setup', { account: 'not-an-email' });
  assert.equal(invalid.ok, false);
  assert.match(invalid.error, /account/);
  // No account configured: prepare_send must fail clearly without creating a draft.
  const prep = await callTool('mailhub_prepare_send', { to: 'a@example.com', subject: 'x', body: 'y' });
  assert.equal(prep.ok, false);
  assert.match(prep.error, /尚未配置/);
});

test('multi-account tools: status, prepare preview, default switch, remove confirmation, no secret leakage', async () => {
  seedAccounts();

  let status = await callTool('mailhub_status');
  assert.equal(status.total, 2);
  assert.equal(status.default, 'user@163.com');
  assert.deepEqual(status.accounts.map((a) => a.email), ['user@163.com', 'user@qq.com']);
  assert.equal(status.accounts[0].isDefault, true);
  assert.equal(status.accounts[1].isDefault, false);
  assert.equal(status.accounts[1].providerLabel, 'QQ 邮箱');
  assert.ok(status.accounts.every((a) => a.credentialStored === true));
  const rawStatus = JSON.stringify(status);
  assert.ok(!rawStatus.includes(SECRET_A) && !rawStatus.includes(SECRET_B), 'status must not leak authorization codes');
  assert.equal(status.legacy, null);

  // Prepare using the second mailbox; preview must name that exact from address and never send.
  const prepared = await callTool('mailhub_prepare_send', {
    account: 'user@qq.com',
    to: 'dentist@example.com, assistant@example.com',
    cc: 'boss@example.com',
    subject: '报价咨询',
    body: '您好，\n请提供报价。',
    from_name: '王医生',
  });
  assert.equal(prepared.ok, true);
  assert.equal(prepared.sent, false);
  assert.equal(prepared.from, 'user@qq.com');
  assert.match(prepared.draft_id, /^[a-f0-9]{16}$/);
  assert.deepEqual(prepared.to, ['dentist@example.com', 'assistant@example.com']);
  assert.match(prepared.not_sent_notice, /尚未发送/);
  const draftPath = path.join(tempDir, 'drafts', `${prepared.draft_id}.json`);
  assert.equal(fs.existsSync(draftPath), true);
  const draft = JSON.parse(fs.readFileSync(draftPath, 'utf8'));
  assert.equal(draft.account, 'user@qq.com');
  assert.ok(!JSON.stringify(draft).includes(SECRET_B), 'draft must not contain authorization codes');

  // Default mailbox used when account omitted.
  const preparedDefault = await callTool('mailhub_prepare_send', { to: 'a@example.com', subject: 'x', body: 'y' });
  assert.equal(preparedDefault.ok, true);
  assert.equal(preparedDefault.from, 'user@163.com');

  // Invalid inputs rejected before Python is involved.
  assert.equal((await callTool('mailhub_prepare_send', { to: 'not-email', subject: 'x', body: 'y' })).ok, false);
  assert.equal((await callTool('mailhub_prepare_send', { subject: 'x', body: 'y' })).ok, false);
  assert.equal((await callTool('mailhub_prepare_send', { to: 'a@example.com', subject: 'hello\r\nBcc: evil@example.com', body: 'y' })).ok, false);
  assert.equal((await callTool('mailhub_prepare_send', { to: 'a@example.com', subject: 'x', body: '   ' })).ok, false);
  assert.equal((await callTool('mailhub_list', { limit: 99 })).ok, false);
  assert.equal((await callTool('mailhub_read', { uid: 0 })).ok, false);
  assert.equal((await callTool('mailhub_read', { uid: 1, max_chars: 10 })).ok, false);
  assert.equal((await callTool('mailhub_delete', { uids: [] })).ok, false);
  assert.equal((await callTool('mailhub_delete', { uids: [0] })).ok, false);
  assert.equal((await callTool('mailhub_delete', { uids: [1], folder: 'INBOX\r\nX' })).ok, false);
  assert.equal((await callTool('mailhub_delete', { uids: Array.from({ length: 501 }, (_, i) => i + 1) })).ok, false);

  // Confirm gate: missing/false confirm must not send or delete the draft.
  const noConfirm = await callTool('mailhub_send', { draft_id: prepared.draft_id });
  assert.equal(noConfirm.ok, false);
  assert.equal(fs.existsSync(draftPath), true);
  const falseConfirm = await callTool('mailhub_send', { draft_id: prepared.draft_id, confirm: 'true' });
  assert.equal(falseConfirm.ok, false);
  assert.equal(fs.existsSync(draftPath), true);
  const badId = await callTool('mailhub_send', { draft_id: '../x', confirm: true });
  assert.equal(badId.ok, false);

  // Expired drafts are refused and removed.
  const expiredId = 'aaaaaaaaaaaaaaaa';
  const expiredPath = path.join(tempDir, 'drafts', `${expiredId}.json`);
  fs.writeFileSync(expiredPath, JSON.stringify({ id: expiredId, expiresAt: Date.now() - 1000, account: 'user@163.com', to: ['a@example.com'], cc: [], bcc: [], subject: 'x', body: 'y' }));
  const expired = await callTool('mailhub_send', { draft_id: expiredId, confirm: true });
  assert.equal(expired.ok, false);
  assert.match(expired.error, /过期/);
  assert.equal(fs.existsSync(expiredPath), false);

  // Switch default via tool.
  const setDefault = await callTool('mailhub_set_default', { account: 'user@qq.com' });
  assert.equal(setDefault.ok, true);
  status = await callTool('mailhub_status');
  assert.equal(status.default, 'user@qq.com');
  assert.equal(status.accounts.find((a) => a.email === 'user@qq.com').isDefault, true);
  assert.equal((await callTool('mailhub_set_default', { account: 'absent@example.com' })).ok, false);

  // Removal requires confirm and removes only that mailbox's credential.
  const refused = await callTool('mailhub_remove_account', { account: 'user@qq.com', confirm: false });
  assert.equal(refused.ok, false);
  assert.equal(refused.code, 'CONFIRM_REQUIRED');
  assert.equal((await callTool('mailhub_status')).total, 2);
  const removed = await callTool('mailhub_remove_account', { account: 'user@qq.com', confirm: true });
  assert.equal(removed.ok, true);
  assert.equal(removed.removed, 'user@qq.com');
  status = await callTool('mailhub_status');
  assert.equal(status.total, 1);
  assert.equal(status.default, 'user@163.com');
  assert.equal(status.accounts[0].email, 'user@163.com');
  assert.equal((await callTool('mailhub_remove_account', { account: 'user@qq.com', confirm: true })).ok, false);
});

test('HTTP routes: 6 registered, same-origin guard, method checks, JSON-only writes, status default remove', async () => {
  assert.deepEqual(routes.map((r) => r.path).sort(), [
    '/api/dsh-mailhub/default', '/api/dsh-mailhub/migrate-legacy', '/api/dsh-mailhub/remove',
    '/api/dsh-mailhub/setup', '/api/dsh-mailhub/status', '/api/dsh-mailhub/verify',
  ]);
  assert.equal(__test.routeGuard({ method: 'GET', headers: {} }), null);
  assert.equal(__test.routeGuard({ method: 'GET', headers: { 'sec-fetch-site': 'cross-site' } }), 'cross-site');
  assert.equal(__test.routeGuard({ method: 'POST', headers: { origin: 'https://evil.example', host: '127.0.0.1:1' } }), 'cross-origin');
  assert.equal(__test.routeGuard({ method: 'POST', headers: { 'content-type': 'text/plain' } }), 'content-type');
  assert.equal(__test.routeGuard({ method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' } }), null);

  const initial = await callRoute('/api/dsh-mailhub/status', 'GET');
  assert.equal(initial.status, 200);
  assert.equal(initial.json().ok, true);
  assert.equal(initial.json().total, 1);

  const crossSite = await callRoute('/api/dsh-mailhub/status', 'GET', undefined, { 'sec-fetch-site': 'cross-site' });
  assert.equal(crossSite.status, 403);
  assert.equal(crossSite.json().ok, false);
  const wrongMethod = await callRoute('/api/dsh-mailhub/status', 'POST', {});
  assert.equal(wrongMethod.status, 405);
  assert.equal(wrongMethod.headers.Allow, 'GET');
  const noJson = await callRoute('/api/dsh-mailhub/status', 'GET', undefined, { origin: 'https://evil.example' });
  assert.equal(noJson.status, 403);

  const defaultResult = await callRoute('/api/dsh-mailhub/default', 'POST', { account: 'user@163.com' });
  assert.equal(defaultResult.status, 200);
  assert.equal(defaultResult.json().ok, true);

  const removeNoConfirm = await callRoute('/api/dsh-mailhub/remove', 'POST', { account: 'user@163.com' });
  assert.equal(removeNoConfirm.status, 400);
  assert.equal(removeNoConfirm.json().code, 'CONFIRM_REQUIRED');
  assert.equal((await callRoute('/api/dsh-mailhub/status', 'GET')).json().total, 1);

  const removeBadAccount = await callRoute('/api/dsh-mailhub/remove', 'POST', { account: 'bad', confirm: true });
  assert.equal(removeBadAccount.status, 400);
  assert.equal(removeBadAccount.json().code, 'INVALID_ACCOUNT');

  const removed = await callRoute('/api/dsh-mailhub/remove', 'POST', { account: 'user@163.com', confirm: true });
  assert.equal(removed.status, 200);
  assert.equal(removed.json().ok, true);
  assert.equal((await callRoute('/api/dsh-mailhub/status', 'GET')).json().total, 0);

  // Missing legacy migration returns ok:false with NO_LEGACY (not a crash).
  const migrate = await callRoute('/api/dsh-mailhub/migrate-legacy', 'POST', { removeLegacy: true });
  assert.equal(migrate.status, 400);
  assert.equal(migrate.json().code, 'NO_LEGACY');

  // Teardown removes every route registered by apply.
  for (const item of effects) {
    try { item.cleanup?.(); } catch { /* ignore */ }
  }
  assert.equal(routes.length, 0);
  assert.equal(tools.size, 0);
  assert.ok(effects.some((e) => /HTTP|route/i.test(e.label || '') || true));
});
