#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
dsh-office · office_build.py

把一份 Markdown 源稿一次生成本地四种成品：
  - .md    原稿（规范化换行）
  - .html  自包含单页（内嵌 CSS，可直接浏览器打开；也可被 office_publish 发到妙搭）
  - .docx  Word（python-docx）
  - .pptx  PowerPoint 16:9（python-pptx，自动分页）

输入（stdin JSON）：
  {"markdown": "...", "title": "...", "out_dir": "C:/vibefiles/demo",
   "slug": "demo", "formats": ["md","html","docx","pptx"], "theme": "navy"}
输出（stdout 一行 JSON）：{"ok": true, "files": {...}, "stats": {...}}
"""
import sys, os, re, json, html, datetime

THEMES = {
    "navy": dict(primary="1F4E79", ink="1F2329", muted="5B6470", panel="F7F9FC", soft="F0F6FD",
                 border="D9E0E8", bg="FFFFFF", page="F4F7FB", accent="2E6BA4"),
    "midnight-executive": dict(primary="1E2761", ink="333333", muted="6C7584", panel="F4F6FC", soft="EBF0FC",
                               border="CADCFC", bg="FFFFFF", page="F5F6FA", accent="1E2761"),
    "coral-energy": dict(primary="F96167", ink="333333", muted="6E6E76", panel="FFFAEE", soft="FEF6D8",
                         border="F9E795", bg="FFFFFF", page="FFF9F0", accent="2F3C7E"),
    "forest-moss": dict(primary="2C5F2D", ink="2D2D2D", muted="606E60", panel="F4F9F0", soft="E8F2E0",
                        border="C8DCB4", bg="FFFFFF", page="F5F9F2", accent="97BC62"),
    "charcoal-minimal": dict(primary="36454F", ink="212121", muted="6E767E", panel="F2F2F2", soft="ECEFF1",
                             border="D2D8DC", bg="FFFFFF", page="F5F6F7", accent="36454F"),
    "ocean-gradient": dict(primary="065A82", ink="2B3A4E", muted="5A6C82", panel="F0F8FC", soft="E4F2FA",
                           border="C8E0EE", bg="FFFFFF", page="F2F8FC", accent="1C7293"),
    "academic-navy": dict(primary="1E3A5F", ink="2D2D2D", muted="687280", panel="E8EDF2", soft="E0E8F0",
                          border="D4DEE8", bg="FFFFFF", page="F5F7FA", accent="C4A35A"),
}
ORDERED_THEMES = list(THEMES.keys())


def hx(c, with_hash=True):
    return ("#" + c) if with_hash else c


def esc(s):
    return html.escape(str(s), quote=True)


# ----------------------------------------------------------------------------- markdown parsing
class Block(dict):
    pass


def parse_inline(text):
    """Return list of (text, style) where style in {'n','b','i','code','link'}"""
    parts = re.split(r"(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|\*[^*\n]+\*)", text)
    out = []
    for p in parts:
        if not p:
            continue
        if p.startswith("**") and p.endswith("**") and len(p) > 4:
            out.append((p[2:-2], "b"))
        elif p.startswith("`") and p.endswith("`") and len(p) > 2:
            out.append((p[1:-1], "code"))
        elif p.startswith("[") and "](" in p and p.endswith(")"):
            m = re.match(r"\[([^\]]+)\]\(([^)]+)\)", p)
            out.append((m.group(1), "link:" + m.group(2))) if m else out.append((p, "n"))
        elif p.startswith("*") and p.endswith("*") and len(p) > 2:
            out.append((p[1:-1], "i"))
        else:
            out.append((p, "n"))
    return out


def plain_inline(text):
    return "".join(t for t, _ in parse_inline(text))


def split_table_row(line):
    s = line.strip()
    if s.startswith("|"):
        s = s[1:]
    if s.endswith("|"):
        s = s[:-1]
    return [c.strip() for c in s.split("|")]


def parse_markdown(md):
    lines = md.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    blocks = []
    i = 0
    n = len(lines)
    para_buf = []

    def flush_para():
        nonlocal para_buf
        if para_buf:
            txt = " ".join(x.strip() for x in para_buf).strip()
            if txt:
                blocks.append(Block(type="p", text=txt))
            para_buf = []

    while i < n:
        line = lines[i]
        stripped = line.strip()
        # fenced code
        if stripped.startswith("```"):
            flush_para()
            lang = stripped[3:].strip()
            buf = []
            i += 1
            while i < n and not lines[i].strip().startswith("```"):
                buf.append(lines[i])
                i += 1
            i += 1
            blocks.append(Block(type="code", lang=lang, text="\n".join(buf)))
            continue
        # blank
        if stripped == "":
            flush_para()
            i += 1
            continue
        # heading
        m = re.match(r"^(#{1,6})\s+(.*?)\s*#*\s*$", stripped)
        if m:
            flush_para()
            blocks.append(Block(type="h", level=len(m.group(1)), text=m.group(2).strip()))
            i += 1
            continue
        # hr
        if re.match(r"^(\-{3,}|\*{3,}|_{3,})$", stripped):
            flush_para()
            blocks.append(Block(type="hr"))
            i += 1
            continue
        # table
        if stripped.startswith("|") and i + 1 < n and re.match(r"^\s*\|?[\s:\-|]+\|?\s*$", lines[i + 1]) and "-" in lines[i + 1]:
            flush_para()
            header = split_table_row(stripped)
            i += 2
            rows = []
            while i < n and lines[i].strip().startswith("|"):
                rows.append(split_table_row(lines[i].strip()))
                i += 1
            blocks.append(Block(type="table", header=header, rows=rows))
            continue
        # bullet
        m = re.match(r"^(\s*)[-*+]\s+(.*)$", line)
        if m:
            flush_para()
            indent = len(m.group(1).replace("\t", "  "))
            blocks.append(Block(type="li", ordered=False, level=min(3, indent // 2), text=m.group(2).strip()))
            i += 1
            continue
        # ordered list
        m = re.match(r"^(\s*)(\d+)[.)]\s+(.*)$", line)
        if m:
            flush_para()
            indent = len(m.group(1).replace("\t", "  "))
            blocks.append(Block(type="li", ordered=True, level=min(3, indent // 2), num=int(m.group(2)), text=m.group(3).strip()))
            i += 1
            continue
        # blockquote
        m = re.match(r"^\s*>\s?(.*)$", line)
        if m:
            flush_para()
            blocks.append(Block(type="quote", text=m.group(1).strip()))
            i += 1
            continue
        # paragraph text
        para_buf.append(line)
        i += 1
    flush_para()
    return blocks


def norm_title(md, explicit):
    if explicit:
        return explicit
    for line in md.splitlines():
        m = re.match(r"^\s*#\s+(.+?)\s*#*\s*$", line)
        if m:
            return m.group(1).strip()
    for line in md.splitlines():
        if line.strip():
            return re.sub(r"[#*`>\[\]]", "", line.strip())[:40]
    return "document"


def safe_slug(s):
    s = re.sub(r"[\\/:*?\"<>|\r\n\t]+", "_", s).strip(" ._")
    s = re.sub(r"\s+", "-", s)
    return (s or "doc")[:60]


# ----------------------------------------------------------------------------- HTML
def build_html(md, blocks, title, theme):
    t = THEMES[theme]
    css = """
*{box-sizing:border-box}
body{margin:0;background:__PAGE__;color:__INK__;font-family:"Microsoft YaHei","PingFang SC","Hiragino Sans GB","Source Han Sans SC",sans-serif;-webkit-font-smoothing:antialiased}
.doc{max-width:1000px;margin:32px auto;background:__BG__;border:1px solid __BORDER__;border-radius:16px;box-shadow:0 8px 28px rgba(31,78,121,.07);padding:52px 60px 60px}
.title{font-size:34px;line-height:1.3;color:__PRIMARY__;margin:0 0 10px;font-weight:800;letter-spacing:.5px}
.meta{color:__MUTED__;font-size:13px;margin-bottom:8px}
.rule{height:4px;width:64px;background:__PRIMARY__;border-radius:2px;margin:18px 0 34px}
h2{font-size:24px;color:__PRIMARY__;margin:38px 0 14px;padding-left:14px;border-left:5px solid __PRIMARY__;line-height:1.35}
h3{font-size:19px;color:__INK__;margin:26px 0 10px}
h4,h5,h6{font-size:16px;color:__MUTED__;margin:18px 0 8px}
p{margin:12px 0;line-height:1.88;font-size:15.5px}
ul,ol{margin:10px 0 14px;padding-left:26px}
li{margin:6px 0;line-height:1.8;font-size:15.5px}
.lv1{margin-left:22px}.lv2{margin-left:44px}.lv3{margin-left:66px}
table{border-collapse:collapse;width:100%;margin:16px 0 20px;font-size:14px}
th{background:__PANEL__;color:__PRIMARY__;font-weight:700;text-align:left}
th,td{border:1px solid __BORDER__;padding:9px 12px;vertical-align:top;line-height:1.6}
tr:nth-child(even) td{background:__PANEL__}
code{background:__SOFT__;border-radius:4px;padding:1px 5px;font-family:Consolas,"Cascadia Mono",monospace;font-size:.92em}
pre{background:__PANEL__;border:1px solid __BORDER__;border-radius:10px;padding:16px 18px;overflow:auto}
pre code{background:transparent;padding:0;font-size:13px;line-height:1.65}
blockquote{margin:14px 0;padding:10px 18px;border-left:4px solid __BORDER__;background:__PANEL__;color:__MUTED__;border-radius:0 8px 8px 0}
blockquote p{margin:4px 0}
a{color:__ACCENT__;text-decoration:none;border-bottom:1px solid __BORDER__}
hr{border:none;border-top:1px solid __BORDER__;margin:30px 0}
.foot{margin-top:44px;padding-top:14px;border-top:1px solid __BORDER__;color:__MUTED__;font-size:12px}
@media print{body{background:#fff}.doc{box-shadow:none;border:none;margin:0;max-width:none;padding:24px}}
""".strip()
    for _k, _v in dict(PRIMARY=t["primary"],PAGE=t["page"],INK=t["ink"],BORDER=t["border"],MUTED=t["muted"],PANEL=t["panel"],BG=t["bg"],SOFT=t["soft"],ACCENT=t["accent"]).items(): css = css.replace("__"+_k+"__", "#" + _v)
    body = []
    for b in blocks:
        ty = b["type"]
        if ty == "h":
            lvl = min(6, max(2, b["level"] + 1))  # h1 in md becomes section h2
            body.append(f"<h{lvl}>{esc(plain_inline(b['text']))}</h{lvl}>")
        elif ty == "p":
            body.append(f"<p>{inline_html(b['text'])}</p>")
        elif ty == "li":
            cls = f" class=\"lv{b['level']}\"" if b['level'] else ""
            tag = "ol" if b["ordered"] else "ul"
            body.append(f"<{tag}{cls}><li>{inline_html(b['text'])}</li></{tag}>")
        elif ty == "code":
            body.append(f"<pre><code>{esc(b['text'])}</code></pre>")
        elif ty == "quote":
            body.append(f"<blockquote><p>{inline_html(b['text'])}</p></blockquote>")
        elif ty == "table":
            rows = [b["header"]] + b["rows"]
            tds = "".join("<tr>" + "".join(f"<td>{inline_html(c)}</td>" for c in r) + "</tr>" for r in b["rows"])
            ths = "".join(f"<th>{inline_html(c)}</th>" for c in b["header"])
            body.append(f"<table><thead><tr>{ths}</tr></thead><tbody>{tds}</tbody></table>")
        elif ty == "hr":
            body.append("<hr/>")
    today = datetime.date.today().isoformat()
    return f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
<style>
{css}
</style>
</head>
<body>
<main class="doc">
<div class="title">{esc(title)}</div>
<div class="meta">由 dsh-office 生成 · {today}</div>
<div class="rule"></div>
{chr(10).join(body)}
<div class="foot">{esc(title)} · dsh-office · {today}</div>
</main>
</body>
</html>
"""


def inline_html(text):
    out = []
    for t, st in parse_inline(text):
        if st == "b":
            out.append(f"<strong>{esc(t)}</strong>")
        elif st == "i":
            out.append(f"<em>{esc(t)}</em>")
        elif st == "code":
            out.append(f"<code>{esc(t)}</code>")
        elif st.startswith("link:"):
            out.append(f'<a href="{esc(st[5:])}" target="_blank" rel="noopener">{esc(t)}</a>')
        else:
            out.append(esc(t))
    return "".join(out)


# ----------------------------------------------------------------------------- DOCX
def rgb_hex(c):
    return "".join(c[i:i + 2] for i in (0, 2, 4))


def set_cell_shading(cell, hex_color):
    from docx.oxml.ns import qn
    from docx.oxml import OxmlElement
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_color)
    tcPr.append(shd)


def set_run_ea(run, font="Microsoft YaHei"):
    from docx.oxml.ns import qn
    rPr = run._element.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        from docx.oxml import OxmlElement
        rFonts = OxmlElement("w:rFonts")
        rPr.insert(0, rFonts)
    rFonts.set(qn("w:ascii"), font)
    rFonts.set(qn("w:hAnsi"), font)
    rFonts.set(qn("w:eastAsia"), font)


def build_docx(blocks, title, theme, out):
    from docx import Document
    from docx.shared import Pt, RGBColor, Inches
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.oxml.ns import qn
    t = THEMES[theme]
    doc = Document()
    sec = doc.sections[0]
    sec.top_margin = Inches(0.85); sec.bottom_margin = Inches(0.85)
    sec.left_margin = Inches(0.95); sec.right_margin = Inches(0.95)
    normal = doc.styles["Normal"]
    normal.font.name = "Microsoft YaHei"; normal.font.size = Pt(10.5)
    normal.element.rPr.rFonts.set(qn("w:eastAsia"), "Microsoft YaHei")

    def add_runs(par, text, size=10.5, color=None, bold=False):
        for tx, st in parse_inline(text):
            r = par.add_run(tx)
            r.font.size = Pt(size)
            set_run_ea(r)
            if bold or st == "b":
                r.bold = True
            if st == "i":
                r.italic = True
            if st == "code":
                r.font.name = "Consolas"
            if color:
                r.font.color.rgb = RGBColor.from_string(color)
            elif st.startswith("link:"):
                r.font.color.rgb = RGBColor.from_string(t["accent"])
                r.underline = True
        return par

    # Title
    p = doc.add_paragraph()
    r = p.add_run(title); r.bold = True; r.font.size = Pt(22); set_run_ea(r)
    r.font.color.rgb = RGBColor.from_string(t["primary"])
    p.paragraph_format.space_after = Pt(10)
    p2 = doc.add_paragraph(); r2 = p2.add_run(f"由 dsh-office 生成 · {datetime.date.today().isoformat()}")
    r2.font.size = Pt(9); r2.font.color.rgb = RGBColor.from_string(t["muted"]); set_run_ea(r2)

    for b in blocks:
        ty = b["type"]
        if ty == "h":
            lvl = b["level"]
            size = {1: 18, 2: 15.5, 3: 13, 4: 12, 5: 11, 6: 11}.get(lvl, 11)
            p = doc.add_paragraph()
            add_runs(p, b["text"], size=size, color=t["primary"], bold=True)
            p.paragraph_format.space_before = Pt(14 if lvl <= 2 else 10)
            p.paragraph_format.space_after = Pt(6)
            p.paragraph_format.keep_with_next = True
        elif ty == "p":
            p = doc.add_paragraph()
            add_runs(p, b["text"])
            p.paragraph_format.line_spacing = 1.45
            p.paragraph_format.space_after = Pt(6)
        elif ty == "li":
            style = "List Number" if b["ordered"] else "List Bullet"
            p = doc.add_paragraph(style=style)
            add_runs(p, b["text"])
            p.paragraph_format.line_spacing = 1.4
            p.paragraph_format.space_after = Pt(3)
            if b["level"]:
                p.paragraph_format.left_indent = Inches(0.25 * (b["level"] + 1))
        elif ty == "code":
            p = doc.add_paragraph()
            r = p.add_run(b["text"]); r.font.size = Pt(8.5); r.font.name = "Consolas"
            set_run_ea(r, "Consolas")
            p.paragraph_format.left_indent = Inches(0.2)
            p.paragraph_format.space_after = Pt(8)
        elif ty == "quote":
            p = doc.add_paragraph()
            add_runs(p, b["text"], color=t["muted"])
            p.paragraph_format.left_indent = Inches(0.3)
            p.paragraph_format.space_after = Pt(6)
        elif ty == "table":
            rows = [b["header"]] + b["rows"]
            cols = max(len(r) for r in rows)
            tbl = doc.add_table(rows=len(rows), cols=cols)
            tbl.style = "Table Grid"
            for ri, row in enumerate(rows):
                for ci in range(cols):
                    cell = tbl.cell(ri, ci)
                    cell.text = ""
                    par = cell.paragraphs[0]
                    txt = row[ci] if ci < len(row) else ""
                    add_runs(par, plain_inline(txt), size=9, bold=(ri == 0), color=(t["primary"] if ri == 0 else None))
                    if ri == 0:
                        set_cell_shading(cell, t["panel"])
            doc.add_paragraph().paragraph_format.space_after = Pt(4)
        elif ty == "hr":
            p = doc.add_paragraph(); p.add_run("—" * 30).font.color.rgb = RGBColor.from_string(t["border"])
    doc.save(out)


# ----------------------------------------------------------------------------- PPTX
def build_pptx(blocks, title, theme, out):
    from pptx import Presentation
    from pptx.util import Inches, Pt, Emu
    from pptx.dml.color import RGBColor
    from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
    from pptx.enum.shapes import MSO_SHAPE
    from pptx.oxml.ns import qn
    from pptx.oxml.xmlchemy import OxmlElement
    t = THEMES[theme]
    prs = Presentation()
    prs.slide_width = Inches(13.333); prs.slide_height = Inches(7.5)
    BLANK = prs.slide_layouts[6]

    def C(hexs):
        return RGBColor.from_string(hexs)

    def set_font(run, name="Microsoft YaHei"):
        run.font.name = name
        rPr = run._r.get_or_add_rPr()
        for tag in ("a:latin", "a:ea", "a:cs"):
            el = rPr.find(qn(tag))
            if el is None:
                el = OxmlElement(tag)
                rPr.append(el)
            el.set("typeface", name)

    def add_text(slide, x, y, w, h, lines, size=16, color=None, bold=False, align=PP_ALIGN.LEFT, valign=MSO_ANCHOR.TOP, font="Microsoft YaHei", spacing=1.18):
        tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
        tf = tb.text_frame; tf.word_wrap = True
        tf.vertical_anchor = valign
        tf.margin_left = 0; tf.margin_right = 0; tf.margin_top = 0; tf.margin_bottom = 0
        first = True
        for ln in lines:
            p = tf.paragraphs[0] if first else tf.add_paragraph()
            first = False
            p.alignment = align
            p.line_spacing = spacing
            if isinstance(ln, tuple):
                text, opts = ln
            else:
                text, opts = ln, {}
            r = p.add_run(); r.text = text
            r.font.size = Pt(opts.get("size", size))
            r.font.bold = opts.get("bold", bold)
            r.font.color.rgb = C(opts.get("color", color or t["ink"]))
            set_font(r, opts.get("font", font))
            if "indent" in opts:
                p.level = 0
                pPr = p._pPr if p._pPr is not None else p._p.get_or_add_pPr()
                pPr.set("marL", str(int(Inches(opts["indent"]))))
                pPr.set("indent", "0")
        return tb

    def add_bar(slide, x, y, w, h, color):
        sh = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
        sh.fill.solid(); sh.fill.fore_color.rgb = C(color); sh.line.fill.background()
        sh.shadow.inherit = False
        return sh

    page_no = {"n": 0}

    def new_slide_with_footer():
        s = prs.slides.add_slide(BLANK)
        page_no["n"] += 1
        # footer: title small + page
        add_text(s, 0.75, 7.02, 9.5, 0.28, [title], size=9, color=t["muted"])
        add_text(s, 11.9, 7.02, 0.7, 0.28, [f"{page_no['n']:02d}"], size=9, color=t["muted"], align=PP_ALIGN.RIGHT)
        return s

    def cover():
        s = new_slide_with_footer()
        add_bar(s, 0, 0, 13.333, 0.16, t["primary"])
        add_bar(s, 0.9, 2.55, 0.9, 0.07, t["primary"])
        add_text(s, 0.9, 2.8, 11.4, 1.5, [title], size=38, color=t["primary"], bold=True, spacing=1.12)
        add_text(s, 0.9, 4.45, 11.4, 0.5, ["dsh-office · Markdown 自动生成 · " + datetime.date.today().isoformat()], size=13, color=t["muted"])
        return s

    def section_slide(sec_title, items):
        # items: list of ('b'|'sub'|'p', text) ; split across slides if > 8 items
        chunks = []
        cur = []; count = 0
        for it in items:
            w = 0.75 if it[0] == "sub" else 1.0
            if cur and count + w > 8.2:
                chunks.append(cur); cur = []; count = 0
            cur.append(it); count += w
        if cur: chunks.append(cur)
        if not chunks: chunks = [[]]
        for ci, ch in enumerate(chunks):
            s = new_slide_with_footer()
            add_bar(s, 0.75, 0.62, 0.5, 0.06, t["primary"])
            st = sec_title + ("（续）" if ci > 0 else "")
            add_text(s, 0.75, 0.8, 11.8, 0.8, [st], size=26, color=t["primary"], bold=True)
            add_bar(s, 0.75, 1.62, 11.8, 0.012, t["border"])
            lines = []
            for kind, text in ch:
                if kind == "b":
                    lines.append(("• " + text, {"size": 17, "color": t["ink"]}))
                elif kind == "sub":
                    lines.append(("– " + text, {"size": 15.2, "color": t["muted"], "indent": 0.38}))
                else:
                    lines.append((text, {"size": 16.5, "color": t["ink"]}))
            if lines:
                add_text(s, 0.82, 1.9, 11.7, 4.95, lines, size=17, spacing=1.3)
        return chunks

    def table_slide(sec_title, header, rows):
        s = new_slide_with_footer()
        add_bar(s, 0.75, 0.62, 0.5, 0.06, t["primary"])
        add_text(s, 0.75, 0.8, 11.8, 0.8, [sec_title + "｜数据表"], size=24, color=t["primary"], bold=True)
        add_bar(s, 0.75, 1.62, 11.8, 0.012, t["border"])
        allrows = [header] + rows
        ncols = max(len(r) for r in allrows)
        nrows = len(allrows)
        max_rows = 11
        allrows = allrows[:max_rows]
        nrows = len(allrows)
        width = 11.8; height = min(5.0, 0.42 * nrows)
        shape = s.shapes.add_table(nrows, ncols, Inches(0.77), Inches(1.92), Inches(width), Inches(height))
        table = shape.table
        for ri, row in enumerate(allrows):
            for ci in range(ncols):
                cell = table.cell(ri, ci)
                cell.text = ""
                cell.margin_left = Inches(0.08); cell.margin_right = Inches(0.06)
                cell.margin_top = Inches(0.03); cell.margin_bottom = Inches(0.03)
                tf = cell.text_frame; tf.word_wrap = True
                p = tf.paragraphs[0]
                r = p.add_run(); r.text = plain_inline(row[ci]) if ci < len(row) else ""
                r.font.size = Pt(11 if ri == 0 else 10)
                r.font.bold = (ri == 0)
                r.font.color.rgb = C(t["primary"] if ri == 0 else t["ink"])
                set_font(r)
                cell.fill.solid()
                cell.fill.fore_color.rgb = C(t["panel"] if ri == 0 else ("FFFFFF" if ri % 2 else "F8FAFC"))

    cover()
    sections = []  # each {title, items:[(kind,text)], tables:[(header,rows)]}
    cur = None
    for b in blocks:
        ty = b["type"]
        if ty == "h" and b["level"] == 1:
            continue  # title covered already
        if ty == "h":
            if b["level"] == 2 or cur is None:
                cur = {"title": plain_inline(b["text"]), "items": [], "tables": []}
                sections.append(cur)
            else:
                cur["items"].append(("b", plain_inline(b["text"])))
        elif ty == "li":
            kind = "sub" if b["level"] else "b"
            cur = cur or {"title": "内容", "items": [], "tables": []}
            if cur not in sections: sections.append(cur)
            cur["items"].append((kind, plain_inline(b["text"])))
        elif ty == "p":
            cur = cur or {"title": "内容", "items": [], "tables": []}
            if cur not in sections: sections.append(cur)
            cur["items"].append(("p", plain_inline(b["text"])))
        elif ty == "table":
            cur = cur or {"title": "数据表", "items": [], "tables": []}
            if cur not in sections: sections.append(cur)
            cur["tables"].append((b["header"], b["rows"]))
        elif ty == "code":
            cur = cur or {"title": "代码", "items": [], "tables": []}
            if cur not in sections: sections.append(cur)
            for ln in b["text"].splitlines()[:10]:
                cur["items"].append(("sub", ln))
        elif ty == "quote":
            cur = cur or {"title": "引述", "items": [], "tables": []}
            if cur not in sections: sections.append(cur)
            cur["items"].append(("p", plain_inline(b["text"])))
    for sec in sections:
        if sec["items"]:
            section_slide(sec["title"], sec["items"])
        for (header, rows) in sec["tables"]:
            table_slide(sec["title"], header, rows)
    if not sections:
        section_slide("内容", [("p", "（空文档）")])
    prs.save(out)


# ----------------------------------------------------------------------------- main
def main():
    try:
        raw = sys.stdin.read()
        spec = json.loads(raw)
    except Exception as e:
        print(json.dumps({"ok": False, "error": "invalid JSON input: %s" % e}))
        return
    md = spec.get("markdown") or ""
    if not md.strip():
        print(json.dumps({"ok": False, "error": "markdown is empty"}))
        return
    title = norm_title(md, spec.get("title"))
    theme = spec.get("theme") or "navy"
    if theme not in THEMES:
        theme = "navy"
    out_dir = spec.get("out_dir") or os.getcwd()
    os.makedirs(out_dir, exist_ok=True)
    slug = safe_slug(spec.get("slug") or title)
    formats = spec.get("formats") or ["md", "html", "docx", "pptx"]
    blocks = parse_markdown(md)
    files = {}
    try:
        if "md" in formats:
            p = os.path.join(out_dir, slug + ".md")
            open(p, "w", encoding="utf-8").write(md.replace("\r\n", "\n"))
            files["md"] = os.path.abspath(p)
        if "html" in formats:
            p = os.path.join(out_dir, slug + ".html")
            open(p, "w", encoding="utf-8").write(build_html(md, blocks, title, theme))
            files["html"] = os.path.abspath(p)
        if "docx" in formats:
            p = os.path.join(out_dir, slug + ".docx")
            build_docx(blocks, title, theme, p)
            files["docx"] = os.path.abspath(p)
        if "pptx" in formats:
            p = os.path.join(out_dir, slug + ".pptx")
            build_pptx(blocks, title, theme, p)
            files["pptx"] = os.path.abspath(p)
    except ImportError as e:
        print(json.dumps({"ok": False, "error": "缺少 Python 库：%s" % e,
                          "hint": "运行 python -m pip install python-pptx python-docx Pillow"}, ensure_ascii=False))
        return
    except Exception as e:
        print(json.dumps({"ok": False, "error": "%s: %s" % (type(e).__name__, e)}, ensure_ascii=False))
        return
    stats = {
        "blocks": len(blocks),
        "headings": sum(1 for b in blocks if b["type"] == "h"),
        "tables": sum(1 for b in blocks if b["type"] == "table"),
        "lists": sum(1 for b in blocks if b["type"] == "li"),
        "chars": len(md),
    }
    print(json.dumps({"ok": True, "title": title, "slug": slug, "out_dir": os.path.abspath(out_dir),
                      "theme": theme, "files": files, "stats": stats}, ensure_ascii=False))


if __name__ == "__main__":
    main()
