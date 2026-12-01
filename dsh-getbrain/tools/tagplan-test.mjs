#!/usr/bin/env node
// Mgetbrain 标签计划生成回归 —— 盯 `tag-plan` 生成的「动作矩阵」是否正确。
//
// 为什么需要它：
//   `tag-plan` 是标签管理的唯一入口，所有写操作都从它出的计划开始。
//   它的动作数是「笔记数 × 标签数」的笛卡尔积，一旦算错：
//     · 少了 → 部分笔记/标签被静默漏掉，用户以为改了其实没改
//     · 多了 → 重复写（浪费配额，且可能触发限流）
//   这类错误不会报错，只能靠数字对不上才发现。
//
//   2026-12-01 还发现过另一个变体：`--add "a,b"` 被当成**一个**标签名，
//   结果是 1 个动作而不是 2 个，平台上真的建出了叫 `a,b` 的垃圾标签。
//
// 这个测试只读：不联网、不需要凭据、不发任何写请求。
// 它只跑 `tag-plan`（该命令只写一个临时计划文件到系统临时目录）。
//
// 用法：  node tools/tagplan-test.mjs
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
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'getbrain-tagplan-'))

// 假数据目录：只放一个镜像目录，保证 --from-tag 那条路能走
const DATA = path.join(TMP, 'data')
const MIRROR = path.join(DATA, 'current')
fs.mkdirSync(MIRROR, { recursive: true })

const NOTES = [
  ['1900000000000000001', '甲', [['11', '旧标签A']]],
  ['1900000000000000002', '乙', [['11', '旧标签A']]],
  ['1900000000000000003', '丙', [['12', '别的']]],
]
for (const [nid, title, tags] of NOTES) {
  const repr = '[' + tags.map(([id, nm]) =>
    `{'id': '${id}', 'name': '${nm}', 'type': 'manual'}`).join(', ') + ']'
  fs.writeFileSync(
    path.join(MIRROR, `${nid}_${title}.md`),
    [
      `# ${title}`, '',
      `- note_id: \`${nid}\``,
      '- 类型: plain_text',
      `- 标签: ${repr}`,
      '- 知识库: None',
      '- 创建: 2026-12-01 09:00:00  更新: 2026-12-01 09:00:00',
      `- 原始链接: https://www.biji.com/note/${nid}`,
      '', '## 原文（全文字）', '', 'x', '',
    ].join('\n'),
    'utf8'
  )
}

let pass = 0
let fail = 0
function check(label, ok, detail) {
  if (ok) { pass++; console.log(`  ok   ${label}`) }
  else { fail++; console.log(`  FAIL ${label}  — ${detail}`) }
}

/** 跑 tag-plan，返回解析后的计划 */
function plan(args) {
  const out = path.join(TMP, `p-${Math.random().toString(36).slice(2)}.json`)
  execFileSync(PY, [GN, 'tag-plan', ...args, '--out', out], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, GETNOTE_DATA_DIR: DATA },
    maxBuffer: 16 * 1024 * 1024,
  })
  return JSON.parse(fs.readFileSync(out, 'utf8'))
}

function tagPairs(p) {
  return p.actions.map((a) => `${a.args.note_id}|${(a.args.tags || []).join(',')}`).sort()
}

console.log('Mgetbrain 标签计划回归\n')

try {
  // 1) 单笔记 × 单标签
  {
    const p = plan(['--note-ids', '1900000000000000001', '--add', '项目/x'])
    check('1 笔记 × 1 标签 = 1 动作', p.actions.length === 1, `实际 ${p.actions.length}`)
    check('  计划带 source=tag-plan', p.source === 'tag-plan', p.source)
  }

  // 2) 多笔记 × 单标签
  {
    const p = plan(['--note-ids',
      '1900000000000000001,1900000000000000002,1900000000000000003',
      '--add', '项目/y'])
    check('3 笔记 × 1 标签 = 3 动作', p.actions.length === 3, `实际 ${p.actions.length}`)
  }

  // 3) ❗ 多笔记 × 多标签 = 笛卡尔积（v2.18 修的 bug 就在这里）
  {
    const p = plan(['--note-ids', '1900000000000000001,1900000000000000002',
      '--add', '项目/a,领域/b'])
    check('2 笔记 × 2 标签 = 4 动作', p.actions.length === 4, `实际 ${p.actions.length}`)
    const want = [
      '1900000000000000001|项目/a', '1900000000000000001|领域/b',
      '1900000000000000002|项目/a', '1900000000000000002|领域/b',
    ].sort()
    check('  4 个动作覆盖完整笛卡尔积',
      JSON.stringify(tagPairs(p)) === JSON.stringify(want), JSON.stringify(tagPairs(p)))
    // 关键：不能出现被逗号粘在一起的标签名
    const glued = p.actions.some((a) => (a.args.tags || []).some((t) => t.indexOf(',') >= 0))
    check('  没有「a,b」这种粘连标签名', !glued,
      JSON.stringify(p.actions.map((a) => a.args.tags)))
  }

  // 4) 改名：加新 + 删旧，两边的语义要对
  {
    const p = plan(['--from-tag', '旧标签A', '--to-tag', '新标签A'])
    // 镜像里 2 条笔记带「旧标签A」→ 加新 2 + 删旧 2 = 4
    check('改名（2 条笔记）= 4 动作（加2+删2）', p.actions.length === 4,
      `实际 ${p.actions.length}`)
    const adds = p.actions.filter((a) => a.op === 'tag_add')
    const dels = p.actions.filter((a) => a.op === 'tag_delete')
    check('  2 个 tag_add', adds.length === 2, `${adds.length}`)
    check('  2 个 tag_delete', dels.length === 2, `${dels.length}`)
    check('  tag_add 用新名', adds.every((a) => a.args.tags[0] === '新标签A'),
      JSON.stringify(adds.map((a) => a.args.tags)))
    check('  tag_delete 用旧名', dels.every((a) => a.args.tag_name === '旧标签A'),
      JSON.stringify(dels.map((a) => a.args.tag_name)))
    // to-tag 不应被逗号拆分（一个旧名只能改一个新名）
    check('  改名不拆分 to-tag', adds.every((a) => a.args.tags.length === 1),
      JSON.stringify(adds.map((a) => a.args.tags)))
  }

  // 5) 保留字：--add 与 --remove 同时给，两个方向都要出
  {
    const p = plan(['--note-ids', '1900000000000000001',
      '--add', '加一', '--remove', '删一'])
    check('同时加与删 = 2 动作', p.actions.length === 2, `实际 ${p.actions.length}`)
    check('  两个方向都在',
      p.actions.some((a) => a.op === 'tag_add') && p.actions.some((a) => a.op === 'tag_delete'),
      JSON.stringify(p.actions.map((a) => a.op)))
  }

  // 6) 计划格式：动作必须写在 args 里（apply 只认 args）
  {
    const p = plan(['--note-ids', '1900000000000000001', '--add', '格式检查'])
    const a = p.actions[0]
    check('动作参数包在 args 里', a.args && typeof a.args === 'object', JSON.stringify(a))
    check('  note_id 在 args 内', !!(a.args && a.args.note_id), JSON.stringify(a.args))
    check('  顶层不带平铺 note_id', !('note_id' in a), JSON.stringify(a))
    check('  version = 1', p.version === 1, String(p.version))
  }

  // 7) 空输入要明确报错，不能出一个空计划
  {
    let msg = ''
    try {
      plan(['--note-ids', '1900000000000000001'])
    } catch (e) {
      msg = String((e && e.message) || e) + String((e && e.stdout) || '')
    }
    check('没给任何动作时报错', msg.length > 0, '没有报错，可能生成了空计划')
  }
} catch (e) {
  fail++
  console.log('  FAIL 运行异常  ' + String((e && e.message) || e).slice(0, 400))
} finally {
  try { fs.rmSync(TMP, { recursive: true, force: true }) } catch { /* 忽略 */ }
}

console.log(`\n${pass} 项通过，${fail} 项失败`)
process.exit(fail ? 1 : 0)
