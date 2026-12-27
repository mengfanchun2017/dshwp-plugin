import sys
from pypdf import PdfReader
for p in [r'C:\dsh\dw-plugin\lark-work\job-notice.pdf', r'C:\dsh\dw-plugin\lark-work\gallup-top5.pdf']:
    print('\n' + '='*30, p, '='*30)
    r=PdfReader(p)
    print('pages:', len(r.pages))
    for i,pg in enumerate(r.pages,1):
        try:
            t=pg.extract_text() or ''
        except Exception as e:
            t='[ERR %s]'%e
        print(f'--- page {i} ---')
        print(t[:6000])
