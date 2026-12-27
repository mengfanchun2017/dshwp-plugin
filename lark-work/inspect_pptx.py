from pptx import Presentation
p=Presentation(r'C:\dsh\dw-plugin\lark-work\verify\verify-slides.pptx')
print('slides',len(p.slides),'size',p.slide_width,p.slide_height)
for si,s in enumerate(p.slides,1):
    print('--- slide',si,'shapes',len(s.shapes))
    for sh in s.shapes:
        t=''
        if sh.has_text_frame: t=sh.text_frame.text.replace('\n',' / ')[:60]
        print(sh.shape_type, sh.name, round(sh.left/914400,2) if sh.left is not None else None, round(sh.top/914400,2) if sh.top is not None else None, round(sh.width/914400,2) if sh.width is not None else None, round(sh.height/914400,2) if sh.height is not None else None, repr(t))
