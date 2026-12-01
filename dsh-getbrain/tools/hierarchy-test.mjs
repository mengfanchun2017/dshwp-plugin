#!/usr/bin/env node
// Mgetbrain 标签分层树回归测试 —— 用沙箱镜像验证 `tag-stats --into` 的层级聚合。
//
// 为什么必须单独有这个测试：
//   本机真实数据是 834 个标签、**0 个有子级**（全是单层）。所以分层树的代码路径
//   用真实数据永远走不到，`hierarchy` 里的 children 递归渲染从来没被验证过。
//   2026-12-01 就因此漏掉一个真 bug：构建树时写成 `node = node.setdefault(...)`，
//   子级被挂到节点的兄弟字段而不是 children 里 —— count 算得对，但树永远扁平。
//   这个文件用**自己造的假镜像**把多层结构喂进去，专门盯这条路径。
//
// 安全边界：
//   · 只读。`tag-stats` 不联网、不发 API、不写任何文件（已核实：函数体内
//     call( / make_client / mutate / write_text 出现次数均为 0）。
//   · 只写 `<dataDir>/sandbox-hierarchy/` 这个临时目录，跑完就删。
//   · 绝不碰 downloads/ 或 current/，不会影响真实镜像与线上数据。
//
// 用法：  node tools/hierarchy-test.mjs
// 退出码：0 = 全部通过；1 = 有失败。

import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const GN = path.join(ROOT, 'gn.py')

// ── 找 python（与 gn.ps1 同序：显式 > DSH 自带 > PATH） ──────────────
function findPython() {
  const home = process.env.USERPROFILE || process.env.HOME || os.homedir()
  const bundled = path.join(
    home, '.dsh', 'dsh-runtimes', 'dsh-primary-runtime',
    'dependencies', 'python', 'python.exe'
  )
  if (fs.existsSync(bundled)) return bundled
  const bundledPosix = path.join(
    home, '.dsh', 'dsh-runtimes', 'dsh-primary-runtime',
    'dependencies', 'python', 'bin', 'python3'
  )
  if (fs.existsSync(bundledPosix)) return bundledPosix
  return process.platform === 'win32' ? 'python' : 'python3'
}

const PY = findPython()

// 沙箱目录放临时区，绝不放数据目录里，避免和真实镜像混淆
const SANDBOX = path.join(os.tmpdir(), 'getbrain-hierarchy-test-' + Date.now())

// 假镜像：三组结构，覆盖「多级 / 二级 / 单层 / 共享父级」四种情况
const NOTES = [
  {
    id: '1900000000000000001',
    title: '假笔记A',
    tags: [['11', '领域/AI/Agent'], ['12', '工作']],
  },
  {
    id: '1900000000000000002',
    title: '假笔记B',
    tags: [['11', '领域/AI/Agent'], ['13', '领域/AI/RAG']],
  },
  {
    id: '1900000000000000003',
    title: '假笔记C',
    tags: [['14', '领域/AI'], ['15', '平铺标签']],
  },
  {
    id: '1900000000000000004',
    title: '假笔记D（无标签）',
    tags: [],
  },
]

function writeMirror() {
  fs.mkdirSync(SANDBOX, { recursive: true })
  for (const n of NOTES) {
    const tagRepr = n.tags.length
      ? '[' + n.tags.map(([id, nm]) =>
          `{'id': '${id}', 'name': '${nm}', 'type': 'manual'}`).join(', ') + ']'
      : 'None'
    const md = [
      `# ${n.title}`,
      '',
      `- note_id: \`${n.id}\``,
      '- 类型: plain_text',
      `- 标签: ${tagRepr}`,
      '- 知识库: None',
      '- 创建: 2026-12-01 09:00:00  更新: 2026-12-01 09:00:00',
      `- 原始链接: https://www.biji.com/note/${n.id}`,
      '',
      '## 原文（全文字）',
      '',
      '测试内容',
      '',
    ].join('\n')
    fs.writeFileSync(path.join(SANDBOX, `${n.id}_${n.title}.md`), md, 'utf8')
  }
}

function runStats(intoDir, sep = '/') {
  const out = execFileSync(
    PY,
    [GN, 'tag-stats', '--into', intoDir, '--sep', sep],
    {
      cwd: ROOT,
      encoding: 'utf8',
      env: { ...process.env, GETNOTE_DATA_DIR: path.dirname(SANDBOX) },
      maxBuffer: 64 * 1024 * 1024,
    }
  )
  const a = out.indexOf('{')
  const b = out.lastIndexOf('}')
  if (a < 0 || b <= a) throw new Error('tag-stats 没输出 JSON：' + out.slice(0, 300))
  return JSON.parse(out.slice(a, b + 1))
}

/** 把 hierarchy 摊平成 "领域/AI/Agent" → count 的映射，便于断言 */
function flatten(nodes, prefix = '', out = {}) {
  for (const n of nodes || []) {
    const full = prefix ? prefix + '/' + n.name : n.name
    out[full] = n.count
    flatten(n.children, full, out)
  }
  return out
}

let pass = 0
let fail = 0
function check(label, cond, detail) {
  if (cond) {
    pass++
    console.log(`  ok   ${label}`)
  } else {
    fail++
    console.log(`  FAIL ${label}${detail ? '  — ' + detail : ''}`)
  }
}

console.log('Mgetbrain 标签分层树回归\n')

try {
  writeMirror()
  const res = runStats(path.basename(SANDBOX))
  const flat = flatten(res.hierarchy)

  // 1) 基础聚合
  check('total_tags = 5', res.total_tags === 5, `实际 ${res.total_tags}`)
  check('untagged 抓到 1 条', (res.untagged || []).length === 1,
    `实际 ${JSON.stringify(res.untagged)}`)

  // 2) ❗ 这条是回归重点：子级必须真的挂在 children 里
  check('顶层只有 3 个节点（领域/工作/平铺标签）', res.hierarchy.length === 3,
    `实际 ${res.hierarchy.map((n) => n.name).join(',')}`)
  check('「领域」有子级 AI', (res.hierarchy.find((n) => n.name === '领域')?.children || [])
    .some((c) => c.name === 'AI'), 'children 为空 = 构建树又把子级挂错层了')

  // 3) 三层路径必须完整还原
  check('领域/AI/Agent 存在且 count=2', flat['领域/AI/Agent'] === 2,
    `实际 ${flat['领域/AI/Agent']}`)
  check('领域/AI/RAG 存在且 count=1', flat['领域/AI/RAG'] === 1,
    `实际 ${flat['领域/AI/RAG']}`)

  // 4) 父级 count 是后代累加（子级 2+1+1=4）
  check('领域 count=4（后代累加）', flat['领域'] === 4, `实际 ${flat['领域']}`)
  check('领域/AI count=4', flat['领域/AI'] === 4, `实际 ${flat['领域/AI']}`)

  // 5) 单层标签不应被塞进 children
  check('「工作」无子级',
    (res.hierarchy.find((n) => n.name === '工作')?.children || []).length === 0)
  check('「平铺标签」无子级',
    (res.hierarchy.find((n) => n.name === '平铺标签')?.children || []).length === 0)

  // 6) 排序：兄弟节点按 count 降序
  const topCounts = res.hierarchy.map((n) => n.count)
  check('顶层按 count 降序', topCounts.every((v, i) => i === 0 || topCounts[i - 1] >= v),
    JSON.stringify(topCounts))

  // 7) 换个分隔符，同一种结构应当能重建（证明 sep 参数真的生效）
  const res2 = runStats(path.basename(SANDBOX), '-')
  const flat2 = flatten(res2.hierarchy, '', {})
  // 用 '-' 时 "领域/AI/Agent" 不含 '-'，所以会被当成单层整体
  check('sep 换成 - 后不再分层（整名当一个节点）',
    res2.hierarchy.length === 5 && flat2['领域/AI/Agent'] === 2,
    `顶层 ${res2.hierarchy.length}`)
} catch (e) {
  fail++
  console.log('  FAIL 运行异常  ' + String((e && e.message) || e))
} finally {
  try { fs.rmSync(SANDBOX, { recursive: true, force: true }) } catch { /* 忽略 */ }
}

console.log(`\n${pass} 项通过，${fail} 项失败`)
process.exit(fail ? 1 : 0)
