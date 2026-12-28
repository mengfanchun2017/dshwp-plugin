from pptx import Presentation
import os
for p in [r'C:\dsh\dw-plugin\技术管理办公室技术序列-孟繁春1.1-20261228-内容版.pptx', r'C:\dsh\dw-plugin\技术管理办公室技术序列-孟繁春1.1-20261228-大字版.pptx']:
    prs=Presentation(p)
    print(os.path.basename(p), 'slides', len(prs.slides), 'media', len([n for n in __import__('zipfile').ZipFile(p).namelist() if n.startswith('ppt/media/')]))
    for i,s in enumerate(prs.slides,1):
        t=' '.join(sh.text_frame.text for sh in s.shapes if sh.has_text_frame)
        if i in (5,8,9): print('  ',i, 'p5imgs',sum(1 for sh in s.shapes if sh.shape_type==13), 'title hint', t[:40].replace('\n',' '))
