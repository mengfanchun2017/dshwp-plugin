from pptx import Presentation
import re
for p in [r'C:\dsh\dw-plugin\技术管理办公室技术序列-孟繁春1.1-20261228-内容版.pptx', r'C:\dsh\dw-plugin\技术管理办公室技术序列-孟繁春1.1-20261228-大字版.pptx']:
    prs=Presentation(p); print('\n',p.split('\\')[-1], 'slides',len(prs.slides))
    for i,s in enumerate(prs.slides,1):
        t=' '.join(sh.text_frame.text for sh in s.shapes if sh.has_text_frame)
        print(i, 'imgs',sum(1 for sh in s.shapes if sh.shape_type==13), 'pages', f'{i:02d} / 09' in t, 'tag', ('第一块' in t or '第二块' in t or '第三块' in t))
