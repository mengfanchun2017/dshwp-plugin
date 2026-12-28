// dsh-office smoke tests — node --test test/plugin.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

import * as SML from '../lib/sml.js'
import * as STYLE from '../lib/style.js'
import { apply, name, inject } from '../lib/index.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')

function makeSlide() {
  let s = SML.header('示例页　样式与排版检查', 2, { tag: '02主要实绩' })
  s += SML.shapeText(39.6, 96, 880, 30, [SML.para('正文段落：中文与English之间不加空格。', { fs: 9 }), SML.para([{ text: '加粗', bold: true, color: STYLE.NAVY.primary }, { text: '普通' }], { fs: 9 })], { fs: 9 })
  s += SML.card(39.6, 130, 300, 120)
  s += SML.img(500, 130, 200, 120, 'file_token_example')
  return SML.wrapSlide(s, { note: '备注文本' })
}

test('sml: 构建单页并通过 lint（无 error，且无 tiny/cjk 警告）', () => {
  const xml = makeSlide()
  assert.match(xml, /^<slide xmlns="https:\/\/www\.larkoffice\.com\/sml\/2\.0">/)
  assert.ok(xml.includes('02主要实绩'))
  assert.ok(xml.includes('<note>'))
  const r = STYLE.lintSml(xml)
  assert.equal(r.errors, 0, JSON.stringify(r.issues))
  assert.equal(r.ok, true)
  const bad = r.issues.filter(i => ['tiny_font', 'cjk_ascii_space', 'auto_number_list', 'missing_content_font_size'].includes(i.code))
  assert.equal(bad.length, 0, JSON.stringify(bad))
})

test('sml: scaleFontSizes 把字号整体放大', () => {
  const xml = SML.shapeText(0, 0, 100, 20, [SML.para('文本', { fs: 8 })], { fs: 8 })
  const big = SML.scaleFontSizes(xml, 1.25)
  assert.ok(big.includes('fontSize="10"'))
  assert.ok(!big.includes('fontSize="8"'))
})

test('lint: 越界、过小字号、外链图片、自动编号、未零填充编号、中英文空格', () => {
  let xml = '<slide xmlns="https://www.larkoffice.com/sml/2.0"><data>'
  xml += '<shape type="text" topLeftX="900" topLeftY="10" width="200" height="40" id="s1"><content fontSize="10"><p>越界</p></content></shape>'
  xml += '<shape type="text" topLeftX="10" topLeftY="10" width="200" height="40"><content fontSize="5"><p>小字</p></content></shape>'
  xml += '<img src="https://example.com/a.png" topLeftX="10" topLeftY="60" width="20" height="20"/>'
  xml += '<shape type="text" topLeftX="10" topLeftY="90" width="400" height="200" list="number"><content fontSize="10"><p>中文 AI 平台</p></content></shape>'
  xml += '<shape type="text" topLeftX="10" topLeftY="300" width="400" height="200"><content fontSize="10"><p>1. 第一项</p><p>2. 第二项</p></content></shape>'
  xml += '</data></slide>'
  const r = STYLE.lintSml(xml)
  const codes = new Set(r.issues.map(i => i.code))
  for (const c of ['out_of_bounds', 'font_too_small', 'img_external_url', 'cjk_ascii_space', 'auto_number_list', 'numbering_not_zero_padded']) {
    assert.ok(codes.has(c), `missing lint code ${c}; got ${[...codes]}`)
  }
  assert.equal(r.ok, false)
})

test('lint: 零填充且连续的手写编号不报编号告警', () => {
  const xml = '<slide xmlns="https://www.larkoffice.com/sml/2.0"><data><shape type="text" topLeftX="10" topLeftY="10" width="400" height="400"><content fontSize="10"><p>01. 甲</p><p>02. 乙</p><p>03. 丙</p></content></shape></data></slide>'
  const r = STYLE.lintSml(xml)
  assert.ok(!r.issues.some(i => i.code.startsWith('numbering') || i.code === 'auto_number_list'), JSON.stringify(r.issues))
})

test('style: 主题与字号阶梯完整', () => {
  assert.ok(Object.keys(STYLE.THEMES).length >= 7)
  assert.equal(STYLE.TYPOGRAPHY.large.scale, 1.25)
  assert.equal(STYLE.TYPOGRAPHY.standard.title, 22)
  for (const t of Object.values(STYLE.THEMES)) assert.ok(t.primary && t.ink && t.panel)
})

test('host: 注册 10 个工具，style_list/lint_sml 可执行', async () => {
  const tools = []
  const ctx = { effect(fn) { return fn() }, tools: { register(def) { tools.push(def); return () => {} } } }
  apply(ctx, {})
  assert.equal(name, 'dsh-office')
  assert.deepEqual(inject, ['tools', 'skills'])
  const names = tools.map(t => t.name).sort()
  assert.deepEqual(names, ['office_build', 'office_doctor', 'office_feishu_slides', 'office_image', 'office_layout_report', 'office_lint_sml', 'office_normalize_fonts', 'office_officecli', 'office_publish', 'office_style_list'])
  const styleTool = tools.find(t => t.name === 'office_style_list')
  const st = JSON.parse(await styleTool.execute({ include: 'themes' }))
  assert.ok(st.themes.some(t => t.id === 'navy'))
  const lintTool = tools.find(t => t.name === 'office_lint_sml')
  const lt = JSON.parse(await lintTool.execute({ xml: makeSlide() }))
  assert.equal(lt.ok, true)
  const doc = tools.find(t => t.name === 'office_doctor')
  assert.equal(typeof doc.description, 'string')
})

test('python: pptx_qa inspect/normalize 与 imgkit stack 可运行', { skip: !findPython() }, () => {
  const py = findPython()
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-pptx-test-'))
  const src = path.join(tmp, 'in.pptx')
  const out = path.join(tmp, 'out.pptx')
  const gen = `
from pptx import Presentation
from pptx.util import Inches, Pt
p = Presentation()
s = p.slides.add_slide(p.slide_layouts[6])
tb = s.shapes.add_textbox(Inches(1), Inches(1), Inches(4), Inches(1))
r = tb.text_frame.paragraphs[0].add_run()
r.text = '测试 font'
r.font.size = Pt(12)
p.save(r'${src.replace(/\\/g, '\\\\')}')
`
  let r = spawnSync(py, ['-c', gen], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  r = spawnSync(py, [path.join(ROOT, 'py', 'pptx_qa.py'), 'inspect', src], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  const rep = JSON.parse(r.stdout)
  assert.equal(rep.ok, true)
  assert.equal(rep.slides, 1)
  assert.equal(rep.runs, 1)
  r = spawnSync(py, [path.join(ROOT, 'py', 'pptx_qa.py'), 'normalize', src, '--out', out], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  const nrm = JSON.parse(r.stdout)
  assert.equal(nrm.ok, true)
  assert.equal(nrm.changed_runs, 1)
  assert.ok(fs.existsSync(out))
  // images: two png stacked
  const g2 = `
from PIL import Image
Image.new('RGB',(40,20),(255,255,255)).save(r'${path.join(tmp, 'a.png').replace(/\\/g, '\\\\')}')
Image.new('RGB',(40,20),(200,220,240)).save(r'${path.join(tmp, 'b.png').replace(/\\/g, '\\\\')}')
`
  r = spawnSync(py, ['-c', g2], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr)
  const spec = { op: 'stack', inputs: [path.join(tmp, 'a.png'), path.join(tmp, 'b.png')], output: path.join(tmp, 'long.jpg'), width: 200, gap: 10, bg: '#ffffff' }
  r = spawnSync(py, [path.join(ROOT, 'py', 'imgkit.py')], { input: JSON.stringify(spec), encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  const st = JSON.parse(r.stdout)
  assert.equal(st.ok, true)
  assert.equal(st.size[0], 200)
  assert.equal(st.size[1], 210)
})


test('python: office_build 从 Markdown 生成 md/html/docx/pptx 四件套', { skip: !findPython() }, () => {
  const py = findPython()
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-office-build-'))
  const md = ['# 测试报告', '', '## 一、概览', '- 第一条 **要点**', '- 第二条 `code`', '', '## 二、数据', '', '| 指标 | 数值 |', '| --- | --- |', '| 收入 | 100 |', '| 成本 | 60 |', ''].join('\n')
  const spec = { markdown: md, title: '测试报告', out_dir: tmp, slug: 'demo', theme: 'navy', formats: ['md', 'html', 'docx', 'pptx'] }
  const r = spawnSync(py, [path.join(ROOT, 'py', 'office_build.py')], { input: JSON.stringify(spec), encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  const res = JSON.parse(r.stdout)
  assert.equal(res.ok, true, r.stdout)
  for (const k of ['md', 'html', 'docx', 'pptx']) assert.ok(fs.existsSync(res.files[k]), k + ' missing: ' + res.files[k])
  assert.ok(res.files.html.endsWith('.html') && res.files.pptx.endsWith('.pptx'))
  const htmlText = fs.readFileSync(res.files.html, 'utf8')
  assert.ok(htmlText.includes('<table>') && htmlText.includes('测试报告'))
  const rep = spawnSync(py, [path.join(ROOT, 'py', 'pptx_qa.py'), 'inspect', res.files.pptx], { encoding: 'utf8' })
  const q = JSON.parse(rep.stdout)
  assert.equal(q.ok, true, rep.stdout)
  assert.ok(q.slides >= 2, 'slides=' + q.slides)
})

function findPython() {
  const cands = [process.env.DSH_PPTX_PYTHON, path.join(os.homedir(), '.dsh', 'dsh-runtimes', 'dsh-primary-runtime', 'dependencies', 'python', 'python.exe'), 'python']
  for (const c of cands) {
    if (!c) continue
    if (!path.isAbsolute(c)) return c
    if (fs.existsSync(c)) return c
  }
  return 'python'
}

