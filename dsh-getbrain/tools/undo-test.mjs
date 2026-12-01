#!/usr/bin/env node
// Mgetbrain 撤销语义回归测试 —— 盯 `_infer_delta` 返回的到底是 id 还是 name。
//
// 为什么必须单独有这个测试：
//   撤销（undo）补回标签走的是 `/resource/note/tags/add`，这个接口的 `tags`
//   字段是**标签名**，不是 id。2026-12-01 之前 `_infer_delta` 返回的是 id，
//   于是撤销一个「删标签」操作时，真的会在平台上建出一个叫 "36117013" 的
//   垃圾标签 —— 而不是把原来那个「AI」标签贴回去。
//
//   这个 bug 特别隐蔽：它不会报错，接口返回成功，只是贴上去的标签名不对。
//   只有事后看笔记才会发现「怎么多了个数字标签」。
//
// 这个测试直接 import gn.py 的纯函数，不联网、不发 API、不写任何文件。
//
// 用法：  node tools/undo-test.mjs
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

// 把断言逻辑写成 Python，通过 stdin 传进去跑（避免在仓库里留临时 .py 文件）
const PROBE = `
# -*- coding: utf-8 -*-
import importlib.util, json, sys

# Windows 下 Python 默认用 GBK 写 stdout，中文断言名会变成乱码。
# 强制 UTF-8，否则测试输出根本读不了（这个坑踩过一次）。
if hasattr(sys.stdout, 'buffer'):
    import io
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

spec = importlib.util.spec_from_file_location('gn', r'${GN.replace(/\\/g, '\\\\')}')
gn = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gn)

cases = []

# 1) 撤销「删标签」：原标签必须按**名字**贴回去，不能是 id
pre = {'topics': [{'id': 't1', 'name': '库A'}],
       'tags': [{'id': '36117013', 'name': 'AI'}, {'id': '12', 'name': '工作'}]}
cur = {'topics': [{'id': 't1'}], 'tags': [{'id': '12'}]}
d = gn._infer_delta(pre, cur)
cases.append(('撤销删标签→补回用名字', d['tag_add'] == ['AI'], d['tag_add']))

# 2) 撤销「加标签」：应当删掉那个多出来的标签（删需要 id）
pre2 = {'topics': [], 'tags': [{'id': '12', 'name': '工作'}]}
cur2 = {'topics': [], 'tags': [{'id': '12', 'name': '工作'},
                               {'id': '99', 'name': '多出来的'}]}
d2 = gn._infer_delta(pre2, cur2)
cases.append(('撤销加标签→删 tag_id', d2['tag_del'] == ['99'], d2['tag_del']))

# 3) 没有任何变化 → 不该产生动作（不能瞎补）
d3 = gn._infer_delta(pre2, pre2)
cases.append(('无变化不产生动作',
              d3['tag_add'] == [] and d3['tag_del'] == []
              and d3['kb_add'] == [] and d3['kb_remove'] == [],
              d3))

# 4) 库的增减：加库要 topic_id，移库也要 topic_id
pre4 = {'topics': [{'id': 't1', 'name': '库A'}], 'tags': []}
cur4 = {'topics': [{'id': 't1'}, {'id': 't2'}], 'tags': []}
d4 = gn._infer_delta(pre4, cur4)
cases.append(('撤销加库→kb_remove 用 topic_id', d4['kb_remove'] == ['t2'], d4['kb_remove']))

pre5 = {'topics': [{'id': 't9', 'name': '库B'}], 'tags': []}
cur5 = {'topics': [], 'tags': []}
d5 = gn._infer_delta(pre5, cur5)
cases.append(('撤销移库→kb_add 用 topic_id', d5['kb_add'] == ['t9'], d5['kb_add']))

# 5) 名字缺失时回退到 id（不能抛异常，也不能变成 None）
pre6 = {'topics': [], 'tags': [{'id': '555'}]}
cur6 = {'topics': [], 'tags': []}
d6 = gn._infer_delta(pre6, cur6)
cases.append(('名字缺失时回退 id', d6['tag_add'] == ['555'], d6['tag_add']))

out = [{'label': l, 'ok': bool(ok), 'detail': str(det)} for l, ok, det in cases]
print('__JSON__' + json.dumps(out, ensure_ascii=False))
`

let pass = 0
let fail = 0

function check(label, ok, detail) {
  if (ok) {
    pass++
    console.log(`  ok   ${label}`)
  } else {
    fail++
    console.log(`  FAIL ${label}  — ${detail}`)
  }
}

console.log('Mgetbrain 撤销语义回归\n')

try {
  const out = execFileSync(PY, ['-c', PROBE], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    env: { ...process.env },
  })
  const marker = out.indexOf('__JSON__')
  if (marker < 0) throw new Error('探针没有输出结果：' + out.slice(0, 400))
  const rows = JSON.parse(out.slice(marker + '__JSON__'.length).trim())
  for (const r of rows) check(r.label, r.ok, r.detail)
} catch (e) {
  fail++
  console.log('  FAIL 运行异常  ' + String((e && e.message) || e).slice(0, 400))
}

console.log(`\n${pass} 项通过，${fail} 项失败`)
process.exit(fail ? 1 : 0)
