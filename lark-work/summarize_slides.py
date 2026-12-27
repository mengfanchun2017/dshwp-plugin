import sys, re
import xml.etree.ElementTree as ET
p=r'C:\dsh\dw-plugin\lark-work\QfL5-slides.xml'
tree=ET.parse(p); root=tree.getroot()
ns={'s':'https://www.larkoffice.com/sml/2.0'}
print('ROOT', root.tag, root.attrib)
print('theme:', ET.tostring(root.find('s:theme',ns),encoding='unicode')[:800])
for si,slide in enumerate(root.findall('s:slide',ns),1):
    print('\n===== SLIDE',si,slide.attrib,'=====')
    for sh in slide.findall('.//s:shape',ns):
        texts=[]
        for pp in sh.findall('.//s:p',ns):
            t=''.join(pp.itertext()).strip()
            if t: texts.append(t)
        txt=' | '.join(texts)
        print(f"  shape id={sh.get('id')} type={sh.get('type')} x={sh.get('topLeftX')} y={sh.get('topLeftY')} w={sh.get('width')} h={sh.get('height')} :: {txt[:120]!r}")
    # other elements
    for tag in ['img','line','group','table','chart','whiteboard']:
        for el in slide.findall(f'.//s:{tag}',ns):
            print('  ',tag,el.attrib)
