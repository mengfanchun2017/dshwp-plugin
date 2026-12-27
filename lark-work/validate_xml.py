import glob, xml.etree.ElementTree as ET, os
for f in sorted(glob.glob(r'C:\dsh\dw-plugin\lark-work\pages\p*.xml')):
    try:
        root=ET.parse(f).getroot()
        tag=root.tag.split('}')[-1]
        n=len(root.findall('.//{https://www.larkoffice.com/sml/2.0}shape')) + len(root.findall('.//{https://www.larkoffice.com/sml/2.0}img'))
        print(os.path.basename(f), 'OK root=',tag, 'id=',root.get('id'), 'elements=',n)
    except Exception as e:
        print(f,'ERR',e)
# write p01 page number fragment
frag='<shape width="106.56" height="18" topLeftX="813.6" topLeftY="513.36" type="text"><content verticalAlign="top" fontSize="8.5" fontFamily="Microsoft YaHei" color="rgba(154, 163, 175, 1)" bold="false" italic="false" underline="false" strikethrough="false" lineSpacing="multiple:1.2" textAlign="right" defaultTabSize="36"><p textAlign="right" lineSpacing="multiple:1.2" defaultTabSize="36"><span color="rgba(154, 163, 175, 1)" fontSize="8.5" fontFamily="Microsoft YaHei" bold="false" italic="false" strikethrough="false" underline="false">01 / 09</span></p></content></shape>'
open(r'C:\dsh\dw-plugin\lark-work\pages\p01_pagenum.xml','w',encoding='utf-8').write(frag)
print('p01 fragment written')
