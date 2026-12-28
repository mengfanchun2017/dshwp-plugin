/* 提醒级别 smoke（ADR-048）—— 把真实 client.js 里的 deriveAlerts 取出来跑。
 *
 * 为什么必须真跑：这个 bug 的形态是「一次失败永久黄点」，
 * 只测「成功态」永远发现不了。三个场景必须分开钉：
 *   1) 历史跳过 + 当前干净   → 不点亮任何灯（info）
 *   2) 历史跳过 + 仍有未推送 → 欠账由 ahead 报（RED），auto 那条不重复点名
 *   3) 真失败（push 报错）   → 保留 AMBER
 *
 * 用法：node test/alert-level-smoke.cjs
 */
'use strict';

const fs = require('fs');
const path = require('path');

const clientPath = path.join(__dirname, '..', 'lib', 'client.js');
const intrinsicPath = path.join(__dirname, '..', 'lib', 'index.js');
const code = fs.readFileSync(clientPath, 'utf8');
const hostSrc = fs.readFileSync(intrinsicPath, 'utf8');

let pass = 0;
let fail = 0;
const fails = [];
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  ok   ' + name); }
  else { fail++; fails.push(name + (detail ? ' — ' + detail : '')); console.log('  FAIL ' + name + (detail ? ' — ' + detail : '')); }
}

/* 从真实源码里取出 deriveAlerts（连同它依赖的 fmt 由外部注入），
   保证测的是实现本身，而不是测试里复述的一份逻辑。 */
function extractFn(src, name) {
  const start = src.indexOf('function ' + name + '(');
  if (start < 0) return null;
  const brace = src.indexOf('{', start);
  let depth = 0;
  for (let i = brace; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') { depth--; if (depth === 0) return src.slice(start, i + 1); }
  }
  return null;
}

const body = extractFn(code, 'deriveAlerts');
ok('client.js 里能取出 deriveAlerts', Boolean(body));

const derive = new Function('fmt', body + '; return deriveAlerts;')(() => '12/08 09:21');

const base = {
  ok: true,
  channels: { all: { remote: 'https://x/y.git', behind: 0, ahead: 0, unsynced: 0, lastCommitAt: 'x' } },
  summary: {},
  surfaces: [],
  stamp: null,
  switched: false,
  auto: { enabled: true, idlePushMinutes: 20, lastResult: { at: '2026-12-08T01:21:00Z', ok: false, skipped: true, reason: 'remote-unreachable: all' } },
};

const dotOf = alerts => (alerts.some(a => a.level === 'red') ? 'red' : alerts.some(a => a.level === 'warn') ? 'amber' : 'none');

/* 1. 用户报的那个现场：失败过一次，但现在已经同步干净。 */
{
  const a = derive(base);
  ok('历史跳过 + 当前干净 → 不点亮任何灯', dotOf(a) === 'none', 'dot=' + dotOf(a));
  const auto = a.find(x => x.kind === 'auto');
  ok('该条降为 info（留说明，不当故障）', auto && auto.level === 'info', auto && auto.level);
  ok('文案说明「现在已同步正常」', auto && /已同步正常/.test(auto.text), auto && auto.text);
}

/* 2. 仍然欠着东西：黄点不该由「上次自动」点，但红点由真的欠账点亮。 */
{
  const own = JSON.parse(JSON.stringify(base));
  own.channels.all.ahead = 2;
  const a = derive(own);
  ok('仍欠账时红点由 ahead 报（不是 auto）', dotOf(a) === 'red' && a.some(x => x.kind === 'ahead'), JSON.stringify(a.map(x => x.kind + ':' + x.level)));
  const auto = a.find(x => x.kind === 'auto');
  ok('auto 那条仍是 info，不重复点名', auto && auto.level === 'info');
}

/* 3. 真失败仍然要黄。 */
{
  const own = JSON.parse(JSON.stringify(base));
  own.auto.lastResult = { at: '2026-12-08T01:21:00Z', ok: false, reason: 'push-failed: rejected' };
  const a = derive(own);
  ok('真失败（push 报错）仍保留 amber', dotOf(a) === 'amber', 'dot=' + dotOf(a));
  const auto = a.find(x => x.kind === 'auto');
  ok('真失败那条是 warn', auto && auto.level === 'warn');
}

/* 4. 宿主半必须把两类「保护性跳过」标出来，否则前端只能靠字符串猜。 */
{
  const n = (hostSrc.match(/skipped: true, reason:/g) || []).length;
  ok('宿主半给 behind-remote / remote-unreachable 都打了 skipped', n >= 2, '实际 ' + n + ' 处');
}

/* 5. 读不到数据 ≠ 没配：首帧不能先红后绿（ADR-026 同型）。 */
{
  /* 0.23.0：加载态不再点亮黄点 —— 那不是「需要你管」，只是一句说明。 */
  ok('own=null 时只说「还在读」，不点亮黄点', dotOf(derive(null)) === 'none');
  ok('该说明仍是 info 级', (derive(null).find(x => x.kind === 'state') || {}).level === 'info');
}

/* 6. 代码仓库欠账（0.24.0）：圆点必须与面板结论一致。
      现场：面板写着「dshwp-base · 1 领先」，圆点却是绿的 —— 两处自相矛盾。 */
{
  const reposAhead = { ok: true, repos: [{ id: 'dshwp-base', enabled: true, unsynced: 0, ahead: 1, behind: 0 }] };
  const a = derive(base, reposAhead);
  ok('仓库有 1 个提交未推送 → 点亮黄点', dotOf(a) === 'amber', 'dot=' + dotOf(a));
  ok('说清是「代码仓库」而非通道', a.some(x => x.kind === 'repoAhead' && /代码仓库/.test(x.text)));
}

/* 7. 仓库落后是红（会分叉），脏文件是黄。 */
{
  const behind = derive(base, { ok: true, repos: [{ id: 'r', enabled: true, ahead: 0, behind: 2, unsynced: 0 }] });
  ok('仓库落后 → 红点', dotOf(behind) === 'red');
  const dirty = derive(base, { ok: true, repos: [{ id: 'r', enabled: true, ahead: 0, behind: 0, unsynced: 3 }] });
  ok('仓库有未提交文件 → 黄点', dotOf(dirty) === 'amber');
}

/* 8. 不传 repos 时行为必须与 0.23.0 完全一致（旧调用点不受影响）。 */
{
  ok('derive(own) 不带 repos 仍全绿', dotOf(derive(base)) === 'none');
  ok('不带 repos 时不产生 repo* 条目', !derive(base).some(x => /^repo/.test(x.kind)));
}

/* 9. 0.27.1：活跃开发中的未提交/待推送只是自动同步在途，不应点亮黄/红点（用户看到的「满屏没同步」）。
      只有自动同步关闭或上一次确实失败、当前还欠着，才是要人处理。 */
{
  const healthy = JSON.parse(JSON.stringify(base));
  healthy.auto.lastResult = { at: '2026-12-24T10:30:00Z', ok: true, trigger: 'auto' };
  healthy.channels.all.unsynced = 3;
  healthy.channels.all.ahead = 1;
  const a = derive(healthy, { ok: true, auto: { enabled: true, minutes: 60, lastResult: { at: '2026-12-24T10:30:00Z', ok: true } }, repos: [{ id: 'r', enabled: true, unsynced: 2, ahead: 1, behind: 0 }] });
  ok('自动同步健康 + 活跃改动/待推送 → 不点亮黄/红点', dotOf(a) === 'none', JSON.stringify(a));
  ok('通道在途变动降为 info', (a.find(x => x.kind === 'dirty') || {}).level === 'info');
  ok('代码仓库在途改动降为 info', (a.find(x => x.kind === 'repoDirty') || {}).level === 'info');
  ok('待推送降为 info', (a.find(x => x.kind === 'ahead') || {}).level === 'info' && (a.find(x => x.kind === 'repoAhead') || {}).level === 'info');
  ok('提醒说明会自动处理', /自动.*处理|自动提交/.test((a.find(x => x.kind === 'repoDirty') || {}).text || ''));
}

/* 10. 工作区仓库自动同步关闭/失败时，仓库欠账仍必须是可操作警告；
       DSH 状态备份关闭（手动模式）时，通道欠账只作 info，不点亮侧栏黄/红点（0.29.0）。 */
{
  const off = JSON.parse(JSON.stringify(base));
  off.auto.enabled = false;
  off.channels.all.unsynced = 2;
  const a = derive(off, { ok: true, auto: { enabled: false, minutes: 0, lastResult: null }, repos: [{ id: 'r', enabled: true, unsynced: 2, ahead: 0, behind: 0 }] });
  ok('自动同步关闭 + 欠账 → 仍是 amber', dotOf(a) === 'amber', JSON.stringify(a));
  ok('手动备份模式：通道欠账只作 info', (a.find(x => x.kind === 'dirty') || {}).level === 'info');
  const onlyCh = derive(off);
  ok('手动备份模式 + 只有通道欠账 → 不点亮黄/红点', dotOf(onlyCh) === 'none', JSON.stringify(onlyCh));
  ok('关闭时的仓库欠账是 warn', (a.find(x => x.kind === 'repoDirty') || {}).level === 'warn');

  const bad = JSON.parse(JSON.stringify(base));
  bad.auto.lastResult = { at: '2026-12-24T10:30:00Z', ok: false, trigger: 'manual', reason: 'network' };
  bad.channels.all.unsynced = 2;
  const b = derive(bad, { ok: true, auto: { enabled: true, minutes: 60, lastResult: { at: '2026-12-24T10:30:00Z', ok: false, error: 'network' } }, repos: [{ id: 'r', enabled: true, unsynced: 2, ahead: 0, behind: 0 }] });
  ok('自动同步真失败 + 仍欠账 → 仍是 amber', dotOf(b) === 'amber', JSON.stringify(b));
  ok('失败时通道欠账是 warn', (b.find(x => x.kind === 'dirty') || {}).level === 'warn');
  ok('失败时仓库欠账是 warn', (b.find(x => x.kind === 'repoDirty') || {}).level === 'warn');
}


console.log('\n' + (fail ? 'ALERT_LEVEL_FAILED (' + fail + ')' : 'ALERT_LEVEL_OK (' + pass + ' assertions)'));
if (fail) { console.log('\n失败项：'); fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
