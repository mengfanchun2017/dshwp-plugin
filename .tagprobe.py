import sys, re
from pathlib import Path
from collections import Counter, defaultdict
sys.path.insert(0, r"C:\dsh\dw-plugin\dsh-getbrain")
import gn

base = Path(r"C:\dsh\data-getbrain\current")
tag_count = Counter()          # 内容标签 -> 笔记数
note_tags = Counter()          # 每条笔记有几个内容标签
kb_count = Counter()
multi = 0
total = 0
for f in sorted(base.glob("*.md")):
    h = gn._parse_md_head(f)
    if not h.get("note_id"):
        continue
    total += 1
    ct = gn._content_tags(h)
    note_tags[len(ct)] += 1
    if len(ct) > 1:
        multi += 1
    for t in ct:
        tag_count[t] += 1
    for k in (h.get("topics") or ["(未归知识库)"]):
        kb_count[k] += 1

print("notes:", total)
print("content-tag distinct:", len(tag_count))
print("notes with >1 content tag:", multi)
print("tag count dist:", sorted(note_tags.items())[:8])
print("top tags:", tag_count.most_common(15))
print("kb distinct:", len(kb_count))
