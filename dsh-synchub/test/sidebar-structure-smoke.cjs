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

/* 只覆盖前 N 个 useState（Panel 的 hook 顺序固定：own, pre, map, ...），
   其余走各自初值 —— 这样不会因为 Panel 内部增删 state 而整体错位。 */
let overrides = [];
let cursor = 0;
const React = {
  createElement(type, props, ...children) { return { type, props: props || {}, children: children.flat(Infinity) }; },
  Fragment: Symbol('Fragment'),
  useState(init) {
    if (cursor < overrides.length) return [overrides[cursor++], () => {}];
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

function render(own, pre) {
  overrides = [own, pre]; cursor = 0;
  const texts = [];
  (function walk(node) {
    if (node === null || node === undefined || typeof node === 'boolean') return;
    if (typeof node === 'string' || typeof node === 'number') { texts.push(String(node)); return; }
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (typeof node !== 'object') return;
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

console.log('\nB. 有待推送但 pre 未回（欠账不得静默）');
const b = baseOwn();
b.channels.all.ahead = 3;
b.summary.ahead = 3;
const B = render(b, null);
ok('必须出现「需要你处理」', B.includes('需要你处理'), '否则首屏一片绿而其实有东西没推');
ok('说出「没推上去」', /没推上去|待推送/.test(B));

console.log('\nC. 有待推送 + pre 已回（交给检查明细，不重复）');
const C = render(b, { todo: 1, steps: [{ state: 'need', title: '先推送', detail: 'x' }], next: null });
ok('出现「检查明细」', C.includes('检查明细'));
ok('同一件事不重复列两遍', !/需要你处理[\s\S]{0,80}没推上去/.test(C));

console.log('\nD. 加载中（own=null）');
const D = render(null, null);
ok('不出现「需要你处理」', !D.includes('需要你处理'), '加载态不是问题');
ok('「状态还在读」作为中性说明出现', D.includes('状态还在读'));

console.log('\n' + (fail ? 'SIDEBAR_STRUCTURE_FAILED (' + fail + ')' : 'SIDEBAR_STRUCTURE_OK (' + pass + ' assertions)'));
if (fail) { console.log('\n失败项：'); fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
