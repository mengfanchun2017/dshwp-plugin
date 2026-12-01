#!/usr/bin/env node
// Mgetbrain 新建标签的幂等过滤回归 —— 盯 `splitNewTags`。
//
// 为什么需要它：
//   「新建标签」在平台侧没有独立接口（只能给笔记打标顺手建），
//   所以真正决定「要不要发写请求」的是前端这一步过滤：
//     已存在的名字必须被跳过，否则每次点「新建标签」都会在笔记上重复贴同一个标签，
//     白白消耗 2 QPS 的配额，而且用户完全看不出异常。
//
//   这个逻辑放在面板里点按钮才跑，渲染测试（render-smoke）根本覆盖不到 ——
//   它只验证「渲得出来」，不验证「点了会怎样」。
//
// 做法：从 client.js 里把 splitNewTags 的函数源码抽出来，单独求值来测。
// 不加载整个插件、不碰 DOM、不发请求。
//
// 用法：  node tools/createtag-test.mjs
// 退出码：0 = 全部通过；1 = 有失败。

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const SRC = fs.readFileSync(path.join(ROOT, 'client.js'), 'utf8')

let pass = 0
let fail = 0
function check(label, ok, detail) {
  if (ok) { pass++; console.log(`  ok   ${label}`) }
  else { fail++; console.log(`  FAIL ${label}  — ${detail}`) }
}

console.log('Mgetbrain 新建标签过滤回归\n')

// ── 从源码里抽出 splitNewTags ──────────────────────────────
let splitNewTags = null
try {
  const start = SRC.indexOf('function splitNewTags(')
  if (start < 0) throw new Error('client.js 里找不到 function splitNewTags')
  // 从函数头开始按大括号配平，截出完整函数体
  let i = SRC.indexOf('{', start)
  let depth = 0
  let end = -1
  for (let j = i; j < SRC.length; j++) {
    const ch = SRC[j]
    if (ch === '{') depth++
    else if (ch === '}') {
      depth--
      if (depth === 0) { end = j + 1; break }
    }
  }
  if (end < 0) throw new Error('splitNewTags 大括号不配平')
  const body = SRC.slice(start, end)
  splitNewTags = new Function(`${body}; return splitNewTags;`)()
  check('能从 client.js 抽出 splitNewTags', typeof splitNewTags === 'function',
    typeof splitNewTags)
} catch (e) {
  fail++
  console.log('  FAIL 抽取失败  ' + String((e && e.message) || e).slice(0, 300))
}

if (typeof splitNewTags === 'function') {
  // 1) 全部是新名字
  {
    const r = splitNewTags('项目/a,项目/b', [])
    check('全新名字都进 needed',
      r.needed.length === 2 && r.skipped.length === 0,
      JSON.stringify(r))
  }

  // 2) ❗ 核心：已存在的必须跳过（防重复贴）
  {
    const r = splitNewTags('项目/a,项目/b', ['项目/a'])
    check('已存在的进 skipped，不发写请求',
      JSON.stringify(r.needed) === JSON.stringify(['项目/b']) &&
      JSON.stringify(r.skipped) === JSON.stringify(['项目/a']),
      JSON.stringify(r))
  }

  // 3) 全都已存在 → needed 为空（调用方据此不发请求）
  {
    const r = splitNewTags('a,b', ['a', 'b'])
    check('全部已存在时 needed 为空', r.needed.length === 0, JSON.stringify(r))
    check('  skipped 两个都在', r.skipped.length === 2, JSON.stringify(r.skipped))
  }

  // 4) 中文逗号也要认（用户真的会这么输）
  {
    const r = splitNewTags('甲，乙，丙', [])
    check('中文逗号能拆分', r.needed.length === 3, JSON.stringify(r))
  }

  // 5) 空格与空项要清掉，不能产出叫 "  " 的标签
  {
    const r = splitNewTags('  a , , b  ', [])
    check('空格与空项被清掉',
      JSON.stringify(r.needed) === JSON.stringify(['a', 'b']), JSON.stringify(r))
  }

  // 6) 重复输入同一名字只保留一次（否则会建重复动作）
  {
    const r = splitNewTags('x,x,y', [])
    check('同一输入内去重', JSON.stringify(r.needed) === JSON.stringify(['x', 'y']),
      JSON.stringify(r))
  }

  // 7) 保持用户输入顺序（不能排序，否则符合直觉的优先顺序会乱）
  {
    const r = splitNewTags('z,a,m', [])
    check('保持输入顺序', JSON.stringify(r.needed) === JSON.stringify(['z', 'a', 'm']),
      JSON.stringify(r))
  }

  // 8) 空输入 / null / undefined 不能崩
  {
    let ok = true
    const cases = ['', '   ', null, undefined]
    for (const c of cases) {
      try {
        const r = splitNewTags(c, [])
        if (!r || !Array.isArray(r.needed) || !Array.isArray(r.skipped)) ok = false
        if (r.needed.length !== 0) ok = false
      } catch { ok = false }
    }
    check('空输入不崩且结果为空', ok, JSON.stringify(cases.map(String)))
  }

  // 9) existingNames 传 null/undefined 当空表处理
  {
    let ok = true
    for (const ex of [null, undefined]) {
      try {
        const r = splitNewTags('a', ex)
        if (!r || r.needed.length !== 1) ok = false
      } catch { ok = false }
    }
    check('existingNames 为空时也能用', ok)
  }

  // 10) 大小写不敏感？—— 这里刻意**不**做：标签名大小写敏感，
  //     把 "AI" 与 "ai" 当同一个会误跳过用户真想建的新标签。
  {
    const r = splitNewTags('ai', ['AI'])
    check('大小写不同视为不同标签（不误跳过）', r.needed.length === 1, JSON.stringify(r))
  }
}

console.log(`\n${pass} 项通过，${fail} 项失败`)
process.exit(fail ? 1 : 0)
