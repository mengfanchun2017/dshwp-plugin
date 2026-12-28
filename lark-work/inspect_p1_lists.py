import re, xml.etree.ElementTree as ET
x=open(r'C:\dsh\dw-plugin\lark-work\QfL5-slides.BACKUP-original.xml',encoding='utf-8').read()
s=x[x.find('<slide id="pYX"'):x.find('</slide>',x.find('<slide id="pYX"'))+8]
# print shapes with ol count and first few texts
root=ET.fromstring('<root xmlns="https://www.larkoffice.com/sml/2.0">'+s+'</root>')
ns={'s':'https://www.larkoffice.com/sml/2.0'}
for sh in root.findall('.//s:shape',ns):
    ols=sh.findall('.//s:ol',ns)
    if ols:
        print('SHAPE',sh.get('id'),'ols',len(ols),'lis',len(sh.findall('.//s:li',ns)))
        for oi,ol in enumerate(ols):
            lis=ol.findall('s:li',ns)
            texts=[''.join(li.itertext()).strip().replace('\n',' ')[:30] for li in lis]
            print('  ol',oi,'style',ol.get('listStyle'),'lis',len(lis),texts)
