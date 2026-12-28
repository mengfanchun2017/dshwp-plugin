#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
dsh-office · pptx_qa.py

本地 .pptx 质检与兼容字体归一化（PowerPoint / WPS 通用）。
依赖：python-pptx（必须）；无需 Office/WPS 本体。

用法：
  python pptx_qa.py inspect <file.pptx> [--max-overlap 0.35]
  python pptx_qa.py normalize <file.pptx> --out <out.pptx> [--font "Microsoft YaHei"]

输出：stdout 一行 JSON（utf-8）。
"""
import sys, json, zipfile, os, re, argparse

def out(obj, code=0):
    sys.stdout.write(json.dumps(obj, ensure_ascii=False))
    sys.stdout.flush()
    sys.exit(code)

EMU_PER_PT = 12700.0

def emu2pt(v):
    return None if v is None else round(v / EMU_PER_PT, 1)

def inspect(path, max_overlap=0.35):
    from pptx import Presentation
    from pptx.util import Emu
    if not os.path.isfile(path):
        return {"ok": False, "error": "file not found: %s" % path}
    prs = Presentation(path)
    sw = prs.slide_width; sh = prs.slide_height
    fonts = {}; sizes = {}; small = 0; total_runs = 0; no_ea = 0; ea_count = 0
    slides_report = []
    for idx, slide in enumerate(prs.slides, 1):
        oob = []; tboxes = []; pics = []; shapes_n = 0; text_chars = 0
        min_pt = None; max_pt = None
        for shape in slide.shapes:
            shapes_n += 1
            l, t, w, h = shape.left, shape.top, shape.width, shape.height
            if None not in (l, t, w, h):
                r, b = l + w, t + h
                if l < -EMU_PER_PT or t < -EMU_PER_PT or r > sw + EMU_PER_PT or b > sh + EMU_PER_PT:
                    oob.append({"name": shape.name, "x": emu2pt(l), "y": emu2pt(t),
                                "w": emu2pt(w), "h": emu2pt(h), "right": emu2pt(r), "bottom": emu2pt(b)})
                rect = (l, t, r, b)
                if shape.shape_type == 13:  # PICTURE
                    pics.append((shape.name, rect))
                if shape.has_text_frame and shape.shape_type == 17:  # TEXT_BOX
                    tboxes.append((shape.name, rect))
            if shape.has_text_frame:
                for para in shape.text_frame.paragraphs:
                    for run in para.runs:
                        text_chars += len(run.text or "")
                        total_runs += 1
                        nm = run.font.name or "(inherited)"
                        fonts[nm] = fonts.get(nm, 0) + 1
                        sz = run.font.size.pt if run.font.size is not None else None
                        key = str(sz) if sz is not None else "inherited"
                        sizes[key] = sizes.get(key, 0) + 1
                        if sz is not None:
                            min_pt = sz if min_pt is None else min(min_pt, sz)
                            max_pt = sz if max_pt is None else max(max_pt, sz)
                            if sz < 9.0: small += 1
        # overlap between text boxes and pictures (text-on-text or text-on-picture)
        overl = []
        cand = [("text", n, r) for n, r in tboxes] + [("pic", n, r) for n, r in pics]
        for i in range(len(cand)):
            for j in range(i + 1, len(cand)):
                k1, n1, a = cand[i]; k2, n2, b = cand[j]
                iw = min(a[2], b[2]) - max(a[0], b[0]); ih = min(a[3], b[3]) - max(a[1], b[1])
                if iw <= 0 or ih <= 0: continue
                area = iw * ih
                amin = min((a[2]-a[0])*(a[3]-a[1]), (b[2]-b[0])*(b[3]-b[1]))
                if amin > 0 and area / amin >= max_overlap:
                    overl.append({"a": "%s:%s" % (k1, n1), "b": "%s:%s" % (k2, n2), "ratio": round(area / amin, 2)})
        slides_report.append({
            "slide": idx, "shapes": shapes_n, "textboxes": len(tboxes), "pictures": len(pics),
            "chars": text_chars, "out_of_bounds": oob, "overlaps": overl[:12],
            "min_font_pt": min_pt, "max_font_pt": max_pt,
        })
    # EA typeface scan on raw xml
    with zipfile.ZipFile(path) as z:
        for n in z.namelist():
            if re.match(r"ppt/slides/slide\d+\.xml$", n):
                x = z.read(n).decode("utf-8", "ignore")
                blocks = re.findall(r"<a:rPr[^>]*>.*?</a:rPr>|<a:rPr[^>]*/>", x, re.S)
                for b in blocks:
                    ea_count += 1
                    if "<a:ea" not in b: no_ea += 1
                break  # slide1 only as quick indicator; per-run count already in fonts
    return {
        "ok": True, "file": path, "size_bytes": os.path.getsize(path),
        "slides": len(prs.slides), "slide_size_pt": [emu2pt(sw), emu2pt(sh)],
        "runs": total_runs, "fonts": fonts, "font_sizes": sizes,
        "min_font_pt": min_pt if 'min_pt' in dir() else None,
        "tiny_runs_lt9pt": small,
        "compat": {
            "note": "PowerPoint 与 WPS 都读取 OOXML；跨端一致的要点是每个 run 的 a:latin/a:ea/a:cs 显式写同一字体、不用继承主题字体、尽量不用自动编号/自动缩放。",
            "slide1_rPr_blocks": ea_count, "slide1_missing_ea": no_ea,
        },
        "slides_detail": slides_report,
        "summary": {
            "out_of_bounds": sum(len(s["out_of_bounds"]) for s in slides_report),
            "overlaps": sum(len(s["overlaps"]) for s in slides_report),
            "tiny_runs_lt9pt": small,
        },
    }

def normalize(path, out_path, font):
    from pptx import Presentation
    from pptx.oxml.ns import qn
    from pptx.oxml.xmlchemy import OxmlElement
    if not os.path.isfile(path):
        return {"ok": False, "error": "file not found: %s" % path}
    if os.path.abspath(path) == os.path.abspath(out_path):
        return {"ok": False, "error": "refuse to overwrite input; pass a different --out"}
    prs = Presentation(path)
    runs = 0; changed = 0
    for slide in prs.slides:
        for shape in slide.shapes:
            if not shape.has_text_frame: continue
            for para in shape.text_frame.paragraphs:
                for run in para.runs:
                    runs += 1
                    before = run.font.name
                    run.font.name = font
                    rPr = run._r.get_or_add_rPr()
                    latin = rPr.find(qn("a:latin"))
                    # ensure latin first, ea after, cs after ea
                    if latin is None:
                        latin = OxmlElement("a:latin"); rPr.append(latin)
                    latin.set("typeface", font)
                    for tag, anchor in (("a:ea", "a:latin"), ("a:cs", "a:ea")):
                        el = rPr.find(qn(tag))
                        if el is None:
                            el = OxmlElement(tag)
                            anchor_el = rPr.find(qn(anchor))
                            if anchor_el is not None:
                                anchor_el.addnext(el)
                            else:
                                rPr.append(el)
                        el.set("typeface", font)
                    if before != font: changed += 1
    out_dir = os.path.dirname(os.path.abspath(out_path))
    if out_dir and not os.path.isdir(out_dir): os.makedirs(out_dir, exist_ok=True)
    prs.save(out_path)
    return {"ok": True, "out": out_path, "font": font, "runs": runs, "changed_runs": changed,
            "size_bytes": os.path.getsize(out_path)}

def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd")
    a = sub.add_parser("inspect"); a.add_argument("path"); a.add_argument("--max-overlap", type=float, default=0.35)
    b = sub.add_parser("normalize"); b.add_argument("path"); b.add_argument("--out", required=True); b.add_argument("--font", default="Microsoft YaHei")
    args = ap.parse_args()
    try:
        if args.cmd == "inspect":
            res = inspect(args.path, args.max_overlap)
        elif args.cmd == "normalize":
            res = normalize(args.path, args.out, args.font)
        else:
            res = {"ok": False, "error": "unknown command; use inspect|normalize"}
        out(res, 0 if res.get("ok") else 2)
    except ImportError as e:
        out({"ok": False, "error": "缺少 Python 库：%s。请运行：python -m pip install python-pptx Pillow" % e}, 3)
    except Exception as e:
        out({"ok": False, "error": "%s: %s" % (type(e).__name__, e)}, 4)

if __name__ == "__main__":
    main()
