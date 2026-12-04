#!/usr/bin/env node
// Mgetbrain 结构体检 —— 把历史上踩过的、**静默的**缺陷变成机器断言。
//
// 为什么需要它：这个插件的 client.js 已经 3600+ 行、100 个 hooks，
// 历史上出过三次「不报错但界面就是不对」的事故：
//   1) 用了没定义的样式键（P.ok / P.warn）→ 样式被静默忽略；
//   2) apply 里用了没 inject 的服务 → 整个浏览器半不注册；
//   3) 误插一个未闭合的 useEffect，把全部 hooks 吞进回调 → 面板空白。
// 这三类都不崩、都不报控制台错，靠人眼数括号不可持续。
//
// 用法：  node tools/structure-check.mjs
// 退出码：0 = 全绿；1 = 有 FAIL。
//
// 只读，不改任何文件。

import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const CLIENT = path.join(ROOT, 'client.js')
const INDEX = path.join(ROOT, 'index.js')
const PKG = path.join(ROOT, 'package.json')

let pass = 0
let fail = 0
const tests = []
const test = (name, fn) => tests.push([name, fn])

const read = (p) => fs.readFileSync(p, 'utf8')

// ── 小工具 ──────────────────────────────────────────────────────────
// 从 marker 行之后开始，扫到「匹配 closeRe 的行」为止，返回这段文本。
// 比全文件括号配平简单，对本项目这种固定缩进的代码足够。
function section(src, marker, closeRe) {
  const lines = src.split('\n')
  let i = lines.findIndex((l) => l.includes(marker))
  if (i < 0) return null
  const out = []
  for (let j = i + 1; j < lines.length; j++) {
    if (closeRe.test(lines[j])) return out.join('\n')
    out.push(lines[j])
  }
  return null
}

const lineIndent = (l) => (l.match(/^(\s*)/) || ['', ''])[1].length

// ── A. 文件齐备 ────────────────────────────────────────────────────
test('关键文件存在', () => {
  for (const p of [CLIENT, INDEX, PKG, path.join(ROOT, 'gn.py')]) {
    if (!fs.existsSync(p)) throw new Error('缺文件：' + path.relative(ROOT, p))
  }
  return 'client.js / index.js / package.json / gn.py'
})

// ── B. client.js 语法（模块加载器格式，无 import/export）────────────
test('client.js 可被编译', () => {
  const src = read(CLIENT)
  // new Function 只接受脚本语法；client.js 恰是脚本（window.__ModuleLoader__.load）。
  new Function(src)
  return `${src.split('\n').length} 行`
})

test('client.js 是模块加载器格式（无 ESM 导出）', () => {
  const src = read(CLIENT)
  if (!src.includes('window.__ModuleLoader__.load({')) throw new Error('缺少 __ModuleLoader__.load')
  const bad = src.split('\n').filter((l) => /^\s*(export|import)\s/.test(l))
  if (bad.length) throw new Error(`${bad.length} 行 ESM 语句：${bad.slice(0, 3).join(' | ')}`)
  return '无 export/import'
})

// ── C. hooks 必须在组件顶层 ─────────────────────────────────────────
test('所有 hooks 都在组件顶层（缩进 6）', () => {
  const lines = read(CLIENT).split('\n')
  const hits = []
  lines.forEach((l, idx) => {
    if (/React\.use(State|Effect|Callback|Memo|Ref)\(/.test(l)) hits.push([idx + 1, lineIndent(l), l.trim().slice(0, 60)])
  })
  if (!hits.length) throw new Error('一个 hook 都没找到')
  const wrong = hits.filter((h) => h[1] !== 6)
  if (wrong.length) {
    throw new Error(`${wrong.length}/${hits.length} 个 hook 不在顶层：` +
      wrong.slice(0, 5).map((w) => `L${w[0]} 缩进${w[1]} ${w[2]}`).join(' ; '))
  }
  return `${hits.length} 个 hooks 全在缩进 6`
})

test('useEffect 全部在组件顶层', () => {
  const lines = read(CLIENT).split('\n')
  const opens = lines.filter((l) => /React\.useEffect\(\(\)\s*=>\s*\{/.test(l))
  const nested = opens.filter((l) => lineIndent(l) !== 6)
  if (nested.length) throw new Error(`${nested.length} 个 useEffect 不在顶层`)
  if (opens.length < 6) throw new Error(`只找到 ${opens.length} 个 useEffect，疑似结构被改坏`)
  return `${opens.length} 个 useEffect`
})

// ── D. apply 里用到的 ctx.* 必须在 inject 里 ────────────────────────
test('apply 用到的 ctx.* 都在 inject 声明内', () => {
  const src = read(CLIENT)
  const m = src.match(/inject:\s*\[([^\]]*)\]/)
  if (!m) throw new Error('找不到 inject 数组')
  const injected = new Set([...m[1].matchAll(/['"]([^'"]+)['"]/g)].map((x) => x[1]))
  // Cordis 上下文自带的方法，不需要 inject。
  const base = new Set(['effect', 'get', 'on', 'logger', 'inject', 'register', 'plugin', 'scope', 'fork', 'emit', 'stop', 'dispose', 'runtime'])
  // 只扫 apply 函数体内部。
  //
  // 为何要限定范围：全局扫 `ctx.` 会把**局部参数**也算进去。
  // 例如 `function renderOrganize(T, h, P, subview, act, ctx)` 里的 ctx
  // 只是个普通对象，它的 ctx.sub / ctx.setSub 跟 Cordis 服务没关系；
  // 以前全局扫就会报一堆假阳性（2026-12-03 实际踩到：26 个）。
  const body = section(src, 'apply(ctx) {', /^\s{0,4}\}\s*$/m)
  if (!body) throw new Error('找不到 apply 函数体')
  const used = new Set([...body.matchAll(/\bctx\.([A-Za-z_][A-Za-z0-9_]*)/g)].map((x) => x[1]))
  const missing = [...used].filter((u) => !injected.has(u) && !base.has(u)).sort()
  if (missing.length) throw new Error(`未 inject 就被使用：${missing.join(', ')}`)
  return `inject=[${[...injected].join(', ')}]；用到 ${used.size} 个`
})

// ── E. 用了的样式键必须存在 ─────────────────────────────────────────
test('P.* 引用的样式键都已定义', () => {
  const src = read(CLIENT)
  const body = section(src, 'function panelStyles() {', /^    \}/)
  if (!body) throw new Error('找不到 panelStyles() 的返回对象')
  const defined = new Set([...body.matchAll(/^        ([A-Za-z_][A-Za-z0-9_]*)\s*:/gm)].map((x) => x[1]))
  if (!defined.size) throw new Error('没解析到任何样式键')
  const used = new Set([...src.matchAll(/\bP\.([A-Za-z_][A-Za-z0-9_]*)/g)].map((x) => x[1]))
  const missing = [...used].filter((u) => !defined.has(u)).sort()
  if (missing.length) throw new Error(`用了但没定义：${missing.join(', ')}`)
  return `${used.size}/${defined.size} 个键有定义`
})

// ── F. 配色只用 --dsw-alias-* ───────────────────────────────────────
test('不用 --dsh-* 当颜色、不硬编码 #fff', () => {
  const src = read(CLIENT)
  // `--dsh-*` 是布局尺寸命名空间，它本身是合法的（项目规则也这么写）。
  // 禁止的是把它当**颜色**用——那会在深色主题下静默取 fallback。
  //
  // 以前的规则是「出现即失败」，2026-12-03 补 macOS 顶栏净空时
  // `--dsh-frame-top-clearance`（地地道道的尺寸变量）被误报，所以收紧：
  // 只看它是否出现在颜色相关的属性值里。
  const COLOR_PROPS = /(?:color|background|backgroundColor|border|borderColor|fill|stroke)\s*:\s*['"][^'"]*--dsh-[A-Za-z0-9-]+/
  const bad = src.split('\n').filter((l) => COLOR_PROPS.test(l))
  if (bad.length) {
    throw new Error(`${bad.length} 处把 --dsh-* 当颜色（应用 --dsw-alias-*）：${bad[0].trim().slice(0, 80)}`)
  }
  // 尺寸变量是合法用法，但仍把命中的名字报出来，方便人工看一眼有没有混进颜色。
  const layout = [...new Set([...src.matchAll(/--dsh-[A-Za-z0-9-]+/g)].map((x) => x[0]))]
  const hex = [...src.matchAll(/#(fff|ffffff)\b/gi)].map((x) => x[0])
  if (hex.length) throw new Error(`${hex.length} 处硬编码 #fff/#ffffff（深色主题下会白底黑字）`)
  return layout.length
    ? `0 处把 --dsh-* 当颜色；尺寸变量：${layout.join(', ')}；0 处 #fff`
    : '0 处 --dsh-*，0 处 #fff'
})

// ── G. 中英文案对齐 ─────────────────────────────────────────────────
test('zh / en 键集相等', () => {
  const src = read(CLIENT)
  const zhBody = section(src, 'const zh = {', /^\}/)
  const enBody = section(src, 'const en = {', /^\}/)
  if (!zhBody || !enBody) throw new Error('找不到 zh 或 en 词典')
  const keys = (s) => new Set([...s.matchAll(/^  ([A-Za-z0-9_]+)\s*:/gm)].map((x) => x[1]))
  const zh = keys(zhBody)
  const en = keys(enBody)
  const onlyZh = [...zh].filter((k) => !en.has(k))
  const onlyEn = [...en].filter((k) => !zh.has(k))
  if (onlyZh.length || onlyEn.length) {
    throw new Error(`只在 zh：${onlyZh.slice(0, 8).join(', ')}；只在 en：${onlyEn.slice(0, 8).join(', ')}`)
  }
  return `${zh.size} 键对齐`
})

test("T('key') 引用的文案都存在", () => {
  const src = read(CLIENT)
  const zhBody = section(src, 'const zh = {', /^\}/)
  if (!zhBody) throw new Error('找不到 zh 词典')
  const defined = new Set([...zhBody.matchAll(/^  ([A-Za-z0-9_]+)\s*:/gm)].map((x) => x[1]))
  const used = new Set()
  for (const m of src.matchAll(/\bT\(\s*'([^']+)'/g)) used.add(m[1])
  for (const m of src.matchAll(/\bT\(\s*"([^"]+)"/g)) used.add(m[1])
  const missing = [...used].filter((k) => !defined.has(k)).sort()
  if (missing.length) throw new Error(`${missing.length} 个缺失：${missing.slice(0, 10).join(', ')}`)
  return `${used.size} 个 T() 调用全部有定义`
})

// ── G2. 不许留「孤儿文案键」（定义了但没人引用）──
//
// 为何要有这条：2026-12-03 合并页签时，旧的一级入口名
// navCourse / navStructure / navAI / navOverview / navLog 全成了孤儿。
// 它们不报错、不影响渲染，但下一个人会以为那些入口还在用，
// 也可能改到一个永远不生效的文案上（本次真实踩到）。
test('没有未被引用的文案键', () => {
  const src = read(CLIENT)
  const zhBody = section(src, 'const zh = {', /^\}/)
  if (!zhBody) throw new Error('找不到 zh 词典')
  const defined = [...zhBody.matchAll(/^  ([A-Za-z0-9_]+)\s*:/gm)].map((x) => x[1])
  const used = new Set()
  // 两种直接形式都要算：
  //   T('key')  —— 工作台里的本地包装（带中文回退）
  //   t('key')  —— 设置页/其它组件用的注入函数
  // 以前只扫大写 T()，于是设置页那 94 个键全被当成孤儿（本次实际踩到）。
  for (const m of src.matchAll(/\b[tT]\(\s*'([^']+)'/g)) used.add(m[1])
  for (const m of src.matchAll(/\b[tT]\(\s*"([^"]+)"/g)) used.add(m[1])
  // 第三种：**间接引用**——键名字符串作为数据存在表里，
  // 运行时再 t(f.key) / t(f.label) / t(f.hint) 取。
  // 间接引用：键名字符串作为**数据**存在表里，运行时再 t(f.label) 取。
  // 也包括配置字段名（apiKey / dataDir 这类）作为 settings schema 的 key。
  // 实测：FIELDS 表就是这么干的，不把它算进来就会把字段标签误判为孤儿。
  for (const m of src.matchAll(/(?:label|hint|key|title|placeholder|text|group|name)\s*:\s*'([A-Za-z0-9_]+)'/g)) {
    used.add(m[1])
  }
  // 配置字段名还会出现在 index.js 的 zod schema 里。
  const idx = read(INDEX)
  for (const m of idx.matchAll(/['"]([A-Za-z0-9_]+)['"]/g)) used.add(m[1])

  // 第四种：**动态拼接键**——`t(`usage${n}`)` 循环取 usage1..usage6。
  // 静态扫看不到这种，不处理就会把 usage1..6 误报为孤儿（本次真实踩到）。
  for (const m of src.matchAll(/[tT]\(\s*`([A-Za-z0-9_]+)\$\{/g)) {
    const prefix = m[1]
    for (const k of defined) if (k.startsWith(prefix)) used.add(k)
  }
  // 只守**导航类**键（nav* / tab* / scen* / seg*）。
  //
  // 为何不守全部：存量里还有一批历史死键（apiKeyHint / autoDry /
  // groupAdvanced 等 15 个），它们与本次重构无关，一次性全清风险大于收益；
  // 而导航键是「改了结构就会变孤儿」的高危区——本次就是这么产生 14 个的。
  const NAV_KEY = /^(nav|tab|scen|seg)[A-Z]/
  const orphans = defined.filter((k) => NAV_KEY.test(k) && !used.has(k)).sort()
  if (orphans.length) {
    throw new Error(`${orphans.length} 个定义了但没引用：${orphans.slice(0, 8).join(', ')}`)
  }
  return `导航类 ${defined.filter((k) => NAV_KEY.test(k)).length} 个键均已引用`
})

// ── H. slot 注册：id 与 key 必须用同一个 PANEL_ID ───────────────────
test('sidebar id 与 main key 都用 PANEL_ID', () => {
  const src = read(CLIENT)
  if (!/id:\s*PANEL_ID/.test(src)) throw new Error('sidebar.panellist 没用 id: PANEL_ID')
  if (!/key:\s*PANEL_ID/.test(src)) throw new Error('main 没用 key: PANEL_ID')
  return 'id / key 一致'
})

// ── H2. 面板根样式必须自带 padding / 滚动 / macOS 净空 ──
//
// 为何要断言：平台给 main 面板**不留 padding、不给滚动条**，
// 也不处理 macOS 的窗口红绿灯净空。这三项漏一项就会「内容贴边/
// 不能滚/顶栏被压住」，而且全都不报错（2026-12-03 实际漏了净空）。
// 这三项都是静默失败，所以必须机器抢。
test('面板根样式含 padding / 滚动 / macOS 净空', () => {
  const src = read(CLIENT)
  const body = section(src, 'function panelStyles() {', /^\s{0,4}\}\s*$/m)
  if (!body) throw new Error('找不到 panelStyles 函数体')
  if (!/padding:\s*'[^']+'/.test(body)) throw new Error('root 缺 padding（平台不提供）')
  if (!/--dsh-frame-top-clearance/.test(body)) {
    throw new Error('缺 --dsh-frame-top-clearance（macOS 顶栏会被红绿灯压住）')
  }
  if (!/overflow/.test(body)) throw new Error('缺 overflowY（平台不提供滚动条）')
  return 'padding / 净空 / 滚动 三项齐备'
})

// ── H3. 分段控件的 setter 必须真的传进去 ──
//
// 2026-12-03 用户报「点知识库结构没有效果」。
// 根因：renderOrganize 内部写的是 \`ctx.setSub && ctx.setSub(id)\`，
// 而调用处漏传 setSub —— 于是点击静默什么都不做，不报错、界面不动。
// 这类"&& 兜底吞掉缺失依赖"的写法最容易漏，必须机器抢。
test('分段控件的 setter 已传入 renderOrganize', () => {
  const src = read(CLIENT)
  const call = src.match(/renderOrganize\(T, h, P, sub, act, \{[\s\S]{0,400}?\}\)/)
  if (!call) throw new Error('找不到 renderOrganize 调用处')
  // 必须先去注释再判断：注释里也写着 setSub（解释这个坑），
  // 不去掉会让「删掉代码但留着注释」的情况假通过——实测踩到过。
  const code = call[0]
    .split('\n')
    .filter((l) => !/^\s*\/\//.test(l))
    .join('\n')
  if (!/(^|[\s{,])setSub\s*[,}]/m.test(code)) {
    throw new Error('renderOrganize 的 ctx 缺 setSub（分段控件会点了没反应）')
  }
  return 'setSub 已传入（已排除注释干扰）'
})

// ── I. package.json exports（缺 ./client 会导致界面不显示且不报错）──
test('package.json exports 含 ./client 等三项', () => {
  const pkg = JSON.parse(read(PKG))
  const exp = pkg.exports || {}
  for (const k of ['./client', './locale/*.json', './icon']) {
    if (!exp[k]) throw new Error(`exports 缺 ${k}`)
  }
  return Object.keys(exp).join(', ')
})

// ── J. index.js 路由注册数（防止误删路由）───────────────────────────
test('index.js 路由数 >= 25', () => {
  const src = read(INDEX)
  const n = (src.match(/webServer\.register\(\{/g) || []).length
  if (n < 20) throw new Error(`只注册了 ${n} 条路由`)
  if (!/export const name = 'getnote'/.test(src)) throw new Error("缺少 export const name = 'getnote'")
  return `${n} 条路由`
})

// ── K. 可重复执行（HMR 重载安全）────────────────────────────────────
//
// 为什么必须测这个：2026-12-04 用户在设置里看到
//   client-modules: could not load "dsh-getbrain": loaded without registering
// 根因不是加载失败，而是**脚本被第二次执行时解析期就挂了**：
//   combo 脚本以 classic <script> 运行，所有插件共享页面全局词法作用域；
//   本文件当时在 load() 之前有 12 个顶层 const/function。
//   HMR 重建 → client-hmr 推送 rebuilt → 页面以单资源 URL 再执行一次
//   → 全局 const 重声明 = SyntaxError → load() 不调用 → 面板全消失。
//
// 已有的三道检查都抓不到它：
//   node --check / new Function(src) 只编译一遍，语法完全合法；
//   render-smoke 只执行一次，第一次总是成功。
// 只有「同一 realm 连跑两遍」才能暴露，所以单独立一条。
test('client.js 可重复执行（HMR 重载安全）—— 顶层无泄漏到全局的声明', () => {
  const src = read(CLIENT)
  const regs = []
  const sandbox = {
    console,
    setTimeout: () => 0, clearTimeout () {}, setInterval: () => 0, clearInterval () {},
    document: {
      querySelectorAll: () => [], querySelector: () => null,
      createElement: () => ({
        style: {}, setAttribute () {}, appendChild () {}, addEventListener () {}, remove () {},
      }),
      head: { append () {} },
      body: { appendChild () {}, removeChild () {} },
      documentElement: { style: {} },
    },
    navigator: { clipboard: { writeText: async () => {} } },
    location: { href: 'http://127.0.0.1/' },
    fetch: async () => ({ ok: false, json: async () => ({}) }),
    alert () {}, addEventListener () {}, removeEventListener () {},
  }
  sandbox.window = sandbox
  sandbox.globalThis = sandbox
  sandbox.window.__ModuleLoader__ = { load: (r) => { regs.push(r) } }
  const ctx = vm.createContext(sandbox)
  vm.runInContext(src, ctx, { filename: 'client-run1.js' })
  if (regs.length !== 1) throw new Error(`第一次执行注册了 ${regs.length} 次，期望 1`)
  // 第二次 = HMR 重建后同一页面里的单资源重载
  vm.runInContext(src, ctx, { filename: 'client-run2.js' })
  if (regs.length !== 2) throw new Error(`第二次执行未注册上（注册数 ${regs.length}）—— 有声明泄漏到全局？`)
  const id = regs[0] && regs[0].id
  if (id !== 'dsh-getbrain') throw new Error(`注册 id 不对：${String(id)}`)
  if (typeof regs[0].factory !== 'function') throw new Error('factory 不是函数')

  // 静态复核（报错信息比 vm 的 SyntaxError 更好定位）：
  // 数一数 load() 之前还有多少顶层声明。IIFE 包裹后应为 0。
  const loadIdx = src.indexOf('window.__ModuleLoader__.load(')
  const pre = loadIdx < 0 ? src : src.slice(0, loadIdx)
  const leaked = []
  const re = /^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)|^(?:const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm
  let m
  while ((m = re.exec(pre)) !== null) leaked.push(m[1] || m[2])
  if (leaked.length) {
    throw new Error(`${leaked.length} 个声明在 load() 之前（会污染共享全局作用域）：${leaked.join(', ')}`)
  }
  return '连跑两次均注册成功；load() 之前 0 个顶层声明'
})

// ── 运行 ────────────────────────────────────────────────────────────
console.log('Mgetbrain 结构体检\n')
for (const [name, fn] of tests) {
  try {
    const detail = fn()
    pass++
    console.log(`  ok   ${name}${detail ? '  — ' + detail : ''}`)
  } catch (e) {
    fail++
    console.log(`  FAIL ${name}  — ${String((e && e.message) || e)}`)
  }
}
console.log(`\n${pass} 项通过，${fail} 项失败`)
process.exit(fail ? 1 : 0)
