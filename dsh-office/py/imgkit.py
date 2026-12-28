#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
dsh-office · imgkit.py

轻量图片加工（Pillow）。从竞聘 PPT 的素材处理沉淀：
  - info       读取尺寸
  - trim       去白边（阈值可调）
  - crop       按像素坐标裁切
  - resize     等比缩到指定宽
  - heic2jpg   iPhone HEIC 转 JPG（需 pillow-heif）
  - stack      多图（竖/横）拼接为长图，等高/同宽
  - html2png   HTML 表格/页面用 Edge 无头模式截图

输入：stdin 或 --spec 文件里的一个 JSON 对象，其中 op 指定操作；
相对路径相对当前工作目录。输出：一行 JSON。
"""
import sys, os, json, argparse, subprocess, tempfile, time, shutil

def out(obj, code=0):
    sys.stdout.write(json.dumps(obj, ensure_ascii=False))
    sys.stdout.flush()
    sys.exit(code)

def pil():
    from PIL import Image
    return Image

def open_rgb(path):
    from PIL import Image
    if not os.path.isfile(path):
        raise FileNotFoundError(path)
    return Image.open(path).convert("RGB")

def save_jpg(img, output, quality=92):
    d = os.path.dirname(os.path.abspath(output))
    if d and not os.path.isdir(d): os.makedirs(d, exist_ok=True)
    ext = os.path.splitext(output)[1].lower()
    if ext in (".jpg", ".jpeg"):
        img.save(output, quality=int(quality), subsampling=0)
    else:
        img.save(output)

def op_info(spec):
    from PIL import Image
    p = spec["input"]
    if not os.path.isfile(p):
        return {"ok": False, "error": "file not found: %s" % p}
    try:
        im = Image.open(p)
        return {"ok": True, "input": p, "size": list(im.size), "mode": im.mode,
                "height_over_width": round(im.height / im.width, 4)}
    except Exception as e:
        return {"ok": False, "error": "%s: %s" % (type(e).__name__, e),
                "hint": "HEIC 需先安装 pillow-heif：python -m pip install pillow-heif"}

def op_heic2jpg(spec):
    from PIL import Image
    try:
        import pillow_heif
        pillow_heif.register_heif_opener()
    except ImportError:
        return {"ok": False, "error": "缺少 pillow-heif，请运行：python -m pip install pillow-heif"}
    im = open_rgb(spec["input"])
    mw = spec.get("maxWidth") or spec.get("max_width")
    if mw and im.width > int(mw):
        im = im.resize((int(mw), int(im.height * int(mw) / im.width)), Image.LANCZOS)
    save_jpg(im, spec["output"], spec.get("quality", 92))
    return {"ok": True, "output": spec["output"], "size": list(im.size)}

def load_rgb_norm(spec):
    """读取 + 可选 heic"""
    p = spec["input"]
    if not os.path.isfile(p): raise FileNotFoundError(p)
    from PIL import Image
    if p.lower().endswith(".heic") or p.lower().endswith(".heif"):
        try:
            import pillow_heif
            pillow_heif.register_heif_opener()
        except ImportError:
            raise RuntimeError("缺少 pillow-heif，请运行：python -m pip install pillow-heif")
    return Image.open(p).convert("RGB")

def op_trim(spec):
    from PIL import Image
    im = load_rgb_norm(spec)
    thr = int(spec.get("threshold", 248))
    pad = int(spec.get("pad", 16))
    g = im.convert("L").point(lambda v: 255 if v < thr else 0)
    bbox = g.getbbox()
    if not bbox:
        return {"ok": False, "error": "整张图都在阈值之上，无法 trim（threshold=%d）" % thr}
    x0, y0, x1, y1 = bbox
    box = (max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad))
    res = im.crop(box)
    save_jpg(res, spec["output"], spec.get("quality", 92))
    return {"ok": True, "output": spec["output"], "size": list(res.size), "bbox": list(box)}

def op_crop(spec):
    im = load_rgb_norm(spec)
    x0, y0, x1, y1 = [int(v) for v in spec["box"]]
    x0 = max(0, x0); y0 = max(0, y0); x1 = min(im.width, x1); y1 = min(im.height, y1)
    if x1 <= x0 or y1 <= y0:
        return {"ok": False, "error": "invalid box %s for image %s" % (spec["box"], im.size)}
    res = im.crop((x0, y0, x1, y1))
    save_jpg(res, spec["output"], spec.get("quality", 92))
    return {"ok": True, "output": spec["output"], "size": list(res.size)}

def op_resize(spec):
    from PIL import Image
    im = load_rgb_norm(spec)
    w = int(spec["width"])
    nh = int(round(im.height * w / im.width))
    res = im.resize((w, nh), Image.LANCZOS)
    save_jpg(res, spec["output"], spec.get("quality", 92))
    return {"ok": True, "output": spec["output"], "size": list(res.size)}

def op_stack(spec):
    from PIL import Image
    ins = spec["inputs"]
    ims = [load_rgb_norm({"input": p}) for p in ins]
    width = int(spec.get("width") or max(i.width for i in ims))
    gap = int(spec.get("gap", 14))
    bghex = str(spec.get("bg", "#f5f8fb")).lstrip("#")
    bg = tuple(int(bghex[i:i + 2], 16) for i in (0, 2, 4))
    direction = spec.get("direction", "v")
    panels = []
    for im in ims:
        if direction == "v":
            h = int(round(im.height * width / im.width))
            panels.append(im.resize((width, h), Image.LANCZOS))
        else:
            panels.append(im)
    if direction == "v":
        W = width; H = sum(p.height for p in panels) + gap * (len(panels) - 1)
        canvas = Image.new("RGB", (W, H), bg); y = 0
        for p in panels:
            canvas.paste(p, (0, y)); y += p.height + gap
    else:
        H = max(p.height for p in panels); W = sum(p.width for p in panels) + gap * (len(panels) - 1)
        canvas = Image.new("RGB", (W, H), bg); x = 0
        for p in panels:
            canvas.paste(p, (x, 0)); x += p.width + gap
    save_jpg(canvas, spec["output"], spec.get("quality", 92))
    return {"ok": True, "output": spec["output"], "size": list(canvas.size),
            "height_over_width": round(canvas.height / canvas.width, 4)}

def find_edge():
    cands = []
    if os.environ.get("DSH_PPTX_EDGE"):
        cands.append(os.environ["DSH_PPTX_EDGE"])
    for base in (os.environ.get("PROGRAMFILES(X86)", r"C:\Program Files (x86)"), os.environ.get("PROGRAMFILES", r"C:\Program Files")):
        cands.append(os.path.join(base, r"Microsoft\Edge\Application\msedge.exe"))
    for c in cands:
        if c and os.path.isfile(c): return c
    return None

def op_html2png(spec):
    html = spec.get("html")
    if html and os.path.isfile(html):
        url = "file:///" + os.path.abspath(html).replace("\\", "/")
    elif html and ("<" in html and ">" in html):
        d = tempfile.mkdtemp(prefix="dsh-office-html-")
        hp = os.path.join(d, "page.html")
        open(hp, "w", encoding="utf-8").write(html)
        url = "file:///" + hp.replace("\\", "/")
        spec.setdefault("_tmp", d)
    else:
        if os.path.isfile(html):
            url = "file:///" + os.path.abspath(html).replace("\\", "/")
        else:
            return {"ok": False, "error": "html 既不是文件也不是 HTML 文本"}
    edge = find_edge()
    if not edge:
        return {"ok": False, "error": "找不到 Microsoft Edge（可用环境变量 DSH_PPTX_EDGE 指定）"}
    out_path = os.path.abspath(spec["output"])
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    if os.path.exists(out_path): os.remove(out_path)
    width = int(spec.get("width", 1700)); height = int(spec.get("height", 800))
    scale = spec.get("scale", 1)
    prof = tempfile.mkdtemp(prefix="dsh-office-edge-")
    try:
        cmd = [edge, "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
               "--user-data-dir=" + prof, "--hide-scrollbars", "--force-device-scale-factor=%s" % scale,
               "--window-size=%d,%d" % (width, height), "--screenshot=" + out_path, url]
        subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60)
        for _ in range(20):
            if os.path.isfile(out_path) and os.path.getsize(out_path) > 0: break
            time.sleep(0.3)
    finally:
        shutil.rmtree(prof, ignore_errors=True)
        if spec.get("_tmp"): shutil.rmtree(spec["_tmp"], ignore_errors=True)
    if not os.path.isfile(out_path):
        return {"ok": False, "error": "Edge 未产出截图（headless 失败或超时）"}
    return {"ok": True, "output": out_path, "size_bytes": os.path.getsize(out_path)}

OPS = {"info": op_info, "trim": op_trim, "crop": op_crop, "resize": op_resize,
       "heic2jpg": op_heic2jpg, "stack": op_stack, "html2png": op_html2png}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--spec")
    args = ap.parse_args()
    try:
        raw = open(args.spec, encoding="utf-8").read() if args.spec else sys.stdin.read()
        spec = json.loads(raw)
        op = spec.get("op")
        if op not in OPS:
            out({"ok": False, "error": "unknown op: %s; supported: %s" % (op, ", ".join(OPS))})
            return
        res = OPS[op](spec)
        out(res)
    except Exception as e:
        msg = "%s: %s" % (type(e).__name__, e)
        hint = ""
        if "No module named" in msg or "cannot import" in msg:
            hint = "；缺少 Python 库，请运行：python -m pip install Pillow pillow-heif"
        out({"ok": False, "error": msg + hint})

if __name__ == "__main__":
    main()
