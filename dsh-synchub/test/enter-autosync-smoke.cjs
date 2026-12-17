/* 进入即自动同步回归（0.26.0，ADR-053）——用源码级断言锁住行为契约。
 *
 * 为什么不打真实网络：autoPushTick 的 behind/unreachable 分支需要真 git remote，
 * 这里只验证「入口补同步不再等空闲、仍走同一套保护、前端清账后刷新慢检查」不被改回。
 *
 * 用法：node test\enter-autosync-smoke.cjs
 */
'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT = path.join(__dirname, '..');
const host = fs.readFileSync(path.join(ROOT, 'lib', 'index.js'), 'utf8');
const client = fs.readFileSync(path.join(ROOT, 'lib', 'client.js'), 'utf8');
let pass = 0;

function ok(name, cond) {
  assert.ok(cond, name);
  pass += 1;
  console.log('  ok   ' + name);
}

console.log('\nA. 宿主半：入口补同步');
ok('autoPushTick 接收入口 opts', /async function autoPushTick\(ctx, opts = \{\}\)/.test(host));
ok('启动/热重载后延迟 5s 补一次自动同步', /setTimeout\(\(\) => \{[\s\S]*?trigger: 'startup'[\s\S]*?\}, 5000\)/.test(host));
ok('入口补同步忽略空闲/冷却', /const r = await autoPushTick\(HOST_CTX, \{[\s\S]*?ignoreIdle: true, ignoreCooldown: true/.test(host));
ok('启动入口同样忽略空闲/冷却', /autoPushTick\(ctx, \{ ignoreIdle: true, ignoreCooldown: true, trigger: 'startup' \}\)/.test(host));
ok('入口仍受 autoPush 开关门控', /if \(!cfg\.autoPush\) return \{ ok: true, skipped: true, reason: 'auto-off' \}/.test(host));
ok('入口仍检查 behind-remote（不写分叉远端）', /skipped: true, reason: 'behind-remote'/.test(host));
ok('入口仍检查 remote-unreachable', /skipped: true, reason: 'remote-unreachable'/.test(host));
ok('无本机变动时不制造空提交', /if \(!staged\.written && !staged\.deleted\)/.test(host));
ok('无保护的旧 autoPushTickManually 已移除', !/async function autoPushTickManually/.test(host));
ok('POST /auto 走安全的 autoPushTick 且标记 enter', /trigger: body && body\.trigger === 'enter' \? 'enter' : 'manual'/.test(host));
ok('入口补同步失败原因回写 lastAutoResult', /reason: String\(e && e\.message \|\| e\), trigger/.test(host));
ok('入口定时器在 dispose 清理', /if \(runtime\.entryTimer\) clearTimeout\(runtime\.entryTimer\)/.test(host));

console.log('\nB. 浏览器半：进入自动触发 + 慢检查跟新');
ok('进入面板发现欠账立即 POST /auto', /post\(`\$\{API\}\/auto`, \{ trigger: 'enter' \}\)/.test(client));
ok('进入自动同步受 autoPush 开启门控', /S0\.auto\.enabled/.test(client));
ok('只在有未同步/未暂存欠账时触发', /const dirty = \(sum\.unsynced \|\| 0\) > 0 \|\| \(sum\.pending \|\| 0\) > 0;/.test(client));
ok('后台在忙时不重复触发', /if \(!dirty \|\| S0\.auto\.busy\) return;/.test(client));
ok('后台清账后重新拉取慢检查', /prevDirty > 0 && nowDirty === 0/.test(client));
ok('自动同步结果变化也触发重拉', /nowAutoAt && nowAutoAt !== prevAutoAt/.test(client));
ok('20s 轮询回写 PANEL_CACHE.own', /panelCacheStore\(\{ own: nextOwn \}\)/.test(client));
ok('refresh 代际守卫阻止旧慢响应覆盖新结果', /PANEL_CACHE\.refreshSeq/.test(client) && /seq !== PANEL_CACHE\.refreshSeq/.test(client));
ok('轮询保留 install 不把安装卡蒙掉', /Object\.assign\(\{\}, S, \{ install: prev\.install \}\)/.test(client));

console.log(`\nENTER_AUTOSYNC_OK (${pass} assertions)`);
