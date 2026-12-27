// 语法/导出检查：确认 index.js 能被 import、导出 name / inject / apply / Config
import * as mod from '../lib/index.js'
import assert from 'node:assert/strict'

console.log('name    =', mod.name)
console.log('inject  =', JSON.stringify(mod.inject))
console.log('apply   =', typeof mod.apply)
console.log('Config  =', mod.Config ? 'schemastery present' : 'undefined（宿主未提供，功能不受影响）')
console.log('version =', (await import('../package.json', { with: { type: 'json' } })).default.version)

assert.equal(mod.name, 'dsh-larkcli')
// skills 是可选依赖（用于注册分域指南索引技能）；顺序无关，按集合比
assert.deepEqual([...mod.inject].sort(), ['skills', 'tools'])
assert.equal(typeof mod.apply, 'function')

// 用一个最小假 ctx 跑一遍 apply，确认注册了预期数量的工具且不抛异常
const tools = []
const effects = []
const skillProviders = []
// 路由：只验「有没有真接上」，不验 handler 行为（那要真服务）
// 之前这里写的是 register(){ }——什么都不记，所以**新增路由漏接时测试仍然是绿的**。
const routes = []
const fakeCtx = {
  effect(fn, label) {
    effects.push(label)
    const dispose = fn()
    return typeof dispose === 'function' ? dispose : () => {}
  },
  tools: { register(def) { tools.push(def); return () => {} } },
  inject(_names, fn) {
    fn({ effect: fakeCtx.effect, webServer: { register(decl) { routes.push(decl.path); return () => {} } } })
  },
  /*
   * 技能注册用的假 service：记录 registerProvider 被调用与否。
   * 必须存在才能走到“注册成功”分支；缺了它 apply 会进 catch（那是降级路径，另行验证）。
   */
  skills: {
    registerProvider(fn) {
      skillProviders.push(fn)
      return () => {}
    },
  },
  set() {},
}
mod.apply(fakeCtx, {})
console.log('\n注册工具数 =', tools.length)
for (const t of tools) console.log(' -', t.name)
assert.equal(tools.length, 15)

// 每个工具必须有 description / parameters / execute
for (const t of tools) {
  assert.ok(t.description && t.description.length > 10, `${t.name} 缺 description`)
  assert.equal(t.parameters?.type, 'object', `${t.name} parameters 不是 object`)
  assert.equal(typeof t.execute, 'function', `${t.name} 缺 execute`)
}

/*
 * 技能注册：索引 lark-cli 内嵌的 25 份分域指南。
 * 这是 0.2.5 新增的能力，对应官方连接器 dsh-feishu 的做法——
 * 但指南本体留在 CLI 里（跟着 CLI 版本同步），我们只提供索引。
 */
assert.equal(skillProviders.length, 1, `应注册 1 个技能 provider，实际 ${skillProviders.length}`)
const prov = skillProviders[0]({ invalidate() {} })
assert.equal(prov.name, 'dsh-larkcli')
const listed = await prov.list()
assert.equal(listed.length, 1, '技能 provider 应列出 1 个技能')
assert.equal(listed[0].name, 'larkcli', `技能名应为 larkcli，实际 ${listed[0].name}`)
assert.ok(listed[0].description.length > 20, '技能缺 description')
assert.ok(
  listed[0].resourceBase && listed[0].resourceBase.kind === 'opaque',
  'resourceBase 应为 opaque（指南不在磁盘上，需用 CLI 读）',
)
const got = await prov.get('larkcli')
assert.ok(got.content.length > 500, '技能正文太短（路由表应完整）')
assert.ok(/skills.*read/.test(got.content), '技能正文应告诉模型怎么读分域指南')
assert.ok(/lark-base/.test(got.content) && /lark-doc/.test(got.content), '路由表应含主要分域')
// DSH 0.4+ 的 skills registry 会把发现到的 SkillCandidate 传给 get()，
// 旧实现把参数当字符串比较 → 永远不认识 → 技能加载失败（0.2.7 修复）。
const gotByCandidate = await prov.get({ name: 'larkcli' })
assert.equal(gotByCandidate.content, got.content, '技能加载应接受 SkillCandidate')
await assert.rejects(() => prov.get({ name: 'some-other-skill' }), /unknown skill/, '未知候选项应被拒绝')
console.log('技能注册：OK（larkcli / opaque resource / 路由表完整）')
console.log('\n注册路由数 =', routes.length)
for (const p of routes) console.log(' -', p)

// 12 条路由一条都不能少：少了界面就 404，而界面上只是“按钮没反应”
const WANT_ROUTES = [
  '/plugins/larkcli/status',
  '/plugins/larkcli/account',
  '/plugins/larkcli/default',
  '/plugins/larkcli/login-start',
  '/plugins/larkcli/check-update',
  '/plugins/larkcli/install',
  '/plugins/larkcli/identity',
  '/plugins/larkcli/scopes',
  '/plugins/larkcli/qrcode',
  '/plugins/larkcli/login-finish',
  '/plugins/larkcli/app-init',
  '/plugins/larkcli/app-init-status',
]
for (const w of WANT_ROUTES) {
  assert.ok(routes.includes(w), `路由未注册：${w}`)
}
assert.equal(routes.length, WANT_ROUTES.length, '路由数与预期不符（新增/删除请同步改这里）')

console.log('\neffects =', effects.length)

/*
 * 文档一致性：文档里写死的数字必须与真实注册数一致。
 * 这类“文档说了 9 个工具、实际 13 个”的腐臭不会让任何测试变红，
 * 但会让读文档的人算错范围，所以在这里守住。
 */
import { readFileSync } from 'node:fs'
const docOf = (n) => readFileSync(new URL(`../${n}`, import.meta.url), 'utf8')
const readme = docOf('README.md')
const bootstrap = docOf('BOOTSTRAP.md')
const adr = docOf('ADR.md')

const toolCount = tools.length
const routeCount = routes.length

assert.ok(
  readme.includes(`## 1. ${toolCount} 个工具`),
  `README 的工具数字应与实际 ${toolCount} 一致`,
)
for (const [name, text] of [['README', readme], ['BOOTSTRAP', bootstrap], ['ADR', adr]]) {
  const m = /(\d+) 条路由/.exec(text)
  if (m) assert.equal(Number(m[1]), routeCount, `${name} 里的路由数应为 ${routeCount}，实际写 ${m[1]}`)
}

const adrCount = (adr.match(/^## ADR-/gm) || []).length
const adrInReadme = /(\d+) 条决策/.exec(readme)
assert.ok(adrInReadme, 'README 里应声明 ADR 条数')
assert.equal(Number(adrInReadme[1]), adrCount, `README 说 ${adrInReadme[1]} 条决策，实际有 ${adrCount} 条`)

console.log(`文档一致性：工具 ${toolCount} / 路由 ${routeCount} / ADR ${adrCount} 均与文档声明一致`)
console.log('\n✅ index.js 结构与工具注册检查通过（工具 + 路由 + 文档一致性）')
