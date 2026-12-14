const { LarkService } = await import('./lib/service.js')
const svc = new LarkService({ dataDir: 'C:/dsh/data-larkcli', pluginDir: 'C:/dsh/dw-plugin/dsh-larkcli', statusTtlMs: 0 })
// 彻底清掉上次的 run 记录，否则会被"进行中"挡住
if (svc.initRuns) { try { svc.initRuns.delete('work') } catch {} }
const r = await svc.configInitStart({ account: 'work' })
console.log('URL=' + r.verificationUrl)
console.log('CLI_PID=' + (r.child && r.child.pid ? r.child.pid : 'n/a'))
// 关键：不退出。进程活着，CLI 子进程才不会被当成孤儿清理
setTimeout(() => { console.log('TIMEOUT_25MIN'); process.exit(0) }, 1500000)
