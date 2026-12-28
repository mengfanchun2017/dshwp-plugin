import re, os, html, xml.etree.ElementTree as ET
base=r'C:\dsh\dw-plugin\lark-work'
def tag_shape(text, fs):
    color='rgba(31, 78, 121, 1)'
    return ('<shape width="102.96" height="16" topLeftX="817.2" topLeftY="47" type="text">'
            '<content verticalAlign="top" fontSize="%s" fontFamily="Microsoft YaHei" color="%s" bold="true" italic="false" underline="false" strikethrough="false" lineSpacing="multiple:1.2" textAlign="right" defaultTabSize="36">'
            '<p textAlign="right" lineSpacing="multiple:1.2" defaultTabSize="36"><span color="%s" fontSize="%s" fontFamily="Microsoft YaHei" bold="true" italic="false" strikethrough="false" underline="false">%s</span></p></content></shape>') % (fs,color,color,fs,html.escape(text,quote=False))
def norm(t):
    t=re.sub(r'(?<=[\u4e00-\u9fff])[ \t]+(?=[A-Za-z0-9])','',t)
    t=re.sub(r'(?<=[A-Za-z0-9])[ \t]+(?=[\u4e00-\u9fff])','',t)
    return t
for folder,big in [('pages_v3',False),('pages_big',True)]:
    fs='12' if big else '10'
    for n in range(1,10):
        p=os.path.join(base,folder,f'p{n:02d}.xml')
        x=open(p,encoding='utf-8').read()
        if n<=8:
            name='01基本信息' if n==1 else ('02主要实绩' if n<=5 else '03岗位与思路')
            ts=tag_shape(name,fs)
            x,nr=re.subn(r'<shape width="102\.96" height="16" topLeftX="817\.2" topLeftY="47" type="text"[^>]*>.*?</shape>', ts, x, count=1, flags=re.S)
            if nr!=1: print('WARN tag not found',folder,n)
        if n==1:
            root=ET.fromstring(x)
            for content in root.findall('.//content'):
                cnt=0
                for pe in content.findall('p'):
                    sp=pe.find('span')
                    if sp is not None and sp.text and re.match(r'^\d+\.\s*',sp.text):
                        cnt+=1; sp.text=re.sub(r'^\d+\.\s*',f'{cnt:02d}. ',sp.text)
                        pe.set('marginLeft','20'); pe.set('indent','-20')
                    elif not len(pe) and pe.text and re.match(r'^\d+\.\s*',pe.text):
                        cnt+=1; pe.text=re.sub(r'^\d+\.\s*',f'{cnt:02d}. ',pe.text)
                        pe.set('marginLeft','20'); pe.set('indent','-20')
            x=ET.tostring(root,encoding='unicode')
        x=re.sub(r'>([^<]+)<', lambda m: '>'+norm(m.group(1))+'<', x)
        open(p,'w',encoding='utf-8').write(x)
    print(folder,'done')
