const { LarkService } = await import('./lib/service.js')
const svc = new LarkService({ dataDir: 'C:/dsh/data-larkcli', pluginDir: 'C:/dsh/dw-plugin/dsh-larkcli', statusTtlMs: 0 })
const r = await svc.configInitStart({ account: 'work' })
console.log('URL=' + r.verificationUrl)
// 保持 25 分钟，足够用户在浏览器完成
setTimeout(() => {
  try { const run = svc.initRuns && svc.initRuns.get('work'); if (run && run.child) run.child.kill('SIGKILL') } catch {}
  process.exit(0)
}, 1500000)
