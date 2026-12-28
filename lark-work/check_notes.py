from pptx import Presentation
for p in [r'C:\dsh\dw-plugin\技术管理办公室技术序列-孟繁春1.1-20261228-内容版.pptx', r'C:\dsh\dw-plugin\技术管理办公室技术序列-孟繁春1.1-20261228-大字版.pptx']:
    prs=Presentation(p); s=prs.slides[8]
    note=''
    try: note=s.notes_slide.notes_text_frame.text
    except Exception as e: note='ERR '+str(e)
    print(p.split('\\')[-1], 'slides',len(prs.slides),'notes9',repr(note[:90]))
