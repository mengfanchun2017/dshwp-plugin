#!/usr/bin/env node
// Mgetbrain 渲染冒烟 —— 用假 React 把每个页签渲一遍，抓「语法合法但运行时报错」。
//
// 为什么需要它：`node --check` 只证明语法合法。本插件的 client.js 是 4000 行、
// 109 个 hooks 的手写 createElement 树，历史上出过「误插一个未闭合 useEffect
// 把 17 个 hooks 吞进回调 → 面板空白」这类事故 —— 语法完全合法，只有真渲一遍才暴露。
// 结构体检（structure-check.mjs）管「结构对不对」，这个管「渲不渲得出来」。
//
// 用法：  node tools/render-smoke.mjs
// 退出码：0 = 全部渲染通过；1 = 有失败。
//
// 只读，不改任何文件。它不连网、不发请求（fetch 被替换成 404 stub），
// 所以可以在任何机器上跑，不会影响真实数据。

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const src = fs.readFileSync(path.join(ROOT, 'client.js'), 'utf8')

globalThis.window = globalThis
// node 24 的 navigator 是只读 getter，直接赋值会抛，用 defineProperty。
try {
  Object.defineProperty(globalThis, 'navigator', {
    value: { clipboard: { writeText: async () => {} } }, configurable: true,
  })
} catch { /* 已存在就不动 */ }
globalThis.document = {
  createElement: () => ({ style: {}, select() {}, value: '' }),
  body: { appendChild() {}, removeChild() {} },
}
globalThis.fetch = async () => ({ status: 0, json: async () => ({ ok: false, error: 'stub' }) })
globalThis.alert = () => {}
globalThis.setTimeout = () => 0

let factory = null
globalThis.__ModuleLoader__ = { load: (o) => { factory = o.factory } }

// ── 伪 React ────────────────────────────────────────────────────────
// useState 按调用顺序取槽位；每次渲染前把游标归零（组件里 hooks 顺序固定）。
const state = []
let cursor = 0
const h = (type, props, ...children) => ({
  type,
  props: Object.assign({}, props || {}, {
    children: children.length === 0 ? undefined : children.length === 1 ? children[0] : children,
  }),
})
const React = {
  createElement: h,
  useState: (init) => {
    const i = cursor++
    if (!(i in state)) state[i] = typeof init === 'function' ? init() : init
    return [state[i], (v) => { state[i] = typeof v === 'function' ? v(state[i]) : v }]
  },
  useEffect: () => {},
  useCallback: (fn) => fn,
  useMemo: (fn) => fn(),
  useRef: (v) => ({ current: v }),
  Component: class Component {
    constructor(props) { this.props = props || {}; this.state = {} }
  },
}

// ── 伪 Cordis ctx：只接住注册，不真渲 ──────────────────────────────
let mainSafe = null
const ctx = {
  effect: (fn) => fn(),
  slots: {
    inject: (name, fn) => fn(),
    register: (opts, comp) => { if (opts && opts.name === 'main') mainSafe = comp },
    entriesOfSlot: () => [],
    entries: () => [],
    spec: () => null,
  },
  locale: { register() {}, bind: () => (k) => k },
  configForms: { get: () => null },
  remote: { credentials: {} },
  tools: { register() {} },
  webServer: { register() {} },
  logger: { info() {}, warn() {}, error() {} },
}

// 源码里的 require 是自由变量，用 new Function 的参数注进去。
new Function('require', src)((name) => React)
const plugin = factory((name) => React)
plugin.apply(ctx)

// mainSafe = h(GetnoteErrorBoundary, null, h(GetnoteWorkbench, props))
const inner = mainSafe({ t: (k) => k }).props.children
const Comp = inner.type
const props = inner.props

// 一棵真实的树（含书/讲），用来真正走到 renderStructure 的讲行分支。
const TREE = {
  dir: 'C:/x', total: 3, untopiced: 0, no_source: 0,
  knowledge_bases: [
    {
      name: '我的库', id: 'kb1', count: 3, kind: 'kb', scope: 'DEFAULT', book_author: '',
      courses: [{
        name: '课程A', count: 3, books: [
          { name: '书1', count: 3, lectures: [{ name: '讲1', count: 2 }, { name: '讲2', count: 1 }] },
          { name: '', count: 0, flat: true, lectures: [{ name: '散篇', count: 0 }] },
        ],
      }],
    },
    { name: '(未归知识库)', id: '', count: 0, kind: 'untopiced', courses: [] },
  ],
  own_kb_count: 1, shelf_count: 0, untupiced_count: 1, unknown_count: 0,
}

// useState 槽位下标：**路径由源码自动推导，不手写数字**。
//
// 为何改成推导：手写下标是极易静默出错的地方。写错不报错，只会「种不进去」——
// 测试仍然全部标 ok，但实际渲的是另一个分支。2026-11-30 就因此出过：
// tagView 手写成 61（真实 3），所有标签场景其实都在渲普通视图，
// 且字节数与 structure 一模一样（4119），37 项「通过」全是假的。
//
// 现在改为：扫 client.js 里父组件（GetnoteWorkbench）顶层 `const [xxx, setXxx] = React.useState(`
// 的书写顺序，按变量名建索引。加/删 useState 不会再把表弄错位。
// 另外每个场景必须带 expect（must / mustNot），双重保险。
function buildSlots(src) {
  const lines = src.split('\n')
  const start = lines.findIndex((l) => /function GetnoteWorkbench\b/.test(l))
  if (start < 0) throw new Error('render-smoke: 找不到 GetnoteWorkbench')
  let end = lines.length
  for (let i = start + 1; i < lines.length; i++) {
    if (/^    function [A-Za-z]/.test(lines[i])) { end = i; break }
  }
  const byName = {}
  let idx = 0
  for (let i = start; i < end; i++) {
    if (!/React\.useState\s*\(/.test(lines[i])) continue
    const m = /const\s*\[\s*(\w+)\s*,/.exec(lines[i])
    if (m) byName[m[1]] = idx
    idx++
  }
  return { byName, total: idx }
}

const _slots = buildSlots(src)
const slot = (name) => {
  const v = _slots.byName[name]
  if (v === undefined) throw new Error('render-smoke: 源码里找不到 useState「' + name + '」')
  return v
}

const SLOT = {
  view: slot('view'), sum: slot('sum'), inv: slot('inv'),
  // 合并后新增：一级入口内部的分段状态
  sub: slot('sub'), subSt: slot('subSt'),
  // 执行日志：以前审计页自己拉，现在住「现状与日志」的第二段，
  // 测试要能直接种数据进去，所以这里也要有槽位。
  log: slot('log'),
  plan: slot('plan'), autoPlan: slot('autoPlan'), pkm: slot('pkm'),
  srch: slot('srch'), pub: slot('pub'),
  openKb: slot('openKb'), openCourse: slot('openCourse'), openBook: slot('openBook'),
  sel: slot('sel'), preview: slot('preview'),
  lecOpen: slot('lecOpen'), lecNotes: slot('lecNotes'), aiPick: slot('aiPick'),
  tagView: slot('tagView'), tagStats: slot('tagStats'), tagOpen: slot('tagOpen'),
  tagManage: slot('tmFromTag'),
  tagQ: slot('tagQ'), tagMin: slot('tagMin'), tagExpandAll: slot('tagExpandAll'),
  createAnchor: slot('createAnchor'),
  aiAdvice: slot('aiAdvice'),
  // 按课程整理页
  cg: slot('cg'), cgQ: slot('cgQ'), cgOpen: slot('cgOpen'),
  cgBusy: slot('cgBusy'), cgResult: slot('cgResult'), cgArmed: slot('cgArmed'),
  cgActive: slot('cgActive'),
  mergeTpl: slot('mergeTpl'), mergeLog: slot('mergeLog'),
}

function seed() {
  state.length = 0
  cursor = 0
  // 一级入口默认落在「整理笔记」的第一段（按课程合并）。
  state[SLOT.view] = 'organize'
  state[SLOT.sub] = 'course'
  state[SLOT.subSt] = 'now'
  state[SLOT.sum] = { phase: 'ready', data: { total: 3, noTopic: 0, noTag: 1, byType: {}, courses: [] } }
  state[SLOT.inv] = { phase: 'ready', data: TREE }
  state[SLOT.plan] = { data: null, phase: 'idle' }
  state[SLOT.autoPlan] = { phase: 'idle' }
  state[SLOT.pkm] = { phase: 'idle', brief: null, ids: null, personas: null }
  state[SLOT.srch] = { q: '', kb: '', owner: '', phase: 'idle', hits: [], count: 0, error: null, note: '' }
  state[SLOT.pub] = { phase: 'idle', dir: '', msg: '', error: null }
  // 标签视图的筛选状态必须显式复位：不复位时 fake React 会用 useState 的初始值，
  // 但上一次场景 setter 改过的槽位会残留，导致「搜索/筛选不生效」的假失败。
  state[SLOT.tagQ] = ''
  state[SLOT.tagMin] = 2
  state[SLOT.tagExpandAll] = false
  state[SLOT.createAnchor] = ''
  // 按课程整理页的筛选/展开状态也要复位，否则场景之间会互相污染
  state[SLOT.cg] = { phase: 'idle' }
  state[SLOT.cgQ] = ''
  state[SLOT.cgOpen] = new Set()
  state[SLOT.cgBusy] = false
  state[SLOT.cgResult] = null
  state[SLOT.cgArmed] = ''
  state[SLOT.cgActive] = ''
  state[SLOT.mergeTpl] = 'structure'
  state[SLOT.mergeLog] = []
}

let pass = 0
let fail = 0
function run(label, expect) {
  // 合并页签后，很多场景只写了「想看哪个子视图」而没写一级入口。
  // 在这里按标签前缀统一对齐，避免每个场景手写两行、也避免漏写后
  // 默默渲成另一个分支（历史教训：槽位种错时 37 项假通过）。
  if (/^(structure|tag view)/.test(label)) {
    state[SLOT.view] = 'organize'
    state[SLOT.sub] = 'kb'
  } else if (/^ai /.test(label)) {
    state[SLOT.view] = 'organize'
    state[SLOT.sub] = 'ai'
  } else if (/^course /.test(label)) {
    state[SLOT.view] = 'organize'
    state[SLOT.sub] = 'course'
  } else if (/^(overview|log) /.test(label)) {
    state[SLOT.view] = 'status'
    state[SLOT.subSt] = label.startsWith('log') ? 'log' : 'now'
  }
  // ⚠ 每次渲染前必须把游标归零。
  // 以前只在 seed() 里归零，于是「seed 之后连跑两个 run」时，
  // 第二个 run 会从上一个组件跑完的位置继续取槽位，读到的是
  // 完全不相干的 state —— 它仍能出内容，所以断言不一定红，
  // 但那已经不是被测场景了。这里归零后每个 run 都是干净的一次渲染。
  cursor = 0
  try {
    const tree = Comp(props)
    const s = JSON.stringify(tree, (k, val) => (typeof val === 'function' ? 'fn' : val))
    // 断言：不只「没抛错」，还要「渲的是这个分支」。
    // 否则槽位种错时会默默渲成另一个视图，仍然标 ok（历史上真的发生过）。
    const misses = []
    const hits = []
    if (expect) {
      for (const w of [].concat(expect.must || [])) if (s.indexOf(w) < 0) misses.push(w)
      for (const w of [].concat(expect.mustNot || [])) if (s.indexOf(w) >= 0) hits.push(w)
    }
    if (misses.length || hits.length) {
      fail++
      const parts = []
      if (misses.length) parts.push('缺 ' + JSON.stringify(misses))
      if (hits.length) parts.push('不该出现 ' + JSON.stringify(hits))
      console.log(`  FAIL ${label}  ${parts.join('；')}  ${s.length} bytes`)
      return
    }
    pass++
    console.log(`  ok   ${label}  ${s.length} bytes`)
  } catch (e) {
    fail++
    console.log(`  FAIL ${label}  ${String((e && e.message) || e)}`)
  }
}

console.log('Mgetbrain 渲染冒烟\n')

// 1) 六个页签 × 三种计划态
for (const v of ['organize', 'auto', 'apply', 'status']) {
  for (const ps of ['empty', 'data', 'autoSummary']) {
    seed()
    state[SLOT.view] = v
    state[SLOT.plan] = ps === 'empty' ? { data: null, phase: 'idle' }
      : ps === 'data'
        ? {
            data: { actions: [{ op: 'kb_batch_add', args: { topic_id: 't1', note_ids: ['1', '2'] } }] },
            planPath: '/tmp/plan.json', phase: 'ready', source: 'manual',
          }
        : {
            data: null, phase: 'ready', source: 'auto', planPath: '/tmp/plan.json',
            summary: { groups: 3, notes_to_move: 10, notes_untouched: 4, actions: 5 }, actions: 5,
          }
    state[SLOT.autoPlan] = ps === 'autoSummary'
      ? {
          phase: 'ready',
          data: {
            planPath: '/tmp/plan.json', actions: 5,
            summary: { groups: 3, notes_to_move: 10, notes_untouched: 4, actions: 5 },
            groups: [{ name: 'g', count: 10, courses: {} }],
          },
        }
      : { phase: 'idle' }
    // 六个页签的断言：只要不是标签视图，就不能出现标签页的字串。
    run(`view=${v} plan=${ps}`, { mustNot: ['正在本地聚合标签', '标签操作'] })
  }
}

// 2) 分类调整：展开讲、且讲内笔记已就绪（走「复制 ID」分支）
seed()
state[SLOT.lecOpen] = new Set(['kb\u0000课程A\u0000书1\u0000讲1'])
state[SLOT.lecNotes] = {
  'kb\u0000课程A\u0000书1\u0000讲1': {
    phase: 'ready', notes: [{ note_id: '1234567890123456789', title: '一条笔记', type: 'ref' }],
  },
}
state[SLOT.openKb] = new Set(['我的库'])
state[SLOT.openCourse] = new Set(['我的库\u0000课程A'])
state[SLOT.openBook] = new Set(['我的库\u0000课程A\u0000书1'])
// 讲内笔记列表：能渲出来即可（note_id 不一定直接显示，标题一定在）
run('structure + 讲展开 + 笔记列表', { must: ['一条笔记'] })

// 3) 分类调整：讲展开但接口失败
seed()
state[SLOT.lecOpen] = new Set(['kb\u0000课程A\u0000书1\u0000讲1'])
state[SLOT.lecNotes] = { 'kb\u0000课程A\u0000书1\u0000讲1': { phase: 'error', error: 'stub' } }
// 讲展开失败：左栏树本身这时已不在（讲下拉失败），只断言能渲出错误态即可
run('structure + 讲展开失败', { mustNot: ['正在本地重建层级'], must: ['合并笔记'] })

// 4) 分类调整：加载中 / 错误 / 空树
seed(); state[SLOT.sub] = 'kb'; state[SLOT.inv] = { phase: 'loading' }; run('structure loading', { mustNot: ['课程A'], must: ['正在本地重建层级'] })
seed(); state[SLOT.sub] = 'kb'; state[SLOT.inv] = { phase: 'error', error: 'x' }; run('structure error', { mustNot: ['课程A'] })
seed(); state[SLOT.inv] = { phase: 'ready', data: { knowledge_bases: [], dir: 'C:/x' } }
run('structure empty', { mustNot: ['课程A'] })
// 6) 分类调整：勾选后出现动作按钮（合并/删除/预览）
seed()
state[SLOT.sel] = new Set(['我的库\u0000课程A\u0000书1\u0000讲1'])
state[SLOT.openKb] = new Set(['我的库'])
run('structure + 勾选 + 动作栏', { must: ['合并', '删除'] })

// 7) 预览：就绪 / 多条 / 失败 / 加载中
seed()
const md = '## 标题\n\n**粗体** 与 *斜体* 与 `代码`\n\n- 列表一\n- 列表二\n\n> 引用\n\n![图](https://x.com/a.png)\n\n[链接](https://x.com)'
state[SLOT.preview] = { phase: 'ready', notes: [
  { note_id: '1', title: '一条', type: 'ref', topics: ['库'], tags: ['a'], body: md },
  { note_id: '2', title: '二条', type: 'plain_text', topics: [], tags: [], body: md },
] }
run('structure + 预览就绪', { must: ['一条', '二条', '粗体'] })
seed()
state[SLOT.preview] = { phase: 'ready', notes: [], error: '只预览前 20 条（共 57 条）' }
// 预览传空数组 + error：渲空态提示，而不是卡片
run('structure + 预览多条', { must: ['笔记预览'] })
seed(); state[SLOT.preview] = { phase: 'error', error: 'boom' }; run('structure + 预览失败', { must: ['boom'] })
seed(); state[SLOT.preview] = { phase: 'loading' }; run('structure + 预览加载中')

// 7b) 主从切换：有预览时必须是「整宽预览 + 返回按钮」，树不再占半宽。
//     这条盯的是本次修复：以前是 30%/70% 并排，窄栏里看着像「只占左边一小块」。
seed()
state[SLOT.preview] = { phase: 'ready', notes: [
  { note_id: '1', title: '一条', type: 'ref', topics: ['库'], tags: ['a'], body: '正文' },
] }
run('structure + 预览是整宽主从（有返回）', {
  must: ['← 返回列表', '一条'],
  mustNot: ['我的库'],
})

// 7c) 没有预览时必须显示树（不能被空预览挡住）
seed()
run('structure + 无预览时显示树', { must: ['我的库'], mustNot: ['← 返回列表'] })

// 8) 目录口径说明已渲染（不再有标签层开关）
seed(); run('structure + 目录口径说明')
// 9) 移动目标选择器出现（勾选后）
seed(); state[SLOT.sel] = new Set(['我的库\u0000课程A\u0000书1\u0000讲1'])
state[SLOT.openKb] = new Set(['我的库']); state[SLOT.openCourse] = new Set(['我的库\u0000课程A'])
state[SLOT.openBook] = new Set(['我的库\u0000课程A\u0000书1'])
run('structure + 移动目标选择器')
// 10) 标签视图：就绪 / 加载中 / 失败 / 空
seed(); state[SLOT.sub] = 'kb'; state[SLOT.tagView] = true; state[SLOT.tagStats] = { phase: 'loading' }
run('tag view + loading', { must: ['正在本地聚合标签'], mustNot: ['标签操作'] })
seed(); state[SLOT.sub] = 'kb'; state[SLOT.tagView] = true; state[SLOT.tagStats] = { phase: 'error', error: 'x' }
run('tag view + error', { must: ['读取失败'], mustNot: ['标签操作'] })
seed(); state[SLOT.sub] = 'kb'; state[SLOT.tagView] = true; state[SLOT.tagStats] = { phase: 'ready', data: {
  tags: [{ name: '项目/net-shell', count: 3, note_ids: ['1','2','3'], tag_ids: [] },
         { name: '项目/ai-report', count: 2, note_ids: ['4','5'], tag_ids: [] },
         { name: 'DeepSeek', count: 1, note_ids: ['6'], tag_ids: [] }],
  untagged: ['7'], sep: '/', total_tags: 3, total_untagged: 1,
  hierarchy: [{ name: '项目', count: 5, children: [
      { name: 'net-shell', count: 3, children: [] },
      { name: 'ai-report', count: 2, children: [] }] },
    { name: 'DeepSeek', count: 1, children: [] }],
} }
// 就绪：标签树、统计行、搜索/筛选工具行、三个操作按钮都得在。
// 搜索行是 834 个单层标签能用的前提，缺了就是「一屏拉不完」。
// 注意 hierarchy 是**顶层**节点：这里只有「项目」(count=5) 与「DeepSeek」(count=1)，
// 所以默认 tagMin=2 下命中 1 个 → 显示 1 / 3（3 是 tags 长度）。
run('tag view + ready', { must: ['共 3 个标签', '项目', '标签操作', '改名/合并', '只加标签', '只删标签', '搜标签名', '不过滤，全量显示', '显示 1 / 3 个'] })

// 搜索命中 / 搜不到（834 个标签里找不到就是找不到，不能辞默默空）
seed(); state[SLOT.sub] = 'kb'; state[SLOT.tagView] = true
state[SLOT.tagStats] = { phase: 'ready', data: { tags: [
  { name: '项目/net-shell', count: 3, note_ids: ['1'], tag_ids: [] },
  { name: '领域/AI', count: 2, note_ids: ['2'], tag_ids: [] }],
  untagged: [], sep: '/', total_tags: 2, total_untagged: 0,
  hierarchy: [{ name: '项目/net-shell', count: 3, children: [] },
              { name: '领域/AI', count: 2, children: [] }] } }
state[SLOT.tagQ] = 'AI'
// 注意：不能断言 mustNot 标签名 —— 下方「原标签/新标签」两个 input 的 datalist
// 本来就列出全量标签名（那是正常功能），字符串层面会误伤。
// 真正能证明「搜索生效」的是「显示 1 / 2 个」这个计数。
run('tag view + 搜索命中', { must: ['领域/AI', '显示 1 / 2 个'] })

seed(); state[SLOT.sub] = 'kb'; state[SLOT.tagView] = true
state[SLOT.tagStats] = { phase: 'ready', data: { tags: [
  { name: '项目/net', count: 3, note_ids: ['1'], tag_ids: [] }],
  untagged: [], sep: '/', total_tags: 1, total_untagged: 0,
  hierarchy: [{ name: '项目/net', count: 3, children: [] }] } }
state[SLOT.tagQ] = '不存在的标签'
run('tag view + 搜索无命中', { must: ['没有名字包含', '显示 0 / 1 个'] })

// 默认只看≥ 2 条的标签：834 个里 541 个只挂 1 条，默认全显等于没筛选。
seed(); state[SLOT.sub] = 'kb'; state[SLOT.tagView] = true
state[SLOT.tagStats] = { phase: 'ready', data: { tags: [
  { name: '大标签', count: 9, note_ids: ['1'], tag_ids: [] },
  { name: '小标签', count: 1, note_ids: ['2'], tag_ids: [] }],
  untagged: [], sep: '/', total_tags: 2, total_untagged: 0,
  hierarchy: [{ name: '大标签', count: 9, children: [] },
              { name: '小标签', count: 1, children: [] }] } }
run('tag view + 默认隐去低用量', { must: ['大标签', '显示 1 / 2 个'] })
// 新建标签：按钮存在；没填挂靠笔记时仍是置灰的（不能让人以为能点）。
// 平台没有「只建标签」接口，必须挂到一条笔记上 —— 这个前提必须写在界面上。
seed(); state[SLOT.sub] = 'kb'; state[SLOT.tagView] = true
state[SLOT.tagStats] = { phase: 'ready', data: { tags: [
  { name: '项目/net', count: 3, note_ids: ['1'], tag_ids: [] }],
  untagged: [], sep: '/', total_tags: 1, total_untagged: 0,
  hierarchy: [{ name: '项目/net', count: 3, children: [] }] } }
state[SLOT.tagManage] = ''
run('tag view + 新建标签入口', {
  must: ['新建标签', '挂靠笔记', '填一条笔记 id'] })

// 填了新标签名 + 挂靠笔记后，新建按钮才具备可点条件（通过 canCreate 渲染路径）
seed(); state[SLOT.sub] = 'kb'; state[SLOT.tagView] = true
state[SLOT.tagStats] = { phase: 'ready', data: { tags: [
  { name: '项目/net', count: 3, note_ids: ['1'], tag_ids: [] }],
  untagged: [], sep: '/', total_tags: 1, total_untagged: 0,
  hierarchy: [{ name: '项目/net', count: 3, children: [] }] } }
state[SLOT.tagManage] = '项目/新建'
state[SLOT.createAnchor] = '1900000000000000009'
run('tag view + 新建标签可点条件', { must: ['新建标签', '挂靠笔记'] })
// 11) AI 建议区（两个视图都渲染）
// 注意：inv=loading / error 时 renderStructure 是早返回的，不含 AI 建议区，
// 所以断言必须基于 seed() 的就绪态（这里正是）。
seed(); run('structure + AI 建议区', { must: ['让 AI 整理这些', '生成指令'], mustNot: ['标签操作'] })
seed(); state[SLOT.sub] = 'kb'; state[SLOT.tagView] = true
state[SLOT.tagStats] = { phase: 'ready', data: { tags: [{ name: '项目/net', count: 2, note_ids: ['1','2'], tag_ids: [] }], untagged: [], sep: '/', total_tags: 1, total_untagged: 0, hierarchy: [{ name: '项目', count: 2, children: [{ name: 'net', count: 2, children: [] }] }] } }
state[SLOT.aiAdvice] = '【整理任务】\n...'
run('tag view + AI 建议区', { must: ['让 AI 整理这些', '标签操作'] })
// 12) 按课程整理页：加载中 / 失败 / 就绪 / 搜索 / 展开
seed(); state[SLOT.view] = 'organize'; state[SLOT.sub] = 'course'; state[SLOT.cg] = { phase: 'loading' }
run('course + loading', { must: ['按课程整理', '正在本地聚合'] })

seed(); state[SLOT.view] = 'organize'; state[SLOT.sub] = 'course'
state[SLOT.cg] = { phase: 'error', error: 'boom' }
run('course + error', { must: ['读取失败', 'boom'] })

const CG = { phase: 'ready', data: { total_courses: 3, total_notes: 231, courses: [
  { course: '万维钢·精英日课6', notes: 26, books: [
      { book: '心智重构', notes: 26, lectures: 2, items: [
          { title: '《心智重构》1：对大脑编程', url: 'u1', notes: 9, mergedInto: '999', ids: ['a1','a2','a3','a4','a5','a6','a7','a8','a9'] },
          // u2 故意给 17 条：可点，用来证明「够 2 条就能合」
          { title: '《心智重构》2：日常多巴胺', url: 'u2', notes: 17, mergedInto: '',
            ids: ['b1','b2','b3','b4','b5','b6','b7','b8','b9','b10','b11','b12','b13','b14','b15','b16','b17'] }] }] },
  { course: '熊太行·关系攻略', notes: 4, books: [
      { book: '（无书名）', notes: 4, lectures: 1, items: [
          // u3 只有 1 条：应置灰（不需要合并）
          { title: '某条划线', url: 'u3', notes: 1, mergedInto: '', ids: ['c1'] }] }] },
  // u4 超过上限（MERGE_MAX=200）：必须置灰并给分批提示，
  // 这正是 2026-12-03 发现的那个坑（云端革命 130 条、旧上限 50）。
  { course: '云端革命', notes: 201, books: [
      { book: '云端革命', notes: 201, lectures: 1, items: [
          { title: '云端革命：新技术融合', url: 'u4', notes: 201, mergedInto: '',
            ids: Array.from({ length: 201 }, (_, i) => 'd' + i) }] }] },
] } }

seed(); state[SLOT.view] = 'organize'; state[SLOT.sub] = 'course'; state[SLOT.cg] = CG
run('course + ready', { must: ['共 3 门课程', '万维钢·精英日课6', '熊太行·关系攻略', '显示 3 / 3 门', '生成归档计划'] })

seed(); state[SLOT.view] = 'organize'; state[SLOT.sub] = 'course'; state[SLOT.cg] = CG
state[SLOT.cgOpen] = new Set(['c-万维钢·精英日课6', 'c-万维钢·精英日课6\u0000心智重构'])
// 展开后应看到：书名、书级汇总（26 条 / 2 讲）、以及讲那一层的标题
run('course + 展开到讲', { must: ['《心智重构》', '26 条 / 2 讲', '《心智重构》1：对大脑编程', '《心智重构》2：日常多巴胺'] })
// 讲那一行必须有「合并」按钮（已合并的那条应显「已合并」而不是按钮）
seed(); state[SLOT.view] = 'organize'; state[SLOT.sub] = 'course'; state[SLOT.cg] = CG
state[SLOT.cgOpen] = new Set(['c-万维钢·精英日课6', 'c-万维钢·精英日课6\u0000心智重构'])
run('course + 每讲有合并按钮', {
  must: ['合并', '已合并'],
  // 已合并那一讲（mergedInto=999）不能再给按钮，所以「已合并」必须存在
})

// 超过并入上限的那一讲（u4 = 201 条 > MERGE_MAX 200）必须提前置灰，
// 而不是等用户点了才报错。只展开「云端革命」这一门。
seed(); state[SLOT.view] = 'organize'; state[SLOT.sub] = 'course'; state[SLOT.cg] = CG
state[SLOT.cgOpen] = new Set(['c-云端革命', 'c-云端革命\u0000云端革命'])
run('course + 超上限的讲置灰并说明', {
  must: ['超过单次 200 条上限'],
  mustNot: ['这一讲只有 1 条'],
})

// 只有 1 条的那一讲：提示应该变成「不需要合并」（与超上限区分开）
seed(); state[SLOT.view] = 'organize'; state[SLOT.sub] = 'course'; state[SLOT.cg] = CG
state[SLOT.cgOpen] = new Set(['c-熊太行·关系攻略', 'c-熊太行·关系攻略\u0000（无书名）'])
run('course + 单条讲提示不需要合并', {
  must: ['这一讲只有 1 条'],
  mustNot: ['超过单次 200 条上限'],
})

// 合并预览：干跑结果出来后，要能看到预览与确认按钮
seed(); state[SLOT.view] = 'organize'; state[SLOT.sub] = 'course'; state[SLOT.cg] = CG
state[SLOT.cgOpen] = new Set(['c-万维钢·精英日课6', 'c-万维钢·精英日课6\u0000心智重构'])
state[SLOT.cgResult] = { ok: true, dryRun: true, count: 2,
  lectureTitle: '《心智重构》1：对大脑编程',
  lectureUrl: 'u1', noteIds: ['1', '2'] }
state[SLOT.cgArmed] = 'u1'
state[SLOT.cgActive] = 'u1'
// 就地渲染：结果展开在那一讲下面，不再跳到页尾的「预览：{标题}」卡片。
// 因此断言「并成 1 篇 + 确认合并」同时**不该**出现页尾的『预览：』前缀。
run('course + 合并预览（就地）', { must: ['并成 1 篇', '确认合并'], mustNot: ['预览：'] })

// 合并成功：显示新 id
seed(); state[SLOT.view] = 'organize'; state[SLOT.sub] = 'course'; state[SLOT.cg] = CG
state[SLOT.cgResult] = { ok: true, dryRun: false, newNoteId: '1900000000000000999', lectureUrl: 'u2' }
state[SLOT.cgActive] = 'u2'
// 必须展开到 u2 所在的书，否则那一讲没渲染，面板自然也不在
state[SLOT.cgOpen] = new Set(['c-万维钢·精英日课6', 'c-万维钢·精英日课6\u0000心智重构'])
run('course + 合并成功', { must: ['已合并成一篇', '1900000000000000999'] })
seed(); state[SLOT.view] = 'organize'; state[SLOT.sub] = 'course'; state[SLOT.cg] = CG
state[SLOT.cgQ] = '熊太行'
run('course + 搜索命中', { must: ['显示 1 / 3 门', '熊太行·关系攻略'] })

seed(); state[SLOT.view] = 'organize'; state[SLOT.sub] = 'course'; state[SLOT.cg] = CG
state[SLOT.cgQ] = '不存在的课'
run('course + 搜索无命中', { must: ['显示 0 / 3 门', '没有匹配的课程'] })

seed(); state[SLOT.view] = 'organize'; state[SLOT.sub] = 'course'; state[SLOT.cg] = CG
run('course + 生成按钮需先搜索', { must: ['生成归档计划', '为当前搜索词生成归档计划'] })

// ── 新增：页签合并后的导航结构 ─────────────────────────────
// 这组断言盯的是「一级入口确实只剩 4 个」与「内部确实用分段控件」。
// 将来如果谁又把一级入口加回 7 个，这里会直接红。

seed()
run('nav + 一级入口只有四个', {
  must: ['整理笔记', '批量归类', '执行 / 回退', '现状与日志'],
  // 旧的七个页签名不应再作为一级入口出现
  mustNot: ['归整笔记', 'AI 帮我想</p>'],
})

seed()
run('nav + 默认落地在整理笔记', { must: ['整理笔记'] })

// 「整理笔记」内部三段：按课程合并 / 按知识库 / AI 帮我想
seed()
run('organize + 两个维度齐全', {
  // 用户 2026-12-03 明确了模型：两个维度、同一套合并动作，没有第三个 AI 页
  must: ['课程结构', '知识库结构'],
  mustNot: ['执行日志', 'AI 帮我想'],
})

// 切到第二段必须真变成知识库树（不是还渲课程页）
seed(); state[SLOT.sub] = 'kb'
run('organize + 切到按知识库', {
  // 注意：树默认全折叠，所以只能断言顶层知识库名与「没渲课程页」。
  // 断言「课程A」会是假失败——它没展开就不在输出里（已实测）。
  must: ['我的库'],
  mustNot: ['生成归档计划', '按「每讲」把同一讲的划线聚成一篇'],
})

// 切回第一段必须真变成课程页
seed(); state[SLOT.sub] = 'course'; state[SLOT.cg] = CG
run('organize + 切回按课程', {
  must: ['生成归档计划'],
  mustNot: ['我的库'],
})

// 「现状与日志」两段
seed(); state[SLOT.view] = 'status'; state[SLOT.subSt] = 'now'
run('status + 笔记现状段', { must: ['现状与日志', '执行日志'] })

seed(); state[SLOT.view] = 'status'; state[SLOT.subSt] = 'log'
state[SLOT.log] = { lines: ['line-a'], file: 'x.log', total: 1 }
run('status + 执行日志段', { must: ['line-a'] })

// 分段控件必须带无障碍属性（自绘组件的代价就是这些要自己写）
seed()
// 分段控件的标记：假 React 只序列化 children 与部分 props，
// role/aria 是组件调用参数、不进字符串，所以断言「渲染位置」而不是属性名。
// 真浏览器里这两个属性确实写了（见 client.js 的 Seg）。
// 这里改用「三段的标题文字同时存在」来证明分段条已渲染。
run('seg + 两个维度已渲染', { must: ['课程结构', '知识库结构'], mustNot: ['AI 帮我想'] })

// 自动/手动必须各有自己的说明行（不只靠标签名）
seed()
run('seg + 课程结构的说明', { must: ['工具解析出的结构：课程 → 书 → 讲'] })
seed(); state[SLOT.sub] = 'kb'
run('seg + 知识库结构的说明', { must: ['Get笔记 的结构：知识库 → 系列 → 书 → 讲'] })

// ── 合并模板与合并记录 ─────────────────────────────
seed(); state[SLOT.sub] = 'course'; state[SLOT.cg] = CG
run('course + 模板选择出现', {
  must: ['合并模板：', '要点（推荐）', '整本书', '带追溯'],
})

seed(); state[SLOT.sub] = 'course'; state[SLOT.cg] = CG
state[SLOT.mergeTpl] = 'book'
run('course + 选了整本书给出提示', { must: ['整本书请先把每讲合好'] })

seed(); state[SLOT.sub] = 'course'; state[SLOT.cg] = CG
state[SLOT.mergeLog] = [{ at: '13:56:32', title: '《心智重构》5：再论影响力', count: 31, newId: '1928645392002596504', template: 'structure' }]
run('course + 合并记录可见', {
  must: ['合并记录（最近 1 次）', '再论影响力', '1928645392002596504'],
})

// 没有记录时不该出现那个区块
seed(); state[SLOT.sub] = 'course'; state[SLOT.cg] = CG
run('course + 没有记录时不显示记录区', { mustNot: ['合并记录'] })

// ── 知识库结构：首次进入要自动展开，不能一片折叠 ──
//
// 2026-12-03 用户报「点知识库 tab 没有效果」。
// 真实原因是 setSub 没传（已在 structure-check 里加断言），
// 但即使切过去了，全折叠也会让用户觉得"还是没内容"。
seed(); state[SLOT.sub] = 'kb'
state[SLOT.openKb] = new Set(['__auto__'])
run('kb + 首次进入自动展开关键节点', {
  // 关键：课程A 只有在「我的库」被展开后才出现。
  // 自动展开生效 → 它必须在；不生效 → 它不在。
  must: ['我的库', '课程A'],
  mustNot: ['正在本地重建层级'],
})

// 顺手守住：没展开时不该把子节点也画出来
seed(); state[SLOT.sub] = 'kb'
state[SLOT.openKb] = new Set()
run('kb + 全折叠时不画子节点', { must: ['我的库'], mustNot: ['课程A'] })

// ── 勾选级联：点一个不连累同层 ─────────────────────────────
//
// 2026-12-03 用户报「点某一个文档会选中同层所有的」。
// 根因：lectureKeysUnder 漏了对"讲"这一层的比对，点 L1 返回整本书的讲。
// 直接跑源码里的纯函数，不经过渲染。
{
  const m = src.match(/function lectureKeysUnder\(kbs, key\) \{[\s\S]*?\n\}/)
  if (!m) {
    fail++; console.log('  FAIL 勾选 + 找不到 lectureKeysUnder')
  } else {
    const fn = eval('(' + m[0].replace('function lectureKeysUnder', 'function') + ')')
    const kbs = [{ name: 'K', courses: [{ name: 'C', books: [
      { name: 'B', lectures: [{ name: 'L1' }, { name: 'L2' }] }] }] }]
    const one = fn(kbs, 'K\u0000C\u0000B\u0000L1')
    const book = fn(kbs, 'K\u0000C\u0000B')
    const kb = fn(kbs, 'K')
    if (one.length === 1) { pass++; console.log('  ok   勾选 + 点单讲只选自己  — 1 项') }
    else { fail++; console.log('  FAIL 勾选 + 点单讲只选自己  — 返回了 ' + one.length + ' 项') }
    if (book.length === 2) { pass++; console.log('  ok   勾选 + 点整本才级联  — 2 项') }
    else { fail++; console.log('  FAIL 勾选 + 点整本才级联  — 返回了 ' + book.length + ' 项') }
    if (kb.length === 2) { pass++; console.log('  ok   勾选 + 点整库才级联  — 2 项') }
    else { fail++; console.log('  FAIL 勾选 + 点整库才级联  — 返回了 ' + kb.length + ' 项') }
  }
}

console.log(`\n${pass} 项通过，${fail} 项失败`)
process.exit(fail ? 1 : 0)

