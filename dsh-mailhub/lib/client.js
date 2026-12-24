// dsh-mailhub · 浏览器半（设置面板）
//
// 形态与 dsh-schedule 一致：window.__ModuleLoader__.load + Cordis 导出。
// 面板只通过同源 HTTP 路由读取非敏感统计/账号信息；授权码只在宿主打开的
// 本机 tkinter 窗口里输入，永远不经过浏览器、聊天或日志。
window.__ModuleLoader__.load({
  id: 'dsh-mailhub',
  factory: (require) => {
    const module = { exports: {} }
    const exports = module.exports
    let React = null

    const ID = 'dsh-mailhub'
    const NS = 'mailhub.settings'
    const API = '/api/dsh-mailhub'
    const DISPLAY_NAME = 'Mmailhub'

    const zh = {
      nav: 'Mmailhub',
      subtitle: '多邮箱本地收发 · 授权码只存在 Windows 凭据管理器',
      loading: '正在读取邮箱配置…',
      retry: '重试',
      add: '添加邮箱',
      refresh: '刷新',
      polling: '等待录入窗口保存…',
      statTotal: '已配置邮箱',
      statTotalValue: '{n} 个',
      statVerified: '验证通过',
      statVerifiedValue: '{n} 个',
      statVerifiedNote: '{n} 个未验证或验证失败',
      statDefault: '默认邮箱',
      statStorage: '凭据存储',
      statStorageValue: 'Windows 凭据管理器',
      statStorageNote: '当前 Windows 用户 · 仅本机',
      accountsTitle: '已配置的邮箱',
      accountsCount: '{n} 个',
      emptyTitle: '还没有配置邮箱',
      emptyStep1: '点上方「添加邮箱」。',
      emptyStep2: '在独立的本机窗口里选择服务商，填写邮箱地址与授权码 / 应用专用密码。',
      emptyStep3: '保存后回到这里，可以查看统计、验证登录、设为默认或删除。',
      badgeDefault: '默认',
      badgeNoCred: '凭据缺失',
      badgeVerified: '已验证',
      badgeVerifyFailed: '验证失败',
      badgeUnverified: '未验证',
      labelField: '备注',
      metaProvider: '服务商',
      metaImap: 'IMAP',
      metaSmtp: 'SMTP',
      lastVerify: '上次验证：{time}',
      lastVerifyLabel: '验证',
      neverVerified: '尚未验证登录',
      actionVerify: '验证登录',
      verifying: '验证中…',
      actionDefault: '设为默认',
      actionEdit: '编辑',
      actionRemove: '删除',
      confirmPrompt: '确认删除 {email} 及其已保存的授权码？',
      confirmDelete: '确认删除',
      cancel: '取消',
      verifyOk: '验证通过：{email} 的 IMAP 与 SMTP 登录均成功。',
      verifyFail: '验证未通过：{email}。{reason}',
      defaultOk: '已将 {email} 设为默认邮箱。',
      removedOk: '已删除邮箱 {email} 及其本机授权码。',
      legacyDetected: '检测到旧 dsh-mail163 凭据：{email}',
      legacyHint: '它保存在旧的 Windows 凭据目标 dsh-mail163。点“迁移旧凭据”可导入 Mmailhub，无需重新输入授权码；成功后旧目标会被清理。',
      migrateLegacy: '迁移旧凭据',
      migrating: '正在迁移…',
      migrateOk: '已迁移旧凭据：{email}',
      migratedAlready: '该邮箱已在 Mmailhub 中，已补全其本机凭据。',
      noLegacy: '没有发现可迁移的旧凭据。',
      setupStarted: '已打开本机邮箱录入窗口。请在窗口中填写并点“保存到本机”；保存后这里会自动更新。',
      setupPolling: '等待录入窗口保存…（最多 90 秒，也可以稍后点刷新）',
      accountsChanged: '邮箱配置已更新。',
      guideTitle: '授权码 / 应用专用密码怎么获取',
      guideIntro: '密码栏填的是服务商提供的授权码或应用专用密码，不是网页登录密码。授权码只在独立的本机窗口输入，不经过聊天、网页或日志。',
      securityNote: '安全说明：授权码由 Windows 凭据管理器（Generic Credential，目标 dsh-mailhub:<邮箱>）保护，只属于当前 Windows 用户与本机。accounts.json 只保存邮箱地址、服务商、服务器与验证时间，不含授权码。',
      loadFail: '读取邮箱配置失败：{reason}',
      requestFail: '请求失败：{reason}',
      busyGeneric: '处理中…',
      openEdit: '已打开邮箱设置窗口（{email}）。修改后点“保存到本机”。',
    }

    const en = {
      nav: 'Mmailhub',
      subtitle: 'Multi-mailbox local access · authorization codes stay in Windows Credential Manager',
      loading: 'Loading mailbox settings…',
      retry: 'Retry',
      add: 'Add mailbox',
      refresh: 'Refresh',
      polling: 'Waiting for the local dialog to save…',
      statTotal: 'Configured mailboxes',
      statTotalValue: '{n}',
      statVerified: 'Verified',
      statVerifiedValue: '{n}',
      statVerifiedNote: '{n} unverified or failed',
      statDefault: 'Default mailbox',
      statStorage: 'Credential storage',
      statStorageValue: 'Windows Credential Manager',
      statStorageNote: 'Current Windows user · this PC only',
      accountsTitle: 'Configured mailboxes',
      accountsCount: '{n}',
      emptyTitle: 'No mailbox configured yet',
      emptyStep1: 'Click “Add mailbox” above.',
      emptyStep2: 'In the separate local window, pick a provider and enter the address plus an authorization code / app password.',
      emptyStep3: 'After saving, return here to see statistics, verify sign-in, set the default or remove a mailbox.',
      badgeDefault: 'Default',
      badgeNoCred: 'Credential missing',
      badgeVerified: 'Verified',
      badgeVerifyFailed: 'Verification failed',
      badgeUnverified: 'Not verified',
      labelField: 'Label',
      metaProvider: 'Provider',
      metaImap: 'IMAP',
      metaSmtp: 'SMTP',
      lastVerify: 'Last verification: {time}',
      lastVerifyLabel: 'Verification',
      neverVerified: 'Not verified yet',
      actionVerify: 'Verify sign-in',
      verifying: 'Verifying…',
      actionDefault: 'Set default',
      actionEdit: 'Edit',
      actionRemove: 'Remove',
      confirmPrompt: 'Remove {email} and its saved authorization code?',
      confirmDelete: 'Confirm removal',
      cancel: 'Cancel',
      verifyOk: 'Verification passed: IMAP and SMTP sign-in succeeded for {email}.',
      verifyFail: 'Verification failed for {email}. {reason}',
      defaultOk: '{email} is now the default mailbox.',
      removedOk: 'Removed mailbox {email} and its local authorization code.',
      legacyDetected: 'Found an old dsh-mail163 credential: {email}',
      legacyHint: 'It is stored under the old Windows credential target dsh-mail163. “Migrate legacy credential” imports it into Mmailhub without re-entering the code, then cleans up the old target.',
      migrateLegacy: 'Migrate legacy credential',
      migrating: 'Migrating…',
      migrateOk: 'Migrated the legacy credential: {email}',
      migratedAlready: 'This mailbox is already in Mmailhub; its local credential was completed.',
      noLegacy: 'No legacy credential found.',
      setupStarted: 'Opened the local mailbox dialog. Fill it in and click “Save to this PC”; this panel updates automatically after saving.',
      setupPolling: 'Waiting for the local dialog to save… (up to 90 seconds, or refresh later)',
      accountsChanged: 'Mailbox settings were updated.',
      guideTitle: 'How to get an authorization code / app password',
      guideIntro: 'Use the authorization code or app password supplied by your provider — not your web login password. Codes are typed only in the separate local window, never through chat, this page or logs.',
      securityNote: 'Security: authorization codes are protected by Windows Credential Manager (Generic Credential, target dsh-mailhub:<email>) for the current Windows user on this PC only. accounts.json stores addresses, providers, servers and verification times — never authorization codes.',
      loadFail: 'Failed to load mailbox settings: {reason}',
      requestFail: 'Request failed: {reason}',
      busyGeneric: 'Working…',
      openEdit: 'Opened mailbox settings for {email}. Edit and click “Save to this PC”.',
    }

    let tr = (key) => key
    let currentLang = 'zh'

    function T(key, params) {
      let text = tr(key)
      if (typeof text !== 'string' || text === '') text = key
      for (const [name, value] of Object.entries(params || {})) {
        text = text.replaceAll(`{${name}}`, String(value))
      }
      return text
    }

    const CSS = `
.mh-wrap{max-width:920px;padding:4px 0 28px;color:var(--dsw-alias-label-primary);font-family:inherit;font-size:13px;line-height:1.55}
.mh-h{margin:0 0 2px;font-size:16px;font-weight:600;color:var(--dsw-alias-label-primary)}
.mh-sub{margin:0 0 14px;color:var(--dsw-alias-label-tertiary);font-size:12px}
.mh-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:14px}
.mh-stat{min-width:0;background:var(--dsw-alias-settings-card-fill);border:1px solid var(--dsw-alias-settings-card-stroke);border-radius:10px;padding:11px 12px}
.mh-stat-k{font-size:11px;color:var(--dsw-alias-label-tertiary);margin-bottom:4px}
.mh-stat-v{font-size:16px;font-weight:600;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.mh-stat-note{font-size:11px;color:var(--dsw-alias-label-tertiary);margin-top:2px}
.mh-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px}
.mh-btn{font:inherit;font-size:12px;line-height:1.2;padding:6px 11px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-primary);cursor:pointer}
.mh-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.mh-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.mh-btn:disabled{opacity:.55;cursor:default}
.mh-primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-on-color)}
.mh-danger{color:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-state-error-primary)}
.mh-danger:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover-danger)}
.mh-notice{border-radius:8px;padding:8px 10px;margin-bottom:10px;font-size:12px;overflow-wrap:anywhere}
.mh-notice-ok{color:var(--dsw-alias-state-success-primary);background:var(--dsw-alias-bg-layer-2)}
.mh-notice-err{color:var(--dsw-alias-state-error-primary);background:var(--dsw-alias-bg-layer-2)}
.mh-notice-info{color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2)}
.mh-card{background:var(--dsw-alias-settings-card-fill);border:1px solid var(--dsw-alias-settings-card-stroke);border-radius:10px;padding:13px 14px;margin-bottom:12px}
.mh-section-title{font-size:13px;font-weight:600;margin:0 0 2px;color:var(--dsw-alias-label-primary)}
.mh-section-note{font-size:11px;color:var(--dsw-alias-label-tertiary);margin:0 0 9px}
.mh-account{padding:11px 12px;border-radius:9px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);margin-top:8px}
.mh-account-head{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center}
.mh-account-email{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.mh-account-label{font-size:12px;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere}
.mh-badges{display:inline-flex;flex-wrap:wrap;gap:5px;align-items:center}
.mh-badge{display:inline-flex;align-items:center;font-size:11px;line-height:17px;padding:0 6px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);white-space:nowrap}
.mh-badge-default{color:var(--dsw-alias-label-link);border-color:var(--dsw-alias-label-link)}
.mh-badge-ok{color:var(--dsw-alias-state-success-primary);border-color:var(--dsw-alias-state-success-primary)}
.mh-badge-err{color:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-state-error-primary)}
.mh-badge-warn{color:var(--dsw-alias-state-warn-primary);border-color:var(--dsw-alias-state-warn-primary)}
.mh-meta{display:grid;grid-template-columns:auto 1fr;gap:2px 9px;margin-top:7px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.mh-k{color:var(--dsw-alias-label-tertiary);white-space:nowrap}
.mh-v{min-width:0;overflow-wrap:anywhere}
.mh-verify-error{font-size:11px;color:var(--dsw-alias-state-error-primary);margin-top:4px;overflow-wrap:anywhere}
.mh-account-actions{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:8px}
.mh-confirm{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:12px;color:var(--dsw-alias-state-error-primary)}
.mh-empty{padding:16px 14px}
.mh-steps{margin:6px 0 0;padding-left:18px;color:var(--dsw-alias-label-secondary);font-size:12px}
.mh-steps li{margin:2px 0}
.mh-legacy{border-color:var(--dsw-alias-state-warn-primary);background:var(--dsw-alias-bg-layer-2)}
.mh-legacy-title{font-weight:600;color:var(--dsw-alias-state-warn-primary);margin-bottom:2px;overflow-wrap:anywhere}
.mh-legacy-text{font-size:12px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere;margin-bottom:8px}
.mh-details{background:var(--dsw-alias-settings-card-fill);border:1px solid var(--dsw-alias-settings-card-stroke);border-radius:10px;padding:11px 14px;margin-bottom:12px}
.mh-details summary{cursor:pointer;font-weight:600;font-size:13px;color:var(--dsw-alias-label-primary)}
.mh-details-intro{font-size:12px;color:var(--dsw-alias-label-secondary);margin:8px 0 9px;overflow-wrap:anywhere}
.mh-guide-list{display:flex;flex-direction:column;gap:7px}
.mh-guide-item{padding:8px 10px;border-radius:8px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1)}
.mh-guide-item strong{display:block;font-size:12px;margin-bottom:2px;color:var(--dsw-alias-label-primary)}
.mh-guide-item span{font-size:12px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.mh-security{font-size:11px;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere;margin:2px 0 0}
.mh-mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px}
`

    async function request(path, options = {}) {
      let response
      try {
        response = await fetch(API + path, {
          credentials: 'same-origin',
          cache: 'no-store',
          ...options,
        })
      } catch (error) {
        throw new Error(T('requestFail', { reason: (error && error.message) || String(error) }))
      }
      let payload = null
      try {
        payload = await response.json()
      } catch {
        payload = null
      }
      if (!payload || typeof payload !== 'object') {
        throw new Error(T('requestFail', { reason: `HTTP ${response.status}` }))
      }
      return payload
    }

    function accountSig(accounts) {
      return JSON.stringify((Array.isArray(accounts) ? accounts : []).map((a) => [
        a.email, a.label || '', a.provider || '', a.imapHost || '', a.imapPort || '', a.imapSecurity || '',
        a.smtpHost || '', a.smtpPort || '', a.smtpSecurity || '',
      ]))
    }

    function formatTime(value) {
      if (!value) return ''
      const d = new Date(value)
      if (Number.isNaN(d.getTime())) return String(value)
      try {
        return d.toLocaleString(currentLang === 'en' ? 'en-US' : 'zh-CN', { hour12: false })
      } catch {
        return d.toISOString()
      }
    }

    function providerText(p) {
      if (!p) return ''
      if (currentLang === 'en') return p.authHintEn || p.authHint || ''
      return p.authHint || p.authHintEn || ''
    }

    function providerLabel(p) {
      if (!p) return ''
      if (currentLang === 'en') return p.labelEn || p.label || p.id
      return p.label || p.labelEn || p.id
    }

    function button(text, onClick, opts = {}) {
      return React.createElement('button', {
        type: 'button',
        className: `mh-btn${opts.primary ? ' mh-primary' : ''}${opts.danger ? ' mh-danger' : ''}`,
        disabled: opts.disabled === true,
        title: opts.title || undefined,
        onClick,
      }, text)
    }

    function badge(text, kind, title) {
      return React.createElement('span', {
        key: `badge-${kind}-${text}`,
        className: `mh-badge${kind ? ` mh-badge-${kind}` : ''}`,
        title: title || undefined,
      }, text)
    }

    function MailhubSection() {
      const [data, setData] = React.useState(null)
      const [loading, setLoading] = React.useState(true)
      const [error, setError] = React.useState('')
      const [busy, setBusy] = React.useState('')
      const [notice, setNotice] = React.useState(null)
      const [confirmRemove, setConfirmRemove] = React.useState('')
      const [polling, setPolling] = React.useState(false)
      const aliveRef = React.useRef(true)
      const dataRef = React.useRef(null)
      const pollRef = React.useRef(null)

      const load = React.useCallback(async () => {
        try {
          const body = await request('/status')
          if (!aliveRef.current) return body
          if (body && body.ok === true) {
            dataRef.current = body
            setData(body)
            setError('')
          } else {
            setError((body && body.error) || T('loadFail', { reason: 'unknown' }))
          }
          return body
        } catch (err) {
          if (aliveRef.current) setError(T('loadFail', { reason: (err && err.message) || String(err) }))
          return null
        } finally {
          if (aliveRef.current) setLoading(false)
        }
      }, [])

      React.useEffect(() => {
        aliveRef.current = true
        void load()
        return () => {
          aliveRef.current = false
          if (pollRef.current) clearTimeout(pollRef.current)
        }
      }, [load])

      const stopPolling = () => {
        if (pollRef.current) clearTimeout(pollRef.current)
        pollRef.current = null
        setPolling(false)
      }

      const startPolling = () => {
        if (pollRef.current) clearTimeout(pollRef.current)
        const before = accountSig(dataRef.current && dataRef.current.accounts)
        const startedAt = Date.now()
        setPolling(true)
        const tick = async () => {
          if (!aliveRef.current) return
          await load()
          if (!aliveRef.current) return
          const current = dataRef.current
          const changed = accountSig(current && current.accounts) !== before
          if (changed) {
            setPolling(false)
            setNotice({ kind: 'ok', text: T('accountsChanged') })
            return
          }
          if (Date.now() - startedAt > 90_000) {
            setPolling(false)
            return
          }
          pollRef.current = setTimeout(() => { void tick() }, 2000)
        }
        pollRef.current = setTimeout(() => { void tick() }, 2000)
      }

      const openSetup = async (account) => {
        setBusy(account ? `edit:${account}` : 'setup')
        setNotice(null)
        try {
          const body = await request('/setup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(account ? { account } : {}),
          })
          if (!body.ok || body.started !== true) throw new Error(body.error || T('requestFail', { reason: 'setup' }))
          setNotice({ kind: 'info', text: account ? T('openEdit', { email: account }) : T('setupStarted') })
          startPolling()
        } catch (err) {
          setNotice({ kind: 'error', text: (err && err.message) || String(err) })
        } finally {
          setBusy('')
        }
      }

      const verify = async (email) => {
        setBusy(`verify:${email}`)
        setNotice(null)
        try {
          const body = await request('/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ account: email }),
          })
          if (body.accounts) {
            dataRef.current = body
            setData(body)
          }
          if (body.verification && body.verification.ok === true) {
            setNotice({ kind: 'ok', text: T('verifyOk', { email }) })
          } else {
            const reason = (body.verification && body.verification.error) || body.error || 'unknown'
            setNotice({ kind: 'error', text: T('verifyFail', { email, reason }) })
          }
        } catch (err) {
          setNotice({ kind: 'error', text: (err && err.message) || String(err) })
          await load()
        } finally {
          setBusy('')
        }
      }

      const makeDefault = async (email) => {
        setBusy(`default:${email}`)
        setNotice(null)
        try {
          const body = await request('/default', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ account: email }),
          })
          if (!body.ok) throw new Error(body.error || T('requestFail', { reason: 'default' }))
          await load()
          setNotice({ kind: 'ok', text: T('defaultOk', { email }) })
        } catch (err) {
          setNotice({ kind: 'error', text: (err && err.message) || String(err) })
        } finally {
          setBusy('')
        }
      }

      const remove = async (email) => {
        setBusy(`remove:${email}`)
        setNotice(null)
        try {
          const body = await request('/remove', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ account: email, confirm: true }),
          })
          if (!body.ok) throw new Error(body.error || T('requestFail', { reason: 'remove' }))
          setConfirmRemove('')
          await load()
          setNotice({ kind: 'ok', text: T('removedOk', { email }) })
        } catch (err) {
          setNotice({ kind: 'error', text: (err && err.message) || String(err) })
        } finally {
          setBusy('')
        }
      }

      const migrateLegacy = async () => {
        setBusy('migrate')
        setNotice(null)
        try {
          const body = await request('/migrate-legacy', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ removeLegacy: true }),
          })
          if (!body.ok) {
            await load()
            if (body.code === 'NO_LEGACY') {
              setNotice({ kind: 'info', text: T('noLegacy') })
              return
            }
            throw new Error(body.error || T('requestFail', { reason: 'migrate' }))
          }
          await load()
          const email = (body.imported && body.imported.email) || (dataRef.current && dataRef.current.legacy && dataRef.current.legacy.email) || ''
          setNotice({
            kind: 'ok',
            text: body.alreadyImported ? T('migratedAlready') : T('migrateOk', { email }),
          })
        } catch (err) {
          setNotice({ kind: 'error', text: (err && err.message) || String(err) })
        } finally {
          setBusy('')
        }
      }

      const refresh = async () => {
        setBusy('refresh')
        setNotice(null)
        try {
          await load()
        } finally {
          setBusy('')
        }
      }

      const heading = React.createElement('h2', { className: 'mh-h' }, DISPLAY_NAME)
      const subtitle = React.createElement('p', { className: 'mh-sub' }, T('subtitle'))

      if (!data) {
        return React.createElement('div', { className: 'mh-wrap' },
          heading,
          subtitle,
          error
            ? React.createElement('div', { className: 'mh-card' },
                React.createElement('div', { className: 'mh-notice mh-notice-err', role: 'alert' }, error),
                button(T('retry'), () => { setLoading(true); void load() }))
            : React.createElement('div', { className: 'mh-card', role: 'status' }, loading ? T('loading') : T('loadFail', { reason: 'empty' })),
        )
      }

      const accounts = Array.isArray(data.accounts) ? data.accounts : []
      const verified = accounts.filter((a) => a.lastVerifyOk === true).length
      const notVerified = accounts.length - verified
      const missingCred = accounts.filter((a) => !a.credentialStored).length
      const providers = Array.isArray(data.providers) ? data.providers : []
      const anyBusy = busy !== ''

      const stats = React.createElement('div', { className: 'mh-stats' },
        React.createElement('div', { className: 'mh-stat' },
          React.createElement('div', { className: 'mh-stat-k' }, T('statTotal')),
          React.createElement('div', { className: 'mh-stat-v' }, T('statTotalValue', { n: accounts.length })),
          missingCred > 0 ? React.createElement('div', { className: 'mh-stat-note' }, T('badgeNoCred') + `: ${missingCred}`) : null),
        React.createElement('div', { className: 'mh-stat' },
          React.createElement('div', { className: 'mh-stat-k' }, T('statVerified')),
          React.createElement('div', { className: 'mh-stat-v' }, T('statVerifiedValue', { n: verified })),
          notVerified > 0 ? React.createElement('div', { className: 'mh-stat-note' }, T('statVerifiedNote', { n: notVerified })) : null),
        React.createElement('div', { className: 'mh-stat' },
          React.createElement('div', { className: 'mh-stat-k' }, T('statDefault')),
          React.createElement('div', { className: 'mh-stat-v mh-mono' }, data.default || '—')),
        React.createElement('div', { className: 'mh-stat' },
          React.createElement('div', { className: 'mh-stat-k' }, T('statStorage')),
          React.createElement('div', { className: 'mh-stat-v', style: { fontSize: 13 } }, T('statStorageValue')),
          React.createElement('div', { className: 'mh-stat-note' }, T('statStorageNote'))),
      )

      const actions = React.createElement('div', { className: 'mh-actions' },
        button(T('add'), () => { void openSetup('') }, { primary: true, disabled: anyBusy || polling }),
        button(T('refresh'), () => { void refresh() }, { disabled: anyBusy }),
        polling ? React.createElement('span', { className: 'mh-section-note' }, T('polling')) : null,
      )

      const noticeEl = notice
        ? React.createElement('div', {
            className: `mh-notice mh-notice-${notice.kind || 'info'}`,
            role: notice.kind === 'error' ? 'alert' : 'status',
          }, notice.text)
        : null

      const errorEl = error
        ? React.createElement('div', { className: 'mh-notice mh-notice-err', role: 'alert' }, error)
        : null

      const legacy = data.legacy && data.legacy.detected
        ? React.createElement('div', { className: 'mh-card mh-legacy' },
            React.createElement('div', { className: 'mh-legacy-title' }, T('legacyDetected', { email: data.legacy.email })),
            React.createElement('div', { className: 'mh-legacy-text' }, data.legacy.hint || T('legacyHint')),
            button(busy === 'migrate' ? T('migrating') : T('migrateLegacy'), () => { void migrateLegacy() }, { disabled: anyBusy }))
        : null

      const accountRows = accounts.map((a) => {
        const email = a.email
        const verifiedState = a.lastVerifyOk === true ? 'ok' : a.lastVerifyOk === false ? 'err' : ''
        const isRemoving = confirmRemove === email
        const rowBadges = []
        if (a.isDefault) rowBadges.push(badge(T('badgeDefault'), 'default'))
        if (!a.credentialStored) rowBadges.push(badge(T('badgeNoCred'), 'err'))
        rowBadges.push(badge(
          verifiedState === 'ok' ? T('badgeVerified') : verifiedState === 'err' ? T('badgeVerifyFailed') : T('badgeUnverified'),
          verifiedState,
          a.lastVerifyError || undefined,
        ))
        const imap = `${a.imapHost}:${a.imapPort} (${String(a.imapSecurity || '').toUpperCase()})`
        const smtp = `${a.smtpHost}:${a.smtpPort} (${String(a.smtpSecurity || '').toUpperCase()})`
        const lastVerify = a.lastVerifyAt
          ? T('lastVerify', { time: formatTime(a.lastVerifyAt) })
          : T('neverVerified')

        return React.createElement('div', { key: email, className: 'mh-account' },
          React.createElement('div', { className: 'mh-account-head' },
            React.createElement('span', { className: 'mh-account-email' }, email),
            a.label ? React.createElement('span', { className: 'mh-account-label' }, `· ${a.label}`) : null,
            React.createElement('span', { className: 'mh-badges' }, rowBadges),
          ),
          React.createElement('div', { className: 'mh-meta' },
            React.createElement('span', { className: 'mh-k' }, T('metaProvider')),
            React.createElement('span', { className: 'mh-v' }, a.providerLabel || a.provider || '—'),
            React.createElement('span', { className: 'mh-k' }, T('metaImap')),
            React.createElement('span', { className: 'mh-v mh-mono' }, imap),
            React.createElement('span', { className: 'mh-k' }, T('metaSmtp')),
            React.createElement('span', { className: 'mh-v mh-mono' }, smtp),
            React.createElement('span', { className: 'mh-k' }, T('lastVerifyLabel')),
            React.createElement('span', { className: 'mh-v' }, lastVerify),
          ),
          a.lastVerifyOk === false && a.lastVerifyError
            ? React.createElement('div', { className: 'mh-verify-error' }, a.lastVerifyError)
            : null,
          React.createElement('div', { className: 'mh-account-actions' },
            button(busy === `verify:${email}` ? T('verifying') : T('actionVerify'), () => { void verify(email) }, { disabled: anyBusy || polling }),
            a.isDefault ? null : button(T('actionDefault'), () => { void makeDefault(email) }, { disabled: anyBusy || polling }),
            button(T('actionEdit'), () => { void openSetup(email) }, { disabled: anyBusy || polling }),
            isRemoving
              ? React.createElement('span', { className: 'mh-confirm' },
                  React.createElement('span', null, T('confirmPrompt', { email })),
                  button(T('confirmDelete'), () => { void remove(email) }, { danger: true, disabled: anyBusy }),
                  button(T('cancel'), () => setConfirmRemove(''), { disabled: anyBusy }))
              : button(T('actionRemove'), () => setConfirmRemove(email), { disabled: anyBusy || polling }),
          ),
        )
      })

      const accountsSection = React.createElement('div', { className: 'mh-card' },
        React.createElement('div', { className: 'mh-section-title' }, `${T('accountsTitle')} · ${T('accountsCount', { n: accounts.length })}`),
        accounts.length === 0
          ? React.createElement('div', { className: 'mh-empty' },
              React.createElement('div', { style: { fontWeight: 600, marginBottom: 2 } }, T('emptyTitle')),
              React.createElement('ol', { className: 'mh-steps' },
                React.createElement('li', null, T('emptyStep1')),
                React.createElement('li', null, T('emptyStep2')),
                React.createElement('li', null, T('emptyStep3'))),
            )
          : React.createElement('div', null, accountRows),
      )

      const guide = providers.length > 0
        ? React.createElement('details', { className: 'mh-details' },
            React.createElement('summary', null, T('guideTitle')),
            React.createElement('p', { className: 'mh-details-intro' }, T('guideIntro')),
            React.createElement('div', { className: 'mh-guide-list' },
              providers.map((p) => React.createElement('div', { key: p.id, className: 'mh-guide-item' },
                React.createElement('strong', null, providerLabel(p)),
                React.createElement('span', null, providerText(p)),
              )),
            ),
          )
        : null

      return React.createElement('div', { className: 'mh-wrap' },
        heading,
        subtitle,
        stats,
        actions,
        noticeEl,
        errorEl,
        legacy,
        accountsSection,
        guide,
        React.createElement('p', { className: 'mh-security' }, T('securityNote')),
      )
    }

    function apply(ctx) {
      ctx.effect(() => {
        const disposeZh = ctx.locale.register(NS, 'zh', zh)
        const disposeEn = ctx.locale.register(NS, 'en', en)
        tr = ctx.locale.bind(NS)
        try {
          currentLang = ctx.locale.getLocale().active || 'zh'
        } catch {
          currentLang = 'zh'
        }
        return () => {
          disposeZh()
          disposeEn()
        }
      }, 'dsh-mailhub: locale dictionaries')

      ctx.effect(() => {
        if (typeof document === 'undefined' || !document.head) return undefined
        const style = document.createElement('style')
        style.setAttribute('data-dsh-mailhub', '')
        style.textContent = CSS
        document.head.appendChild(style)
        return () => style.remove()
      }, 'dsh-mailhub: styles')

      ctx.effect(
        () =>
          ctx.slots.inject('settings.section', () =>
            ctx.slots.register(
              {
                name: 'settings.section',
                id: 'mailhub',
                order: 204,
                label: () => T('nav'),
                locale: NS,
              },
              MailhubSection,
            ),
          ),
        'dsh-mailhub: settings section',
      )
    }

    module.exports = {
      name: ID,
      inject: ['slots', 'locale'],
      apply,
      __section: MailhubSection,
    }
    return module.exports
  },
})