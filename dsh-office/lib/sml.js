/**
 * dsh-office · sml.js
 *
 * 飞书 Slides SML 2.0 的轻量构建助手（从本次竞聘 PPT 实战中沉淀）。
 * 约定：
 *  - 960 × 540 画布（与飞书 Slides 一致；原稿 959×540 也可用）。
 *  - 纯字符串拼装，无外部依赖，可在任意 Node 18+ 运行。
 *  - 样式参数（颜色/字号）显式传，不依赖主题默认值。
 */

export const FONT = 'Microsoft YaHei'

/** 与原稿一致的默认色板（rgba 字符串） */
export const C = {
  body: 'rgba(31, 35, 41, 1)',
  blue: 'rgba(31, 78, 121, 1)',
  muted: 'rgba(91, 100, 112, 1)',
  light: 'rgba(247, 249, 252, 1)',
  panelSoft: 'rgba(240, 246, 253, 1)',
  highlight: 'rgba(232, 240, 254, 1)',
  border: 'rgba(217, 224, 232, 1)',
  pageNum: 'rgba(154, 163, 175, 1)',
  white: 'rgba(255, 255, 255, 1)',
}

export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** 数字去掉尾随 0，例如 10.00 → 10、10.50 → 10.5 */
export function fmt(n) {
  return String(Math.round(Number(n) * 1000) / 1000)
}

/**
 * 构造一个 span。
 * @param {string} text
 * @param {{fs?:number,color?:string,bold?:boolean,font?:string}} [o]
 */
export function run(text, o = {}) {
  const fs = o.fs ?? 10
  const color = o.color ?? C.body
  const bold = o.bold ? 'true' : 'false'
  const font = o.font ?? FONT
  return `<span color="${color}" fontSize="${fmt(fs)}" fontFamily="${font}" bold="${bold}" italic="false" strikethrough="false" underline="false">${esc(text)}</span>`
}

/**
 * 构造一个段落。
 * runs 可为：字符串；或 [{text, fs?, color?, bold?, font?}]；或 {text,...}
 * @param {string|Array} runs
 * @param {{fs?:number,color?:string,bold?:boolean,align?:string,line?:number,font?:string}} [o]
 */
export function para(runs, o = {}) {
  const fs = o.fs ?? 10
  const color = o.color ?? C.body
  const bold = !!o.bold
  const align = o.align ?? 'left'
  const line = o.line ?? 1.4
  const font = o.font ?? FONT
  let inner = ''
  if (typeof runs === 'string' || runs == null) {
    inner = run(String(runs ?? ''), { fs, color, bold, font })
  } else {
    const list = Array.isArray(runs) ? runs : [runs]
    for (const r of list) {
      if (typeof r === 'string') inner += run(r, { fs, color, bold, font })
      else if (typeof r === 'number') inner += run(String(r), { fs, color, bold, font })
      else if (r && typeof r === 'object') {
        inner += run(r.text ?? '', {
          fs: r.fs ?? fs, color: r.color ?? color, bold: r.bold ?? bold, font: r.font ?? font,
        })
      }
    }
  }
  return `<p textAlign="${align}" lineSpacing="multiple:${line}" defaultTabSize="36">${inner}</p>`
}

/**
 * 构造 <content>。
 * @param {string[]} paras  已经由 para() 生成的 <p> 串
 * @param {{fs?:number,color?:string,bold?:boolean,align?:string,line?:number,valign?:string,wrap?:boolean,autofit?:boolean}} [o]
 */
export function content(paras, o = {}) {
  const fs = o.fs ?? 10
  const color = o.color ?? C.body
  const bold = o.bold ? 'true' : 'false'
  const align = o.align ?? 'left'
  const line = o.line ?? 1.4
  const valign = o.valign ?? 'top'
  let attrs = `verticalAlign="${valign}" fontSize="${fmt(fs)}" fontFamily="${FONT}" color="${color}" bold="${bold}" italic="false" underline="false" strikethrough="false" lineSpacing="multiple:${line}" textAlign="${align}" defaultTabSize="36"`
  if (o.wrap) attrs += ' wrap="true"'
  if (o.autofit) attrs += ' autoFit="normal-auto-fit"'
  return `<content ${attrs}>${paras.join('')}</content>`
}

/** 文本框 */
export function shapeText(x, y, w, h, paras, o = {}) {
  const id = o.id ? ` id="${o.id}"` : ''
  return `<shape width="${fmt(w)}" height="${fmt(h)}" topLeftX="${fmt(x)}" topLeftY="${fmt(y)}" type="text"${id}>${content(paras, o)}</shape>`
}

/** 纯色矩形（可带边框） */
export function rect(x, y, w, h, fill, o = {}) {
  const id = o.id ? ` id="${o.id}"` : ''
  let s = `<shape width="${fmt(w)}" height="${fmt(h)}" topLeftX="${fmt(x)}" topLeftY="${fmt(y)}" presetHandlers="0" type="${o.type || 'rect'}"${id}><fill><fillColor color="${fill}"/></fill>`
  if (o.border) s += `<border color="${o.border}" width="${o.borderWidth ?? 1}"/>`
  if (o.radius !== undefined) {
    // round-rect with presetHandlers
    s = s.replace('presetHandlers="0" type="rect"', `presetHandlers="${o.radius}" type="round-rect"`)
  }
  s += '<content paddingTop="3.6" paddingBottom="3.6" paddingLeft="7.2" paddingRight="7.2" fontSize="16" fontFamily="思源黑体" color="rgba(31, 35, 41, 1)" lineSpacing="multiple:1.2" defaultTabSize="36"><p textAlign="center" lineSpacing="multiple:1.2" defaultTabSize="36"/></content></shape>'
  return s
}

/** 圆角卡片 + 顶部色条（原稿风） */
export function card(x, y, w, h, o = {}) {
  const fill = o.fill ?? C.light
  const border = o.border === null ? null : (o.border ?? C.border)
  const radius = o.radius ?? 7.8408
  const id = o.id ? ` id="${o.id}"` : ''
  let s = `<shape width="${fmt(w)}" height="${fmt(h)}" topLeftX="${fmt(x)}" topLeftY="${fmt(y)}" presetHandlers="${radius}" type="round-rect"${id}>`
  s += `<fill><fillColor color="${fill}"/></fill>`
  if (border) s += `<border color="${border}" width="1" lineJoin="miter" miterLimit="10"/>`
  s += '<content paddingTop="3.6" paddingBottom="3.6" paddingLeft="7.2" paddingRight="7.2" fontSize="16" fontFamily="思源黑体" color="rgba(31, 35, 41, 1)" lineSpacing="multiple:1.2" defaultTabSize="36"><p textAlign="center" lineSpacing="multiple:1.2" defaultTabSize="36"/></content></shape>'
  if (o.topbar !== false) {
    s += rect(x, y, w, o.topbarH ?? 3.6, o.topbarFill ?? C.blue)
  }
  return s
}

/** 直线 */
export function line(x1, y1, x2, y2, color = 'rgba(180, 193, 208, 1)', width = 0.8) {
  return `<line startX="${fmt(x1)}" startY="${fmt(y1)}" endX="${fmt(x2)}" endY="${fmt(y2)}"><border color="${color}" width="${fmt(width)}"/></line>`
}

/** 图片：src 为 file_token 或 @./相对路径（@ 路径仅 `slides +create/add-slide/update-slide` 时由 CLI 自动上传） */
export function img(x, y, w, h, src) {
  return `<img src="${src}" width="${fmt(w)}" height="${fmt(h)}" topLeftX="${fmt(x)}" topLeftY="${fmt(y)}"/>`
}

/**
 * 标准页头：标题 + 短色条 + 细线 + 右上角块号 + 右下角页码
 * @param {string} title
 * @param {number|string} page  当前页（1-based）
 * @param {{total?:number, tag?:string, tagFs?:number, titleFs?:number}} [o]
 */
export function header(title, page, o = {}) {
  const total = o.total ?? 9
  const titleFs = o.titleFs ?? 22
  const p = String(page).padStart(2, '0')
  const t = String(total).padStart(2, '0')
  let s = shapeText(39.6, 43.2, 777.6, 39.6, [para(title, { fs: titleFs, bold: true, line: 1.2, color: C.body })], { fs: titleFs, bold: true, line: 1.2 })
  s += rect(39.6, 83.52, 39.6, 3.24, C.blue)
  s += rect(82.08, 84.6, 838.08, 1, C.border)
  s += shapeText(813.6, 513.36, 106.56, 18, [para(`${p} / ${t}`, { fs: o.pageFs ?? 8.5, color: C.pageNum, align: 'right', line: 1.2 })], { fs: o.pageFs ?? 8.5, color: C.pageNum, align: 'right', line: 1.2 })
  if (o.tag) s += tag(o.tag, o.tagFs ?? 10)
  return s
}

/** 右上角块号标签（如 `01 基本信息` / `02 主要实绩`） */
export function tag(text, fs = 10) {
  return shapeText(800, 46, 120, 16, [para(text, { fs, bold: true, color: C.blue, align: 'right', line: 1.2 })], { fs, bold: true, color: C.blue, align: 'right', line: 1.2 })
}

/** 把 data 内容包成一页 slide。note 为演讲者备注文本（可选） */
export function wrapSlide(inner, o = {}) {
  const id = o.id ? ` id="${o.id}"` : ''
  let s = `<slide xmlns="https://www.larkoffice.com/sml/2.0"${id}><style><fill><fillColor color="${o.bg ?? 'rgba(255, 255, 255, 1)'}"/></fill></style><data>${inner}</data>`
  if (o.note) s += `<note><content autoFit="normal-auto-fit" textType="body"><p>${esc(o.note)}</p></content></note>`
  s += '</slide>'
  return s
}

/**
 * 给已有 SML 的全部 fontSize 乘一个系数（生成大字版）。
 * 只改 fontSize 属性，不动别名色/画布尺寸；会保留两位小数。
 */
export function scaleFontSizes(xml, factor) {
  return String(xml).replace(/fontSize="([0-9.]+)"/g, (_m, n) => `fontSize="${fmt(Number(n) * factor)}"`)
}

/**
 * 检查 SML 里图片引用的 file_token 是否全部替换为 @ 路径（或相反），用于本地预览/回填。
 * 返回缺失 token 列表。
 */
export function listImageTokens(xml) {
  return [...String(xml).matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map(m => m[1])
}
