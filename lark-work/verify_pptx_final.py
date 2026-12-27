from pptx import Presentation
import zipfile
p=r'C:\dsh\dw-plugin\技术管理办公室技术序列-孟繁春1.1-20261227.pptx'
prs=Presentation(p)
print('slides',len(prs.slides),'size',prs.slide_width,prs.slide_height)
for i,s in enumerate(prs.slides,1):
    texts=' '.join(sh.text_frame.text for sh in s.shapes if sh.has_text_frame)
    print(i,'shapes',len(s.shapes),'images',sum(1 for sh in s.shapes if sh.shape_type==13),'has page',f'{i:02d} / 09' in texts)
with zipfile.ZipFile(p) as z:
    names=z.namelist()
    print('media files', len([n for n in names if n.startswith('ppt/media/')]))
    found=[]
    for n in names:
        if n.endswith('.xml'):
            d=z.read(n)
            if b'0000023160' in d: found.append(n)
    print('files containing 0000023160:', found)
