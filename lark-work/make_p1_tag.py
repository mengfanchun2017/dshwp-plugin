import json, html
def tag_xml(text, fs):
    color='rgba(31, 78, 121, 1)'
    return ('<shape width="102.96" height="16" topLeftX="817.2" topLeftY="47" type="text"><content verticalAlign="top" fontSize="%s" fontFamily="Microsoft YaHei" color="%s" bold="true" italic="false" underline="false" strikethrough="false" lineSpacing="multiple:1.2" textAlign="right" defaultTabSize="36"><p textAlign="right" lineSpacing="multiple:1.2" defaultTabSize="36"><span color="%s" fontSize="%s" fontFamily="Microsoft YaHei" bold="true" italic="false" strikethrough="false" underline="false">%s</span></p></content></shape>') % (fs,color,color,fs,html.escape(text,quote=False))
for name,fs in [('p1_tag_A.json','9'),('p1_tag_B.json','10.8')]:
    parts=[{"action":"block_insert","insertion":tag_xml('第一块｜基本信息',fs)}]
    json.dump(parts,open(r'C:\dsh\dw-plugin\lark-work\pages_v3\\'+name,'w',encoding='utf-8'),ensure_ascii=False)
print('ok')
