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
def process(folder, big):
    fs='13' if big else '10.5'
    for n in range(1,10):
        p=os.path.join(base,folder,f'p{n:02d}.xml')
        x=open(p,encoding='utf-8').read()
        # tag replacement
        if n<=8:
            t='01' if n==1 else ('02' if n<=5 else '03')
            ts=tag_shape(t,fs)
            x2,nr=re.subn(r'<shape width="102\.96" height="16" topLeftX="817\.2" topLeftY="47" type="text">.*?</shape>', ts, x, count=1, flags=re.S)
            if nr!=1: print('WARN tag not found',folder,n)
            x=x2
        # p1 numbered lists
        if n==1:
            root=ET.fromstring(x)
            for content in root.findall('.//content'):
                cnt=0
                for p in content.findall('p'):
                    sp=p.find('span')
                    if sp is not None and (sp.text or '').startswith('• '):
                        cnt+=1
                        sp.text=f'{cnt}. '
                        p.set('marginLeft','18'); p.set('indent','-18')
            ET.indent(root,space='  ')
            x=ET.tostring(root,encoding='unicode')
        # remove spaces around CJK-ascii
        x=re.sub(r'>([^<]+)<', lambda m: '>'+norm(m.group(1))+'<', x)
        open(p,'w',encoding='utf-8').write(x)
    print(folder,'done')
process('pages_v3',False)
process('pages_big',True)
