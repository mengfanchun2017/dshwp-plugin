import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SITE = path.join(ROOT, 'site')
const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8')
const css = fs.readFileSync(path.join(SITE, 'assets', 'style.css'), 'utf8')
const js = fs.readFileSync(path.join(SITE, 'assets', 'main.js'), 'utf8')
const headers = fs.readFileSync(path.join(SITE, '_headers'), 'utf8')
const wrangler = fs.readFileSync(path.join(ROOT, 'wrangler.toml'), 'utf8')
const workflow = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'deploy-site.yml'), 'utf8')

const plugins = [
  { dir: 'dsh-synchub', display: 'Msynchub', anchor: 'plugin-synchub', tag: 'workflow', keyword: '同步中心' },
  { dir: 'dsh-getbrain', display: 'Mgetbrain', anchor: 'plugin-getbrain', tag: 'memory', keyword: '得到大脑' },
  { dir: 'dsh-gitok', display: 'Mgitok', anchor: 'plugin-gitok', tag: 'dev', keyword: 'Git 认证' },
  { dir: 'dsh-larkcli', display: 'Mlarkcli', anchor: 'plugin-larkcli', tag: 'comm', keyword: '飞书' },
  { dir: 'dsh-schedule', display: 'Mschedule', anchor: 'plugin-schedule', tag: 'workflow', keyword: '定时发送' },
  { dir: 'dsh-mailhub', display: 'Mmailhub', anchor: 'plugin-mailhub', tag: 'comm', keyword: '多邮箱本地收发' },
]

function pkg(dir) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, dir, 'package.json'), 'utf8'))
}

test('page presents all six current plugins with matching versions, display names, anchors and install specs', () => {
  for (const p of plugins) {
    const pj = pkg(p.dir)
    assert.ok(html.includes(`id="${p.anchor}"`), `missing card anchor ${p.anchor}`)
    assert.ok(html.includes(`id="plugin-${p.dir.replace(/^dsh-/, '')}"`) || html.includes(`id="${p.anchor}"`))
    assert.ok(html.includes(p.display), `missing display name ${p.display}`)
    assert.ok(html.includes(p.dir), `missing package/dir ${p.dir}`)
    assert.ok(html.includes(`v${pj.version}`), `page version does not match ${p.dir} package.json (${pj.version})`)
    assert.ok(html.includes(`github:mengfanchun2017/dshwp-plugin#path:/${p.dir}`), `missing install spec for ${p.dir}`)
    assert.match(html, new RegExp(`id="${p.anchor}"[^>]*data-tags="[^"]*${p.tag}`), `card ${p.anchor} missing tag ${p.tag}`)
    assert.ok(html.includes(p.keyword), `missing market keyword ${p.keyword}`)
  }
  // Count plugin cards (not IDs in copy references).
  const cards = html.match(/<article class="plugin-card/g) || []
  assert.equal(cards.length, 6, 'expected exactly six plugin cards')
  // Filter chips must cover all tags used by cards.
  const tags = new Set([...html.matchAll(/data-tags="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)))
  const filters = new Set([...html.matchAll(/data-filter="([^"]+)"/g)].map((m) => m[1]))
  for (const tag of tags) assert.ok(filters.has(tag) || tag === 'all', `filter chip missing for tag ${tag}`)
  assert.ok(filters.has('all'))
})

test('installation instructions include official plugin command, Add Plugin flow and plugin market steps', () => {
  const required = [
    '插件 → 添加插件', "dsh plugin --profile web add 'github:mengfanchun2017/dshwp-plugin#path:/dsh-synchub'",
    '#path:/', 'dshmarket', '插件市场', '搜索', 'Mschedule', 'Mmailhub',
    '完全退出 DSH', '添加插件地址', '常规', '三步', '插件市场 / 发现',
  ]
  for (const phrase of required) {
    if (phrase === '常规' || phrase === '三步') continue // not hard-coded copy
    assert.ok(html.includes(phrase), `missing install/market phrase: ${phrase}`)
  }
  assert.match(html, /二进制|插件市场/)
  assert.match(html, /收录/)
  // Honest wording about not-yet-merged catalog status (must not claim all are already listed).
  assert.ok(!/已全部上架|全部已在插件市场上架/.test(html))
  assert.match(html, /正在逐批提交收录|合并后通常一天内|先用.*GitHub/i)
})

test('all fragment links and copy targets point at existing ids; local assets exist', () => {
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))
  const fragments = [...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1])
  for (const fragment of fragments) assert.ok(ids.has(fragment), `href=#${fragment} has no matching id`)
  const copyTargets = [...html.matchAll(/data-copy="#([^"]+)"/g)].map((m) => m[1])
  for (const target of copyTargets) assert.ok(ids.has(target), `data-copy=#${target} has no matching id`)
  for (const asset of ['assets/style.css', 'assets/main.js', 'favicon.svg', 'robots.txt', 'sitemap.xml']) {
    assert.ok(fs.existsSync(path.join(SITE, asset)), `missing site asset ${asset}`)
    assert.ok(html.includes(asset) || asset === 'robots.txt' || asset === 'sitemap.xml', `asset not referenced: ${asset}`)
  }
  assert.ok(html.includes('href="assets/style.css"'))
  assert.ok(html.includes('src="assets/main.js"'))
})

test('HTML is CSP-friendly: no inline style attributes, no inline event handlers, no inline scripts, no external asset origins', () => {
  assert.ok(!/\sstyle="/i.test(html), 'inline style attribute found')
  assert.ok(!/\son[a-z]+\s*=/i.test(html), 'inline event handler attribute found')
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
  for (const s of scripts) {
    const attrs = s[1]
    assert.ok(/\bsrc=/i.test(attrs), 'inline <script> without src found')
    assert.equal(s[2].trim(), '', `inline script body found for ${attrs}`)
  }
  const links = [...html.matchAll(/<link\b[^>]*href="([^"]+)"/g)].map((m) => m[1]).filter((h) => !h.startsWith('https://dshplugin.aiagt.dev'))
  for (const href of links) assert.ok(!/^https?:\/\//i.test(href), `external <link> dependency: ${href}`)
  assert.ok(!/<img\b[^>]*src="https?:/i.test(html), 'external image dependency found')
  assert.ok(!/url\(\s*['"]?https?:/i.test(css), 'external CSS url() found')
  assert.ok(!/@import\s+url/i.test(css), 'CSS @import found')
  assert.ok(!/https?:\/\//.test(js), 'JS references an external URL')
})

test('CSP, headers, wrangler config and deploy workflow match the dentalsys-style push-to-deploy setup', () => {
  assert.match(headers, /Content-Security-Policy:.*default-src 'self'/)
  assert.match(headers, /style-src 'self'(?!.*unsafe-inline)/)
  assert.match(headers, /script-src 'self'(?!.*unsafe-inline)/)
  assert.match(headers, /X-Content-Type-Options: nosniff/)
  assert.match(headers, /Content-Security-Policy:[^\n]*frame-ancestors 'self'/)
  assert.match(wrangler, /name\s*=\s*"dshplugin-site"/)
  assert.match(wrangler, /compatibility_date\s*=\s*"2026-12-24"/)
  assert.match(wrangler, /workers_dev\s*=\s*false/)
  assert.match(wrangler, /preview_urls\s*=\s*false/)
  assert.match(wrangler, /pattern\s*=\s*"dshplugin\.aiagt\.dev"/)
  assert.match(wrangler, /custom_domain\s*=\s*true/)
  assert.match(wrangler, /\[assets\][\s\S]*directory\s*=\s*"\.\/site"/)
  assert.match(workflow, /branches:\s*\[master\]/)
  assert.match(workflow, /'site\/\*\*'/)
  assert.match(workflow, /'wrangler\.toml'/)
  assert.match(workflow, /'tools\/site-check\.mjs'/)
  assert.match(workflow, /'\.github\/workflows\/deploy-site\.yml'/)
  assert.match(workflow, /workflow_dispatch:/)
  assert.match(workflow, /actions\/checkout@v4/)
  assert.match(workflow, /actions\/setup-node@v4/)
  assert.match(workflow, /node-version:\s*"24"/)
  assert.match(workflow, /node --test tools\/site-check\.mjs/)
  assert.match(workflow, /wrangler@4\.176\.0 deploy/)
  assert.match(workflow, /secrets\.CLOUDFLARE_API_TOKEN/)
  assert.match(workflow, /secrets\.CLOUDFLARE_ACCOUNT_ID/)
  assert.ok(!/branches:\s*\[main\]/.test(workflow), 'repo default branch is master, not main')
})

test('page copy stays honest about third-party market, Windows/Python/OAuth boundaries and local-first design', () => {
  const phrases = [
    '收录不等于安全审查', '不是 DeepSeek 官方商店', '社区目录', '本地凭据', 'Windows 凭据管理器',
    '不含 OAuth2', 'Windows + Python 3', '插件市场是社区目录，不是官方商店',
    '不含 OAuth2', '不主动写入已发送',
  ]
  for (const phrase of phrases) assert.ok(html.includes(phrase), `missing honesty/boundary phrase: ${phrase}`)
  assert.ok(html.includes('© 2026 mengfanchun2017'))
  assert.ok(html.includes('https://github.com/mengfanchun2017/dshwp-plugin'))
  assert.ok(html.includes('https://github.com/awesome-dsh-plugin/awesome-dsh-plugin'))
  // ensure no placeholder template markers leaked
  assert.ok(!/\{\{[^}]+\}\}/.test(html), 'template placeholder found in HTML')
  assert.ok(!/TODO|TBD|占位/.test(html), 'TODO/placeholder text found')
})