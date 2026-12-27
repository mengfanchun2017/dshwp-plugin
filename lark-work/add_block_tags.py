import os, re, html

def tag_xml(text, fs):
    color='rgba(31, 78, 121, 1)'
    return ('<shape width="102.96" height="16" topLeftX="817.2" topLeftY="47" type="text">'
            '<content verticalAlign="top" fontSize="%s" fontFamily="Microsoft YaHei" color="%s" bold="true" italic="false" underline="false" strikethrough="false" lineSpacing="multiple:1.2" textAlign="right" defaultTabSize="36">'
            '<p textAlign="right" lineSpacing="multiple:1.2" defaultTabSize="36"><span color="%s" fontSize="%s" fontFamily="Microsoft YaHei" bold="true" italic="false" strikethrough="false" underline="false">%s</span></p></content></shape>') % (fs,color,color,fs,html.escape(text,quote=False))

def add_tags(folder, big=False):
    fs='10.8' if big else '9'
    for n in range(2,10):
        fn=f'p{n:02d}.xml'; p=os.path.join(folder,fn)
        x=open(p,encoding='utf-8').read()
        if '第二块｜' in x or '第三块｜' in x:
            print('skip',fn); continue
        text='第二块｜主要实绩' if n<=5 else '第三块｜岗位与思路'
        sh=tag_xml(text,fs)
        # insert right after first <data>
        x=x.replace('<data>', '<data>'+sh, 1)
        open(p,'w',encoding='utf-8').write(x)
        print('tagged',fn,text)
add_tags(r'C:\dsh\dw-plugin\lark-work\pages_v3', big=False)
add_tags(r'C:\dsh\dw-plugin\lark-work\pages_big', big=True)
