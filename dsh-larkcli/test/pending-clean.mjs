/**
 * 回归：残留的 login-pending.json 必须被清掉，不能变成死链接。
 *
 * 现场（用户重启后实测）：手动在终端跑 `lark-cli auth login` 完成了授权，
 * 插件的 loginFinish 根本没被调用 → login-pending.json 一直留在盘上。
 * 它的 verificationUrl 已被服务端消费，再拿去扫码/发起授权就是「扫了没反应」。
 *
 * 两条规则：
 *   ① 过期 → readPending 返回 null 并删文件（调用方据此报「请重新拿一条新的」）
 *   ② user 已授权 → cleanStalePending 直接删（pending 已无意义）
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const { LarkService } = await import('../lib/service.js')

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'larkcli-pending-'))
const svc = new LarkService({ dataDir: tmp, pluginDir: 'C:/dsh/dw-plugin/dsh-larkcli', statusTtlMs: 0 })
svc.store.upsert({ id: 'acct', label: '测试', appId: 'cli_aaPENDING01', makeDefault: true })
const ap = (await import('../lib/core.js')).accountPaths(tmp, 'acct')
fs.mkdirSync(ap.dir, { recursive: true })
fs.writeFileSync(ap.secretFile, 's', 'utf8')

const writePending = (obj) => fs.writeFileSync(path.join(ap.dir, 'login-pending.json'), JSON.stringify(obj), { mode: 0o600 })
const pendingPath = path.join(ap.dir, 'login-pending.json')
const exists = () => fs.existsSync(pendingPath)

// ---- ① 未过期：readPending 应返回它，不删 ----
writePending({ deviceCode: 'DC1', verificationUrl: 'https://x', expiresAt: new Date(Date.now() + 600_000).toISOString() })
assert.equal(exists(), true, 'pending 应存在')
const live = svc.readPending(ap)
assert.equal(live?.deviceCode, 'DC1', '未过期的 pending 应被返回')
assert.equal(exists(), true, '未过期不该删')
console.log('① 未过期：readPending 返回且不删 ✅')

// ---- ② 已过期：readPending 返回 null 并删 ----
writePending({ deviceCode: 'DC2', verificationUrl: 'https://x', expiresAt: new Date(Date.now() - 1000).toISOString() })
assert.equal(exists(), true, 'pending 应存在')
const dead = svc.readPending(ap)
assert.equal(dead, null, '过期 pending 应返回 null')
assert.equal(exists(), false, '过期 pending 应被删除')
console.log('② 已过期：readPending 返回 null 并删 ✅')

// ---- ③ 未过期但 user 已授权：cleanStalePending 应删 ----
writePending({ deviceCode: 'DC3', verificationUrl: 'https://x', expiresAt: new Date(Date.now() + 600_000).toISOString() })
assert.equal(svc.cleanStalePending(ap, { userAuthorized: true }), true, 'user 已授权时应清掉 pending')
assert.equal(exists(), false, '清完文件应不存在')
console.log('③ user 已授权：清掉 pending ✅')

// ---- ④ 未过期且 user 未授权：不该删 ----
writePending({ deviceCode: 'DC4', verificationUrl: 'https://x', expiresAt: new Date(Date.now() + 600_000).toISOString() })
assert.equal(svc.cleanStalePending(ap, { userAuthorized: false }), false, '未授权且未过期不该删')
assert.equal(exists(), true, '文件应保留')
console.log('④ 未授权且未过期：保留 ✅')

// ---- ⑤ 没有 pending 时：返回 false，不抛 ----
fs.unlinkSync(pendingPath)
assert.equal(svc.cleanStalePending(ap, { userAuthorized: true }), false, '没有 pending 应返回 false')
assert.equal(svc.readPending(ap), null, '没有 pending 时 readPending 返回 null')
console.log('⑤ 无 pending：安全返回 false ✅')

// ---- ⑥ 过期时 loginFinish 应给出「重新拿链接」而不是空转 ----
writePending({ deviceCode: 'DC5', verificationUrl: 'https://x', expiresAt: new Date(Date.now() - 1000).toISOString() })
let msg = ''
try {
  await svc.loginFinish({ account: 'acct', timeoutMs: 1000 })
} catch (e) {
  msg = String(e?.message || e)
}
assert.ok(/重新点/.test(msg), `过期时应提示重新拿链接，实际：${msg}`)
assert.equal(exists(), false, '报错前应已删掉死文件')
console.log('⑥ loginFinish 过期：明确提示重新拿链接并删文件 ✅')

fs.rmSync(tmp, { recursive: true, force: true })
console.log('\n✅ login-pending 清理回归通过（6 项）')
