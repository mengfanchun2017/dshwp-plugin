/**
 * dsh-office · style.js
 *
 * 样式与排版规则：主题预设、字号阶梯、SML 静态检查（lint）。
 * 纯函数，无副作用，可被测试直接 import。
 */

export const FONT = 'Microsoft YaHei'

/** 默认主题（原稿风格：深蓝 + 浅灰蓝卡片） */
export const NAVY = {
  id: 'navy',
  label: '海军蓝（原稿风）',
  useFor: '体制内汇报、竞聘演讲、项目复盘',
  bg: 'rgba(255, 255, 255, 1)',
  primary: 'rgba(31, 78, 121, 1)',
  primaryHex: '#1F4E79',
  ink: 'rgba(31, 35, 41, 1)',
  muted: 'rgba(91, 100, 112, 1)',
  panel: 'rgba(247, 249, 252, 1)',
  panelSoft: 'rgba(240, 246, 253, 1)',
  highlight: 'rgba(232, 240, 254, 1)',
  border: 'rgba(217, 224, 232, 1)',
  pageNo: 'rgba(154, 163, 175, 1)',
}

/**
 * 主题预设。前 1 个（navy）来自实际交付打磨出来的原稿风；
 * 其余参照 fpptx 的 6 套 OfficeCLI 设计主题，转换为 SML 可用的 rgba 值。
 */
export const THEMES = {
  navy: NAVY,
  'midnight-executive': {
    id: 'midnight-executive', label: 'Midnight Executive', useFor: '金融、高管报告',
    bg: 'rgba(255, 255, 255, 1)', primary: 'rgba(30, 39, 97, 1)', ink: 'rgba(51, 51, 51, 1)', muted: 'rgba(108, 117, 132, 1)',
    panel: 'rgba(244, 246, 252, 1)', panelSoft: 'rgba(235, 240, 252, 1)', highlight: 'rgba(202, 220, 252, 1)',
    border: 'rgba(202, 220, 252, 1)', pageNo: 'rgba(140, 149, 166, 1)',
  },
  'coral-energy': {
    id: 'coral-energy', label: 'Coral Energy', useFor: '产品发布、营销',
    bg: 'rgba(255, 255, 255, 1)', primary: 'rgba(249, 97, 103, 1)', ink: 'rgba(51, 51, 51, 1)', muted: 'rgba(110, 110, 118, 1)',
    panel: 'rgba(255, 250, 238, 1)', panelSoft: 'rgba(254, 246, 216, 1)', highlight: 'rgba(249, 231, 149, 1)',
    border: 'rgba(249, 231, 149, 1)', pageNo: 'rgba(160, 150, 130, 1)',
  },
  'forest-moss': {
    id: 'forest-moss', label: 'Forest & Moss', useFor: '可持续、ESG',
    bg: 'rgba(255, 255, 255, 1)', primary: 'rgba(44, 95, 45, 1)', ink: 'rgba(45, 45, 45, 1)', muted: 'rgba(96, 110, 96, 1)',
    panel: 'rgba(244, 249, 240, 1)', panelSoft: 'rgba(232, 242, 224, 1)', highlight: 'rgba(151, 188, 98, 1)',
    border: 'rgba(200, 220, 180, 1)', pageNo: 'rgba(140, 156, 140, 1)',
  },
  'charcoal-minimal': {
    id: 'charcoal-minimal', label: 'Charcoal Minimal', useFor: '极简企业风',
    bg: 'rgba(255, 255, 255, 1)', primary: 'rgba(54, 69, 79, 1)', ink: 'rgba(33, 33, 33, 1)', muted: 'rgba(110, 118, 126, 1)',
    panel: 'rgba(242, 242, 242, 1)', panelSoft: 'rgba(236, 239, 241, 1)', highlight: 'rgba(223, 228, 231, 1)',
    border: 'rgba(210, 216, 220, 1)', pageNo: 'rgba(150, 156, 160, 1)',
  },
  'ocean-gradient': {
    id: 'ocean-gradient', label: 'Ocean Gradient', useFor: '科技、数据',
    bg: 'rgba(255, 255, 255, 1)', primary: 'rgba(6, 90, 130, 1)', ink: 'rgba(43, 58, 78, 1)', muted: 'rgba(90, 108, 130, 1)',
    panel: 'rgba(240, 248, 252, 1)', panelSoft: 'rgba(228, 242, 250, 1)', highlight: 'rgba(33, 41, 92, 1)',
    border: 'rgba(200, 224, 238, 1)', pageNo: 'rgba(130, 150, 168, 1)',
  },
  'academic-navy': {
    id: 'academic-navy', label: 'Academic Navy', useFor: '学术、备考',
    bg: 'rgba(255, 255, 255, 1)', primary: 'rgba(30, 58, 95, 1)', ink: 'rgba(45, 45, 45, 1)', muted: 'rgba(104, 114, 128, 1)',
    panel: 'rgba(232, 237, 242, 1)', panelSoft: 'rgba(224, 232, 240, 1)', highlight: 'rgba(196, 163, 90, 1)',
    border: 'rgba(212, 222, 232, 1)', pageNo: 'rgba(150, 156, 166, 1)',
  },
}

/**
 * 字号阶梯（单位 pt，对应 SML 里 960×540 画布的 fontSize）。
 * standard = 内容版；large = 大字版（整体 ×1.25）；projection = 投影强化（×1.4）。
 */
export const TYPOGRAPHY = {
  standard: {
    id: 'standard', label: '标准版（内容版）', scale: 1.0,
    title: 22, subtitle: 10.5, tag: 10.0, heading: 10.2, subhead: 9.2, body: 8.0, small: 7.0, footnote: 6.6, pageNo: 8.5, kpi: 30,
  },
  large: {
    id: 'large', label: '大字版（整体 ×1.25）', scale: 1.25,
    title: 27.5, subtitle: 13.1, tag: 12.5, heading: 12.75, subhead: 11.5, body: 10.0, small: 8.75, footnote: 8.25, pageNo: 10.6, kpi: 37.5,
  },
  projection: {
    id: 'projection', label: '投影强化（整体 ×1.4）', scale: 1.4,
    title: 30.8, subtitle: 14.7, tag: 14.0, heading: 14.3, subhead: 12.9, body: 11.2, small: 9.8, footnote: 9.2, pageNo: 11.9, kpi: 42,
  },
}

/** 版面硬约束（960×540，与飞书 Slides 的 959×540 原稿一致） */
export const CANVAS = { width: 960, height: 540, safeMargin: 24, titleMaxY: 95 }

export const LINT_DEFAULTS = {
  slideW: CANVAS.width,
  slideH: CANVAS.height,
  /** 小于此字号 → warn tiny_font */
  warnFont: 7.0,
  /** 小于此字号 → error font_too_small */
  minFont: 6.4,
  /** 文本中英文/数字之间不允许 ASCII 空格 */
  checkCjkAsciiSpace: true,
  /** 检查自动编号列表与手写编号是否规范 */
  checkNumbering: true,
}

const CJK = '\\u4e00-\\u9fff\\u3400-\\u4dbf'
const RE_CJK_ASCII_1 = new RegExp(`[${CJK}][ \\t]+[A-Za-z0-9]`)
const RE_CJK_ASCII_2 = new RegExp(`[A-Za-z0-9][ \\t]+[${CJK}]`)

function decodeEntities(s) {
  return String(s)
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&amp;/g, '&')
}

function attrsOf(tag) {
  const out = {}
  const re = /([A-Za-z_][\w:.-]*)\s*=\s*"([^"]*)"/g
  let m
  while ((m = re.exec(tag))) out[m[1]] = m[2]
  return out
}

function clip(s, n = 42) {
  const t = String(s).replace(/\s+/g, ' ').trim()
  return t.length > n ? t.slice(0, n) + '…' : t
}

/**
 * 静态检查一份或多页 SML（`<slide>` 或 `<presentation>` 文本）。
 * @param {string} xml
 * @param {object} [options]
 * @returns {{ok:boolean,errors:number,warnings:number,issues:Array,stats:object}}
 */
export function lintSml(xml, options = {}) {
  const opt = { ...LINT_DEFAULTS, ...options }
  const issues = []
  const add = (severity, code, message, where) => issues.push({ severity, code, message, ...(where ? { where } : {}) })
  // 演讲者备注不参与版式检查（不渲染在页面上）
  const src = String(xml ?? '').replace(/<note>[\s\S]*?<\/note>/g, '')

  if (!src.trim()) {
    add('error', 'empty', 'XML 为空。')
    return summarize(issues, {})
  }
  // 结构粗检
  const slideOpen = (src.match(/<slide[\s>]/g) || []).length
  const slideClose = (src.match(/<\/slide>/g) || []).length
  if (slideOpen === 0) add('error', 'no_slide', '没有找到 <slide> 根元素。')
  if (slideOpen !== slideClose) add('error', 'unbalanced_slide', `<slide> 开合不配对：开 ${slideOpen} / 闭 ${slideClose}`)

  // ---------- 1. 几何越界 ----------
  const tagRe = /<(shape|img)\b([^>]*)>/g
  let m
  let shapeCount = 0
  let imageCount = 0
  while ((m = tagRe.exec(src))) {
    const kind = m[1]
    const a = attrsOf(m[2])
    if (kind === 'shape') shapeCount += 1
    else imageCount += 1
    const x = Number(a.topLeftX ?? a.x)
    const y = Number(a.topLeftY ?? a.y)
    const w = Number(a.width)
    const h = Number(a.height)
    if (![x, y, w, h].every(Number.isFinite)) {
      add('warn', 'missing_geometry', `<${kind}> 缺少可解析的 topLeftX/topLeftY/width/height`, a.id || '')
      continue
    }
    const right = x + w
    const bottom = y + h
    const tol = 0.6
    if (x < -tol || y < -tol || right > opt.slideW + tol || bottom > opt.slideH + tol) {
      add('error', 'out_of_bounds',
        `<${kind}> 越界：x=${round(x)} y=${round(y)} w=${round(w)} h=${round(h)}（右 ${round(right)} 底 ${round(bottom)}；画布 ${opt.slideW}×${opt.slideH}）`,
        a.id || '')
    }
  }

  // ---------- 2. 图片 ----------
  const imgRe = /<img\b([^>]*)>/g
  while ((m = imgRe.exec(src))) {
    const a = attrsOf(m[1])
    if (!a.src) add('error', 'img_no_src', '<img> 缺少 src。')
    else if (/^https?:\/\//i.test(a.src)) add('error', 'img_external_url', '飞书 Slides 不渲染外链图片：先上传拿 file_token，或写 @./相对路径 由 CLI 自动上传。', clip(a.src, 60))
    else if (!/^(@|file_|box|img_|[A-Za-z0-9_-]{20,})/.test(a.src)) add('warn', 'img_src_suspicious', `<img src="${clip(a.src, 40)}"> 既不像 file_token 也不像 @本地路径。`)
    if (!a.width || !a.height) add('warn', 'img_no_size', '<img> 未写 width/height，服务端会按原始比例显示，可能导致版式偏移。')
  }

  // ---------- 3. 字号 ----------
  const fontSizes = []
  let fsRe = /fontSize="([0-9.]+)"/g
  while ((m = fsRe.exec(src))) fontSizes.push([Number(m[1]), m.index])
  if (fontSizes.length) {
    const vals = fontSizes.map(v => v[0])
    const min = Math.min(...vals), max = Math.max(...vals)
    const tiny = vals.filter(v => v < opt.warnFont).length
    const tooSmall = vals.filter(v => v < opt.minFont).length
    if (tooSmall) add('error', 'font_too_small', `${tooSmall} 处 fontSize < ${opt.minFont}pt（最小 ${min}pt）：投屏/评委看不清，调大或删字。`)
    else if (tiny) add('warn', 'tiny_font', `${tiny} 处 fontSize < ${opt.warnFont}pt（最小 ${min}pt）：空间允许时适当放大。`)
  }
  // content 必须显式 fontSize（只检查有文字的 content；卡片底座的空 <content/> 不算）
  const cRe = /<content\b([^>]*)>([\s\S]*?)<\/content>/g
  while ((m = cRe.exec(src))) {
    const a = attrsOf(m[1])
    const inner = decodeEntities(m[2].replace(/<[^>]+>/g, '')).trim()
    if (inner && a.fontSize === undefined) add('warn', 'missing_content_font_size', '<content> 没有显式 fontSize，服务端会用默认大字号兜底（常见 54/38/32pt），极易溢出。')
  }

  // ---------- 4. 文本：中英文之间不空格 / 双空格 ----------
  if (opt.checkCjkAsciiSpace) {
    const txtRe = />([^<>]+)</g
    let checked = 0
    while ((m = txtRe.exec(src))) {
      const raw = m[1]
      if (!raw || !raw.trim()) continue
      const text = decodeEntities(raw)
      if (RE_CJK_ASCII_1.test(text) || RE_CJK_ASCII_2.test(text)) {
        checked += 1
        if (checked <= 12) add('warn', 'cjk_ascii_space', `中文与英文/数字之间有多余空格：「${clip(text)}」`, '')
      } else if (/[ \t]{2,}/.test(text.replace(/^[ \t]+/, ''))) {
        add('warn', 'double_space', `出现连续多个空格：「${clip(text)}」`, '')
      }
    }
    if (checked > 12) add('warn', 'cjk_ascii_space_more', `另有 ${checked - 12} 处中英文间多余空格未逐条列出。`)
  }

  // ---------- 5. 编号列表 ----------
  if (opt.checkNumbering) {
    let autoLists = (src.match(/\blist="(?:number|bullet|lower-alpha|upper-alpha|lower-roman|upper-roman)"/g) || []).length
    let ols = (src.match(/<ol\b/g) || []).length
    if (autoLists || ols) {
      add('warn', 'auto_number_list', `发现 ${autoLists} 处 list="…" / ${ols} 个 <ol>：飞书 Slides 回读时可能把有序项全部渲染成 1.。如需稳定编号，改用普通段落手写 01. 02. …（零填充）并设 marginLeft/indent。`)
    }
    // 逐 content 检查手写编号是否零填充且连续
    const contentRe = /<content\b[^>]*>([\s\S]*?)<\/content>/g
    while ((m = contentRe.exec(src))) {
      const block = m[1]
      const ps = [...block.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map(x => decodeEntities(x[1].replace(/<[^>]+>/g, '')).trim())
      const numbered = ps.filter(t => /^\d+[.、]/.test(t))
      if (numbered.length >= 2) {
        const nums = numbered.map(t => Number(t.match(/^(\d+)/)[1]))
        const zeroPadded = numbered.every(t => /^0\d[.、]/.test(t) || Number(t.match(/^(\d+)/)[1]) >= 10)
        let asc = true
        for (let i = 1; i < nums.length; i++) if (nums[i] !== nums[i - 1] + 1) asc = false
        if (!asc) add('warn', 'numbering_not_sequential', `一组编号不连续：${nums.slice(0, 12).join(',')}（「${clip(numbered[0], 24)}…」）。`)
        else if (!zeroPadded) add('warn', 'numbering_not_zero_padded', `编号未零填充（${nums.slice(0, 12).join(',')}）：1 与 10 混排时不能左对齐，建议写成 01. 02. … 并统一用等宽缩进 marginLeft/indent。`)
      }
    }
  }

  const stats = {
    shapes: shapeCount,
    images: imageCount,
    fontSizes: fontSizes.length ? { min: Math.min(...fontSizes.map(x => x[0])), max: Math.max(...fontSizes.map(x => x[0])) } : null,
    chars: decodeEntities(src.replace(/<[^>]+>/g, '')).replace(/\s+/g, '').length,
  }
  return summarize(issues, stats)
}

function round(n) { return Math.round(n * 100) / 100 }
function summarize(issues, stats) {
  const errors = issues.filter(i => i.severity === 'error').length
  const warnings = issues.filter(i => i.severity === 'warn').length
  return { ok: errors === 0, errors, warnings, issues, stats }
}

/** 把一个基准字号按 scale 缩放并保留两位小数 */
export function scaleFont(base, scale) {
  return Math.round(base * scale * 100) / 100
}

/** 依据基础色生成 rgba(...) 字符串 */
export function rgba(r, g, b, a = 1) { return `rgba(${r}, ${g}, ${b}, ${a})` }
