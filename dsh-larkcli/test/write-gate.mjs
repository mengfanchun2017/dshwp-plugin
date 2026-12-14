/**
 * 只读闸门（writePolicy='ro'）的回归。
 *
 * 为什么必须有这个测试：CLI **没有只读模式**（实测：--exclude 不支持通配、
 * 155 个写方法里 110 个共用读 scope、--domain all 压根没申请某些写 scope），
 * 所以「只读账户能不能真的挡住写」完全依赖插件层这段逻辑。
 * 一旦它退化，用户会以为单位账户只读，实际却能发消息、删文件。
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const { LarkService } = await import('../lib/service.js')

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'larkcli-gate-'))
const svc = new LarkService({ dataDir: tmp, pluginDir: 'C:/dsh/dw-plugin/dsh-larkcli', statusTtlMs: 0 })

svc.store.upsert({ id: 'rw-acc', label: '可写账户', appId: 'cli_aaRW0001', makeDefault: true })
svc.store.upsert({ id: 'ro-acc', label: '单位只读', appId: 'cli_aaRO0002', writePolicy: 'ro' })

const rw = svc.store.get('rw-acc')
const ro = svc.store.get('ro-acc')

console.log('=== 档位落盘 ===')
console.log('rw-acc.writePolicy:', rw.writePolicy ?? '(未设置=rw)')
console.log('ro-acc.writePolicy:', ro.writePolicy)
assert.equal(ro.writePolicy, 'ro', 'writePolicy 必须持久化')

console.log('\n=== 可写账户不受限 ===')
const g1 = svc.checkWriteGate(rw, ['im', '+messages-send', '--text', 'hi'])
const g2 = svc.checkWriteGate(rw, ['docx', 'document', 'create'])
assert.equal(g1.blocked, false, 'rw 账户不该被拦（快捷方式）')
assert.equal(g2.blocked, false, 'rw 账户不该被拦（schema 方法）')
console.log('✅ rw 账户：放行')

console.log('\n=== 只读账户拦写 ===')
const w1 = svc.checkWriteGate(ro, ['im', '+messages-send', '--text', 'hi'])
console.log('+messages-send ->', JSON.stringify(w1))
assert.equal(w1.blocked, true, '只读账户必须拦住发消息快捷方式')
assert.equal(w1.reason, 'shortcut')

const w2 = svc.checkWriteGate(ro, ['mail', '+mail-send', '--to', 'x@y'])
assert.equal(w2.blocked, true, '只读账户必须拦住发邮件')

console.log('✅ 写快捷方式：拦截')

console.log('\n=== 只读账户放行读 ===')
const r1 = svc.checkWriteGate(ro, ['docx', 'document', 'get', '--document-id', 'x'])
console.log('docx document get ->', JSON.stringify(r1))
assert.equal(r1.blocked, false, '读操作必须放行')

const r2 = svc.checkWriteGate(ro, ['im', 'messages', 'list'])
assert.equal(r2.blocked, false, '读操作必须放行')

const r3 = svc.checkWriteGate(ro, ['docs', '+fetch', '--doc', 'x'])
assert.equal(r3.blocked, false, '未知/读快捷方式放行（不误拦）')
console.log('✅ 读操作：放行')

console.log('\n=== schema risk 表生效后，写方法被拦 ===')
// 手工注入风险表，模拟 loadRiskMap 之后的状态
LarkService._riskMap = new Map([
  ['docx document create', 'write'],
  ['mail user_mailbox.messages trash', 'high-risk-write'],
  ['docx document get', 'read'],
])
const w3 = svc.checkWriteGate(ro, ['docx', 'document', 'create'])
console.log('docx document create ->', JSON.stringify(w3))
assert.equal(w3.blocked, true, 'schema write 方法必须被拦')
assert.equal(w3.reason, 'schema')

const w4 = svc.checkWriteGate(ro, ['mail', 'user_mailbox.messages', 'trash'])
assert.equal(w4.blocked, true, 'high-risk-write 必须被拦')

const r4 = svc.checkWriteGate(ro, ['docx', 'document', 'get'])
assert.equal(r4.blocked, false, 'risk=read 放行')
console.log('✅ schema risk：写拦读放')

console.log('\n=== run() 真的会抛错（不是只算不拦）===')
// 只读账户 + 写快捷方式：run() 应在 prepareAccount 之前就抛（不需要真二进制）
let threw = ''
try {
  await svc.run(['im', '+messages-send', '--text', 'x'], { accountId: 'ro-acc' })
} catch (e) {
  threw = String(e?.message || e)
}
assert.ok(/只读/.test(threw), `run() 必须抛只读错误，实际：${threw}`)
console.log('✅ run() 抛错：', threw.split('\n')[0].slice(0, 70))

console.log('\n=== 可写账户不会被这个错误挡（应进入下一层：缺二进制/缺 secret）===')
let rwErr = ''
try {
  await svc.run(['im', '+messages-send', '--text', 'x'], { accountId: 'rw-acc' })
} catch (e) {
  rwErr = String(e?.message || e)
}
assert.ok(!/只读/.test(rwErr), `可写账户不该报只读，实际：${rwErr}`)
console.log('✅ 可写账户不报只读（报的是别的）')

fs.rmSync(tmp, { recursive: true, force: true })
console.log('\n✅ 只读闸门回归通过')
