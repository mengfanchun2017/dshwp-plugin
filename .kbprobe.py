# 只读诊断：拉平台原始 topics，看有没有层级字段。凭据只读不打印。
import io, json, sys, re, urllib.request, urllib.error, hashlib, time
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
HOME = Path.home()
STORE = HOME / ".dsh" / ".credentials.yaml"


def load_store():
    txt = STORE.read_text(encoding="utf-8")
    # 结构：records:  <ref>: {kind, payload:{...}}  以及 refs: <name>: <recordKey>
    records = {}
    m = re.search(r"^records:\n((?:  .*\n|\n)*?)(?=^[a-z]+:|\Z)", txt, re.M | re.S)
    body = m.group(1) if m else ""
    # 逐个 record 块（两空格缩进起头）
    for blk in re.split(r"\n(?=  \S)", body):
        lines = [l for l in blk.splitlines() if l.strip()]
        if not lines:
            continue
        name = lines[0].strip().rstrip(":")
        fields = {}
        cur = None
        for l in lines[1:]:
            mm = re.match(r"^    ([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$", l)
            if mm:
                cur = mm.group(1)
                fields[cur] = mm.group(2).strip()
            elif re.match(r"^      ([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$", l) and cur == "payload":
                pass
        records[name] = fields
    # payload 里的字段（secret/token）
    payloads = {}
    for blk in re.split(r"\n(?=  \S)", body):
        lines = [l for l in blk.splitlines() if l.strip()]
        if not lines:
            continue
        name = lines[0].strip().rstrip(":")
        pm = re.search(r"^    payload:\n((?:      .*\n?)+)", blk, re.M)
        pd = {}
        if pm:
            for l in pm.group(1).splitlines():
                mm = re.match(r"^      ([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$", l)
                if mm:
                    pd[mm.group(1)] = mm.group(2).strip()
        payloads[name] = pd
    return records, payloads


records, payloads = load_store()
refs = {}
rm = re.search(r"^refs:\n((?:  .*\n?)+)", STORE.read_text(encoding="utf-8"), re.M)
if rm:
    for l in rm.group(1).splitlines():
        mm = re.match(r"^  ([A-Za-z0-9_]+):\s*(.*)$", l)
        if mm:
            refs[mm.group(1)] = mm.group(2).strip()

key = refs.get("GETNOTE_API_KEY", "")
cid = refs.get("GETNOTE_CLIENT_ID", "")
print("creds found:", bool(key), bool(cid), "len(key)=", len(key))
BASE = "https://openapi.biji.com/open/api/v1"


def call(path, params=None):
    url = BASE + path + ("?" + urllib.parse.urlencode(params) if params else "")
    req = urllib.request.Request(url, method="GET")
    req.add_header("Content-Type", "application/json")
    req.add_header("Authorization", key)
    req.add_header("X-Client-ID", cid)
    req.add_header("Accept", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "replace")


import urllib.parse
st, body = call("/resource/knowledge/list", {"page": 1, "size": 5})
print("status:", st)
d = json.loads(body)
print("top keys:", list(d.keys()))
data = d.get("data") or {}
print("data keys:", list(data.keys()) if isinstance(data, dict) else type(data))
lst = data.get("list") or data.get("topics") or (data if isinstance(data, list) else [])
print("count:", len(lst) if isinstance(lst, list) else "n/a")
if isinstance(lst, list) and lst:
    print("first item keys:", sorted(lst[0].keys()))
    print("first item:", json.dumps(lst[0], ensure_ascii=False)[:800])
