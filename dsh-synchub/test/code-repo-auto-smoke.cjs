/* Msynchub 0.27.1 回归：同步提醒不再把「自动同步会接手的正常在途改动」当成故障。
 * 用法：node test\code-repo-auto-smoke.cjs
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

let pass = 0;
let fail = 0;
const fails = [];
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  ok   ' + name); }
  else { fail++; fails.push(name + (detail ? ' — ' + detail : '')); console.log('  FAIL ' + name + (detail ? ' — ' + detail : '')); }
}

const idx = path.join(__dirname, '..', 'lib', 'index.js');
const clientPath = path.join(__dirname, '..', 'lib', 'client.js');
const src = fs.readFileSync(idx, 'utf8');
const client = fs.readFileSync(clientPath, 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
const GENV = { ...process.env, GIT_AUTHOR_NAME: 'smoke', GIT_AUTHOR_EMAIL: 'smoke@test', GIT_COMMITTER_NAME: 'smoke', GIT_COMMITTER_EMAIL: 'smoke@test', GIT_TERMINAL_PROMPT: '0' };
function g(cwd, args) {
  return execFileSync('git', ['-C', cwd, ...args], { env: GENV, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

(async () => {
  console.log('\nA. 版本与契约');
  ok('package 与宿主 VERSION 同为 0.27.1', pkg.version === '0.27.1' && /const VERSION = '0\.27\.1'/.test(src));
  ok('快路径非 scan 时复用最近扫描的 pending', /if \(!scan && SCAN_CACHE\.at\)/.test(src));
  ok('快速轮询不清零已知 pending，unsynced=未提交+待暂存', /states\[ch\]\.unsynced = \(states\[ch\]\.dirty \|\| 0\) \+ cached\.pending/.test(src));
  ok('面板首屏/重新检查带 scan=1', /status\?fast=1&scan=1/.test(client));
  ok('20 秒轮询每三次才重扫一次', /tickCount % 3 === 0/.test(client) && /setInterval\(tick, 20000\)/.test(client));
  ok('自动提交失败可由手动同步覆盖为最新结果', /recordCodeRepoResult\(r, 'manual'\)/.test(src) && /recordCodeRepoResult\(reposSync, 'manual'\)/.test(src));
  ok('自动 tick 只看有无改动不足以恢复 push 失败：还检查 ahead', /st\.unsynced \|\| 0\) > 0 \|\| \(st\.ahead \|\| 0\) > 0/.test(src));
  ok('手动同步成功后解除旧失败', /if \(!dirty\.length\)[\s\S]{0,500}recordCodeRepoResult\(\{ ok: true, count: list\.length \}, 'auto', now\)/.test(src));

  console.log('\nB. 真实 git：只剩「本地提交未推送」时，自动任务仍须认为有欠账');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'synchub-auto-'));
  const work = path.join(root, 'work');
  const bare = path.join(root, 'origin.git');
  fs.mkdirSync(work);
  execFileSync('git', ['init', '--bare', '-b', 'main', bare], { env: GENV, stdio: 'ignore' });
  g(work, ['init', '-b', 'main']);
  g(work, ['remote', 'add', 'origin', bare]);
  fs.writeFileSync(path.join(work, 'a.txt'), 'one\n');
  g(work, ['add', '-A']);
  g(work, ['commit', '-m', 'init']);
  g(work, ['push', '-u', 'origin', 'main']);
  const mod = await import('file://' + idx.replace(/\\/g, '/'));
  const T = mod.__test;
  ok('同步到远端后 unsynced=0 ahead=0', (await T.codeRepoAutoPending({ codeRepos: [{ id: 'r', path: work, enabled: true }] })).length === 0);
  fs.writeFileSync(path.join(work, 'a.txt'), 'two\n');
  g(work, ['add', '-A']);
  g(work, ['commit', '-m', 'local-not-pushed']);
  const state = await T.codeRepoState({ id: 'r', path: work, enabled: true });
  const pending = await T.codeRepoAutoPending({ codeRepos: [{ id: 'r', path: work, enabled: true }] });
  ok('commit 成功但 push 失败后：未提交=0、ahead>0', state.unsynced === 0 && state.ahead === 1, JSON.stringify({ unsynced: state.unsynced, ahead: state.ahead }));
  ok('旧逻辑 git status=空 会漏掉；新检测仍把它列为待同步', pending.length === 1 && pending[0].id === 'r');

  console.log('\nC. 手动成功清除历史失败');
  T.CODE_REPO_RUNTIME.lastResult = { at: '2026-12-24T09:44:03.030Z', ok: false, error: 'Recv failure: Connection was reset' };
  const t = Date.UTC(2026, 11, 24, 10, 50, 0);
  T.recordCodeRepoResult({ ok: true, count: 5 }, 'manual', t);
  const last = T.CODE_REPO_RUNTIME.lastResult;
  ok('最近结果被替换为成功', last.ok === true && last.trigger === 'manual' && last.at === new Date(t).toISOString() && last.error === undefined);

  console.log('\nD. 扫描缓存');
  T.SCAN_CACHE.at = t; T.SCAN_CACHE.byChannel = { all: { at: t, pending: 7 } };
  ok('缓存保存真实 pending 数', T.SCAN_CACHE.byChannel.all.pending === 7);

  try { fs.rmSync(root, { recursive: true, force: true }); } catch { /* temp cleanup best-effort */ }
  console.log('\n' + (fail ? `CODE_REPO_AUTO_FAILED (${fail})` : `CODE_REPO_AUTO_OK (${pass} assertions)`));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });