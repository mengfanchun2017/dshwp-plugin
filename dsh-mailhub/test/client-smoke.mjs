import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const clientPath = path.join(ROOT, 'lib', 'client.js')

function loadClient(lang = 'zh', options = {}) {
  const source = fs.readFileSync(clientPath, 'utf8')
  const loaded = []
  const styles = []
  class FakeStyle {
    constructor() { this.textContent = ''; this.attrs = {} }
    setAttribute(k, v) { this.attrs[k] = v }
    remove() { this.removed = true }
  }
  const sandbox = {
    window: { __ModuleLoader__: { load(descriptor) { loaded.push(descriptor) } } },
    document: {
      head: { appendChild(el) { styles.push(el) } },
      createElement() { return new FakeStyle() },
    },
    fetch: async () => { throw new Error('network disabled in smoke') },
    URL, console, setTimeout, clearTimeout, setInterval, clearInterval,
  }
  vm.createContext(sandbox)
  vm.runInContext(source, sandbox, { filename: 'client.js' })
  assert.equal(loaded.length, 1)
  assert.equal(loaded[0].id, 'dsh-mailhub')
  const mod = loaded[0].factory(options.require || (() => ({})))
  assert.equal(mod.name, 'dsh-mailhub')
  assert.deepEqual(Array.from(mod.inject), ['slots', 'locale'])
  assert.equal(typeof mod.apply, 'function')
  assert.equal(typeof mod.__section, 'function')

  const dicts = new Map()
  const effects = []
  const registrations = []
  const ctx = {
    effect(fn, label) {
      const cleanup = fn()
      effects.push({ cleanup, label })
      return () => cleanup?.()
    },
    locale: {
      register(ns, code, dict) {
        assert.equal(ns, 'mailhub.settings')
        dicts.set(code, dict)
        return () => {}
      },
      bind(ns) {
        assert.equal(ns, 'mailhub.settings')
        return (key, params = {}) => {
          let text = (dicts.get(lang) || dicts.get('zh') || {})[key] ?? `${ns}:${key}`
          for (const [name, value] of Object.entries(params)) text = text.replaceAll(`{${name}}`, String(value))
          return text
        }
      },
      getLocale() { return { active: lang } },
    },
    slots: {
      inject(name, cb) {
        assert.equal(name, 'settings.section')
        return cb()
      },
      register(options, component) {
        registrations.push({ options, component })
        return () => {}
      },
    },
  }
  mod.apply(ctx)
  return { mod, ctx, dicts, effects, registrations, styles, source }
}

test('client loads, injects the right services, registers one settings.section, and injects scoped CSS', () => {
  const { mod, registrations, effects, styles, ctx } = loadClient('zh')
  assert.equal(registrations.length, 1)
  const reg = registrations[0]
  assert.equal(reg.options.name, 'settings.section')
  assert.equal(reg.options.id, 'mailhub')
  assert.equal(reg.options.order, 204)
  assert.equal(reg.options.locale, 'mailhub.settings')
  assert.equal(typeof reg.options.label, 'function')
  assert.equal(reg.options.label(), 'Mmailhub')
  assert.equal(reg.component, mod.__section)
  // Settings panel only — no sidebar duplicate.
  assert.equal(typeof ctx.slots.register, 'function')
  assert.equal(styles.length, 1)
  assert.equal(styles[0].attrs['data-dsh-mailhub'], '')
  assert.match(styles[0].textContent, /\.mh-wrap/)
  assert.match(styles[0].textContent, /\.mh-stats/)
  assert.match(styles[0].textContent, /\.mh-account/)
  assert.ok(effects.length >= 3)
  // Every cleanup must run without throwing.
  for (const item of effects) assert.doesNotThrow(() => item.cleanup?.())
  assert.equal(styles[0].removed, true)
})

test('factory requires React and the section renders its initial loading state (regression: React was null)', () => {
  const asked = []
  const fakeReact = {
    createElement(type, props, ...children) { return { type, props: props || {}, children } },
    useState(initial) { return [typeof initial === 'function' ? initial() : initial, () => {}] },
    useRef(initial) { return { current: initial } },
    useCallback(fn) { return fn },
    useEffect() { return undefined },
  }
  const { mod } = loadClient('zh', {
    require(name) {
      asked.push(name)
      if (name === 'react') return fakeReact
      throw new Error(`unexpected require: ${name}`)
    },
  })
  assert.deepEqual(asked, ['react'])
  const tree = mod.__section({ close() {} })
  const text = []
  const walk = (node) => {
    if (node == null) return
    if (Array.isArray(node)) { node.forEach(walk); return }
    if (typeof node === 'string' || typeof node === 'number') { text.push(String(node)); return }
    if (node.children) walk(node.children)
  }
  walk(tree)
  const all = text.join(' ')
  assert.match(all, /Mmailhub/)
  assert.match(all, /正在读取邮箱配置/)
})

test('zh/en locale sets match, have no duplicated source keys, and cover the stats/management panel', () => {
  const { dicts, source } = loadClient('zh')
  const zh = dicts.get('zh')
  const en = dicts.get('en')
  assert.ok(zh && en)
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort())
  for (const key of Object.keys(zh)) {
    const count = (source.match(new RegExp(`^\\s+${key}:`, 'gm')) || []).length
    assert.equal(count, 2, `${key} should appear exactly once in zh and once in en (got ${count})`)
    assert.equal(typeof zh[key], 'string')
    assert.ok(zh[key].trim().length > 0)
    assert.equal(typeof en[key], 'string')
    assert.ok(en[key].trim().length > 0)
  }
  for (const key of [
    'statTotal', 'statVerified', 'statDefault', 'statStorage', 'accountsTitle', 'emptyTitle',
    'actionVerify', 'actionDefault', 'actionEdit', 'actionRemove', 'confirmDelete',
    'add', 'refresh', 'usageTitle', 'usageNote', 'guideTitle', 'securityNote', 'verifyOk', 'verifyFail',
  ]) {
    assert.ok(key in zh, `missing zh key ${key}`)
    assert.ok(key in en, `missing en key ${key}`)
  }
  // No old mail163-only labels should remain in the new panel UI text.
  assert.ok(!JSON.stringify(zh).includes('163 邮箱本地'))
  assert.ok(!JSON.stringify(zh).includes('dsh-mail163'), 'legacy plugin wording must not appear in the settings panel')
  assert.ok(!JSON.stringify(en).includes('dsh-mail163'), 'legacy plugin wording must not appear in the English panel')
})

test('CSS uses only verified --dsw-alias-* color tokens (no --dsh-* colors, no fallback masking)', () => {
  const { styles } = loadClient('zh')
  const css = styles[0].textContent
  const tokens = [...css.matchAll(/var\((--[a-z0-9-]+)/g)].map((m) => m[1])
  assert.ok(tokens.length > 10)
  const allowed = new Set([
    '--dsw-alias-bg-base', '--dsw-alias-bg-layer-1', '--dsw-alias-bg-layer-2',
    '--dsw-alias-border-l1', '--dsw-alias-border-l2', '--dsw-alias-brand-primary',
    '--dsw-alias-button-primary-fill', '--dsw-alias-button-primary-hover',
    '--dsw-alias-interactive-bg-hover', '--dsw-alias-interactive-bg-hover-danger',
    '--dsw-alias-link', '--dsw-alias-label-primary-foreground', '--dsw-alias-label-primary',
    '--dsw-alias-label-secondary', '--dsw-alias-label-tertiary',
    '--dsw-alias-settings-card-fill', '--dsw-alias-settings-card-stroke',
    '--dsw-alias-state-error-primary', '--dsw-alias-state-success-primary', '--dsw-alias-state-warn-primary',
  ])
  for (const token of tokens) {
    assert.ok(allowed.has(token), `unexpected CSS token: ${token}`)
    assert.ok(token.startsWith('--dsw-alias-'), `non-alias token: ${token}`)
  }
  assert.ok(!css.includes('--dsh-'))
  assert.ok(!/var\(--dsw-alias-[^)]*,/.test(css), 'color tokens must not use fallbacks that hide typos')
  assert.ok(!css.includes('.mh-legacy'), 'legacy migration card styles must stay out of the settings panel')
  assert.match(css, /\.mh-primary\{[^}]*background:var\(--dsw-alias-button-primary-fill\)/, 'primary button must use the DSH button fill token')
  assert.match(css, /\.mh-primary:hover:not\(:disabled\)\{[^}]*--dsw-alias-button-primary-hover/, 'primary button hover must use the DSH button hover token')
})

test('panel text and routes cover stats, multi-account actions, authorization guidance and in-conversation usage hints', () => {
  const { source } = loadClient('zh')
  for (const route of ['/status', '/setup', '/verify', '/default', '/remove']) {
    assert.ok(source.includes(`'${route}'`), `missing API route ${route}`)
  }
  assert.ok(!source.includes('/migrate-legacy'), 'legacy migration UI must not be rendered in the settings panel')
  assert.ok(!source.includes('dsh-mail163'), 'legacy plugin wording must not be rendered in the settings panel')
  for (const phrase of ['Windows 凭据管理器', '授权码', '邮箱接好之后怎么用', '已配置邮箱', '默认邮箱', '验证', '设为默认', '编辑', '删除']) {
    assert.ok(source.includes(phrase), `missing panel text ${phrase}`)
  }
})

test('package manifest exposes client, locale, icon and dsh.bundle/dsh.client', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
  assert.equal(pkg.name, 'dsh-mailhub')
  assert.equal(pkg.exports['.'], './lib/index.js')
  assert.equal(pkg.exports['./client'], './lib/client.js')
  assert.equal(pkg.exports['./icon'], './icon.svg')
  assert.ok(pkg.exports['./locale/*.json'])
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(pkg.dsh.client.platform, 'web')
  assert.ok(pkg.files.includes('lib/client.js'))
  assert.ok(pkg.files.includes('lib/mailhub.py'))
  assert.ok(pkg.files.includes('providers.json'))
  assert.ok(pkg.files.includes('README.md'))
  assert.ok(pkg.files.includes('BOOTSTRAP.md'))
  assert.ok(pkg.files.includes('ADR.md'))
})