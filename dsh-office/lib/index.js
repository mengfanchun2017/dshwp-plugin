/**
 * dsh-office — Host half.
 *
 * PPT / 演示文稿生产工具链的宿主插件：
 *   - 前置条件体检（Python/Pillow/python-pptx、lark-cli、WSL+OfficeCLI、PowerPoint/WPS）
 *   - 样式预设（主题 + 字号阶梯）
 *   - SML 静态检查（越界、字号、中英文空格、编号列表）
 *   - 本地 PPTX 质检（python-pptx）与 PowerPoint/WPS 兼容字体归一化
 *   - 图片加工（裁剪/去白边/HEIC→JPG/拼长图/HTML→PNG）
 *   - 飞书 Slides/Docs 桥（调用 lark-cli：读 SML、整页更新、加页、传图、导出 PPTX）
 *   - OfficeCLI 桥（WSL 里的 officecli，原生 OpenXML 生成/编辑 docx/xlsx/pptx）
 *
 * 个人产物默认写到 C:\vibefiles（可用 config.outputDir 覆盖），不写进插件仓库。
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { THEMES, TYPOGRAPHY, LINT_DEFAULTS, CANVAS, FONT } from './style.js'

export const name = 'dsh-office'
export const inject = ['tools', 'skills']

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const PY_QA = path.join(ROOT, 'py', 'pptx_qa.py')
const PY_IMG = path.join(ROOT, 'py', 'imgkit.py')
const PY_BUILD = path.join(ROOT, 'py', 'office_build.py')

function unwrap(value) {
  let cur = value
  for (let i = 0; i < 4 && cur != null; i++) {
    if (typeof cur === 'object' && typeof cur.get === 'function') {
      try { cur = cur.get() } catch { break }
    } else break
  }
  return cur
}
function cfg(config, key, fallback) {
  try {
    const v = unwrap(config?.[key])
    return v === undefined || v === null || v === '' ? fallback : v
  } catch { return fallback }
}

function outputDir(config) {
  const d = String(cfg(config, 'outputDir', '') || process.env.DSH_PPTX_OUTPUT_DIR || 'C:\\vibefiles')
  return path.resolve(d)
}
function resolveOut(config, p) {
  if (!p) return outputDir(config)
  return path.isAbsolute(String(p)) ? String(p) : path.join(outputDir(config), String(p))
}
function ensureDir(dir) {
  try { fs.mkdirSync(dir, { recursive: true }); return true } catch { return false }
}

function pythonCandidates(config) {
  const list = []
  const c = cfg(config, 'pythonPath', '')
  if (c) list.push(String(c))
  if (process.env.DSH_PPTX_PYTHON) list.push(process.env.DSH_PPTX_PYTHON)
  const home = os.homedir()
  list.push(path.join(home, '.dsh', 'dsh-runtimes', 'dsh-primary-runtime', 'dependencies', 'python', 'python.exe'))
  list.push('python')
  return list
}
function resolvePython(config) {
  for (const p of pythonCandidates(config)) {
    if (!path.isAbsolute(p)) return p // PATH 里的命令交给 spawn 解析
    if (fs.existsSync(p)) return p
  }
  return 'python'
}

function larkCandidates(config) {
  const list = []
  const c = cfg(config, 'larkCliPath', '')
  if (c) list.push(String(c))
  if (process.env.DSH_PPTX_LARK_CLI) list.push(process.env.DSH_PPTX_LARK_CLI)
  // 同仓库的 dsh-larkcli 自带二进制
  list.push(path.join(ROOT, '..', 'dsh-larkcli', 'lark-cli-win', 'lark-cli.exe'))
  list.push('lark-cli')
  return list
}
function resolveLark(config) {
  for (const p of larkCandidates(config)) {
    if (!path.isAbsolute(p)) return p
    if (fs.existsSync(p)) return p
  }
  return 'lark-cli'
}
function resolveLarkConfigDir(config) {
  const c = cfg(config, 'larkConfigDir', '') || process.env.LARKSUITE_CLI_CONFIG_DIR || ''
  if (c) return String(c)
  // 约定：dsh-larkcli 的账户目录在本仓库同级的 data-larkcli/accounts/<name>
  const base = path.resolve(ROOT, '..', '..', 'data-larkcli', 'accounts')
  for (const n of ['work', 'default']) {
    const p = path.join(base, n)
    if (fs.existsSync(p)) return p
  }
  return ''
}
function larkEnv(config) {
  const env = { ...process.env, LARKSUITE_CLI_NO_UPDATE_CHECK: '1', NO_COLOR: '1' }
  const dir = resolveLarkConfigDir(config)
  if (dir) env.LARKSUITE_CLI_CONFIG_DIR = dir
  return env
}

function runProcess(cmd, args, options = {}) {
  const { cwd, env, input, timeoutMs = 60_000 } = options
  return new Promise((resolve) => {
    let child
    try {
      child = spawn(cmd, args, { cwd, env: env || process.env, windowsHide: true, shell: false })
    } catch (err) {
      resolve({ ok: false, code: -1, stdout: '', stderr: '', error: err.message })
      return
    }
    let stdout = '', stderr = ''
    const cap = 2_000_000
    child.stdout?.on('data', (d) => { if (stdout.length < cap) stdout += d.toString('utf8') })
    child.stderr?.on('data', (d) => { if (stderr.length < cap) stderr += d.toString('utf8') })
    let done = false
    const timer = setTimeout(() => {
      if (done) return
      try { child.kill() } catch {}
      done = true
      resolve({ ok: false, code: -2, stdout, stderr, error: `timeout after ${timeoutMs}ms` })
    }, timeoutMs)
    child.on('error', (err) => {
      if (done) return
      done = true; clearTimeout(timer)
      resolve({ ok: false, code: -1, stdout, stderr, error: err.message })
    })
    child.on('close', (code) => {
      if (done) return
      done = true; clearTimeout(timer)
      resolve({ ok: code === 0, code, stdout, stderr })
    })
    if (input !== undefined) {
      try { child.stdin.write(String(input)); child.stdin.end() } catch {}
    } else {
      try { child.stdin.end() } catch {}
    }
  })
}

async function runPython(config, args, options = {}) {
  return runProcess(resolvePython(config), args, { cwd: options.cwd || outputDir(config), env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' }, input: options.input, timeoutMs: options.timeoutMs || 90_000 })
}

function textOutput() {
  return { schema: { type: 'string' }, render(_args, value) { return [{ type: 'text', text: String(value) }] } }
}
function jsonText(v) { return JSON.stringify(v, null, 2) }
function parseJsonOut(text) {
  const t = String(text || '').trim()
  try { return JSON.parse(t) } catch { return null }
}

function shQuote(s) {
  return "'" + String(s).replace(/'/g, "'\\''") + "'"
}
function officecliScript(args) {
  // 注意：wsl.exe 执行 `bash -lc script 额外参数` 时会丢掉额外参数，所以把参数自行 shell-quote 成一条命令（不用 shell 变量拼接）。
  const quoted = args.map(shQuote).join(' ')
  return `export PATH="$HOME/.local/bin:$PATH"; exec officecli ${quoted}`
}
function officecliArgs(config, args) {
  const distro = String(cfg(config, 'wslDistro', 'claude'))
  return ['-d', distro, '--', 'bash', '-lc', officecliScript(args)]
}
async function runOfficecli(config, args, timeoutMs = 120_000) {
  if (process.platform !== 'win32') {
    return runProcess('bash', ['-lc', officecliScript(args)], { timeoutMs })
  }
  return runProcess('wsl.exe', officecliArgs(config, args), { timeoutMs })
}

/** 把用户给的字符串里反引号/引号去掉的简单防护：不用于 shell，所有调用都是 args 数组 */
function strList(v) {
  if (!Array.isArray(v)) return []
  return v.map(x => String(x))
}

function firstLine(s) { return String(s || '').trim().split(/\r?\n/)[0] || '' }


function safeSlug(s) {
  return String(s).replace(/[\\/:*?"<>|\r\n\t]+/g, '_').replace(/\s+/g, '-').replace(/^[._]+|[._]+$/g, '').slice(0, 60) || 'doc'
}

/**
 * 注册随插件走的技能（skills/dsh-office/SKILL.md）。
 * 与 dsh-larkcli 相同的注册方式：provider 提供 list/get；resourceBase opaque 说明文档就在插件包里。
 */
function registerOfficeSkill(ctx) {
  const entry = path.join(ROOT, 'skills', 'dsh-office', 'SKILL.md')
  let raw = ''
  try { raw = fs.readFileSync(entry, 'utf8') } catch { ctx.logger?.warn?.(`dsh-office: skill file missing: ${entry}`); return }
  const m = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(raw)
  if (!m) { ctx.logger?.warn?.('dsh-office: SKILL.md has no frontmatter'); return }
  const block = m[1]
  const nameM = /^name:\s*(.+)$/m.exec(block)
  const descM = /^description:\s*["']?([\s\S]*?)["']?\s*$/m.exec(block)
  const skillName = nameM ? nameM[1].trim() : ''
  const description = descM ? descM[1].trim() : ''
  if (!skillName || !description) { ctx.logger?.warn?.('dsh-office: SKILL.md needs name and description'); return }
  const content = raw.slice(m[0].length).trim()
  const candidate = {
    name: skillName,
    description,
    invocation: { modelInvocable: true, userInvocable: true },
    provider: 'dsh-office',
    source: 'bundled',
    rank: 100,
    locator: entry,
    resourceBase: { kind: 'opaque', description: '插件自带技能文档，与 dsh-office 工具配套使用。' },
  }
  ctx.skills.registerProvider(() => ({
    name: 'dsh-office',
    list: () => Promise.resolve([candidate]),
    get: (picked) => {
      const id = typeof picked === 'string' ? picked : (picked && picked.name)
      if (id !== skillName) return Promise.reject(new Error(`unknown skill: ${String(id)}`))
      const { rank: _r, locator: _l, ...summary } = candidate
      return Promise.resolve({ ...summary, content })
    },
  }))
}

export function apply(ctx, config) {
  try { if (ctx.skills) registerOfficeSkill(ctx) } catch (e) { ctx.logger?.warn?.(`dsh-office: skill registration skipped: ${e.message}`) }
  const register = (definition, label) => ctx.effect(() => ctx.tools.register(definition), `office: ${label}`)

  // ------------------------------------------------------------------ doctor
  register({
    name: 'office_doctor',
    description: '检查制作 PPT / 编辑 Office 文件所需的前置条件：Python 与 Pillow/python-pptx/pillow-heif、lark-cli（飞书）、WSL 里的 OfficeCLI、本机 PowerPoint/WPS、输出目录。返回每项是否就绪、缺什么、怎么装。做任何 PPT 任务前先调用；有未就绪项时按返回的 fix 提示用户或自行安装。',
    parameters: { type: 'object', additionalProperties: false, properties: {} },
    output: textOutput(),
    timeoutMs: 120_000,
    async execute() {
      const items = []
      const add = (id, label, ok, detail, fix, required = true) => items.push({ id, label, ok: !!ok, required, detail, ...(ok ? {} : { fix }) })
      // 1. python
      let pyVer = await runProcess(resolvePython(config), ['--version'], { timeoutMs: 10_000 })
      add('python', 'Python 解释器', pyVer.ok, firstLine(pyVer.stdout || pyVer.stderr || pyVer.error), '安装 Python 3.10+，或在插件 config.pythonPath 指定 python.exe 绝对路径')
      // 2. libs
      const libs = await runPython(config, ['-c', 'import json,PIL,pptx;print(json.dumps({"pillow":PIL.__version__,"pptx":pptx.__version__}))'])
      const libInfo = parseJsonOut(libs.stdout)
      add('python-pptx', 'python-pptx + Pillow', libs.ok && !!libInfo, libs.ok ? `Pillow ${libInfo?.pillow} / python-pptx ${libInfo?.pptx}` : firstLine(libs.stderr || libs.error), '运行：python -m pip install python-pptx Pillow')
      const docxLib = await runPython(config, ['-c', 'import docx;print(getattr(docx,"__version__","ok"))'])
      add('python-docx', 'python-docx（本地 DOCX 生成）', docxLib.ok, docxLib.ok ? 'python-docx ' + firstLine(docxLib.stdout) : firstLine(docxLib.stderr || docxLib.error), '运行：python -m pip install python-docx')
      const heif = await runPython(config, ['-c', 'import pillow_heif;print(getattr(pillow_heif,"__version__","ok"))'])
      add('pillow-heif', 'pillow-heif（HEIC 照片，可选）', heif.ok, heif.ok ? firstLine(heif.stdout) : firstLine(heif.stderr || heif.error), '运行：python -m pip install pillow-heif', false)
      // 3. lark-cli
      const lark = resolveLark(config)
      const larkVer = await runProcess(lark, ['--version'], { timeoutMs: 10_000 })
      add('lark-cli', 'lark-cli（飞书 Slides/Docs，可选）', larkVer.ok, larkVer.ok ? `${lark} · ${firstLine(larkVer.stdout)}` : `${lark} · ${firstLine(larkVer.stderr || larkVer.error)}`, '在 DSH 安装 dsh-larkcli 插件，或下载 lark-cli.exe 后在 config.larkCliPath 指定；飞书输出前还需在 config.larkConfigDir 指向已登录账户目录', false)
      const larkDir = resolveLarkConfigDir(config)
      if (larkDir) add('lark-config', 'lark-cli 账户配置目录', fs.existsSync(String(larkDir)), String(larkDir), '检查 config.larkConfigDir 是否指向 C:\\dsh\\data-larkcli\\accounts\\<账户名>', false)
      // 4. wsl + officecli
      const oc = await runOfficecli(config, ['--version'], 25_000)
      add('officecli', 'WSL OfficeCLI（本地 docx/xlsx/pptx 生成与编辑，可选）', oc.ok, oc.ok ? firstLine(oc.stdout || oc.stderr) : firstLine(oc.stderr || oc.error || 'wsl 不可用'), `在 WSL 发行版 ${cfg(config, 'wslDistro', 'claude')} 里运行：curl -fsSL https://d.officecli.ai/install.sh | bash（.NET 应用，缺 libicu 时报 ICU 错误；可 export DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1 绕过）`, false)
      // 5. apps
      const home = os.homedir()
      const ppt = path.join(home, 'AppData', 'Local', 'Programs', 'Microsoft Office') // placeholder not used
      void ppt
      const powerpnt = [
        'C:\\Program Files\\Microsoft Office\\Root\\Office16\\POWERPNT.EXE',
        'C:\\Program Files (x86)\\Microsoft Office\\Root\\Office16\\POWERPNT.EXE',
      ].find(p => fs.existsSync(p))
      add('powerpoint', 'Microsoft PowerPoint（本地打开/预览，可选）', !!powerpnt, powerpnt || '未检测到（脚本化质检不依赖它）', '安装 Microsoft Office 即可在 PowerPoint 中打开导出的 .pptx', false)
      const wpsCands = [
        path.join(home, 'AppData', 'Local', 'Kingsoft', 'WPS Office'),
        'C:\\Program Files\\Kingsoft\\WPS Office', 'C:\\Program Files (x86)\\Kingsoft\\WPS Office',
      ]
      const wps = wpsCands.find(p => fs.existsSync(p))
      add('wps', 'WPS Office（兼容性验证用，可选）', !!wps, wps || '本机未检测到 WPS（WPS 无公开命令行，编辑走 GUI）', '如需验证 WPS 打开效果，请安装 WPS；插件只对 .pptx 做 OOXML 层兼容处理，不假设 WPS 存在', false)
      // 6. output dir
      const outDir = outputDir(config)
      const mk = ensureDir(outDir)
      add('outputDir', '输出目录（个人产物，不入插件仓库）', mk, outDir, '无写权限时把 config.outputDir 改到可写目录（默认 C:\\vibefiles）')
      const requiredOk = items.filter(i => i.required).every(i => i.ok)
      const missing = items.filter(i => !i.ok)
      return jsonText({
        ok: requiredOk,
        ready: requiredOk ? (missing.length === 0 ? 'all-ready' : 'core-ready-optional-missing') : 'not-ready',
        summary: requiredOk ? (missing.length ? `核心就绪；可选未装：${missing.map(i => i.id).join(', ')}` : '全部就绪') : `缺少必需组件：${missing.filter(i => i.required).map(i => i.id).join(', ')}`,
        items,
        note: '必装（required:true）只有 Python + python-pptx + Pillow 与可写输出目录；lark-cli、OfficeCLI、PowerPoint、WPS 都是可选能力，缺时对应工具会返回安装提示。',
      })
    },
    isConcurrencySafe: () => true,
  }, 'doctor')

  // --------------------------------------------------------------- style list
  register({
    name: 'office_style_list',
    description: '列出可用的演示文稿样式：6+1 套配色主题（navy 原稿风 / midnight-executive / coral-energy / forest-moss / charcoal-minimal / ocean-gradient / academic-navy）与 3 档字号阶梯（standard / large ×1.25 / projection ×1.4），以及默认版面与 lint 阈值。做 PPT 前用它选样式。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: { include: { type: 'string', enum: ['all', 'themes', 'typography', 'rules'], description: '只返回某一部分，默认 all' } },
    },
    output: textOutput(), timeoutMs: 10_000,
    async execute(args) {
      const inc = args?.include || 'all'
      const out = {}
      if (inc === 'all' || inc === 'themes') out.themes = Object.values(THEMES).map(t => ({ id: t.id, label: t.label, useFor: t.useFor, primary: t.primary, panel: t.panel }))
      if (inc === 'all' || inc === 'typography') out.typography = TYPOGRAPHY
      if (inc === 'all' || inc === 'rules') out.rules = { canvas: CANVAS, lintDefaults: LINT_DEFAULTS, font: FONT, hints: ['标题 22pt（大字版 ×1.25）；正文不小于 8pt；脚注不小于 6.4pt', '中文与英文/数字之间不加 ASCII 空格', '有序列表用零填充手写编号（01. 02. …），不用自动 list=…', '图片只用 file_token 或 @本地路径，不用 http(s) 外链'] }
      return jsonText(out)
    },
    isConcurrencySafe: () => true,
  }, 'style_list')

  // ------------------------------------------------------------------ lint SML
  register({
    name: 'office_lint_sml',
    description: '对飞书 Slides SML XML（单页 <slide> 或整份 <presentation>）做版式静态检查：元素越界（960×540）、字号过小、<content> 缺 fontSize、缺几何属性、外链图片、中文与英文/数字间多余空格、自动编号列表与未零填充/不连续编号。传 path（本地 SML 文件）或 xml 字符串。返回 JSON：ok/errors/warnings/issues/stats。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        path: { type: 'string', description: 'SML XML 文件路径（相对路径相对 config.outputDir）' },
        xml: { type: 'string', description: '直接传 SML XML 文本（与 path 二选一）' },
        warnFont: { type: 'number', description: '可选：低于此字号记 warning，默认 7.0' },
        minFont: { type: 'number', description: '可选：低于此字号记 error，默认 6.4' },
      },
    },
    output: textOutput(), timeoutMs: 20_000,
    async execute(args) {
      try {
        let xml = args?.xml
        if (!xml) {
          if (!args?.path) return jsonText({ ok: false, error: '需要 path 或 xml' })
          const p = resolveOut(config, args.path)
          if (!fs.existsSync(p)) return jsonText({ ok: false, error: `文件不存在：${p}` })
          xml = fs.readFileSync(p, 'utf8')
        }
        const { lintSml } = await import('./style.js')
        const res = lintSml(xml, { ...(args?.warnFont ? { warnFont: args.warnFont } : {}), ...(args?.minFont ? { minFont: args.minFont } : {}) })
        return jsonText(res)
      } catch (err) {
        return jsonText({ ok: false, error: err.message })
      }
    },
    isConcurrencySafe: () => true,
  }, 'lint_sml')

  // -------------------------------------------------------------- layout report
  register({
    name: 'office_layout_report',
    description: '用 python-pptx 检查本地 .pptx 的版式与兼容性：页数、每页形状/图片/字符数、越界、文本框与图片之间重叠、字体与字号分布、过小字号（<9pt）数量、每个 run 是否缺 a:ea 字体声明（PowerPoint/WPS 字体回退风险）。不依赖 Office；只读。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        path: { type: 'string', description: '.pptx 路径（相对路径相对 outputDir）' },
        maxOverlap: { type: 'number', description: '重叠面积占比阈值，默认 0.35' },
      },
      required: ['path'],
    },
    output: textOutput(), timeoutMs: 90_000,
    async execute(args) {
      const p = resolveOut(config, args?.path)
      const r = await runPython(config, [PY_QA, 'inspect', p, '--max-overlap', String(args?.maxOverlap ?? 0.35)])
      const parsed = parseJsonOut(r.stdout)
      if (parsed) return jsonText(parsed)
      return jsonText({ ok: false, error: firstLine(r.stderr || r.error || 'no output'), hint: '先运行 office_doctor 检查 Python 与 python-pptx 是否就绪' })
    },
    isConcurrencySafe: () => true,
  }, 'layout_report')

  // ----------------------------------------------------------- normalize fonts
  register({
    name: 'office_normalize_fonts',
    description: '把 .pptx 里所有文本 run 的字体统一并显式写入 a:latin / a:ea / a:cs（默认 Microsoft YaHei），消除“继承主题字体”导致的 PowerPoint 与 WPS 表现不一致。默认输出新文件（<名>-normalized.pptx 到 outputDir），不覆盖输入。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        path: { type: 'string', description: '输入 .pptx 路径' },
        out: { type: 'string', description: '可选：输出路径（默认 outputDir 下 <名>-normalized.pptx）' },
        font: { type: 'string', description: '目标字体，默认 Microsoft YaHei' },
      },
      required: ['path'],
    },
    output: textOutput(), timeoutMs: 120_000,
    async execute(args) {
      try {
        const inPath = resolveOut(config, args?.path)
        if (!fs.existsSync(inPath)) return jsonText({ ok: false, error: `文件不存在：${inPath}` })
        const outPath = args?.out ? resolveOut(config, args.out) : path.join(outputDir(config), path.basename(inPath).replace(/\.pptx$/i, '') + '-normalized.pptx')
        ensureDir(path.dirname(outPath))
        const r = await runPython(config, [PY_QA, 'normalize', inPath, '--out', outPath, '--font', String(args?.font || FONT)])
        const parsed = parseJsonOut(r.stdout)
        return parsed ? jsonText(parsed) : jsonText({ ok: false, error: firstLine(r.stderr || r.error || 'no output') })
      } catch (err) { return jsonText({ ok: false, error: err.message }) }
    },
    isConcurrencySafe: () => false,
  }, 'normalize_fonts')

  // ------------------------------------------------------------------ image kit
  register({
    name: 'office_image',
    description: '图片加工（Pillow）。op 与 spec：info{input}；trim{input,output,threshold?,pad?} 去白边；crop{input,output,box:[x0,y0,x1,y1] 像素}；resize{input,output,width}；heic2jpg{input,output,maxWidth?}；stack{inputs:[...],output,width?,gap?,bg?,direction?} 拼长图；html2png{html:文本或文件,output,width?,height?,scale?}。相对路径相对 outputDir。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        op: { type: 'string', enum: ['info', 'trim', 'crop', 'resize', 'heic2jpg', 'stack', 'html2png'] },
        spec: { type: 'object', description: '该 op 的参数（input/output/box/inputs 等）', additionalProperties: true },
      },
      required: ['op', 'spec'],
    },
    output: textOutput(), timeoutMs: 120_000,
    async execute(args) {
      try {
        ensureDir(outputDir(config))
        const spec = { ...(args?.spec || {}), op: args?.op }
        const r = await runPython(config, [PY_IMG], { input: JSON.stringify(spec), timeoutMs: 110_000 })
        const parsed = parseJsonOut(r.stdout)
        return parsed ? jsonText(parsed) : jsonText({ ok: false, error: firstLine(r.stderr || r.error || 'no output'), hint: '先运行 office_doctor 检查 Python/Pillow 是否就绪' })
      } catch (err) { return jsonText({ ok: false, error: err.message }) }
    },
    isConcurrencySafe: () => false,
  }, 'image')

  // -------------------------------------------------------------- feishu bridge
  register({
    name: 'office_feishu_slides',
    description: '飞书 PPT/文档桥（调用 lark-cli，需先 office_doctor 确认可用）。action：xml_get{presentation,slide_id?,output?} 读整份或单页 SML；slide_update{presentation,slide_id,xml_path} 整页写回；slide_add{presentation,xml_path,before_slide_id?} 追加页面；media_upload{presentation,file} 上传图片拿 file_token；export_pptx{presentation,dir?,name?} 导出 PPTX 到本地；doc_fetch{doc} 读云文档为 Markdown。presentation 可传 wiki URL、/slides/ URL 或 token。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        action: { type: 'string', enum: ['xml_get', 'slide_update', 'slide_add', 'media_upload', 'export_pptx', 'doc_fetch'] },
        presentation: { type: 'string', description: '演示文稿 wiki URL / slides URL / token' },
        slide_id: { type: 'string', description: 'xml_get 可选；slide_update 必填' },
        xml_path: { type: 'string', description: 'slide_update / slide_add 的本地 <slide> XML 文件' },
        before_slide_id: { type: 'string', description: 'slide_add 可选：插到该页之前' },
        output: { type: 'string', description: 'xml_get 可选：保存到本地文件' },
        file: { type: 'string', description: 'media_upload：本地图片路径' },
        dir: { type: 'string', description: 'export_pptx 可选：输出目录（相对 outputDir 或绝对）' },
        name: { type: 'string', description: 'export_pptx 可选：文件名（不含扩展名）' },
        doc: { type: 'string', description: 'doc_fetch：飞书文档 URL 或 token' },
        configDir: { type: 'string', description: '可选：指定 lark-cli 账户配置目录（多账户时用）' },
      },
      required: ['action'],
    },
    output: textOutput(), timeoutMs: 240_000,
    async execute(args) {
      const lark = resolveLark(config)
      const env = larkEnv(config)
      if (args?.configDir) env.LARKSUITE_CLI_CONFIG_DIR = String(args.configDir)
      const a = args || {}
      ensureDir(outputDir(config))
      let cwd = outputDir(config)
      let argv = []
      try {
        switch (a.action) {
          case 'xml_get': {
            if (!a.presentation) throw new Error('xml_get 需要 presentation')
            argv = ['slides', '+xml-get', '--as', 'user', '--presentation', String(a.presentation)]
            if (a.slide_id) argv.push('--slide-id', String(a.slide_id))
            if (a.output) {
              const out = resolveOut(config, a.output)
              ensureDir(path.dirname(out)); cwd = path.dirname(out)
              argv.push('--output', './' + path.basename(out))
            }
            break
          }
          case 'slide_update':
          case 'slide_add': {
            if (!a.presentation || !a.xml_path) throw new Error(`${a.action} 需要 presentation 与 xml_path`)
            const xp = resolveOut(config, a.xml_path)
            if (!fs.existsSync(xp)) throw new Error(`XML 文件不存在：${xp}`)
            cwd = path.dirname(xp)
            if (a.action === 'slide_update') {
              if (!a.slide_id) throw new Error('slide_update 需要 slide_id')
              argv = ['slides', '+update-slide', '--as', 'user', '--presentation', String(a.presentation), '--slide-id', String(a.slide_id), '--content', '@./' + path.basename(xp)]
            } else {
              argv = ['slides', '+add-slide', '--as', 'user', '--presentation', String(a.presentation), '--slide', '@./' + path.basename(xp)]
              if (a.before_slide_id) argv.push('--before-slide-id', String(a.before_slide_id))
            }
            break
          }
          case 'media_upload': {
            if (!a.presentation || !a.file) throw new Error('media_upload 需要 presentation 与 file')
            const fp = resolveOut(config, a.file)
            if (!fs.existsSync(fp)) throw new Error(`文件不存在：${fp}`)
            cwd = path.dirname(fp)
            argv = ['slides', '+media-upload', '--as', 'user', '--file', './' + path.basename(fp), '--presentation', String(a.presentation)]
            break
          }
          case 'export_pptx': {
            if (!a.presentation) throw new Error('export_pptx 需要 presentation')
            const outDir = a.dir ? resolveOut(config, a.dir) : outputDir(config)
            ensureDir(outDir); cwd = outDir
            argv = ['drive', '+export', '--as', 'user', '--url', String(a.presentation), '--file-extension', 'pptx', '--output-dir', './', '--file-name', String(a.name || 'slides'), '--overwrite']
            break
          }
          case 'doc_fetch': {
            if (!a.doc) throw new Error('doc_fetch 需要 doc')
            argv = ['docs', '+fetch', '--doc', String(a.doc), '--doc-format', 'markdown', '--scope', 'full', '--as', 'user']
            break
          }
          default: throw new Error('未知 action')
        }
        const r = await runProcess(lark, argv, { cwd, env, timeoutMs: 220_000 })
        const text = r.stdout || r.stderr || r.error || ''
        return text.length > 12_000 ? text.slice(0, 12_000) + `\n…（截断，共 ${text.length} 字符）` : text
      } catch (err) {
        return jsonText({ ok: false, error: err.message, hint: '先运行 office_doctor 检查 lark-cli 与账户配置' })
      }
    },
    isConcurrencySafe: () => false,
  }, 'feishu_slides')

  // ----------------------------------------------------------------- officecli
  register({
    name: 'office_officecli',
    description: '在 WSL 里运行 OfficeCLI（AI-friendly CLI for .docx/.xlsx/.pptx，原生 OpenXML），用于本地 Office 文件的创建、查询与编辑。参数 args 是传给 officecli 的参数数组，例如 ["--version"]、["help"]、["validate","deck.pptx"]；路径用 WSL 形式（/mnt/c/...）。需要先 office_doctor 确认 officecli 就绪。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        args: { type: 'array', items: { type: 'string' }, description: 'officecli 参数数组（不含 officecli 本身）' },
        timeoutMs: { type: 'number', description: '可选：超时毫秒，默认 120000' },
      },
      required: ['args'],
    },
    output: textOutput(), timeoutMs: 180_000,
    async execute(args) {
      const list = strList(args?.args)
      if (!list.length) return jsonText({ ok: false, error: 'args 至少给一个参数，例如 ["--version"] 或 ["help"]' })
      const r = await runOfficecli(config, list, Number(args?.timeoutMs) || 120_000)
      const text = (r.stdout || '') + (r.stderr ? (r.stdout ? '\n--- stderr ---\n' : '') + r.stderr : '')
      const body = text.length > 20_000 ? text.slice(0, 20_000) + `\n…（截断，共 ${text.length} 字符）` : text
      if (!r.ok && !text) return jsonText({ ok: false, code: r.code, error: r.error || 'wsl/officecli 不可用', hint: '先运行 office_doctor；需在 WSL 发行版里安装 OfficeCLI，或检查 config.wslDistro' })
      return body || jsonText({ ok: r.ok, code: r.code })
    },
    isConcurrencySafe: () => false,
  }, 'officecli')

  // ------------------------------------------------------------------ build (本地四格式)
  register({
    name: 'office_build',
    description: '【本地四种格式一次出】把一份 Markdown 源稿生成本地 .md / .html / .docx / .pptx（默认全四种）。markdown（文本）或 source（.md 文件路径）二选一；title 可覆盖首个 # 标题；out_dir 相对 outputDir（默认 C:\\vibefiles），缺省落在 <outputDir>/<slug>/；formats 可只选部分；theme 为 7 套主题之一（默认 navy）。返回每个成品的绝对路径。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        markdown: { type: 'string', description: 'Markdown 源稿文本' },
        source: { type: 'string', description: 'Markdown 源稿文件路径（与 markdown 二选一）' },
        title: { type: 'string', description: '文档标题（默认取首个 # 标题或首行）' },
        out_dir: { type: 'string', description: '输出目录（相对 outputDir 或绝对）；默认 <outputDir>/<slug>' },
        slug: { type: 'string', description: '文件名 slug（默认由标题生成）' },
        theme: { type: 'string', description: '主题 id（navy|midnight-executive|coral-energy|forest-moss|charcoal-minimal|ocean-gradient|academic-navy）' },
        formats: { type: 'array', items: { type: 'string', enum: ['md', 'html', 'docx', 'pptx'] }, description: '要生成的格式，默认全部四种' },
      },
    },
    output: textOutput(), timeoutMs: 180_000,
    async execute(args) {
      try {
        let md = args?.markdown
        if (!md && args?.source) {
          const sp = resolveOut(config, args.source)
          if (!fs.existsSync(sp)) return jsonText({ ok: false, error: `源稿不存在：${sp}` })
          md = fs.readFileSync(sp, 'utf8')
        }
        if (!md || !String(md).trim()) return jsonText({ ok: false, error: '需要 markdown（文本）或 source（.md 文件）' })
        const title = args?.title || (String(md).match(/^#\s+(.+)$/m) || [])[1] || 'document'
        const slug = safeSlug(args?.slug || title)
        const outDir = args?.out_dir ? resolveOut(config, args.out_dir) : path.join(outputDir(config), slug)
        ensureDir(outDir)
        const spec = { markdown: md, title: String(title).trim(), out_dir: outDir, slug, theme: args?.theme || 'navy', formats: args?.formats || ['md', 'html', 'docx', 'pptx'] }
        const r = await runPython(config, [PY_BUILD], { input: JSON.stringify(spec), timeoutMs: 170_000 })
        const parsed = parseJsonOut(r.stdout)
        return parsed ? jsonText(parsed) : jsonText({ ok: false, error: firstLine(r.stderr || r.error || 'no output'), hint: '先运行 office_doctor 检查 Python 与 python-pptx / python-docx 是否就绪' })
      } catch (err) { return jsonText({ ok: false, error: err.message }) }
    },
    isConcurrencySafe: () => false,
  }, 'build')

  // ------------------------------------------------------------------ publish (线上)
  register({
    name: 'office_publish',
    description: '【把本地成品发到线上】kind=pptx → 导入为飞书幻灯片（drive +import --type slides）；docx → 导入为飞书云文档；md → 创建飞书云文档（docs +create markdown；as_drive_file=true 则作为 .md 文件上传云盘）；html → 发布到妙搭创意模式（无 app_id 时 apps +create --app-type html，再 apps +html-publish，轮询 apps +release-get 直到 finished 并返回 online_url）。参数：path 本地文件；name 线上标题；folder_token 目标文件夹/知识库节点（可选）；app_id 复用已有妙搭应用（更新同一链接）；access_scope 可选 tenant|public|specific（创意模式应用可能不支持 CLI 设置，见返回 warnings）。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        kind: { type: 'string', enum: ['pptx', 'docx', 'md', 'html'] },
        path: { type: 'string', description: '本地文件路径（相对 outputDir 或绝对）' },
        name: { type: 'string', description: '线上标题/应用名（默认取文件名）' },
        folder_token: { type: 'string', description: '可选：导入/创建到指定文件夹或知识库节点' },
        app_id: { type: 'string', description: 'html：复用已有妙搭应用（不传则新建 html 应用）' },
        access_scope: { type: 'string', enum: ['tenant', 'public', 'specific'], description: 'html：尝试设置可见范围（可能需在妙搭后台操作）' },
        as_drive_file: { type: 'boolean', description: 'md：true = 作为 .md 文件上传云盘；false/缺省 = 转为飞书云文档' },
        timeout_sec: { type: 'number', description: 'html 发布轮询超时秒数，默认 120' },
      },
      required: ['kind', 'path'],
    },
    output: textOutput(), timeoutMs: 300_000,
    async execute(args) {
      try {
        const kind = args?.kind
        const p = resolveOut(config, args?.path)
        if (!fs.existsSync(p)) return jsonText({ ok: false, error: `文件不存在：${p}` })
        const name = args?.name || path.basename(p).replace(/\.[^.]+$/, '')
        const lark = resolveLark(config), env = larkEnv(config)
        const cwd = path.dirname(p), rel = './' + path.basename(p)
        const run = (argv, cwdOverride) => runProcess(lark, argv, { cwd: cwdOverride || cwd, env, timeoutMs: 200_000 })
        const jout = (r) => { const j = parseJsonOut(r.stdout); return j || { ok: r.ok, raw: (r.stdout || r.stderr || '').slice(0, 4000), error: r.error } }
        if (kind === 'pptx' || kind === 'docx') {
          const t = kind === 'pptx' ? 'slides' : 'docx'
          const argv = ['drive', '+import', '--as', 'user', '--file', rel, '--type', t, '--name', name]
          if (args?.folder_token) argv.push('--folder-token', String(args.folder_token))
          return jsonText(jout(await run(argv)))
        }
        if (kind === 'md') {
          if (args?.as_drive_file) {
            const argv = ['drive', '+upload', '--as', 'user', '--file', rel, '--name', /\.md$/i.test(name) ? name : name + '.md']
            if (args?.folder_token) argv.push('--folder-token', String(args.folder_token))
            return jsonText(jout(await run(argv)))
          }
          const argv = ['docs', '+create', '--as', 'user', '--doc-format', 'markdown', '--content', '@' + rel, '--title', name]
          if (args?.folder_token) argv.push('--parent-token', String(args.folder_token))
          return jsonText(jout(await run(argv)))
        }
        if (kind === 'html') {
          let appId = args?.app_id ? String(args.app_id) : ''
          const steps = []; const warnings = []
          if (!appId) {
            const cr = await run(['apps', '+create', '--as', 'user', '--app-type', 'html', '--name', name, '--description', `由 dsh-office 发布：${name}`])
            const cj = parseJsonOut(cr.stdout)
            appId = cj?.data?.app?.app_id || ''
            steps.push({ step: 'create', ok: !!appId, app_id: appId })
            if (!appId) return jsonText({ ok: false, error: '妙搭应用创建失败', steps, raw: (cr.stdout || cr.stderr || '').slice(0, 1000) })
          }
          // 妙搭 html-publish 要求入口文件名为 index.html：在 outputDir/.office-publish 下做暂存目录，不污染用户目录
          const stage = path.join(outputDir(config), '.office-publish', `${Date.now()}_${path.basename(p).replace(/\.[^.]+$/, '')}`)
          ensureDir(stage)
          fs.copyFileSync(p, path.join(stage, 'index.html'))
          const pr = await run(['apps', '+html-publish', '--as', 'user', '--app-id', appId, '--path', './index.html'], stage)
          const pj = parseJsonOut(pr.stdout)
          const rid = pj?.data?.release_id || ''
          steps.push({ step: 'html-publish', ok: !!rid, release_id: rid })
          if (!rid) return jsonText({ ok: false, error: 'html-publish 未返回 release_id', app_id: appId, steps, raw: (pr.stdout || pr.stderr || '').slice(0, 1000) })
          const deadline = Date.now() + (Number(args?.timeout_sec) || 120) * 1000
          let status = '', online = ''
          while (Date.now() < deadline) {
            await new Promise(r => setTimeout(r, 3000))
            const rr = await run(['apps', '+release-get', '--as', 'user', '--app-id', appId, '--release-id', String(rid)])
            const last = parseJsonOut(rr.stdout)
            status = String(last?.data?.status || '')
            if (last?.data?.online_url) online = last.data.online_url
            if (['finished', 'failed', 'failed_publish', 'error'].includes(status)) break
          }
          steps.push({ step: 'release-get', status, online_url: online })
          if (args?.access_scope) {
            const sr = await run(['apps', '+access-scope-set', '--as', 'user', '--app-id', appId, '--scope', String(args.access_scope)])
            const sj = parseJsonOut(sr.stdout)
            if (!sj?.ok) warnings.push('创意模式(html)应用的可用范围不支持 CLI 设置（请在妙搭后台 → 应用 → 分享/权限 里给同事授权）：' + (sj?.error?.message || '未知错误'))
          }
          let metaToken = ''
          try { const gr = await run(['apps', '+get', '--as', 'user', '--app-id', appId]); const gj = parseJsonOut(gr.stdout); metaToken = gj?.data?.app?.meta_token || '' } catch {}
          return jsonText({ ok: status === 'finished', kind: 'html', app_id: appId, meta_token: metaToken, release_id: rid, status, online_url: online, steps, ...(warnings.length ? { warnings } : {}) })
        }
        return jsonText({ ok: false, error: '未知 kind（pptx|docx|md|html）' })
      } catch (err) { return jsonText({ ok: false, error: err.message }) }
    },
    isConcurrencySafe: () => false,
  }, 'publish')
}

