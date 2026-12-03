#!/usr/bin/env node
// Mgetbrain 按课程整理回归 —— 盯 `lecture-groups` 与 `lecture-archive`。
//
// 为什么必须单独测：
//   这两个命令是整个「按课程整理」功能的地基，但它们的行为完全依赖
//   镜像头部的三个字段（来源 / 原始链接 / 资源类型）。一旦解析格式变了、
//   或者分组键选错了，界面上会显示错误的课程/书/讲归类 —— 而用户很难看出来，
//   因为名字看起来都很像。
//
//   尤其要守住两条：
//     ① 分组键必须是**链接 id**，不是标题（标题对划线笔记就是正文首句，天天变）；
//     ② 「已合并」的判定不能只靠镜像标签（增量下载会跳过未变化文件）。
//
// 安全边界：
//   · 只读 `tag-stats`/`lecture-groups` 这类纯本地命令，不联网、不需要凭据。
//   · 沙箱目录建在系统临时区，跑完即删，绝不碰真实镜像。
//
// 用法：  node tools/lecture-test.mjs
// 退出码：0 = 全部通过；1 = 有失败。

import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const GN = path.join(ROOT, 'gn.py')

function findPython() {
  const home = process.env.USERPROFILE || process.env.HOME || os.homedir()
  const win = path.join(
    home, '.dsh', 'dsh-runtimes', 'dsh-primary-runtime',
    'dependencies', 'python', 'python.exe'
  )
  if (fs.existsSync(win)) return win
  const posix = path.join(
    home, '.dsh', 'dsh-runtimes', 'dsh-primary-runtime',
    'dependencies', 'python', 'bin', 'python3'
  )
  if (fs.existsSync(posix)) return posix
  return process.platform === 'win32' ? 'python' : 'python3'
}

const PY = findPython()
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'getbrain-lecture-'))
const DATA = path.join(TMP, 'data')
const MIRROR = path.join(DATA, 'current')
fs.mkdirSync(MIRROR, { recursive: true })

// ── 造镜像 ──────────────────────────────────────────────
// 设计要点：
//   · 同一讲多条 → 必须聚成一组（c1 有 3 条）
//   · 不同讲同标题 → 不能混（c2/c3 标题相同但链接不同）
//   · 同一本书跨多讲 → 书下面挂多个讲
//   · 已合并标记 → 一条带「已合并」标签，一条靠「同名新笔记」识别
const NOTES = [
  // 《测试书》1：三条划线，同一链接
  { id: '1900000000000000001', title: '《测试书》1：第一节', src: '某课程·测试',
    url: 'https://dedao.cn/course/article?id=AAA', tags: ['得到', '某课程·测试'] },
  { id: '1900000000000000002', title: '《测试书》1：第一节', src: '某课程·测试',
    url: 'https://dedao.cn/course/article?id=AAA', tags: ['得到', '某课程·测试'] },
  { id: '1900000000000000003', title: '《测试书》1：第一节', src: '某课程·测试',
    url: 'https://dedao.cn/course/article?id=AAA', tags: ['得到', '某课程·测试'] },

  // 《测试书》2：两条，另一链接
  { id: '1900000000000000004', title: '《测试书》2：第二节', src: '某课程·测试',
    url: 'https://dedao.cn/course/article?id=BBB', tags: ['得到', '某课程·测试'] },
  { id: '1900000000000000005', title: '《测试书》2：第二节', src: '某课程·测试',
    url: 'https://dedao.cn/course/article?id=BBB', tags: ['得到', '某课程·测试'] },

  // 无书名的散篇
  { id: '1900000000000000006', title: '一篇没有书名的划线', src: '某课程·测试',
    url: 'https://dedao.cn/course/article?id=CCC', tags: ['得到'] },

  // 另一门课，同名标题但不同链接 —— 不能串
  { id: '1900000000000000007', title: '《测试书》1：第一节', src: '另一课程',
    url: 'https://dedao.cn/course/article?id=DDD', tags: ['得到'] },

  // 已合并：带「已合并」标签
  { id: '1900000000000000008', title: '《已合并书》1', src: '某课程·测试',
    url: 'https://dedao.cn/course/article?id=EEE', tags: ['得到', '已合并'] },

  // 已合并：靠「同名新笔记」识别（旧笔记本身没有标签）
  { id: '1900000000000000009', title: '《已合并书》2', src: '某课程·测试',
    url: 'https://dedao.cn/course/article?id=FFF', tags: ['得到'] },
  // ↑ 它的合并产物（同标题、新 id、无出处）
  { id: '1900000000000000099', title: '《已合并书》2', src: '',
    url: 'https://www.biji.com/note/1900000000000000099', tags: [] },

  // 没有出处的笔记（不该出现在课程分组里）
  { id: '1900000000000000010', title: '一条普通手记', src: '',
    url: 'https://www.biji.com/note/1900000000000000010', tags: [] },
]

function tagRepr(names) {
  if (!names.length) return 'None'
  return '[' + names.map((n, i) =>
    `{'id': '${100 + i}', 'name': '${n}', 'type': 'manual'}`).join(', ') + ']'
}

for (const n of NOTES) {
  const lines = [
    `# ${n.title}`,
    '',
    `- note_id: \`${n.id}\``,
    '- 类型: ref',
    `- 标签: ${tagRepr(n.tags)}`,
    '- 知识库: None',
    '- 创建: 2026-12-01 09:00:00  更新: 2026-12-01 09:00:00',
    `- 原始链接: ${n.url}`,
  ]
  if (n.src) {
    lines.push(`- 来源: ${n.src}`)
    lines.push('- 资源类型: course_article')
  }
  lines.push('', '## 原文（全文字）', '', 'x', '')
  fs.writeFileSync(path.join(MIRROR, `${n.id}_${n.title.replace(/[/\\:*?"<>|]/g, '_')}.md`),
    lines.join('\n'), 'utf8')
}

// ── 跑命令 ──────────────────────────────────────────────
function run(args) {
  const out = execFileSync(PY, [GN, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, GETNOTE_DATA_DIR: DATA, PYTHONIOENCODING: 'utf-8' },
    maxBuffer: 32 * 1024 * 1024,
  })
  const a = out.indexOf('{')
  const b = out.lastIndexOf('}')
  if (a < 0 || b <= a) throw new Error('没输出 JSON：' + out.slice(0, 400))
  return JSON.parse(out.slice(a, b + 1))
}

let pass = 0
let fail = 0
function check(label, ok, detail) {
  if (ok) { pass++; console.log(`  ok   ${label}`) }
  else { fail++; console.log(`  FAIL ${label}  — ${detail}`) }
}

console.log('Mgetbrain 按课程整理回归\n')

try {
  // ── lecture-groups ────────────────────────────────
  const g = run(['lecture-groups'])
  const byCourse = {}
  for (const c of g.courses) byCourse[c.course] = c

  check('识别出 2 门课程', g.courses.length === 2,
    JSON.stringify(g.courses.map((c) => c.course)))
  // 2026-12-03 改：合并产物（无「来源」但标题能找回课程）现在**要**计入，
  // 否则用户合并完就"看不见了"。所以 9 → 10（多出的正是 0099 那条产物）。
  check('合并产物找回课程后计入', g.total_notes === 10, `实际 ${g.total_notes}`)

  const t = byCourse['某课程·测试']
  check('主课程存在', !!t, JSON.stringify(Object.keys(byCourse)))
  check('主课程 9 条（含 1 条合并产物）', t && t.notes === 9, t && `${t.notes}`)

  const books = {}
  for (const b of (t ? t.books : [])) books[b.book] = b
  check('《测试书》聚合 5 条', books['测试书'] && books['测试书'].notes === 5,
    books['测试书'] && `${books['测试书'].notes}`)
  check('《测试书》有 2 讲', books['测试书'] && books['测试书'].lectures === 2,
    books['测试书'] && `${books['测试书'].lectures}`)
  // 2026-12-03 改：不再伪造「（无书名）」这个伪书组。
  // 它其实不是一本书，而是"这些笔记没有书名"；实测 177/194 都是它，
  // 界面上满屏《（无书名）》。现在用空串表示，前端跳过书层。
  check('无书名的用空串表示（不再伪造占位）', !!books[''],
    JSON.stringify(Object.keys(books)))

  // ❗ 分组键必须是链接：同一讲的 3 条要在同一个 item 里
  const lec1 = (books['测试书'] ? books['测试书'].items : [])
    .find((x) => x.url.indexOf('AAA') >= 0)
  check('同一链接的 3 条聚成一组', lec1 && lec1.notes === 3,
    lec1 && `${lec1.notes}`)

  // ❗ 不同课程的同名标题不能串
  const other = byCourse['另一课程']
  check('另一课程独立成组', other && other.notes === 1, other && `${other.notes}`)
  check('另一课程里的同名标题没被并进主课程',
    other && other.books[0].items[0].url.indexOf('DDD') >= 0,
    other && other.books[0].items[0].url)

  // ── 已归档判定的两个信号 ──────────────────────────
  const merged1 = (t ? t.books : []).flatMap((b) => b.items)
    .find((x) => x.url.indexOf('EEE') >= 0)
  check('信号①：带「已合并」标签计入 archived',
    merged1 && merged1.archived === 1, merged1 && JSON.stringify(merged1.archived))

  const merged2 = (t ? t.books : []).flatMap((b) => b.items)
    .find((x) => x.url.indexOf('FFF') >= 0)
  check('信号②：同名新笔记被识别', merged2 && !!merged2.mergedInto,
    merged2 && JSON.stringify(merged2.mergedInto))
  check('  且指向正确的新 id',
    merged2 && merged2.mergedInto === '1900000000000000099',
    merged2 && merged2.mergedInto)

  // 未处理的讲不应被误标
  check('未合并的讲没有 mergedInto', lec1 && !lec1.mergedInto,
    lec1 && JSON.stringify(lec1.mergedInto))

  // ── 合并产物必须看得见（2026-12-03 用户报「合并完就看不见了」）──
  //
  // 根因：合并产物是 note/save 建的普通笔记，没有「来源」字段，
  // 而旧逻辑 `if not src: continue` 直接把它跳过。
  // 现在按标题反查课程，并打 isMerged 标记。
  {
    const line = run(['lecture-groups', '--course', '某课程·测试'])
    const books2 = {}
    for (const c of line.courses) for (const b of c.books) books2[b.book] = b
    const mergedBook = books2['已合并书']
    const products = mergedBook
      ? mergedBook.items.filter((i) => i.isMerged) : []
    check('合并产物出现在结构里（不再消失）', products.length === 1,
      '实际 ' + products.length)
    check('  产物用 isMerged 标记，便于界面区分', !!products[0] && products[0].isMerged === true,
      JSON.stringify(products[0] && products[0].isMerged))
    check('  产物的 url 用 note: 前缀（不是讲链接）',
      !!products[0] && String(products[0].url).startsWith('note:'),
      products[0] && products[0].url)
    // 原讲仍然在，且被标为已合并（两块不能互相吞掉）
    const orig = mergedBook
      ? mergedBook.items.filter((i) => !i.isMerged && i.mergedInto) : []
    check('  原讲与产物同时存在（不是一个盖掉另一个）', orig.length >= 1,
      '实际 ' + orig.length)
  }

  // ── 过滤参数 ──────────────────────────────────────
  const gBook = run(['lecture-groups', '--book', '测试书'])
  // 注意：书名可能跨多门课（同一本书被两个老师讲过），所以命中 2 门是**对的**。
  // 真正要验的是「只留下带这本书的条目」：主课程 5 条 + 另一课程 1 条。
  check('--book 能过滤（含跨课程的同名书）',
    gBook.courses.length === 2 && gBook.total_notes === 6,
    `${gBook.courses.length} 门 / ${gBook.total_notes} 条`)
  // 合并产物不该被 --book 带出来（它属于「已合并书」，不是「测试书」）
  // 而每一条命中都必须含这本书
  const allHaveBook = gBook.courses.every((c) =>
    c.books.some((b) => b.book === '测试书'))
  check('  每个命中的课程都确实含这本书', allHaveBook,
    JSON.stringify(gBook.courses.map((c) => c.books.map((b) => b.book))))

  const gCourse = run(['lecture-groups', '--course', '另一课程'])
  check('--course 能过滤', gCourse.courses.length === 1 && gCourse.total_notes === 1,
    `${gCourse.courses.length} 门 / ${gCourse.total_notes} 条`)

  // ── lecture-archive（只生成计划，不执行）──────────
  const planPath = path.join(TMP, 'arch.json')
  const a = run(['lecture-archive', '--course', '某课程·测试',
    '--book', '测试书', '--out', planPath])
  check('归档计划已生成', fs.existsSync(planPath), planPath)
  check('覆盖 2 讲', a.groups === 2, `${a.groups}`)
  check('覆盖 5 条笔记', a.notes === 5, `${a.notes}`)

  const plan = JSON.parse(fs.readFileSync(planPath, 'utf8'))
  const ops = {}
  for (const x of plan.actions) ops[x.op] = (ops[x.op] || 0) + 1
  check('计划含 kb_ensure 1 个', ops.kb_ensure === 1, JSON.stringify(ops))
  check('计划含 kb_batch_add', (ops.kb_batch_add || 0) >= 1, JSON.stringify(ops))
  check('计划含 5 个 tag_add', ops.tag_add === 5, JSON.stringify(ops))

  // 每个动作都必须有 args（apply 只认 args）
  const noArgs = plan.actions.filter((x) => !x.args || typeof x.args !== 'object')
  check('所有动作都带 args', noArgs.length === 0, JSON.stringify(noArgs.slice(0, 2)))

  // kb_ensure 用名字引用，kb_batch_add 用 topic_name，执行时由 apply 解析
  const ens = plan.actions.find((x) => x.op === 'kb_ensure')
  check('kb_ensure 用名字（幂等）', ens && !!ens.args.name, JSON.stringify(ens))

  // ── 空结果要报错，不能给个空计划 ──────────────────
  let erred = false
  try {
    run(['lecture-archive', '--course', '不存在的课程', '--out',
      path.join(TMP, 'none.json')])
  } catch { erred = true }
  check('找不到笔记时报错', erred, '没有报错')

  // ── 合并上限：必须能装下真实数据的最大组 ──────────
  //
  // 背景：旧上限是 50，而实测单本电子书最多 130 条划线（云端革命），
  // 结果是「合并整本书」对最大的六本书全部失败，用户还不知道要拆批。
  // 这里不测「超大能过」（那要造 200 条笔记），而是测**上限常量本身**
  // 已经改到足够大，并且报错文案会带上新数字（而不是写死 50）。
  const lim = (() => {
    const src = fs.readFileSync(GN, 'utf8')
    const m = src.match(/^MAX_MERGE_IDS\s*=\s*(\d+)/m)
    return m ? Number(m[1]) : NaN
  })()
  check('合并上限已提到 >= 130（实测最大组）', lim >= 130, '当前 = ' + lim)

  // 两个方向都要测，否则可能把「上限改大」写成「上限取消」：
  //   ① 51 条（旧上限 50 的边界外）不能再撞「一次最多」
  //   ② 201 条（新上限 200 之外）**必须**仍撞上
  // 上限检查在「读凭据」之前执行，所以这两个判断不需要真凭据。
  const many = Array.from({ length: 51 }, (_, i) => '9990' + String(i).padStart(6, '0'))
  let capHit51 = ''
  try { run(['merge', ...many]) } catch (e) {
    capHit51 = String((e && (e.stderr || e.message)) || e)
  }
  check('51 条不再被上限拦住',
    capHit51.indexOf('一次最多') < 0, '仍被拦住：' + capHit51.slice(0, 80))

  const tooMany = Array.from({ length: 201 }, (_, i) => '9990' + String(i).padStart(6, '0'))
  let capHit201 = ''
  try { run(['merge', ...tooMany]) } catch (e) {
    capHit201 = String((e && (e.stderr || e.message)) || e)
  }
  check('201 条仍会被上限拦住（上限没被取消）',
    capHit201.indexOf('一次最多') >= 0, '没拦住：' + capHit201.slice(0, 80))
} catch (e) {
  fail++
  console.log('  FAIL 运行异常  ' + String((e && e.message) || e).slice(0, 400))
} finally {
  try { fs.rmSync(TMP, { recursive: true, force: true }) } catch { /* 忽略 */ }
}

console.log(`\n${pass} 项通过，${fail} 项失败`)
process.exit(fail ? 1 : 0)
