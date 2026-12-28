import xml.etree.ElementTree as ET, copy, re
NS='https://www.larkoffice.com/sml/2.0'
ET.register_namespace('', NS)
src=r'C:\dsh\dw-plugin\lark-work\verify\p1_current.xml'
tree=ET.parse(src); root=tree.getroot()
ns={'s':NS}
count=0
for content in root.findall('.//s:content',ns):
    # remove content list attrs
    for a in ['list','listStyle']:
        if a in content.attrib: content.attrib.pop(a)
    idx=0
    while idx < len(content):
        child=content[idx]
        if child.tag==f'{{{NS}}}ol':
            newps=[]
            for li in child.findall('s:li',ns):
                ps=li.findall('s:p',ns)
                for p in ps:
                    p2=copy.deepcopy(p)
                    for a in ['list','listStyle','marginLeft','indent']:
                        if a in p2.attrib: p2.attrib.pop(a)
                    p2.set('marginLeft','0'); p2.set('indent','0')
                    # prepend bullet span with first span's style or default
                    sp=p2.find('s:span',ns)
                    if sp is not None:
                        b=copy.deepcopy(sp); b.text='• '; p2.insert(list(p2).index(sp), b)
                    else:
                        p2.text='• '+(p2.text or '')
                    newps.append(p2)
            content.remove(child)
            for k,p2 in enumerate(newps):
                content.insert(idx+k,p2)
            count+=len(newps)
            idx+=len(newps)
        else:
            idx+=1
print('converted bullet items',count)
ET.indent(tree, space='  ')
outA=r'C:\dsh\dw-plugin\lark-work\pages_v3\p01.xml'
tree.write(outA, encoding='utf-8', xml_declaration=False)
# write B with id plS
x=open(outA,encoding='utf-8').read()
x=re.sub(r'<slide id="pYX">','<slide id="plS">',x,count=1)
open(r'C:\dsh\dw-plugin\lark-work\pages_big\p01.xml','w',encoding='utf-8').write(x)
print('written')
