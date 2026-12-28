import xml.etree.ElementTree as ET, copy, re, html
src=r'C:\dsh\dw-plugin\lark-work\QfL5-slides.BACKUP-original.xml'
raw=open(src,encoding='utf-8').read().replace(' xmlns="https://www.larkoffice.com/sml/2.0"','')
tree=ET.ElementTree(ET.fromstring(raw)); pres=tree.getroot()
slide=None
for s in pres.findall('slide'):
    if s.get('id')=='pYX': slide=s
assert slide is not None
# page number 01/09
for sp in slide.iter('span'):
    if sp.text and sp.text.strip()=='01 / 05': sp.text='01 / 09'
# convert ol groups to zero-padded plain paragraphs
for content in slide.findall('.//content'):
    for a in ['list','listStyle']:
        if a in content.attrib: content.attrib.pop(a)
    cnt=0
    idx=0
    while idx < len(content):
        ch=content[idx]
        if ch.tag=='ol':
            newps=[]
            for li in ch.findall('li'):
                for p in li.findall('p'):
                    cnt+=1
                    p2=copy.deepcopy(p)
                    for a in ['list','listStyle','marginLeft','indent']:
                        if a in p2.attrib: p2.attrib.pop(a)
                    p2.set('marginLeft','20'); p2.set('indent','-20')
                    sp=p2.find('span')
                    if sp is not None:
                        b=copy.deepcopy(sp); b.text=f'{cnt:02d}. '; p2.insert(list(p2).index(sp),b)
                    else:
                        p2.text=f'{cnt:02d}. '+(p2.text or '')
                    newps.append(p2)
            content.remove(ch)
            for k,p2 in enumerate(newps): content.insert(idx+k,p2)
            idx+=len(newps)
        else:
            idx+=1
# add tag shape after <data> open; plain tags
data=slide.find('data')
def tag_shape(text,fs):
    t=ET.SubElement(data,'shape',{'width':'102.96','height':'16','topLeftX':'817.2','topLeftY':'47','type':'text'})
    # move to front
    data.remove(t); data.insert(0,t)
    c=ET.SubElement(t,'content',{'verticalAlign':'top','fontSize':str(fs),'fontFamily':'Microsoft YaHei','color':'rgba(31, 78, 121, 1)','bold':'true','italic':'false','underline':'false','strikethrough':'false','lineSpacing':'multiple:1.2','textAlign':'right','defaultTabSize':'36'})
    p=ET.SubElement(c,'p',{'textAlign':'right','lineSpacing':'multiple:1.2','defaultTabSize':'36'})
    sp=ET.SubElement(p,'span',{'color':'rgba(31, 78, 121, 1)','fontSize':str(fs),'fontFamily':'Microsoft YaHei','bold':'true','italic':'false','strikethrough':'false','underline':'false'})
    sp.text=text
# make two versions
import copy as cp
for folder,big,rootid,fs in [('pages_v3',False,'pYX',10),('pages_big',True,'plS',12)]:
    s2=cp.deepcopy(slide); s2.set('id',rootid)
    # add tag to copy data
    d=s2.find('data')
    t=ET.SubElement(d,'shape',{'width':'102.96','height':'16','topLeftX':'817.2','topLeftY':'47','type':'text'})
    d.remove(t); d.insert(0,t)
    c=ET.SubElement(t,'content',{'verticalAlign':'top','fontSize':str(fs),'fontFamily':'Microsoft YaHei','color':'rgba(31, 78, 121, 1)','bold':'true','italic':'false','underline':'false','strikethrough':'false','lineSpacing':'multiple:1.2','textAlign':'right','defaultTabSize':'36'})
    p=ET.SubElement(c,'p',{'textAlign':'right','lineSpacing':'multiple:1.2','defaultTabSize':'36'})
    sp=ET.SubElement(p,'span',{'color':'rgba(31, 78, 121, 1)','fontSize':str(fs),'fontFamily':'Microsoft YaHei','bold':'true','italic':'false','strikethrough':'false','underline':'false'})
    sp.text='01基本信息'
    ET.indent(s2,space='  ')
    xml='<slide id="%s">'%rootid + ''.join(ET.tostring(ch,encoding='unicode') for ch in list(s2)) + '</slide>'
    open(rf'C:\dsh\dw-plugin\lark-work\{folder}\p01.xml','w',encoding='utf-8').write(xml)
    print(folder,'p01 rebuilt')
# quick text check
x=open(r'C:\dsh\dw-plugin\lark-work\pages_v3\p01.xml',encoding='utf-8').read()
for m in re.finditer('1981|2003\.07|01\. |10\. ',x):
    print(repr(x[m.start()-20:m.start()+50])); break
print('01. count',x.count('>01. '),'10. count',x.count('>10. '),'1981.03 present', '1981.03' in x)
