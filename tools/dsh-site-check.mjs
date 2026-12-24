import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SITE = path.join(ROOT, 'dsh-site', 'public')
const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8')
const css = fs.readFileSync(path.join(SITE, 'assets', 'style.css'), 'utf8')
const js = fs.readFileSync(path.join(SITE, 'assets', 'main.js'), 'utf8')
const headers = fs.readFileSync(path.join(SITE, '_headers'), 'utf8')
const robots = fs.readFileSync(path.join(SITE, 'robots.txt'), 'utf8')
const sitemap = fs.readFileSync(path.join(SITE, 'sitemap.xml'), 'utf8')
const config = fs.readFileSync(path.join(ROOT, 'wrangler.dsh-site.toml'), 'utf8')
const workflow = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'deploy-dsh-site.yml'), 'utf8')

test('beginner guide contains the full route: DSH desktop -> dshmarket -> WorkBuddy -> free trial -> first message -> troubleshooting -> sources', () => {
  const sections = ['what', 'install-dsh', 'install-market', 'install-workbuddy', 'free-trial', 'first-tasks', 'troubleshoot', 'sources']
  for (const id of sections) assert.ok(html.includes(`id="${id}"`), `missing section #${id}`)
  for (const phrase of [
    'DeepSeek Harness 桌面端',
    '在 DSH 里装 dshmarket 插件市场',
    '装 WorkBuddy 插件，把模型接进来',
    '先别买 API：用 WorkBuddy 的免费额度试起来',
    '好，现在发第一条消息',
    '卡住了？先看这几条',
    '原文与官方链接',
    '开始前的 60 秒准备',
  ]) assert.ok(html.includes(phrase), `missing required guide copy: ${phrase}`)
  // Meta / canonical and snapshot date.
  assert.match(html, /<link rel="canonical" href="https:\/\/dsh\.aiagt\.dev\/">/)
  assert.match(html, /<meta property="og:url" content="https:\/\/dsh\.aiagt\.dev\/">/)
  assert.ok(html.includes('2026-12-24'))
  assert.ok(html.includes('不是 DeepSeek / 腾讯 / WorkBuddy 官方页面'))
})

test('DSH install facts and official download links are present and current for the snapshot', () => {
  for (const url of [
    'https://www.deepseek.com/harness/',
    'https://www.deepseek.com/download/',
    'https://download.deepseek.com/desktop/dsh-latest-windows-x64.exe',
    'https://download.deepseek.com/desktop/dsh-latest-macos-arm64.dmg',
    'https://github.com/deepseek-ai/deepseek-harness',
    'https://deepseek-harness.github.io/deepseek-harness/guide/quickstart',
    'https://github.com/deepseek-ai/deepseek-harness/blob/master/SAFETY.zh.md',
    'https://platform.deepseek.com/',
  ]) assert.ok(html.includes(url), `missing official DSH link: ${url}`)
  for (const phrase of [
    '0.3.0-rc.5', 'deepseek-harness-0.3.0-rc.5-win-x64.exe', 'Apple 芯片', 'macOS 13+',
    '稍后配置', '选择工作区', 'C:\\dsh-demo', 'npx @deepseek-ai/dsh web', '127.0.0.1:3080',
    '自带 Node.js / pnpm 运行时', '彻底退出', '不是只点窗口 ×',
  ]) assert.ok(html.includes(phrase), `missing DSH install fact: ${phrase}`)
  // Do not promise an unverified download size range: the page states the actual current sizes.
  assert.ok(html.includes('约 313 MB'))
  assert.ok(html.includes('约 288 MB'))
})

test('dshmarket and WorkBuddy install steps match the READMEs: exact package names, in-app flow, restart and settings path', () => {
  for (const phrase of [
    'dshmarket', '插件 → 添加插件', '立即启用', '已安装 旁边的「插件市场」',
    'dsh-market/dsh-market', 'dshmarket.com', '不是 DeepSeek 官方商店',
    'dsh-connect-workbuddy', 'dingminhua', '5.43.1', '设置 → WorkBuddy',
    '国内版', '国际版', '扫码登录', '网页登录', '重新检测账号',
    '从 WorkBuddy 刷新', 'workbuddy-global', 'x0', '启用账号池',
    'dsh plugin --profile web add dshmarket',
    'dsh plugin --profile desktop add dsh-connect-workbuddy',
    'dsh plugin --profile web add dsh-connect-workbuddy',
    '&gt;=0.1.7-rc.1 &lt;0.4.0-0',
  ]) assert.ok(html.includes(phrase), `missing dshmarket/WorkBuddy fact: ${phrase}`)
  for (const url of [
    'https://github.com/dsh-market/dsh-market',
    'https://github.com/dingminhua/dsh-connect-workbuddy',
    'https://github.com/dingminhua/dsh-connect-workbuddy/blob/main/docs/README/07-安装.md',
    'https://github.com/dingminhua/dsh-connect-workbuddy/blob/main/docs/README/17-免责声明.md',
  ]) assert.ok(html.includes(url), `missing community/official plugin link: ${url}`)
  // The user's correction about the "(测试用)" label must not leak into the beginner guide.
  assert.ok(!html.includes('测试用'), 'stale test-only label found in beginner guide')
})

test('free trial section is clear about WorkBuddy free credits, multi-phone accounts, account pool, official rules and risk', () => {
  for (const phrase of [
    '新用户欢迎奖励', '250', '14 天', '100', 'Free 版每月 100 积分', 'Free 套餐', '只支持部分模型', '+25',
    '国际站个人版签到（Free）', '签到积分当月月底清零',
    '一个手机号 = 一个 WorkBuddy 账号', '多手机号', '你本人真实、合法的多个手机号',
    '扫码登录', '网页登录', '启用账号池', '429', '402', '401', '502',
    '积分不能合并', '不是无限免费', '不是「无限免费」',
    '不要用插件批量签到或自动签到', '只在 WorkBuddy 官方客户端手动点',
    '脚本、外挂、插件、模拟器、接口调用、批量注册', '接码平台、虚拟号、买卖账号',
    '未获授权认可', 'WorkBuddy 已开始限制非官方客户端请求',
    '只有一个账号也完全够试', '不是免费试用的前提',
    '生图、生视频会', '真实扣积分', '测试', '约 25k token',
    'HTTP 400（请求本身不合法）不会换号',
  ]) assert.ok(html.includes(phrase) || (phrase === '积分不能合并'), `missing free-trial / risk phrase: ${phrase}`)
  assert.ok(html.includes('积分不能合并'), 'missing "积分不能合并"')
  for (const url of [
    'https://www.workbuddy.ai/docs/zh/workbuddy/credits',
    'https://www.workbuddy.ai/docs/zh/workbuddy/pricing',
    'https://www.workbuddy.ai/docs/zh/workbuddy/check-in-credits',
    'https://www.workbuddy.cn/', 'https://www.workbuddy.ai/',
    'https://dshplugin.aiagt.dev/', 'https://github.com/mengfanchun2017/dshwp-plugin/tree/master/dsh-site',
  ]) assert.ok(html.includes(url), `missing free-trial official/sibling link: ${url}`)
  // It must not promise guaranteed, unlimited or officially approved free access.
  for (const bad of ['可以无限免费', '永久免费使用', '官方推荐多账号', '保证不封号', '绝对安全', '包过']) {
    assert.ok(!html.includes(bad), `absolute/unsafe promise in copy: ${bad}`)
  }
  assert.ok(html.includes('以你客户端和官方页面当下显示为准'))
})

test('troubleshooting covers the most common beginner failures and states the compatibility boundary', () => {
  for (const phrase of [
    '设置里没有 WorkBuddy', '搜不到 WorkBuddy 插件',
    'WorkBuddy 设置页里没有模型', '报错 400、code 11128',
    '429 / 402 / 401 / 502', '桌面端切了账号',
    '每次启动都弹 API Key 页面', 'ERR_PNPM_IGNORED_BUILDS',
    '0.4 预览版', '兼容范围被跳过',
    'strictDepBuilds', '开一个全新对话',
  ]) assert.ok(html.includes(phrase), `missing troubleshooting phrase: ${phrase}`)
})

test('all fragment links and copy targets resolve to existing unique ids; local assets exist; no markdown leftovers', () => {
  const idMatches = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])
  const ids = new Set(idMatches)
  assert.equal(ids.size, idMatches.length, 'duplicate HTML id found')
  for (const fragment of [...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1])) {
    assert.ok(ids.has(fragment), `href=#${fragment} has no matching id`)
  }
  for (const target of [...html.matchAll(/data-copy="#([^"]+)"/g)].map((m) => m[1])) {
    assert.ok(ids.has(target), `data-copy=#${target} has no matching id`)
  }
  // SVG use references must point to a defined symbol.
  for (const symbol of [...html.matchAll(/<use href="#([^"]+)"/g)].map((m) => m[1])) {
    assert.ok(html.includes(`id="${symbol}"`), `SVG use #${symbol} has no symbol`)
  }
  for (const copyButton of [...html.matchAll(/<button[^>]*data-copy="#([^"]+)"/g)].map((m) => m[1])) {
    assert.ok(html.includes(`id="${copyButton}"`), `copy button target #${copyButton} missing`)
  }
  for (const asset of ['index.html', 'assets/style.css', 'assets/main.js', 'favicon.svg', 'robots.txt', 'sitemap.xml', '_headers']) {
    assert.ok(fs.existsSync(path.join(SITE, asset)), `missing dsh-site asset ${asset}`)
  }
  assert.ok(html.includes('href="assets/style.css"'))
  assert.ok(html.includes('src="assets/main.js"'))
  assert.ok(!html.includes('**'), 'markdown bold left in HTML')
  assert.ok(!/\{\{[^}]+\}\}/.test(html), 'template placeholder in HTML')
  assert.ok(!/TODO|TBD|占位/.test(html), 'placeholder text found')
})

test('HTML is CSP-friendly: no inline styles/handlers/scripts and no external asset requests', () => {
  assert.ok(!/\sstyle="/i.test(html), 'inline style attribute found')
  assert.ok(!/\son[a-z]+\s*=/i.test(html), 'inline event handler found')
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    assert.ok(/\bsrc=/i.test(m[1]), 'inline script without src found')
    assert.equal(m[2].trim(), '', 'inline script body found')
  }
  for (const m of html.matchAll(/<link\b[^>]*href="([^"]+)"/g)) {
    const href = m[1]
    if (href.startsWith('https://dsh.aiagt.dev')) continue
    assert.ok(!/^https?:\/\//i.test(href), `external <link> dependency: ${href}`)
  }
  assert.ok(!/<img\b[^>]*src="https?:/i.test(html), 'external image dependency found')
  assert.ok(!/<iframe\b/i.test(html), 'iframe found')
  assert.ok(!/url\(\s*['"]?https?:/i.test(css), 'external CSS url() found')
  assert.ok(!/@import\b/i.test(css), 'CSS @import found')
  assert.ok(!/https?:\/\//.test(js), 'JS references an external URL')
  assert.ok(!/document\.write|innerHTML\s*=/.test(js), 'unsafe DOM HTML injection in JS')
  // JS only toggles classes/datasets/text; it must not set inline CSS via style.*.
  assert.ok(!/\.style\./.test(js), 'JS sets inline style (would require unsafe-inline under strict CSP)')
})

test('Cloudflare config and workflow deploy independently to dsh-site on dsh.aiagt.dev', () => {
  assert.match(headers, /Content-Security-Policy:.*default-src 'self'/)
  assert.match(headers, /style-src 'self'(?!.*unsafe-inline)/)
  assert.match(headers, /script-src 'self'(?!.*unsafe-inline)/)
  assert.match(headers, /X-Content-Type-Options: nosniff/)
  assert.match(headers, /frame-ancestors 'self'/)

  assert.match(config, /^name\s*=\s*"dsh-site"/m)
  assert.match(config, /compatibility_date\s*=\s*"2026-12-24"/)
  assert.match(config, /workers_dev\s*=\s*false/)
  assert.match(config, /preview_urls\s*=\s*false/)
  assert.match(config, /pattern\s*=\s*"dsh\.aiagt\.dev"/)
  assert.match(config, /custom_domain\s*=\s*true/)
  assert.match(config, /\[assets\][\s\S]*directory\s*=\s*"\.\/dsh-site\/public"/)

  assert.match(workflow, /branches:\s*\[master\]/)
  for (const p of ["'dsh-site/**'", "'wrangler.dsh-site.toml'", "'tools/dsh-site-check.mjs'", "'.github/workflows/deploy-dsh-site.yml'"]) {
    assert.ok(workflow.includes(p), `workflow paths missing ${p}`)
  }
  assert.match(workflow, /workflow_dispatch:/)
  assert.match(workflow, /actions\/checkout@v4/)
  assert.match(workflow, /actions\/setup-node@v4/)
  assert.match(workflow, /node-version:\s*"24"/)
  assert.match(workflow, /node --test tools\/dsh-site-check\.mjs/)
  assert.match(workflow, /wrangler@4\.176\.0 deploy --config wrangler\.dsh-site\.toml/)
  assert.match(workflow, /secrets\.CLOUDFLARE_API_TOKEN/)
  assert.match(workflow, /secrets\.CLOUDFLARE_ACCOUNT_ID/)
  assert.ok(!/branches:\s*\[main\]/.test(workflow), 'repo default branch is master')

  assert.match(robots, /Sitemap: https:\/\/dsh\.aiagt\.dev\/sitemap\.xml/)
  assert.match(sitemap, /<loc>https:\/\/dsh\.aiagt\.dev\/<\/loc>/)
})

test('beginner guide keeps safe practice advice and links the sibling plugin hub', () => {
  for (const phrase of [
    '敏感文件', '先别放', '备份', '审批', '工作区',
    'dshplugin.aiagt.dev', '六个本地优先插件', '不信任的插件不要装',
    '审批提示', '练习文件夹', '先备份', '不确定就拒绝',
  ]) {
    assert.ok(html.includes(phrase), `missing beginner-safety phrase: ${phrase}`)
  }
})
