/* 侧边栏结构 smoke（ADR-049）—— 把真实 Panel 渲染出来，验证三段组织与告警级别。
 *
 * 为什么必须真渲染：这个 bug 的形态是「常态也一片黄字 / 欠账被静默」，
 * 只看源码正则看不出来。四种状态分别钉：
 *   A 一切正常 + pre 未回   → 不出现「需要你处理」
 *   B 有待推送 + pre 未回   → 必须出现（否则欠账静默，这是本次真抓到的回归）
 *   C 有待推送 + pre 已回   → 交给「检查明细」，不重复列
 *   D 加载中（own=null）    → 不出现「需要你处理」，只留中性说明
 *
 * 用法：node test/sidebar-structure-smoke.cjs
 */
'use strict';

const fs = require('fs');
const path = require('path');

const code = fs.readFileSync(path.join(__dirname, '..', 'lib', 'client.js'), 'utf8');

let pass = 0;
let fail = 0;
const fails = [];
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  ok   ' + name); }
  else { fail++; fails.push(name + (detail ? ' — ' + detail : '')); console.log('  FAIL ' + name + (detail ? ' — ' + detail : '')); }
}

/* 按**下标**稀疏覆盖 useState 的返回值，而不是“前 N 个”。
   原因：Panel 的 state 数量与顺序会变（0.24.0 又给 repos 加了用途），
   “前 N 个”一改就整体错位，测试会默默验到错误的变量上。
   这里只钉住自己关心的那几个下标，其余走各自初值。

   当前 Panel 前 / 中部下标记（与 client.js 对照维护）：
     0 own · 1 pre · 2 map · 7 checkedAt · 8 selfCheckData … 17 repos */
let overrides = {};
let idx = 0;
const React = {
  createElement(type, props, ...children) { return { type, props: props || {}, children: children.flat(Infinity) }; },
  Fragment: Symbol('Fragment'),
  useState(init) {
    const me = idx++;
    if (Object.prototype.hasOwnProperty.call(overrides, me)) return [overrides[me], () => {}];
    return [typeof init === 'function' ? init() : init, () => {}];
  },
  useEffect() {}, useLayoutEffect() {},
  useCallback(fn) { return fn; },
  useMemo(fn) { return fn(); },
  useRef(v) { return { current: v }; },
};

let exported = null;
global.window = { __ModuleLoader__: { load(def) { exported = def.factory(() => React); } } };
new Function('window', code)(global.window);

const slots = {};
exported.apply({ slots: { inject(n, fn) { fn(); }, register(meta, c) { slots[meta.name] = c; return () => {}; } } });
ok('main 槽位已注册', typeof slots.main === 'function');

function render(own, pre, repos) {
  /* 0=own 1=pre 2=map 17=repos。其余保持各自初值 ——
     宁可少控也不要错位（错位会把值注入到错误的 state 里，
     测试依然“全绿”，但验的根本不是它声称的东西）。 */
  overrides = { 0: own, 1: pre, 2: null, 16: repos || null };
  idx = 0;
  const texts = [];
  (function walk(node) {
    if (node === null || node === undefined || typeof node === 'boolean') return;
    if (typeof node === 'string' || typeof node === 'number') { texts.push(String(node)); return; }
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (typeof node !== 'object') return;
    /* 跳过 style 节点：CSS 里的中文注释也是字符串，会被当成“界面文案”收集进来，
       导致“界面上不该出现某话”这类断言假失败（0.24.0 实际踩到）。 */
    if (node.type === 'style') return;
    if (node.type === React.Fragment) { node.children.forEach(walk); return; }
    if (typeof node.type === 'function') { walk(node.type(node.props || {})); return; }
    (node.children || []).forEach(walk);
  })(slots.main());
  return texts.join(' ').replace(/\s+/g, ' ');
}

const baseOwn = () => ({
  ok: true, machine: 'RedmiPro', version: '0.23.0',
  channels: { all: { label: '同步仓库', remote: 'https://x/y.git', behind: 0, ahead: 0, unsynced: 0, lastCommitAt: 'x', ok: true } },
  summary: { pending: 0, unsynced: 0, behind: 0, ahead: 0, diverged: false, scanned: true, payloadMissing: [] },
  surfaces: [], stamp: null, switched: false,
  auto: { enabled: true, idlePushMinutes: 20, nextAt: null, lastResult: { at: 'x', ok: true } },
});

console.log('\nA. 一切正常（pre 未回）');
const A = render(baseOwn(), null);
ok('不出现「需要你处理」段', !A.includes('需要你处理'), '常态不该有黄字段');
ok('有「日常同步」段', A.includes('日常同步'));
ok('有「详情与维护」折叠段', A.includes('详情与维护'));
ok('首屏四个数字齐全', ['待同步', '落后', '待推送', '自动同步'].every(k => A.includes(k)));

console.log('\nB. 自动同步已开启且有在途推送（不应报成要人处理）');
const b = baseOwn();
b.channels.all.ahead = 3;
b.summary.ahead = 3;
const B = render(b, null);
ok('不出现「需要你处理」', !B.includes('需要你处理'), '自动同步会接手，不应让用户手动处理');
ok('说出「没推上去」', /没推上去|待推送/.test(B));
ok('说明自动同步会处理', B.includes('自动同步已开启，会自动处理'));

console.log('\nC. 有待推送 + pre 已回（交给检查明细，不重复）');
const C = render(b, { todo: 1, steps: [{ state: 'need', title: '先推送', detail: 'x' }], next: null });
ok('出现「检查明细」', C.includes('检查明细'));
ok('同一件事不重复列两遍', !/需要你处理[\s\S]{0,80}没推上去/.test(C));

console.log('\nD. 加载中（own=null）');
const D = render(null, null);
ok('不出现「需要你处理」', !D.includes('需要你处理'), '加载态不是问题');
ok('「状态还在读」作为中性说明出现', D.includes('状态还在读'));

/* ── 0.24.0：用户实测的三个问题各钉一组 ──────────────────────────── */
console.log('\nE. 通道已同步、但代码仓库有 1 个提交已领先（曾经自相矛盾的状态）');
const eOwn = baseOwn();
const eRepos = {
  ok: true,
  auto: { enabled: true, minutes: 60 },
  repos: [
    { id: 'dshwp-plugin', enabled: true, branch: 'master', unsynced: 0, ahead: 0, behind: 0, lastCommit: 'ea54eb6' },
    { id: 'dshwp-base', enabled: true, branch: 'main', unsynced: 0, ahead: 1, behind: 0, lastCommit: '2eedc42' },
  ],
};
const E = render(eOwn, null, eRepos);
ok('不再说「全部已同步」', !E.includes('全部已同步'), '仓库尚有 1 个提交未推，不能说已同步');
ok('结论点名是代码仓库', E.includes('代码仓库'), '必须说清是哪一边欠账，否则用户不知道该点哪个按钮');
ok('四个数把仓库的领先算进去', /待推送/.test(E) && /1/.test(E));
ok('拆账行说明数字含仓库', E.includes('四个数已含代码仓库'));

console.log('\nF. 仓库都干净时不得残畕拆账行（常态不堆噪声）');
const fRepos = { ok: true, auto: { enabled: true, minutes: 60 }, repos: [{ id: 'a', enabled: true, unsynced: 0, ahead: 0, behind: 0 }] };
const F = render(eOwn, null, fRepos);
ok('干净时说「全部已同步」', F.includes('全部已同步'));
ok('不出现拆账行', !F.includes('四个数已含代码仓库'));

console.log('\nG. 分组标题不再带无信息量的 hint 文案');
ok('不再出现「排查 / 换机 / 开发环境」', !A.includes('排查 / 换机 / 开发环境'), '占宽占高且什么都不说明');
ok('三个段标题都在', ['日常同步', '详情与维护'].every(k => A.includes(k)));
console.log('\n' + (fail ? 'SIDEBAR_STRUCTURE_FAILED (' + fail + ')' : 'SIDEBAR_STRUCTURE_OK (' + pass + ' assertions)'));
if (fail) { console.log('\n失败项：'); fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
