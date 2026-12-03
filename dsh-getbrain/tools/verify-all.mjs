#!/usr/bin/env node
// Mgetbrain 一键验证 —— 把所有自动检查串起来跑，任何一项红就整体红。
//
// 为什么要这个入口：
//   仓库现在有 4 个独立检查（结构体检 / 渲染冒烟 / 分层树 / 标签计划 / 撤销语义），
//   外加 2 个语法检查。以前每次都要手动挨个跑，很容易漏。
//   而漏跑恰恰最危险：某次只跑了 structure-check 就宣布「验证通过」，
//   结果 render-smoke 里其实早就红了。
//
// 顺序是刻意的：先语法（最快、最基础），再结构，再行为回归。
// 语法不过就不用往下跑了，省时间也更易定位。
//
// 用法：  node tools/verify-all.mjs
// 退出码：0 = 全绿；1 = 有失败。

import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')

function findNode() {
  return process.execPath
}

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

const NODE = findNode()
const PY = findPython()

/** 每一步：[标题, 命令, 参数] */
const STEPS = [
  ['语法：client.js', NODE, ['--check', path.join(ROOT, 'client.js')]],
  ['语法：index.js', NODE, ['--check', path.join(ROOT, 'index.js')]],
  ['语法：gn.py', PY, ['-c',
    `import py_compile,sys; py_compile.compile(r'${path.join(ROOT, 'gn.py')}', doraise=True); print('ok')`]],
  ['结构体检', NODE, [path.join(ROOT, 'tools', 'structure-check.mjs')]],
  ['渲染冒烟', NODE, [path.join(ROOT, 'tools', 'render-smoke.mjs')]],
  ['标签分层树', NODE, [path.join(ROOT, 'tools', 'hierarchy-test.mjs')]],
  ['标签计划生成', NODE, [path.join(ROOT, 'tools', 'tagplan-test.mjs')]],
  ['撤销语义', NODE, [path.join(ROOT, 'tools', 'undo-test.mjs')]],
  ['新建标签过滤', NODE, [path.join(ROOT, 'tools', 'createtag-test.mjs')]],
  ['按课程整理', NODE, [path.join(ROOT, 'tools', 'lecture-test.mjs')]],
]

let failed = 0
const failedNames = []
const only = process.argv[2] // 可选：只跑名字里含这个子串的步骤

console.log('Mgetbrain 一键验证\n')

for (const [name, cmd, args] of STEPS) {
  if (only && name.indexOf(only) < 0) continue
  // -c 脚本里带中文时，Windows 控制台可能按 GBK 解读 stdin，
  // 这里统一用 PYTHONIOENCODING 兜住输出侧。
  const r = spawnSync(cmd, args, {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
    maxBuffer: 32 * 1024 * 1024,
  })
  const ok = r.status === 0
  if (!ok) {
    failed++
    failedNames.push(name)
  }
  console.log(`  ${ok ? 'ok  ' : 'FAIL'}  ${name}`)
  if (!ok) {
    const out = String(r.stdout || '') + String(r.stderr || '')
    for (const line of out.split('\n')) {
      if (/FAIL|Error|error|❌|Traceback/.test(line)) console.log('        ' + line.trim())
    }
  }
}

console.log('')
if (failed === 0) {
  console.log(`全部通过（${STEPS.length} 项检查）`)
  process.exit(0)
}
console.log(`有 ${failed} 项失败：${failedNames.join('、')}`)
process.exit(1)
